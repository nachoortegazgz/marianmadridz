import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const backendRoot = resolve(here, "..");

async function source(path) {
    return readFile(join(backendRoot, path), "utf8");
}

function exportedWebMethods(content) {
    const matches = [...content.matchAll(/export\s+const\s+(\w+)\s*=\s*webMethod\s*\(/g)];
    return matches.map((match, index) => {
        const end = matches[index + 1]?.index ?? content.length;
        return { name: match[1], block: content.slice(match.index, end) };
    });
}

function firstAwaitedCall(block) {
    return block.match(/\bawait\s+([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*\(/)?.[1] || null;
}

async function listJavaScriptFiles(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    const nested = await Promise.all(entries.map(async (entry) => {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) return listJavaScriptFiles(path);
        return entry.isFile() && entry.name.endsWith(".js") ? [path] : [];
    }));
    return nested.flat();
}

test("all TPV and export WebMethods authorize before their first awaited operation", async () => {
    const tpvDirectory = join(backendRoot, "tpv");
    const tpvFiles = (await readdir(tpvDirectory))
        .filter((name) => name.endsWith(".web.js"))
        .map((name) => "tpv/" + name);
    const files = [...tpvFiles, "exports/exportService.web.js"];
    assert.ok(tpvFiles.length > 0);

    for (const path of files) {
        const content = await source(path);
        const methods = exportedWebMethods(content);
        assert.ok(methods.length > 0, path + " must expose at least one WebMethod");
        for (const method of methods) {
            const firstAwait = firstAwaitedCall(method.block);
            if (path === "tpv/tpvVentas.web.js" && method.name === "registrarVenta") {
                assert.match(method.block, /async\s*\(input\s*=\s*\{\}\)\s*=>\s*registrarVentaCore\(input\)/);
                const coreStart = content.indexOf("export async function registrarVentaCore(");
                const coreEnd = content.indexOf("\nexport const registrarVenta = webMethod(", coreStart);
                assert.ok(coreStart >= 0 && coreEnd > coreStart);
                assert.match(content.slice(coreStart, coreEnd), /await\s+requireTpvStaffCollaboratorAccess\(traceId\)/);
                assert.equal(firstAwait, null);
                continue;
            }
            assert.match(
                firstAwait || "",
                /^(?:requireTpv[A-Za-z]*|resolveTpvContext|getTpvIdentityContext)$/,
                path + "::" + method.name + " must authorize before any awaited CMS/SDK operation"
            );
        }
    }

    const eventLog = await source("eventLog.js");
    const eventMethods = exportedWebMethods(eventLog);
    const lookup = eventMethods.find((method) => method.name === "getEventoPorId");
    assert.ok(lookup);
    assert.equal(firstAwaitedCall(lookup.block), "requireTpvMarianManager");
});

test("non-canonical backend modules do not write TPV ledgers directly", async () => {
    const files = await listJavaScriptFiles(backendRoot);
    const canonicalWriters = new Set([
        "cajas.web.js",
        "eventLog.js",
        "tpv/tpvCaja.web.js",
        "tpv/tpvVentas.web.js",
        "tpv/tpvCierres.web.js",
        // These are the shared DAL implementation and lock adapter, not business entrypoints.
        "tpv/tpvRepository.js",
        "fiscalLedgerLock.js",
    ]);
    const violations = [];
    const directWrite = /\b(?:insertItem|updateItem|bulkPatchItems|bulkInsertItems|dalInsert|dalUpdate|dalSave|saveItem|wixData\.(?:insert|update|save))\s*\(\s*(?:BUSINESS_COLLECTIONS|OPERATIONAL_COLLECTIONS)\.(CAJA_ACTUAL|TRANSACCIONES_TPV|MOVIMIENTOS_CAJA)\b/g;
    const aliasDeclaration = /(?:const|let)\s+(\w+)\s*=\s*(?:BUSINESS_COLLECTIONS|OPERATIONAL_COLLECTIONS)\.(CAJA_ACTUAL|TRANSACCIONES_TPV|MOVIMIENTOS_CAJA)\s*;/g;
    for (const file of files) {
        const path = relative(backendRoot, file).replaceAll("\\", "/");
        if (path.startsWith("tests/") || canonicalWriters.has(path)) continue;
        const content = await readFile(file, "utf8");
        if (directWrite.test(content)) violations.push(path);
        directWrite.lastIndex = 0;
        for (const match of content.matchAll(aliasDeclaration)) {
            const aliasWrite = new RegExp(
                "\\b(?:insertItem|updateItem|bulkPatchItems|bulkInsertItems|dalInsert|dalUpdate|dalSave|saveItem)\\s*\\(\\s*" + match[1] + "\\b"
            );
            if (aliasWrite.test(content)) violations.push(path);
        }
    }
    assert.deepEqual([...new Set(violations)], []);
});

test("TPV opening-cash error is simple validation and both sale operations share one line normalizer", async () => {
    const controller = await readFile(join(backendRoot, "..", "public", "tpvPageController.js"), "utf8");
    assert.match(controller, /TPV_INVALID_OPENING_CASH: SIMPLE_VALIDATION_ERROR/);
    const simpleError = controller.match(/const SIMPLE_VALIDATION_ERROR = Object.freeze\(\{[\s\S]*?\}\);/)?.[0] || "";
    assert.match(simpleError, /requiresReconciliation: false/);
    const normalizer = controller.match(/function normalizeSaleLines\(payload\) \{[\s\S]*?\n\}/)?.[0] || "";
    assert.ok(normalizer);
    assert.equal((controller.match(/normalizeSaleLines\(payload\)/g) || []).length, 3);
    assert.equal((controller.match(/const lineas = normalizeSaleLines\(payload\)/g) || []).length, 2);
    assert.match(normalizer, /TPV_LINES_REQUIRED/);
});

test("widget context timeouts remain aligned at 65 seconds", async () => {
    const [bridge, servicePage] = await Promise.all([
        readFile(join(backendRoot, "..", "public", "widgetBridge.js"), "utf8"),
        readFile(join(backendRoot, "..", "pages", "Pagina de servicio 2.xnfr4.js"), "utf8"),
    ]);
    assert.match(bridge, /FRONTEND_API_TIMEOUT_MS: 65000/);
    assert.match(bridge, /CONTEXT_TIMEOUT_MS: 65000/);
    assert.match(servicePage, /contextTimeoutMs: 65000/);
    assert.doesNotMatch(bridge + servicePage, /CONTEXT_TIMEOUT_MS: 120000|contextTimeoutMs: 120000/);
});

test("TPV export reads are strictly scoped to the requested session", async () => {
    const [exporter, repository, service] = await Promise.all([
        source("tpv/tpvExport.web.js"),
        source("tpv/tpvRepository.js"),
        source("exports/exportService.web.js"),
    ]);
    assert.match(exporter, /function sessionIdFromInput\(input\)[\s\S]*?if \(!sessionId \|\| sessionId\.length > 128\)/);
    assert.match(exporter, /getMovementExportPage\(sessionId,[\s\S]*?queryTpvExportRecordsPage\([\s\S]*?sessionId/);
    assert.match(repository, /const sessionFilter = isSaleCollection\s*\? wql\.eq\("sessionId", safeSessionId\)/);
    assert.match(repository, /String\(record\.payloadFiscal\?\.sessionId \|\| record\.sessionId \|\| record\.payload\?\.sessionId \|\| ""\) === safeSessionId/);
    assert.match(exporter, /if \(recordSessionId \? recordSessionId !== sessionId : String\(entityId \|\| ""\) !== sessionId\) return null;/);
    assert.match(exporter, /page\.items\.map\(\(record\) => mapAuditExportRecord\(record, sessionId\)\)\.filter\(Boolean\)/);
    assert.doesNotMatch(service, /options\?\.sessionId|request\?\.sessionId|sessionIdFromInput/);
    const serviceMethods = exportedWebMethods(service);
    assert.equal(serviceMethods.length, 3);
    for (const method of serviceMethods) {
        assert.match(method.block, /webMethod\(\s*Permissions\.Anyone/);
        assert.equal(firstAwaitedCall(method.block), "requireTpvMarianManager");
    }
});

test("EventLog defaults to F2 without recipient NIF through EUR 3,000 and keeps CajaActual projection status separate", async () => {
    const eventLog = await source("eventLog.js");
    assert.match(eventLog, /tipoFactura: _safeTrim\(input\.tipoFactura\) \|\| \(!input\.nifDestinatario && Math\.abs\(fiscalAmounts\.totalAmount\) <= 3000 \? TIPO_FACTURA\.F2 : TIPO_FACTURA\.F1\)/);
    assert.match(eventLog, /if \(!input\.tipoFactura\) \{[\s\S]*?TIPO_FACTURA\.F2[\s\S]*?<= 3000[\s\S]*?TIPO_FACTURA\.F1/);

    const duplicateStart = eventLog.indexOf("if (existing?.items?.length === 1)");
    const duplicateEnd = eventLog.indexOf("if (existing?.items?.length > 1)", duplicateStart);
    const duplicate = eventLog.slice(duplicateStart, duplicateEnd);
    assert.match(duplicate, /_projectMovementAndMarkComplete\(savedMovement/);
    assert.match(duplicate, /projectionStatus = cashProjection \? PROJECTION_STATUS\.OK : PROJECTION_STATUS\.PENDIENTE/);
    assert.match(duplicate, /cashProjectionStatus: cashProjection\?\.status/);

    const insertStart = eventLog.indexOf("const doc = {", eventLog.indexOf("export async function registrarEventoEconomico"));
    const insertEnd = eventLog.indexOf("let cabecera;", insertStart);
    assert.match(eventLog.slice(insertStart, insertEnd), /projectionStatus: PROJECTION_STATUS\.PENDIENTE/);
    assert.match(eventLog, /_projectMovementAndMarkComplete\(cabecera, traceId/);
    assert.match(eventLog, /if \(projection\?\.status !== "SUCCESS"\) throw new Error\("CAJA_PROJECTION_PENDING"\)/);
    assert.match(eventLog, /const patch = deps\.bulkPatchItems \|\| dalBulkPatch/);
    assert.match(eventLog, /const read = deps\.getItem \|\| dalGet/);
    assert.match(eventLog, /await patch\(MOVIMIENTOS_CAJA_COL[\s\S]*?projectionStatus: \{ \$eq: PROJECTION_STATUS\.PENDIENTE \}/);
    assert.match(eventLog, /\.eq\("projectionStatus", PROJECTION_STATUS\.PENDIENTE\)/);
    const reconcileStart = eventLog.indexOf("export async function reconciliarProyecciones");
    const reconcileEnd = eventLog.indexOf("// EXPORTS", reconcileStart);
    const reconcile = eventLog.slice(reconcileStart, reconcileEnd);
    // Native TPV ledger movements remain exclusively owned by tpvRepository.
    assert.match(reconcile, /\.ne\("recordSource", TPV_LEDGER_SOURCE\)/);
});

test("EventLog lookup uses the manager guard before its DAL read", async () => {
    const eventLog = await source("eventLog.js");
    const lookup = exportedWebMethods(eventLog).find((method) => method.name === "getEventoPorId");
    assert.ok(lookup);
    assert.match(lookup.block, /webMethod\(\s*Permissions\.Anyone/);
    assert.match(lookup.block, /await requireTpvMarianManager\(traceId\)/);
    assert.ok(lookup.block.indexOf("requireTpvMarianManager(traceId)") < lookup.block.indexOf("dalGet("));
    assert.match(lookup.block, /cabecera: evento/);
});

test("SESSION_OPEN reconciles once, bootstraps only an absent singleton and reuses logical idempotency keys", async () => {
    const cashier = await source("tpv/tpvCaja.web.js");
    const start = cashier.indexOf("export const abrirSesionCaja = webMethod(");
    const end = cashier.length;
    const block = cashier.slice(start, end);
    assert.ok(start >= 0 && end > start);
    assert.equal((block.match(/await initializeTpvCaja\(traceId\)/g) || []).length, 1);
    assert.match(block, /catch \(error\)[\s\S]*?TPV_CASH_REGISTER_NOT_PRESEEDED[\s\S]*?await initializeTpvCaja\(traceId\)/);
    assert.doesNotMatch(block, /if \(!cajaBootstrapped\) await initializeTpvCaja/);
    assert.match(block, /const idempotencyKey = "SESSION_OPEN:" \+ dayKey/);
    assert.match(block, /insertTpvEvent\([\s\S]*?idempotencyKey[\s\S]*?idempotencyKey \+ ":MOVEMENT"[\s\S]*?idempotencyKey \+ ":AUDIT"/);
    assert.match(block, /logical key spans[\s\S]*?_id is not the key/);
});

test("the legacy presencial hash serializer remains isolated from online EventLog records", async () => {
    const cajas = await source("cajas.web.js");
    const start = cajas.indexOf("const channelType = _safeTrim(mov?.channelType)");
    const end = cajas.indexOf("const computedHash", start);
    const branch = cajas.slice(start, end);
    assert.ok(start >= 0 && end > start);
    assert.match(branch, /const channelType = _safeTrim\(mov\?\.channelType\)\.toUpperCase\(\)/);
    assert.match(branch, /!\[CHANNEL_TYPE\.ONLINE, CHANNEL_TYPE\.PRESENCIAL\]\.includes\(channelType\)/);
    assert.match(branch, /const isOnlineEventLogMovement = channelType === CHANNEL_TYPE\.ONLINE/);
    assert.match(branch, /isOnlineEventLogMovement\s*\?\s*buildEventLogFiscalChainPayload\(normalizedMovement, generatedAt\)/);
    assert.match(branch, /_buildInternalFiscalChainPayload\(normalizedMovement, generatedAt\)/);
    assert.match(cajas, /Legacy presencial movements use this pre-EventLog hash schema/);
});
