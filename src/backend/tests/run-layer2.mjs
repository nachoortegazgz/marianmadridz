import { parseTapSummary } from "./tapSummary.mjs";
// Layer 2 gate: cash ledger, fiscal projection, receipt DTOs and operational close flows.
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..', '..');
const loaderUrl = pathToFileURL(join(here, 'loader.mjs')).href;
const suites = [
  'accountingLedger.writer.offline.test.mjs',
  'crons.jobsConfigParity.test.mjs',
  'sharePointGraph.contract.test.mjs',
  'sharePointGraph.offline.integration.test.mjs',
  'rawSharePointRouting.test.mjs',
  'tpv.caja-reconciliation.core.test.mjs',
  'compensation.qa-synthetic-disposition.test.mjs',
  'tpv.admin-migrations.contract.test.mjs',
  'tpv.caja-reconciliation.repository.test.mjs',
  'wix.published-site.workflow.contract.test.mjs',
  'wix.published-site.tpv-runner.contract.test.mjs',
  'data.hooks.test.mjs',
  'aeatFiscalLedger.test.mjs',
  'tpv.physical-ledger.contract.test.mjs',
  'tpv.session-summary.core.test.mjs',
  'dto.whitelist.test.mjs',
  'fiscalAggregator.read.test.mjs',
  'fiscalFacsimile.test.mjs',
  'site.flows.offline.test.mjs',
  'orderLedgerAmount.test.mjs',
  'events.native-booking-sync.test.mjs',
  'events.order-id-validation.contract.test.mjs',
  'webhookEventClaims.test.mjs',
  'webhookClaimConcurrencyProbe.test.mjs',
  'operational-writers.fail-closed.contract.test.mjs',
  'fiscal-config-seeder.contract.test.mjs',
  'verifactu-prueba-fixture.contract.test.mjs',
];

let passTotal = 0;
let failTotal = 0;
let failed = 0;

for (const suite of suites) {
  let output = '';
  let exitCode = 0;
  try {
    output = execFileSync(
      process.execPath,
      ['--no-warnings', '--loader', loaderUrl, join(here, suite)],
      { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
  } catch (error) {
    exitCode = Number.isInteger(error.status) ? error.status : 1;
    output = String(error.stdout || '') + String(error.stderr || '');
  }

  const { pass, fail, tests } = parseTapSummary(output);
  const ok = exitCode === 0 && tests > 0 && fail === 0 && pass > 0;
  passTotal += pass;
  failTotal += fail;
  if (!ok) {
    failed += 1;
    const failureLines = output.split(/\r?\n/)
      .filter((line) => /^(not ok |Error:|AssertionError|TypeError:|ReferenceError:|SyntaxError:|ERR_[A-Z_]+)/.test(line.trim()))
      .slice(0, 12);
    const failureSummary = (failureLines.length
      ? failureLines.join(' | ')
      : output.slice(-1800).replace(/\s+/g, ' ')).slice(0, 3000);
    const annotation = failureSummary
      .replace(/%/g, '%25')
      .replace(/\r/g, '%0D')
      .replace(/\n/g, '%0A');
    console.error(`::error title=Offline suite failure (${suite})::${annotation}`);
  }
  console.log(`${ok ? 'OK' : 'FAIL'} ${suite.padEnd(42)} tests=${tests} pass=${pass} fail=${fail} exit=${exitCode}`);
  if (!ok) console.error('\\n--- Diagnostics: ' + suite + ' ---\\n' + output.slice(-18000) + '\\n--- End diagnostics ---');
}

console.log(`LAYER 2 TOTAL: suites=${suites.length} pass=${passTotal} fail=${failTotal} failedSuites=${failed}`);
if (failed > 0) process.exit(1);
