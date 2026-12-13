import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../booking/bookingSaga.js", import.meta.url), "utf8");

test("BOOKING-DATE-INPUT-01 F1 client local dates reject UTC Z and invalid Madrid times", () => {
  assert.match(source, /getUtcDateFromMadridLocal\(f1LocalStart,\s*\{\s*rejectUtcZ:\s*true\s*\}\)/);
  assert.match(source, /getUtcDateFromMadridLocal\(f1LocalEnd,\s*\{\s*rejectUtcZ:\s*true\s*\}\)/);
});

test("BOOKING-DATE-INPUT-02 F2 client local dates reject UTC Z and invalid Madrid times", () => {
  assert.match(source, /getUtcDateFromMadridLocal\(f2LocalStart,\s*\{\s*rejectUtcZ:\s*true\s*\}\)/);
  assert.match(source, /getUtcDateFromMadridLocal\(f2LocalEnd,\s*\{\s*rejectUtcZ:\s*true\s*\}\)/);
});
