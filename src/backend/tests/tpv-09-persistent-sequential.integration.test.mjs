import test from "node:test";
import assert from "node:assert/strict";
import { mocks, wixDataMock } from "./loader.mjs";
import { getItem, CONSISTENCY } from "../dataAccess.js";
import { BUSINESS_COLLECTIONS, TPV_COLLECTIONS } from "../internalConfig.js";
import { assertTpvPaymentMethodsSupported } from "../tpv/tpvSalePreparationCore.js";
import { latestOpenTpvSession, queryTpvRecords } from "../tpv/tpvRepository.js";
import { abrirSesionCaja } from "../tpv/tpvCaja.web.js";
import { registrarMovimientoCaja } from "../tpv/tpvMovimientos.web.js";
import { assertTpvCajaIntegrity } from "../tpv/tpvUtils.js";

const MEMBER_ID = "22222222-2222-4222-8222-222222222222";
const ORDER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SALE_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const OWNER_ROLE_ID = "3a929562-bc31-46ac-8799-6daec4be5db2";

function setManagerIdentity() {
    mocks.members._current = {
        member: { _id: MEMBER_ID, contactId: "55555555-5555-4555-8555-555555555555" },
    };
    mocks.memberRoles._roles = [{ _id: OWNER_ROLE_ID, title: "PROPIETARIO MIEMBROS ROL" }];
    mocks.memberRoles._error = null;
    mocks.auth._tokenInfo = {
        active: true,
        subjectType: "MEMBER",
        subjectId: MEMBER_ID,
        siteId: "188bed94-177c-4bc9-a9f0-35080d874f3e",
    };
}

function resetMocks() {
    mocks.wixData._reset();
    mocks.members._current = null;
    mocks.memberRoles._roles = [];
    mocks.memberRoles._error = null;
    mocks.auth._tokenInfo = { active: false, subjectType: "UNKNOWN", subjectId: "" };
    delete mocks.sdk["@wix/ecom::orders"];
    delete mocks.sdk["@wix/ecom::orderTransactions"];
    delete mocks.sdk["bookings::staffMembers"];
}

function seedNativeOrder() {
    let order = {
        _id: ORDER_ID,
        id: ORDER_ID,
        number: 91001,
        status: "APPROVED",
        paymentStatus: "NOT_PAID",
        currency: "EUR",
        priceSummary: { total: { amount: "100.00" } },
        channelInfo: { externalOrderId: SALE_ID },
    };
    const payments = [];
    let paymentSequence = 0;
    mocks.sdk["bookings::staffMembers"] = {
        queryStaffMembers: async () => ({ staffMembers: [], pagingMetadata: { hasNext: false, cursors: { next: "" } } }),
    };
    mocks.sdk["@wix/ecom::orders"] = {
        getOrder: async (id) => {
            assert.equal(String(id), ORDER_ID);
            return { order: { ...order, priceSummary: { total: { ...order.priceSummary.total } } } };
        },
    };
    mocks.sdk["@wix/ecom::orderTransactions"] = {
        listTransactionsForSingleOrder: async (id) => {
            assert.equal(String(id), ORDER_ID);
            return { orderTransactions: { payments: payments.map((payment) => ({ ...payment })) } };
        },
        addPayments: async (id, entries) => {
            assert.equal(String(id), ORDER_ID);
            assert.equal(Array.isArray(entries), true);
            assert.equal(entries.length, 1, "each WebMethod call must add exactly one tender");
            const payment = {
                ...entries[0],
                id: "cccccccc-cccc-4ccc-8ccc-" + String(++paymentSequence).padStart(12, "0"),
            };
            payments.push(payment);
            const paidMinor = payments.reduce((sum, entry) =>
                sum + Math.round(Number(entry.amount?.amount || 0) * 100), 0);
            order = {
                ...order,
                paymentStatus: paidMinor === 10000 ? "PAID" : "PARTIALLY_PAID",
            };
            return { orderTransactions: { payments: [{ ...payment }] } };
        },
    };
    return { payments, readOrder: () => ({ ...order }) };
}

function zeroTenderCount() {
    return {
        EFECTIVO: 0,
        TARJETA: 0,
        BIZUM: 0,
        BONO: 0,
        TARJETA_REGALO: 0,
        OTROS: 0,
    };
}

test("TPV-09 persists zero bootstrap, sequential tenders, cash movements, X/Z integrity and next zero opening", async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: new Date("2027-01-02T10:00:00.000Z") });
    resetMocks();
    setManagerIdentity();
    const native = seedNativeOrder();

    const [ventas, cierres] = await Promise.all([
        import("../tpv/tpvVentas.web.js"),
        import("../tpv/tpvCierres.web.js"),
    ]);

    try {
        const dayKey = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Europe/Madrid",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }).formatToParts(new Date()).reduce((result, part) => {
            if (part.type !== "literal") result[part.type] = part.value;
            return result;
        }, {});
        const sessionId = "TPV-SESSION-" + dayKey.year + dayKey.month + dayKey.day;
        const opened = await abrirSesionCaja({
            expectedSessionId: sessionId,
            openingCash: 0,
            reason: "PRUEBA: apertura TPV-09 integración persistente",
            terminalId: "PRUEBA-TPV-09",
        });
        assert.equal(opened.status, "SUCCESS", JSON.stringify(opened));
        assert.equal(opened.data?.openingCash, 0);
        const activeSession = await latestOpenTpvSession();
        assert.equal(activeSession?.sessionId, sessionId);
        assert.equal(activeSession?.openingCashMinor, 0);

        wixDataMock._seed(BUSINESS_COLLECTIONS.TRANSACCIONES_TPV, [{
            _id: SALE_ID,
            sessionId,
            orderId: ORDER_ID,
            status: "PENDING_PAYMENT",
            sourceType: "TPV",
            currency: "EUR",
            totalVenta: 100,
            totalVentaMinor: 10000,
            subtotalNeto: 82.64,
            impuestosTotal: 17.36,
            impuestosTotalMinor: 1736,
            lineas: [],
            paymentSelection: [],
            medioPago: null,
            requiresReconciliation: false,
            createdAt: new Date(),
            recordTimestamp: new Date(),
            requestFingerprint: "a".repeat(64),
            operatorId: "WIX_MEMBER:" + MEMBER_ID,
            traceId: "PRUEBA-TPV-09-SEQUENTIAL",
        }]);

        const prematureClose = await cierres.generarCierreZ({
            sessionId,
            idempotencyKey: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
            countAttempt: 1,
            countedByPaymentMethod: zeroTenderCount(),
            cashWithdrawn: 0,
            differenceReason: "PRUEBA: cierre bloqueado con saldo pendiente",
        });
        assert.equal(prematureClose.status, "ERROR");
        assert.equal(prematureClose.error?.code, "TPV_PENDING_SALES_PREVENT_CLOSE");

        assert.throws(
            () => assertTpvPaymentMethodsSupported([
                { medioPago: "EFECTIVO" },
                { medioPago: "TARJETA" },
            ]),
            (error) => error?.message === "TPV_PAYMENT_BATCH_UNSUPPORTED",
        );

        const tenders = [
            { method: "EFECTIVO", amount: 30, paymentIntentId: "11111111-1111-4111-8111-111111111111", cashReceivedConfirmed: true },
            { method: "TARJETA", amount: 50, paymentIntentId: "22222222-2222-4222-8222-222222222222", externalReference: "PRUEBA-TARJETA-09", externalPaymentConfirmed: true },
            { method: "BIZUM", amount: 20, paymentIntentId: "33333333-3333-4333-8333-333333333333", externalReference: "PRUEBA-BIZUM-09", externalPaymentConfirmed: true },
        ];
        const expectedPaid = [3000, 8000, 10000];
        const expectedStatuses = ["PARTIALLY_PAID", "PARTIALLY_PAID", "PAID"];

        for (let index = 0; index < tenders.length; index += 1) {
            const tender = tenders[index];
            const response = await ventas.registrarCobroVentaPendiente({
                saleId: SALE_ID,
                sessionId,
                ...tender,
            });
            assert.ok(["SUCCESS", "PENDING"].includes(response.status), JSON.stringify(response));
            const saleReadback = await getItem(
                BUSINESS_COLLECTIONS.TRANSACCIONES_TPV,
                SALE_ID,
                CONSISTENCY.STRONG,
            );
            assert.ok(saleReadback, "sale must be read back after tender " + (index + 1));
            const paymentReadback = (await queryTpvRecords(TPV_COLLECTIONS.PAGOS))
                .filter((payment) => payment.saleId === SALE_ID)
                .sort((a, b) => Number(a.amountMinor) - Number(b.amountMinor));
            const physicalRows = wixDataMock._store.get(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || [];
            const saleMovements = physicalRows.filter((movement) =>
                (movement.payloadFiscal?.ledgerRecord?.saleId || movement.saleId) === SALE_ID &&
                movement.movementType === "TPV_PAYMENT"
            );
            assert.equal(saleReadback.paymentSelection.length, index + 1, JSON.stringify({
                index,
                response,
                saleReadback,
                nativeOrder: native.readOrder(),
                payments: native.payments,
            }));
            assert.equal(saleReadback.paymentSelection.filter((payment) =>
                payment.confirmed === true && /^TPV_[a-f0-9]{64}$/i.test(payment.ledgerMovementId || "")
            ).length, index + 1, JSON.stringify({
                response,
                paymentSelection: saleReadback.paymentSelection,
                paymentReadback,
                saleMovements,
                nativeOrder: native.readOrder(),
            }));
            assert.equal(paymentReadback.length, index + 1);
            assert.equal(saleMovements.length, index + 1);
            assert.equal(native.readOrder().paymentStatus, expectedStatuses[index]);
            assert.equal(paymentReadback.reduce((sum, payment) => sum + Number(payment.amountMinor), 0), expectedPaid[index]);
            assert.equal(saleReadback.totalVentaMinor - expectedPaid[index], 10000 - expectedPaid[index]);
            if (index < 2) {
                assert.equal(saleReadback.status, "PENDING_PAYMENT");
                assert.equal(response.pendingBalanceMinor, 10000 - expectedPaid[index]);
            } else {
                assert.equal(saleReadback.status, "CONFIRMADA");
                assert.equal(saleReadback.orderPaymentStatus, "PAID");
                assert.equal(saleReadback.requiresReconciliation, false);
                assert.equal(saleReadback.paymentSelection.length, 3);
            }
        }

        assert.equal(native.payments.length, 3);
        assert.equal(new Set(native.payments.map((payment) => payment.id)).size, 3);
        assert.deepEqual(native.payments.map((payment) =>
            payment.regularPaymentDetails.paymentMethodName.userDefinedName.predefined ||
            payment.regularPaymentDetails.paymentMethodName.userDefinedName.custom
        ), ["CASH", "Tarjeta · TPV externo", "Bizum · externo"]);

        const entry = await registrarMovimientoCaja({
            sessionId,
            idempotencyKey: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeee01",
            movementType: "ENTRADA",
            amount: 10,
            paymentMethod: "EFECTIVO",
            reason: "PRUEBA: entrada de caja",
        });
        assert.equal(entry.status, "SUCCESS", JSON.stringify(entry));
        const exit = await registrarMovimientoCaja({
            sessionId,
            idempotencyKey: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeee02",
            movementType: "SALIDA",
            amount: 5,
            paymentMethod: "EFECTIVO",
            reason: "PRUEBA: salida de caja",
        });
        assert.equal(exit.status, "SUCCESS", JSON.stringify(exit));

        const ticketX = await cierres.generarTicketX({ sessionId });
        assert.equal(ticketX.status, "SUCCESS", JSON.stringify(ticketX));
        assert.equal(ticketX.ticketX?.expectedCash, 35);
        assert.equal(ticketX.ticketX?.cashIn, 10);
        assert.equal(ticketX.ticketX?.cashOut, 5);
        assert.equal(ticketX.ticketX?.reconciliationStatus, "MATCHED");

        const closed = await cierres.generarCierreZ({
            sessionId,
            idempotencyKey: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
            countAttempt: 1,
            countedByPaymentMethod: {
                EFECTIVO: 35,
                TARJETA: 50,
                BIZUM: 20,
                BONO: 0,
                TARJETA_REGALO: 0,
                OTROS: 0,
            },
            cashWithdrawn: 35,
            differenceReason: "",
        });
        assert.equal(closed.status, "SUCCESS", JSON.stringify(closed));
        assert.equal(closed.data?.closed, true);

        const closeRecords = (await queryTpvRecords(TPV_COLLECTIONS.TICKET_Z))
            .filter((record) => record.sessionId === sessionId && record.closed === true);
        assert.equal(closeRecords.length, 1);
        const cajaReadback = wixDataMock._store.get(BUSINESS_COLLECTIONS.CAJA_ACTUAL) || [];
        assert.equal(cajaReadback.length, 1);
        assert.equal(cajaReadback[0].cashRegisterStatus, "CERRADA");
        assert.equal(cajaReadback[0].conceptOperations?.tpvRuntime?.sessionId, sessionId);
        assert.doesNotThrow(() => assertTpvCajaIntegrity(cajaReadback[0]));

        // TPV v3 Ticket Z is stored in the canonical MovimientosCaja physical ledger.
        // HistoricoCierresZ is legacy-only and its writer is denied by dataAccess policy.
        const physicalLedger = wixDataMock._store.get(BUSINESS_COLLECTIONS.MOVIMIENTOS_CAJA) || [];
        const persistedTicketZ = physicalLedger.filter((row) =>
            row.movementType === "TPV_TICKET_Z" && (row.payloadFiscal?.ledgerRecord?.sessionId || row.sessionId) === sessionId
        );
        assert.equal(persistedTicketZ.length, 1);
        assert.equal(persistedTicketZ[0].payloadFiscal?.ledgerRecord?.closed ?? persistedTicketZ[0].closed, true);
        assert.equal(persistedTicketZ[0].payloadFiscal?.ledgerRecord?.reportId ?? persistedTicketZ[0].reportId, closeRecords[0].reportId);
        assert.equal(
            (wixDataMock._store.get(BUSINESS_COLLECTIONS.HISTORICO_CIERRES_Z) || []).length,
            0,
            "legacy HistoricoCierresZ must remain unwritten by TPV v3",
        );
        // Move the deterministic clock to the next Madrid business day and prove
        // that the next session opens from an explicitly declared zero fund.
        t.mock.timers.setTime(new Date("2027-01-03T10:00:00.000Z").getTime());
        const nextDayKey = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit",
        }).formatToParts(new Date()).reduce((result, part) => {
            if (part.type !== "literal") result[part.type] = part.value;
            return result;
        }, {});
        const nextSessionId = "TPV-SESSION-" + nextDayKey.year + nextDayKey.month + nextDayKey.day;
        const reopened = await abrirSesionCaja({
            expectedSessionId: nextSessionId,
            openingCash: 0,
            reason: "PRUEBA: reapertura siguiente jornada a cero",
            terminalId: "PRUEBA-TPV-09-REOPEN",
        });
        assert.equal(reopened.status, "SUCCESS", JSON.stringify(reopened));
        assert.equal(reopened.data?.openingCash, 0);
        const reopenedCaja = wixDataMock._store.get(BUSINESS_COLLECTIONS.CAJA_ACTUAL) || [];
        assert.equal(reopenedCaja.length, 1);
        assert.equal(reopenedCaja[0].cashRegisterStatus, "ABIERTA");
        assert.equal(reopenedCaja[0].conceptOperations?.tpvRuntime?.sessionId, nextSessionId);
        assert.doesNotThrow(() => assertTpvCajaIntegrity(reopenedCaja[0]));

        assert.equal(
            (wixDataMock._store.get(BUSINESS_COLLECTIONS.CONTROL_OPERATIVO) || [])
                .filter((row) => row.controlType === "TPV_AUDIT_EVENT" && row.payload?.status === "PENDING_RECONCILIATION")
                .length,
            0,
        );
    } finally {
        resetMocks();
    }
});
