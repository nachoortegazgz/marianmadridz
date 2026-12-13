import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { hashSHA256Bytes } from "../securityEngine.js";

test("SHA-256 hashes the original binary bytes without text conversion", async () => {
    const bytes = new Uint8Array([0, 255, 1, 128, 10, 13, 0, 42]);
    const expected = createHash("sha256").update(bytes).digest("hex");
    assert.equal(await hashSHA256Bytes(bytes), expected);
    assert.equal(await hashSHA256Bytes(bytes.buffer), expected);
});

test("binary SHA-256 rejects unsupported and empty inputs", async () => {
    await assert.rejects(hashSHA256Bytes("not-bytes"), /HASH_BYTES_INPUT_REQUIRED/);
    await assert.rejects(hashSHA256Bytes(new Uint8Array(0)), /HASH_INPUT_REQUIRED/);
});
