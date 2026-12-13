import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const graphSource = await readFile(new URL("../exports/sharePointGraph.js", import.meta.url), "utf8");
const secretsSource = await readFile(new URL("../mmSecrets.js", import.meta.url), "utf8");
const jobsSource = await readFile(new URL("../jobs.config", import.meta.url), "utf8");
const cronsSource = await readFile(new URL("../crons.js", import.meta.url), "utf8");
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
    assert.match(graphSource, /C3_GRAPH_QA_DELIVERY_DISABLED/);
    assert.match(graphSource, /manifest\.dataClassification !== "SYNTHETIC_TEST"/);
    assert.match(graphSource, /qaDeliveryFlag !== "true"/);
    assert.match(graphSource, /ensureChildFolder\(driveId, parentId, segment, token\)/);
    assert.doesNotMatch(graphSource, /allowCreate/);
    assert.match(graphSource, /method: "POST"/);
    assert.match(graphSource, /children\?%40microsoft\.graph\.conflictBehavior=fail/);
    const c3Transport = graphSource.slice(
        graphSource.indexOf("export async function uploadAndVerifySharePointPackage"),
        graphSource.indexOf("/** Raw-source transport")
    );
    assert.doesNotMatch(c3Transport, /"@microsoft\.graph\.conflictBehavior": "fail"/);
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
    assert.doesNotMatch(coreSource, /runC3QuarterlyAutomationInternal|appendC3DeliveryFailureEvent/);
    assert.doesNotMatch(coreSource + serviceSource, /Sites\.ReadWrite\.All/);
});

test("C3 SharePoint delivery is fail-closed and requires an explicit synthetic QA opt-in", () => {
    assert.match(secretsSource, /GRAPH_QA_DELIVERY_ENABLED: "MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY"/);
    assert.match(graphSource, /getSecretValue\(SECRETS\.GRAPH_QA_DELIVERY_ENABLED\)/);
    assert.match(graphSource, /qaDeliveryFlag === "true"/);
    assert.match(graphSource, /configured: checks\.every\(Boolean\) && qaDeliveryEnabled/);
    assert.doesNotMatch(graphSource, /PRODUCTION_PACKAGE_ROOT|PRODUCTION_CANDIDATE/);
});


test("raw Graph writer is pinned to the dedicated QA site and Documents drive, never C3 production routing", () => {
    const rawTransport = graphSource.slice(
        graphSource.indexOf("export async function uploadAndVerifyRawSourceArtifact"),
        graphSource.indexOf("export async function uploadGraphBinaryInChunks")
    );
    assert.ok(graphSource.includes('RAW_QA_SITE_ID = "marianmadrid.sharepoint.com,88e0cd3b-cb87-4d13-bc20-18255b5b1378,65ce9319-d152-4a7a-a7ab-a02807e5f2cd"'));
    assert.ok(graphSource.includes('RAW_QA_DRIVE_ID = "b!O83giIfLE028IBglW1sTeBmTzmVS0XpKp6ugKAfl8s3JFRsIu5KES6utdGeLriaC"'));
    assert.ok(graphSource.includes('RAW_QA_LIBRARY_NAME = "Documents"'));
    assert.ok(rawTransport.includes("RAW_QA_SITE_ID"));
    assert.ok(rawTransport.includes("RAW_QA_DRIVE_ID"));
    assert.ok(rawTransport.includes("RAW_QA_LIBRARY_NAME"));
    assert.ok(rawTransport.includes("RAW_GRAPH_EXTERNAL_READ_ONLY"));
    assert.ok(rawTransport.includes("RAW_QA_ALLOWED_PATHS.some"));
    assert.ok(rawTransport.includes("conflictBehavior=fail"));
    assert.ok(rawTransport.includes("readBackVerified: true"));
    assert.ok(!rawTransport.includes("SECRETS.GRAPH_SITE_ID"));
    assert.ok(!rawTransport.includes("SECRETS.GRAPH_DRIVE_ID"));
    assert.ok(!rawTransport.includes("TARGET_LIBRARY_NAME"));
    assert.ok(rawTransport.includes("RAW_GRAPH_PATH_OUTSIDE_RAW_ALLOWLIST"));
});

test("C3 automatic preparation and delivery crons remain disabled until manual synthetic E2E acceptance", () => {
    assert.doesNotMatch(jobsSource, /"name": "prepareC3QuarterlyPackage"/);
    assert.doesNotMatch(jobsSource, /"name": "deliverPendingC3Packages"/);
    assert.doesNotMatch(cronsSource, /prepareC3QuarterlyPackage|deliverPendingC3Packages|runC3QuarterlyAutomationInternal/);
    assert.match(serviceSource, /export const prepareExternalRegistryPackage = webMethod/);
    assert.match(serviceSource, /export const deliverExternalRegistryPackage = webMethod/);
    assert.match(serviceSource, /await requireMarianManager\(traceId\)/);
});


test("raw binary Graph writer is pinned to the dedicated QA site, drive and path allowlist", () => {
    const rawBinaryTransport = graphSource.slice(
        graphSource.indexOf("export async function uploadAndVerifyRawSourceBinaryArtifact"),
    );
    assert.ok(rawBinaryTransport.includes("RAW_QA_SITE_ID"));
    assert.ok(rawBinaryTransport.includes("RAW_QA_DRIVE_ID"));
    assert.ok(rawBinaryTransport.includes("RAW_QA_LIBRARY_NAME"));
    assert.ok(rawBinaryTransport.includes("RAW_QA_ALLOWED_PATHS.some"));
    assert.ok(rawBinaryTransport.includes("RAW_GRAPH_PATH_OUTSIDE_RAW_ALLOWLIST"));
    assert.ok(rawBinaryTransport.includes("RAW_GRAPH_EXTERNAL_READ_ONLY"));
    assert.ok(!rawBinaryTransport.includes("SECRETS.GRAPH_SITE_ID"));
    assert.ok(!rawBinaryTransport.includes("SECRETS.GRAPH_DRIVE_ID"));
    assert.ok(!rawBinaryTransport.includes("TARGET_LIBRARY_NAME"));
});
