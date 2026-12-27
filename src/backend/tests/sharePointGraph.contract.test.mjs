import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const graphSource = await readFile(new URL("../exports/sharePointGraph.js", import.meta.url), "utf8");
const secretsSource = await readFile(new URL("../mmSecrets.js", import.meta.url), "utf8");
const serviceSource = await readFile(new URL("../exports/exportService.web.js", import.meta.url), "utf8");
const coreSource = await readFile(new URL("../exports/exportCore.js", import.meta.url), "utf8");
const outboxSource = await readFile(new URL("../exports/integrationOutbox.js", import.meta.url), "utf8");

test("legacy SharePoint QA provisioner is permanently disabled", async () => {
    const script = await readFile(new URL("../../../scripts/m365/Provision-MarianaMadridRawQaTree.ps1", import.meta.url), "utf8");
    assert.match(script, /SCRIPT_RETIRED/);
    assert.match(script, /_QA_SINTETICO fue eliminado/);
    assert.doesNotMatch(script, /Connect-MgGraph|Invoke-MgGraphRequest|Ensure-ChildFolder|Method POST/);
});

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
    assert.match(graphSource, /if \(await hash\(readback\) !== expectedChecksum\)/);
    assert.match(graphSource, /hash: hashSHA256/);
    assert.match(graphSource, /const hash = deps\.hashSHA256 \|\| hashSHA256/);
    assert.match(graphSource, /C3_GRAPH_READBACK_CHECKSUM_MISMATCH/);
    assert.match(graphSource, /map\(encodeURIComponent\)/);
});

test("C3 SharePoint destination remains pinned to the canonical site and drive", () => {
    assert.match(graphSource, /CANONICAL_SITE_ID = "marianmadrid\.sharepoint\.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba"/);
    assert.match(graphSource, /CANONICAL_DRIVE_ID = "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B"/);
    assert.match(graphSource, /export function isCanonicalSharePointTarget/);
    assert.match(graphSource, /configured: checks\.every\(Boolean\) && targetMatchesCanonical/);
    assert.match(graphSource, /assertCanonicalSharePointTarget\(siteId, driveId, "C3_GRAPH_NONCANONICAL_TARGET"\)/);
});

test("C3 Graph config does not depend on a manual QA delivery secret", () => {
    assert.doesNotMatch(secretsSource, /GRAPH_QA_DELIVERY_ENABLED|MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY/);
    assert.doesNotMatch(graphSource, /GRAPH_QA_DELIVERY_ENABLED|C3_GRAPH_QA_DELIVERY_DISABLED/);
    assert.doesNotMatch(graphSource, /PRODUCTION_PACKAGE_ROOT|PRODUCTION_CANDIDATE/);
});

test("C3 SharePoint routing places synthetic packages under the canonical quarterly folder", () => {
    assert.match(graphSource, /return "05_Paquetes_Gestoria_Trimestral\/" \+ String\(year\) \+ "-T" \+ String\(quarter\)/);
    assert.doesNotMatch(graphSource, /SYNTHETIC_QA_ROOT|_QA_SINTETICO/);
    assert.match(graphSource, /manifest\.dataClassification !== "SYNTHETIC_TEST"/);
    assert.match(graphSource, /C3_GRAPH_PRODUCTION_DELIVERY_DISABLED/);
    assert.doesNotMatch(graphSource, /allowCreate/);
    const c3Transport = graphSource.slice(graphSource.indexOf("export async function uploadAndVerifySharePointPackage"));
    assert.match(c3Transport, /resolveExistingFolder\(driveId, normalizedFolderPath, token\)/);
    assert.doesNotMatch(c3Transport, /\/sites\/.*\/drives/);
    assert.doesNotMatch(c3Transport, /ensureChildFolder/);
    assert.doesNotMatch(graphSource, /SECRETS\.GRAPH_FOLDER_PATH/);
});

test("canonical monthly transport creates missing year/month folders in the pinned library", () => {
    assert.match(graphSource, /async function ensureMonthlyFolderPath/);
    const canonicalTransport = graphSource.slice(graphSource.indexOf("export async function uploadAndVerifyCanonicalArtifact"));
    assert.match(canonicalTransport, /ensureMonthlyFolderPath\\(driveId, folderPath, token, folderRequest\\)/);
    assert.match(canonicalTransport, /createdFolders: folderResult\\.createdFolders/);
    assert.match(graphSource, /resolveExistingFolder\\(driveId, normalizedFolderPath, token\\)/);
    assert.doesNotMatch(graphSource, /_QA_SINTETICO|09_Eventos_Operativos_Raw/);
});

test("legacy GitHub M365 QA workflows are retired no-ops", async () => {
    for (const name of ["m365-sharepoint-qa-provision.yml", "m365-sharepoint-readonly-preflight.yml"]) {
        const workflow = await readFile(new URL("../../../.github/workflows/" + name, import.meta.url), "utf8");
        assert.match(workflow, /No-op/);
        assert.match(workflow, /_QA_SINTETICO/);
        assert.doesNotMatch(workflow, /Connect-MgGraph|Invoke-MgGraphRequest|Install-Module Microsoft\.Graph|M365_ADMIN_CERT_PFX_BASE64|M365_ADMIN_APP_ID/);
    }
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
