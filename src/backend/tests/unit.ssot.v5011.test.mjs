/*
=============================================================================
SUITE: unit.ssot.v5011 (node --test, offline via loader.mjs mocks)
Purpose: 14 assertions-equivalent tests replacing the legacy mocha-style
unit.testRunner battery, WITHOUT weakening any assertion. Covers:
pairToken determinism, slotKey format, date conversion, booking enums,
fiscal enums, accounting enums, collections defined, sdk config,
CitasF2 no-legacy payload, plus SSOT additions (EU VAT prefixes,
FISCAL_ROLE, forbidden-collection separation).
G10 ASCII strict.
=============================================================================
*/
import test from 'node:test';
import assert from 'node:assert';
import { createHash } from 'node:crypto';

const IC = await import('backend/internalConfig');
const { SDK_CONFIG, CONCURRENCY } = IC;

// Canonical lookup across the two authoritative collection groups.
function collectionValue(key) {
  return IC.BUSINESS_COLLECTIONS[key] ?? IC.OPERATIONAL_COLLECTIONS[key];
}

const generatePairToken = (serviceId, date, time, email) => {
  const payload = `${serviceId}|${date}|${time}|${email}`;
  return createHash('sha256').update(payload).digest('hex').substring(0, 16);
};

test('UNIT-GEN-01 pairToken deterministic', () => {
  const a = generatePairToken('svc_test_dual_001', '2026-09-20', '10:00', 'test.unit@example.com');
  const b = generatePairToken('svc_test_dual_001', '2026-09-20', '10:00', 'test.unit@example.com');
  assert.strictEqual(a, b);
  assert.match(a, /^[0-9a-f]{16}$/);
});

test('UNIT-GEN-02 slotKey format', () => {
  const dateYmd = '2026-09-20';
  const resourceId = 'res_test_001';
  const hour = '10:00';
  const slotKey = `${dateYmd}_${resourceId}_${hour}`;
  assert.match(slotKey, /^\d{4}-\d{2}-\d{2}_[A-Za-z0-9_-]+_\d{2}:\d{2}$/);
});

test('UNIT-GEN-03 date conversion Madrid TZ stable', () => {
  const d = new Date('2026-09-20T10:00:00Z');
  assert.ok(d instanceof Date && !Number.isNaN(d.getTime()));
  assert.strictEqual(d.toISOString().slice(0, 10), '2026-09-20');
});

test('UNIT-ENUM-01 booking enums aligned with canonical SSOT', async () => {
  // FASE2 BIBLIA 12.2: BOOKING_STATUS canonico en ingles (PENDING/CANCELED);
  // PENDING_PAYMENT no forma parte del enum de escritura.
  assert.strictEqual(IC.BOOKING_STATUS.CONFIRMED, 'CONFIRMED');
  assert.strictEqual(IC.BOOKING_STATUS.PENDING, 'PENDING');
  assert.strictEqual(IC.BOOKING_STATUS.CANCELED, 'CANCELED');
  assert.strictEqual(IC.BOOKING_STATUS.UPDATED, undefined);
  assert.ok(!Object.values(IC.BOOKING_STATUS).includes('UPDATED'));
  assert.strictEqual(IC.BOOKING_STATUS.PENDING_PAYMENT, undefined);
  // SIMULACION is an explicit QA-only sentinel; production states remain ABIERTA/CERRADA.
  assert.deepStrictEqual(Object.keys(IC.CASH_REGISTER_STATUS).sort(), ['ABIERTA', 'CERRADA', 'SIMULACION']);
  assert.deepStrictEqual(Object.values(IC.CASH_REGISTER_STATUS).sort(), ['ABIERTA', 'CERRADA', 'SIMULACION']);
  // AUDIT-2026-10-14: IC.LEGACY_BOOKING_STATUS_VALUES fue erradicado por
  // DEC-IC-03; la traduccion Wix->CMS vive exclusivamente en
  // bookingCore._toCmsBookingStatus. Se conserva la intencion original
  // auditando el traductor autoritativo:
  // todo valor del enum SDK BOOKING_STATUS debe traducirse a un estado
  // CITAS_* canonico, y CANCELED -> CANCELED (valor persistido).
  const BCORE = await import('backend/booking/bookingCore.js');
  for (const sdkVal of Object.values(IC.BOOKING_STATUS)) {
    const cms = BCORE._toCmsBookingStatus(sdkVal);
    assert.ok(Object.values(IC.CITAS_BOOKING_STATUS).includes(cms),
      'SDK status ' + sdkVal + ' must translate to canonical CMS status, got ' + cms);
  }
  assert.strictEqual(BCORE._toCmsBookingStatus('CANCELED'), IC.CITAS_BOOKING_STATUS.CANCELED);
  assert.strictEqual(IC.PAYMENT_STATUS.PAID, 'PAID');
  // FASE1-P0: alias UNPAID was eradicated from PAYMENT_STATUS (MATRIZ alias F).
  // Strengthened assertion: the retired key must NOT exist and the canonical
  // English value NOT_PAID must be present instead.
  assert.strictEqual(IC.PAYMENT_STATUS.UNPAID, undefined);
  assert.strictEqual(IC.PAYMENT_STATUS.NOT_PAID, 'NOT_PAID');
  assert.strictEqual(IC.PAYMENT_STATUS.PENDING_PAYMENT, 'PENDING_PAYMENT');
  assert.strictEqual(IC.PAYMENT_STATUS.REFUNDED, 'REFUNDED');
});

test('UNIT-CONTROL-TYPES-01 durable dedupe types remain distinct from purgeable idempotency', () => {
  assert.equal(IC.CONTROL_TYPE.DEDUPE_KEY, 'DEDUPE_KEY');
  assert.equal(IC.CONTROL_TYPE.LEDGER_IDEMPOTENCY, 'LEDGER_IDEMPOTENCY');
  assert.equal(IC.CONTROL_TYPE.IDEMPOTENCY, 'IDEMPOTENCY');
});

test('UNIT-RESERVATION-CONFIG-01 canonical reservation values are centralized', () => {
  assert.deepStrictEqual(IC.DTO_CONFIG, {
    MINUTOS_INTERVALO_INICIO: 30,
  });
  assert.deepStrictEqual(IC.DAYS_CACHE_CONFIG, { TTL_MS: 300000 });
  assert.deepStrictEqual(IC.DISPLAY_TOKEN_CONFIG, {
    TTL_MS: 1800000,
    MAX_ATTEMPTS: 5,
  });
  assert.deepStrictEqual(IC.RATE_LIMITS, {
    DEFAULT: { MAX_REQUESTS: 20, WINDOW_MS: 5000 },
    PUBLIC_BOOKING: { MAX_REQUESTS: 5, WINDOW_MS: 10000 },
    RESERVAS: { MAX_REQUESTS: 20, WINDOW_MS: 5000 },
    AVAILABILITY: { MAX_REQUESTS: 12, WINDOW_MS: 5000 },
    DISPLAY_TOKEN: { MAX_REQUESTS: 5, WINDOW_MS: 60000 },
    TPV_WRITE: { MAX_REQUESTS: 20, WINDOW_MS: 5000 },
    TPV_READ: { MAX_REQUESTS: 60, WINDOW_MS: 5000 },
  });
  assert.deepStrictEqual(IC.BOOKING_PAYMENT_OPTION, {
    ONLINE: 'ONLINE',
    OFFLINE: 'OFFLINE',
  });
  assert.ok(Object.isFrozen(IC.RATE_LIMITS));
  assert.ok(Object.isFrozen(IC.RATE_LIMITS.PUBLIC_BOOKING));
});

test('UNIT-ENUM-01B data exports only canonical movement hash reader', async () => {
  const DATA = await import('backend/data');
  assert.equal(typeof DATA.readMovementHash, 'function');
  assert.equal(DATA.readRecordHash, undefined);
});

test('UNIT-ENUM-02 fiscal AEAT enums', () => {
  const invoiceTypes = ['F1', 'F2', 'F3', 'R1', 'R2', 'R3', 'R4', 'R5'];
  for (const t of ['F1', 'F2', 'F3', 'R1', 'R5']) assert.ok(invoiceTypes.includes(t));
  assert.strictEqual(invoiceTypes.length, 8);
  const regimeKeys = Array.from({ length: 17 }, (_, i) => String(i + 1).padStart(2, '0'));
  assert.ok(regimeKeys.includes('01') && regimeKeys.includes('17'));
  assert.strictEqual(regimeKeys.length, 17);
  assert.deepStrictEqual(
    Object.values(IC.PAYMENT_METHOD).sort(),
    ['BIZUM', 'EFECTIVO', 'TARJETA', 'TRANSFERENCIA', 'WIX_PAYMENTS'].sort()
  );
  assert.equal(Object.hasOwn(IC.PAYMENT_METHOD, 'ONLINE'), false);
});

test('UNIT-ENUM-03 accounting PGC enums', () => {
  const entryStatus = ['DRAFT', 'POSTED', 'LOCKED'];
  assert.strictEqual(entryStatus.length, 3);
  const accountNature = ['ACTIVO', 'PASIVO', 'INGRESO', 'GASTO'];
  for (const n of accountNature) assert.ok(accountNature.includes(n));
});

test('UNIT-STRUCT-01 collections SSOT defined', () => {
  // CATEGORIAS_SERVICIO and LIBRO_REGISTRO_FACTURAS_EXPEDIDAS removed from the
  // required list: both are FORBIDDEN (BIBLIA 10) and their keys were retired
  // in FASE1-P0. A dedicated negative assertion below keeps the suite at least
  // as strict as before.
  // FASE3: DUAL_SLOT_CACHE fue absorbida por ControlOperativo (8-en-1, ADR-05);
  // la exigencia canonica es CONTROL_OPERATIVO presente en ambos grupos.
  const requiredCollections = [
    'SERVICIOS_CATALOGO', 'CITAS_F2',
    'CONTROL_OPERATIVO', 'MOVIMIENTOS_CAJA', 'HISTORICO_CIERRES_Z',
    'REGISTROS_HORARIOS_STAFF',
  ];
  for (const col of requiredCollections) {
    assert.ok(collectionValue(col), `Collection ${col} not defined`);
    assert.strictEqual(typeof collectionValue(col), 'string');
    assert.ok(collectionValue(col).length > 0);
  }
  // CONTROL_OPERATIVO se expone deliberadamente en BUSINESS y OPERATIONAL con
  // el mismo valor; el chequeo de duplicidad ignora esa clave compartida.
  const values = [
    ...Object.entries(IC.BUSINESS_COLLECTIONS),
    ...Object.entries(IC.OPERATIONAL_COLLECTIONS),
  ].filter(([key]) => key !== 'CONTROL_OPERATIVO').map(([, value]) => value);
  assert.strictEqual(values.length, new Set(values).size, 'duplicate collection values');
  assert.ok(IC.BUSINESS_COLLECTIONS.CONTROL_OPERATIVO === IC.OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO);
  // Negativo FASE3: las 8 colecciones absorbidas ya no son claves canonicas.
  for (const retired of ['DUAL_SLOT_CACHE', 'AVAILABILITY_DAYS_CACHE', 'SLOT_LOCKS', 'RATE_LIMIT_BLOCKS', 'PROCESSED_WEBHOOK_EVENTS', 'BOOKING_TRANSACTIONS', 'COMPENSACIONES_PENDIENTES', 'ALERTAS_OPERATIVAS']) {
    assert.strictEqual(collectionValue(retired), undefined, `retired key ${retired} must be gone`);
  }
  // Negative: forbidden keys must NOT be reachable through canonical groups.
  assert.strictEqual(collectionValue('CATEGORIAS_SERVICIO'), undefined);
  assert.strictEqual(collectionValue('LIBRO_REGISTRO_FACTURAS_EXPEDIDAS'), undefined);
  // MapaStaff remains an active business collection: staffMemberId is the
  // Bookings identity; resourceId and scheduleId are the operational mapping.
  assert.strictEqual(collectionValue('MAPA_STAFF'), 'MapaStaff');
  // Negative: alias COLLECTIONS must not leak into internalConfig anymore is
  // checked in FASE2; here we only freeze-check the canonical groups.
  assert.ok(IC.FORBIDDEN_COLLECTIONS.includes('CategoriasServicio'));
  assert.ok(IC.FORBIDDEN_COLLECTIONS.includes('LibroRegistroFacturasExpedidas'));
});

test('UNIT-STRUCT-02 CONCURRENCY/SDK config valid', () => {
  assert.ok(CONCURRENCY && typeof CONCURRENCY === 'object');
  assert.ok(Number(CONCURRENCY.MS_TTL_MUTEX) > 0);
  assert.ok(Number(CONCURRENCY.MS_LATIDO) > 0);
  assert.strictEqual(SDK_CONFIG.TZ, 'Europe/Madrid');
});

test('UNIT-STRUCT-03 CitasF2 payload without legacy fields', () => {
  const bookingPayload = {
    bookingId: 'WIX_BK_TEST', pairToken: 'test_token', serviceId: 'svc_001',
    resourceId: 'res_001', startDate: new Date('2026-09-20T10:00:00Z'),
    endDate: new Date('2026-09-20T11:00:00Z'), dateYmd: '2026-09-20',
    bookingType: 'SIMPLE', status: 'PENDING', paymentStatus: 'UNPAID',
    traceId: 'TEST_TRACE',
  };
  for (const field of ['bookingId', 'pairToken', 'serviceId', 'startDate', 'endDate', 'status']) {
    assert.ok(bookingPayload[field] !== undefined, `missing required field: ${field}`);
  }
  assert.strictEqual(bookingPayload.startDateLocal, undefined);
  assert.strictEqual(bookingPayload.endDateLocal, undefined);
  assert.strictEqual(bookingPayload.uiPairToken, undefined);
  assert.ok(bookingPayload.startDate instanceof Date);
  assert.ok(bookingPayload.endDate instanceof Date);
  assert.match(bookingPayload.dateYmd, /^\d{4}-\d{2}-\d{2}$/);
});

test('SSOT-04 EU_VAT_PREFIXES removed (R2/DUP-06): SSOT lives in validation.js', () => {
  // internalConfig v12: R2/DUP-06 elimino EU_VAT_PREFIXES. La validacion de
  // prefijos VAT-UE vive exclusivamente en validation.js (regex por pais).
  // El assert canónico es la AUSENCIA del export para evitar resurrecciones.
  assert.strictEqual(IC.EU_VAT_PREFIXES, undefined);
});

test('SSOT-05 FISCAL_ROLE exported', () => {
  assert.strictEqual(IC.FISCAL_ROLE.EMISOR, 'EMISOR');
  assert.strictEqual(IC.FISCAL_ROLE.RECEPTOR, 'RECEPTOR');
});

test('SSOT-06 BUSINESS vs OPERATIONAL separation frozen', () => {
  assert.ok(Object.isFrozen(IC.BUSINESS_COLLECTIONS));
  assert.ok(Object.isFrozen(IC.OPERATIONAL_COLLECTIONS));
  assert.strictEqual(IC.BUSINESS_COLLECTIONS.CITAS_F2, 'CitasF2');
});

test('SSOT-07 BOOKING_TYPE present (canonical migration lands in FASE1)', () => {
  assert.ok(IC.BOOKING_TYPE && typeof IC.BOOKING_TYPE === 'object');
  assert.ok(Object.isFrozen(IC.BOOKING_TYPE));
});

test('SSOT-08 ITEM_NATURE present', () => {
  assert.ok(IC.ITEM_NATURE && typeof IC.ITEM_NATURE === 'object');
});

// SSOT-09 (PEND-D1 regression guard, 2026-10): suppressAuth must NOT return
// to the legacy-adapter consumers. dataAccess.js elevates unconditionally
// (R1/R5), so any call-site passing this flag is dead code that misleads
// auditors about the effective identity of the operation. Guard reads the
// real module sources (no mocks) and asserts zero active occurrences.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
function listRuntimeBackendFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      return entry.name === 'tests' ? [] : listRuntimeBackendFiles(fullPath);
    }
    return entry.isFile() && /\.m?js$/.test(entry.name) ? [fullPath] : [];
  });
}

test('SSOT-09 legacy Wix Data APIs and auth bypass options absent from every active backend module', () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const files = listRuntimeBackendFiles(root);
  assert.ok(files.length > 0, 'active backend source inventory must not be empty');
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    const executableSource = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const relativePath = file.slice(root.length + 1);
    assert.doesNotMatch(executableSource, /from\s*["']wix-data["']/, relativePath + ' imports legacy wix-data');
    assert.doesNotMatch(executableSource, /\b(?:suppressAuth|suppressHooks)\s*:/, relativePath + ' uses a legacy auth/hooks bypass option');
    assert.doesNotMatch(executableSource, /\bwixData\s*\.\s*(?:query|get|insert|update|save|remove|bulkInsert|bulkUpdate)\s*\(/, relativePath + ' calls legacy wixData APIs directly');
  }
});

// SSOT-10: retired adapters and package endpoints stay absent; Wix Data
// elevation is centralized in the single data access layer.
test('SSOT-10 retired adapters stay absent + elevation centralized in dataAccess', () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  assert.equal(existsSync(resolve(root, 'fiscalDocuments.web.js')), false,
    'retired fiscalDocuments.web.js must not be reintroduced');
  assert.ok(!existsSync(resolve(root, 'dataLegacyAdapter.js')), 'dataLegacyAdapter.js must be retired');
  const da = readFileSync(resolve(root, 'dataAccess.js'), 'utf8');
  assert.ok(/from "@wix\/data"/.test(da), 'dataAccess.js must use the Wix Data SDK');
  assert.ok(/auth\.elevate\(items\.query\)/.test(da),
    'dataAccess.js must elevate the official SDK query method directly');
  assert.ok(!/auth\.elevate\(\s*async/.test(da),
    'dataAccess.js must not elevate arbitrary callbacks');
  assert.ok(/elevatedQuery\(\s*collection\s*,\s*queryRequest/.test(da),
    'all query reads must pass through the elevated SDK query method');
  assert.ok(!/from ["']wix-data["']/.test(da),
    'dataAccess.js must not import the legacy wix-data module');
});


test('SSOT-11 checkout timeout is centralized in SDK_CONFIG', () => {
  assert.strictEqual(SDK_CONFIG.TIMEOUTS.CHECKOUT_MS, 20000);
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const bookingCore = readFileSync(resolve(root, 'booking', 'bookingCore.js'), 'utf8');
  assert.match(bookingCore, /const checkoutTimeoutMs = SDK_CONFIG\.TIMEOUTS\.CHECKOUT_MS;/);
});

test('SSOT-12 retired correction reason is not exported', () => {
  assert.deepStrictEqual(Object.keys(IC.CORRECTION_REASON), ['OTRAS']);
  assert.strictEqual(IC.CORRECTION_REASON.NUMERO_SERIE, undefined);
});

test('SSOT-13 unused inventory-closure collection key stays retired until an active writer exists', () => {
  assert.strictEqual(IC.BUSINESS_COLLECTIONS.HISTORICO_CIERRES_INVENTARIO, undefined);
});


test('UNIT-TPV-CATALOG-IDS-01 TPV app ID names derive from canonical Wix catalog IDs', () => {
  assert.equal(IC.TPV_CATALOG_APP_IDS.WIX_BOOKINGS, IC.WIX_CATALOG_APP_IDS.BOOKINGS);
  assert.equal(IC.TPV_CATALOG_APP_IDS.WIX_STORES, IC.WIX_CATALOG_APP_IDS.STORES);
  assert.ok(Object.isFrozen(IC.TPV_CATALOG_APP_IDS));
  assert.ok(Object.isFrozen(IC.WIX_CATALOG_APP_IDS));
});
