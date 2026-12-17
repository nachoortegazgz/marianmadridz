import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

await import("./loader.mjs");

const {
  verifySharePointDriveItemParity,
} = await import("../exports/sharePointGraph.js");
const { hashSHA256Bytes } = await import("../securityEngine.js");
const {
  createRawSourceOutboxAdapter,
} = await import("../exports/rawSourceOutbox.js");
const {
  verifyRawSourceParityCore,
} = await import("../exports/exportService.web.js");

const SITE_ID = "marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba";
const DRIVE_ID = "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B";
const expected = "a".repeat(64);
const relativePath = "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12/order.json";
const item = {
  id: "sp-item-1",
  name: "order.json",
  file: { hashes: { sha256Hash: expected } },
  parentReference: { driveId: DRIVE_ID, id: "qa-folder-id" },
};

function parityDeps(overrides = {}) {
  const calls = [];
  return {
    calls,
    deps: {
      getCredentials: async () => ({ siteId: SITE_ID, driveId: DRIVE_ID }),
      token: "qa-token",
      resolveFolder: async (driveId, folderPath) => {
        assert.equal(driveId, DRIVE_ID);
        assert.equal(folderPath, relativePath.slice(0, relativePath.lastIndexOf("/")));
        return "qa-folder-id";
      },
      request: async (url, options) => {
        calls.push({ url, method: options.method });
        return {
          status: 200,
          ok: true,
          text: async () => JSON.stringify(item),
        };
      },
      ...overrides,
    },
  };
}

test("SharePoint item parity returns MATCHED from a GET-only metadata hash", async () => {
  const h = parityDeps();
  const result = await verifySharePointDriveItemParity({
    itemId: "sp-item-1", relativePath, expectedSha256: expected,
  }, h.deps);
  assert.equal(result.ok, true);
  assert.equal(result.matched, true);
  assert.equal(result.reason, "MATCHED");
  assert.equal(result.actualSha256, expected);
  assert.deepEqual(h.calls.map((call) => call.method), ["GET"]);
});

test("SharePoint item parity returns MISSING_IN_SHAREPOINT when the canonical folder is absent", async () => {
  const h = parityDeps({
    resolveFolder: async () => {
      const error = new Error("not provisioned");
      error.code = "RAW_GRAPH_TARGET_FOLDER_NOT_PROVISIONED";
      throw error;
    },
  });
  const result = await verifySharePointDriveItemParity({
    itemId: "sp-item-missing", relativePath, expectedSha256: expected,
  }, h.deps);
  assert.equal(result.ok, true);
  assert.equal(result.matched, false);
  assert.equal(result.reason, "MISSING_IN_SHAREPOINT");
  assert.equal(result.actualSha256, null);
});

test("SharePoint item parity returns SHA256_MISMATCH and hashes downloaded bytes when metadata hash is absent", async () => {
  const h = parityDeps({
    request: async () => ({
      status: 200, ok: true,
      text: async () => JSON.stringify({ ...item, file: { hashes: {} } }),
    }),
    downloadBytes: async () => new Uint8Array([1, 2, 3]),
    hashBytes: async () => "b".repeat(64),
  });
  const result = await verifySharePointDriveItemParity({
    itemId: "sp-item-1", relativePath, expectedSha256: expected,
  }, h.deps);
  assert.equal(result.ok, true);
  assert.equal(result.matched, false);
  assert.equal(result.reason, "SHA256_MISMATCH");
  assert.equal(result.actualSha256, "b".repeat(64));
});

test("SharePoint parity maps a Graph 404 while resolving any canonical folder segment to MISSING_IN_SHAREPOINT", async () => {
  const h = parityDeps({
    resolveFolder: undefined,
    request: async (url, options) => {
      assert.equal(options.method, "GET");
      if (url.endsWith("/root?$select=id")) {
        return { status: 200, ok: true, text: async () => JSON.stringify({ id: "root-qa" }) };
      }
      return { status: 404, ok: false, text: async () => JSON.stringify({ error: { code: "itemNotFound" } }) };
    },
  });
  delete h.deps.resolveFolder;
  const result = await verifySharePointDriveItemParity({
    itemId: "sp-item-not-yet-synced", relativePath, expectedSha256: expected,
  }, h.deps);
  assert.deepEqual({ ok: result.ok, matched: result.matched, reason: result.reason, actualSha256: result.actualSha256 }, {
    ok: true, matched: false, reason: "MISSING_IN_SHAREPOINT", actualSha256: null,
  });
});

test("SharePoint parity maps a file metadata 404 to MISSING_IN_SHAREPOINT", async () => {
  const h = parityDeps({
    request: async () => ({ status: 404, ok: false, text: async () => "{}" }),
  });
  const result = await verifySharePointDriveItemParity({
    itemId: "sp-item-not-found", relativePath, expectedSha256: expected,
  }, h.deps);
  assert.equal(result.ok, true);
  assert.equal(result.matched, false);
  assert.equal(result.reason, "MISSING_IN_SHAREPOINT");
  assert.equal(result.actualSha256, null);
});

test("SharePoint parity maps a content-download 404 to MISSING_IN_SHAREPOINT", async () => {
  const h = parityDeps({
    request: async (url) => url.endsWith("/content")
      ? { status: 404, ok: false, text: async () => "{}" }
       : { status: 200, ok: true, text: async () => JSON.stringify({ ...item, id: "sp-item-content-not-found", file: { hashes: {} } }) },
  });
  delete h.deps.downloadBytes;
  const result = await verifySharePointDriveItemParity({
    itemId: "sp-item-content-not-found", relativePath, expectedSha256: expected,
  }, h.deps);
  assert.equal(result.ok, true);
  assert.equal(result.matched, false);
  assert.equal(result.reason, "MISSING_IN_SHAREPOINT");
  assert.equal(result.actualSha256, null);
});

test("SharePoint parity hashes the exact downloaded bytes with SHA-256", async () => {
  const bytes = new Uint8Array([0, 1, 2, 127, 128, 255]);
  const expectedBytesHash = createHash("sha256").update(Buffer.from(bytes)).digest("hex");
  const h = parityDeps({
    request: async () => ({
      status: 200, ok: true,
      text: async () => JSON.stringify({ ...item, file: { hashes: {} } }),
    }),
    downloadBytes: async () => bytes,
    hashBytes: async (downloaded) => {
      assert.deepEqual([...downloaded], [...bytes]);
      return hashSHA256Bytes(downloaded);
    },
  });
  const result = await verifySharePointDriveItemParity({
    itemId: "sp-item-1", relativePath, expectedSha256: expectedBytesHash,
  }, h.deps);
  assert.equal(result.ok, true);
  assert.equal(result.matched, true);
  assert.equal(result.reason, "MATCHED");
  assert.equal(result.actualSha256, expectedBytesHash);
});

test("delivered receipt reader is read-only and clamps its limit to 25", async () => {
  let query;
  const adapter = createRawSourceOutboxAdapter({
    queryItemsFn: async (value) => {
      query = value;
      return { items: [{
        eventId: "evt-1", eventKey: "c".repeat(64), sourceDomain: "orders",
        environment: "synthetic-qa", relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12",
        fileName: "order.json", transportItemId: "sp-item-1", contentChecksum: expected,
        deliveredAt: new Date("2026-12-14T20:00:00.000Z"), serialized: "must-not-leak",
      }] };
    },
  });
  const rows = await adapter.listRecentDeliveredReceipts({ limit: 500 });
  assert.equal(query.limit, 25);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].itemId, "sp-item-1");
  assert.equal(Object.hasOwn(rows[0], "serialized"), false);
});

test("parity core alerts and deduplicates mismatches without exposing PII", async () => {
  const alerts = [];
  const result = await verifyRawSourceParityCore({ limit: 50 }, {
    traceId: "parity-test",
    listRecentDeliveredReceipts: async ({ limit }) => {
      assert.equal(limit, 25);
      return [
        { eventId: "evt-match", eventKey: "d".repeat(64), sourceDomain: "orders",
          relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12",
          fileName: "a.json", itemId: "item-a", contentChecksum: expected },
        { eventId: "evt-missing", eventKey: "e".repeat(64), sourceDomain: "payments",
          relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/2026/12",
          fileName: "b.json", itemId: "item-b", contentChecksum: expected },
        { eventId: "evt-mismatch", eventKey: "f".repeat(64), sourceDomain: "refunds",
          relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/2026/12",
          fileName: "c.json", itemId: "item-c", contentChecksum: expected },
      ];
    },
    verifyItem: async ({ itemId }) => itemId === "item-a"
      ? { ok: true, matched: true, reason: "MATCHED", actualSha256: expected, expectedSha256: expected }
      : itemId === "item-b"
        ? { ok: true, matched: false, reason: "MISSING_IN_SHAREPOINT", actualSha256: null, expectedSha256: expected }
        : { ok: true, matched: false, reason: "SHA256_MISMATCH", actualSha256: "b".repeat(64), expectedSha256: expected },
    notifyOperationalAlert: async (alert) => { alerts.push(alert); return { created: true }; },
  });
  assert.equal(result.checked, 3);
  assert.equal(result.matched, 1);
  assert.equal(result.mismatches, 2);
  assert.equal(alerts.length, 2);
  assert.ok(alerts.every((alert) => alert.alertType === "RAW_SOURCE_SHAREPOINT_PARITY_MISMATCH"));
  assert.deepEqual(alerts.map((alert) => alert.data.reason).sort(), ["MISSING_IN_SHAREPOINT", "SHA256_MISMATCH"]);
  assert.deepEqual(alerts.map((alert) => alert.dedupeKey).sort(), [
    "RAW_SOURCE_PARITY_" + "e".repeat(64),
    "RAW_SOURCE_PARITY_" + "f".repeat(64),
  ].sort());
  assert.deepEqual(Object.keys(alerts[0].data).sort(), ["eventId", "eventKey", "reason", "sourceDomain"].sort());
});

test("WebMethod exposes no dependency injection and enforces SiteMember, staff, manager and rate limit", async () => {
  const source = await readFile(new URL("../exports/exportService.web.js", import.meta.url), "utf8");
  const start = source.indexOf("export const verifyRawSourceParity = webMethod(");
  const end = source.indexOf("\n);", start);
  const method = source.slice(start, end);
  assert.match(method, /webMethod\(\s*Permissions\.SiteMember/);
  assert.match(method, /requireMarianStaffManager\(traceId\)/);
  assert.match(method, /rateLimiter\([\s\S]*?capa3\.verifyRawSourceParity/);
  assert.match(method, /verifyRawSourceParityCore\(payload, \{ traceId \}\)/);
  assert.doesNotMatch(method, /deps\s*=/);
  assert.match(source, /async function requireMarianStaffManager\(traceId\)[\s\S]*?requireStaffCollaboratorAccess\(traceId\)[\s\S]*?requireMarianManager\(traceId\)/);
});

test("SharePoint parity path and resource request contract remains GET-only", async () => {
  const source = await readFile(new URL("../exports/sharePointGraph.js", import.meta.url), "utf8");
  const verifier = source.slice(
    source.indexOf("export async function verifySharePointDriveItemParity"),
    source.indexOf("function encodePath", source.indexOf("export async function verifySharePointDriveItemParity"))
  );
  assert.match(verifier, /method:\s*"GET"/);
  assert.match(source, /String\(options\.method \|\| "GET"\)\.toUpperCase\(\) !== "GET"/);
  assert.match(source, /RAW_GRAPH_PARITY_READ_ONLY/);
  assert.doesNotMatch(verifier, /method:\s*"(?:POST|PUT|PATCH|DELETE)"/);
});
