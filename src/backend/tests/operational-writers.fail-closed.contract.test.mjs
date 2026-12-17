import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const backend = resolve(here, "..");

async function read(name) {
  return readFile(resolve(backend, name), "utf8");
}

test("P0-FISCAL-01 active writers use domain validation; retired caja writer has no persistence path", async () => {
  const [config, cajas, eventLog, accounting, crons, tpvCierres] = await Promise.all([
    read("internalConfig.js"),
    read("cajas.web.js"),
    read("eventLog.js"),
    read("accountingLedger.js"),
    read("crons.js"),
    read("tpv/tpvCierres.web.js"),
  ]);

  for (const [name, source] of Object.entries({ config, cajas, eventLog, accounting, crons })) {
    assert.doesNotMatch(source, /FISCAL_RUNTIME_POLICY|FISCAL_LEDGER_WRITES_DISABLED|ACCOUNTING_LEDGER_WRITES_DISABLED|TEST_DATA_NOT_ALLOWED_IN_PRODUCTION/,
      name + " must not depend on global fiscal/synthetic writer switches");
  }

  assert.match(cajas, /registerManualTransaction = webMethod\([\s\n]*Permissions\.SiteMember/);
  assert.match(cajas, /requireStaffCollaboratorAccess\(traceId\)/);
  assert.match(cajas, /LEGACY_FISCAL_WRITES_DISABLED/);
  assert.doesNotMatch(cajas, /_registerManualTransactionInternal|validateFiscalConfig|_computeSignature|_generateVerificationQR|HISTORICO_CIERRES_Z_COL/);
  assert.doesNotMatch(cajas, /dalInsert\(MOVIMIENTOS_CAJA_COL/);
  assert.match(tpvCierres, /insertTpvEvent\(TPV_COLLECTIONS\.TICKET_Z/);
  assert.match(tpvCierres, /generatedAt: closedAt/);

  assert.match(eventLog, /assertFiscalMovementInputEnums\(input\)/);
  assert.match(eventLog, /_getFiscalSystemConfig\(traceId\)/);
  assert.match(eventLog, /acquireFiscalLedgerLock\(traceId\)/);
  assert.match(eventLog, /dalInsert\(MOVIMIENTOS_CAJA_COL/);

  assert.match(accounting, /_normalizeEntry\(input, traceId\)/);
  assert.match(accounting, /ACCOUNTING_LEDGER_LOCK_CONFIG/);
  assert.match(accounting, /totalDebit/);
  assert.match(accounting, /totalCredit/);

  const recoveryStart = crons.indexOf("export async function runPendingCompensationsJob");
  const recovery = crons.slice(recoveryStart);
  assert.match(recovery, /_runOneCompensation\(comp, traceId\)/);
  assert.doesNotMatch(recovery, /writerDisabled|skippedByPolicy\+\+/);
});

test("P1-CLOCK-01 timeclock writes and adjustments remain disabled before signing or persistence", async () => {
  const [config, horario] = await Promise.all([
    read("internalConfig.js"),
    read("horario.web.js"),
  ]);
  assert.match(config, /STAFF_CLOCKING_CONFIG\s*=\s*Object\.freeze\(\{\s*WRITES_ENABLED:\s*false,\s*ADJUSTMENTS_ENABLED:\s*false/s);

  const coreStart = horario.indexOf("export async function registrarFichajeCore");
  const coreEnd = horario.indexOf("export const registrarFichaje = webMethod", coreStart);
  const core = horario.slice(coreStart, coreEnd);
  const clockGuard = core.indexOf("if (writesEnabled !== true)");
  assert.ok(coreStart >= 0 && coreEnd > coreStart);
  assert.ok(clockGuard >= 0);
  assert.ok(core.indexOf("const record = {") > clockGuard);
  assert.ok(core.indexOf("_sealTimeclockRecord(") > clockGuard);
  assert.ok(core.indexOf("insertRecord(REGISTROS_COL, record)") > clockGuard);
  assert.match(horario, /async \(options = \{\}\) => registrarFichajeCore\(options, \{\s*writesEnabled: STAFF_CLOCKING_CONFIG\.WRITES_ENABLED,/s);

  const adjustmentStart = horario.indexOf("export const registrarAjusteHorario");
  const adjustmentEnd = horario.indexOf("export const getResumenHoras", adjustmentStart);
  const adjustment = horario.slice(adjustmentStart, adjustmentEnd);
  const adjustmentGuard = adjustment.indexOf("STAFF_CLOCKING_CONFIG.ADJUSTMENTS_ENABLED !== true");
  assert.ok(adjustmentGuard >= 0);
  assert.ok(adjustment.indexOf("_sealTimeclockRecord(") > adjustmentGuard);
  assert.ok(adjustment.indexOf("insert(REGISTROS_COL") > adjustmentGuard);
});
test("P0-CMS-02 fiscal issuer configuration uses Wix Secrets Manager while MapaStaff remains for third parties", async () => {
  const [config, hooks, events, eventLog, fiscalAggregator, exportService] = await Promise.all([
    read("internalConfig.js"),
    read("data.js"),
    read("events.js"),
    read("eventLog.js"),
    read("fiscalAggregator.web.js"),
    read("exports/exportService.web.js"),
  ]);

  assert.match(config, /MAPA_STAFF:\s*"MapaStaff"/);
  assert.doesNotMatch(config, /DATOS_FISCALES|DatosFiscales/);
  assert.match(hooks, /export function MapaStaff_beforeInsert/);
  assert.match(hooks, /recordType === "CONFIG_SISTEMA"/);
  assert.doesNotMatch(hooks, /DatosFiscales_before(Insert|Update|Remove)/);

  assert.match(events, /import \{ listStaff \} from "backend\/staff"/);
  assert.match(events, /directory\.filter\(\(staff\) => staff\.staffMemberId === id\)/);
  assert.doesNotMatch(events, /MAPA_STAFF_COL|RECORD_TYPE\.STAFF/);
  assert.match(eventLog, /getFiscalIssuerConfig\(traceId\)/);
  assert.doesNotMatch(eventLog, /RECORD_TYPE\.CONFIG_SISTEMA|CONFIG_SISTEMA_FISCAL/);
  assert.match(eventLog, /dalQuery\(MAPA_STAFF_COL\)/);
  assert.match(eventLog, /schemaVersion:\s*1/);
  assert.match(eventLog, /traceId:\s*_safeTrim\(traceId\)/);
  assert.match(fiscalAggregator, /getFiscalIssuerConfig\(traceId\)/);
  assert.doesNotMatch(fiscalAggregator, /MAPA_STAFF_COL|CONFIG_SISTEMA_FISCAL/);
  assert.match(fiscalAggregator, /_getBusinessTaxId/);
  assert.match(exportService, /prepareExternalRegistryPackage/);
  assert.match(exportService, /requireMarianManager/);
  assert.doesNotMatch(exportService, /gestorEmail|#gestor|record\.emailFiscal|record\.phoneFiscal/);
});


test("P0-FISCAL-TX-04 booking compatibility wrapper is retired and recovery queue validates identity", async () => {
  const cajas = await read("cajas.web.js");
  const bookingStart = cajas.indexOf("export async function registerBookingPayment(");
  const bookingEnd = cajas.indexOf("export async function queueFiscalRecovery", bookingStart);
  assert.ok(bookingStart >= 0 && bookingEnd > bookingStart);
  const booking = cajas.slice(bookingStart, bookingEnd);
  assert.match(booking, /_legacyFiscalWriterDisabled\(traceId\)/);
  assert.doesNotMatch(booking, /_registerManualTransactionInternal|dalInsert|_computeSignature|_generateVerificationQR/);

  const recoveryStart = cajas.indexOf("export async function queueFiscalRecovery");
  const recoveryEnd = cajas.indexOf("export async function verifyFiscalHashChainIntegrity", recoveryStart);
  const recovery = cajas.slice(recoveryStart, recoveryEnd);
  assert.match(recovery, /const transactionId = _safeTrim\(recoveryData\.transactionId\)/);
  assert.match(recovery, /TRANSACTION_ID_REQUIRED/);
  assert.match(recovery, /transactionId,\s*bookingIds:/);
});
