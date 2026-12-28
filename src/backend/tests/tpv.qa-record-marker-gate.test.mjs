import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveQaRecordMarker, withPruebaPrefix, isQaMarker } from "../qaRecordMarker.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const saleSource = read("src/backend/tpv/tpvVentas.web.js");
const closeSource = read("src/backend/tpv/tpvCierres.web.js");
const repositorySource = read("src/backend/tpv/tpvRepository.js");
const widgetSource = read("#htmlTPV.txt");

const options = {
    idempotencyKey: "f1-t2-qa-marker-test",
    sessionId: "2026-12-22",
    occurredAt: "2026-12-22T10:00:00.000Z",
};

test("F1-T2 automatic marker disabled leaves TPV sale concept and Z close unmarked", () => {
    const marker = resolveQaRecordMarker(undefined, { ...options, enabled: false });
    assert.equal(marker, null);
    assert.equal(withPruebaPrefix("Servicio", marker, "VENTA TPV"), "Servicio");
    assert.equal(withPruebaPrefix("Cierre Z", marker, "CIERRE Z"), "Cierre Z");
    assert.match(saleSource, /resolveQaRecordMarker\(input\?\.recordMarker,\s*\{[\s\S]*?enabled:\s*deps\.qaRecordMarkersEnabled\s*\?\?\s*QA_RECORD_MARKERS_ENABLED/);
    assert.match(saleSource, /concepto:\s*withPruebaPrefix\(line\.concepto,\s*recordMarker,/);
    assert.match(closeSource, /resolveQaRecordMarker\(input\?\.recordMarker,\s*\{[\s\S]*?enabled:\s*deps\.qaRecordMarkersEnabled\s*\?\?\s*QA_RECORD_MARKERS_ENABLED/);
    assert.match(closeSource, /recordMarker,\s*onPersisted:/);
});

test("F1-T2 enabled automatic synthesis creates a valid PRUEBA marker", () => {
    const marker = resolveQaRecordMarker(undefined, { ...options, enabled: true });
    assert.equal(isQaMarker(marker), true);
    assert.match(marker, /^PRUEBA-/);
    assert.equal(withPruebaPrefix("Servicio", marker), marker + " Servicio");
});

test("F1-T2 explicit PRUEBA marker is preserved while automatic synthesis is disabled", () => {
    const explicit = "PRUEBA-20261222-ABC1234";
    const marker = resolveQaRecordMarker(explicit, { ...options, enabled: false });
    assert.equal(marker, explicit);
    assert.equal(withPruebaPrefix("Servicio", marker), explicit + " Servicio");
    assert.throws(
        () => resolveQaRecordMarker("QA-20261222-ABC1234", { ...options, enabled: false }),
        /QA_RECORD_MARKER_INVALID/,
    );
    assert.throws(
        () => resolveQaRecordMarker("not-a-qa-marker", { ...options, enabled: false }),
        /QA_RECORD_MARKER_INVALID/,
    );
});

test("F1-T2 QA marker generation remains explicitly opt-in", () => {
    const config = read("src/backend/internalConfig.js");
    assert.match(config, /export const QA_RECORD_MARKERS_ENABLED = false;/);
});
test("F1-T2 physical ledger and TPV audit markers are opt-in, not automatic production labels", () => {
    assert.match(repositorySource, /resolveQaRecordMarker\([\s\S]*?enabled:\s*QA_RECORD_MARKERS_ENABLED/);
    assert.match(repositorySource, /if \(recordMarker\) record\.recordMarker = recordMarker;\s*else delete record\.recordMarker;/);
    assert.match(repositorySource, /const markedPayload = recordMarker \? \{ \.\.\.payload, recordMarker \} : \{ \.\.\.payload \};/);
    assert.doesNotMatch(repositorySource, /markerCandidate\s*\|\|\s*createQaRecordMarker/);
    assert.doesNotMatch(repositorySource, /ensureQaRecordMarker\(/);
});
test("F1-T2 manual TPV widget carries one explicit audit marker through operational write forms", () => {
    assert.match(widgetSource, /id="recordMarker"/);
    assert.match(widgetSource, /maxlength="23"/);
    assert.match(widgetSource, /placeholder="PRUEBA-AAAAMMDD-XXXXXXX"/);
    assert.ok(widgetSource.includes("/^PRUEBA-\\d{8}-[A-Z0-9]{7}$/"));
    assert.match(widgetSource, /function currentRecordMarker\(\)/);
    assert.match(widgetSource, /recordMarker: currentRecordMarker\(\)/);
    assert.ok(widgetSource.includes("reason: annotateReason(openingConcept, 200)"));
    assert.ok(widgetSource.includes("function annotateReason(reason, maxLength = 500)"));
    assert.ok(widgetSource.includes("reason: annotateReason(reason, 500)"));
    assert.ok(widgetSource.includes("reason: annotateReason(reason, 200)"));
    assert.match(widgetSource, /recordMarker: currentRecordMarker\(\)/);
});
