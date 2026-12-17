import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const controller = await readFile(join(root, "src", "pages", "ZONA MARIAN.gn7mx.js"), "utf8");
const widget = await readFile(join(root, "#htmlAdmin.txt"), "utf8");

test("Zona Marian exposes the protected read-only RAW parity WebMethod through the authenticated bridge", () => {
  assert.match(controller, /verifyRawSourceParity/);
  assert.match(controller, /RAW_PARITY:\s*\(\{ payload \}\) => verifyRawSourceParity\(\{ limit: payload\?\.limit \?\? 25 \}\)/);
  assert.match(controller, /requireBridgeId:\s*true/);
  assert.match(controller, /requireNonce:\s*true/);
  assert.match(controller, /"RAW_PARITY"/);
});

test("htmlAdmin provides an explicit parity audit action and response without weakening bridge v1", () => {
  assert.match(widget, /id="btnRawParity"/);
  assert.match(widget, /RAW_PARITY:'RAW_PARITY', RAW_PARITY_RES:'RAW_PARITY_RES'/);
  assert.match(widget, /send\(MESSAGE_TYPES\.RAW_PARITY, \{ limit: 25 \}\)/);
  assert.match(widget, /case 'RAW_PARITY_RES'/);
  assert.match(widget, /version:\s*1/);
  assert.match(widget, /nonce:\s*HANDSHAKE_NONCE/);
  assert.match(widget, /bridgeId \? \{ bridgeId \} : \{\}/);
  assert.match(widget, /msg\.version !== 1/);
  assert.match(widget, /context\.nonce !== HANDSHAKE_NONCE/);
  assert.match(widget, /msg\.bridgeId \|\| ''\) !== bridgeId/);
});
