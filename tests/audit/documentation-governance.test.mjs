import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validateGovernance } from "../../scripts/check-ai-governance.mjs";

test("canonical AI governance documents remain coherent", () => {
  assert.deepEqual(validateGovernance(), []);
});

test("tooling governance keeps the Wix import guard active and React peer-only", () => {
  const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
  const lock = JSON.parse(readFileSync(new URL("../../package-lock.json", import.meta.url), "utf8"));
  const eslint = JSON.parse(readFileSync(new URL("../../.eslintrc.json", import.meta.url), "utf8"));

  assert.equal(pkg.devDependencies?.react, undefined);
  assert.equal(lock.packages[""].devDependencies?.react, undefined);
  assert.equal(lock.packages["node_modules/react"]?.version, "18.3.1");
  assert.equal(eslint.rules["@wix/cli/no-invalid-backend-import"], "warn");
});
