import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
    assertBulkPatchAllowed,
    assertInsertAllowed,
    assertUpdateAllowed,
    assertRemoveAllowed,
} from "../dataAccessPolicy.js";
import {
    TPV_COLLECTIONS,
    TPV_LEDGER_SOURCE,
    TPV_RUNTIME_POLICY,
    SDK_CONFIG,
    CONTROL_TYPE,
    OPERATIONAL_COLLECTIONS,
} from "../internalConfig.js";
import {
    normalizeClientIdempotencyKey,
    normalizeIdempotencyKey,
    normalizePaymentMethod,
    toMinorUnits,
    fromMinorUnits,
    makeTpvPayload,
    makeTpvRefundLockId,
    makeTpvSessionLockId,
    makeTpvTransactionId,
    makeTpvId,
    assertTpvCajaIntegrity,

} from "../tpv/tpvUtils.js";

test("TPV runtime policy uses the same contract independent of environment labels", async () => {
    const source = await readFile(new URL("../internalConfig.js", import.meta.url), "utf8");
    assert.equal(TPV_RUNTIME_POLICY.SOURCE_TYPE, "TPV");
    assert.equal(TPV_RUNTIME_POLICY.LEDGER_VERSION, "TPV_LEDGER_V3");
    assert.equal(TPV_RUNTIME_POLICY.SCHEMA_VERSION, 3);
    assert.equal(SDK_CONFIG.CURRENCY_CODE, "EUR");
    assert.equal(SDK_CONFIG.TZ, "Europe/Madrid");
    assert.equal(TPV_RUNTIME_POLICY.CURRENCY, undefined);
    assert.equal(TPV_RUNTIME_POLICY.CURRENCY_CODE, undefined);
    assert.equal(TPV_RUNTIME_POLICY.TIME_ZONE, undefined);
    assert.equal(TPV_RUNTIME_POLICY.ALLOW_REAL_PAYMENTS, undefined);
    assert.equal(TPV_RUNTIME_POLICY.ALLOW_NATIVE_WRITES, undefined);
    assert.equal(TPV_RUNTIME_POLICY.CAPABILITIES, undefined);
    assert.doesNotMatch(source, /TPV_RUNTIME_POLICY[\\s\\S]*?ALLOW_REAL_PAYMENTS|TPV_RUNTIME_POLICY[\\s\\S]*?ALLOW_NATIVE_WRITES/);
});

test("CajaActual integrity accepts only the neutral v3 contract", () => {
    const bootstrap = {
        cashRegisterStatus: "CERRADA",
        snapshotSource: TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE,
        conceptOperations: { tpvRuntime: {
            sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
            siteId: TPV_RUNTIME_POLICY.SITE_ID,
            ledgerVersion: TPV_RUNTIME_POLICY.LEDGER_VERSION,
            schemaVersion: TPV_RUNTIME_POLICY.SCHEMA_VERSION,
        } },
    };
    assert.doesNotThrow(() => assertTpvCajaIntegrity(bootstrap, { allowBootstrap: true }));

    const activeCaja = {
        cashRegisterStatus: "ABIERTA",
        snapshotSource: TPV_RUNTIME_POLICY.CASH_REGISTER_SOURCE,
        traceId: "TPV:" + TPV_RUNTIME_POLICY.SITE_ID + ":SESSION-NEUTRAL",
        conceptOperations: { tpvRuntime: {
            sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
            siteId: TPV_RUNTIME_POLICY.SITE_ID,
            ledgerVersion: TPV_RUNTIME_POLICY.LEDGER_VERSION,
            schemaVersion: TPV_RUNTIME_POLICY.SCHEMA_VERSION,
            sessionId: "SESSION-NEUTRAL",
            eventHash: "a".repeat(64),
        } },
    };
    assert.doesNotThrow(() => assertTpvCajaIntegrity(activeCaja));

    const sameContractCaja = {
        ...activeCaja,
        cashRegisterStatus: "CERRADA",
        conceptOperations: { tpvRuntime: {
            ...activeCaja.conceptOperations.tpvRuntime,
            sessionId: "SESSION-CLOSED",
        } },
    };
    assert.doesNotThrow(() => assertTpvCajaIntegrity(sameContractCaja));
});

test("CajaActual operational projections use neutral metadata and ignore historical fields", async () => {
    const [repository, utilities] = await Promise.all([
        readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8"),
        readFile(new URL("../tpv/tpvUtils.js", import.meta.url), "utf8"),
    ]);
    assert.match(repository, /conceptOperations\.tpvRuntime = sourceState/);
    assert.match(repository, /tpvRuntime: \{/);
    assert.match(repository, /TPV_RUNTIME_POLICY\.SOURCE_TYPE/);
    assert.doesNotMatch(repository, /processingMode:|reconciliationStatus:|allowNativePayments:|allowNativeRefunds:/);
    assert.match(utilities, /export function getTpvRuntimeState\(caja\)/);
    assert.match(utilities, /caja\?\.conceptOperations\?\.tpvRuntime/);
    assert.doesNotMatch(utilities, /tpvSandbox/);
    assert.match(repository, /_isTpvLedgerItem/);
    assert.doesNotMatch(repository, /_isHistoricalTpvLedgerItem/);
});

test("logical TPV entities cannot be newly persisted until the canonical ledger is implemented", () => {
    const logicalTypes = Object.values(TPV_COLLECTIONS);
    assert.equal(new Set(logicalTypes).size, logicalTypes.length);
    assert.ok(logicalTypes.every((value) => value.startsWith("TPV_LOGICAL_")));

    const item = {
        _id: "TPV_TEST_ROW",
        hash: "a".repeat(64),
        sequenceNumber: 1,
        transactionId: "TPV_TEST_ROW",
        traceId: "TPV:" + TPV_RUNTIME_POLICY.SITE_ID + ":SESSION-TEST",
        movementType: "TPV_PAYMENT",
        recordSource: TPV_LEDGER_SOURCE,
        payloadFiscal: {
            sourceType: TPV_RUNTIME_POLICY.SOURCE_TYPE,
            siteId: TPV_RUNTIME_POLICY.SITE_ID,
            ledgerVersion: TPV_RUNTIME_POLICY.LEDGER_VERSION,
            schemaVersion: TPV_RUNTIME_POLICY.SCHEMA_VERSION,
            sessionId: "SESSION-TEST",
            logicalCollection: TPV_COLLECTIONS.PAGOS,
            idempotencyKey: "TPV-TEST-IDEMPOTENCY",
            requestFingerprint: "f".repeat(64),
        },
    };

    assert.doesNotThrow(() => assertInsertAllowed("MovimientosCaja", item));
    assert.throws(() => assertUpdateAllowed("MovimientosCaja", item), { code: "LEDGER_APPEND_ONLY" });
    assert.throws(() => assertRemoveAllowed("MovimientosCaja", item._id, undefined, item), { code: "LEDGER_APPEND_ONLY" });
    assert.throws(() => assertRemoveAllowed("MovimientosCaja", "ledger-row"), { code: "LEDGER_APPEND_ONLY" });

    for (const logicalType of logicalTypes) {
        assert.throws(() => assertInsertAllowed(logicalType, item), /DATA_ACCESS_ERROR/);
    }
});

test("TPV refund lock allows only scoped compare-and-swap fields", () => {
    const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
    assert.doesNotThrow(() => assertInsertAllowed(collection, {
        _id: "TPVQaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        controlType: CONTROL_TYPE.TPV_REFUND_LOCK,
        dedupeKey: "TPV_REFUND:TPV-SALE-TEST",
        traceId: "test",
        status: "ACTIVE",
        version: 0,
        expiresAt: new Date(),
        payload: { sourceType: "TPV", siteId: TPV_RUNTIME_POLICY.SITE_ID },
    }));
    assert.doesNotThrow(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "status", action: "SET_FIELD", value: "RELEASED" },
        { fieldPath: "expiresAt", action: "SET_FIELD", value: new Date() },
        { fieldPath: "payload", action: "SET_FIELD", value: { sourceType: "TPV", siteId: TPV_RUNTIME_POLICY.SITE_ID } },
        { fieldPath: "version", action: "INCREMENT_FIELD", value: 1 },
    ], {
        controlType: { $eq: CONTROL_TYPE.TPV_REFUND_LOCK },
        version: { $eq: 0 },
        status: { $eq: "ACTIVE" },
    }));
    assert.throws(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "payloadJson", action: "SET_FIELD", value: "{}" },
    ], {
        controlType: { $eq: CONTROL_TYPE.TPV_REFUND_LOCK },
        version: { $eq: 0 },
        status: { $eq: "ACTIVE" },
    }), /DATA_ACCESS_ERROR/);
});

test("refund lock IDs are deterministic and respect Wix CMS _id length", () => {
    const saleId = "SALE-" + "x".repeat(100);
    const first = makeTpvRefundLockId(saleId);
    assert.equal(first, makeTpvRefundLockId(saleId));
    assert.equal(first.length, 36);
    assert.match(first, /^TPVQ[a-f0-9]{32}$/);
});

test("refund lock is mutable only through its scoped compare-and-swap policy", () => {
    const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
    assert.throws(() => assertUpdateAllowed(collection, {
        _id: "TPVQaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        controlType: CONTROL_TYPE.TPV_REFUND_LOCK,
        dedupeKey: "TPV_REFUND:TPV-SALE-TEST",
        traceId: "test",
        version: 0,
        status: "RELEASED",
    }), /DATA_ACCESS_ERROR/);
    assert.throws(() => assertRemoveAllowed(
        collection,
        "TPVQaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
        CONTROL_TYPE.TPV_REFUND_LOCK
    ), { code: "CMS_DELETE_PROHIBITED" });
});

test("TPV session lock is deterministic, bounded and CAS-only", () => {
    const sessionId = "SESSION-20261116";
    const lockId = makeTpvSessionLockId(sessionId);
    assert.equal(lockId, makeTpvSessionLockId(sessionId));
    assert.equal(lockId.length, 36);
    assert.match(lockId, /^TPVS[a-f0-9]{32}$/);

    const collection = OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO;
    assert.doesNotThrow(() => assertInsertAllowed(collection, {
        _id: lockId,
        controlType: CONTROL_TYPE.TPV_SESSION_LOCK,
        dedupeKey: "TPV_SESSION:" + lockId.slice(4),
        traceId: "test",
        status: "ACTIVE",
        version: 0,
        expiresAt: new Date(),
        payload: { sessionId, sourceType: "TPV", siteId: TPV_RUNTIME_POLICY.SITE_ID },
    }));
    assert.doesNotThrow(() => assertBulkPatchAllowed(collection, [
        { fieldPath: "status", action: "SET_FIELD", value: "RELEASED" },
        { fieldPath: "expiresAt", action: "SET_FIELD", value: new Date() },
        { fieldPath: "payload", action: "SET_FIELD", value: { sessionId, sourceType: "TPV", siteId: TPV_RUNTIME_POLICY.SITE_ID } },
        { fieldPath: "version", action: "INCREMENT_FIELD", value: 1 },
    ], {
        controlType: { $eq: CONTROL_TYPE.TPV_SESSION_LOCK },
        version: { $eq: 0 },
        status: { $eq: "ACTIVE" },
    }));
    assert.throws(() => assertUpdateAllowed(collection, {
        _id: lockId,
        controlType: CONTROL_TYPE.TPV_SESSION_LOCK,
        status: "RELEASED",
    }), /DATA_ACCESS_ERROR/);
    assert.throws(() => assertRemoveAllowed(collection, lockId, CONTROL_TYPE.TPV_SESSION_LOCK), { code: "CMS_DELETE_PROHIBITED" });
});

test("MovimientosCaja transaction IDs are unique across logical TPV event collections", () => {
    const key = "arqueo-reintento-0001";
    const cashCountId = makeTpvTransactionId(TPV_COLLECTIONS.MOVIMIENTOS_CAJA, key);
    const ticketId = makeTpvTransactionId(TPV_COLLECTIONS.TICKET_Z, key);
    const auditId = makeTpvTransactionId(TPV_COLLECTIONS.AUDITORIA, key);

    assert.match(cashCountId, /^TPV_[a-f0-9]{64}$/);
    assert.match(makeTpvId("SALE", key), /^TPV-SALE-/);
    assert.notEqual(cashCountId, ticketId);
    assert.notEqual(cashCountId, auditId);
    assert.notEqual(ticketId, auditId);
    assert.equal(cashCountId, makeTpvTransactionId(TPV_COLLECTIONS.MOVIMIENTOS_CAJA, key));
});

test("operational idempotency never derives identifiers from environment labels", async () => {
    const repository = await readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8");
    const utilities = await readFile(new URL("../tpv/tpvUtils.js", import.meta.url), "utf8");
    assert.match(repository, /_isTpvLedgerItem/);
    assert.doesNotMatch(utilities, /makeLegacyTpvTransactionId|TPVSANDBOX/);
});

test("TPV runtime uses a neutral contract and client idempotency keys are bounded", () => {
    assert.equal(TPV_RUNTIME_POLICY.SOURCE_TYPE, "TPV");
    assert.equal(SDK_CONFIG.CURRENCY_CODE, "EUR");
    assert.equal(SDK_CONFIG.TZ, "Europe/Madrid");
    assert.match(TPV_RUNTIME_POLICY.SITE_ID, /^[0-9a-f-]{36}$/i);
    assert.equal(TPV_RUNTIME_POLICY.LEDGER_VERSION, "TPV_LEDGER_V3");
    assert.equal(TPV_RUNTIME_POLICY.SCHEMA_VERSION, 3);
    assert.equal(TPV_RUNTIME_POLICY.ALLOW_REAL_PAYMENTS, undefined);
    assert.equal(TPV_RUNTIME_POLICY.ALLOW_NATIVE_WRITES, undefined);
    assert.equal(TPV_RUNTIME_POLICY.CAPABILITIES, undefined);
    assert.equal(normalizeClientIdempotencyKey("client-key-tpv-0001"), "client-key-tpv-0001");
    assert.throws(() => normalizeClientIdempotencyKey("short"), /TPV_IDEMPOTENCY_KEY_INVALID/);
    assert.equal(normalizeIdempotencyKey("client-key-tpv-0001:PAYMENT:001"), "client-key-tpv-0001:PAYMENT:001");
    assert.equal(normalizePaymentMethod("bizum"), "BIZUM");
    assert.equal(toMinorUnits(12.34), 1234);
    assert.equal(toMinorUnits("12,34"), 1234);
    assert.equal(toMinorUnits("1.234,56"), 123456);
    assert.equal(toMinorUnits("1,234.56"), 123456);
    assert.equal(toMinorUnits(" 12,5 € "), 1250);
    assert.equal(fromMinorUnits(1234), 12.34);
    assert.throws(() => toMinorUnits(12.345), /TPV_INVALID_PRECISION/);
    assert.throws(() => toMinorUnits(Number.MAX_VALUE), /TPV_MINOR_UNITS_OUT_OF_RANGE/);
    assert.throws(() => toMinorUnits("90071992547410.00"), /TPV_MINOR_UNITS_OUT_OF_RANGE/);
    assert.throws(() => toMinorUnits("1.234"), /TPV_INVALID_FORMAT/);
    assert.throws(() => toMinorUnits("12,345"), /TPV_INVALID_FORMAT/);
    assert.throws(() => toMinorUnits("0x10"), /TPV_INVALID_FORMAT/);
    assert.throws(() => toMinorUnits("1e2"), /TPV_INVALID_FORMAT/);
    const payload = makeTpvPayload({ concept: "Servicio [SINTÉTICO]" });
    assert.equal(payload.sourceType, "TPV");
    assert.equal(payload.siteId, TPV_RUNTIME_POLICY.SITE_ID);
    assert.equal(payload.ledgerVersion, "TPV_LEDGER_V3");
    assert.equal(payload.schemaVersion, 3);
    assert.equal(payload.isSynthetic, undefined);
    assert.equal(payload.realPayment, undefined);
    assert.equal(payload.processingMode, undefined);
    assert.equal(payload.reconciliationStatus, undefined);
    assert.equal(payload.allowNativePayments, undefined);
    assert.equal(payload.allowNativeRefunds, undefined);

    const neutralPayload = makeTpvPayload({ isSynthetic: true, realPayment: false, processingMode: "SIMULATION" });
    assert.equal(neutralPayload.isSynthetic, undefined);
    assert.equal(neutralPayload.realPayment, undefined);
    assert.equal(neutralPayload.processingMode, undefined);
    for (const field of ["sourceType", "ledgerVersion", "schemaVersion", "recordSource"]) {
        assert.throws(() => makeTpvPayload({ [field]: "client-value" }), /TPV_BACKEND_METADATA_FORBIDDEN/);
    }
    assert.throws(() => makeTpvPayload(null), /TPV_INVALID_PAYLOAD/);
    assert.throws(() => makeTpvPayload([]), /TPV_INVALID_PAYLOAD/);
});


// registrarVenta idempotency and Catalog V3 product-not-found behavior are covered by
// tpv.web-modules.contract.test.mjs. Draft Orders are intentionally not used: the
// active writer creates a native POS Order and explicitly excludes Draft Orders.
test("every TPV WebMethod uses USER MEMBER transport and connected staff authorization", async () => {
    const files = [
        "tpvAuditoria.web.js", "tpvCaja.web.js", "tpvCatalogo.web.js",
        "tpvCierres.web.js", "tpvExport.web.js", "tpvMovimientos.web.js",
        "tpvRefunds.web.js", "tpvUtils.web.js", "tpvAdminMigrations.web.js",
        "tpvVentas.web.js",
    ];
    for (const fileName of files) {
        const source = await readFile(new URL("../tpv/" + fileName, import.meta.url), "utf8");
        const declarations = Array.from(source.matchAll(/^export const (\w+) = webMethod\(/gm), (match) => match[1]);
        assert.ok(declarations.length > 0, fileName + " must expose WebMethods");
        for (const methodName of declarations) {
            const block = getWebMethodSource(source, methodName);
            assert.match(block, /webMethod\(\s*Permissions\.Anyone/, methodName + " must admit USER/MEMBER at transport");
            assert.doesNotMatch(block, /Permissions\.(?:SiteMember|Admin)/, methodName + " must not block USER at transport");
            if (fileName === "tpvVentas.web.js" && methodName === "registrarVenta") {
                const core = source.slice(source.indexOf("async function registrarVentaCore"));
                assert.match(core, /const staffAccess = await requireTpvStaffCollaboratorAccess\(traceId\)/, methodName + " core must capture the authorized staff context");
                assert.match(core, /operatorResourceId = staffAccess\?\.operatorResourceId/, methodName + " core must preserve the collaborator resource attribution");
                assert.match(core, /operatorId:\s*operator(?:\?\.|\.)operatorId/, methodName + " core must preserve the operator ID field");
                assert.doesNotMatch(core, /getTpvIdentityContext\(/, methodName + " core must not resolve identity a second time");
            } else if (fileName === "tpvVentas.web.js" && methodName === "registrarCobroVentaPendiente") {
                assert.match(block, /await requireTpvStaffCollaboratorAccess\(traceId\)/, methodName + " must authenticate the interactive staff path");
                assert.match(block, /staffAccess\.identityType/);
                assert.match(block, /staffAccess\.subjectId/);
            } else if ((fileName === "tpvVentas.web.js" && ["validarVentaBorrador", "cancelarVentaPendienteTPV", "obtenerEstadoVentaTPV"].includes(methodName)) ||
                (fileName === "tpvCierres.web.js" && methodName === "obtenerResumenCaja")) {
                assert.match(block, /const staffAccess = await requireTpvStaffCollaboratorAccess\(traceId\)/, methodName + " must reuse the authenticated staff context");
                assert.match(block, /staffAccess\.identityType/, methodName + " must use the authenticated identity type");
                assert.match(block, /staffAccess\.subjectId/, methodName + " must use the authenticated subject ID");
            } else {
                assert.match(block, /requireTpvStaffCollaboratorAccess|requireTpvMarianManager|resolveTpvContext/, methodName + " must require connected staff or manager authorization");
                if (fileName === "tpvCatalogo.web.js") {
                    assert.match(block, /staffAccess\.identityType/, methodName + " must reuse the authenticated staff identity");
                    assert.match(block, /staffAccess\.subjectId/, methodName + " must reuse the authenticated subject ID");
                } else {
                    assert.match(block, /getTpvIdentityContext|getTpvOperatorContext|resolveTpvContext/, methodName + " must resolve identity before domain access");
                }
            }
        }
    }
});


test("every exported TPV WebMethod has an explicit domain and identity-authentication policy classification", async () => {
    const policies = {
        "tpvCaja.web.js": {
            guarded: ["obtenerEstadoCaja", "abrirSesionCaja", "reconciliarCajaLegacy"],
        },
        "tpvMovimientos.web.js": {
            guarded: ["registrarMovimientoCaja", "obtenerMovimientosCaja"],
        },
        "tpvVentas.web.js": {
            guarded: ["registrarVenta", "registrarCobroVentaPendiente", "cancelarVentaPendienteTPV", "validarVentaBorrador", "obtenerEstadoVentaTPV"],
        },
        "tpvCierres.web.js": {
            guarded: ["obtenerResumenCaja", "generarTicketX", "generarCierreZ"],
        },
        "tpvUtils.web.js": {
            guarded: ["obtenerConfiguracionTPV"],
        },
        "tpvRefunds.web.js": {
            guarded: ["obtenerOpcionesDevolucionTPV", "calcularDevolucionTPV", "solicitarDevolucionTPV"],
        },
        "tpvAdminMigrations.web.js": {
            guarded: ["migrateSyntheticLegacyCajaActualAdmin", "registerQaSyntheticCompensationDispositionAdmin"],
        },
        "tpvExport.web.js": {
            guarded: ["exportarMovimientosCaja", "exportarAuditoriaTPV"],
            adminPortalOnly: ["exportarCierresZCsv", "getMonthlyZClosuresCsv"],
        },
        "tpvAuditoria.web.js": {
            guarded: ["obtenerAuditoriaTPV"],
        },
        "tpvCatalogo.web.js": {
            readOnly: [
                "buscarClientesTPV",
                "obtenerServicios",
                "obtenerProductos",
                "obtenerVariantesProducto",
            ],
        },
    };
    const writeOperations = /(?:insertItem|updateItem|saveItem|removeItem|bulkPatchItems|bulkRemoveItems|insertTpvEvent|appendTpvAudit|registerManualTransaction|\.insert\(|\.update\(|\.remove\(|\.bulkPatch\()/;

    for (const [fileName, policy] of Object.entries(policies)) {
        const source = await readFile(new URL("../tpv/" + fileName, import.meta.url), "utf8");
        const expected = [
            ...(policy.guarded || []),
            ...(policy.readOnly || []),
            ...(policy.informational || []),
            ...(policy.managerOnly || []),
            ...(policy.adminPortalOnly || []),
            ...Object.keys(policy.disabled || {}),
        ].sort();
        const exported = Array.from(source.matchAll(/^export const (\w+) = webMethod\(/gm), (match) => match[1]).sort();
        assert.deepEqual(exported, expected, fileName + " must classify every exported WebMethod exactly once");

        for (const methodName of policy.guarded || []) {
            const block = getWebMethodSource(source, methodName);
            const usesStaffAccess = (fileName === "tpvVentas.web.js" &&
                ["registrarVenta", "registrarCobroVentaPendiente", "cancelarVentaPendienteTPV", "validarVentaBorrador", "obtenerEstadoVentaTPV"].includes(methodName)) ||
                (fileName === "tpvCierres.web.js" && methodName === "obtenerResumenCaja");
            const attribution = usesStaffAccess
                ? block.indexOf(methodName === "registrarCobroVentaPendiente"
                    ? "await requireTpvStaffCollaboratorAccess(traceId)"
                    : "const staffAccess = await requireTpvStaffCollaboratorAccess(traceId)")
                : block.search(/await getTpvIdentityContext\(|await getTpvOperatorContext\(|await resolveTpvContext\(/);
            assert.notEqual(attribution, -1, methodName + " must authenticate identity before writes");
            if (usesStaffAccess) {
                assert.match(block, /staffAccess\.identityType/);
                assert.match(block, /staffAccess\.subjectId/);
            }
            assert.match(block, /requireTpvStaffCollaboratorAccess\(traceId\)|requireTpvMarianManager\(traceId\)|resolveTpvContext\(traceId\)/, methodName + " must enforce staff or manager authorization");
            const firstWrite = block.search(writeOperations);
            assert.ok(firstWrite < 0 || attribution < firstWrite, methodName + " must resolve attribution before writes");
        }

        for (const methodName of policy.managerOnly || []) {
            const block = getWebMethodSource(source, methodName);
            const managerGuard = block.indexOf("await requireTpvMarianManager(traceId)");
            assert.notEqual(managerGuard, -1, methodName + " must enforce manager authorization");
            assert.equal(managerGuard, block.indexOf("await "), methodName + " must authorize before any awaited read or mutation");
            assert.doesNotMatch(block, /await requireTpvStaffCollaboratorAccess\(traceId\)/, methodName + " manager guard already enforces connected staff access; avoid duplicate lookup");
            assert.match(block, /await getTpvIdentityContext\(traceId\)/, methodName + " must resolve operator attribution after authorization");
            const firstWrite = block.search(writeOperations);
            assert.ok(firstWrite < 0 || managerGuard < firstWrite, methodName + " must authorize before writes");
        }

        for (const methodName of policy.adminPortalOnly || []) {
            const block = getWebMethodSource(source, methodName);
            const guard = block.indexOf("await requireAdminPortalAccess(traceId)");
            assert.notEqual(guard, -1, methodName + " must enforce the same admin portal identity as its page");
            assert.equal(guard, block.indexOf("await "), methodName + " must authorize before any awaited read");
            assert.match(block, /await getTpvIdentityContext\\(traceId\\)/, methodName + " must resolve operator attribution after authorization");
        }

        for (const methodName of policy.informational || []) {
            const block = getWebMethodSource(source, methodName);
            assert.match(block, /webMethod\(\s*Permissions\.Anyone/);
            assert.match(block, /requireTpvStaffCollaboratorAccess|resolveTpvContext/);
            assert.match(block, /getTpvIdentityContext|resolveTpvContext/);
        }

        for (const methodName of policy.readOnly || []) {
            const block = getWebMethodSource(source, methodName);
            if (fileName === "tpvCatalogo.web.js") {
                assert.match(block, /staffAccess\.identityType/, methodName + " must reuse the authenticated identity before reading");
                assert.match(block, /staffAccess\.subjectId/, methodName + " must reuse the authenticated subject ID before reading");
            } else {
                assert.match(block, /getTpvIdentityContext|getTpvOperatorContext|resolveTpvContext/, methodName + " must resolve attribution before reading");
            }
            assert.doesNotMatch(block, writeOperations, methodName + " is classified read-only and must not write");
        }

        for (const [methodName, errorCode] of Object.entries(policy.disabled || {})) {
            const block = getWebMethodSource(source, methodName);
            assert.ok(block.includes('disabledResult("' + errorCode + '")'), methodName + " must remain fail-closed");
            assert.doesNotMatch(block, writeOperations, methodName + " must not reach a writer");
        }
    }
});

function getWebMethodSource(source, methodName) {
    const declaration = "export const " + methodName + " = webMethod(";
    const start = source.indexOf(declaration);
    assert.notEqual(start, -1, "Missing WebMethod " + methodName);
    const boundary = start + declaration.length;
    const candidates = [
        source.indexOf("\nexport const ", boundary),
        source.indexOf("\nasync function ", boundary),
        source.indexOf("\nfunction ", boundary),
    ].filter((index) => index >= 0);
    const wrapper = source.slice(start, candidates.length ? Math.min(...candidates) : source.length);
    if (methodName === "registrarVenta") {
        const coreStart = source.indexOf("export async function registrarVentaCore(");
        const coreEnd = source.indexOf("\nexport const registrarVenta =", coreStart);
        assert.notEqual(coreStart, -1, "registrarVentaCore must exist");
        assert.ok(coreEnd > coreStart, "registrarVentaCore must close before its WebMethod wrapper");
        return source.slice(coreStart, coreEnd) + "\n" + wrapper;
    }
    if (methodName === "registrarCobroVentaPendiente") {
        const coreStart = source.indexOf("async function registrarCobroVentaPendienteCore(");
        const coreEnd = source.length;
        assert.notEqual(coreStart, -1, "registrarCobroVentaPendienteCore must exist");
        assert.ok(coreEnd > coreStart, "pending-payment core must remain present after removal of the unused recovery entry point");
        return wrapper + "\n" + source.slice(coreStart, coreEnd);
    }
    return wrapper;
}


test("TPV bootstrap no longer depends on the deleted identity collection", async () => {
    const repository = await readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8");
    const caja = await readFile(new URL("../tpv/tpvCaja.web.js", import.meta.url), "utf8");
    assert.doesNotMatch(repository, /seedTpvIdentities|listTpvIdentities|TPV_IDENTITIES_NOT_PRESEEDED/);
    assert.doesNotMatch(caja, /seedTpvIdentities|identitiesCreated|identitiesTotal/);
    const initializeStart = repository.indexOf("export async function initializeTpvCaja(");
    const getCajaStart = repository.indexOf("async function _getCajaActual", initializeStart);
    assert.notEqual(initializeStart, -1);
    assert.notEqual(getCajaStart, -1);
    const initializeBlock = repository.slice(initializeStart, getCajaStart);
    assert.match(initializeBlock, /_id: SINGLETONS\.CAJA_ACTUAL_ITEM_ID/);
    assert.match(initializeBlock, /singletonKey: SINGLETONS\.CAJA_PRINCIPAL/);
    assert.match(initializeBlock, /await insertItem\(BUSINESS_COLLECTIONS\.CAJA_ACTUAL, bootstrap\)/);
    assert.match(initializeBlock, /const saved = await _getCajaActual\(\)/);
    assert.match(initializeBlock, /assertTpvCajaIntegrity\(saved, \{ allowBootstrap: true \}\)/);
    assert.doesNotMatch(initializeBlock, /saveItem\(|authorizeCreate/);

    const insertStart = repository.indexOf("export async function insertTpvEvent(");
    const insertEnd = repository.indexOf("export async function queryTpvRecords", insertStart);
    assert.notEqual(insertStart, -1);
    assert.notEqual(insertEnd, -1);
    const insertBlock = repository.slice(insertStart, insertEnd);
    assert.match(insertBlock, /const caja = await _getCajaActual\(\);\s*assertTpvCajaIntegrity\(caja\);/);
    assert.ok(insertBlock.indexOf("assertTpvCajaIntegrity(caja)") < insertBlock.indexOf("await insertItem("));
});


test("TPV locks preserve CajaActual integrity; only session opening can supersede the known legacy projection", async () => {
    const repository = await readFile(new URL("../tpv/tpvRepository.js", import.meta.url), "utf8");
    const lockStart = repository.indexOf("async function withTpvScopedLock(");
    const lockEnd = repository.indexOf("\nexport async function withTpvSaleLock", lockStart);
    const sessionLockStart = repository.indexOf("export async function withTpvSessionLock(");
    const sessionLockEnd = repository.indexOf("\nconst VOLATILE_FIELDS", sessionLockStart);
    const guardStart = repository.indexOf("function _assertTpvCajaLockable(");
    const guardEnd = repository.indexOf("\nfunction _isLegacyUnverifiedProjection", guardStart);
    assert.notEqual(lockStart, -1);
    assert.notEqual(lockEnd, -1);
    assert.notEqual(sessionLockStart, -1);
    assert.notEqual(sessionLockEnd, -1);
    assert.notEqual(guardStart, -1);
    assert.notEqual(guardEnd, -1);


    const lock = repository.slice(lockStart, lockEnd);
    const preflight = lock.indexOf("_assertTpvCajaLockable(caja, allowLegacyProjection)");
    const firstControlAccess = Math.min(
        ...["getItem(", "insertItem(", "bulkPatchItems("].map((token) => {
            const index = lock.indexOf(token);
            return index < 0 ? Number.POSITIVE_INFINITY : index;
        })
    );
    assert.notEqual(preflight, -1);
    assert.ok(preflight < firstControlAccess, "CajaActual must be validated before ControlOperativo lock access");
    assert.match(lock, /allowLegacyProjection = false/);

    const sessionLock = repository.slice(sessionLockStart, sessionLockEnd);
    assert.match(sessionLock, /allowLegacyProjection = false/);
    assert.match(sessionLock, /allowLegacyProjection,/);

    const guard = repository.slice(guardStart, guardEnd);
    assert.match(guard, /if \(allowLegacyProjection && _isLegacyUnverifiedProjection\(caja\)\) return true/);
    assert.match(guard, /assertTpvCajaIntegrity\(caja, \{ allowBootstrap: true \}\)/);
    const legacyStart = repository.indexOf("function _isLegacyUnverifiedProjection(");
    const legacyEnd = repository.indexOf("function _sessionFromCaja", legacyStart);
    const legacyProjection = repository.slice(legacyStart, legacyEnd);
    assert.ok(legacyStart >= 0 && legacyEnd > legacyStart);
    assert.doesNotMatch(legacyProjection, /SIMULATED_SUCCESS|SYNTHETIC|SANDBOX|QA/);
    assert.ok(legacyProjection.includes('cashRegisterStatus === "ABIERTA"'));
    assert.ok(legacyProjection.includes('snapshotSource === "MOVIMIENTOS_CAJA_RECONCILIADOS"'));
    assert.ok(legacyProjection.includes('String(caja?.traceId || "") === "0"'));
    assert.ok(legacyProjection.includes('!String(state?.sessionId || "").trim()'));
});
