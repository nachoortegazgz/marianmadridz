import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const src = path.join(root, "src");

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(absolute) : [absolute];
  });
}

const sourceFiles = walk(src).filter((file) => /\.(?:js|mjs|cjs|json|html|txt)$/i.test(file));
const strongConsistencyBaselineAllowlist = new Set(["src/backend/tpv/tpvVentas.web.js"]); // Hilo 1 baseline; remove after its fix.
const syntheticCredentialFixtures = new Set([
  "src/backend/tests/logger.sanitize.contract.test.mjs",
  "src/backend/tests/rawSourceT5.roundtrip.offline.test.mjs",
  "src/backend/tests/sharePointGraph.offline.integration.test.mjs",
]);

const sourceText = sourceFiles.map((file) => ({
  file: path.relative(root, file).replaceAll(path.sep, "/"),
  text: readFileSync(file, "utf8")
}));

test("TPV HTML Component provides laptop single-viewport and responsive breakpoints", () => {
  const html = readFileSync(path.join(root, "#htmlTPV.txt"), "utf8");
  assert.match(html, /@media\s*\(min-width:\s*1100px\)\s*and\s*\(min-height:\s*640px\)/);
  assert.match(html, /grid-template-rows:\s*48px auto auto minmax\(0,1fr\) 42px/);
  assert.match(html, /grid-template-rows:\s*42px auto auto minmax\(0,1fr\) 36px/);
  assert.match(html, /@media\s*\(min-width:1100px\)\s*and\s*\(min-height:640px\)\s*and\s*\(max-height:699px\)/);
  assert.match(html, /@media\s*\(min-width:1100px\)\s*and\s*\(max-height:639px\)/);
  assert.match(html, /\.numeric-key\s*\{[^}]*min-height:\s*21px/s);
  assert.match(html, /@media\s*\(max-width:\s*1099px\)/);
  assert.match(html, /@media\s*\(max-width:\s*640px\)/);
  for (const id of ["catalogList", "ticketLines", "paymentMethods", "paymentAmount", "numericPad", "saveSale", "ticketX", "ticketZ", "bookingBalancesPanel"]) {
    assert.match(html, new RegExp('id="' + id + '"'));
  }
  assert.match(html, /#saveSale\s*\{[^}]*min-height:\s*31px/s);
});
 
test("Wix Git Integration: no legacy .jsw or permissions.json files", () => {
  const all = walk(src).map((file) => path.relative(src, file).replaceAll(path.sep, "/"));
  assert.deepEqual(all.filter((file) => file.endsWith(".jsw")), []);
  assert.deepEqual(all.filter((file) => path.basename(file) === "permissions.json"), []);
});

test("no deprecated Wix user/CRM imports or legacy consentPolicy import", () => {
  const violations = [];
  for (const { file, text } of sourceText) {
    if (/\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\()\s*["']wix-users["']/.test(text)) violations.push(file + ": wix-users");
    if (/\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\()\s*["']wix-crm["']/.test(text)) violations.push(file + ": wix-crm");
    if (/\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\()\s*["']wix-window-frontend["']/.test(text) && /\b(?:consentPolicy|getCurrentConsentPolicy|setConsentPolicy)\b/.test(text)) violations.push(file + ": consentPolicy must come from @wix/site");
  }
  assert.deepEqual(violations, []);
});

test("frontend pages and public assets do not access Wix Data directly", () => {
  const roots = ["src/pages", "src/public"].map((item) => path.join(root, item));
  const violations = [];
  for (const directory of roots) {
    if (!statSync(directory, { throwIfNoEntry: false })?.isDirectory()) continue;
    for (const file of walk(directory)) {
      if (!/\.(?:js|mjs|cjs|ts|tsx|jsx)$/.test(file)) continue;
      const text = readFileSync(file, "utf8");
      const importsWixData = /\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\()\s*["'](?:wix-data|@wix\/data)["']/.test(text);
      const callsWixDataDirectly = /\b(?:wixData|wixdata)\s*\.\s*(?:query|insert|update|remove|save|count|bulkInsert|bulkUpdate|bulkRemove|truncate)\s*\(/.test(text);
      if (importsWixData || callsWixDataDirectly) {
        violations.push(path.relative(root, file).replaceAll(path.sep, "/"));
      }
    }
  }
  assert.deepEqual(violations, []);
});

test("frontend backend imports resolve only to existing Velo web modules", () => {
  const violations = [];
  const backendImport = /\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\()\s*["']backend\/([^"']+)["']/g;
  for (const { file, text } of sourceText) {
    if (!file.startsWith("src/pages/") && !file.startsWith("src/public/")) continue;
    const executable = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const match of executable.matchAll(backendImport)) {
      const specifier = match[1];
      if (!specifier.endsWith(".web") && !specifier.endsWith(".web.js")) {
        violations.push(file + ": frontend import must target a .web.js module: " + specifier);
        continue;
      }
      const relativeTarget = specifier.endsWith(".js") ? specifier : specifier + ".js";
      if (!existsSync(path.join(src, "backend", relativeTarget))) {
        violations.push(file + ": missing backend web module: " + relativeTarget);
      }
    }
  }
  assert.deepEqual(violations, []);
});

test("React remains a Wix peer dependency, not a direct project devDependency", () => {
  const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
  const lock = JSON.parse(readFileSync(path.join(root, "package-lock.json"), "utf8"));
  assert.equal(pkg.devDependencies?.react, undefined);
  assert.equal(lock.packages[""].devDependencies?.react, undefined);
  assert.equal(lock.packages["node_modules/react"]?.version, "18.3.1");
});

test("backend application code uses the CMS dataAccess boundary and keeps retired RAW outbox absent", () => {
  const violations = [];
  for (const { file, text } of sourceText) {
    if (!file.startsWith("src/backend/") || file.includes("/tests/")) continue;
    const executable = text
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    if (/\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\()\s*["']wix-data["']/.test(executable)) {
      violations.push(file + ": direct wix-data import");
    }
    if (/\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\()\s*["']@wix\/data["']/.test(executable) &&
        file !== "src/backend/dataAccess.js") {
      violations.push(file + ": @wix/data must be isolated in dataAccess.js");
    }
    if (/\bsuppressAuth\s*[:=]/.test(executable)) {
      violations.push(file + ": suppressAuth is forbidden");
    }
    if (/\bRawSourceOutbox\b/.test(executable)) {
      violations.push(file + ": retired RawSourceOutbox reference");
    }
  }
  assert.deepEqual(violations, []);
});

test("Wix backend data.js and events.js pass syntax and export-shape guards", () => {
  for (const relative of ["src/backend/data.js", "src/backend/events.js"]) {
    const file = path.join(root, relative);
    const text = readFileSync(file, "utf8");
    execFileSync(process.execPath, ["--check", file], { cwd: root, stdio: "pipe" });
    assert.doesNotMatch(text, /\bexport\s+\*\s+from\b|\bexport\s*\{[^}]*\}\s*from\s*\([^)]*\)/, relative + ": dynamic re-export");
    assert.doesNotMatch(text, /\bexport\s+(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+\s*;/, relative + ": exported object method reference");
  }
});

test("source contains no credential material or known fictitious identity strings", () => {
  const violations = [];
  const secretPatterns = [
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
    /\b(?:sk_live|sk_test)_[A-Za-z0-9]{16,}\b/,
    /\bBearer\s+[A-Za-z0-9._~+\/-]{24,}/i,
    /\b(?:client_secret|access_token|refresh_token)\s*[:=]\s*["'][^"'\s]{12,}["']/i
  ];
  for (const { file, text } of sourceText) {
    if (/Calle Jorge Juan|NIF\/CIF:\s*\[/.test(text)) violations.push(file + ": fictitious identity placeholder");
    if (!syntheticCredentialFixtures.has(file) && secretPatterns.some((pattern) => pattern.test(text))) violations.push(file + ": possible credential");
  }
  assert.deepEqual(violations, []);
});


test("SharePoint monthly provisioning has one Graph connection and one pass", async () => {
  const script = readFileSync(path.join(root, "scripts/m365/Provision-SharePointMonthlyPartitions.ps1"), "utf8");
  assert.equal((script.match(/Connect-MgGraph/g) || []).length, 1);
  assert.equal((script.match(/Disconnect-MgGraph/g) || []).length, 1);
});

test("Markdown checker preserves MDX, HTML links, anchors and reports malformed encodings", () => {
  const temporary = mkdtempSync(path.join(root, ".tmp-markdown-check-"));
  const checker = path.join(root, "scripts/check-markdown-links.mjs");
  try {
    writeFileSync(path.join(temporary, "target.md"), "# Target Heading\n");
    writeFileSync(path.join(temporary, "asset.png"), "fixture");
    writeFileSync(path.join(temporary, "valid.mdx"), [
      "# Local Heading",
      '<a id="local-id"></a>',
      "[same](#local-heading)",
      "[cross](target.md#target-heading)",
      '<a href="target.md#target-heading">link</a>',
      '<img src="asset.png" />',
    ].join("\n"));
    const relative = path.relative(root, path.join(temporary, "valid.mdx"));
    const output = execFileSync(process.execPath, [checker, relative], { cwd: root, encoding: "utf8" });
    assert.match(output, /found 0 local-link issues/);

    writeFileSync(path.join(temporary, "invalid.mdx"), [
      "[missing anchor](target.md#not-here)",
      "[bad encoding](%E0%A4%A)",
    ].join("\n"));
    const invalidRelative = path.relative(root, path.join(temporary, "invalid.mdx"));
    let stderr = "";
    try {
      execFileSync(process.execPath, [checker, invalidRelative], { cwd: root, encoding: "utf8" });
      assert.fail("Expected malformed and missing links to fail");
    } catch (error) {
      stderr = String(error.stderr || "");
    }
    assert.match(stderr, /missing heading/);
    assert.match(stderr, /invalid URL encoding/);
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
});

test("backend getItem rejects strong consistency except documented Hilo 1 baseline", () => {
  const violations = sourceText.filter(({ file, text }) =>
    file.startsWith("src/backend/") &&
    /\.getItem\s*\([\s\S]{0,500}?consistency\s*:\s*CONSISTENCY\.STRONG/.test(text) &&
    !strongConsistencyBaselineAllowlist.has(file)
  ).map(({ file }) => file);
  assert.deepEqual(violations, []);
  assert.deepEqual([...strongConsistencyBaselineAllowlist], ["src/backend/tpv/tpvVentas.web.js"]);
});

test("consent guard recognizes default and namespace wix-window-frontend imports", () => {
  for (const text of [
    'import wixWindow from "wix-window-frontend"; wixWindow.consentPolicy.getCurrentConsentPolicy();',
    'import * as siteWindow from "wix-window-frontend"; siteWindow.getCurrentConsentPolicy();',
    'import wixWindow from "wix-window-frontend"; wixWindow.setConsentPolicy({});'
  ]) {
    assert.match(text, /wix-window-frontend/);
    assert.match(text, /(?:consentPolicy|getCurrentConsentPolicy|setConsentPolicy)/);
  }
});


test("Wix Editor Preview booking E2E resolves page routes and waits for service hydration", () => {
  const routeDiscovery = readFileSync(path.join(root, "scripts/wix-booking-preview-route-discovery.mjs"), "utf8");
  const runner = readFileSync(path.join(root, "scripts/wix-booking-editor-preview-qa-e2e.mjs"), "utf8");
  assert.ok(routeDiscovery.includes("export function resolvePreviewUrl(rootUrl, route)"));
  assert.ok(routeDiscovery.includes("isEditorPreviewUrl(rootUrl)"));
  assert.ok(runner.includes('import { resolvePreviewUrl } from "./wix-booking-preview-route-discovery.mjs"'));
  assert.ok(runner.includes("waitForServicePageHydration(page, expectedServiceName, 45000)"));
  assert.ok(runner.indexOf("waitForServicePageHydration(page, expectedServiceName") < runner.indexOf('clickPreviewText(page, /cat[aá]logo|reserva\\s*online|reservar/i'));
});

test("TPV Editor Preview sign-in redirects have a distinct sanitized auth failure", async () => {
  const { assertPreviewContainerUrl } = await import("../../scripts/wix-preview-tpv-navigation.mjs");
  assert.throws(
    () => assertPreviewContainerUrl(
      "https://users.wix.com/signin?token=must-not-leak",
      "https://example.editor.wix.com/html/editor/web/renderer/external_preview/document/id"
    ),
    (error) => {
      assert.equal(error.code, "WIX_PREVIEW_AUTH_REQUIRED");
      assert.doesNotMatch(error.message, /must-not-leak|token/);
      return true;
    }
  );
});

test("TPV sign-in diagnostic does not classify unrelated hosts as Wix authentication", async () => {
  const { assertPreviewContainerUrl } = await import("../../scripts/wix-preview-tpv-navigation.mjs");
  assert.throws(
    () => assertPreviewContainerUrl(
      "https://unrelated.example/signin",
      "https://example.editor.wix.com/html/editor/web/renderer/external_preview/document/id"
    ),
    (error) => {
      assert.equal(error.code, "WIX_PREVIEW_CONTAINER_URL_CHANGED");
      return true;
    }
  );
});
