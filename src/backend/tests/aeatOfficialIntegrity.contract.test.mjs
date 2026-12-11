import test from "node:test";
import assert from "node:assert/strict";
import { AEAT_SCHEMA_BUNDLE_SHA256 } from "../aeatSchemaRegistry.js";
import { AEAT_HASH_SPEC_VERSION, computeAeatAltaHash } from "../aeatHash.js";

test("AEAT-INTEGRITY-01 pins the official schema bundle digest", () => {
  assert.equal(AEAT_SCHEMA_BUNDLE_SHA256, "56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512");
});
test("AEAT-INTEGRITY-02 pins AEAT hash v0.1.2 official golden vector", () => {
  assert.equal(AEAT_HASH_SPEC_VERSION, "0.1.2");
  assert.equal(computeAeatAltaHash({
    issuerTaxId:"89890001K", invoiceNumber:"12345678/G33", issueDate:"01-01-2024",
    invoiceType:"F1", totalTax:"12.35", totalAmount:"123.45", previousHash:"",
    isFirstRecord:true, generatedAt:"2024-01-01T19:20:30+01:00"
  }), "3C464DAF61ACB827C65FDA19F352A4E3BDC2C640E9E9FC4CC058073F38F12F60");
});
