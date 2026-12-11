import test from "node:test";
import assert from "node:assert/strict";

import {
    AEAT_SCHEMA_ARTIFACTS,
    AEAT_SCHEMA_BUNDLE_SHA256,
    AEAT_SCHEMA_SET_VERSION,
    AEAT_WSDL_SHA256,
    assertAeatSchemaBundle,
    getAeatSchemaArtifact,
} from "../aeatSchemaRegistry.js";

test("AEAT-SCHEMA-01 accepts only the pinned AEAT TikeV1.0 bundle", () => {
    assert.deepEqual(
        assertAeatSchemaBundle({
            schemaVersion: AEAT_SCHEMA_SET_VERSION,
            schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256.toLowerCase(),
        }),
        {
            schemaVersion: AEAT_SCHEMA_SET_VERSION,
            schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
        },
    );
});

test("AEAT-SCHEMA-02 rejects unpinned versions and schema digests", () => {
    assert.throws(
        () => assertAeatSchemaBundle({
            schemaVersion: "TikeV0.9",
            schemaDigestSha256: AEAT_SCHEMA_BUNDLE_SHA256,
        }),
        /AEAT_SCHEMA_SET_VERSION_MISMATCH/,
    );
    assert.throws(
        () => assertAeatSchemaBundle({
            schemaVersion: AEAT_SCHEMA_SET_VERSION,
            schemaDigestSha256: "0".repeat(64),
        }),
        /AEAT_SCHEMA_BUNDLE_DIGEST_MISMATCH/,
    );
});

test("AEAT-SCHEMA-03 exposes immutable official artifact hashes and WSDL digest", () => {
    assert.equal(AEAT_SCHEMA_ARTIFACTS["SuministroLR.xsd"].bytes, 1573);
    assert.equal(AEAT_SCHEMA_ARTIFACTS["EventosSIF.xsd"].bytes, 30873);
    assert.equal(AEAT_WSDL_SHA256.length, 64);
    assert.equal(
        getAeatSchemaArtifact("SuministroInformacion.xsd").sha256,
        "EE4C1655175644DE44C4C25055FFEB8E5F4BB4BC3834CE8254D4222EF18C8AA1",
    );
    assert.throws(
        () => getAeatSchemaArtifact("not-in-registry.xsd"),
        /AEAT_SCHEMA_ARTIFACT_UNKNOWN/,
    );
});
