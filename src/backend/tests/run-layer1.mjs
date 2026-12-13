// Layer 1 gate: shared infrastructure, booking core, staff availability and public booking contracts.
// Includes offline shared fiscal-lock CAS and writer-contract tests; Runtime fiscal flows remain in Layer 2.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runSuites } from "./suiteRunner.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const suites = [
  "citasManager.rate-limit-contract.test.mjs",
  "citasManager.dual-reschedule-locking.test.mjs",
  "security.rateLimiter.test.mjs",
  "booking.cart-v2.checkout.test.mjs",
  "tpv.web-modules.contract.test.mjs",
  "tpv.refund-reconciliation.test.mjs",
  "tpv.caja-singleton-bootstrap.regression.test.mjs",
  "tpv.z-close-session.regression.test.mjs",
  "tpv.sale-resolution.core.test.mjs",
  "tpv-record-nature.test.mjs",
  "tpv.sale-preparation.core.test.mjs",
  "tpv-ui.qa-source.test.mjs",
  "tpv.cash-state-error-banner.contract.test.mjs",
  "tpv.qa.persistence.policy.test.mjs",
  "tpv-widget.contract.test.mjs",
  "tpv.initializer.schema.contract.test.mjs",
  "aeatQr.contract.test.mjs",
  "aeatEnvironment.contract.test.mjs",
  "aeatOfficialIntegrity.contract.test.mjs",
  "aeatRecordBuilder.contract.test.mjs",
  "aeatRecordBuilder.test.mjs",
  "aeatWixAdapter.test.mjs",
  "aeatFiscalSnapshot.contract.test.mjs",
  "aeatTpvEmission.core.test.mjs",
  "aeatTpvEmission.contract.test.mjs",
  "qa-record-marker.test.mjs",
  "tpv.session-open.readback.contract.test.mjs",
  "tpv.write-rate-limit.contract.test.mjs",
  "tpv.transacciones.schema.contract.test.mjs",
  "tpv.native-order-payload.test.mjs",
  "tpv.native-commerce.contract.test.mjs",
  "members.sdk.contract.test.mjs",
  "booking.members-required.contract.test.mjs",
  "booking.elevated-writer.contract.test.mjs",
  "staff.identity.contract.test.mjs",
  "booking.availability.saga.test.mjs",
  "qa.simple-booking.writer.offline.test.mjs",
  "qa.dual-booking.writer.offline.test.mjs",
  "events.unknown-booking-recovery.test.mjs",
  "crons.booking-projection-reconciliation.test.mjs",
  "events.booking-canceled.integrity.test.mjs",
  "mmUtils.money.contract.test.mjs",
  "booking.core.concurrency.test.mjs",
  "controlOperativo.hooks.test.mjs",
  "fiscalLedgerWriters.locking.test.mjs",
  "fiscalLedgerLock.test.mjs",
  "serviciosCatalogo.hooks.test.mjs",
  "events.backend-events.contract.test.mjs",
  "reservas.web.test.mjs",
  "servicePage.bookingRoute.contract.test.mjs",
  "htmlComponents.source-contract.test.mjs",
  "unit.ssot.v5011.test.mjs",
];

runSuites({ here, root, suites, mode: "layer", summaryLabel: "LAYER 1 TOTAL" });
