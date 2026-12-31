import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const read = (path) => readFile(join(root, path), "utf8");

test("operational TPV, Bookings and controller paths do not generate or require QA markers", async () => {
    const [sales, closures, repository, booking, controller, widget] = await Promise.all([
        read("src/backend/tpv/tpvVentas.web.js"),
        read("src/backend/tpv/tpvCierres.web.js"),
        read("src/backend/tpv/tpvRepository.js"),
        read("src/backend/booking/bookingSaga.js"),
        read("src/public/tpvPageController.js"),
        read("#htmlTPV.txt"),
    ]);

    for (const source of [sales, closures, booking, controller, widget]) {
        assert.doesNotMatch(source, /recordMarker|qaRecordMarker|resolveQaRecordMarker|withPruebaPrefix|QA_RECORD_MARKER/);
    }
    assert.doesNotMatch(repository, /resolveQaRecordMarker|withPruebaPrefix|isPruebaRecordMarker/);
    assert.match(repository, /hasPruebaMarker/);
    assert.doesNotMatch(widget, /id="recordMarker"|SIMULACRO PRUEBA|currentRecordMarker/);
    assert.match(widget, /Confirmo que he recibido físicamente el efectivo indicado/);
    assert.match(widget, /el datáfono o Bizum muestra el cobro aprobado y completado/);
});

test("legacy marker recognition is read-only and retained for historical exclusions", async () => {
    const [legacy, repository, exports, facade, aeatSnapshot] = await Promise.all([
        read("src/backend/legacySyntheticClassification.js"),
        read("src/backend/tpv/tpvRepository.js"),
        read("src/backend/exports/exportContract.js"),
        read("src/backend/qaRecordMarker.js"),
        read("src/backend/aeatFiscalSnapshot.js"),
    ]);
    assert.match(legacy, /export function getPruebaMarker/);
    assert.match(legacy, /export function hasPruebaMarker/);
    assert.doesNotMatch(legacy, /createQaRecordMarker|resolveQaRecordMarker|withPruebaPrefix/);
    assert.match(repository, /from "backend\/legacySyntheticClassification"/);
    assert.match(exports, /from "backend\/legacySyntheticClassification"/);
    assert.match(facade, /export \{ getPruebaMarker, hasPruebaMarker \}/);
    assert.doesNotMatch(facade, /createQaRecordMarker|resolveQaRecordMarker|withPruebaPrefix/);
    assert.match(aeatSnapshot, /from "\.\/qaRecordMarker\.js"/);
});
