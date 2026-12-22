import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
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
const syntheticCredentialFixtures = new Set([
  "src/backend/tests/logger.sanitize.contract.test.mjs",
  "src/backend/tests/rawSourceT5.roundtrip.offline.test.mjs",
  "src/backend/tests/sharePointGraph.offline.integration.test.mjs",
]);

const sourceText = sourceFiles.map((file) => ({
  file: path.relative(root, file).replaceAll(path.sep, "/"),
  text: readFileSync(file, "utf8")
}));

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
    if (/\b(?:from\s*|import\s*(?:\(\s*)?|require\s*\()\s*["']wix-window-frontend["']/.test(text) && /\bconsentPolicy\b/.test(text)) violations.push(file + ": consentPolicy must come from @wix/site");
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
