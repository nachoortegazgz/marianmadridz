import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
    assertNoPendingTpvSales,
    calculateTpvZCountReconciliation,
    TPV_Z_PAYMENT_METHODS,
} from "backend/tpv/tpvCierresCore";

const repoRoot = new URL("../../../", import.meta.url);
const source = (path) => readFile(new URL(path, repoRoot), "utf8");

test("Ticket Z blocks pending sales and fails closed if the summary count is invalid", () => {
    assert.doesNotThrow(() => assertNoPendingTpvSales({ pendingSalesCount: 0 }));
    assert.throws(
        () => assertNoPendingTpvSales({ pendingSalesCount: 1 }),
        { message: "TPV_PENDING_SALES_PREVENT_CLOSE" },
    );
    for (const totals of [{}, { pendingSalesCount: -1 }, { pendingSalesCount: 0.5 }]) {
        assert.throws(
            () => assertNoPendingTpvSales(totals),
            { message: "TPV_PENDING_SALES_COUNT_INVALID" },
        );
    }
});

test("Ticket Z reconciles every payment method independently without cross-method compensation", () => {
    const reconciliation = calculateTpvZCountReconciliation({
        totals: {
            expectedCashMinor: 30000,
            cardMinor: 10000,
            bizumMinor: 2000,
            bonoMinor: 1000,
            giftCardMinor: 500,
            otherMinor: 300,
        },
        countedByPaymentMethodMinor: {
            EFECTIVO: 31000,
            TARJETA: 9000,
            BIZUM: 2000,
            BONO: 1000,
            TARJETA_REGALO: 500,
            OTROS: 300,
        },
    });
    assert.deepEqual(TPV_Z_PAYMENT_METHODS, [
        "EFECTIVO", "TARJETA", "BIZUM", "BONO", "TARJETA_REGALO", "OTROS",
    ]);
    assert.equal(reconciliation.countedTotalMinor, 43800);
    assert.deepEqual(reconciliation.differenceByPaymentMethodMinor, {
        EFECTIVO: 1000,
        TARJETA: -1000,
        BIZUM: 0,
        BONO: 0,
        TARJETA_REGALO: 0,
        OTROS: 0,
    });
    assert.equal(reconciliation.matched, false);
});

test("Ticket Z requires the six payment-method counts and the second full count after a discrepancy", async () => {
    const cierres = await source("src/backend/tpv/tpvCierres.web.js");
    const html = await source("%23htmlTPV.txt");
    const adminHtml = await source("%23htmlAdmin.txt");
    const page = await source("src/pages/ZONA MARIAN.gn7mx.js");
    const controller = await source("src/public/tpvPageController.js");

    assert.match(cierres, /normalizeCountedByPaymentMethod\(input\.countedByPaymentMethod\)/);
    assert.match(cierres, /normalizeZCountAttempt\(input\.countAttempt\)/);
    assert.match(cierres, /calculateTpvZCountReconciliation\(/);
    assert.match(cierres, /markTpvSessionClosePending\(/);
    assert.match(cierres, /const stale = prior\.payload\?\.matched/);
    assert.match(cierres, /!reconciliation\.matched \|\| attempt\.stale === true/);
    assert.match(cierres, /recountRequired: true/);
    assert.match(cierres, /countReconciliationStatus = countAttempt === 1[\s\S]*?MISMATCH_ACCEPTED_SECOND_COUNT/);
    assert.match(cierres, /TPV_CASH_WITHDRAWAL_EXCEEDS_COUNTED_CASH/);
    assert.doesNotMatch(cierres, /countedCash: toMinorUnits\(input\.countedCash/);
    assert.match(controller, /countedByPaymentMethod: payload\.countedByPaymentMethod/);
    assert.match(controller, /cashWithdrawn: numeric\(payload\.cashWithdrawn/);
    assert.match(page, /countedByPaymentMethod: payload\?\.countedByPaymentMethod/);
    assert.match(html, /zCountFormHtml/);
    assert.match(html, /Segundo conteo obligatorio/);
    assert.match(html, /Efectivo que se retira/);
    assert.match(html, /primer conteo/);
    assert.match(html, /conteo definitivo/);
    assert.match(adminHtml, /id="zClosingForm"/);
    assert.match(adminHtml, /openZClosingModal/);
    assert.match(adminHtml, /attempt: 2/);
    assert.match(adminHtml, /countAttempt: zClosingAttempt/);
    assert.match(adminHtml, /zDifferenceReason\.required = zClosingAttempt === 2/);
    assert.doesNotMatch(adminHtml, /window\.prompt|promptZCount/);
});

test("A second discrepant count closes with the second declared values and preserves each difference", async () => {
    const cierres = await source("src/backend/tpv/tpvCierres.web.js");
    const repository = await source("src/backend/tpv/tpvRepository.js");

    assert.match(cierres, /countReconciliationStatus = countAttempt === 1[\s\S]*?MISMATCH_ACCEPTED_SECOND_COUNT/);
    assert.match(cierres, /secondCountedByPaymentMethodMinor: countAttempt === 2 \? countedByPaymentMethodMinor : null/);
    assert.match(cierres, /differenceByPaymentMethodMinor/);
    assert.match(cierres, /settledNonCashByPaymentMethodMinor/);
    assert.match(cierres, /cashWithdrawnMinor/);
    assert.match(cierres, /fundCashMinor/);
    assert.match(repository, /countedByPaymentMethodMinor/);
    assert.match(repository, /differenceByPaymentMethodMinor/);
    assert.match(repository, /sourceState\.closePending = false/);
});

test("The first discrepant count locks session writers until the second count", async () => {
    const repository = await source("src/backend/tpv/tpvRepository.js");
    const cierres = await source("src/backend/tpv/tpvCierres.web.js");

    assert.match(repository, /export async function markTpvSessionClosePending\(/);
    assert.match(repository, /closePending: true/);
    assert.match(repository, /sourceState\.closePending === true[\s\S]*?TPV_SESSION_CLOSE_PENDING/);
    assert.match(repository, /session\.closePending !== true \? session : null/);
    assert.match(cierres, /pendingReadback\.closePending !== true/);
});

test("Ticket Z writes one CIERRE movement and repairs the cash projection idempotently", async () => {
    const cierres = await source("src/backend/tpv/tpvCierres.web.js");
    const repository = await source("src/backend/tpv/tpvRepository.js");

    assert.match(cierres, /async function persistTpvSessionClose\(/);
    assert.match(cierres, /wql\.and\(wql\.eq\("sessionId", sessionId\), wql\.eq\("movementType", "CIERRE"\)\)/);
    assert.match(cierres, /sessionId \+ "-CIERRE"/);
    assert.match(cierres, /movementType: "CIERRE"/);
    assert.match(cierres, /amountMinor: cashWithdrawnMinor/);
    assert.match(cierres, /firstCountedByPaymentMethod/);
    assert.match(cierres, /await closeTpvCajaSessionProjection\(/);
    assert.match(repository, /function _shouldProject\(collection, record\)/);
    assert.match(repository, /record\?\.movementType \|\| ""\)\.toUpperCase\(\) === "CIERRE"\) return false/);
    assert.match(repository, /export async function closeTpvCajaSessionProjection\(/);
    assert.match(repository, /export async function repairTpvSessionCloseFromTicketZ\(/);
    assert.match(repository, /fundCashMinor/);
    assert.match(repository, /amountMinor: cashWithdrawnMinor/);
});

test("Opening inherits the last new-format Z fund and never adds the opening movement twice", async () => {
    const caja = await source("src/backend/tpv/tpvCaja.web.js");
    const repository = await source("src/backend/tpv/tpvRepository.js");
    const html = await source("%23htmlTPV.txt");
    const controller = await source("src/public/tpvPageController.js");

    assert.match(caja, /async function resolveNextOpeningFund\(session\)/);
    assert.match(caja, /fundCashMinor/);
    assert.match(caja, /openingCashSource: "LAST_CIERRE_Z"/);
    assert.match(caja, /openingCashMinor = previousClose\.openingCashMinor/);
    assert.match(caja, /TPV_OPENING_FUND_MISMATCH/);
    assert.match(caja, /openingCashSource/);
    assert.match(repository, /cashAmount: 0/);
    assert.match(html, /Fondo heredado automáticamente del último Cierre Z/);
    assert.match(html, /inheritedOpeningCash \? "readonly" : ""/);
    assert.match(controller, /openingCash: payload\.openingCash === undefined[\s\S]*?\? undefined/);
});

test("Cierre Z remains manual and does not add a scheduled or automatic close path", async () => {
    const cierres = await source("src/backend/tpv/tpvCierres.web.js");
    assert.match(cierres, /export const generarCierreZ = webMethod/);
    assert.doesNotMatch(cierres, /setInterval\(|setTimeout\(|cron/i);
    await assert.rejects(
        source(".github/workflows/wix-tpv-preview.yml"),
        (error) => error?.code === "ENOENT",
        "legacy Preview workflow must remain removed; no scheduled close path is defined there",
    );
});

test("Cierre Z blocks a session with pending refunds before calculating or persisting a new close", async () => {
    const cierres = await source("src/backend/tpv/tpvCierres.web.js");
    const start = cierres.indexOf("export const generarCierreZ");
    assert.ok(start >= 0, "Cierre Z WebMethod must exist");
    const closeFlow = cierres.slice(start);
    const lockBody = closeFlow.indexOf("const activeSession = await latestTpvSession()");
    const pendingRead = closeFlow.indexOf(
        "const pendingRefunds = await getPendingTpvRefunds(session.sessionId)",
        lockBody,
    );
    const pendingGuard = closeFlow.indexOf(
        'if (pendingRefunds.length > 0) throw new Error("TPV_PENDING_REFUNDS_PREVENT_CLOSE")',
        pendingRead,
    );
    const summaryRead = closeFlow.indexOf(
        "const totals = await buildTpvSessionSummary(activeSession)",
        pendingGuard,
    );
    const closeFinalize = closeFlow.indexOf("return await finalizeTpvZClose({", pendingGuard);
    const finalizeHelperStart = cierres.indexOf("async function finalizeTpvZClose(");
    const finalizeHelperEnd = cierres.indexOf("\n}\n", finalizeHelperStart);
    const finalizeHelper = cierres.slice(finalizeHelperStart, finalizeHelperEnd);

    assert.ok(lockBody >= 0, "Cierre Z must re-read the session under its lock");
    assert.ok(pendingRead > lockBody, "pending refunds must be checked under the session lock");
    assert.ok(pendingGuard > pendingRead, "a pending refund must reject the close");
    assert.ok(summaryRead > pendingGuard, "the close summary must not be built before the refund guard");
    assert.ok(closeFinalize > summaryRead, "new close finalization must follow the refund guard and summary");
    assert.match(finalizeHelper, /await persistTpvSessionClose\(/);
});


test("TPV-CLOSE-MONEY-01 session close validates decimal amounts before persisting minor units", async () => {
    const repository = await source("src/backend/tpv/tpvRepository.js");
    assert.match(repository, /function _readMoneyMinor\(value, code\)/);
    assert.match(repository, /toMinorUnitsExact\(parsed, 2, true\)/);
    assert.match(repository, /TPV_COUNTED_CASH_INVALID/);
    assert.match(repository, /TPV_EXPECTED_CASH_INVALID/);
    assert.doesNotMatch(repository, /Math\.round\(Number\(amount\) \* 100\)/);
});


test("A stale first count that was originally matched can be superseded by a second full count", async () => {
    const cierres = await source("src/backend/tpv/tpvCierres.web.js");
    const start = cierres.indexOf("const firstAttempt = await getZCountAttemptAudit(session.sessionId, 1)");
    assert.ok(start >= 0, "the second-count path must load the persisted first audit");
    const guard = cierres.slice(start, start + 300);

    // closePending is set both for a discrepant first count and for a replay whose
    // previously matching audit became stale after the session ledger changed.
    assert.match(cierres, /if \(!reconciliation\.matched \|\| attempt\.stale === true\)/);
    assert.match(guard, /if \(!firstAttempt\)/);
    assert.doesNotMatch(guard, /firstAttempt\.payload\?\.matched !== false/);
    assert.match(cierres, /activeSession\.closePending !== true/);
});

test("Cierre Z is manager-only while daily TPV access remains staff-authorized", async () => {
    const cierres = await source("src/backend/tpv/tpvCierres.web.js");
    const context = await source("src/backend/tpv/tpvContext.js");
    const migrations = await source("src/backend/tpv/tpvAdminMigrations.web.js");

    const closeStart = cierres.indexOf("export const generarCierreZ = webMethod(");
    assert.ok(closeStart >= 0);
    assert.match(cierres, /requireTpvMarianManager as requireTpvZCloseManagerAccess/);
    assert.match(cierres.slice(closeStart), /await requireTpvZCloseManagerAccess\(traceId\)/);
    assert.match(cierres, /const operator = await resolveTpvContext\(traceId\)/);
    assert.match(context, /await requireTpvStaffCollaboratorAccess\(traceId\)/);
    assert.match(migrations, /await requireTpvMarianManager\(traceId\)/);
});
