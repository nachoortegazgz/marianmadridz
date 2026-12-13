import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = await readFile(resolve(here, "..", "accountingLedger.js"), "utf8");
const start = source.indexOf("async function _acquireAccountingLedgerLock(");
const end = source.indexOf("\nasync function _assertAccountingLedgerLock", start);
const acquire = source.slice(start, end);

test("accounting ledger lock acquisition checks its deadline after every CAS contention path", () => {
  assert.ok(start >= 0, "lock acquisition function must exist");
  assert.ok(end > start, "lock assertion function must delimit acquisition");

  assert.match(
    acquire,
    /if \(!Array\.isArray\(claim\?\.updatedItemIds\)[\s\S]*?if \(Date\.now\(\) >= deadline\)[\s\S]*?ACCOUNTING_LEDGER_LOCK_BUSY[\s\S]*?continue;/,
    "a failed conditional takeover must terminate when the deadline has elapsed",
  );

  assert.match(
    acquire,
    /if \(_readPayload\(claimed\)\.lockOwnerId === ownerId[\s\S]*?if \(Date\.now\(\) >= deadline\)[\s\S]*?ACCOUNTING_LEDGER_LOCK_BUSY[\s\S]*?continue;/,
    "a lost ownership verification must terminate when the deadline has elapsed",
  );
});
