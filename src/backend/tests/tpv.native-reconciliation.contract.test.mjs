import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const backendRoot = new URL("../", import.meta.url);
const repoRoot = new URL("../../../", import.meta.url);

async function source(path) {
    return readFile(new URL(path, backendRoot), "utf8");
}


test("TPV exposes one canonical cash-movement export request across HTML and controller", async () => {
    const [controller, html] = await Promise.all([
        readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8"),
        readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8"),
    ]);
    assert.match(controller, /"CASH_MOVEMENTS_EXPORT"/);
    assert.match(controller, /case "CASH_MOVEMENTS_EXPORT":[\s\S]*?exportarMovimientosCaja/);
    assert.doesNotMatch(controller, /"MOVEMENTS_EXPORT"|case "MOVEMENTS_EXPORT"/);
    assert.match(controller, /from "backend\/tpv\/tpvExport\.web"/);
    assert.match(controller, /case "AUDIT_EXPORT":[\s\S]*?exportarAuditoriaTPV/);
    assert.match(html, /CASH_MOVEMENTS_EXPORT/);
    assert.doesNotMatch(html, /\bMOVEMENTS_EXPORT\b/);
});

test("active TPV exports use bounded cursor pages and the widget consumes every page", async () => {
    const [exportModule, controller, html] = await Promise.all([
        source("tpv/tpvExport.web.js"),
        readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8"),
        readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8"),
    ]);
    assert.match(exportModule, /const ACTIVE_EXPORT_PAGE_SIZE = 250/);
    for (const method of ["exportarMovimientosCaja", "exportarAuditoriaTPV"]) {
        const start = exportModule.indexOf("export const " + method + " = webMethod(");
        assert.notEqual(start, -1, method + " must be exposed");
        const block = exportModule.slice(start);
        assert.match(block, /await getTpvIdentityContext\(traceId\)/);
        assert.match(block, /await enforceTpvRateLimit\(operator\.operatorId, traceId, "TPV_READ"\)/);
    }
    assert.match(exportModule, /queryTpvExportRecordsPage\(/);
    assert.match(exportModule, /limit: ACTIVE_EXPORT_PAGE_SIZE/);
    assert.match(exportModule, /record\.payload\?\.action/);
    assert.match(exportModule, /record\.payload\?\.actorId/);
    assert.match(exportModule, /const sessionFilter = wql\.or\([\s\S]*?wql\.eq\("payload\.sessionId", sessionId\)[\s\S]*?wql\.eq\("payload\.entityId", sessionId\)/);
    assert.match(exportModule, /const auditFilter = cursor\.after[\s\S]*?wql\.and\(auditTypeFilter, sessionFilter\)[\s\S]*?cursorFilter\("processedAt", cursor\.after\)/);
    assert.match(exportModule, /filter: auditFilter/);
    const movementsStart = exportModule.indexOf("export const exportarMovimientosCaja = webMethod(");
    const movementsEnd = exportModule.indexOf("\nexport const ", movementsStart + 1);
    const movementsBlock = exportModule.slice(movementsStart, movementsEnd < 0 ? undefined : movementsEnd);
    assert.doesNotMatch(movementsBlock, /maxRecords:\s*10000/);
    assert.match(controller, /from "backend\/tpv\/tpvExport\.web"/);
    assert.match(controller, /exportRunId: optionalString\(payload\.exportRunId, 32\)/);
    assert.match(controller, /cursor: optionalString\(payload\.cursor, 2048\)/);
    assert.match(html, /while \(true\) \{[\s\S]*?operationType,[\s\S]*?nextCursor/);
});

test("TPV display attribution stays best-effort without staff-role authorization", async () => {
    const [security, operatorContext, context, catalog, directory, controller, html] = await Promise.all([
        source("security.js"),
        source("tpv/tpvOperatorContext.js"),
        source("tpv/tpvContext.js"),
        source("tpv/tpvCatalogo.web.js"),
        source("tpv/tpvNativeDirectory.js"),
        readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8"),
        readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8"),
    ]);

    const start = security.indexOf("export async function getTpvIdentityContext");
    const end = security.indexOf("\nexport async function getTpvStaffCollaboratorAccessContext", start);
    assert.ok(start >= 0 && end > start);
    const attribution = security.slice(start, end).replace(/\/\/[^\n]*/g, "");
    assert.doesNotMatch(attribution, /getMyStaffContext|LEGACY_CASHIER_ROLES|TPV_STAFF_ROLE_REQUIRED|TPV_STAFF_AUTHORIZATION_UNAVAILABLE/);
    assert.match(attribution, /auth\.getTokenInfo\(\)/);
    assert.match(attribution, /const subjectId = _safeString\(tokenInfo\?\.subjectId\)/);
    assert.match(attribution, /const operatorId = "WIX_" \+ subjectType \+ ":" \+ subjectId/);
    assert.match(attribution, /memberId: subjectType === "MEMBER" \? subjectId : null/);
    assert.match(attribution, /wixUserId: subjectType === "USER" \? subjectId : null/);
    assert.match(attribution, /rolWebsite: null/);
    assert.match(attribution, /isCollaborator: null/);
    assert.match(attribution, /identityResolved = tokenInfo\?\.active === true/);
    assert.match(attribution, /\["USER", "MEMBER"\]\.includes\(subjectType\)/);
    assert.doesNotMatch(attribution, /tokenSiteId|expectedSiteId/);

    assert.match(operatorContext, /const identity = await getTpvIdentityContext\(traceId\)/);
    assert.match(operatorContext, /const actorId = cleanText\(identity\?\.actorId, 180\) \|\| "WIX_UNRESOLVED"/);
    assert.match(operatorContext, /const operatorId = cleanText\(identity\?\.operatorId, 180\) \|\| actorId/);
    assert.doesNotMatch(operatorContext, /TPV_OPERATOR_CONTEXT_UNAVAILABLE|throw new Error/);
    assert.match(operatorContext, /operatorResourceId: null/);
    assert.match(operatorContext, /import \{ listStaff \} from "backend\/staff"/);
    assert.match(operatorContext, /identityType === "MEMBER"[\s\S]*?staff\.memberId === subjectId[\s\S]*?staff\.wixUserId === subjectId/);
    assert.doesNotMatch(operatorContext, /BUSINESS_COLLECTIONS\.MAPA_STAFF|queryItems|wql\.eq/);
    assert.match(operatorContext, /operatorResourceId: null/);
    assert.doesNotMatch(operatorContext, /rolWebsite.*===|rolBookings.*===|requireCajero/);
    assert.match(context, /getTpvOperatorContext\(traceId\)/);
    assert.doesNotMatch(operatorContext, /input\.operatorId|payload\.operatorId/);

    // Staff/resource directory remains a business selector, not an access gate.
    assert.doesNotMatch(directory, /MAPA_STAFF|staffMembers|queryExtendedBookings|profesionalId/);
    assert.doesNotMatch(catalog, /listAuthorizedProfessionals|obtenerStaff|MapaStaff/);
    assert.doesNotMatch(html, /staffSelector|professionalSelector|state\.profesionalId/);
    assert.doesNotMatch(controller, /profesionalId: optionalString\(line\.profesionalId/);

    const caja = await source("tpv/tpvCaja.web.js");
    const sales = await source("tpv/tpvVentas.web.js");
    assert.ok(controller.includes('import { obtenerEstadoCaja, abrirSesionCaja } from "backend/tpv/tpvCaja.web"'));
    assert.doesNotMatch(controller, /reconciliarCajaLegacy|SESSION_RECONCILE/);
    assert.match(caja, /export const reconciliarCajaLegacy = webMethod/);
    assert.doesNotMatch(controller, /CASHIER_BOOTSTRAP|inicializarCaja/);
    assert.match(caja, /export const abrirSesionCaja = webMethod[\s\S]*?await initializeTpvCaja\(traceId\)/);
    assert.match(caja, /export const obtenerEstadoCaja = webMethod/);
    assert.match(caja, /export const abrirSesionCaja = webMethod/);
    assert.match(controller, /openingCash: payload\.openingCash[\s\S]*?numeric\(payload\.openingCash, "OPENING_CASH", \{ allowEmpty: false \}\)/);
    assert.match(caja, /toMinorUnits\(input\.openingCash, "OPENING_CASH"\)/);
    assert.match(caja, /payload: makeTpvPayload\(\{[\s\S]*?traceId,[\s\S]*?replayed,[\s\S]*?sessionId,[\s\S]*?movementId: openingMovement\.item\._id,[\s\S]*?transactionId: openingMovement\.item\._id/);
    assert.match(controller, /function normalizeSaleLines\(payload\)[\s\S]*?const cantidad = Number\(line\.cantidad\)/);
    assert.match(controller, /const lineas = normalizeSaleLines\(payload\)/);
    assert.match(controller, /function normalizeSalePayments\(value\)/);
    assert.match(controller, /pagos: normalizeSalePayments\(payload\.payments\)/);
    assert.match(controller, /TPV_PAYMENT_METHOD_UNSUPPORTED/);
    const saleWrite = controller.match(/case "SALE_REGISTER": \{([\s\S]*?)case "CASH_MOVEMENT":/)?.[1] || "";
    assert.match(saleWrite, /pagos: normalizeSalePayments\(payload\.payments\)/);
    assert.doesNotMatch(saleWrite, /TPV_PAYMENT_DISABLED|medioPago: null|paymentStatus: "PENDING"/);
    assert.match(sales, /prepareTpvSaleCatalog\(venta\?\.lineas\)/);
    assert.match(sales, /validateSaleDraft\(\{[\s\S]*?lineas: prepared\.lineas/);
    assert.match(sales, /catalogVerified: true/);
    assert.match(sales, /saleReady: saleReadinessBlockers\.length === 0/);
});

test("TPV WebMethods admit USER MEMBER transport and enforce staff context while preserving session lifecycle invariants", async () => {
    const [security, cash, sales, movements, closures, repository] = await Promise.all([
        source("security.js"),
        source("tpv/tpvCaja.web.js"),
        source("tpv/tpvVentas.web.js"),
        source("tpv/tpvMovimientos.web.js"),
        source("tpv/tpvCierres.web.js"),
        source("tpv/tpvRepository.js"),
    ]);

    const memberGuardStart = security.indexOf("export async function getTpvIdentityContext");
    const memberGuardEnd = security.indexOf("\nexport async function getTpvStaffCollaboratorAccessContext", memberGuardStart);
    const memberGuard = security.slice(memberGuardStart, memberGuardEnd);
    assert.match(memberGuard, /auth\.getTokenInfo\(\)/);
    assert.match(memberGuard, /identityResolved = tokenInfo\?\.active === true/);
    assert.doesNotMatch(memberGuard, /getMyStaffContext|ALLOWED_STAFF_ROLES|roleWebsite|requireTpvStaffCollaboratorAccess/);
    assert.match(security, /export async function requireTpvStaffCollaboratorAccess/);
    assert.match(security, /export async function requireTpvMarianManager/);
    assert.doesNotMatch(security, /TPV_STAFF_ROLE_REQUIRED|TPV_STAFF_AUTHORIZATION_UNAVAILABLE/);


    for (const writer of [cash, closures, movements]) {
        assert.match(writer, /Permissions\.Anyone/);
        assert.doesNotMatch(writer, /Permissions\.(?:SiteMember|Admin)/);
        assert.match(writer, /resolveTpvContext\(traceId\)/);
    }
    const movementWriter = movements.slice(
        movements.indexOf("export const registrarMovimientoCaja"),
        movements.indexOf("export const obtenerMovimientosCaja")
    );
    assert.match(movementWriter, /resolveTpvContext\(traceId\)/);

    assert.match(cash, /openedAt: new Date\(\)/);
    assert.match(cash, /openingCashMinor/);
    assert.match(cash, /cashierMemberId: operator\.operatorId/);
    assert.match(cash, /terminalId:/);
    assert.match(repository, /export function assertTpvLedgerTypeSupported/);
    assert.match(repository, /assertTpvLedgerTypeSupported/);
    assert.match(repository, /export async function latestOpenTpvSession/);
    assert.match(repository, /export async function withTpvSessionLock/);
    for (const writer of [movements, closures]) {
        assert.match(writer, /latestOpenTpvSession\(\)/);
        assert.match(writer, /withTpvSessionLock\(/);
    }
    assert.match(closures, /closedByMemberId: operator\.operatorId/);
    assert.match(closures, /closed: true/);
});

test("TPV split payments reconcile in minor units and cash movements affect physical cash only", async () => {
    const [validation, summary, movements, config] = await Promise.all([
        source("tpv/tpvValidation.js"),
        source("tpv/tpvCierresCore.js"),
        source("tpv/tpvMovimientos.web.js"),
        source("internalConfig.js"),
    ]);

    assert.match(validation, /import \{[^}]*TPV_PAYMENT_METHOD[^}]*\} from "backend\/internalConfig"/);
    assert.ok(validation.includes("Object.values(TPV_PAYMENT_METHOD)"));
    for (const method of ["EFECTIVO", "TARJETA", "BIZUM", "BONO", "TARJETA_REGALO", "OTROS"]) {
        assert.ok(config.includes(method + ': "' + method + '"'));
    }
    assert.match(validation, /importePagadoMinor \+= importeAplicadoMinor/);
    assert.match(validation, /paymentBreakdownMinor\[medioPago\] \+= importeAplicadoMinor/);
    assert.match(validation, /TPV_OVERPAYMENT/);
    assert.match(validation, /TPV_CHANGE_REQUIRES_CASH/);
    assert.match(summary, /case TPV_PAYMENT_METHOD\.EFECTIVO:[\s\S]*?totals\.cashMinor = addMinorAmount/);
    assert.match(summary, /case TPV_PAYMENT_METHOD\.TARJETA:[\s\S]*?totals\.cardMinor = addMinorAmount/);
    assert.match(summary, /case TPV_PAYMENT_METHOD\.BIZUM:[\s\S]*?totals\.bizumMinor = addMinorAmount/);
    assert.ok(summary.includes("case TPV_PAYMENT_METHOD.BONO:"));
    assert.ok(summary.includes("case TPV_PAYMENT_METHOD.TARJETA_REGALO:"));
    assert.ok(summary.includes("case TPV_PAYMENT_METHOD.OTROS:"));
    assert.match(summary, /totals\.expectedCashMinor = \[/);
    assert.match(summary, /TPV_PAYMENT_SIGN_INVALID/);
    assert.match(summary, /TPV_PAYMENT_TOTAL_OVERFLOW/);
    assert.match(summary, /TPV_REFUND_AMOUNT_INVALID/);
    assert.match(summary, /TPV_CASH_MOVEMENT_TOTAL_OVERFLOW/);
    assert.match(movements, /input\.paymentMethod \|\| TPV_PAYMENT_METHOD\.EFECTIVO/);
    assert.match(movements, /affectsPhysicalCash: true/);
    assert.match(movements, /normalizeClientIdempotencyKey\(input\.idempotencyKey\)/);
    assert.match(config, /SOURCE_TYPE: "TPV"/);
    assert.doesNotMatch(config, /TPV_HISTORICAL_POLICY/);
    assert.doesNotMatch(config, /TPV_LEGACY_EVENT_MOVEMENT_TYPES/);
    assert.doesNotMatch(config, /ALLOW_REAL_PAYMENTS|ALLOW_NATIVE_WRITES|CAPABILITIES:/);
});

test("TPV X/Z reports, immutable audit records and native/fiscal side-effect boundaries are explicit", async () => {
    const [closures, summary, repository, audit, sales, widget, config] = await Promise.all([
        source("tpv/tpvCierres.web.js"),
        source("tpv/tpvCierresCore.js"),
        source("tpv/tpvRepository.js"),
        source("tpv/tpvAuditoria.web.js"),
        source("tpv/tpvVentas.web.js"),
        readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8"),
        source("internalConfig.js"),
    ]);

    assert.doesNotMatch(closures.slice(closures.indexOf("export const generarTicketX"), closures.indexOf("export const generarCierreZ")), /appendTpvAudit|insertTpvEvent|withTpvSessionLock/);
    assert.match(closures, /readOnly: true,[\s\S]*?closesSession: false/);
    assert.match(closures, /action: "TICKET_Z_CLOSED"/);
    assert.match(summary, /getPendingTpvSales\(session\.sessionId\)/);
    assert.match(closures, /getPendingTpvRefunds\(session\.sessionId\)/);
    assert.match(closures, /totals\.reconciliationOk !== true/);
    assert.match(closures, /closed: true/);
    assert.match(closures, /closedByMemberId: operator\.operatorId/);
    assert.match(repository, /processedAt: new Date\(\)/);
    assert.match(repository, /type === "APERTURA" \|\| type === "ENTRADA"/);
    assert.match(repository, /addMinorUnitDelta\(caja\.cashAmount \|\| 0, amountMinor, "CASH_AMOUNT"\)/);
    assert.doesNotMatch(repository, /Number\(caja\.cashAmount \|\| 0\) \+ amount/);
    assert.match(repository, /controlType: CONTROL_TYPE.TPV_AUDIT_EVENT/);
    assert.match(repository, /action: String\(action \|\| "UNKNOWN"\)/);
    assert.match(repository, /actorId: String\(actorId \|\| "UNKNOWN"\)/);
    assert.match(audit, /await getTpvIdentityContext\(traceId\)/);
    assert.match(audit, /await enforceTpvRateLimit\(operator\.operatorId, traceId, "TPV_READ"\)/);
    assert.match(audit, /export const obtenerAuditoriaTPV = webMethod/);
    assert.match(audit, /TPV_COLLECTIONS\.AUDITORIA/);
    assert.match(audit, /wql\.eq\("payload\.sessionId", sessionId\)/);
    assert.match(audit, /wql\.eq\("payload\.entityId", entityId\)/);
    assert.match(audit, /allowTruncated: true/);
    assert.match(repository, /filter: auditFilter/);
    assert.match(repository, /addMinorUnitDelta/);
    assert.match(audit, /data: \{[\s\S]*items,[\s\S]*count: items\.length/);
    assert.doesNotMatch(audit, /isSynthetic: true|realPayment: false/);
    const controller = await readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8");
    assert.match(controller, /import \{ obtenerAuditoriaTPV as obtenerAuditoriaTPVLista \} from "backend\/tpv\/tpvAuditoria\.web"/);
    assert.match(controller, /case "AUDIT_LIST":[\s\S]*?obtenerAuditoriaTPVLista/);
    assert.equal(controller.includes('from "backend/tpv/tpvAuditoria.web"'), true);
    assert.match(widget, /Auditoría de operaciones/);
    assert.match(widget, /item\.action/);
    assert.match(widget, /item\.actorId/);
    assert.match(sales, /PENDING_PAYMENT/);
    assert.ok(sales.includes("BUSINESS_COLLECTIONS.TRANSACCIONES_TPV"));
    assert.match(config, /TPV_RUNTIME_POLICY/);
    assert.doesNotMatch(config, /fiscalEmission|FISCAL_EMISSION_ENABLED/);
    assert.match(config, /SOURCE_TYPE: "TPV"/);
    assert.doesNotMatch(config, /ALLOW_NATIVE_WRITES|CAPABILITIES:/);
    assert.doesNotMatch(sales, /createOrder|createInvoice|verifactuQrUrl/i);
    assert.doesNotMatch(widget, /verifactuQrUrl|Veri\*Factu/i);
    assert.match(summary, /reconciliationOk = totals\.totalCollectedMinor === totals\.netSalesMinor/);
});

test("TPV operational session contract exposes authenticated identity, Madrid time and distinct lifecycle states", async () => {
    const [cash, repository, movements, sales, closures, audit, controller, widget] = await Promise.all([
        source("tpv/tpvCaja.web.js"),
        source("tpv/tpvRepository.js"),
        source("tpv/tpvMovimientos.web.js"),
        source("tpv/tpvVentas.web.js"),
        source("tpv/tpvCierres.web.js"),
        source("tpv/tpvAuditoria.web.js"),
        readFile(new URL("../public/tpvPageController.js", backendRoot), "utf8"),
        readFile(new URL("%23htmlTPV.txt", repoRoot), "utf8"),
    ]);

    assert.match(repository, /export async function latestTpvSession/);
    assert.match(repository, /status: "CERRADA"/);
    assert.match(repository, /operatorResourceId: String\(state\.operatorResourceId/);
    assert.match(repository, /operatorDisplayName: String\(state\.operatorDisplayName/);
    assert.match(repository, /export async function latestOpenTpvSession/);
    assert.match(cash, /OPERATIONAL_CASH_STATUS = Object\.freeze/);
    assert.match(cash, /operationalStatus: OPERATIONAL_CASH_STATUS\.NONE/);
    assert.match(cash, /const canOpenSession = cajaActual\.projectionStatus === "NOT_INITIALIZED"/);
    assert.match(cash, /operationalWritesAvailable: false/);
    assert.match(cash, /operationalWritesAvailable: status === OPERATIONAL_CASH_STATUS\.OPEN/);
    assert.match(cash, /cajaActual\.cashRegisterStatus === OPERATIONAL_CASH_STATUS\.CLOSED/);
    assert.match(cash, /session\.sessionId !== "TPV-SESSION-" \+ dayKey/);
    assert.match(cash, /errorResult\("TPV_PREVIOUS_SESSION_NOT_CLOSED", "TPV_PREVIOUS_SESSION_NOT_CLOSED", traceId\)/);
    assert.match(cash, /errorResult\("TPV_SESSION_ALREADY_CLOSED_TODAY", "TPV_SESSION_ALREADY_CLOSED_TODAY", traceId\)/);
    assert.match(cash, /operatorId: session\.operatorId/);
    assert.match(cash, /actorId: session\.actorId/);
    assert.match(cash, /operatorResourceId: session\.operatorResourceId/);
    assert.match(cash, /operatorDisplayName: session\.operatorDisplayName/);
    assert.match(cash, /timeZone: SDK_CONFIG\.TZ/);
    assert.match(cash, /integrationStatus: "NO_ENVIADO"/);

    assert.ok(sales.includes("BUSINESS_COLLECTIONS.TRANSACCIONES_TPV"));
    assert.match(sales, /latestOpenTpvSession/);
    assert.match(sales, /withTpvSessionLock/);
    assert.match(sales, /insertTpvEvent/);
    assert.match(sales, /addTpvNativeOfflinePayment/);
    assert.match(sales, /TPV_COLLECTIONS\.PAGOS/);
    assert.doesNotMatch(sales, /realPayment: false|isSynthetic: true/);
    assert.match(movements, /paymentStatus: "NOT_APPLICABLE"/);
    assert.match(closures, /paymentStatus: "NOT_APPLICABLE"/);
    assert.match(movements, /const requestedSessionId = sessionIdFromInput\(input\)/);
    assert.match(movements, /queryTpvOperationalLedgerRecords\(\{[\s\S]*?sessionId,[\s\S]*?movementTypes:/);
    assert.match(movements, /integrationStatus: "NO_ENVIADO"/);
    assert.match(closures, /if \(!requestedSessionId\) throw new Error\("TPV_SESSION_REQUIRED"\)/);
    assert.match(closures, /operationalStatus: "CERRADA"/);
    assert.match(audit, /if \(!sessionId \|\| sessionId\.length > 128/);
    assert.match(audit, /recordSessionId === sessionId/);
    assert.match(audit, /recordSessionId\s*\?\s*recordSessionId === sessionId/);
    assert.match(audit, /timeZone: SDK_CONFIG\.TZ/);
    assert.doesNotMatch(controller, /PARTIAL_CASH_COUNT|registrarArqueoParcial/);
    assert.doesNotMatch(cash, /registrarArqueoParcial/);
    assert.match(controller, /const sessionId = optionalString\(payload\.sessionId, 160\)/);
    assert.match(controller, /if \(!sessionId\) \{\s*throw new Error\("TPV_SESSION_REQUIRED"\);\s*\}/);
    assert.match(controller, /Cash requires physical receipt; card\/Bizum require an external reference and explicit operator confirmation/);
    assert.match(widget, /new Intl\.DateTimeFormat\("es-ES",[\s\S]*?timeZone/);
    assert.match(widget, /operatorLabel/);
    assert.match(widget, /operationalStatus === "CERRADA"/);
    assert.match(widget, /canOpenSession = state\.session\?\.canOpenSession/);
    assert.match(widget, /await refreshCashState\(/);
    assert.doesNotMatch(widget, /SIMULATED_SUCCESS/);
});

test("TPV records external payments only after confirmation and keeps AEAT writes gated", async () => {
    const [nativeCommerce, writeContract, emission, config] = await Promise.all([
        source("tpv/tpvNativeCommerce.js"),
        source("tpv/tpvWriteV1Contract.js"),
        source("aeatTpvEmission.js"),
        source("internalConfig.js"),
    ]);
    assert.match(nativeCommerce, /This operation does not collect or authorize money/);
    assert.match(nativeCommerce, /TPV_EXTERNAL_PAYMENT_REFERENCE_REQUIRED/);
    assert.match(writeContract, /externalPaymentConfirmed !== true/);
    assert.match(config, /AEAT_TPV_FISCAL_WRITES_ENABLED = false/);
    assert.match(emission, /AEAT_TPV_FISCAL_WRITES_DISABLED/);
    assert.doesNotMatch(emission, /wix\.request|fetch\(|qrCode|qrUrl/i);
});


test("TPV sale success reports and audits the verified cash, card or Bizum method", async () => {
    const [sales, nativeCommerce, writeContract] = await Promise.all([
        source("tpv/tpvVentas.web.js"),
        source("tpv/tpvNativeCommerce.js"),
        source("tpv/tpvWriteV1Contract.js"),
    ]);
    assert.match(sales, /medioPago: payment\.medioPago \|\| "EFECTIVO"/);
    assert.match(sales, /paymentMethod !== TPV_PAYMENT_METHOD\.EFECTIVO/);
    assert.match(nativeCommerce, /cumulativeMinor > order\.totalMinor/);

    const auditStart = sales.indexOf("async function appendSalePaymentAudit");
    const auditEnd = sales.indexOf("export const registrarVenta", auditStart);
    assert.ok(auditStart > -1 && auditEnd > auditStart, "appendSalePaymentAudit must exist");
    const paymentAudit = sales.slice(auditStart, auditEnd);
    assert.match(
        paymentAudit,
        /const paymentMethod = String\(payment\.medioPago \|\| ""\)\.trim\(\)\.toUpperCase\(\)/
    );
    assert.match(paymentAudit, /SUPPORTED_WRITE_V1_PAYMENT_METHODS\.includes\(paymentMethod\)/);
    assert.match(paymentAudit, /paymentMethod,/);
    assert.doesNotMatch(paymentAudit, /paymentMethod:\s*"EFECTIVO"/);

    assert.match(writeContract, /export const SUPPORTED_WRITE_V1_PAYMENT_METHODS = Object\.freeze\(\[/);
    for (const method of ["EFECTIVO", "TARJETA", "BIZUM"]) {
        assert.match(writeContract, new RegExp(`"${method}"`));
    }
});

test("TPV movement export preserves missing numeric fields instead of coercing null to zero", async () => {
    const exportModule = await source("tpv/tpvExport.web.js");
    assert.match(exportModule, /function safeIntegerOrNull\(value\)[\s\S]*?value === null \|\| value === undefined/);
    assert.match(exportModule, /typeof value === "string" && !value\.trim\(\)/);
    assert.match(exportModule, /typeof value === "boolean"/);
    assert.match(exportModule, /safeIntegerOrNull\(record\.amountMinor\) \?\?\s*safeIntegerOrNull\(record\.totalMinor\)/);
    assert.match(exportModule, /sequenceNumber: safeIntegerOrNull\(record\.sequenceNumber\)/);
});


test("TPV-RECOVERY-01 scheduled recovery reuses only persisted, cashier-confirmed payment intents", async () => {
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
