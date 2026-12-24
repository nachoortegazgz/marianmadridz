import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const repositoryUrl = new URL("../tpv/tpvRepository.js", import.meta.url);
const pageUrl = new URL("../tpv/tpvCaja.web.js", import.meta.url);

test("TPV bootstrap creates the canonical singleton through the backend DAL", async () => {
    const [source, core] = await Promise.all([
        readFile(repositoryUrl, "utf8"),
        readFile(new URL("../tpv/tpvCajaReconciliationCore.js", import.meta.url), "utf8"),
    ]);
    const start = source.indexOf("export async function initializeTpvCaja(");
    const end = source.indexOf("\nexport async function readTpvCajaSnapshot", start);
    assert.ok(start >= 0 && end > start, "bootstrap implementation exists");
    const block = source.slice(start, end);

    assert.match(block, /withCajaActualProjectionLock\(/);
    assert.match(block, /_id:\s*SINGLETONS\.CAJA_ACTUAL_ITEM_ID/);
    assert.match(block, /singletonKey:\s*SINGLETONS\.CAJA_PRINCIPAL/);
    assert.match(block, /buildCanonicalTpvCajaBootstrap\(/);
    assert.match(source, /import \{[^}]*buildCanonicalTpvCajaBootstrap[^}]*\} from "backend\/tpv\/tpvCajaReconciliationCore"/);
    const builderStart = core.indexOf("export function buildCanonicalTpvCajaBootstrap(");
    const builderEnd = core.indexOf("\nexport function buildCanonicalUnverifiedCajaProjection", builderStart);
    assert.ok(builderStart >= 0 && builderEnd > builderStart, "shared canonical bootstrap builder exists");
    const builder = core.slice(builderStart, builderEnd);
    assert.match(builder, /cashRegisterStatus:\s*"CERRADA"/);
    assert.match(builder, /snapshotSource:\s*TPV_RUNTIME_POLICY\.CASH_REGISTER_SOURCE/);
    assert.match(builder, /sequenceCounters:\s*\{ \.\.\.sequenceCounters \}/);
    assert.match(block, /await insertItem\(BUSINESS_COLLECTIONS\.CAJA_ACTUAL, bootstrap\)/);
    assert.match(block, /const saved = await _getCajaActual\(\)/);
    assert.match(block, /assertTpvCajaIntegrity\(saved, \{ allowBootstrap: true \}\)/);
    assert.doesNotMatch(block, /saveItem\(/);
});

test("TPV bootstrap receives the trace identifier from its authorized WebMethod", async () => {
    const source = await readFile(pageUrl, "utf8");
    assert.match(source, /await resolveTpvContext\(traceId\)[\s\S]*?initializeTpvCaja\(traceId\)/);
});

test("CASHIER_STATE is read-only and never bootstraps CajaActual", async () => {
    const source = await readFile(pageUrl, "utf8");
    const start = source.indexOf("export const obtenerEstadoCaja = webMethod(");
    const end = source.indexOf("\nexport const abrirSesionCaja = webMethod(", start);
    assert.ok(start >= 0 && end > start);
    const reader = source.slice(start, end);
    assert.ok(reader.includes("await readTpvCajaSnapshot()"));
    assert.match(reader, /projectionStatus: "NOT_INITIALIZED"/);
    assert.ok(!reader.includes("initializeTpvCaja("));
});

test("SESSION_OPEN bootstraps an absent CajaActual before audited reconciliation, without changing legacy-first ordering", async () => {
    const source = await readFile(pageUrl, "utf8");
    const start = source.indexOf("export const abrirSesionCaja = webMethod(");
    const end = source.length;
    assert.ok(start >= 0 && end > start);
    const writer = source.slice(start, end);
    const reconcile = writer.indexOf("await reconcileUnverifiedCajaActual(traceId");
    const bootstrap = writer.indexOf("await initializeTpvCaja(traceId);");
    assert.ok(reconcile >= 0);
    assert.ok(bootstrap > reconcile);
    assert.match(writer, /catch \(error\)[\s\S]*?TPV_CASH_REGISTER_NOT_PRESEEDED[\s\S]*?await initializeTpvCaja\(traceId\)/);
    assert.equal((writer.match(/await initializeTpvCaja\(traceId\)/g) || []).length, 1);
    assert.doesNotMatch(writer, /cajaBootstrapped/);
    assert.ok(writer.indexOf("withTpvSessionLock(") > bootstrap);
});

test("TPV physical projection preserves fiscal sequence counters and fiscal readers exclude TPV rows", async () => {
    const [repository, fiscalAggregator, cajas, eventLog] = await Promise.all([
        readFile(repositoryUrl, "utf8"),
        readFile(new URL("../fiscalAggregator.web.js", import.meta.url), "utf8"),
        readFile(new URL("../cajas.web.js", import.meta.url), "utf8"),
        readFile(new URL("../eventLog.js", import.meta.url), "utf8"),
    ]);
    assert.match(repository, /sequenceCounters: \{ \.\.\.existingSequenceCounters \}/);
    assert.match(fiscalAggregator, /\.ne\("recordSource", TPV_LEDGER_SOURCE\)/);
    assert.match(cajas, /\.ne\("recordSource", TPV_LEDGER_SOURCE\)/);
    assert.match(eventLog, /\.ne\("recordSource", TPV_LEDGER_SOURCE\)/);
});
