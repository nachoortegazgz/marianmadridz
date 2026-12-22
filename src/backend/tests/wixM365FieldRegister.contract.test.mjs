import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const register = JSON.parse(await readFile(join(root, "docs/architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json"), "utf8"));

test("Wix CMS field register covers the full inventoried schema", () => {
  assert.equal(register.collectionCount, 45);
  assert.equal(register.nativeCollectionCount, 16);
  assert.equal(register.wixAppCollectionCount, 29);
  assert.equal(register.fieldCount, 1230);
  assert.equal(register.fieldRegister.length, 1230);
  assert.equal(new Set(register.fieldRegister.map((field) => field.sourceCollection)).size, 45);
  assert.equal(register.fieldRegister.filter((field) => field.mappingStatus === "APPROVED").length, 0);
  assert.equal(register.fieldRegister.filter((field) => field.destinationColumn !== null).length, 0);
  assert.equal(register.fieldRegister.filter((field) => field.sourceCollection === "RawSourceOutbox").length, 35);
  assert.equal(register.retiredSourceCollections.find((entry) => entry.name === "RawSourceOutbox").cmsDeletionStatus, "DELETED_AND_ABSENCE_READBACK_VERIFIED");
});

test("static lineage is scoped and counts reconcile to the seven priority collections", () => {
  assert.equal(register.lineageSummary.priorityCollections, 7);
  assert.equal(register.lineageSummary.priorityFields, 481);
  assert.equal(register.lineageSummary.fieldsWithLiteralCodeReferences, 357);
  assert.equal(register.lineageSummary.fieldsWithoutLiteralCodeReferences, 124);
  assert.equal(register.lineageSummary.fieldsNotInspected, 749);
  assert.equal(register.lineageSummary.totalLiteralReferences, 9758);
  assert.equal(register.fieldRegister.filter((field) => field.fieldLineageStatus === "NOT_INSPECTED_STATIC_LINEAGE").length, 749);
  assert.equal(register.fieldRegister.filter((field) => field.codeReferenceCount > 0).length, 357);
  assert.equal(register.fieldRegister.reduce((sum, field) => sum + field.codeReferenceCount, 0), 9758);
});

test("each field has valid QA placeholders and no inferred legal mapping", () => {
  const requiredPlaceholders = ["sourceApi", "sourceEvent", "producerCodePath", "consumerCodePath", "businessMeaning", "privacyClass", "legalPurpose", "legalBasisRef", "retentionRule", "transformRule", "destinationWorkbook", "destinationSheet", "destinationColumn"];
  for (const field of register.fieldRegister) {
    assert.ok(field.sourceCollection && field.sourceField && field.sourceType);
    if (field.sourceCollection === "RawSourceOutbox") {
      assert.equal(field.mappingStatus, "RETIRED_NO_EXPORT");
      assert.equal(field.disposition, "RETIRED_COLLECTION_NO_EXPORT");
    } else {
      assert.equal(field.mappingStatus, "INVENTORIED_NOT_MAPPED");
    }
    assert.equal(field.qaPlaceholderStatus, "QA_PENDING");
    for (const key of requiredPlaceholders) {
      assert.equal(typeof field.qaPlaceholders[key], "string", field.sourceCollection + "." + field.sourceField + " missing placeholder " + key);
      assert.match(field.qaPlaceholders[key], /^QA-/);
    }
    assert.equal(field.destinationColumn, null);
    assert.equal(field.legalBasis, "PENDING_TAX_LABOR_PRIVACY_REVIEW");
    assert.equal(field.transformation, "NONE_APPROVED");
  }
});

test("code references are bounded static evidence, never runtime acceptance", () => {
  const validRoles = new Set(["WRITE_OR_PROJECTION", "READ_OR_QUERY", "VALIDATION_OR_HOOK", "VALIDATION_AND_READ", "VALIDATION_AND_WRITE", "REFERENCE"]);
  for (const field of register.fieldRegister) {
    assert.ok(Array.isArray(field.codeReferences));
    assert.ok(field.codeReferences.length <= 12);
    for (const ref of field.codeReferences) {
      assert.ok(typeof ref.path === "string" && ref.path.startsWith("src/backend/"));
      assert.ok(Number.isInteger(ref.line) && ref.line > 0);
      assert.ok(validRoles.has(ref.role));
      assert.ok(typeof ref.excerpt === "string");
    }
  }
  assert.match(register.lineageSummary.method, /Static literal search/);
  assert.match(register.lineageSummary.method, /not AST/);
});
