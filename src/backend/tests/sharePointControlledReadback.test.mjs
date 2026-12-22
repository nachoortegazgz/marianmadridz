import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { uploadAndVerifyControlledProbeCore } from "../exports/sharePointControlledReadbackCore.js";

const SITE_ID = "marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba";
const DRIVE = "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B";

function sha256(value) {
    return createHash("sha256").update(value, "utf8").digest("hex");
}

function makeResponse(status, value, textValue) {
    return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => value,
        text: async () => textValue,
    };
}

function fixture() {
    const payload = {
        schemaVersion: "1",
        recordType: "PRUEBA",
        dataClassification: "SYNTHETIC_TEST",
        artifactPurpose: "CONTROLLED_READBACK_PROBE",
        traceId: "test-trace-001",
        createdAt: "2026-12-22T00:00:00.000Z",
    };
    const fileName = "PRUEBA_C3_READBACK_test-trace-001.json";
    const serialized = JSON.stringify(payload);
    return { payload, fileName, serialized };
}

test("controlled probe uploads only to the existing canonical audit folder and verifies read-back SHA-256", async () => {
    const { payload, fileName, serialized } = fixture();
    const calls = [];
    const result = await uploadAndVerifyControlledProbeCore({
        siteId: SITE_ID,
        driveId: "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B",
        token: "test-token",
        fileName,
        payload,
        hashFn: async (value) => sha256(value),
        resolveFolder: async (args) => {
            assert.equal(args.folderPath, "08_Auditoria_y_Trazabilidad");
            return "existing-folder-id";
        },
        fetchFn: async (url, options) => {
            calls.push({ url, options });
            if (options.method === "PUT") return makeResponse(201, { id: "sp-item-1", webUrl: "https://sharepoint.invalid/item" });
            return makeResponse(200, null, serialized);
        },
    });
    assert.equal(result.readBackVerified, true);
    assert.equal(result.contentChecksum, sha256(serialized));
    assert.equal(result.targetFolder, "08_Auditoria_y_Trazabilidad");
    assert.equal(calls.length, 2);
    assert.equal(calls[0].options.method, "PUT");
    assert.equal(calls[1].options.method, "GET");
    assert.match(calls[0].url, /08_Auditoria_y_Trazabilidad/);
    assert.doesNotMatch(calls[0].url, /_QA_SINTETICO/);
});

test("controlled probe refuses noncanonical targets before any Graph request", async () => {
    const { payload, fileName } = fixture();
    let requests = 0;
    await assert.rejects(uploadAndVerifyControlledProbeCore({
        siteId: "wrong-site",
        driveId: DRIVE,
        token: "test-token",
        fileName,
        payload,
        hashFn: async (value) => sha256(value),
        resolveFolder: async () => "folder",
        fetchFn: async () => { requests += 1; },
    }), { code: "CONTROLLED_PROBE_NONCANONICAL_TARGET" });
    assert.equal(requests, 0);
});

test("controlled probe rejects path injection and non-synthetic payloads", async () => {
    const { payload, fileName } = fixture();
    const deps = {
        siteId: SITE_ID, driveId: DRIVE, token: "test-token",
        hashFn: async (value) => sha256(value),
        resolveFolder: async () => "folder",
        fetchFn: async () => makeResponse(201, { id: "sp-item-1" }),
    };
    await assert.rejects(uploadAndVerifyControlledProbeCore({
        ...deps, fileName: "../PRUEBA_C3_READBACK_bad.json", payload,
    }), { code: "CONTROLLED_PROBE_FILENAME_INVALID" });
    await assert.rejects(uploadAndVerifyControlledProbeCore({
        ...deps, fileName, payload: { ...payload, dataClassification: "PRODUCTION" },
    }), { code: "CONTROLLED_PROBE_PAYLOAD_INVALID" });
});

test("controlled probe fails closed when read-back bytes do not match the upload hash", async () => {
    const { payload, fileName } = fixture();
    await assert.rejects(uploadAndVerifyControlledProbeCore({
        siteId: SITE_ID,
        driveId: DRIVE,
        token: "test-token",
        fileName,
        payload,
        hashFn: async (value) => sha256(value),
        resolveFolder: async () => "existing-folder-id",
        fetchFn: async (url, options) => options.method === "PUT"
            ? makeResponse(201, { id: "sp-item-1" })
            : makeResponse(200, null, "tampered"),
    }), { code: "CONTROLLED_PROBE_READBACK_CHECKSUM_MISMATCH" });
});

test("web method remains Admin-only, disabled by default, preflight-first, and manual-only", async () => {
    const source = await readFile(new URL("../exports/sharePointControlledReadback.web.js", import.meta.url), "utf8");
    const config = await readFile(new URL("../internalConfig.js", import.meta.url), "utf8");
    assert.match(source, /webMethod\(\s*Permissions\.Admin/);
    assert.match(source, /SHAREPOINT_CONTROLLED_READBACK_PROBE_ENABLED/);
    assert.ok(source.indexOf("runSharePointPreflight") < source.indexOf("uploadAndVerifyControlledSharePointProbe"));
    assert.ok(source.indexOf("uploadAndVerifyControlledSharePointProbe") < source.indexOf("appendC3VerifiedEvent"));
    assert.doesNotMatch(source, /_QA_SINTETICO|setTimeout|setInterval|cronExpression|wixEvents/i);
    assert.match(config, /SHAREPOINT_CONTROLLED_READBACK_PROBE_ENABLED\s*=\s*false/);
    assert.match(config, /C3_LEGACY_QA_DELIVERY_ENABLED\s*=\s*false/);
    assert.match(config, /FISCAL_EXTERNAL_INTEGRATION_READ_ONLY\s*=\s*true/);
    assert.doesNotMatch(source, /FISCAL_EXTERNAL_INTEGRATION_READ_ONLY/);
});
