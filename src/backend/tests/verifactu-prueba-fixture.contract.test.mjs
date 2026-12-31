import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isValidNifOrEuVat } from "backend/validation";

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


