import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const graphSource = await readFile(new URL("../exports/sharePointGraph.js", import.meta.url), "utf8");
const secretsSource = await readFile(new URL("../mmSecrets.js", import.meta.url), "utf8");
const serviceSource = await readFile(new URL("../exports/exportService.web.js", import.meta.url), "utf8");
const coreSource = await readFile(new URL("../exports/exportCore.js", import.meta.url), "utf8");
const outboxSource = await readFile(new URL("../exports/integrationOutbox.js", import.meta.url), "utf8");

test("C3 SharePoint transport uses Wix backend fetch and server-side Secrets Manager only", () => {
    assert.match(graphSource, /import wixFetch from "wix-fetch"/);
    assert.match(graphSource, /getSecretValue\(name\)/);
    assert.match(graphSource, /SECRETS\.GRAPH_CLIENT_SECRET/);
    assert.doesNotMatch(graphSource, /client_secret\s*:\s*["'][^"']+["']/);
    assert.doesNotMatch(graphSource, /access_token\s*:\s*["'][^"']+["']/);
});

test("C3 SharePoint delivery prevents overwrite and verifies downloaded bytes by SHA-256", () => {
    assert.match(graphSource, /conflictBehavior=fail/);
    assert.match(graphSource, /\/drives\/.*\/root\?\$select=id/);
    assert.match(graphSource, /\/items\/.*\/content/);
    assert.match(graphSource, /hashSHA256\(readback\)/);
    assert.match(graphSource, /C3_GRAPH_READBACK_CHECKSUM_MISMATCH/);
    assert.match(graphSource, /map\(encodeURIComponent\)/);
});

test("C3 SharePoint routing follows observed folders and isolates synthetic exports", () => {
    assert.match(graphSource, /CANONICAL_DRIVE_ID = "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B"/);
    assert.match(graphSource, /SYNTHETIC_QA_ROOT = "_QA_SINTETICO"/);
    assert.match(graphSource, /dataClassification !== "SYNTHETIC_TEST"/);
    assert.match(graphSource, /C3_GRAPH_PRODUCTION_DELIVERY_DISABLED/);
    assert.doesNotMatch(graphSource, /allowCreate/);
    const c3Transport = graphSource.slice(graphSource.indexOf("export async function uploadAndVerifySharePointPackage"));
    assert.match(c3Transport, /resolveExistingFolder\(driveId, normalizedFolderPath, token\)/);
    assert.doesNotMatch(c3Transport, /\/sites\/.*\/drives/);
    assert.doesNotMatch(c3Transport, /ensureChildFolder/);
    assert.doesNotMatch(graphSource, /SECRETS\.GRAPH_FOLDER_PATH/);
});

test("C3 delivery rebuilds the artifact from fiscal SSOT and appends a verified event", () => {
    assert.match(serviceSource, /export const deliverExternalRegistryPackage = webMethod/);
    assert.match(serviceSource, /deliverExternalRegistryPackageInternal/);
    assert.match(coreSource, /getC3ArtifactEvents\(normalizedArtifactId\)/);
    assert.match(coreSource, /artifact\.manifest\.contentChecksum !== events\.prepared\.payload\?\.contentChecksum/);
    assert.match(coreSource, /uploadAndVerifySharePointPackage\(artifact\)/);
    assert.match(coreSource, /appendC3VerifiedEvent/);
    assert.match(outboxSource, /eventType: "C3_PACKAGE_VERIFIED"/);
    assert.match(outboxSource, /deliveryStatus: "VERIFIED"/);
    assert.match(coreSource, /prepareExternalRegistryPackageInternal/);
    assert.match(coreSource, /deliverExternalRegistryPackageInternal/);
    assert.doesNotMatch(coreSource + serviceSource, /Sites\.ReadWrite\.All/);
});

test("legacy RAW Outbox transports and parity endpoints are absent from the C3 Graph module", () => {
    assert.doesNotMatch(graphSource, /RawSourceOutbox|uploadAndVerifyRawSource|verifySharePointDriveItemParity|RAW_CANONICAL_ALLOWED_PATHS|canonicalRawPath|isAllowedRawFolderPath/);
    assert.doesNotMatch(serviceSource, /RawSourceOutbox|rawSourceOutbox|rawSourceRecovery|verifyRawSourceParity|getRawSourceOutboxMetrics|runRawSourceRecoveryFromConsole/);
    assert.doesNotMatch(secretsSource, /RAW_SOURCE_OUTBOX|RAW_GRAPH_QA/);
});
