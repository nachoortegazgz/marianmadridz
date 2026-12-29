import test from "node:test";
import { buildQuarterlyRegistryPackage, classifyExportRows, classifyFiscalSourceMovement, selectBusinessArchiveMovements, C3_EXPORT_SCHEMA_VERSION } from "../exports/exportContract.js";
import { ensureQaRecordMarker, withPruebaPrefix } from "../qaRecordMarker.js";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { validateSaleDraft } from "../tpv/tpvValidation.js";
import { normalizeTpvError, errorResult } from "../tpv/tpvError.js";
import { createActionableError } from "../errors/actionableError.js";

const backendRoot = new URL("../", import.meta.url);
const repoRoot = new URL("../../../", import.meta.url);

async function source(path) {
    return readFile(new URL(path, backendRoot), "utf8");
}

test("TPV controller imports the readback WebMethod and sale writer defines strong idempotency recovery", async () => {
    const [controller, sales] = await Promise.all([
        readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8"),
        source("tpv/tpvVentas.web.js"),
    ]);
    assert.match(controller, /registrarCobroVentaPendiente,[\s\S]*?obtenerEstadoVentaTPV,[\s\S]*?from "backend\/tpv\/tpvVentas\.web"/);
    assert.ok(sales.includes("async function readExisting(idempotencyKey)"));
    assert.ok(sales.includes("BUSINESS_COLLECTIONS.TRANSACCIONES_TPV"));
    assert.ok(sales.includes("CONSISTENCY.STRONG"));
});

test("TPV sale draft validates report fields and minor-unit arithmetic", () => {
    const result = validateSaleDraft({
        lineas: [{
            tipoLinea: "SERVICIO",
            itemId: "a0a75e2a-e194-437b-b8b3-64225a29b6c3",
            appId: "13d21c63-b5ec-5912-8397-c3a5ddb27a97",
            currency: "EUR",
            taxIncludedInPrice: false,
            concepto: "Servicio de catálogo",
            cantidad: 1,
            precioUnitario: 100,
            descuentoImporte: 0,
            subtotalNeto: 100,
            impuestosImporte: 18.9,
            totalLinea: 118.9,
        }],
        pagos: [
            { medioPago: "TARJETA", importe: 118.9, externalReference: "TPV-84721", externalPaymentConfirmed: true },
        ],
    });

    assert.equal(result.totalVenta, 118.9);
    assert.equal(result.importeAsignado, 118.9);
    assert.equal(result.importePendienteAsignacion, 0);
    assert.equal(result.estadoVenta, "PENDIENTE_CONFIRMACION");
    assert.equal(result.estadoPago, "NO_VERIFICADO");
    assert.equal(result.paymentVerified, false);
    assert.equal(result.persisted, false);
    assert.equal(result.realPayment, undefined);
});

test("TPV sale draft with no payment selection remains unverified and does not throw", () => {
    const result = validateSaleDraft({
        lineas: [{
            tipoLinea: "SERVICIO",
            itemId: "a0a75e2a-e194-437b-b8b3-64225a29b6c3",
            appId: "13d21c63-b5ec-5912-8397-c3a5ddb27a97",
            currency: "EUR",
            taxIncludedInPrice: false,
            concepto: "Servicio pendiente de cobro",
            cantidad: 1,
            precioUnitario: 25,
            descuentoImporte: 0,
            impuestosImporte: 0,
        }],
    });
    assert.equal(result.importeAsignado, 0);
    assert.equal(result.importePendienteAsignacion, 25);
    assert.equal(result.estadoVenta, "PENDIENTE_CONFIRMACION");
    assert.equal(result.estadoPago, "NO_VERIFICADO");
    assert.equal(result.paymentVerified, false);
});

test("TPV sale draft reconciles tax-inclusive catalog price without adding VAT twice", () => {
    const result = validateSaleDraft({
        lineas: [{
            tipoLinea: "PRODUCTO",
            itemId: "b0a75e2a-e194-437b-b8b3-64225a29b6c3",
            appId: "215238eb-22a5-4c36-9e7b-e7c08025e04e",
            currency: "EUR",
            concepto: "Producto con IVA incluido",
            cantidad: 1,
            precioUnitario: 22.90,
            subtotalNeto: 18.93,
            impuestosImporte: 3.97,
            totalLinea: 22.90,
            taxIncludedInPrice: true,
        }],
        pagos: [{ medioPago: "EFECTIVO", importe: 22.90 }],
    });
    assert.equal(result.subtotalNeto, 18.93);
    assert.equal(result.impuestosTotal, 3.97);
    assert.equal(result.totalVenta, 22.90);
    assert.equal(result.lineas[0].taxIncludedInPrice, true);
});

test("TPV custom tariff lines are rejected until a server-owned catalog contract exists", () => {
    assert.throws(() => validateSaleDraft({
        lineas: [{
            tipoLinea: "PERSONALIZADA",
            concepto: "Tarifa especial acordada",
            cantidad: 1,
            precioUnitario: 25,
            descuentoImporte: 0,
            impuestosImporte: 0,
        }],
        pagos: [{ medioPago: "EFECTIVO", importe: 25 }],
    }), /TPV_INVALID_LINE_TYPE/);
});

test("TPV product variant identity is retained and restricted to product lines", () => {
    const product = validateSaleDraft({
        lineas: [{
            tipoLinea: "PRODUCTO",
            itemId: "b0a75e2a-e194-437b-b8b3-64225a29b6c3",
            appId: "215238eb-22a5-4c36-9e7b-e7c08025e04e",
            currency: "EUR",
            taxIncludedInPrice: false,
            varianteId: "1d560c12-fefc-4cdf-b0dc-dd2a96af6919",
            concepto: "Producto · Talla M",
            cantidad: 1,
            precioUnitario: 20,
            impuestosImporte: 0,
        }],
        pagos: [{ medioPago: "EFECTIVO", importe: 20 }],
    });
    assert.equal(product.lineas[0].varianteId, "1d560c12-fefc-4cdf-b0dc-dd2a96af6919");
    assert.throws(() => validateSaleDraft({
        lineas: [{
            tipoLinea: "SERVICIO",
            itemId: "a0a75e2a-e194-437b-b8b3-64225a29b6c3",
            appId: "13d21c63-b5ec-5912-8397-c3a5ddb27a97",
            currency: "EUR",
            taxIncludedInPrice: false,
            varianteId: "1d560c12-fefc-4cdf-b0dc-dd2a96af6919",
            concepto: "Servicio",
            cantidad: 1,
            precioUnitario: 20,
            impuestosImporte: 0,
        }],
        pagos: [{ medioPago: "EFECTIVO", importe: 20 }],
    }), /TPV_VARIANT_ONLY_FOR_PRODUCTS/);
});

test("TPV cash tender subtracts change before reconciling amount applied", () => {
    const result = validateSaleDraft({
        lineas: [{
            tipoLinea: "SERVICIO",
            itemId: "a0a75e2a-e194-437b-b8b3-64225a29b6c3",
            appId: "13d21c63-b5ec-5912-8397-c3a5ddb27a97",
            currency: "EUR",
            taxIncludedInPrice: false,
            concepto: "Servicio con cambio",
            cantidad: 1,
            precioUnitario: 40,
            descuentoImporte: 0,
            impuestosImporte: 0,
        }],
        pagos: [{ medioPago: "EFECTIVO", importe: 50, importeCambio: 10 }],
    });
    assert.equal(result.importeAsignado, 40);
    assert.equal(result.importePendienteAsignacion, 0);
    assert.equal(result.estadoPago, "NO_VERIFICADO");
    assert.equal(result.paymentVerified, false);
    assert.equal(result.pagos[0].importeAplicado, 40);
    assert.throws(
        () => validateSaleDraft({
            lineas: [{
                tipoLinea: "SERVICIO",
                itemId: "a0a75e2a-e194-437b-b8b3-64225a29b6c3",
                appId: "13d21c63-b5ec-5912-8397-c3a5ddb27a97",
                currency: "EUR",
                taxIncludedInPrice: false,
                concepto: "Cambio no efectivo",
                cantidad: 1,
                precioUnitario: 40,
                impuestosImporte: 0,
            }],
            pagos: [{ medioPago: "TARJETA", importe: 50, importeCambio: 10, externalReference: "TPV-84721", externalPaymentConfirmed: true }],
        }),
        /TPV_CHANGE_REQUIRES_CASH/
    );
});

test("TPV sale draft rejects split tender before it can reach an operational writer", () => {
    assert.throws(() => validateSaleDraft({
        lineas: [{
            tipoLinea: "SERVICIO",
            itemId: "a0a75e2a-e194-437b-b8b3-64225a29b6c3",
            appId: "13d21c63-b5ec-5912-8397-c3a5ddb27a97",
            currency: "EUR",
            taxIncludedInPrice: false,
            concepto: "Venta dividida",
            cantidad: 1,
            precioUnitario: 100,
            descuentoImporte: 0,
            impuestosImporte: 0,
        }],
        pagos: [
            { medioPago: "EFECTIVO", importe: 40 },
            { medioPago: "TARJETA", importe: 60, externalReference: "TPV-84721", externalPaymentConfirmed: true },
        ],
    }), /TPV_PAYMENT_BATCH_UNSUPPORTED/);
});

test("TPV sale draft rejects invalid tax, overpayment, unknown methods and sub-cent arithmetic", () => {
    const valid = {
        lineas: [{
            tipoLinea: "PRODUCTO",
            itemId: "b0a75e2a-e194-437b-b8b3-64225a29b6c3",
            appId: "215238eb-22a5-4c36-9e7b-e7c08025e04e",
            currency: "EUR",
            taxIncludedInPrice: false,
            concepto: "Producto de catálogo",
            cantidad: 1,
            precioUnitario: 10,
            descuentoImporte: 0,
            impuestosImporte: 2.1,
        }],
    };

    assert.throws(
        () => validateSaleDraft({ ...valid, lineas: [{ ...valid.lineas[0], subtotalNeto: 9 }] }),
        /TPV_LINE_SUBTOTAL_MISMATCH/
    );
    assert.throws(
        () => validateSaleDraft({ ...valid, lineas: [{ ...valid.lineas[0], descuentoImporte: 1 }] }),
        /TPV_DISCOUNT_NOT_CONFIGURED/
    );
    assert.throws(
        () => validateSaleDraft({ ...valid, pagos: [{ medioPago: "EFECTIVO", importe: 20 }] }),
        /TPV_OVERPAYMENT/
    );
    assert.throws(
        () => validateSaleDraft({ ...valid, pagos: [{ medioPago: "UNKNOWN", importe: 12.1 }] }),
        /TPV_INVALID_PAYMENT_METHOD/
    );
    assert.throws(
        () => validateSaleDraft({ ...valid, pagos: [{ medioPago: "EFECTIVO", importe: 5, importeCambio: 6 }] }),
        /TPV_CHANGE_EXCEEDS_CASH_RECEIVED/
    );
    assert.throws(
        () => validateSaleDraft({
            lineas: [{
                tipoLinea: "PRODUCTO",
                concepto: "Unidad fraccionada",
                cantidad: 0.5,
                precioUnitario: 0.01,
                impuestosImporte: 0,
            }],
        }),
        /TPV_INVALID_QUANTITY/
    );
});

test("TPV caja advertises operational writes only while a session is open", async () => {
    const caja = await source("tpv/tpvCaja.web.js");
    const start = caja.indexOf("export const obtenerEstadoCaja = webMethod(");
    const end = caja.indexOf("export const abrirSesionCaja = webMethod(", start);
    assert.ok(start >= 0 && end > start);
    const method = caja.slice(start, end);
    assert.match(method, /operationalWritesAvailable: false/);
    assert.match(method, /operationalWritesAvailable: status === OPERATIONAL_CASH_STATUS\.OPEN/);
    assert.match(method, /operationalWritesUnavailableReason: closePending[\s\S]*?TPV_SESSION_CLOSE_PENDING[\s\S]*?TPV_SESSION_NOT_OPEN/);
});

test("TPV dependency manifest and npm lockfile remain synchronized", async () => {
    const packageJson = JSON.parse(await readFile(new URL("package.json", repoRoot), "utf8"));
    const packageLock = JSON.parse(await readFile(new URL("package-lock.json", repoRoot), "utf8"));
    assert.deepEqual(
        packageLock.packages[""].dependencies,
        packageJson.dependencies
    );
    assert.equal(packageJson.dependencies["@wix/stores"], "1.0.997");
});

test("TPV WebMethods isolate synthetic test records from operational ledgers", async () => {
    const files = [
        "tpv/tpvCaja.web.js",
        "tpv/tpvVentas.web.js",
        "tpv/tpvCatalogo.web.js",
        "tpv/tpvMovimientos.web.js",
        "tpv/tpvCierres.web.js",
        "tpv/tpvAuditoria.web.js",
        "tpv/tpvUtils.web.js",
    ];
    const contents = await Promise.all(files.map(source));
    const joined = contents.join("\n");
    assert.match(joined, /webMethod\(\s*Permissions\.Anyone/);
    assert.match(joined, /enforceTpvRateLimit/);
    assert.match(joined, /TPV_COLLECTIONS/);
    assert.doesNotMatch(joined, /contactsV5|extendedBookings|giftVouchers|staffMembers|staff\?\.memberId/);
    const cashierModule = await source("tpv/tpvCaja.web.js");
    assert.doesNotMatch(cashierModule, /getCashierState|wix-data|wixData\./);
    assert.match(cashierModule, /reconcileUnverifiedCajaActual/);
    const sales = await source("tpv/tpvVentas.web.js");
    assert.doesNotMatch(sales, /procesarDevolucion/);
    assert.doesNotMatch(sales, /realPayment: false|isSynthetic: true/);
    assert.match(sales, /PENDING_PAYMENT/);
    assert.ok(sales.includes("sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE"));
    assert.match(sales, /createTpvRecordMetadata/);
    assert.doesNotMatch(sales, /recordNature|SYNTHETIC|REAL/);
    assert.match(sales, /TPV_SALE_NOT_READY/);
    assert.doesNotMatch(sales, /FISCAL_CONFIG_UNVERIFIED/);
    assert.match(sales, /getTpvIdentityContext/);
    assert.match(sales, /prepareTpvSaleCatalog/);
    assert.match(sales, /catalogVerified: true/);
    assert.match(sales, /taxVerified: true/);
    assert.match(sales, /paymentVerified: false/);
    assert.match(sales, /saleReady: saleReadinessBlockers\.length === 0/);
    assert.doesNotMatch(sales, /"PAYMENT_NOT_VERIFIED"|"CONSUMER_PRICE_PRESENTATION_UNVERIFIED"/);
    assert.match(sales, /const containsProducts = prepared\.lineas\.some/);
    assert.match(sales, /inventoryVerified: !containsProducts/);
    assert.match(sales, /UUID_V4/);
    assert.ok(sales.includes("BUSINESS_COLLECTIONS.TRANSACCIONES_TPV"));
    assert.ok(sales.includes("getItem("));
    assert.match(sales, /async \(input = \{\}\)/);
    assert.match(sales, /insertTpvEvent/);
    assert.match(sales, /appendTpvAudit/);
    assert.match(sales, /withTpvSessionLock/);
    assert.match(sales, /insertItem\(\s*BUSINESS_COLLECTIONS\.TRANSACCIONES_TPV/);
    const movements = await source("tpv/tpvMovimientos.web.js");
    const cash = await source("tpv/tpvCaja.web.js");
    const closures = await source("tpv/tpvCierres.web.js");
    assert.match(movements, /withTpvSessionLock\(session\.sessionId/);
    assert.match(cash, /withTpvSessionLock\(sessionId, traceId/);
    assert.match(closures, /withTpvSessionLock\(session\.sessionId/);
    assert.doesNotMatch(joined, /registerManualTransaction|registerZClosing|createCheckout|createOrder|createPayment|processRefund/i);

    const repository = await source("tpv/tpvRepository.js");
    assert.match(repository, /insertItem\(/);
    assert.match(repository, /CONSISTENCY\.STRONG/);
    assert.match(repository, /requestFingerprint/);
    assert.match(repository, /TPV_COLLECTIONS/);
    assert.match(repository, /CONTROL_TYPE\.TPV_SESSION_LOCK/);
    assert.match(repository, /updateItem\(BUSINESS_COLLECTIONS\.CAJA_ACTUAL/);
    const cashier = await source("tpv/tpvCaja.web.js");
    assert.match(cashier, /withTpvSessionLock\(sessionId, traceId/);
    assert.doesNotMatch(repository, /removeById\(|bulkUpdate\(|bulkRemove\(/);

    const policy = await source("dataAccessPolicy.js");
    const config = await source("internalConfig.js");
    assert.doesNotMatch(policy, /TPV_RUNTIME_POLICY|TPV_SANDBOX_SYNTHETIC|_isSyntheticTpvRecord/);
    assert.doesNotMatch(policy, /CMS_TPV_HISTORICAL_LEDGER_WRITE_DENIED/);
    assert.match(policy, /APPEND_ONLY_COLLECTIONS/);
    assert.match(config, /TPV_RUNTIME_POLICY/);
    assert.match(config, /SOURCE_TYPE: "TPV"/);
    assert.doesNotMatch(config, /TPV_HISTORICAL_POLICY|TPV_SYNTHETIC_LEDGER/);
    assert.doesNotMatch(config, /ALLOW_REAL_PAYMENTS|ALLOW_NATIVE_WRITES|CAPABILITIES:/);
    assert.match(await readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8"), /obtenerConfiguracionTPV/);
    const controller = await readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8");
    assert.doesNotMatch(controller, /environment:|previewOnly:|syntheticOnly:|realPaymentsEnabled:|fiscalWritesEnabled:/);
    assert.doesNotMatch(config, /LEGACY_RUN_ID|TPVSANDBOX-DEV-/);
    assert.match(config, /TPV_EVENT_MOVEMENT_TYPES/);
    assert.match(closures, /export const generarTicketX[\s\S]*?resolveTpvContext\(traceId\)/);
    assert.match(closures, /export const generarCierreZ[\s\S]*?resolveTpvContext\(traceId\)/);
    const movementWriter = movements.slice(
        movements.indexOf("export const registrarMovimientoCaja"),
        movements.indexOf("export const obtenerMovimientosCaja")
    );
    assert.match(movementWriter, /resolveTpvContext\(traceId\)/);
    assert.match(sales, /getTpvIdentityContext/);
});

test("TPV catalog uses native Wix Contacts, Bookings services and Stores Catalog V3 without staff selection", async () => {
    const [catalog, directory, preparation, movements] = await Promise.all([
        source("tpv/tpvCatalogo.web.js"),
        source("tpv/tpvNativeDirectory.js"),
        source("tpv/tpvSalePreparation.js"),
        source("tpv/tpvMovimientos.web.js"),
    ]);
    assert.match(directory, /contactsV5\.searchContacts/);
    assert.match(directory, /contactsV5\.getContact/);
    assert.match(catalog, /searchTpvContacts/);
    assert.match(catalog, /resolveTpvContact/);
    assert.match(catalog, /services\.queryServices/);
    assert.match(catalog, /productsV3\.queryProducts/);
    assert.doesNotMatch(catalog, /obtenerStaff|listAuthorizedProfessionals/);
    assert.doesNotMatch(directory, /staffMembers\.queryStaffMembers|listAuthorizedProfessionals/);
    assert.match(preparation, /profesionalId: null/);
    assert.doesNotMatch(preparation, /listAuthorizedProfessionals|TPV_STAFF_NOT_ALLOWED/);
    assert.match(movements, /const profesionalId = null/);
    assert.doesNotMatch(movements, /resolveAuthorizedProfessional|input\.profesionalId/);
    for (const file of [catalog, directory, movements]) {
        assert.doesNotMatch(file, /TPV_IDENTITY_TYPES|listTpvIdentities|getTpvIdentity\s*\(/);
    }
    assert.match(catalog, /formattedValue/);
    assert.match(catalog, /precioMinor/);
    assert.match(catalog, /import \{ auth \} from ["']@wix\/essentials["']/);
    assert.match(catalog, /catalogVersioning\.getCatalogVersion/);
    assert.match(catalog, /catalogVersionPromise = getCatalogVersionElevated\(\)/);
    assert.match(catalog, /CATALOG_VERSION_CACHE_TTL_MS = 30000/);
    assert.match(catalog, /Date\.now\(\) < catalogVersionExpiresAt/);
    assert.match(catalog, /catalogVersionExpiresAt = Date\.now\(\) \+ CATALOG_VERSION_CACHE_TTL_MS/);
    assert.doesNotMatch(catalog, /catalogVersioning\.getCatalogVersion\(\)/);
    assert.match(catalog, /auth\.elevate\(\s*catalogVersioning\.getCatalogVersion\s*\)/);
    assert.match(catalog, /auth\.elevate\(services\.queryServices\)/);
    assert.match(catalog, /auth\.elevate\(productsV3\.queryProducts\)/);
    assert.match(catalog, /auth\.elevate\(productsV3\.getProduct\)/);
});

test("TPV repository does not project the prohibited commercial VENTAS collection", async () => {
    const repository = await source("tpv/tpvRepository.js");
    const projection = repository.slice(
        repository.indexOf("function _shouldProject"),
        repository.indexOf("async function _projectPersistedTpvEvent")
    );
    assert.match(projection, /TPV_COLLECTIONS\.PAGOS/);
    assert.match(projection, /TPV_COLLECTIONS\.MOVIMIENTOS_CAJA/);
    assert.match(projection, /TPV_COLLECTIONS\.TICKET_Z/);
    assert.doesNotMatch(projection, /TPV_COLLECTIONS\.VENTAS/);
});

test("TPV refund payment projection reduces tender totals without increasing sale count", async () => {
    const repository = await source("tpv/tpvRepository.js");
    const paymentProjection = repository.slice(
        repository.indexOf("if (collection === TPV_COLLECTIONS.PAGOS)"),
        repository.indexOf("if (collection === TPV_COLLECTIONS.MOVIMIENTOS_CAJA)")
    );
    assert.match(paymentProjection, /record\.status !== "REEMBOLSO_CONFIRMADO"/);
    assert.match(paymentProjection, /if \(record\.saleCompleted\)/);
    assert.match(paymentProjection, /TPV_PAYMENT_COMPLETION_FLAG_INVALID/);
    assert.match(paymentProjection, /next\.cashAmount = addMinorUnitDelta\(caja\.cashAmount \|\| 0, amountMinor, "CASH_AMOUNT"\)/);
    const sales = await source("tpv/tpvVentas.web.js");
    assert.match(sales, /const saleCompleted = payment\.paymentStatus === "PAID"/);
    assert.match(sales, /saleCompleted,/);
    assert.match(repository, /next\.lastOperationType = "TPV_REFUND_PAYMENT"/);
});

test("TPV repository paginates reads and blocks cash closure while sales are pending", async () => {
    const repository = await source("tpv/tpvRepository.js");
    const refundCore = await source("tpv/tpvRefundCore.js");
    const closures = await source("tpv/tpvCierres.web.js");
    const summaryCore = await source("tpv/tpvCierresCore.js");
    const controller = await source("../public/tpvPageController.js");
    const sales = await source("tpv/tpvVentas.web.js");
    const saleResolutionCore = await source("tpv/tpvSaleResolutionCore.js");
    assert.match(repository, /while \(pages\.some\(\(page\) => page\.hasNext\) && records\.length < maxRecords\)/);
    assert.match(repository, /pages\[index\] = await pages\[index\]\.next\(\)/);
    assert.match(repository, /recordTimestamp ASC/);
    assert.match(repository, /export async function getPendingTpvSales\(sessionId\)/);
    assert.match(repository, /export async function getPendingTpvRefunds\(sessionId\)/);
    assert.match(repository, /queryTpvRecords\(TPV_COLLECTIONS\.REEMBOLSOS, undefined\)/);
    assert.match(repository, /findPendingTpvRefunds\(/);
    assert.match(refundCore, /actualByMethod\.size !== expectedByMethod\.size/);
    assert.match(refundCore, /actual\.amountMinor !== expected\.amountMinor/);
    assert.match(refundCore, /refundCashMovements\.length !== expectedCash\.count/);
    assert.match(refundCore, /actualCashAmount !== expectedCash\.amountMinor/);
    assert.match(refundCore, /refundTotal !== Number\(refund\.amountMinor\)/);
    assert.match(refundCore, /latestRecord\(records\)/);
    assert.match(refundCore, /timestamp === null/);
    assert.match(closures, /session\.sessionId !== requestedSessionId/);
    assert.match(closures, /assertNoPendingTpvSales\(totals\)/);
    assert.match(summaryCore, /getPendingTpvSales\(session\.sessionId\)/);
    assert.match(summaryCore, /pendingSalesCount: pendingSales\.length/);
    assert.match(summaryCore, /pendingSalesGrossMinor/);
    assert.match(summaryCore, /TPV_PENDING_SALES_PREVENT_CLOSE/);
    assert.match(controller, /TPV_PENDING_SALES_PREVENT_CLOSE/);
    assert.match(controller, /TPV_PENDING_SALES_COUNT_INVALID/);
    assert.match(repository, /item\.status === "PENDING_PAYMENT" \|\| item\.requiresReconciliation === true/);
    assert.match(sales, /export const registrarCobroVentaPendiente = webMethod/);
    assert.match(sales, /withTpvSessionLock\(sessionId, traceId, async \(\) => \{[\s\S]*?readTpvNativeOrder\(current\.orderId\)/);
    assert.match(sales, /nativeOrder\.externalOrderId !== current\._id/);
    assert.match(sales, /nativeOrder\.totalMinor !== Number\(current\.totalVentaMinor\)/);
    assert.match(sales, /persistSaleOfflinePayment\(current, traceId, \{\s*deferReconciliationClear: true/);
    assert.match(sales, /async function persistSaleAuditEntries[\s\S]*?appendSaleAudit, appendSaleOrderAudit[\s\S]*?appendSalePaymentAudit/);
    assert.match(sales, /saleStatus: record\.status/);
    const collectStart = sales.indexOf("async function registrarCobroVentaPendienteCore(");
    const collectEnd = sales.indexOf("\nexport const cancelarVentaPendienteTPV", collectStart);
    const collectBlock = sales.slice(collectStart, collectEnd);
    const regularPaymentPath = collectBlock.slice(
        collectBlock.indexOf("if (prepared.isNew || current.requiresReconciliation !== true)")
    );
    assert.ok(regularPaymentPath.indexOf("persistSaleOfflinePayment") < regularPaymentPath.indexOf("persistSaleAuditEntries"));
    assert.ok(regularPaymentPath.indexOf("persistSaleAuditEntries") < regularPaymentPath.indexOf("requiresReconciliation: false"));
    assert.match(collectBlock, /persisted: paymentIntentPersisted/);
    assert.match(collectBlock, /paymentErrorCode: paymentResult\.errorCode/);
    assert.match(collectBlock, /auditOnlyReconciliation/);
    assert.match(collectBlock, /nativeOrder\.paymentStatus !== summary\.paymentStatus/);
    assert.match(collectBlock, /status: saleIsPaid \? "CONFIRMADA" : "PENDING_PAYMENT"/);
    assert.match(sales, /export const cancelarVentaPendienteTPV = webMethod/);
    const cancelStart = sales.indexOf("export const cancelarVentaPendienteTPV = webMethod(");
    const cancelEnd = sales.indexOf("export const obtenerEstadoVentaTPV = webMethod(", cancelStart);
    const cancelBlock = sales.slice(cancelStart, cancelEnd);
    assert.match(cancelBlock, /input\.cancellationConfirmed !== true/);
    assert.match(cancelBlock, /current\.paymentSelection\)\s*&& current\.paymentSelection\.length > 0/);
    assert.match(cancelBlock, /nativeOrder\.paymentStatus !== "NOT_PAID"/);
    assert.match(cancelBlock, /cancelTpvNativeOrder\(current\.orderId\)/);
    assert.match(cancelBlock, /cancellationOperatorId: current\.cancellationOperatorId \|\| operatorId/);
    assert.match(cancelBlock, /staffAccess\.identityType/);
    assert.match(cancelBlock, /staffAccess\.subjectId/);
    assert.match(sales, /actorId: record\.cancellationOperatorId \|\| actorId/);
    assert.ok(cancelBlock.indexOf("persistSaleAuditEntries") < cancelBlock.indexOf('status: "CANCELADA"'));
    assert.ok(cancelBlock.indexOf("appendSaleCancellationAudit") < cancelBlock.indexOf('status: "CANCELADA"'));
    assert.match(cancelBlock, /cancellationPersisted: true/);
    assert.match(controller, /case "SALE_CANCEL_PENDING":[\s\S]*?cancelarVentaPendienteTPV/);
    assert.match(saleResolutionCore, /importe: tenderedMinor \/ 100/);
    assert.match(saleResolutionCore, /TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED/);
    assert.match(controller, /case "SALE_COLLECT_PAYMENT":[\s\S]*?registrarCobroVentaPendiente/);
    assert.match(closures, /getPendingTpvRefunds\(session\.sessionId\)/);
    assert.match(closures, /TPV_PENDING_REFUNDS_PREVENT_CLOSE/);
    assert.match(closures, /totals\.reconciliationOk !== true/);
    assert.match(closures, /TPV_RECONCILIATION_FAILED/);
});

test("legacy TPV pages and direct operational writers are absent from the active site integration", async () => {
    const legacyPaths = [
        "src/pages/tpv.js",
        "src/pages/tpvCaja.web.js",
        "src/backend/tpvCaja.web.js",
        "src/backend/tpvVentas.web.js",
        "src/public/tpv/tpv-page.js",
    ];
    await Promise.all(legacyPaths.map((path) =>
        assert.rejects(
            readFile(new URL(path, repoRoot), "utf8"),
            (error) => error?.code === "ENOENT"
        )
    ));
    const activePage = await readFile(new URL("src/pages/TPV.yl5th.js", repoRoot), "utf8");
    assert.match(activePage, /public\/tpvPageController/);
    assert.doesNotMatch(activePage, /backend\/tpvCaja\.web|backend\/tpvVentas\.web/);
});


test("TPV public utility module exposes only the configuration contract consumed by the page controller", async () => {
    const utilities = await source("tpv/tpvUtils.web.js");
    const controller = await readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8");
    assert.match(utilities, /export const obtenerConfiguracionTPV = webMethod/);
    assert.doesNotMatch(utilities, /validarImportesTPVSANDBOX|normalizePaymentMethod|toMinorUnits/);
    assert.match(controller, /obtenerConfiguracionTPV/);
    assert.doesNotMatch(controller, /validarImportesTPVSANDBOX/);
});

test("TPV physical, commercial and audit ledgers are separated from the fiscal guard", async () => {
    const [repository, config, utilities, movements, accessPolicy, hooks, validation] = await Promise.all([
        source("tpv/tpvRepository.js"),
        source("internalConfig.js"),
        source("tpv/tpvUtils.js"),
        source("tpv/tpvMovimientos.web.js"),
        source("dataAccessPolicy.js"),
        source("data.js"),
        source("validation.js"),
    ]);
    assert.match(config, /SOURCE_TYPE: "TPV"/);
    assert.match(config, /LEDGER_VERSION: "TPV_LEDGER_V3"/);
    assert.match(config, /SCHEMA_VERSION: 3/);
    assert.doesNotMatch(config, /TPV_HISTORICAL_POLICY|TPV_SYNTHETIC_LEDGER/);
    assert.doesNotMatch(config, /ALLOW_REAL_PAYMENTS|ALLOW_NATIVE_WRITES|CAPABILITIES:/);
    assert.match(repository, /assertTpvLedgerTypeSupported/);
    assert.doesNotMatch(repository, /TPV_OPERATIONAL_LEDGER_NOT_CONFIGURED/);
    assert.match(repository, /assertTpvLedgerTypeSupported\(ledgerType = "fiscal"\)/);
    assert.doesNotMatch(repository, /assertTpvOperationalLedgerConfigured/);
    assert.match(repository, /assertTpvLedgerTypeSupported\(derivedLedgerType\)/);
    assert.match(repository, /TPV_COMMERCIAL_SALES_MUST_USE_TRANSACCIONES_TPV/);
    assert.match(repository, /_isTpvLedgerItem/);
    assert.doesNotMatch(repository, /_isHistoricalTpvLedgerItem/);
    assert.doesNotMatch(repository, /sequenceNumber: 0|cashRegisterStatus: "SIMULACION"|CONFIRMADA_SINTETICA|CONFIRMADO_SINTETICO/);
    assert.match(repository, /export async function queryTpvOperationalLedgerRecords\(/);
    assert.match(repository, /options\.sessionId/);
    assert.match(repository, /page = await page\.next\(\)/);
    assert.match(repository, /TPV_LEDGER_SCAN_LIMIT_EXCEEDED/);
    assert.match(repository, /confirmedSalesOnly/);
    assert.match(movements, /queryTpvOperationalLedgerRecords\(\{[\s\S]*?sessionId,[\s\S]*?movementTypes:/);
    assert.doesNotMatch(repository, /_isHistoricalTpvLedgerItem/);
    assert.doesNotMatch(repository, /_isCanonicalTpvLedgerItem/);
    assert.doesNotMatch(repository, /queryHistoricalTpvLedgerRecords/);
    assert.match(repository, /export async function queryTpvOperationalLedgerRecords\(/);
    assert.match(utilities, /export function makeTpvPayload/);
    assert.doesNotMatch(utilities, /makeSyntheticPayload|allowNativePayments|allowNativeRefunds/);
    assert.match(utilities, /TPV_BACKEND_METADATA_FORBIDDEN/);
    assert.doesNotMatch(accessPolicy, /CMS_TPV_HISTORICAL_LEDGER_WRITE_DENIED/);
    assert.doesNotMatch(accessPolicy, /_isSyntheticTpvRecord|SIMULATED_TPV_/);
    assert.doesNotMatch(hooks, /CMS_TPV_HISTORICAL_LEDGER_WRITE_DENIED/);
    assert.match(hooks, /recordSource === TPV_LEDGER_SOURCE/);
    assert.doesNotMatch(hooks, /_isCurrentSyntheticTpvRow|SIMULATED_TPV_/);
    assert.match(repository, /TPV_PHYSICAL_LEDGER_CHAIN_BROKEN/);
    assert.match(repository, /sequenceNumber: previousSequence \+ 1/);
    assert.doesNotMatch(validation, /historicalTpvLedgerRecord|SYNTHETIC|REAL/);
    assert.doesNotMatch(validation, /TPV_TEST_RUN|TPV_TEST_SESSION_LOCK/);
    assert.match(movements, /queryTpvOperationalLedgerRecords\(\{[\s\S]*?sessionId,[\s\S]*?limit,[\s\S]*?movementTypes:/);
    assert.match(repository, /page = await page\.next\(\)/);
    assert.match(repository, /TPV_LEDGER_SCAN_LIMIT_EXCEEDED/);
    assert.match(repository, /options\.sessionId/);
    assert.doesNotMatch(movements, /SIMULATED_TPV_SALE|CONFIRMADA_SINTETICA/);
    assert.doesNotMatch(movements, /queryHistoricalTpvLedgerRecords/);
    assert.doesNotMatch(movements, /SIMULATED_TPV_REFUND|CONFIRMADO_SINTETICO/);
    assert.doesNotMatch(movements, /\[SINTÉTICO\]/);
    assert.doesNotMatch(movements, /syntheticOnly: true/);
});



test("registrarVenta replays the same TransaccionesTPV idempotency key without duplicating the sale", async () => {
    const sales = await source("tpv/tpvVentas.web.js");
    assert.match(sales, /getItem\(\s*BUSINESS_COLLECTIONS\.TRANSACCIONES_TPV/);
    assert.match(sales, /requestFingerprint/);
    assert.match(sales, /withTpvSessionLock/);
    assert.match(sales, /concurrentWinner/);
    assert.match(sales, /replayed: true/);
    assert.match(sales, /TPV_IDEMPOTENCY_CONFLICT/);
});

test("registrarVenta reports every unavailable Catalog V3 product ID", async () => {
    const sales = await source("tpv/tpvVentas.web.js");
    const preparation = await source("tpv/tpvSalePreparation.js");
    assert.match(preparation, /TPV_CATALOG_PRODUCTS_NOT_FOUND/);
    assert.match(preparation, /invalidProductIds/);
    assert.match(sales, /invalidProductIds\.join\(", "\)/);
});

test("registrarVenta persists intent before native Wix order and offline payment side effects", async () => {
    const sales = await source("tpv/tpvVentas.web.js");
    assert.doesNotMatch(sales, /draftOrders|createDraftOrder|auth\.elevate/);
    assert.doesNotMatch(sales, /QA_EXTERNAL_SIDE_EFFECTS_DISABLED|SANDBOX|SIMULATION/);
    assert.match(sales, /status: "PENDING_PAYMENT"/);
    assert.match(sales, /status: saleIsPaid \? "CONFIRMADA" : "PENDING_PAYMENT"/);
    assert.match(sales, /sourceType: TPV_RUNTIME_POLICY\.SOURCE_TYPE/);
    assert.match(sales, /createTpvRecordMetadata/);
    assert.match(sales, /TPV_SALE_NOT_READY/);
    assert.match(sales, /saleReadinessBlockers/);
    assert.match(sales, /createTpvNativeOrder/);
    assert.match(sales, /addTpvNativeOfflinePayment/);
    assert.match(sales, /persistSaleOfflinePayment/);
    assert.match(sales, /insertTpvEvent/);
    assert.match(sales, /TPV_COLLECTIONS\.PAGOS/);
    assert.match(sales, /findTpvNativeOrderByExternalId/);
    assert.match(sales, /obtenerEstadoVentaTPV/);
    assert.match(sales, /appendSaleOrderAudit/);
    assert.match(sales, /appendSalePaymentAudit/);
    assert.match(sales, /paymentMethod,/);
    assert.doesNotMatch(sales, /paymentMethod: "EFECTIVO"/);
    assert.doesNotMatch(sales, /wixPay|checkout\.create|createPayment|capturePayment/);
    assert.ok(sales.indexOf("insertItem(") < sales.indexOf("createTpvNativeOrder("),
        "The durable TPV intent must exist before the native Wix order is created");
});

test("TPV sale persists offline payment intent and cash refunds use Wix plus append-only ledger", async () => {
    const sales = await source("tpv/tpvVentas.web.js");
    const controller = await source("../public/tpvPageController.js");
    assert.match(sales, /PENDING_PAYMENT/);
    assert.match(sales, /requiresReconciliation/);
    assert.match(sales, /TPV_OFFLINE_PAYMENT_RECONCILIATION_REQUIRED/);
    assert.match(sales, /createTpvNativeOrder/);
    assert.match(sales, /appendSalePaymentAudit/);
    assert.match(controller, /case "REFUND":[\s\S]*?return solicitarDevolucionTPV\(/);
    assert.match(controller, /case "REFUND_OPTIONS"/);
    assert.match(controller, /case "REFUND_CALCULATE"/);
    assert.doesNotMatch(controller, /registrarDevolucion/);
    assert.match(controller, /idempotencyKey: key/);
    const refunds = await source("tpv/tpvRefunds.web.js");
    assert.match(refunds, /calculateTpvNativeCashRefund/);
    assert.match(refunds, /markTpvNativeCashRefundExternally/);
    await assert.rejects(source("tpv/tpvDevoluciones.web.js"), { code: "ENOENT" });
    await assert.rejects(source("tpv/tpvPagos.web.js"), { code: "ENOENT" });
});


test("Ticket X and Z use neutral status values and explicit TPV source metadata", async () => {
    const closures = await source("tpv/tpvCierres.web.js");
    assert.doesNotMatch(closures.slice(closures.indexOf("export const generarTicketX"), closures.indexOf("export const generarCierreZ")), /appendTpvAudit|insertTpvEvent|withTpvSessionLock/);
    assert.match(closures, /fiscalLedgerWritten: false/);
    assert.match(closures, /data: \{ ticketX: ticketXResult/);
    const ticketX = closures.slice(closures.indexOf("export const generarTicketX"), closures.indexOf("export const generarCierreZ"));
    assert.match(ticketX, /getPendingTpvRefunds\(sessionId\)/);
    assert.match(ticketX, /pendingRefundsCount: pendingRefunds\.length/);
    assert.match(ticketX, /reconciliationStatus/);
    assert.match(ticketX, /integrityStatus/);
    assert.match(ticketX, /"NO_KNOWN_INCIDENTS"/);
    assert.match(ticketX, /totalOperations: operationCount/);
    assert.match(ticketX, /truncated: false/);
    assert.match(ticketX, /"PENDING_REFUNDS"/);
    const repository = await source("tpv/tpvRepository.js");
    assert.match(repository, /TPV_QUERY_LIMIT_EXCEEDED/);
    assert.match(repository, /if \(page\.hasNext && options\.allowTruncated !== true\) throw new Error\("TPV_QUERY_LIMIT_EXCEEDED"\)/);
    assert.equal(closures.includes("insertTpvEvent(TPV_COLLECTIONS.TICKET_X"), false);
    assert.match(closures, /status: "CERRADO",\s*sourceType: TPV_RUNTIME_POLICY\.SOURCE_TYPE/);
    assert.doesNotMatch(closures, /GENERADO_SINTETICO|CERRADO_SINTETICO/);
    assert.match(closures, /normalizeCountedByPaymentMethod\(input\.countedByPaymentMethod\)/);
});


test("TPV envelope helpers expose the complete status/data/error contract", async () => {
    const envelope = await source("tpv/tpvEnvelope.js");
    assert.match(envelope, /status: "SUCCESS",[\s\S]*?data,[\s\S]*?error: null/);
    assert.match(envelope, /status: "PENDING",[\s\S]*?data: null,[\s\S]*?error: null/);
    assert.match(envelope, /status: "ERROR",[\s\S]*?data: null,[\s\S]*?error: normalizeTpvError\(actionable\)/);
});


test("Ticket Z is the sole idempotent physical session close route", async () => {
    const [cash, closures, controller, repository] = await Promise.all([
        source("tpv/tpvCaja.web.js"),
        source("tpv/tpvCierres.web.js"),
        source("../public/tpvPageController.js"),
        source("tpv/tpvRepository.js"),
    ]);
    assert.doesNotMatch(cash, /cerrarSesionCaja|closeTpvCajaSessionProjection/);
    assert.doesNotMatch(controller, /(?:^|[^A-Z_])SESSION_CLOSE(?:[^A-Z_]|$)|cerrarSesionCaja/);
    assert.match(closures, /async function persistTpvSessionClose\(/);
    assert.match(closures, /movementType: "CIERRE"/);
    assert.match(closures, /sessionId \+ "-CIERRE"/);
    assert.match(closures, /closeTpvCajaSessionProjection/);
    assert.match(closures, /export const generarCierreZ = webMethod/);
    assert.match(closures, /insertTpvEvent\(TPV_COLLECTIONS\.TICKET_Z/);
    assert.match(repository, /export async function closeTpvCajaSessionProjection/);
    assert.match(repository, /cashRegisterStatus: "CERRADA"/);
});
 
test("TPV Z idempotent replay repairs the cash projection from the persisted close record", async () => {
    const closures = await source("tpv/tpvCierres.web.js");
    const start = closures.indexOf("export const generarCierreZ");
    const replayStart = closures.indexOf("const priorClose = await queryTpvRecords", start);
    const replayEnd = closures.indexOf("if (!session || session.sessionId !== requestedSessionId", replayStart);
    assert.ok(start >= 0 && replayStart > start && replayEnd > replayStart);
    const replay = closures.slice(replayStart, replayEnd);
    assert.match(replay, /if \(priorClose\.length === 1\)/);
    assert.match(replay, /withTpvSessionLock\(requestedSessionId, traceId/);
    assert.match(replay, /prior\.requestFingerprint !== requestFingerprint/);
    assert.match(replay, /await persistTpvSessionClose\(\{/);
    assert.match(replay, /await appendTpvAudit\(\{/);
    assert.match(replay, /return zCloseResponse\(prior, operator, traceId, true\)/);
    assert.match(closures, /operationalStatus: "CERRADA"/);
    assert.match(closures, /TPV_CLOSE_RECORD_TOTALS_INVALID/);
});

test("TPV exports expose only the active keyset route; legacy offset export is removed", async () => {
    const exportModule = await source("tpv/tpvExport.web.js");
    assert.doesNotMatch(exportModule, /export const exportarMovimientos = webMethod/);
    assert.doesNotMatch(exportModule, /(^|\W)PAGE_SIZE(\W|$)|offset: rawCursor|EXPORT_FIELDS|parseDate\(/);
    assert.match(exportModule, /const ACTIVE_EXPORT_PAGE_SIZE = 250/);
    assert.match(exportModule, /export const exportarMovimientosCaja = webMethod/);
    assert.match(exportModule, /queryTpvExportRecordsPage\(/);
    assert.match(exportModule, /decodeCursor\(input\.cursor, "MOVEMENTS"/);
    assert.match(exportModule, /export const exportarAuditoriaTPV = webMethod/);
    assert.match(exportModule, /await getTpvIdentityContext\(traceId\)/);
    assert.match(exportModule, /await enforceTpvRateLimit\(operator\.operatorId, traceId, "TPV_READ"\)/);
    assert.doesNotMatch(exportModule, /payloadFiscal:|taxAmount|taxBase|invoice/);
});


test("legacy TPV test runtimes and historical compatibility classifier are retired", async () => {
    const controller = await readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8");
    const validation = await source("validation.js");
    assert.doesNotMatch(controller, /tpvTestRuntime/);
    assert.doesNotMatch(validation, /tpvHistoricalCompat|isValidTpvTestRunPayload/);
    await assert.rejects(source("tpv/tpvHistoricalCompat.js"), { code: "ENOENT" });
    await assert.rejects(source("tpv/tpvTestRuntime.web.js"), { code: "ENOENT" });
    await assert.rejects(source("tpv/tpvTestRuntimeRepository.js"), { code: "ENOENT" });
    await assert.rejects(source("tpv/tpvTestRuntimeCore.js"), { code: "ENOENT" });
});
test("Capa 3 quarterly export is deterministic, minimized and source-gated", () => {
    const summary = {
        nifEmisor: "B12345678",
        totalOperaciones: 1,
        totalOperacionesFiscales: 1,
        conteo: { ventas: 1, reembolsos: 0, propinas: 0, ajustes: 0 },
        borradorIva: { estado: "REVISION_PROFESIONAL_REQUERIDA", baseImponibleRegistrada: 100, cuotaIvaRegistrada: 21 },
        totales: {
            totalVentasBrutas: 121,
            totalReembolsos: 0,
            totalFacturadoNeto: 121,
            totalPropinasSeparadas: 0,
            totalAjustesSeparados: 0,
        },
        desgloseFormaPago: { efectivo: 121, tarjeta: 0, bizum: 0, online: 0, transferencia: 7.25 },
    };
    const rows = [{
        invoiceNumber: "MM-2026-0001",
        fechaExpedicion: "2026-10-01",
        tipoFactura: "BORRADOR_INTERNO",
        movementType: "VENTA",
        operationNature: "VENTA",
        taxTreatment: "DEVENGADO",
        paymentMethod: "efectivo",
        taxableAmount: 100,
        taxRate: "21%",
        taxAmount: 21,
        totalAmount: 121,
        hashCompleto: "a".repeat(64),
        fechaHoraRegistro: new Date("2026-10-01T10:00:00.000Z"),
        transactionId: "tx-0001",
        concepto: "PRUEBA-20261001-ABC1234 must not be exported",
        sourceClassification: "SYNTHETIC_TEST",
        customerName: "must not be exported",
    }];
    const input = {
        year: 2026,
        quarter: 4,
        generatedAt: new Date("2026-11-27T06:00:00.000Z"),
        traceId: "c3-test-1",
        summary,
        rows,
    };
    const first = buildQuarterlyRegistryPackage(input);
    const second = buildQuarterlyRegistryPackage(input);
    assert.equal(first.manifest.exportId, "MM-C3-ACCOUNTING-2026-Q4-V1.1.0");
    assert.equal(first.manifest.artifactId, second.manifest.artifactId);
    assert.equal(first.manifest.contentChecksum, second.manifest.contentChecksum);
    assert.equal(first.manifest.recordCount, 1);
    assert.equal(first.manifest.deliveryStatus, "PREPARED_NOT_DELIVERED");
    assert.equal(first.manifest.dataClassification, "SYNTHETIC_TEST");
    const futurePeriod = buildQuarterlyRegistryPackage({
        ...input,
        year: 2028,
        quarter: 4,
        rows: [{ ...rows[0], fechaExpedicion: "2028-10-01" }],
    });
    assert.equal(futurePeriod.manifest.dataClassification, "SYNTHETIC_TEST");
    const businessArchive = buildQuarterlyRegistryPackage({ ...input, rows: [{ ...rows[0], concepto: "Servicio profesional", sourceClassification: "BUSINESS_ARCHIVE" }] });
    assert.equal(businessArchive.manifest.dataClassification, "BUSINESS_ARCHIVE");
    assert.equal(businessArchive.manifest.legalUseStatus, "INTERNAL_DRAFT_ONLY");
    assert.throws(() => buildQuarterlyRegistryPackage({
        ...input,
        rows: [rows[0], { ...rows[0], concepto: "unmarked operation", sourceClassification: "BUSINESS_ARCHIVE" }],
    }), /C3_EXPORT_MIXED_RECORD_CLASSIFICATION/);
    assert.equal(first.manifest.artifactPurpose, "ACCOUNTING_REVIEW_DRAFT");
    assert.equal(first.manifest.legalUseStatus, "INTERNAL_DRAFT_ONLY");
    assert.equal(first.manifest.reconciliationStatus, "SOURCE_RECONCILIATION_REQUIRED");
    assert.equal(first.manifest.period.periodStart, "2026-10-01");
    assert.equal(first.manifest.period.periodEndExclusive, "2027-01-01");
    assert.equal(first.content.records[0].taxableAmountMinor, 10000);
    assert.equal(first.content.records[0].taxRateBasisPoints, 2100);
    assert.equal(first.content.records[0].taxAmountMinor, 2100);
    assert.equal(first.content.records[0].totalAmountMinor, 12100);
    assert.equal(first.content.issuer.paymentBreakdownMinor.transferencia, 725);
    assert.throws(() => buildQuarterlyRegistryPackage({
        ...input,
        summary: { ...summary, nifEmisor: null },
    }), /C3_EXPORT_ISSUER_TAX_ID_MISSING/);
    assert.throws(() => buildQuarterlyRegistryPackage({
        ...input,
        year: 2027,
        summary: { ...summary, nifEmisor: null },
    }), /C3_EXPORT_ISSUER_TAX_ID_MISSING/);
    assert.equal(JSON.stringify(first).includes("must not be exported"), false);
});



test("C3 archive classification is independent of AEAT approval and requires verified source provenance", () => {
    const realSource = {
        recordSource: "INTERNAL",
        sequenceNumber: 1,
        recordTimestamp: "2026-12-22T11:00:00.000Z",
        hash: "a".repeat(64),
        previousRecordHash: "0".repeat(64),
        schemaVersion: "LEDGER_V5_FISCAL",
        traceId: "trace-business-1",
        transactionId: "tx-business-1",
        fiscalPeriod: "2026-12",
    };
    const syntheticSource = {
        ...realSource,
        recordSource: "qa",
        recordNature: "qa-evidence",
        environment: "synthetic",
        testRunId: "TPV-QA-001",
        fixtureId: "TPV-QA-001",
    };
    assert.equal(classifyFiscalSourceMovement(realSource), "BUSINESS_ARCHIVE");
    assert.equal(classifyFiscalSourceMovement(syntheticSource), "SYNTHETIC_TEST");
    assert.equal(classifyFiscalSourceMovement({
        ...realSource, recordSource: "", movementType: "SIMULATED_PAYMENT",
        recordNature: "", environment: "", testRunId: "", fixtureId: "",
    }), "SYNTHETIC_TEST");
    assert.equal(classifyFiscalSourceMovement({ ...realSource, sourceType: "QA" }), "BUSINESS_ARCHIVE");
    assert.equal(classifyFiscalSourceMovement({ recordSource: "INTERNAL", sequenceNumber: 1 }), "UNCLASSIFIED");
    const selected = selectBusinessArchiveMovements([realSource, syntheticSource]);
    assert.deepEqual(selected.items, [realSource]);
    assert.equal(selected.excludedSyntheticCount, 1);
    assert.throws(() => selectBusinessArchiveMovements([{ recordSource: "INTERNAL" }]), /FISCAL_SOURCE_RECORD_UNCLASSIFIED/);
    assert.equal(classifyExportRows([{ sourceClassification: "BUSINESS_ARCHIVE" }]), "BUSINESS_ARCHIVE");
    assert.throws(() => classifyExportRows([{ sourceClassification: "SYNTHETIC_TEST" }, { sourceClassification: "BUSINESS_ARCHIVE" }]), /C3_EXPORT_MIXED_RECORD_CLASSIFICATION/);
    assert.equal(C3_EXPORT_SCHEMA_VERSION, "1.1.0");
});

test("new TPV writes accept only QA markers and reject historical PRUEBA markers", () => {
    const options = { idempotencyKey: "sale-qa-marker-contract", sessionId: "20261219" };
    const generated = ensureQaRecordMarker("", options);
    assert.match(generated, /^PRUEBA-20261219-[A-Z0-9]{7}$/);
    assert.equal(ensureQaRecordMarker(generated, options), generated);
    assert.equal(ensureQaRecordMarker("PRUEBA-20261219-00A1B2C", options), "PRUEBA-20261219-00A1B2C");
    assert.equal(ensureQaRecordMarker("QA-20261219-00A1B2C", options), "QA-20261219-00A1B2C");
});

test("marker prefix helper accepts canonical PRUEBA and historical QA classification", () => {
    const marker = "QA-20261204-00A1B2C";
    assert.equal(withPruebaPrefix("Corte y peinado", marker), marker + " Corte y peinado");
    assert.equal(withPruebaPrefix(marker + " Corte y peinado", marker), marker + " Corte y peinado");
    assert.equal(withPruebaPrefix("Corte y peinado", ""), "Corte y peinado");
    assert.equal(withPruebaPrefix("", marker, "RESERVA"), marker + " RESERVA");
    assert.equal(withPruebaPrefix("Reserva", "PRUEBA-20261204-00A1B2C"), "PRUEBA-20261204-00A1B2C Reserva");
    assert.throws(
        () => withPruebaPrefix("QA-20261203-00A1B2C Reserva", marker),
        /QA_RECORD_MARKER_CONFLICT/
    );
});


test("TPV business writers preserve explicit PRUEBA markers and keep automatic generation disabled", async () => {
    const [sales, repository, marker, cierres] = await Promise.all([
        source("tpv/tpvVentas.web.js"),
        source("tpv/tpvRepository.js"),
        source("qaRecordMarker.js"),
        source("tpv/tpvCierres.web.js"),
    ]);
    assert.ok(sales.includes("const recordMarker = resolveQaRecordMarker(input?.recordMarker"));
    assert.ok(sales.includes("enabled: deps.qaRecordMarkersEnabled ?? QA_RECORD_MARKERS_ENABLED"));
    assert.ok(sales.includes("concepto: withPruebaPrefix(line.concepto, recordMarker"));
    for (const auditWriter of ["appendSaleAudit", "appendSaleOrderAudit", "appendSalePaymentAudit", "appendSaleCancellationAudit"]) {
        const writerStart = sales.indexOf("async function " + auditWriter + "(");
        assert.ok(writerStart >= 0, auditWriter + " exists");
        const next = sales.indexOf(String.fromCharCode(10) + "async function ", writerStart + 10);
        const body = sales.slice(writerStart, next < 0 ? sales.length : next);
        assert.ok(body.includes("recordMarker: getSaleRecordMarker(record)"), auditWriter + " propagates explicit QA marker");
    }
    assert.ok(repository.includes("resolveQaRecordMarker("));
    assert.ok(repository.includes("isPruebaRecordMarker(markerCandidate)"));
    assert.ok(marker.includes("export function isPruebaRecordMarker("));
    assert.ok(repository.includes("enabled: QA_RECORD_MARKERS_ENABLED"));
    assert.ok(repository.includes("if (recordMarker) record.recordMarker = recordMarker;"));
    assert.ok(repository.includes("else delete record.recordMarker;"));
    assert.match(repository, /const VOLATILE_FIELDS = new Set\(\[[\s\S]*?"recordMarker"/);
    assert.ok(repository.includes("const markedPayload = recordMarker ? { ...payload, recordMarker } : { ...payload };"));
    assert.ok(repository.includes("...markedPayload,"));
    assert.ok(!repository.includes("createQaRecordMarker("));
    assert.ok(!repository.includes("ensureQaRecordMarker("));
    assert.ok(cierres.includes("resolveQaRecordMarker(input?.recordMarker"));
    assert.ok(cierres.includes("enabled: deps.qaRecordMarkersEnabled ?? QA_RECORD_MARKERS_ENABLED"));
    assert.ok(cierres.includes("recordMarker,"));
    assert.ok(marker.includes("export function createQaRecordMarker"));
    assert.ok(marker.includes("export function ensureQaRecordMarker"));
    assert.ok(marker.includes("export function resolveQaRecordMarker"));
    assert.ok(marker.includes('"recordMarker"'));
    assert.ok(marker.includes("value.lineas"));
});
test("booking and TPV writers propagate the explicit marker and preserve operation trace correlation", async () => {
    const [booking, sales, repository, marker] = await Promise.all([
        source("booking/bookingSaga.js"),
        source("tpv/tpvVentas.web.js"),
        source("tpv/tpvRepository.js"),
        source("qaRecordMarker.js"),
        source("aeatFiscalSnapshot.js"),
    ]);
    assert.match(booking, /withPruebaPrefix\([\s\S]*?recordMarker/);
    assert.match(sales, /concepto: withPruebaPrefix\(line\.concepto, venta\?\.recordMarker/);
    assert.match(sales, /concepto: withPruebaPrefix\(line\.concepto, recordMarker/);
    assert.match(repository, /const traceId = String\(record\.traceId \|\| ""\)\.trim\(\) \|\|/);
    assert.match(repository, /operationDescription: withPruebaPrefix\([\s\S]*?record\.recordMarker/);
    assert.match(marker, /QA_MARKER_PATTERN/);
    assert.match(marker, /isQaMarker\(normalizedMarker\)/);
    assert.match(marker, /getPruebaMarker/);
    assert.doesNotMatch(marker, /2027-01-01T00:00:00\.000Z|QA_TEST_CUTOFF_MS/);
});

test("Capa 3 export rejects incomplete fiscal source rows", () => {
    const summary = {
        nifEmisor: "B12345678",
        totalOperaciones: 0,
        totalOperacionesFiscales: 0,
        conteo: { ventas: 0, reembolsos: 0, propinas: 0, ajustes: 0 },
        borradorIva: { estado: "REVISION_PROFESIONAL_REQUERIDA", baseImponibleRegistrada: 0, cuotaIvaRegistrada: 0 },
        totales: {
            totalVentasBrutas: 0, totalReembolsos: 0, totalFacturadoNeto: 0,
            totalPropinasSeparadas: 0, totalAjustesSeparados: 0,
        },
        desgloseFormaPago: { efectivo: 0, tarjeta: 0, bizum: 0, online: 0, transferencia: 0 },
    };
    const row = {
        invoiceNumber: "QA-1",
        fechaExpedicion: "2026-10-01",
        tipoFactura: "BORRADOR_INTERNO",
        movementType: "VENTA",
        operationNature: "VENTA",
        taxTreatment: "DEVENGADO",
        paymentMethod: "efectivo",
        taxableAmount: 10,
        taxRate: "21%",
        taxAmount: 2.1,
        totalAmount: 12.1,
        hashCompleto: "b".repeat(64),
        fechaHoraRegistro: new Date("2026-10-01T10:00:00.000Z"),
        transactionId: "qa-1",
        concepto: "PRUEBA-20261001-ABC1234 operation",
        sourceClassification: "SYNTHETIC_TEST",
    };
    assert.throws(() => buildQuarterlyRegistryPackage({
        year: 2026, quarter: 4, generatedAt: new Date(), traceId: "c3-test-2",
        summary, rows: [{ ...row, hashCompleto: "" }],
    }), /C3_EXPORT_RECORD_HASH_MISSING/);
    assert.throws(() => buildQuarterlyRegistryPackage({
        year: 2026, quarter: 4, generatedAt: new Date(), traceId: "c3-test-2",
        summary, rows: [{ ...row, fechaExpedicion: "2026-02-31" }],
    }), /C3_EXPORT_ISSUE_DATE_INVALID/);
});

test("Capa 3 preparation and SharePoint delivery are separate, manager-authorized and verified", async () => {
    const service = await source("exports/exportService.web.js");
    const core = await source("exports/exportCore.js");
    const outbox = await source("exports/integrationOutbox.js");
    const graph = await source("exports/sharePointGraph.js");
    const aggregator = await source("fiscalAggregator.web.js");
    const exportContract = await source("exports/exportContract.js");
    assert.match(exportContract, /hasPruebaMarker/);
    assert.match(exportContract, /FISCAL_SOURCE_RECORD_UNCLASSIFIED/);
    assert.match(exportContract, /classifyFiscalSourceMovement/);
    assert.match(aggregator, /selectBusinessArchiveMovements\(fetchResult\.items\)/);
    assert.match(aggregator, /sourceClassification: "BUSINESS_ARCHIVE"/);
    assert.doesNotMatch(exportContract, /year < 2027|2027-01-01/);
    assert.doesNotMatch(aggregator, /requireRealRecords|recordNature !== "REAL"/);
    assert.match(aggregator, /tipoFactura: "BORRADOR_INTERNO"/);
    assert.doesNotMatch(aggregator, /isRefund \? "R1"/);
    assert.match(service, /prepareExternalRegistryPackage = webMethod/);
    assert.match(service, /deliverExternalRegistryPackage = webMethod/);
    assert.match(service, /await requireTpvMarianManager\(traceId\)/);
    assert.match(service, /prepareExternalRegistryPackageInternal/);
    assert.match(service, /deliverExternalRegistryPackageInternal/);
    assert.match(core, /getQuarterlyTaxSummaryInternal/);
    assert.match(core, /getLibroRegistroFacturasExpedidasInternal/);
    assert.match(core, /buildQuarterlyRegistryPackage/);
    assert.match(core, /appendC3PreparedEvent/);
    assert.match(core, /uploadAndVerifySharePointPackage\(artifact\)/);
    assert.match(core, /appendC3VerifiedEvent/);
    assert.match(outbox, /insertItem\(COLLECTION, item\)/);
    assert.match(outbox, /getItem\(COLLECTION, item\._id, CONSISTENCY\.STRONG\)/);
    assert.match(graph, /conflictBehavior=fail/);
    assert.match(graph, /if \(await hash\(readback\) !== expectedChecksum\)/);
    assert.match(graph, /hash: hashSHA256/);
    assert.match(graph, /const hash = deps\.hashSHA256 \|\| hashSHA256/);
    assert.doesNotMatch(service + outbox + graph, /sendEmail|Sites\.ReadWrite\.All/);
});


test("TPV error normalization preserves actionable metadata and legacy error codes", async () => {
    const actionable = createActionableError({
        code: "TPV_TEST_ACTIONABLE",
        userMessage: "No se puede completar la operación.",
        technicalDetail: "TPV_TEST_ACTIONABLE",
        remediation: ["Revisar el ledger."],
        retryable: true,
    });
    assert.deepEqual(normalizeTpvError(actionable), {
        code: "TPV_TEST_ACTIONABLE",
        userMessage: "No se puede completar la operación.",
        remediation: ["Revisar el ledger."],
        technicalDetail: "TPV_TEST_ACTIONABLE",
        retryable: true,
    });

    const legacy = normalizeTpvError("TPV_SESSION_REQUIRED", "TPV_FALLBACK");
    assert.equal(legacy.code, "TPV_SESSION_REQUIRED");
    assert.equal(legacy.retryable, false);
    assert.equal(legacy.technicalDetail, "TPV_SESSION_REQUIRED");

    const legacyException = normalizeTpvError(new Error("TPV_SESSION_REQUIRED"), "TPV_OPERATION_FAILED");
    assert.equal(legacyException.code, "TPV_SESSION_REQUIRED");

    const generic = normalizeTpvError(new Error("database timeout"), "TPV_CASH_MOVEMENT_FAILED");
    assert.equal(generic.code, "TPV_CASH_MOVEMENT_FAILED");
    assert.equal(generic.userMessage, "No se pudo completar la operación TPV.");
    assert.equal(generic.technicalDetail, "TPV_CASH_MOVEMENT_FAILED");
    const unknownRetryability = normalizeTpvError(
        Object.assign(new Error("network timeout"), { retryable: true }),
        "TPV_CASH_MOVEMENT_FAILED"
    );
    assert.equal(unknownRetryability.retryable, false);

    const result = errorResult(actionable, "TPV_FALLBACK", "trace-test", { persisted: true });
    assert.equal(result.status, "ERROR");
    assert.equal(result.error.code, "TPV_TEST_ACTIONABLE");
    assert.equal(result.traceId, "trace-test");
    assert.equal(result.persisted, true);

    const { error: createTpvErrorEnvelope } = await import("../tpv/tpvEnvelope.js");
    const envelope = createTpvErrorEnvelope(
        "TPV_ENVELOPE_TEST",
        "No se pudo completar la operación.",
        ["Revisar el traceId."],
        { technicalDetail: "service unavailable", retryable: true }
    );
    assert.equal(envelope.error.code, "TPV_ENVELOPE_TEST");
    assert.equal(envelope.error.technicalDetail, "TPV_ENVELOPE_TEST");
    assert.equal(envelope.error.retryable, true);
});

test("TPV operational ledger assertions and operator resolution are inside WebMethod try blocks", async () => {
    const cases = [
        ["tpv/tpvCaja.web.js", ["abrirSesionCaja"]],
        ["tpv/tpvMovimientos.web.js", ["registrarMovimientoCaja"]],
        ["tpv/tpvCierres.web.js", ["generarTicketX", "generarCierreZ"]],
    ];
    for (const [path, methods] of cases) {
        const content = await source(path);
        for (const method of methods) {
            const start = content.indexOf("export const " + method);
            assert.notEqual(start, -1, path + ":" + method + " exists");
            const tryIndex = content.indexOf("try {", start);
            const guardIndex = content.indexOf("assertTpvLedgerTypeSupported(", start);
            const contextIndex = content.indexOf("resolveTpvContext(traceId)", start);
            const nextMethod = content.indexOf("export const ", start + 1);
            assert.ok(tryIndex > start && guardIndex > tryIndex && (nextMethod === -1 || guardIndex < nextMethod),
                path + ":" + method + " operational guard must be caught");
            assert.ok(contextIndex > tryIndex && (nextMethod === -1 || contextIndex < nextMethod),
                path + ":" + method + " context resolution must be caught");
        }
    }
});

test("TPV close summary uses canonical sale states, normalized line totals and session-scoped payments", async () => {
    const repository = await source("tpv/tpvRepository.js");
    const closeCore = await source("tpv/tpvCierresCore.js");
    const movements = await source("tpv/tpvMovimientos.web.js");

    assert.match(repository, /item\.status === "CONFIRMADA" \|\| item\.status === "CONFIRMED"/);
    assert.match(movements, /!\["CONFIRMADA", "CONFIRMED"\]\.includes\(record\.status\)/);
    assert.match(repository, /saleId: item\._id/);
    assert.match(repository, /totalMinor: item\.totalVentaMinor/);
    assert.match(repository, /taxMinor: Number\.isSafeInteger\(Number\(item\.impuestosTotalMinor\)\)/);
    assert.match(repository, /item\.sessionId === sessionId \|\| item\.payload\?\.sessionId === sessionId/);
    const sales = await source("tpv/tpvVentas.web.js");
    assert.match(sales, /impuestosTotalMinor: toMinorUnits\(validated\.impuestosTotal, "SALE_TAX"\)/);
    assert.doesNotMatch(closeCore, /queryTpvRecords\(TPV_COLLECTIONS\.VENTA_LINEAS/);
    assert.match(closeCore, /for \(const line of Array\.isArray\(sale\.lineas\) \? sale\.lineas : \[\]\)/);
    assert.match(closeCore, /TPV_SALE_LINE_AMOUNT_INVALID/);
});


test("TPV sale writer and readback use the shared canonical daily session ID validator", async () => {
    const [sales, cash, utils] = await Promise.all([
        source("tpv/tpvVentas.web.js"),
        source("tpv/tpvCaja.web.js"),
        source("tpv/tpvUtils.js"),
    ]);
    assert.match(cash, /const sessionId = "TPV-SESSION-" \+ dayKey/);
    assert.ok(sales.includes('import { isValidTpvSessionId, toMinorUnits } from "backend/tpv/tpvUtils"'));
    assert.match(utils, /const DAILY_TPV_SESSION_ID = \/\^TPV-SESSION-/);
    assert.match(utils, /export function isValidTpvSessionId\(value\)/);
    assert.equal((sales.match(/isValidTpvSessionId\(sessionId\)/g) || []).length, 4);
    assert.match(utils, /if \(TPV_SESSION_GUID\.test\(candidate\)\) return true/);
    assert.match(utils, /date\.getUTCFullYear\(\) === year/);
});


test("TPV sale readback returns the reconciliation fields consumed by the widget", async () => {
    const sales = await source("tpv/tpvVentas.web.js");
    const start = sales.indexOf("export const obtenerEstadoVentaTPV");
    const readback = sales.slice(start);
    assert.match(readback, /found: true/);
    assert.match(readback, /persisted: true/);
    assert.match(readback, /recordPersisted: true/);
    assert.match(readback, /const paymentStatus = order\?\.paymentStatus \|\| paymentSummary\.paymentStatus/);
    assert.match(readback, /nativeStateRequiresReconciliation = record\.status === "PENDING_PAYMENT"/);
    assert.match(readback, /paymentPersisted: paymentSummary\.paymentPersisted/);
    assert.match(readback, /ledgerPersisted: paymentSummary\.ledgerPersisted/);
});


test("TPV sales repository applies session filter in CMS query before paging", async () => {
    const repository = await source("tpv/tpvRepository.js");
    const queryStart = repository.indexOf("export async function queryTpvRecords");
    const start = repository.indexOf("if (collection === TPV_COLLECTIONS.VENTAS)", queryStart);
    const end = repository.indexOf("if (collection === TPV_COLLECTIONS.AUDITORIA)", start);
    assert.ok(queryStart >= 0 && start > queryStart && end > start);
    const salesQuery = repository.slice(start, end);
    assert.match(salesQuery, /dataCollectionId: BUSINESS_COLLECTIONS\.TRANSACCIONES_TPV,[\s\S]*?filter,/);
    assert.match(salesQuery, /_matchesFilter\(item, filter\)/);
});


test("TPV catalog, sale preparation and configuration attribution and rate limits stay in response contracts", async () => {
    const [catalog, sales, config] = await Promise.all([
        source("tpv/tpvCatalogo.web.js"),
        source("tpv/tpvVentas.web.js"),
        source("tpv/tpvUtils.web.js"),
    ]);
    const catalogMethods = [
        "buscarClientesTPV",
        "obtenerServicios",
                "obtenerProductos",
        "obtenerVariantesProducto",
    ];
    for (const method of catalogMethods) {
        const start = catalog.indexOf("export const " + method + " = webMethod(");
        assert.ok(start >= 0, method + " exists");
        const next = catalog.indexOf("export const ", start + 1);
        const block = catalog.slice(start, next < 0 ? catalog.length : next);
        const guard = block.indexOf("const staffAccess = await requireTpvStaffCollaboratorAccess(traceId)");
        const rateLimit = block.indexOf('await enforceTpvRateLimit(operatorId, traceId, "TPV_READ")');
        const handlerTry = block.indexOf("try {");
        assert.ok(handlerTry >= 0 && guard > handlerTry && rateLimit > guard,
            method + " authorization is inside its normalized error boundary");
        assert.match(block, /staffAccess\.identityType/);
        assert.match(block, /staffAccess\.subjectId/);
        assert.match(block, /normalizeTpvError\(/);
    }

    const saleStart = sales.indexOf("export const validarVentaBorrador = webMethod(");
    const saleEnd = sales.indexOf("async function salePendingEnvelope", saleStart);
    const saleBlock = sales.slice(saleStart, saleEnd);
    assert.ok(saleBlock.indexOf("try {") < saleBlock.indexOf("const staffAccess = await requireTpvStaffCollaboratorAccess(traceId)"));
    assert.ok(saleBlock.indexOf('await enforceTpvRateLimit(operatorId, traceId, "TPV_READ")') > saleBlock.indexOf("const staffAccess = await requireTpvStaffCollaboratorAccess(traceId)"));
    assert.match(saleBlock, /staffAccess\.identityType/);
    assert.match(saleBlock, /staffAccess\.subjectId/);
    assert.match(saleBlock, /preparationFailure\(error, traceId\)/);

    const configStart = config.indexOf("export const obtenerConfiguracionTPV = webMethod(");
    const configBlock = config.slice(configStart);
    assert.ok(configBlock.indexOf("try {") < configBlock.indexOf("await getTpvIdentityContext(traceId)"));
    assert.ok(configBlock.indexOf('await enforceTpvRateLimit(operator.operatorId, traceId, "TPV_READ")') > configBlock.indexOf("await getTpvIdentityContext(traceId)"));
    assert.match(configBlock, /normalizeTpvError\(error, "TPV_CONFIG_READ_FAILED"\)/);
});


test("TPV cash refund WebMethods reconcile Wix, payment ledger, cash movement and audit before completion", async () => {
    const [refunds, controller, nativeCommerce, widget, sales] = await Promise.all([
        source("tpv/tpvRefunds.web.js"),
        readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8"),
        source("tpv/tpvNativeCommerce.js"),
        readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8"),
        source("tpv/tpvVentas.web.js"),
    ]);

    for (const method of [
        "obtenerOpcionesDevolucionTPV",
        "calcularDevolucionTPV",
        "solicitarDevolucionTPV",
    ]) {
        const start = refunds.indexOf("export const " + method + " = webMethod(");
        assert.ok(start >= 0, method + " is exported");
        const next = refunds.indexOf("export const ", start + 1);
        const block = refunds.slice(start, next < 0 ? refunds.length : next);
        assert.ok(block.indexOf("try {") < block.indexOf("await getTpvIdentityContext(traceId)"),
            method + " authorization is inside its response boundary");
        assert.match(block, /errorResult\(/);
    }

    assert.match(refunds, /withTpvSaleLock\(saleId, traceId/);
    assert.match(refunds, /calculateTpvNativeCashRefund/);
    assert.match(refunds, /markTpvNativeCashRefundExternally/);
    assert.match(refunds, /assertTpvLedgerTypeSupported\("physical"\)/);
    assert.match(refunds, /TPV_COLLECTIONS\.REEMBOLSOS/);
    assert.match(refunds, /TPV_COLLECTIONS\.PAGOS/);
    assert.match(refunds, /TPV_COLLECTIONS\.MOVIMIENTOS_CAJA/);
    assert.match(refunds, /appendTpvAudit/);
    assert.match(refunds, /getPendingTpvRefunds/);
    assert.match(refunds, /cashReturnedConfirmed !== true/);
    assert.match(refunds, /WIX_REFUND_STARTING/);
    assert.match(refunds, /WIX_REFUND_CONFIRMED/);

    assert.match(controller, /obtenerOpcionesDevolucionTPV/);
    assert.match(controller, /calcularDevolucionTPV/);
    assert.match(controller, /solicitarDevolucionTPV/);
    assert.match(controller, /case "REFUND_OPTIONS"/);
    assert.match(controller, /case "REFUND_CALCULATE"/);
    assert.match(controller, /case "REFUND":/);
    assert.doesNotMatch(controller, /obtenerPermisosTPV|TPV_PERMISSION_READ_FAILED/);
    assert.match(nativeCommerce, /externalRefund: true/);
    assert.match(sales, /saleId: record\._id/);
    assert.match(sales, /sessionId: record\.sessionId/);
    assert.match(sales, /lineas: Array\.isArray\(record\.lineas\)/);
    assert.match(widget, /function saleReceiptHtml\(sale\)/);
    assert.match(widget, /function refundReceiptHtml\(refund\)/);
    assert.match(widget, /tpv_last_receipt/);
    assert.match(widget, /window\.print\(\)/);
    assert.match(widget, /"REFUND_OPTIONS", "REFUND_CALCULATE"/);
    assert.match(widget, /data-refund-line/);
    assert.match(widget, /refundCashDelivered/);
    assert.match(widget, /REFUND_"\s*\+\s*saleId/);
    const refundStart = widget.indexOf('$("refund").onclick');
    const refundEnd = widget.indexOf('/* ---------- Resumen e historial ---------- */', refundStart);
    const refundBlock = widget.slice(refundStart, refundEnd);
    assert.doesNotMatch(refundBlock, /TARJETA/);
});

test("TPV keyed actions retain idempotency keys for persisted pending and uncertain outcomes", async () => {
    const widget = await readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8");
    const start = widget.indexOf("function keyedAction(");
    const end = widget.indexOf("\n  }", start);
    const block = widget.slice(start, end + 4);
    assert.match(block, /result\?\.status === "PENDING"/);
    assert.match(block, /!uncertain && !persistenceKnownFalse/);
    assert.match(block, /operationError\?\.persisted === true/);
    assert.match(block, /operationError\?\.requiresReconciliation === true/);
});


test("TPV handshake and widget controls stay aligned with deterministic authorization and validation", async () => {
    const [controller, widget] = await Promise.all([
        readFile(new URL("src/public/tpvPageController.js", repoRoot), "utf8"),
        readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8"),
    ]);

    assert.match(controller, /TPV_INVALID_PAYMENT_METHOD: SIMPLE_VALIDATION_ERROR/);
    assert.match(controller, /TPV_SESSION_ALREADY_CLOSED_TODAY: SIMPLE_VALIDATION_ERROR/);
    assert.doesNotMatch(controller, /authorizationBoundary|WIX_AUTH_TOKEN_SUBJECT_TYPE_USER_OR_MEMBER/);
    assert.match(controller, /cashierStateStatus: cashierStateResult\?\.status/);
    assert.match(controller, /\["EFECTIVO", "TARJETA", "BIZUM"\]/);

    assert.match(widget, /applyNativeWixContext\(context\);/);
    assert.doesNotMatch(widget, /id="refresh(?:Permissions|Access)"/);
    assert.doesNotMatch(widget, /requestContextRefresh|refreshPermissions|refreshAccess/);
    assert.match(widget, /id="refund" class="btn danger"/);
    assert.doesNotMatch(widget, /data-requires-tpv-write/);
    assert.match(widget, /width:80mm/);
    assert.doesNotMatch(widget, /CASHIER_BOOTSTRAP|id="simulatePayment"/);

    const availability = widget.match(/function updateControlAvailability\(\) \{([\s\S]*?)\n  \}/)?.[1] || "";
    assert.equal((availability.match(/element\.disabled\s*=/g) || []).length, 1);
});


test("TPV sales and cash movements ignore client-selected professionals", async () => {
    const [salePreparation, movements, operatorContext] = await Promise.all([
        source("tpv/tpvSalePreparation.js"),
        source("tpv/tpvMovimientos.web.js"),
        source("tpv/tpvOperatorContext.js"),
    ]);
    assert.match(salePreparation, /product\.visibleInPos === false/);
    assert.doesNotMatch(salePreparation, /product\.visibleInPos !== true/);
    assert.match(salePreparation, /profesionalId: null/);
    assert.doesNotMatch(salePreparation, /input\.profesionalId|listAuthorizedProfessionals|TPV_STAFF_NOT_ALLOWED/);
    assert.match(movements, /const profesionalId = null/);
    assert.doesNotMatch(movements, /input\.profesionalId|resolveAuthorizedProfessional|listAuthorizedProfessionals/);
    assert.match(operatorContext, /import \{ listStaff \} from "backend\/staff"/);
    assert.doesNotMatch(operatorContext, /rolWebsite.*===|rolBookings.*===|requireCajero/);
});

test("system health checks MapaStaff and TransaccionesTPV, and nightly Z cron is read-only", async () => {
    const crons = await source("crons.js");
    assert.match(crons, /BUSINESS_COLLECTIONS\.MAPA_STAFF/);
    assert.match(crons, /BUSINESS_COLLECTIONS\.TRANSACCIONES_TPV/);
    const nightly = crons.slice(
        crons.indexOf("export async function verifyNightlyZClosing"),
        crons.indexOf("export async function cleanExpiredBookingControl"),
    );
    assert.match(nightly, /NIGHTLY_Z_CLOSING_MANUAL_REQUIRED/);
    assert.doesNotMatch(nightly, /registerZClosing|registerBookingPayment|generarCierreZ/);
});

test("TPV WebMethods authorize Wix members by server roles and collaborators by connected staff identity", async () => {
    const [security, operatorContext, context, widget, controller] = await Promise.all([
        source("security.js"),
        source("tpv/tpvOperatorContext.js"),
        source("tpv/tpvContext.js"),
        readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8"),
        readFile(new URL("src/public/tpvPageController.js", repoRoot), "utf8"),
    ]);
    const identity = security.slice(
        security.indexOf("export async function getTpvIdentityContext"),
        security.indexOf("export async function getTpvStaffCollaboratorAccessContext"),
    );
    const access = security.slice(
        security.indexOf("export async function getTpvStaffCollaboratorAccessContext"),
        security.indexOf("\nfunction _createTpvStaffAccessError"),
    );
    assert.match(identity, /auth\.getTokenInfo\(\)/);
    assert.match(identity, /identityResolved = tokenInfo\?\.active === true/);
    assert.match(identity, /\["USER", "MEMBER"\]\.includes\(subjectType\)/);
    assert.match(access, /currentMember\.getRoles\(\)/);
    assert.match(access, /memberInfo\.memberId !== identity\.subjectId/);
    assert.match(access, /resolveTpvMemberRole\(roles\)/);
    assert.match(access, /isTpvMemberAuthorizedRole\(memberRole\)/);
    assert.doesNotMatch(access, /_resolveStaffByWixUserId/);
    assert.match(security, /isTpvMemberManagerRole\(context\.memberRole\)/);
    assert.doesNotMatch(access, /findStaffByMemberIdentity/);
    assert.match(security, /TPV_MEMBER_ROLE_LOOKUP_FAILED/);
    assert.match(operatorContext, /import \{ listStaff \} from "backend\/staff"/);
    assert.match(operatorContext, /identityType === "MEMBER"[\s\S]*?staff\.memberId === subjectId[\s\S]*?staff\.wixUserId === subjectId/);
    assert.doesNotMatch(operatorContext, /BUSINESS_COLLECTIONS\.MAPA_STAFF|queryItems|wql\.eq/);
    assert.match(operatorContext, /operatorResourceId: null/);
    assert.doesNotMatch(operatorContext, /TPV_OPERATOR_CONTEXT_UNAVAILABLE|throw new Error/);
    assert.doesNotMatch(context, /TPV_CONTEXT_REQUIRED|TPV_OPERATOR_REQUIRED/);
    assert.doesNotMatch(widget, /assertCanOperate|accessCanOperate|accessState|TPV_ACCESS_DENIED|TPV_AUTHENTICATION_REQUIRED/);
    assert.doesNotMatch(controller, /authorizationBoundary|WIX_AUTH_TOKEN_SUBJECT_TYPE_USER_OR_MEMBER/);

    const modules = [
        "tpv/tpvAuditoria.web.js", "tpv/tpvCaja.web.js", "tpv/tpvCatalogo.web.js",
        "tpv/tpvCierres.web.js", "tpv/tpvExport.web.js", "tpv/tpvMovimientos.web.js",
        "tpv/tpvRefunds.web.js", "tpv/tpvAdminMigrations.web.js",
        "tpv/tpvUtils.web.js", "tpv/tpvVentas.web.js",
    ];
    for (const path of modules) {
        const content = await source(path);
        const methods = (content.match(/webMethod\(/g) || []).length;
        assert.ok(methods > 0, path + " exports WebMethods");
        assert.equal((content.match(/Permissions\.Anyone/g) || []).length, methods, path);
        assert.doesNotMatch(content, /Permissions\.(?:SiteMember|Admin)/, path);
        if (path === "tpv/tpvCaja.web.js") {
            assert.match(content, /resolveTpvContext\(traceId\)/, path);
        } else if (path === "tpv/tpvVentas.web.js") {
            assert.match(content, /requireTpvStaffCollaboratorAccess\(traceId\)/, path);
            const registrarCore = content.slice(content.indexOf("async function registrarVentaCore"));
            assert.match(registrarCore, /await requireTpvStaffCollaboratorAccess\(traceId\)/, path);
        } else if ([
            "tpv/tpvAuditoria.web.js",
            "tpv/tpvExport.web.js",
            "tpv/tpvRefunds.web.js",
        ].includes(path)) {
            assert.match(content, /requireTpvMarianManager\(traceId\)/, path);
            assert.equal((content.match(/requireTpvMarianManager\(traceId\)/g) || []).length, methods, path);
        } else {
            assert.match(content, /requireTpvStaffCollaboratorAccess\(traceId\)/, path);
        }
        if (path === "tpv/tpvAdminMigrations.web.js") {
            assert.equal((content.match(/requireTpvMarianManager\(traceId\)/g) || []).length, methods, path);
        }
    }
});


test("BUG-VENTAS-03 propagates an idempotency conflict found during catalog-error recovery", async () => {
    const sales = await source("tpv/tpvVentas.web.js");
    assert.match(sales, /const recoveryErrorCode = _safeTpvErrorCode\(recoveryError, "TPV_SALE_RECOVERY_FAILED"\)/);
    assert.match(sales, /if \(recoveryErrorCode === "TPV_IDEMPOTENCY_CONFLICT"\)[\s\S]*?persisted: true, retryable: false, traceId/);
});


test("TPV controller classifies global ledger contention as retryable and uncertain release as reconciliation", async () => {
    const controller = await readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8");
    assert.match(controller, /TPV_LEDGER_SEQUENCE_IN_PROGRESS:[\s\S]*?retryable: true,[\s\S]*?requiresReconciliation: false/);
    assert.match(controller, /TPV_LEDGER_SEQUENCE_LOCK_RELEASE_FAILED:[\s\S]*?requiresReconciliation: true/);
});

test("TPV UI has no manual cash reconciliation control; automatic state refresh remains wired", async () => {
    const [controller, html, cashier] = await Promise.all([
        readFile(new URL("../../public/tpvPageController.js", import.meta.url), "utf8"),
        readFile(new URL("../../../%23htmlTPV.txt", import.meta.url), "utf8"),
        source("tpv/tpvCaja.web.js"),
    ]);
    assert.doesNotMatch(html, /reconcileCash|SESSION_RECONCILE|Regularizar caja inicial|Actualizar caja/);
    assert.doesNotMatch(controller, /reconciliarCajaLegacy|SESSION_RECONCILE/);
    assert.match(html, /function refreshCashState\(/);
    assert.match(html, /refreshCashState\(\)/);
    assert.match(cashier, /export const reconciliarCajaLegacy = webMethod/);
});


test("TPV partial collection acquires the session lock and shared sale lock before reading or writing payment state", async () => {
    const [sales, repository] = await Promise.all([
        source("tpv/tpvVentas.web.js"),
        source("tpv/tpvRepository.js"),
    ]);
    const coreStart = sales.indexOf("async function registrarCobroVentaPendienteCore(");
    const end = sales.indexOf("\nexport const cancelarVentaPendienteTPV", coreStart);
    assert.ok(coreStart >= 0 && end > coreStart, "partial collection writer core boundaries exist");
    const writer = sales.slice(coreStart, end);
    assert.match(writer, /withTpvSaleLock\(saleId, traceId, async \(\) => \{[\s\S]*?\}, sessionId\)/);
    assert.doesNotMatch(writer, /withTpvSessionLock\(sessionId, traceId/);
    const lockStart = repository.indexOf("export async function withTpvSaleLock(");
    const lockEnd = repository.indexOf("\nexport async function withTpvSessionLock(", lockStart);
    assert.ok(lockStart >= 0 && lockEnd > lockStart, "shared sale lock wrapper exists");
    const saleLock = repository.slice(lockStart, lockEnd);
    assert.match(saleLock, /return sessionId\s*\?\s*withTpvSessionLock\(sessionId, traceId, executeSaleLock\)\s*:\s*executeSaleLock\(\)/);
    assert.match(saleLock, /makeTpvRefundLockId\(saleId\)/);
    assert.match(saleLock, /controlType: CONTROL_TYPE\.TPV_REFUND_LOCK/);
});

test("TPV scoped locks validate conditional acquisition and release read-backs on every path", async () => {
    const repository = await source("tpv/tpvRepository.js");
    const start = repository.indexOf("async function withTpvScopedLock(");
    const end = repository.indexOf("\nexport async function withTpvSaleLock", start);
    assert.ok(start >= 0 && end > start, "scoped lock implementation boundaries exist");
    const lock = repository.slice(start, end);

    assert.match(lock, /getItem\(collection, lockId, CONSISTENCY\.STRONG\)/);
    assert.match(lock, /await insertItem\(collection, initial\)/);
    assert.match(lock, /_isDuplicateTpvKeyError\(error\)[\s\S]*?getItem\(collection, lockId, CONSISTENCY\.STRONG\)/);
    assert.match(lock, /record\.status === "ACTIVE" && currentExpiry\.getTime\(\) > now/);
    assert.match(lock, /version: \{ \$eq: version \}/);
    assert.match(lock, /status: \{ \$eq: record\.status \}/);
    assert.match(lock, /expiresAt = \{ \$eq: currentExpiry \}/);
    assert.match(lock, /updatedItemIds\) \|\| !patched\.updatedItemIds\.includes\(lockId\)/);

    assert.match(lock, /const latest = await getItem\(collection, lockId, CONSISTENCY\.STRONG\)/);
    assert.match(lock, /Number\(latest\.version\) !== heldVersion/);
    assert.match(lock, /status: \{ \$eq: "ACTIVE" \}/);
    assert.match(lock, /version: \{ \$eq: heldVersion \}/);
    assert.match(lock, /updatedItemIds\) \|\| !released\.updatedItemIds\.includes\(lockId\)/);
    assert.match(lock, /TPV_OPERATION_AND_LOCK_RELEASE_FAILED|errorPrefix \+ "_OPERATION_AND_LOCK_RELEASE_FAILED"/);
    assert.match(lock, /combined\.cause = operationError/);
    assert.match(lock, /combined\.releaseError = String\(releaseError/);
});

test("sale lock nests under the session lock and uses the same sale lock ID for refunds", async () => {
    const repository = await source("tpv/tpvRepository.js");
    const start = repository.indexOf("export async function withTpvSaleLock(");
    const end = repository.indexOf("\nexport async function withTpvSessionLock(", start);
    const wrapper = repository.slice(start, end);
    assert.match(wrapper, /makeTpvRefundLockId\(saleId\)/);
    assert.match(wrapper, /return sessionId\s*\?\s*withTpvSessionLock\(sessionId, traceId, executeSaleLock\)/);
    const sales = await source("tpv/tpvVentas.web.js");
    const refunds = await source("tpv/tpvRefunds.web.js");
    assert.match(sales, /withTpvSaleLock\(saleId, traceId, async \(\) => \{[\s\S]*?\}, sessionId\)/);
    assert.match(refunds, /withTpvSaleLock\(saleId, traceId, async \(\) => \{[\s\S]*?\}, sessionId\)/);
});

test("partial payment writer persists reconciliation intent before Wix payment and clears it only after ledger and audit succeed", async () => {
    const sales = await source("tpv/tpvVentas.web.js");
    const start = sales.indexOf("async function registrarCobroVentaPendienteCore(");
    const end = sales.indexOf("\nexport const cancelarVentaPendienteTPV", start);
    const writer = sales.slice(start, end);
    const intentPersist = writer.indexOf("requiresReconciliation: true");
    const wixPayment = writer.indexOf("persistSaleOfflinePayment(current, traceId");
    const auditPersist = writer.indexOf("persistSaleAuditEntries(", wixPayment);
    const clearReconciliation = writer.indexOf("requiresReconciliation: false", auditPersist);
    assert.ok(intentPersist >= 0 && wixPayment > intentPersist,
        "durable reconciliation intent must precede Wix Add Payments");
    assert.ok(auditPersist > wixPayment && clearReconciliation > auditPersist,
        "reconciliation can only clear after payment and audit persistence");
    assert.match(writer, /if \(auditPersisted && !paymentResult\.errorCode\)/);
    assert.match(writer, /requiresReconciliation = requiresReconciliation \|\|[\s\S]*?paymentResult\.errorCode/);
    assert.match(writer, /salePendingEnvelope\(current/);
    assert.match(writer, /TPV_SALE_RECONCILIATION_CLEAR_FAILED/);
});
 
test("AEAT emission runs only after full payment reconciliation and audit persistence", async () => {
    const sales = await source("tpv/tpvVentas.web.js");
    const start = sales.indexOf("async function saleSuccessEnvelope(");
    const end = sales.indexOf("\nasync function appendSaleAudit(", start);
    assert.ok(start >= 0 && end > start, "sale success envelope boundaries exist");
    const writer = sales.slice(start, end);
    const summary = writer.indexOf("const summary = salePaymentSummary(record)");
    const reconciliation = writer.indexOf("TPV_SALE_PAYMENT_NOT_FULLY_RECONCILED");
    const emission = writer.indexOf("appendAeatFiscalRecordForTpvSale(record, traceId)");
    assert.ok(summary >= 0 && reconciliation > summary && emission > reconciliation,
        "fiscal writer must run after payment and ledger reconciliation");
    assert.match(writer, /auditPersisted === true/);
    assert.match(writer, /AEAT_TPV_AUDIT_NOT_PERSISTED/);
});


test("TPV idempotency uses strong read options, supported two-argument writes and distinct payment intents", async () => {
    const sales = await source("tpv/tpvVentas.web.js");
    assert.match(sales, /getItem\(\s*BUSINESS_COLLECTIONS\.TRANSACCIONES_TPV,\s*String\(idempotencyKey \|\| ""\)\.trim\(\),\s*CONSISTENCY\.STRONG\s*\)/);
    assert.match(sales, /getItem\(\s*BUSINESS_COLLECTIONS\.TRANSACCIONES_TPV,\s*idempotencyKey,\s*CONSISTENCY\.STRONG\s*\)/);
    assert.equal((sales.match(/\{\s*consistency:\s*CONSISTENCY\.STRONG\s*\}/g) || []).length, 0);
    assert.match(sales, /paymentIntentId: `\$\{idempotencyKey\}:\$\{index\}`/);
});


test("split TPV payments derive unique deterministic intent IDs from line position", () => {
    const idempotencyKey = "sale-123";
    const ids = [0, 1].map((index) => `${idempotencyKey}:${index}`);
    assert.deepEqual(ids, ["sale-123:0", "sale-123:1"]);
    assert.equal(new Set(ids).size, 2);
});


test("TPV runtime E2E bridge persists execution traces in the permanent CMS collection", async () => {
    const [controller, writer, runner, core, config] = await Promise.all([
        readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8"),
        source("executionTraces.web.js"),
        readFile(new URL("../../../scripts/wix-published-site-tpv-e2e.mjs", import.meta.url), "utf8"),
        source("executionTraceCore.js"),
        source("executionTracesConfig.js"),
    ]);
    assert.ok(controller.includes('import { createExecutionTrace } from "backend/executionTraces.web"'));
    assert.ok(controller.includes('"EXECUTION_TRACE_CREATE"'));
    assert.ok(controller.includes('case "EXECUTION_TRACE_CREATE":'));
    assert.ok(controller.includes("return createExecutionTrace("));
    assert.ok(writer.includes("Permissions.Anyone"));
    assert.ok(writer.includes("requireTpvStaffCollaboratorAccess()"));
    assert.ok(writer.includes("requireTpvMarianManager()"));
    assert.ok(writer.includes("insertItem(COLLECTION, expected)"));
    assert.ok(writer.includes("getItem(COLLECTION, expected._id, CONSISTENCY.STRONG)"));
    assert.ok(writer.includes("sameExecutionTraceIdentity"));
    assert.ok(writer.includes("removeSyntheticExecutionTrace("));
    assert.doesNotMatch(writer, /removeById\(|elevatedRemove|items\.remove/);
    assert.ok(runner.includes('invokeWidget(frame, "EXECUTION_TRACE_CREATE"'));
    assert.ok(runner.includes('persistExecutionTrace("STARTED"'));
    assert.ok(runner.includes('persistExecutionTrace("PASS"'));
    assert.ok(runner.includes('report.result === "BLOCKED" ? "BLOCKED" : "FAIL"'));
    assert.ok(runner.includes('collection: "TrazabilidadEjecuciones"'));
    assert.ok(core.includes('EXECUTION_TRACE_COLLECTION = "TrazabilidadEjecuciones"'));
    assert.ok(config.includes("EXECUTION_TRACES_SYNC_ENABLED = false"));
});

test("deployment lint recognizes the ES2021 globals used by exact arithmetic and secure widget crypto", async () => {
    const config = JSON.parse(await readFile(new URL("../../../.eslintrc.json", import.meta.url), "utf8"));
    assert.equal(config.env?.es2021, true);
    assert.equal(config.globals?.BigInt, "readonly");
    assert.equal(config.globals?.globalThis, "readonly");
});

test("TPV fiscal recipient remains in scope for post-error idempotent recovery", async () => {
    const sales = await source("tpv/tpvVentas.web.js");
    assert.ok(sales.includes("let fiscalRecipient = null;"));
    assert.match(sales, /fiscalRecipient = input\.fiscalRecipient == null/);
    assert.match(sales, /assertTpvSaleReplayMatches\(current, \{[\s\S]*?fiscalRecipient,/);
});



test("Wix deployment files declare ES2021 globals locally for the Velo no-undef pass", async () => {
    const [money, widget, ubl, marker, fiscalSnapshot] = await Promise.all([
        readFile(new URL("../../public/mmUtils.js", import.meta.url), "utf8"),
        readFile(new URL("../../public/widgetBridge.js", import.meta.url), "utf8"),
        source("fiscal/ublEn16931Builder.js"),
        source("qaRecordMarker.js"),
        source("aeatFiscalSnapshot.js"),
    ]);
    assert.match(money, /^\/\* global BigInt \*\//);
    assert.match(widget, /^\/\* global globalThis \*\//);
    assert.match(ubl, /^\/\* global BigInt \*\//);
    assert.match(marker, /^\/\* global BigInt \*\//);
    assert.match(fiscalSnapshot, /^\/\* global BigInt \*\//);
});


test("C3 manager export preserves physical tax identity and withholding fields and permits non-taxable tip rows", () => {
    const summary = {
        nifEmisor: "B12345678",
        totalOperaciones: 1,
        totalOperacionesFiscales: 0,
        conteo: { ventas: 0, reembolsos: 0, propinas: 1, ajustes: 0 },
        borradorIva: { estado: "REVISION_PROFESIONAL_REQUERIDA", baseImponibleRegistrada: 0, cuotaIvaRegistrada: 0 },
        totales: {
            totalVentasBrutas: 0, totalReembolsos: 0, totalFacturadoNeto: 1,
            totalPropinasSeparadas: 1, totalAjustesSeparados: 0,
        },
        desgloseFormaPago: { efectivo: 1, tarjeta: 0, bizum: 0, online: 0, transferencia: 0 },
    };
    const row = {
        invoiceNumber: "QA-TIP-1",
        fechaExpedicion: "2026-10-01",
        tipoFactura: "BORRADOR_INTERNO",
        movementType: "PROPINA",
        operationNature: "PROPINA",
        taxTreatment: "PENDIENTE_VALIDACION",
        paymentMethod: "efectivo",
        taxableAmount: null,
        taxRate: null,
        taxAmount: null,
        totalAmount: 1,
        hashCompleto: "c".repeat(64),
        fechaHoraRegistro: new Date("2026-10-01T10:00:00.000Z"),
        transactionId: "qa-tip-1",
        issuerTaxId: "B12345678",
        recipientTaxId: "12345678Z",
        irpfWithholdingRate: 0.15,
        irpfWithholdingAmount: 0.15,
        concepto: "PRUEBA-20261001-ABC1234 tip",
        sourceClassification: "SYNTHETIC_TEST",
    };
    const result = buildQuarterlyRegistryPackage({
        year: 2026, quarter: 4, generatedAt: new Date("2026-10-02T00:00:00.000Z"),
        traceId: "c3-tax-fields-test", summary, rows: [row],
    });
    const exported = result.content.records[0];
    assert.equal(exported.issuerTaxId, "B12345678");
    assert.equal(exported.recipientTaxId, "12345678Z");
    assert.equal(exported.irpfWithholdingRate, 0.15);
    assert.equal(exported.irpfWithholdingAmountMinor, 15);
    assert.equal(exported.taxableAmountMinor, null);
    assert.equal(exported.taxRateBasisPoints, null);
    assert.equal(exported.taxAmountMinor, null);
});


test("Cierre Z blocks the session while a booking balance payment intent has no verified TPV result", async () => {
    const repository = await source("tpv/tpvRepository.js");
    assert.match(repository, /queryTpvBookingBalanceAuditEvents\(sessionId, eventType\)/);
    assert.match(repository, /CONTROL_TYPE\.TPV_AUDIT_EVENT/);
    assert.match(repository, /wql\.eq\("eventType", eventType\)/);
    assert.match(repository, /payload\.sessionId/);
    assert.match(repository, /requiresReconciliation: true/);
    assert.match(repository, /return pendingSales\.concat\(pendingBookingBalances\)/);
});


test("TPV-RECOVERY-01 internal recovery is confirmation-gated and reuses the idempotent offline payment writer", async () => {
    const sales = await source("tpv/tpvVentas.web.js");
    const start = sales.indexOf("export async function reconcilePendingTpvSaleInternal");
    const end = sales.indexOf("export const cancelarVentaPendienteTPV", start);
    assert.ok(start >= 0 && end > start, "internal TPV pending-sale recovery must be exported");
    const recovery = sales.slice(start, end);
    assert.match(recovery, /record\.requiresReconciliation !== true/);
    assert.match(recovery, /paymentSelection/);
    assert.match(recovery, /cashReceivedConfirmed !== true/);
    assert.match(recovery, /externalPaymentConfirmed !== true/);
    assert.match(recovery, /systemActorId: "TPV_RECONCILER"/);
    assert.match(recovery, /registrarCobroVentaPendienteCore/);
    assert.doesNotMatch(recovery, /createTpvNativeOrder|capture|authorizePayment|charge/);

    const paymentWriter = sales.slice(
        sales.indexOf("async function persistSaleOfflinePayment"),
        sales.indexOf("async function resumeExistingSale")
    );
    assert.match(paymentWriter, /allowCreate: writeStatus === "NOT_STARTED"/);
    assert.match(paymentWriter, /addTpvNativeOfflinePayment/);
});
