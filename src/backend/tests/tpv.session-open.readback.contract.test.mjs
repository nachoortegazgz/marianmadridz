import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("SESSION_OPEN confirms session, physical movement and audit by read-back", async () => {
    const source = await readFile(new URL("../tpv/tpvCaja.web.js", import.meta.url), "utf8");
    const start = source.indexOf("export const abrirSesionCaja");
    const end = source.indexOf("\n);", start);
    assert.notEqual(start, -1, "SESSION_OPEN web method must exist");
    assert.notEqual(end, -1, "SESSION_OPEN web method must close");
    const block = source.slice(start, end);

    assert.match(block, /await initializeTpvCaja\(traceId\)/);
    assert.match(block, /await withTpvSessionLock\(sessionId, traceId/);
    assert.match(block, /const previousSession = await latestTpvSession\(\)/);
    assert.match(block, /resolveNextOpeningFund\(previousSession\)/);
    assert.match(block, /openingCashMinor = previousClose\.openingCashMinor/);
    assert.match(block, /TPV_OPENING_FUND_MISMATCH/);
    assert.match(block, /previousSession\.closePending === true/);
    assert.match(block, /repairTpvSessionCloseFromTicketZ\(previousSession\.sessionId, traceId\)/);
    assert.match(source, /hasClosedZForPreviousSession/);
    assert.match(block, /queryTpvRecords\(TPV_COLLECTIONS\.SESIONES_CAJA, wql\.eq\("sessionId", sessionId\)\)/);
    assert.match(block, /queryTpvRecords\(TPV_COLLECTIONS\.MOVIMIENTOS_CAJA, wql\.eq\("sessionId", sessionId\)\)/);
    assert.match(block, /queryTpvRecords\(TPV_COLLECTIONS\.AUDITORIA, wql\.eq\("dedupeKey", idempotencyKey \+ ":AUDIT"\)\)/);
    assert.match(block, /readTpvCajaSnapshot\(\)/);
    assert.match(block, /cashierSnapshot\?\.projectionStatus === "CANONICAL"/);
    assert.match(block, /cashierSnapshot\?\.cashRegisterStatus === OPERATIONAL_CASH_STATUS\.OPEN/);
    assert.match(block, /record\?\.status === "ABIERTA"/);
    assert.match(block, /record\?\.idempotencyKey === idempotencyKey \+ ":MOVEMENT"/);
    assert.match(block, /record\?\.dedupeKey === idempotencyKey \+ ":AUDIT"/);
    assert.doesNotMatch(block, /record\?\._id === idempotencyKey/);
    assert.doesNotMatch(block, /record\?\._id === idempotencyKey \+ ":MOVEMENT"/);
    assert.doesNotMatch(block, /record\?\._id === idempotencyKey \+ ":AUDIT"/);
    assert.match(block, /TPV_SESSION_OPEN_READBACK_INCOMPLETE/);
    assert.match(block, /!persistedSession \|\| !persistedMovement \|\| !persistedAudit/);
});


test("read-only cashier preview exposes only the exact unverified legacy candidate for SESSION_OPEN", async () => {
    const repository = await readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8");
    const start = repository.indexOf("export async function readTpvCajaSnapshot");
    const end = repository.indexOf("async function _getCajaActual", start);
    const block = repository.slice(start, end);

    assert.match(block, /isLegacyUnverifiedCajaActualReconciliable\(caja,\s*\{/);
    assert.match(block, /singletonId:\s*SINGLETONS\.CAJA_ACTUAL_ITEM_ID/);
    assert.match(block, /singletonKey:\s*SINGLETONS\.CAJA_PRINCIPAL/);
    assert.match(block, /canStartSession:\s*!session\?\.closePending\s*&&\s*\(canonicalBootstrap\s*\|\|\s*legacyOpenable\s*\|\|\s*legacyUnverifiedCandidate\)/);

    const cashier = await readFile(new URL("../tpv/tpvCaja.web.js", import.meta.url), "utf8");
    const stateStart = cashier.indexOf("export const obtenerEstadoCaja");
    const stateEnd = cashier.indexOf("export const abrirSesionCaja", stateStart);
    const stateBlock = cashier.slice(stateStart, stateEnd);
    assert.match(stateBlock, /cajaActual\.canStartSession === true/);
});

test("CajaActual legacy reconciliation is locked, ledger-gated and read-back verified", async () => {
    const repository = await readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8");
    const start = repository.indexOf("export async function reconcileUnverifiedCajaActual");
    const end = repository.indexOf("export async function initializeTpvCaja", start);
    const block = repository.slice(start, end);
    assert.match(block, /withCajaActualProjectionLock\(normalizedTraceId/);
    assert.match(block, /isLegacyUnverifiedCajaActualReconciliable\(caja,/);
    assert.doesNotMatch(block, /recordNature/);
    assert.match(block, /SINGLETONS\.CAJA_ACTUAL_ITEM_ID/);
    assert.match(block, /SINGLETONS\.CAJA_PRINCIPAL/);
    assert.match(block, /caja\._id \|\| ""\) !== SINGLETONS\.CAJA_ACTUAL_ITEM_ID/);
    assert.match(block, /_hasUnmarkedLedgerRows\(\s*BUSINESS_COLLECTIONS\.TRANSACCIONES_TPV/);
    assert.match(block, /_hasUnmarkedLedgerRows\(\s*BUSINESS_COLLECTIONS\.MOVIMIENTOS_CAJA\s*\)/);
    assert.match(block, /updateCajaActualIfUnchanged\(updated, caja\)/);
    assert.doesNotMatch(block, /updateItem\(BUSINESS_COLLECTIONS\.CAJA_ACTUAL, updated\)/);
    assert.match(block, /snapshot\.projectionStatus !== "CANONICAL_BOOTSTRAP"/);
    assert.match(block, /snapshot\.canStartSession !== true/);
    assert.match(repository, /function _isSyntheticLedgerRow\(item\)/);
    assert.equal((repository.match(/page\.items\.some\(\(item\) => !_isSyntheticLedgerRow\(item\)\)/g) || []).length, 2);
    assert.match(block, /ensureLegacyCajaReconciliationAudit\(caja, normalizedTraceId\)/);
    assert.match(block, /ensureLegacyCajaReconciliationAudit\(saved, normalizedTraceId\)/);
    assert.match(block, /auditPersisted: true/);
    assert.match(block, /TPV_CASH_REGISTER_RECONCILIATION_AUDIT_NOT_CONFIRMED/);
});


test("TPV-SESSION-OPEN-LEGACY-01 reconciles only after verified identity context and request validation", async () => {
    const [source, repository] = await Promise.all([
        readFile(new URL("../tpv/tpvCaja.web.js", import.meta.url), "utf8"),
        readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8"),
    ]);
    const start = source.indexOf("export const abrirSesionCaja");
    const end = source.indexOf("export const cerrarSesionCaja", start);
    const block = source.slice(start, end);
    const authIndex = block.indexOf("resolveTpvContext(traceId)");
    const expectedSessionIndex = block.indexOf("TPV_SESSION_PREVIEW_STALE");
    const snapshotIndex = block.indexOf("const cajaSnapshot = await readTpvCajaSnapshot()");
    const reconcileIndex = block.indexOf("reconcileUnverifiedCajaActual(traceId, {");
    const initializeIndex = block.indexOf("initializeTpvCaja(traceId)");
    assert.ok(authIndex >= 0);
    assert.ok(snapshotIndex > expectedSessionIndex);
    assert.ok(reconcileIndex > snapshotIndex);
    assert.match(block, /cajaSnapshot\.projectionStatus === "LEGACY_UNVERIFIED"/);
    assert.ok(initializeIndex > reconcileIndex);
    assert.match(block, /Permissions\.Anyone/);
    const reconcileStart = repository.indexOf("export async function reconcileUnverifiedCajaActual");
    const reconcileEnd = repository.indexOf("export async function initializeTpvCaja", reconcileStart);
    assert.doesNotMatch(repository.slice(reconcileStart, reconcileEnd), /recordNature/);
    assert.match(repository, /withCajaActualProjectionLock\(normalizedTraceId/);
});

test("next SESSION_OPEN preview inherits only a verified fund from the last closed Z", async () => {
    const [cashier, repository, html] = await Promise.all([
        readFile(new URL("../tpv/tpvCaja.web.js", import.meta.url), "utf8"),
        readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8"),
        readFile(new URL("%23htmlTPV.txt", new URL("../../../", import.meta.url)), "utf8"),
    ]);
    assert.match(cashier, /async function resolveNextOpeningFund\(session\)/);
    assert.match(cashier, /closedRecords\.length !== 1/);
    assert.match(cashier, /fundCashMinor/);
    assert.match(cashier, /LEGACY_CLOSE_REQUIRES_DECLARATION/);
    assert.match(cashier, /openingCashSource: "LAST_CIERRE_Z"/);
    assert.match(cashier, /openingCash: nextOpeningFund\.openingCashMinor === null/);
    assert.match(repository, /cashAmount: 0/);
    assert.match(repository, /fundCashMinor: Number\(record\.openingCashMinor \|\| 0\)/);
    assert.match(repository, /closePending: false/);
    assert.match(html, /Fondo heredado automáticamente del último Cierre Z/);
    assert.match(html, /inheritedOpeningCash \? "readonly" : ""/);
});

test("TPV-416 independent legacy reconciliation is audited and never opens a cash session", async () => {
    const source = await readFile(new URL("../tpv/tpvCaja.web.js", import.meta.url), "utf8");
    const start = source.indexOf("export const reconciliarCajaLegacy = webMethod(");
    const end = source.indexOf("\n);", start);
    assert.ok(start >= 0, "independent legacy reconciliation WebMethod must exist");
    assert.ok(end > start, "independent legacy reconciliation WebMethod must close");
    const block = source.slice(start, end);

    for (const required of [
        "Permissions.Anyone",
        "resolveTpvContext(traceId)",
        "enforceTpvRateLimit(operator.operatorId, traceId)",
        "reconcileUnverifiedCajaActual(traceId, { actorId: operator.actorId || operator.operatorId })",
        "result.auditPersisted !== true",
        "projectionStatus: result.snapshot.projectionStatus",
        "cashRegisterStatus: result.snapshot.cashRegisterStatus",
        "auditPersisted: true",
        "auditId: result.auditId",
        "TPV_CASH_REGISTER_RECONCILIATION_FAILED",
    ]) {
        assert.ok(block.includes(required), "missing reconciliation contract: " + required);
    }
    assert.doesNotMatch(block, /abrirSesionCaja|initializeTpvCaja|insertTpvEvent|withTpvSessionLock|registrarMovimientoCaja|generarCierreZ/);

    const repository = await readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8");
    const auditStart = repository.indexOf("async function ensureLegacyCajaReconciliationAudit");
    const auditEnd = repository.indexOf("export async function latestTpvSession", auditStart);
    assert.ok(auditStart >= 0 && auditEnd > auditStart, "legacy reconciliation audit helper must exist");
    const audit = repository.slice(auditStart, auditEnd);
    assert.match(audit, /appendTpvAudit/);
    assert.match(audit, /CAJA_LEGACY_PROJECTION_RECONCILED/);
    assert.match(audit, /legacy\.reconciliationActorId \|\| "SYSTEM_RECONCILIATION"/);
    assert.match(audit, /TPV_CAJA_LEGACY_RECONCILIATION:/);
});
