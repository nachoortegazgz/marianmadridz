import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildRawSourceEnvelope } from "../rawSource/rawEnvelope.js";

// Pista B / Punto 1 y 3 del plan de integracion raw-source -> SharePoint.
// Punto 1: JSON Schema versionado por dominio, derivado exclusivamente de
// contratos ya aprobados (RAW-SOURCE-EVENT-CONTRACTS.md #3) y del sobre v1
// ya integrado (PR #1223). No fabrica campos internos de rawPayload por
// dominio: ese trabajo sigue PENDIENTE hasta capturar fixtures autenticos
// (RAW-SOURCE-PRODUCER-CONTRACTS-READINESS.md gate 6).
// Punto 3: pruebas de round-trip/no-transformacion sobre esos contratos.

const here = dirname(fileURLToPath(import.meta.url));
const schemasDir = join(here, "..", "schemas");
const rawEnvelopeSource = readFileSync(join(here, "..", "rawSource", "rawEnvelope.js"), "utf8");

const baseSchema = JSON.parse(readFileSync(join(schemasDir, "raw-source-envelope-1.0.0.schema.json"), "utf8"));

// Universo aprobado de dominios y de sourceSystem documentados en el sobre
// comun (RAW-SOURCE-EVENT-CONTRACTS.md #2). Un valor fuera de este universo
// no puede aparecer en ningun schema de dominio sin actualizar conscientemente
// esta lista y el documento que la respalda.
const APPROVED_DOMAINS = Object.freeze([
  "bookings", "orders", "payments", "tpv", "cash",
  "invoices", "refunds", "inventory", "labor", "documents",
]);
const APPROVED_SOURCE_SYSTEMS = Object.freeze([
  "WIX_BOOKINGS_V2", "WIX_ECOMMERCE", "WIX_STORES", "WIX_PAYMENTS", "WIX_CASHIER",
  "MARIAN_TPV", "MARIAN_CASH", "MARIAN_LABOR",
]);

// Dominios cuya fuente primaria documentada no fija todavia un identificador
// de sourceSystem unico (facturas: "Wix Invoices o writer fiscal validado";
// documentos: "sistema de origen" generico) -> no deben restringir sourceSystem.
const DOMAINS_WITHOUT_SOURCE_SYSTEM_LOCK = new Set(["invoices", "documents"]);

function loadDomainSchema(domain) {
  const path = join(schemasDir, "raw-source", domain + "-envelope-1.0.0.schema.json");
  return JSON.parse(readFileSync(path, "utf8"));
}

test("base envelope schema declares exactly the ten approved domains", () => {
  assert.deepEqual(baseSchema.properties.sourceDomain.enum, APPROVED_DOMAINS);
});

for (const domain of APPROVED_DOMAINS) {
  test("domain schema [" + domain + "] extends the base envelope by reference, not by copy", () => {
    const schema = loadDomainSchema(domain);
    assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
    assert.equal(schema.$id, "urn:marianmadrid:raw-source-envelope:" + domain + ":1.0.0");
    assert.equal(Array.isArray(schema.allOf), true);
    assert.equal(schema.allOf[0].$ref, baseSchema.$id, "must reference the base envelope by its stable URN, never duplicate its fields");
    assert.equal(schema.allOf[1].properties.sourceDomain.const, domain);
  });

  test("domain schema [" + domain + "] never restricts eventType to an enum (must preserve the real source value)", () => {
    const schema = loadDomainSchema(domain);
    const lockedProps = schema.allOf[1].properties;
    assert.equal(lockedProps.eventType, undefined, "eventType must stay unconstrained; renaming source values is forbidden by RAW-SOURCE-EVENT-CONTRACTS.md #1");
  });

  test("domain schema [" + domain + "] only declares sourceSystem values from the approved universe, or leaves it open where undocumented", () => {
    const schema = loadDomainSchema(domain);
    const sourceSystemConstraint = schema.allOf[1].properties.sourceSystem;
    if (DOMAINS_WITHOUT_SOURCE_SYSTEM_LOCK.has(domain)) {
      assert.equal(sourceSystemConstraint, undefined, "invoices/documents have no single confirmed sourceSystem yet; do not fabricate one");
      return;
    }
    assert.ok(Array.isArray(sourceSystemConstraint?.enum) && sourceSystemConstraint.enum.length > 0);
    for (const value of sourceSystemConstraint.enum) {
      assert.ok(APPROVED_SOURCE_SYSTEMS.includes(value), "sourceSystem value " + value + " is not in the approved universe");
    }
  });

  test("domain schema [" + domain + "] carries a $comment documenting target event families as objective, not confirmed availability", () => {
    const schema = loadDomainSchema(domain);
    assert.ok(typeof schema.$comment === "string" && schema.$comment.length > 0);
    assert.match(schema.$comment, /objetivo/i);
  });

  test("domain schema [" + domain + "] never embeds fiscal/accounting computation fields (contract stays envelope-only)", () => {
    const schema = loadDomainSchema(domain);
    const serialized = JSON.stringify(schema);
    for (const forbidden of ["taxAmount", "totalAmount", "cuentaContable", "tipoImpositivo", "huella", "digitalSignature", "verificationQR"]) {
      assert.equal(serialized.includes(forbidden), false, "domain schema must not declare fiscal computation field: " + forbidden);
    }
  });
}

test("TPV sale no longer emits a legacy RAW event; native transaction and cash ledger remain", () => {
  const source = readFileSync(join(here, "..", "tpv", "tpvVentas.web.js"), "utf8");
  assert.doesNotMatch(source, /dispatchRawSourceBestEffort|buildRawSourceEventKey|sourceSystem:\\s*["']MARIAN_TPV["']/);
  assert.match(source, /insertItem\\(\\s*BUSINESS_COLLECTIONS\\.TRANSACCIONES_TPV/);
  assert.match(source, /insertTpvEvent\\(/);
});

test("Z close no longer emits legacy RAW; native Ticket Z, close projection and audit remain", () => {
  const source = readFileSync(join(here, "..", "tpv", "tpvCierres.web.js"), "utf8");
  assert.doesNotMatch(source, /dispatchRawSourceBestEffort|buildRawSourceEventKey|sourceSystem:\\s*["']MARIAN_CASH["']/);
  assert.match(source, /insertTpvEvent\\(TPV_COLLECTIONS\\.TICKET_Z/);
  assert.match(source, /await persistTpvSessionClose\\(/);
  assert.match(source, /await appendTpvAudit\\(/);
});

test("payments and refunds schemas accept the confirmed Wix Cashier source system", () => {
  for (const domain of ["payments", "refunds"]) {
    const schema = loadDomainSchema(domain);
    assert.ok(schema.allOf[1].properties.sourceSystem.enum.includes("WIX_CASHIER"));
  }
});

test("round-trip: building an envelope per domain preserves rawPayload reference, types, nulls and absent keys", () => {
  // Fixtures aqui son estructurales y sinteticos (environment: synthetic-qa),
  // para probar el contrato de transporte unicamente. No son payloads
  // autenticos capturados de Wix Runtime (esos siguen PENDIENTE, ver
  // RAW-SOURCE-PRODUCER-CONTRACTS-READINESS.md gate 6) y no deben
  // presentarse ni reutilizarse como tales.
  const fixtures = {
    bookings: { bookingId: "booking-synthetic-1", status: "CONFIRMED", nested: { slotStart: "2026-12-20T10:00:00+01:00" }, cancellationReason: null },
    orders: { orderId: "order-synthetic-1", lineItems: [{ sku: "SVC-1", quantity: 1 }], note: null },
    payments: { paymentId: "payment-synthetic-1", amount: "45.0000", currency: "EUR", capturedAt: null },
    tpv: { saleId: "sale-synthetic-1", paymentSelection: [{ method: "CASH", amount: "45.0000" }] },
    cash: { movementId: "movement-synthetic-1", sequenceNumber: 7, cashDelta: "45.0000" },
    invoices: { invoiceId: "invoice-synthetic-1", series: "F2", voidedAt: null },
    refunds: { refundId: "refund-synthetic-1", orderId: "order-synthetic-1", amount: "10.0000" },
    inventory: { inventoryItemId: "item-synthetic-1", variantId: "variant-1", quantity: 3 },
    labor: { laborRecordId: "labor-synthetic-1", clockEventType: "CLOCK_IN", signature: null },
    documents: { documentId: "document-synthetic-1", fileName: "albaran-synthetic.pdf", sizeBytes: 1024 },
  };

  const representativeSourceSystem = {
    bookings: "WIX_BOOKINGS_V2",
    orders: "WIX_ECOMMERCE",
    payments: "WIX_PAYMENTS",
    tpv: "MARIAN_TPV",
    cash: "MARIAN_CASH",
    invoices: "WIX_ECOMMERCE", // documented as "Wix Invoices o writer fiscal validado"; unconstrained by schema, this is only an illustrative value
    refunds: "WIX_ECOMMERCE",
    inventory: "WIX_STORES",
    labor: "MARIAN_LABOR",
    documents: "MARIAN_LABOR", // documented as generic "sistema de origen"; unconstrained by schema, this is only an illustrative value
  };

  for (const domain of APPROVED_DOMAINS) {
    const rawPayload = fixtures[domain];
    assert.ok(rawPayload, "missing structural fixture for domain " + domain);
    const envelope = buildRawSourceEnvelope({
      eventId: "synthetic-event-" + domain,
      eventType: "SYNTHETIC_CONTRACT_FIXTURE",
      sourceSystem: representativeSourceSystem[domain],
      sourceDomain: domain,
      sourceRecordId: "record-" + domain,
      occurredAt: "2026-12-13T00:00:00.000Z", // deterministic synthetic fixture timestamp; not a Wix Runtime capture
      rawPayload,
      environment: "synthetic-qa",
    });

    // La misma referencia de objeto se conserva; no se clona ni se proyecta.
    assert.equal(envelope.rawPayload, rawPayload);
    // Round-trip JSON preserva tipos, null y claves ausentes exactamente.
    const roundTripped = JSON.parse(JSON.stringify(envelope.rawPayload));
    assert.deepEqual(roundTripped, rawPayload);
    for (const key of Object.keys(rawPayload)) {
      assert.equal(Object.hasOwn(roundTripped, key), Object.hasOwn(rawPayload, key));
    }
    assert.equal(envelope.sourceDomain, domain);
    assert.equal(envelope.environment, "synthetic-qa");

    // Cruce explicito contrato<->fixture: el sourceSystem usado debe ser
    // aceptado por el schema de dominio cuando este lo restringe.
    const domainSchema = loadDomainSchema(domain);
    const sourceSystemConstraint = domainSchema.allOf[1].properties.sourceSystem;
    if (sourceSystemConstraint) {
      assert.ok(sourceSystemConstraint.enum.includes(envelope.sourceSystem), "fixture sourceSystem must satisfy the domain schema it claims to validate against");
    }
    assert.equal(domainSchema.allOf[1].properties.sourceDomain.const, envelope.sourceDomain);
  }
});

test("no-transformation gate: the envelope module never references fiscal aggregation, normalization or classification code", () => {
  // Gate explicito de RAW-SOURCE-REPOSITORY-ACTION-PLAN.md: "el capturador
  // raw no llama a fiscalAggregator, normalizeRecord, normalizeSummary ni
  // genera totales/clasificaciones". No existe todavia un capturador/writer
  // (eso es Punto 2, fuera de alcance de esta entrega); esta prueba fija el
  // gate sobre el unico modulo de contrato existente hoy, para que no pueda
  // introducirse una dependencia fiscal sin que el test falle primero.
  const forbiddenIdentifiers = [
    "fiscalAggregator", "normalizeRecord", "normalizeSummary",
    "hashChain", "computeAeatAltaHash", "computeAeatAnulacionHash",
    "registrarEventoEconomico", "buildEventLogFiscalChainPayload",
  ];
  for (const identifier of forbiddenIdentifiers) {
    assert.equal(rawEnvelopeSource.includes(identifier), false, "rawEnvelope.js must not reference " + identifier);
  }
  const forbiddenImportSources = [
    "backend/fiscalAggregator", "backend/eventLog", "backend/cajas.web",
    "backend/accountingLedger", "backend/aeatHash", "backend/fiscalHashPayload",
  ];
  const importLines = rawEnvelopeSource.match(/from\s+["'][^"']+["']/g) || [];
  for (const line of importLines) {
    for (const forbiddenSource of forbiddenImportSources) {
      assert.equal(line.includes(forbiddenSource), false, "rawEnvelope.js must not import from " + forbiddenSource + " (found: " + line + ")");
    }
  }
  // El modulo de contrato no debe tener ninguna importacion externa: es un
  // helper puro de validacion/forma, consistente con su propio comentario
  // de cabecera ("no projection, normalization, calculation ... or I/O").
  assert.equal(importLines.length, 0, "rawEnvelope.js is documented as import-free; an import here is itself a regression signal");
});

test("no-transformation gate: domain schemas carry zero JavaScript, only declarative JSON Schema", () => {
  for (const domain of APPROVED_DOMAINS) {
    const path = join(schemasDir, "raw-source", domain + "-envelope-1.0.0.schema.json");
    const text = readFileSync(path, "utf8");
    assert.doesNotThrow(() => JSON.parse(text), domain + " schema must be pure JSON, not a JS module");
  }
});


test("live RAW producers use sourceSystem identifiers declared by their domain schemas", () => {
  const producers = [
    { domain: "bookings", path: "../booking/bookingSaga.js", sourceSystem: "WIX_BOOKINGS_V2" },
    { domain: "bookings", path: "../exports/rawBookingLifecycle.js", sourceSystem: "WIX_BOOKINGS_V2" },
    { domain: "orders", path: "../exports/rawSourceEcomProducers.js", sourceSystem: "WIX_ECOMMERCE" },
    { domain: "payments", path: "../exports/rawSourceEcomProducers.js", sourceSystem: "WIX_ECOMMERCE" },
    { domain: "refunds", path: "../exports/rawSourceEcomProducers.js", sourceSystem: "WIX_ECOMMERCE" },
    { domain: "labor", path: "../horario.web.js", sourceSystem: "MARIAN_LABOR" },
  ];
  for (const producer of producers) {
    const source = readFileSync(join(here, producer.path), "utf8");
    const schema = loadDomainSchema(producer.domain);
    const allowed = schema.allOf[1].properties.sourceSystem?.enum;
    assert.ok(Array.isArray(allowed), producer.domain + " schema must constrain this known producer");
    assert.ok(allowed.includes(producer.sourceSystem), producer.sourceSystem + " must be allowed by " + producer.domain);
    assert.match(
      source,
      new RegExp("sourceSystem\\s*:\\s*['\"]" + producer.sourceSystem + "['\"]"),
      producer.path + " must write canonical sourceSystem " + producer.sourceSystem
    );
  }
});
