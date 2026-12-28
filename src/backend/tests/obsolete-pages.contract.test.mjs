import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const obsoletePageFiles = [
  "Booking Calendar.y49k6.js",
  "Booking Calendar (1).n2f7v.js",
  "Service Page.i3c7l.js",
  "Service Page (1).c4h9g.js",
  "MUY PRONTO.ly4ej.js",
];

test("obsolete and duplicate Velo page stubs are absent", () => {
  const present = obsoletePageFiles.filter((file) =>
    existsSync(resolve(process.cwd(), "src", "pages", file)),
  );
  assert.deepEqual(present, [], `Obsolete page files remain: ${present.join(", ")}`);
});
