import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isValidNifOrEuVat } from "backend/validation";
import { resolveQaRecordMarker, withPruebaPrefix, isQaMarker } from "../qaRecordMarker.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const fixture = JSON.parse(readFileSync(
    join(root, "src/backend/tests/fixtures/verifactu-prueba-config.json"),
    "utf8",
));

test("VERIFACTU-PRUEBA-01 fixture is visibly non-production and cannot be seeded as a real issuer", () => {
    assert.equal(fixture._classification, "PRUEBA_ONLY");
    assert.equal(fixture._doNotSeedCms, true);
    assert.equal(fixture._doNotUseForInvoices, true);
    assert.equal(fixture._doNotTransmitToAeat, true);
    assert.equal(fixture.environment, "TEST_EXTERNAL");
    assert.equal(fixture.mode, "VERIFACTU");
    assert.equal(fixture.fiscalWritersEnabled, false);
    assert.equal(fixture.aeatSubmissionEnabled, false);
    assert.equal(fixture.productionEnabled, false);
    assert.equal(isValidNifOrEuVat(fixture.taxId), false);
});

test("VERIFACTU-PRUEBA-02 software identifier is two alphanumeric characters", () => {
    assert.match(fixture.idSistemaInformatico, /^[A-Z0-9]{2}$/);
});

test("VERIFACTU-PRUEBA-03 placeholder values are explicit and not legal identity assertions", () => {
    for (const field of ["taxId", "legalName", "sistemaInformaticoNombre", "verifactuVersion", "numeroInstalacion", "fechaInicioVerifactu"]) {
        assert.match(String(fixture[field]), /PRUEBA/);
    }
    assert.equal(fixture.productionActivationAt, null);
});


test("TPV Z close leaves concepts unmarked by default and preserves explicit QA markers", () => {
    const markerOptions = {
        idempotencyKey: "f1-t3-z-close-marker-test",
        sessionId: "PRUEBA-F1-T3",
    };
    const closeSource = readFileSync(
        join(root, "src/backend/tpv/tpvCierres.web.js"),
        "utf8",
    );
    const configSource = readFileSync(
        join(root, "src/backend/internalConfig.js"),
        "utf8",
    );

    assert.match(configSource, /export const QA_RECORD_MARKERS_ENABLED = false;/);
    assert.match(closeSource, /resolveQaRecordMarker\(input\?\.recordMarker,\s*\{[\s\S]*?enabled:\s*deps\.qaRecordMarkersEnabled\s*\?\?\s*QA_RECORD_MARKERS_ENABLED/);

    const automaticMarker = resolveQaRecordMarker(undefined, {
        ...markerOptions,
        enabled: false,
    });
    assert.equal(automaticMarker, null);
    assert.equal(withPruebaPrefix("Cierre Z", automaticMarker, "CIERRE Z"), "Cierre Z");
    assert.doesNotMatch(withPruebaPrefix("Cierre Z", automaticMarker, "CIERRE Z"), /QA-|PRUEBA/);

    const explicitMarker = "QA-20261222-ABC1234";
    const preservedMarker = resolveQaRecordMarker(explicitMarker, {
        ...markerOptions,
        enabled: false,
    });
    assert.equal(preservedMarker, explicitMarker);
    assert.equal(isQaMarker(preservedMarker), true);
    assert.equal(withPruebaPrefix("Cierre Z", preservedMarker, "CIERRE Z"), explicitMarker + " Cierre Z");
});
