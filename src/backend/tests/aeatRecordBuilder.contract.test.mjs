import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";

import {
    buildAeatAltaRecordXml,
    buildAeatAnulacionRecordXml,
} from "../aeatRecordBuilder.js";

const builderSource = readFileSync(
    new URL("../aeatRecordBuilder.js", import.meta.url),
    "utf8",
);
const goldenXml = readFileSync(
    new URL("../../../services/aeat_validator/tests/fixtures/aeat-reg-factu-prueba.xml", import.meta.url),
    "utf8",
);

test("AEAT runtime rejects LOCAL_FIXTURE and fixtureClass; only TEST_EXTERNAL is supported", () => {
    assert.throws(
        () => buildAeatAltaRecordXml({ environment: "LOCAL_FIXTURE", fixtureClass: "PRUEBA_ONLY" }),
        /AEAT_RECORD_ENVIRONMENT_INVALID|AEAT_ENVIRONMENT_NOT_ENABLED/,
    );
    assert.throws(
        () => buildAeatAnulacionRecordXml({ environment: "LOCAL_FIXTURE", fixtureClass: "PRUEBA_ONLY" }),
        /AEAT_RECORD_ENVIRONMENT_INVALID|AEAT_ENVIRONMENT_NOT_ENABLED/,
    );
    assert.throws(
        () => buildAeatAltaRecordXml({ environment: "TEST_EXTERNAL", fixtureClass: "PRUEBA_ONLY" }),
        /AEAT_RECORD_ENVIRONMENT_INVALID|AEAT_ENVIRONMENT_NOT_ENABLED/,
    );
    assert.doesNotMatch(builderSource, /LOCAL_FIXTURE|buildAeatLocalRemittanceXml|AEAT_REMITTANCE_XML_NAMESPACE/);
    assert.match(builderSource, /input\.fixtureClass !== undefined/);
});

test("static PRUEBA XML remains an offline XSD fixture, not a runtime builder mode", () => {
    assert.match(goldenXml, /<sfLR:RegFactuSistemaFacturacion/);
    assert.match(goldenXml, /<sf:RegistroAlta/);
    assert.match(goldenXml, /PRUEBA/);
});
