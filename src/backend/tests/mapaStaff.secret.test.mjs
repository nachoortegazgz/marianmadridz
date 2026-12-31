import test from "node:test";
import assert from "node:assert/strict";
import {
  createMapaStaffReader,
  findMapaStaffRecord,
} from "backend/secretAccess";

test("MAPA-SECRET-01 reads exported collection JSON arrays and freezes the result", async () => {
  const reader = createMapaStaffReader({
    readSecret: async (name) => {
      assert.equal(name, "MAPA_STAFF");
      return JSON.stringify([
        { _id: "staff-1", recordType: "STAFF", taxId: "X123" },
        { id: "third-1", data: { recordType: "TERCERO", taxId: "B123", legalName: "Proveedor" } },
      ]);
    },
    ttlMs: 1000,
  });
  const rows = await reader("test");
  assert.equal(rows.length, 2);
  assert.equal(rows[1]._id, "third-1");
  assert.equal(rows[1].taxId, "B123");
  assert.equal(Object.isFrozen(rows), true);
  assert.equal(Object.isFrozen(rows[0]), true);
});

test("MAPA-SECRET-02 accepts Wix dataItems export envelopes", async () => {
  const reader = createMapaStaffReader({
    readSecret: async () => JSON.stringify({
      dataItems: [{ id: "third-2", data: { recordType: "TERCERO", taxId: "C456" } }],
    }),
  });
  const rows = await reader();
  assert.equal(rows[0]._id, "third-2");
  assert.equal(rows[0].recordType, "TERCERO");
});

test("MAPA-SECRET-03 fails closed for invalid JSON, unsupported shapes and invalid records", async () => {
  const invalidJson = createMapaStaffReader({ readSecret: async () => "{broken" });
  await assert.rejects(invalidJson(), { code: "MAPA_STAFF_SECRET_JSON_INVALID" });

  const invalidShape = createMapaStaffReader({ readSecret: async () => JSON.stringify({ collection: [] }) });
  await assert.rejects(invalidShape(), { code: "MAPA_STAFF_SECRET_SHAPE_INVALID" });

  const emptySnapshot = createMapaStaffReader({ readSecret: async () => "[]" });
  await assert.rejects(emptySnapshot(), { code: "MAPA_STAFF_SECRET_SHAPE_INVALID" });

  const invalidRecord = createMapaStaffReader({ readSecret: async () => JSON.stringify([{ recordType: "UNKNOWN" }]) });
  await assert.rejects(invalidRecord(), { code: "MAPA_STAFF_SECRET_RECORD_TYPE_INVALID" });
});

test("MAPA-SECRET-04 rejects duplicate TERCERO tax identifiers", async () => {
  const reader = createMapaStaffReader({
    readSecret: async () => JSON.stringify([
      { _id: "one", recordType: "TERCERO", taxId: "B123" },
      { _id: "two", recordType: "TERCERO", taxId: " b123 " },
    ]),
  });
  await assert.rejects(reader(), { code: "MAPA_STAFF_SECRET_DUPLICATE_TERCERO" });
});

test("MAPA-SECRET-05 caches only successful secret reads for the configured TTL", async () => {
  let now = 100;
  let reads = 0;
  const reader = createMapaStaffReader({
    readSecret: async () => {
      reads += 1;
      return JSON.stringify([{ _id: "one", recordType: "TERCERO", taxId: "B123" }]);
    },
    now: () => now,
    ttlMs: 50,
  });
  await reader();
  await reader();
  assert.equal(reads, 1);
  now = 151;
  await reader();
  assert.equal(reads, 2);
});

test("MAPA-SECRET-06 findMapaStaffRecord resolves a TERCERO by normalized tax ID from the secret", async () => {
  const state = globalThis.__mmSecretsState || (globalThis.__mmSecretsState = { _map: {}, _default: "" });
  state._map.MAPA_STAFF = JSON.stringify([
    { _id: "third-3", recordType: "TERCERO", taxId: "b789", legalName: "Tercero" },
  ]);
  const found = await findMapaStaffRecord({ recordType: "tercero", taxId: " B789 " }, "test");
  assert.equal(found._id, "third-3");
  delete state._map.MAPA_STAFF;
});
