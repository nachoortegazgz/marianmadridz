import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { resolveQaRecordMarker, withPruebaPrefix } from "../qaRecordMarker.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const read = (path) => readFileSync(join(root, path), "utf8");
const saleSource = read("src/backend/tpv/tpvVentas.web.js");
const closeSource = read("src/backend/tpv/tpvCierres.web.js");
const repositorySource = read("src/backend/tpv/tpvRepository.js");
const configSource = read("src/backend/internalConfig.js");
const widgetSource = read("#htmlTPV.txt");

test("production TPV runtime never generates QA markers automatically", () => {
    assert.equal(resolveQaRecordMarker(undefined), null);
    assert.equal(resolveQaRecordMarker(null), null);
    assert.equal(resolveQaRecordMarker(""), null);
    assert.equal(withPruebaPrefix("Servicio", null, "VENTA TPV"), "Servicio");
    assert.equal(withPruebaPrefix("Cierre Z", null, "CIERRE Z"), "Cierre Z");
    for (const source of [saleSource, closeSource, repositorySource, configSource]) {
        assert.doesNotMatch(source, /QA_RECORD_MARKERS_ENABLED|qaRecordMarkersEnabled/);
    }
    assert.match(saleSource, /resolveQaRecordMarker\(input\?\.recordMarker\)/);
    assert.match(saleSource, /concepto:\s*withPruebaPrefix\(line\.concepto,\s*recordMarker,/);
    assert.match(closeSource, /resolveQaRecordMarker\(input\?\.recordMarker\)/);
    assert.match(closeSource, /recordMarker,\s*onPersisted:/);
    assert.match(repositorySource, /resolveQaRecordMarker\(/);
    assert.match(repositorySource, /if \(recordMarker\) record\.recordMarker = recordMarker;\s*else delete record\.recordMarker;/);
});

test("production runtime accepts only an explicit canonical PRUEBA marker", () => {
    const explicit = "PRUEBA-20261222-ABC1234";
    assert.equal(resolveQaRecordMarker(explicit), explicit);
    assert.equal(withPruebaPrefix("Servicio", explicit), explicit + " Servicio");
    assert.throws(() => resolveQaRecordMarker("QA-20261222-ABC1234"), /QA_RECORD_MARKER_INVALID/);
    assert.throws(() => resolveQaRecordMarker("not-a-qa-marker"), /QA_RECORD_MARKER_INVALID/);
});

test("manual TPV annotation remains explicit and cannot activate automatic marker generation", () => {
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
});
