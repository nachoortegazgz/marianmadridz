/*
=============================================================================
MODULE: backend/fiscalAggregator.web.js
VERSION: v5015-ALIGNED
BASE: v5009-FISCAL-V20.1 + alineacion con internalConfig v12.0-SSOT-FINAL
      y dataAccess v2.1-UNIFIED
RESPONSIBILITY: Resumenes fiscales trimestrales y extractos del ledger
 para reporting fiscal interno. Usa Stream Accumulator Pattern con
 paginacion acotada.
STANDARDS: G10 ASCII Strict. Cero suppressAuth. Cero COLLECTIONS alias.

CAMBIOS DE ALINEACION v5015-ALIGNED (respecto a v5009-FISCAL-V20.1):
  ALN-01: COLLECTIONS alias eliminado. Uso de BUSINESS_COLLECTIONS.
  ALN-02: wixData.query(...).find({ suppressAuth, consistentRead }) ->
          dalQuery(...).find(). Cero suppressAuth.
  ALN-03: _getBusinessTaxId lee issuer.taxId desde MM_FISCAL_ISSUER_CONFIG
          en Wix Secrets Manager; no consulta MapaStaff.
  ALN-04: Paginacion: hasNext()/next() del QueryBuilder de dataAccess son
          funciones compatibles con la firma original. next() es async y
          se awaita como en el original.
  ALN-05: MOVEMENT_TYPE (REEMBOLSO/PROPINA/AJUSTE) coincide con v12.0.
  ALN-06: SDK_CONFIG.JOBS.FISCAL_DAILY_MAX_PAGES y TIMEOUTS.CMS_MS se
          mantienen desde internalConfig v12.0.

FIXES APLICADOS v5009-FISCAL-V20.1 (heredados):
  - V20-01..V20-03 + SSOT-V2 (v5011).
=============================================================================
*/

import { selectBusinessArchiveMovements } from "backend/exports/exportContract";
import { webMethod, Permissions } from "wix-web-module";

import {
  query as dalQuery,
} from "backend/dataAccess";

import { readMovementField, readMovementHash } from "backend/data";
import { getFiscalIssuerConfig } from "backend/secretAccess";

import {
  BUSINESS_COLLECTIONS,
  SDK_CONFIG,
  MOVEMENT_TYPE,
  TPV_LEDGER_SOURCE,
} from "backend/internalConfig";

import { makeTraceId, _safeTrim, _roundMoney, parseFiniteNumber, withTimeout } from "public/mmUtils";
import { requireStaffCollaboratorAccess, requireMarianManager, getTpvIdentityContext, rateLimiter } from "backend/security";
import { logger } from "backend/logger";
import { createActionableError } from "backend/errors/actionableError";
import { generateInvoiceRegisterCsv } from "backend/exports/csvGenerators";

import { _toPublicError } from "backend/responseUtils";

const log = logger;
const CHUNK_PAGE_SIZE = 100;
const MAX_PAGES = SDK_CONFIG.JOBS.FISCAL_DAILY_MAX_PAGES;
const CMS_TIMEOUT_MS = SDK_CONFIG.TIMEOUTS.CMS_MS;

const MOVIMIENTOS_CAJA_COL = BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA;

// =============================================================================
// BLOQUE 0 - HELPERS DE LECTURA (SSOT-KEYFIELD-02: delegacion total a data.js)
// Los lectores consumen claves canonicas; MOVEMENT_INPUT_FIELD_ALIASES solo
// normaliza entradas antes de persistir y nunca se consulta durante la lectura.
// =============================================================================

function _num(value, field) {
  const parsed = parseFiniteNumber(value);
  if (parsed === null) {
    const error = new Error(`FISCAL_LEDGER_NUMERIC_FIELD_INVALID:${field}`);
    error.code = "FISCAL_LEDGER_NUMERIC_FIELD_INVALID";
    error.meta = { field };
    throw error;
  }
  return parsed;
}

const _readTaxableAmount = (m) => _num(readMovementField(m, "taxBase"), "taxBase");
// Cuota IVA: canon SSOT es taxAmount; cuotaTotal es su alias (contrato unico).
const _readTaxAmount = (m) => _num(readMovementField(m, "taxAmount"), "taxAmount");
const _readTaxRate = (m) => _num(readMovementField(m, "tipoImpositivo"), "tipoImpositivo");
const _readMovementType = (m) => _safeTrim(readMovementField(m, "movementType"));
const _readOperationNature = (m) => _safeTrim(readMovementField(m, "operationNature")).toUpperCase();
const _readPaymentMethod = (m) => _safeTrim(readMovementField(m, "paymentMethod")).toLowerCase();
// MATRIZ v15: huella canonica del dominio caja/fiscal es "hash"; no hay fallback histórico.
const _readRecordHash = (m) => readMovementHash(m);

const _readLinkedBookingIds = (m) => _safeTrim(readMovementField(m, "linkedBookingIds"));
const _readInvoiceNumber = (m) => _safeTrim(readMovementField(m, "numSerieFactura"));
const _readOperationDate = (m) => _safeTrim(readMovementField(m, "fechaOperacion"));
const _readOperationDescription = (m) => _safeTrim(readMovementField(m, "operationDescription"));

const _readIssuerTaxId = (m) => _safeTrim(readMovementField(m, "nifEmisor")) || null;
const _readRecipientTaxId = (m) => _safeTrim(readMovementField(m, "nifDestinatario")) || null;
function _readOptionalFiscalNumber(m, canonicalKey) {
  const raw = readMovementField(m, canonicalKey);
  if (raw === null || raw === undefined || raw === "") return null;
  const parsed = parseFiniteNumber(raw);
  if (parsed === null) {
    const error = new Error(`FISCAL_LEDGER_NUMERIC_FIELD_INVALID:${canonicalKey}`);
    error.code = "FISCAL_LEDGER_NUMERIC_FIELD_INVALID";
    error.meta = { field: canonicalKey };
    throw error;
  }
  return parsed;
}
const _readIrpfWithholdingRate = (m) => _readOptionalFiscalNumber(m, "irpfWithholdingRate");
const _readIrpfWithholdingAmount = (m) => _readOptionalFiscalNumber(m, "irpfWithholdingAmount");

const _readRecordSource = (m) => _safeTrim(readMovementField(m, "recordSource"));
const _readPreviousInvoiceId = (m) => _safeTrim(readMovementField(m, "previousInvoiceId")) || null;

function _signedFiscalValue(movement, reader) {
  const accountingAmount = _num(movement?.accountingAmount, "accountingAmount");
  const sign = Number(movement?.accountingSign) < 0 || accountingAmount < 0 ? -1 : 1;
  return Math.abs(reader(movement)) * sign;
}

function _paymentMethodBucket(value) {
  const method = String(value || "").trim().toUpperCase();
  if (method === "EFECTIVO") return "efectivo";
  if (method === "TARJETA") return "tarjeta";
  if (method === "BIZUM") return "bizum";
  if (method === "WIX_PAYMENTS" || method === "ONLINE") return "online";
  if (method === "TRANSFERENCIA") return "transferencia";
  return null;
}

// =============================================================================
// BLOQUE 1 - HELPERS
// =============================================================================

async function _rateLimitOrThrow(surface, key, traceId) {
  const rl = await rateLimiter({ surface, key });
  if (!rl.allowed) {
    const e = new Error(`RATE_LIMITED: retryAfter=${rl.retryAfter}`);
    e.code = "RATE_LIMITED";
    e.meta = { retryAfter: rl.retryAfter, surface, traceId };
    throw e;
  }
}

function _getQuarterMonths(year, quarter) {
  const y = Number(year);
  const q = Number(quarter);
  if (!Number.isFinite(y) || !Number.isFinite(q) || q < 1 || q > 4) return [];
  const monthMap = {
    1: ["01", "02", "03"],
    2: ["04", "05", "06"],
    3: ["07", "08", "09"],
    4: ["10", "11", "12"],
  };
  return monthMap[q].map((m) => `${y}-${m}`);
}

function _initTaxAccumulator(months) {
  const breakdownByMonth = {};
  months.forEach((m) => {
    breakdownByMonth[m] = { taxableAmount: 0, taxAmount: 0, total: 0, count: 0 };
  });
  return {
    totalTaxableAmount: 0,
    totalTaxAmount: 0,
    totalInvoiced: 0,
    totalGrossSales: 0,
    totalRefunds: 0,
    totalTips: 0,
    totalAdjustments: 0,
    countSales: 0,
    countRefunds: 0,
    countTips: 0,
    countAdjustments: 0,
    countFiscal: 0,
    totalOperations: 0,
    breakdownByPaymentMethod: { efectivo: 0, tarjeta: 0, bizum: 0, online: 0, transferencia: 0 },
    breakdownByMonth,
    breakdownByVatRate: {},
  };
}

function _accumulatePage(items, state, options = {}) {
  for (const m of items) {
    state.totalOperations++;
    const accountingAmount = _num(m.accountingAmount, "accountingAmount");
    const mes = _safeTrim(m.fiscalPeriod || m.mesKey);
    const paymentMethod = _paymentMethodBucket(_readPaymentMethod(m));
    const movementType = _readMovementType(m).toUpperCase();
    const operationNature = _readOperationNature(m) || (
      movementType === MOVEMENT_TYPE.PROPINA ? "PROPINA" :
      movementType === MOVEMENT_TYPE.REEMBOLSO || accountingAmount < 0 ? "DEVOLUCION" :
      movementType === MOVEMENT_TYPE.AJUSTE ? "AJUSTE" : "VENTA"
    );

    if (paymentMethod && state.breakdownByPaymentMethod[paymentMethod] !== undefined) {
      state.breakdownByPaymentMethod[paymentMethod] += accountingAmount;
    }

    if (operationNature === "PROPINA") {
      state.totalTips += accountingAmount;
      state.countTips++;
      continue;
    }

    if (operationNature === "AJUSTE") {
      state.totalAdjustments += accountingAmount;
      state.countAdjustments++;
      continue;
    }

    const taxableAmount = _signedFiscalValue(m, _readTaxableAmount);
    const taxAmount = _signedFiscalValue(m, _readTaxAmount);
    const taxRate = _readTaxRate(m);
    const taxRateKey = String(taxRate);

    state.countFiscal++;
    state.totalTaxableAmount += taxableAmount;
    state.totalTaxAmount += taxAmount;
    state.totalInvoiced += accountingAmount;

    if (operationNature === "VENTA") {
      state.totalGrossSales += accountingAmount;
      state.countSales++;
    } else {
      state.totalRefunds += accountingAmount;
      state.countRefunds++;
    }

    if (state.breakdownByMonth[mes]) {
      state.breakdownByMonth[mes].taxableAmount += taxableAmount;
      state.breakdownByMonth[mes].taxAmount += taxAmount;
      state.breakdownByMonth[mes].total += accountingAmount;
      state.breakdownByMonth[mes].count++;
    }

    if (!state.breakdownByVatRate[taxRateKey]) {
      state.breakdownByVatRate[taxRateKey] = { taxRate, taxableAmount: 0, taxAmount: 0, total: 0, operations: 0 };
    }
    state.breakdownByVatRate[taxRateKey].taxableAmount += taxableAmount;
    state.breakdownByVatRate[taxRateKey].taxAmount += taxAmount;
    state.breakdownByVatRate[taxRateKey].total += accountingAmount;
    state.breakdownByVatRate[taxRateKey].operations++;
  }
}

// ALN-02/04: paginacion via dataAccess. find() devuelve { items, hasNext(), next() }.
async function _fetchQuarterMovements(months, options = {}) {
  const { traceId = makeTraceId("fiscal-fetch"), limit = MAX_PAGES, pageSize = CHUNK_PAGE_SIZE } = options;
  let allItems = [];

  let res = await withTimeout(
    dalQuery(MOVIMIENTOS_CAJA_COL)
      .hasSome("fiscalPeriod", months)
      .gt("sequenceNumber", 0)
      .ne("recordSource", TPV_LEDGER_SOURCE)
      .ascending("sequenceNumber")
      .limit(pageSize)
      .find(),
    CMS_TIMEOUT_MS,
    "fetchQuarterMovements:p1"
  );

  if (res?.items) allItems = allItems.concat(res.items);

  let page = 2;
  let reachedMaxPages = false;
  while (res && typeof res.hasNext === "function" && res.hasNext() && page <= limit) {
    res = await withTimeout(
      res.next(),
      CMS_TIMEOUT_MS,
      `fetchQuarterMovements:p${page}`
    );
    if (res?.items) allItems = allItems.concat(res.items);
    page++;
  }

  if (page > limit && res && typeof res.hasNext === "function" && res.hasNext()) {
    reachedMaxPages = true;
    log.warn("_fetchQuarterMovements: reached maxPages limit", { months, limit, traceId });
  }

  return { items: allItems, reachedMaxPages, totalPages: page - 1 };
}

function _getFiscalFetchLimitError(fetchResult, traceId, months, reportType) {
  if (!fetchResult?.reachedMaxPages) return null;
  log.error("Fiscal report refused: source dataset exceeded pagination limit", {
    traceId,
    months,
    reportType,
    totalPagesFetched: fetchResult.totalPages,
  });
  return {
    status: "ERROR",
    data: null,
    error: {
      code: "FISCAL_DATASET_LIMIT_EXCEEDED",
      message: "El periodo supera el límite de lectura. No se genera un informe fiscal parcial; reduce el periodo o revisa el volumen del ledger.",
    },
  };
}

// =============================================================================
// BLOQUE 2 - RESUMEN FISCAL TRIMESTRAL
// =============================================================================

export async function getQuarterlyTaxSummaryInternal(year, quarter, options = {}) {
  const traceId = options.traceId || makeTraceId("tax-summary");
  const y = Number(year);
  const q = Number(quarter);
  if (!Number.isFinite(y) || !Number.isFinite(q) || q < 1 || q > 4) {
    return { status: "ERROR", data: null, error: { code: "INVALID_PARAMS", message: "year and quarter (1-4) are required." } };
  }

  const months = _getQuarterMonths(y, q);
  if (!months.length) {
    return { status: "ERROR", data: null, error: { code: "INVALID_PARAMS", message: "Could not resolve quarter months." } };
  }

  const fetchResult = await _fetchQuarterMovements(months, { traceId });
  const incompleteResult = _getFiscalFetchLimitError(fetchResult, traceId, months, "QUARTERLY_TAX_SUMMARY");
  if (incompleteResult) return incompleteResult;

  let selectedMovements;
  try {
    selectedMovements = selectBusinessArchiveMovements(fetchResult.items);
  } catch (error) {
    return {
      status: "ERROR",
      data: null,
      error: { code: error?.message || "FISCAL_SOURCE_RECORD_UNCLASSIFIED", message: "El periodo contiene movimientos sin clasificación fiscal verificable; no se genera un resumen parcial." },
    };
  }
  const state = _initTaxAccumulator(months);
  _accumulatePage(selectedMovements.items, state);

  // Sin fallback BXXXXXXXX (prohibido inventar NIF). Si falta el singleton
  // fiscal, el error se propaga al wrapper webMethod (TAX_SUMMARY_FAIL).
  const nifEmisor = await _getBusinessTaxId();

  return {
    status: "SUCCESS",
    data: {
      ejercicio: y,
      trimestre: q,
      periodoMeses: months,
      nifEmisor,
      totalOperaciones: state.totalOperations,
      totalOperacionesFiscales: state.countFiscal,
      conteo: {
        ventas: state.countSales,
        reembolsos: state.countRefunds,
        propinas: state.countTips,
        ajustes: state.countAdjustments,
      },
      borradorIva: {
        estado: "REVISION_PROFESIONAL_REQUERIDA",
        baseImponibleRegistrada: _roundMoney(state.totalTaxableAmount),
        cuotaIvaRegistrada: _roundMoney(state.totalTaxAmount),
        nota: "No es un Modelo 303 oficial. Requiere validacion previa por gestoria.",
      },
      borradorIngresos: {
        estado: "REVISION_PROFESIONAL_REQUERIDA",
        ingresosRegistrados: _roundMoney(state.totalTaxableAmount),
        nota: "No es un Modelo 130 oficial. Requiere validacion previa por gestoria.",
      },
      totales: {
        totalVentasBrutas: _roundMoney(state.totalGrossSales),
        totalReembolsos: _roundMoney(state.totalRefunds),
        totalFacturadoNeto: _roundMoney(state.totalInvoiced),
        totalPropinasSeparadas: _roundMoney(state.totalTips),
        totalAjustesSeparados: _roundMoney(state.totalAdjustments),
      },
      desgloseFormaPago: {
        efectivo: _roundMoney(state.breakdownByPaymentMethod.efectivo),
        tarjeta: _roundMoney(state.breakdownByPaymentMethod.tarjeta),
        bizum: _roundMoney(state.breakdownByPaymentMethod.bizum),
        online: _roundMoney(state.breakdownByPaymentMethod.online),
        transferencia: _roundMoney(state.breakdownByPaymentMethod.transferencia),
      },
      desgloseMensual: Object.keys(state.breakdownByMonth).map((mesKey) => ({
        mesKey,
        baseImponible: _roundMoney(state.breakdownByMonth[mesKey].taxableAmount),
        cuotaIva: _roundMoney(state.breakdownByMonth[mesKey].taxAmount),
        total: _roundMoney(state.breakdownByMonth[mesKey].total),
        operaciones: state.breakdownByMonth[mesKey].count,
      })),
      desgloseTipoIva: Object.values(state.breakdownByVatRate).map((item) => ({
        tasaIva: item.taxRate,
        baseImponible: _roundMoney(item.taxableAmount),
        cuotaIva: _roundMoney(item.taxAmount),
        total: _roundMoney(item.total),
        operaciones: item.operations,
      })),
      reachedMaxPages: fetchResult.reachedMaxPages,
      totalPagesFetched: fetchResult.totalPages,
      dataClassification: "BUSINESS_ARCHIVE",
      excludedSyntheticCount: selectedMovements.excludedSyntheticCount,
    },
    error: null,
  };
}

// =============================================================================
// BLOQUE 3 - LIBRO DE REGISTRO DE FACTURAS EXPEDIDAS
// =============================================================================

export async function getLibroRegistroFacturasExpedidasInternal(year, quarter, options = {}) {
  const traceId = options.traceId || makeTraceId("libro-registro");
  const y = Number(year);
  const q = Number(quarter);
  if (!Number.isFinite(y) || !Number.isFinite(q) || q < 1 || q > 4) {
    return { status: "ERROR", data: null, error: { code: "INVALID_PARAMS", message: "year and quarter (1-4) are required." } };
  }

  const months = _getQuarterMonths(y, q);
  if (!months.length) {
    return { status: "ERROR", data: null, error: { code: "INVALID_PARAMS", message: "Could not resolve quarter months." } };
  }

  const fetchResult = await _fetchQuarterMovements(months, { traceId });
  const incompleteResult = _getFiscalFetchLimitError(fetchResult, traceId, months, "SALES_LEDGER");
  if (incompleteResult) return incompleteResult;

  let selectedMovements;
  try {
    selectedMovements = selectBusinessArchiveMovements(fetchResult.items);
  } catch (error) {
    return {
      status: "ERROR",
      data: null,
      error: { code: error?.message || "FISCAL_SOURCE_RECORD_UNCLASSIFIED", message: "El periodo contiene movimientos sin clasificación fiscal verificable; no se genera un libro parcial." },
    };
  }
  let libroFilas = [];
  let orderIndex = 1;

  for (const m of selectedMovements.items) {
    const accountingAmount = _num(m.accountingAmount, "accountingAmount");
    const movementType = _readMovementType(m).toUpperCase();
    const operationNature = _readOperationNature(m);
    const isTip = operationNature === "PROPINA" || movementType === MOVEMENT_TYPE.PROPINA;
    const isAdjustment = operationNature === "AJUSTE" || movementType === MOVEMENT_TYPE.AJUSTE;
    const isRefund = operationNature === "DEVOLUCION" || movementType === MOVEMENT_TYPE.REEMBOLSO || accountingAmount < 0;

    libroFilas.push({
      orden: orderIndex++,
      invoiceNumber: _readInvoiceNumber(m),
      issuerTaxId: _readIssuerTaxId(m),
      recipientTaxId: _readRecipientTaxId(m),
      irpfWithholdingRate: _readIrpfWithholdingRate(m),
      irpfWithholdingAmount: _readIrpfWithholdingAmount(m),
      fechaExpedicion: _readOperationDate(m),
      tipoFactura: "BORRADOR_INTERNO",
      movementType: _readMovementType(m),
      operationNature: operationNature || "VENTA",
      taxTreatment: (isTip || isAdjustment) ? "PENDIENTE_VALIDACION" : "DEVENGADO",
      incluidoEnBorradorIva: !isTip && !isAdjustment,
      referenciaRectificativa: _readPreviousInvoiceId(m),
      paymentMethod: _readPaymentMethod(m),
      taxableAmount: isTip || isAdjustment ? null : _roundMoney(_readTaxableAmount(m)),
      taxRate: isTip || isAdjustment ? null : `${Math.round(_readTaxRate(m) * 100)}%`,
      taxAmount: isTip || isAdjustment ? null : _roundMoney(_readTaxAmount(m)),
      totalAmount: _roundMoney(accountingAmount),
      concepto: _readOperationDescription(m),
      origen: _readRecordSource(m),
      sourceClassification: "BUSINESS_ARCHIVE",
      orderId: _safeTrim(m.orderId) || null,
      refundId: _safeTrim(m.refundId) || null,
      fechaHoraRegistro: m.recordTimestamp || null,
      huellaSha256: _readRecordHash(m).slice(0, 8).toUpperCase(),
      hashCompleto: _readRecordHash(m),
      reservaVinculada: _readLinkedBookingIds(m) || null,
      transactionId: _safeTrim(m.transactionId),
    });
  }

  return {
    status: "SUCCESS",
    data: {
      ejercicio: y,
      trimestre: q,
      totalRegistros: libroFilas.length,
      filas: libroFilas,
      reachedMaxPages: fetchResult.reachedMaxPages,
      totalPagesFetched: fetchResult.totalPages,
    },
    error: null,
  };
}

// =============================================================================
// SINGLETON FISCAL (ALN-03)
// =============================================================================

/* Every period uses the same canonical issuer identity contract. QA labels do
 * not relax fiscal identity validation or authorize fiscal submission.
 */
async function _getBusinessTaxId(traceId) {
  const { issuer } = await withTimeout(
    getFiscalIssuerConfig(traceId),
    CMS_TIMEOUT_MS,
    "getBusinessTaxId"
  );
  return issuer.taxId;
}

// =============================================================================
// BLOQUE 4 - WEB METHODS
// =============================================================================

export const getQuarterlyTaxSummary = webMethod(Permissions.SiteMember, async (year, quarter, options = {}) => {
  const traceId = options.traceId || makeTraceId("tax-303");
  try {
    await requireStaffCollaboratorAccess(traceId);
    const identity = await getTpvIdentityContext(traceId);
    await _rateLimitOrThrow("fiscal.getQuarterlyTaxSummary", identity.operatorId, traceId);
    return await getQuarterlyTaxSummaryInternal(year, quarter, { ...options, traceId });
  } catch (err) {
    log.error("getQuarterlyTaxSummary failed", { error: err?.message, traceId });
    return { status: "ERROR", data: null, error: { ..._toPublicError(err, "TAX_SUMMARY_FAIL"), traceId }, traceId };
  }
});

export const getLibroRegistroFacturasExpedidas = webMethod(Permissions.SiteMember, async (year, quarter, options = {}) => {
  const traceId = options.traceId || makeTraceId("libro-registro");
  try {
    await requireStaffCollaboratorAccess(traceId);
    await requireMarianManager(traceId);
    const identity = await getTpvIdentityContext(traceId);
    await _rateLimitOrThrow("fiscal.getLibroRegistroFacturasExpedidas", identity.operatorId, traceId);
    return await getLibroRegistroFacturasExpedidasInternal(year, quarter, { ...options, traceId });
  } catch (err) {
    log.error("getLibroRegistroFacturasExpedidas authorization failed", { error: err?.message, traceId });
    return { status: "ERROR", data: null, error: { ..._toPublicError(err, "LIBRO_REGISTRO_FAIL"), traceId }, traceId };
  }
});

export const getLibroRegistroFacturasExpedidasCsv = webMethod(Permissions.SiteMember, async (year, quarter, options = {}) => {
  const traceId = options.traceId || makeTraceId("libro-registro-csv");
  try {
    await requireStaffCollaboratorAccess(traceId);
    await requireMarianManager(traceId);
    const identity = await getTpvIdentityContext(traceId);
    await _rateLimitOrThrow("fiscal.getLibroRegistroFacturasExpedidasCsv", identity.operatorId, traceId);
    const result = await getLibroRegistroFacturasExpedidasInternal(year, quarter, { ...options, traceId });
    if (result.status !== "SUCCESS") return result;
    return {
      status: "SUCCESS",
      data: {
        filename: "libro-registro-" + Number(year) + "-T" + Number(quarter) + ".csv",
        contentType: "text/csv; charset=utf-8",
        csv: generateInvoiceRegisterCsv(result.data.filas),
        totalRegistros: result.data.totalRegistros,
      },
      error: null,
      traceId,
    };
  } catch (err) {
    log.error("getLibroRegistroFacturasExpedidasCsv failed", { error: err?.message, traceId });
    return { status: "ERROR", data: null, error: { ..._toPublicError(err, "LIBRO_REGISTRO_CSV_FAIL"), traceId }, traceId };
  }
});

// =============================================================================
// BLOQUE 5 - TEST HOOK (no es superficie publica Velo; solo consumo offline)
// =============================================================================
export const __test__ = {
  readTaxableAmount: _readTaxableAmount,
  readTaxAmount: _readTaxAmount,
  readTaxRate: _readTaxRate,
  readRecordHash: _readRecordHash,
  readIssuerTaxId: _readIssuerTaxId,
  readRecipientTaxId: _readRecipientTaxId,
  readIrpfWithholdingRate: _readIrpfWithholdingRate,
  readIrpfWithholdingAmount: _readIrpfWithholdingAmount,
  getBusinessTaxId: _getBusinessTaxId,
  initTaxAccumulator: _initTaxAccumulator,
  accumulatePage: _accumulatePage,
};
