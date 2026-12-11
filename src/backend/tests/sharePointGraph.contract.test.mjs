// C3 administrative access and transport safety contracts; no live Graph calls.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const graphSource = await readFile(new URL("../exports/sharePointGraph.js", import.meta.url), "utf8");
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
    assert.match(graphSource, /C3_GRAPH_DRIVE_SITE_MISMATCH/);
    assert.match(graphSource, /\/sites\/.*\/drives\?\$select=id,name,webUrl/);
    assert.match(graphSource, /selectedDrive\.name !== TARGET_LIBRARY_NAME/);
    assert.match(graphSource, /\/items\/.*\/content/);
    assert.match(graphSource, /hashSHA256\(readback\)/);
    assert.match(graphSource, /C3_GRAPH_READBACK_CHECKSUM_MISMATCH/);
    assert.match(graphSource, /map\(encodeURIComponent\)/);
});

test("C3 SharePoint routing follows observed folders and isolates synthetic exports", () => {
    assert.match(graphSource, /TARGET_LIBRARY_NAME = "MarianMadrid_RegistroFiscal"/);
    assert.match(graphSource, /SYNTHETIC_QA_ROOT = "_QA_SINTETICO"/);
    assert.match(graphSource, /dataClassification !== "SYNTHETIC_TEST"/);
    assert.match(graphSource, /C3_GRAPH_PRODUCTION_DELIVERY_DISABLED/);
    assert.match(graphSource, /artifactPurpose !== "ACCOUNTING_REVIEW_DRAFT"/);
    assert.match(graphSource, /legalUseStatus !== "INTERNAL_DRAFT_ONLY"/);
    assert.match(graphSource, /Every missing segment in those allowlisted paths may be created/);
    assert.match(graphSource, /ensureChildFolder\(driveId, parentId, segment, token, true\)/);
    assert.doesNotMatch(graphSource, /allowCreate\s*=\s*syntheticPath\s*\|\|\s*index\s*>\s*0/);
    assert.match(graphSource, /method: "POST"/);
    assert.match(graphSource, /children\?%40microsoft\.graph\.conflictBehavior=fail/);
    assert.doesNotMatch(graphSource, /"@microsoft\.graph\.conflictBehavior": "fail"/);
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
    assert.match(coreSource, /runC3QuarterlyAutomationInternal/);
    assert.match(coreSource, /appendC3DeliveryFailureEvent/);
    assert.doesNotMatch(coreSource + serviceSource, /Sites\.ReadWrite\.All/);
});

test("C3 app-only diagnostic validates token and exact target library without writes or credential disclosure", () => {
    assert.match(graphSource, /export async function verifySharePointAppOnlyConnection\(\)/);
    assert.match(graphSource, /grant_type: "client_credentials"/);
    assert.match(graphSource, /targetLibraryVerified: true/);
    assert.match(graphSource, /status: "READ_ACCESS_VERIFIED"/);
    assert.match(graphSource, /tokenAcquired,\s*siteAccessible,/);
    assert.match(graphSource, /method: "GET"/);
    const probeSource = graphSource.slice(graphSource.indexOf("export async function verifySharePointAppOnlyConnection"));
    assert.equal(probeSource.includes("/children"), false);
    assert.equal(probeSource.includes("/content"), false);
    assert.equal(probeSource.includes("method: \"PUT\""), false);
    assert.equal(probeSource.includes("access_token:"), false);
    assert.match(serviceSource, /export const verifyExternalSharePointConnection = webMethod/);
    assert.match(serviceSource, /requireMarianManager\(traceId\)/);
    assert.match(serviceSource, /verifySharePointAppOnlyConnection\(\)/);
    assert.match(serviceSource, /verifySharePointAppOnlyConnection,/);
});


test("C3 administrative web methods require Wix Admin before the backend role guard", () => {
    for (const method of [
        "prepareExternalRegistryPackage",
        "getExternalIntegrationEvents",
        "deliverExternalRegistryPackage",
        "verifyExternalSharePointConnection",
    ]) {
        const marker = "export const " + method + " = webMethod(\n    Permissions.Admin,";
        assert.ok(serviceSource.includes(marker), method + " must require Permissions.Admin");
    }
});
