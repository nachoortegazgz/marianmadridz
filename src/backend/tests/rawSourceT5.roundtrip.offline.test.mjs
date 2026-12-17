import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

await import("./loader.mjs");

const { writeRawSourceEventCore } = await import("../exports/rawSourceWriterCore.js");
const { uploadAndVerifyRawSourceArtifact, verifySharePointDriveItemParity } = await import("../exports/sharePointGraph.js");
const { verifyRawSourceParityCore } = await import("../exports/exportService.web.js");
const { resolveRawSourceMonthPath, getRawSourceRouteDomains } = await import("../exports/rawSharePointRouting.js");
const { hashSHA256Bytes } = await import("../securityEngine.js");

const SITE_ID = "marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba";
const DRIVE_ID = "b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B";
const GRAPH = "https://graph.microsoft.com/v1.0";
const sha256 = (value) => createHash("sha256").update(value, "utf8").digest("hex");

function response(status, body, bytes) {
  return {
    status,
    ok: status >= 200 && status < 300,
    async text() { return bytes ? new TextDecoder().decode(bytes) : (typeof body === "string" ? body : JSON.stringify(body ?? {})); },
    async arrayBuffer() { return bytes ? Uint8Array.from(bytes).buffer : new ArrayBuffer(0); },
  };
}

function graphHarness({ mismatch = false, missing = false } = {}) {
  const calls = [];
  const files = new Map();
  const folders = new Map([["root", { parentId: null, name: "root" }]]);
  let folderId = null;
  const provisionPath = (relativePath) => {
    const parts = String(relativePath).split("/").filter(Boolean);
    const pathSegments = [parts[0], "_QA_SINTETICO", ...parts.slice(1)];
    let parentId = "root";
    for (const name of pathSegments) {
      let id = [...folders.entries()].find(([, node]) =>
        node.parentId === parentId && node.name === name
      )?.[0];
      if (!id) {
        id = "folder-" + String(folders.size);
        folders.set(id, { parentId, name });
      }
      parentId = id;
    }
    folderId = parentId;
    return folderId;
  };
  const fetchFn = async (url, options = {}) => {
    const method = String(options.method || "GET").toUpperCase();
    calls.push({ url, method });
    if (url.includes("/oauth2/v2.0/token")) return response(200, { access_token: "mock-graph-token" });
    if (url.includes("/sites/") && url.includes("/drives?")) {
      return response(200, { value: [{ id: DRIVE_ID, name: "MarianMadrid_RegistroFiscal" }] });
    }
    if (url.endsWith("/root?$select=id")) return response(200, { id: "root" });
    if (url.includes("/children?")) {
      const match = url.match(/items\/([^/]+)\/children/);
      const parentId = decodeURIComponent(match?.[1] || "");
      const children = [...folders.entries()]
        .filter(([, node]) => node.parentId === parentId)
        .map(([id, node]) => ({ id, name: node.name, folder: {} }));
      return response(200, { value: children });
    }
    if (method === "PUT" && url.includes("/root:/")) {
      const id = "graph-item-t5-001";
      const uploadedPath = url.split("/root:/")[1]?.split(":/content")[0] || "";
      const fileName = decodeURIComponent(uploadedPath.split("/").at(-1) || "");
      const parentReference = { driveId: DRIVE_ID, id: folderId };
      files.set(id, { bytes: new TextEncoder().encode(String(options.body)), fileName, parentReference });
      return response(201, { id, name: fileName, webUrl: "https://sharepoint.invalid/item/" + id, parentReference });
    }
    if (url.endsWith("/content")) {
      const id = decodeURIComponent(url.split("/").at(-2));
      const file = files.get(id);
      if (!file || missing) return response(404, {});
      const bytes = mismatch ? new TextEncoder().encode("corrupted-readback") : file.bytes;
      return response(200, "", bytes);
    }
    if (url.includes("/items/") && method === "GET") {
      const id = decodeURIComponent(url.split("/").at(-1).split("?")[0]);
      const file = files.get(id);
      if (!file || missing) return response(404, {});
      return response(200, {
        id, name: file.fileName, file: { hashes: {} }, parentReference: file.parentReference,
      });
    }
    return response(404, { error: { code: "itemNotFound" } });
  };
  return { calls, files, get folderId() { return folderId; }, provisionPath, fetchFn };
}

function makeOutbox() {
  const events = [];
  const receipts = [];
  return {
    events, receipts,
    async reserveEvent(record) {
      events.push({ ...record, recordType: "RAW_SOURCE_EVENT", status: "PENDING" });
      return { created: true, item: events.at(-1) };
    },
    async markDelivered(record) {
      const receipt = Object.freeze({
        _id: "receipt-" + record.eventKey,
        recordType: "RAW_SOURCE_DELIVERY_RECEIPT",
        eventKey: record.eventKey,
        eventId: record.eventId,
        environment: record.environment,
        relativePath: record.relativePath,
        fileName: record.fileName,
        contentChecksum: record.contentChecksum,
        transportItemId: record.transport.itemId,
        deliveryStatus: "DELIVERED",
        status: "DELIVERED",
      });
      receipts.push(receipt);
      return receipt;
    },
  };
}

function transportDeps(harness, { readOnly = false } = {}) {
  return {
    fetchFn: harness.fetchFn,
    getSecret: async (name) => ({
      MM_GRAPH_TENANT_ID: "tenant-id",
      MM_GRAPH_CLIENT_ID: "app-id",
      MM_GRAPH_CLIENT_SECRET: "test-secret",
      MM_GRAPH_SITE_ID: SITE_ID,
      MM_GRAPH_DRIVE_ID: DRIVE_ID,
      MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY: "true",
    })[name],
    isReadOnly: async () => readOnly,
  };
}

test("T5 unified synthetic RAW -> Graph create-only -> parity SHA-256 read-back -> immutable DELIVERED receipt", async () => {
  const harness = graphHarness();
  const outbox = makeOutbox();
  let parityResult;
  const result = await writeRawSourceEventCore({
    schemaVersion: "1.0.0",
    eventId: "t5-order-roundtrip-001",
    eventType: "ORDER_CREATED",
    sourceSystem: "WIX_ECOMMERCE",
    sourceDomain: "orders",
    sourceRecordId: "t5-order-roundtrip-001",
    occurredAt: "2026-12-15T10:00:00.000Z",
    environment: "synthetic-qa",
    rawPayload: { orderId: "t5-order-roundtrip-001", synthetic: true },
  }, {
    outbox,
    transport: async (artifact) => {
      // The offline Graph fixture provisions only the exact synthetic route emitted by the canonical router.
      harness.provisionPath(artifact.relativePath);
      const uploaded = await uploadAndVerifyRawSourceArtifact(artifact, transportDeps(harness));
      parityResult = await verifySharePointDriveItemParity({
        itemId: uploaded.itemId,
        relativePath: artifact.relativePath + "/" + artifact.fileName,
        expectedSha256: artifact.contentChecksum,
      }, {
        getCredentials: async () => ({ siteId: SITE_ID, driveId: DRIVE_ID }),
        token: "mock-graph-token",
        resolveFolder: async (driveId, folderPath) => {
          assert.equal(driveId, DRIVE_ID);
          assert.match(folderPath, /_QA_SINTETICO/);
          return harness.folderId;
        },
        getItem: async (itemId) => {
          const file = harness.files.get(itemId);
          return file ? {
            id: itemId, name: file.fileName, file: { hashes: {} },
            parentReference: file.parentReference,
          } : null;
        },
        downloadBytes: async (itemId) => harness.files.get(itemId)?.bytes || null,
        hashBytes: hashSHA256Bytes,
      });
      return { ...uploaded, readBackVerified: parityResult.matched === true };
    },
  });

  assert.equal(outbox.events[0].environment, "synthetic-qa");
  assert.equal(result.status, "DELIVERED", JSON.stringify(result));
  assert.equal(result.readBackVerified, true);
  assert.equal(parityResult.reason, "MATCHED");
  assert.equal(parityResult.matched, true);
  assert.equal(outbox.receipts.length, 1);
  assert.equal(outbox.receipts[0].recordType, "RAW_SOURCE_DELIVERY_RECEIPT");
  assert.equal(outbox.receipts[0].deliveryStatus, "DELIVERED");
  assert.equal(Object.isFrozen(outbox.receipts[0]), true);
  assert.ok(harness.calls.some((call) => call.method === "PUT" && call.url.includes("conflictBehavior=fail")));
  assert.ok(harness.calls.filter((call) => call.method === "GET").length >= 5);
});

test("T5 canonical router exposes all ten domains and maps them below the isolated QA root", () => {
  const expectedDomains = [
    "bookings", "orders", "payments", "tpv", "cash",
    "invoices", "refunds", "inventory", "labor", "documents",
  ];
  const expectedPrefixes = {
    bookings: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/",
    orders: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/",
    payments: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/",
    tpv: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV/",
    cash: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/",
    invoices: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/",
    refunds: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/",
    inventory: "06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/",
    labor: "07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/2026/Registros_Horarios_Mensuales/",
    documents: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/",
  };
  const domains = getRawSourceRouteDomains();
  assert.deepEqual(domains, expectedDomains);
  const routes = Object.fromEntries(domains.map((sourceDomain) => [sourceDomain,
    resolveRawSourceMonthPath({
      sourceDomain, occurredAt: "2026-12-15T10:00:00.000Z",
    }),
  ]));
  for (const domain of expectedDomains) {
    assert.ok(routes[domain].startsWith(expectedPrefixes[domain]), domain + ": " + routes[domain]);
    if (domain === "labor") {
      assert.match(routes[domain], /\\/2026\\/Registros_Horarios_Mensuales\\/12$/);
    } else {
      assert.match(routes[domain], /\\/2026\\/12$/);
    }
  }
  for (const path of Object.values(routes)) {
    assert.ok(
      path.startsWith("08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/") ||
      path.startsWith("06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/") ||
      path.startsWith("07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/")
    );
  }
});

test("T5 checksum divergence and missing item emit deduplicated ControlOperativo alerts without throwing", async () => {
  const alerts = [];
  const receipts = [
    { eventId: "t5-mismatch", eventKey: "a".repeat(64), sourceDomain: "orders",
      relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12",
      fileName: "mismatch.json", itemId: "item-mismatch", contentChecksum: "b".repeat(64) },
    { eventId: "t5-missing", eventKey: "c".repeat(64), sourceDomain: "payments",
      relativePath: "08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/2026/12",
      fileName: "missing.json", itemId: "item-missing", contentChecksum: "d".repeat(64) },
  ];
  const result = await verifyRawSourceParityCore({}, {
    traceId: "t5-alerts",
    listRecentDeliveredReceipts: async () => receipts,
    verifyItem: async ({ itemId }) => itemId === "item-mismatch"
      ? { ok: true, matched: false, reason: "SHA256_MISMATCH", actualSha256: "e".repeat(64), expectedSha256: "b".repeat(64) }
      : { ok: true, matched: false, reason: "MISSING_IN_SHAREPOINT", actualSha256: null, expectedSha256: "d".repeat(64) },
    notifyOperationalAlert: async (alert) => { alerts.push(alert); return { created: true }; },
  });
  assert.equal(result.checked, 2);
  assert.equal(result.mismatches, 2);
  assert.deepEqual(alerts.map((alert) => alert.data.reason).sort(), ["MISSING_IN_SHAREPOINT", "SHA256_MISMATCH"]);
  assert.ok(alerts.every((alert) => alert.alertType === "RAW_SOURCE_SHAREPOINT_PARITY_MISMATCH"));
  assert.equal(alerts.length, 2);
});
