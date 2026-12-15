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


// Keep the provisioner routing contract in the backend offline quality gate.
test("RAW QA provisioner follows syntheticSharePointPath allowlist and keeps VerifyOnly GET-only", async () => {
    const script = await readFile(new URL("../../../scripts/m365/Provision-MarianaMadridRawQaTree.ps1", import.meta.url), "utf8");
    assert.match(script, /\[string\[\]\]\$Months = @\(\)/);
    assert.match(script, /AddMonths\(1\)/);
    assert.match(script, /\^\[0-9\]\{4\}\/\(0\[1-9\]\|1\[0-2\]\)\$/);
    assert.match(script, /\[Parameter\(Mandatory\)\]\[string\]\$AdminAppId/);
    assert.match(script, /\[Parameter\(Mandatory\)\]\[string\]\$CertificateThumbprint/);
    assert.match(script, /Connect-MgGraph -TenantId \$TenantId -ClientId \$AdminAppId -CertificateThumbprint \$CertificateThumbprint/);
    assert.match(script, /\$context\.AuthType -cne 'AppOnly'/);
    assert.match(script, /\$ApplicationClientId = '7f2fe5bf-b5b2-483a-bafd-d3479e11ffef'/);
    assert.match(script, /grantRoles\.Count -ne 1 -or \$grantRoles\[0\] -cne 'write'/);
    assert.match(script, /'06_Inventario_y_Stock'/);
    assert.match(script, /'07_Laboral_RD8_2019'/);
    assert.match(script, /'08_Auditoria_y_Trazabilidad'/);
    assert.doesNotMatch(script, /'05_Paquetes_Gestoria_Trimestral'/);
    assert.match(script, /\$segments = @\(\$QaFolderName\) \+ @\(\$parts \| Select-Object -Skip 1\)/);
    assert.match(script, /06_Inventario_y_Stock\/03_Fuentes_Atomicas_Raw\/Movimientos_Fuente/);
    assert.match(script, /07_Laboral_RD8_2019\/01_Fuentes_Atomicas_Raw/);
    assert.match(script, /08_Auditoria_y_Trazabilidad\/01_Fuentes_Atomicas_Raw/);
    assert.match(script, /if \(\$Create\) \{/);
    assert.match(script, /Ensure-ChildFolder -ParentId \$parentId -Name \$segment/);
    assert.match(script, /Get-ChildFolder -ParentId \$parentId -Name \$segment/);
    assert.match(script, /\$create = -not \$VerifyOnly/);
    assert.match(script, /Mode = if \(\$VerifyOnly\) \{ 'VERIFY_ONLY_READ_ONLY' \}/);
    assert.match(script, /ExpectedPathCount = \$paths\.Count/);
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
    assert.doesNotMatch(graphSource, /allowCreate/);
    const c3Transport = graphSource.slice(
        graphSource.indexOf("export async function uploadAndVerifySharePointPackage"),
        graphSource.indexOf("/** Raw-source transport")
    );
    assert.match(c3Transport, /resolveExistingFolder\(driveId, normalizedFolderPath, token\)/);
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
    assert.doesNotMatch(coreSource, /runC3QuarterlyAutomationInternal|appendC3DeliveryFailureEvent/);
    assert.doesNotMatch(coreSource + serviceSource, /Sites\.ReadWrite\.All/);
});

test("C3 SharePoint delivery is fail-closed and requires an explicit synthetic QA opt-in", () => {
    assert.match(secretsSource, /GRAPH_QA_DELIVERY_ENABLED: "MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY"/);
    assert.match(graphSource, /getSecretValue\(SECRETS\.GRAPH_QA_DELIVERY_ENABLED\)/);
    assert.match(graphSource, /qaDeliveryFlag === "true"/);
    assert.match(graphSource, /configured: checks\.every\(Boolean\) && qaDeliveryEnabled && targetMatchesCanonical/);
    assert.doesNotMatch(graphSource, /PRODUCTION_PACKAGE_ROOT|PRODUCTION_CANDIDATE/);
});


test("all Graph transports pin secret destination to the canonical SharePoint site and drive", () => {
    assert.match(graphSource, /CANONICAL_SITE_ID = "marianmadrid\.sharepoint\.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba"/);
    assert.match(graphSource, /CANONICAL_DRIVE_ID = "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B"/);
    assert.match(graphSource, /export function isCanonicalSharePointTarget/);
    assert.match(graphSource, /targetMatchesCanonical/);
    assert.match(graphSource, /configured: checks\.every\(Boolean\) && qaDeliveryEnabled && targetMatchesCanonical/);
    assert.match(graphSource, /assertCanonicalSharePointTarget\(siteId, driveId, "C3_GRAPH_NONCANONICAL_TARGET"\)/);
    assert.match(graphSource, /assertCanonicalSharePointTarget\(siteId, driveId, "RAW_GRAPH_NONCANONICAL_TARGET"\)/);
    assert.equal((graphSource.match(/assertCanonicalSharePointTarget\(siteId, driveId, "RAW_GRAPH_NONCANONICAL_TARGET"\)/g) || []).length, 2);
});

test("RAW Graph transport uses canonical SharePoint site and library secrets", () => {
    const rawTransport = graphSource.slice(
        graphSource.indexOf("export async function uploadAndVerifyRawSourceArtifact"),
        graphSource.indexOf("export async function uploadGraphBinaryInChunks")
    );
    const rawBinaryTransport = graphSource.slice(graphSource.indexOf("export async function uploadAndVerifyRawSourceBinaryArtifact"));
    assert.match(graphSource, /RAW_QA_LIBRARY_NAME = TARGET_LIBRARY_NAME/);
    assert.match(graphSource, /function syntheticQaPath/);
    for (const transport of [rawTransport, rawBinaryTransport]) {
        assert.ok(transport.includes("SECRETS.GRAPH_SITE_ID"));
        assert.ok(transport.includes("SECRETS.GRAPH_DRIVE_ID"));
        assert.ok(transport.includes("RAW_QA_LIBRARY_NAME"));
        assert.ok(transport.includes("RAW_GRAPH_EXTERNAL_READ_ONLY"));
        assert.ok(transport.includes("RAW_QA_ALLOWED_PATHS.some"));
        assert.ok(transport.includes("RAW_GRAPH_PATH_OUTSIDE_RAW_ALLOWLIST"));
        assert.ok(transport.includes("syntheticQaPath(normalizedPath)"));
        assert.ok(!transport.includes("RAW_QA_SITE_ID"));
        assert.ok(!transport.includes("RAW_QA_DRIVE_ID"));
    }
    assert.doesNotMatch(graphSource, /88e0cd3b-cb87-4d13-bc20-18255b5b1378|O83giIfLE028IBglW1sTe/);
});
test("raw binary Graph writer is pinned to the canonical site, drive and QA path allowlist", () => {
    const rawBinaryTransport = graphSource.slice(
        graphSource.indexOf("export async function uploadAndVerifyRawSourceBinaryArtifact"),
    );
    assert.ok(rawBinaryTransport.includes("SECRETS.GRAPH_SITE_ID"));
    assert.ok(rawBinaryTransport.includes("SECRETS.GRAPH_DRIVE_ID"));
    assert.ok(rawBinaryTransport.includes("RAW_QA_LIBRARY_NAME"));
    assert.ok(rawBinaryTransport.includes("RAW_QA_ALLOWED_PATHS.some"));
    assert.ok(rawBinaryTransport.includes("RAW_GRAPH_PATH_OUTSIDE_RAW_ALLOWLIST"));
    assert.ok(rawBinaryTransport.includes("RAW_GRAPH_EXTERNAL_READ_ONLY"));
    assert.ok(rawBinaryTransport.includes("SECRETS.GRAPH_SITE_ID"));
    assert.ok(rawBinaryTransport.includes("SECRETS.GRAPH_DRIVE_ID"));
    assert.ok(rawBinaryTransport.includes("RAW_QA_LIBRARY_NAME"));
});
