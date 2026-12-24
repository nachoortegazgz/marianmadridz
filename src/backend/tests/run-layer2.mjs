// Layer 2 gate: cash ledger, fiscal projection, receipt DTOs and operational close flows, including AEAT fiscal ledger/outbox.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runSuites } from "./suiteRunner.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const suites = [
  "tpv-authorization-legacy-writer.contract.test.mjs",
  "tpv-pre-e2e-contract.test.mjs",
  "phase1-caja-singleton.contract.test.mjs",
  "frontend.editor-preflight.contract.test.mjs",
  "accountingLedger.writer.offline.test.mjs",
  "eventLog.catalog-provider-failure.contract.test.mjs",
  "eventLog.reconciliation.test.mjs",
  "crons.jobsConfigParity.test.mjs",
  "crons.export-service.lot-a.contract.test.mjs",
  "sharePointGraph.contract.test.mjs",
  "sharePointSync.test.mjs",
  "qa-e2e-annotations.contract.test.mjs",
  "qa-e2e-annotations.core.test.mjs",
  "legacyRawPipelineRetired.contract.test.mjs",
  "sharePointGraph.offline.integration.test.mjs",
  "rawSharePointRouting.test.mjs",
  "m365QaProvisionWorkflow.contract.test.mjs",
  "m365ObsoleteDocumentsLibraryRemoval.contract.test.mjs",
  "powerAutomateInventory.contract.test.mjs",
  "sharePointGraphRetry.test.mjs",
  "tpv.caja-reconciliation.core.test.mjs",
  "compensation.qa-synthetic-disposition.test.mjs",
  "tpv.admin-migrations.contract.test.mjs",
  "tpv.authenticated-bootstrap.contract.test.mjs",
  "tpv.caja-reconciliation.repository.test.mjs",
  "wix.published-site.workflow.contract.test.mjs",
  "wix.published-site.tpv-runner.contract.test.mjs",
  "wix.booking.preview.readonly.contract.test.mjs",
  "data.hooks.test.mjs",
  "cmsDraftMaintenancePolicy.contract.test.mjs",
  "cmsDraftMaintenanceServerScope.contract.test.mjs",
  "cmsMaintenanceDalWeb.contract.test.mjs",
  "aeatFiscalLedger.test.mjs",
  "tpv.physical-ledger.contract.test.mjs",
  "tpv.session-summary.core.test.mjs",
  "dto.whitelist.test.mjs",
  "fiscalAggregator.read.test.mjs",
  "fiscalFacsimile.test.mjs",
  "site.flows.offline.test.mjs",
  "orderLedgerAmount.test.mjs",
  "events.native-booking-sync.test.mjs",
  "events.order-id-validation.contract.test.mjs",
  "webhookEventClaims.test.mjs",
  "webhookClaimConcurrencyProbe.test.mjs",
  "operational-writers.fail-closed.contract.test.mjs",
  "fiscalIssuerSecrets.contract.test.mjs",
  "verifactu-prueba-fixture.contract.test.mjs",
];

runSuites({ here, root, suites, mode: "layer", summaryLabel: "LAYER 2 TOTAL" });
