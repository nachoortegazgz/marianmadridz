const SEVERITIES = Object.freeze({
    BLOCKING: "BLOCKING",
    WARNING: "WARNING",
    INFO: "INFO",
});

function _list(value) {
    return Array.isArray(value) ? value : [];
}

function _text(value) {
    return typeof value === "string" ? value.trim() : "";
}

function _id(item) {
    return _text(item?._id || item?.id);
}

function _qaMarked(item) {
    const nature = _text(item?.recordNature).toUpperCase();
    const environment = _text(item?.environment).toUpperCase();
    const sourceType = _text(item?.sourceType).toUpperCase();
    const projection = _text(item?.projectionStatus).toUpperCase();
    const domain = _text(item?.recordDomain).toUpperCase();
    const movementType = _text(item?.movementType).toUpperCase();
    const hash = _text(item?.hash).toUpperCase();
    const transactionId = _text(item?.transactionId).toUpperCase();
    const orderId = _text(item?.orderId).toUpperCase();
    const sourceModule = _text(item?.sourceModule).toUpperCase();
    const eventType = _text(item?.eventType).toUpperCase();
    const idempotencyKey = _text(item?.idempotencyKey).toUpperCase();
    return nature === "PRUEBA" ||
        environment === "QA" ||
        environment === "SANDBOX" ||
        sourceType === "SANDBOX" ||
        projection === "SIMULATED_ONLY" ||
        domain === "TPV_CUSTOM_QA" ||
        movementType.includes("SIMULAD") ||
        hash.startsWith("SIM-") ||
        transactionId.startsWith("SIM-") ||
        orderId.startsWith("SIMULACRO") ||
        sourceModule.includes("QA") ||
        eventType.startsWith("TPV_E2E") ||
        idempotencyKey.startsWith("TPV-E2E");
}

function _index(items, getKey) {
    const result = new Map();
    const duplicates = new Set();
    for (const item of _list(items)) {
        const key = _text(getKey(item));
        if (!key) continue;
        if (result.has(key)) duplicates.add(key);
        else result.set(key, item);
    }
    return { result, duplicates };
}

function _moneyMinor(value) {
    if (value === null || value === undefined || value === "") return null;
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return null;
    return Math.round(parsed * 100);
}

function _canonicalBookingStatus(value) {
    const status = _text(value).toUpperCase();
    const map = {
        CREATED: "PENDING",
        PENDING: "PENDING",
        WAITING_LIST: "PENDING",
        CONFIRMED: "CONFIRMED",
        UPDATED: "CONFIRMED",
        COMPLETED: "COMPLETED",
        CANCELED: "CANCELED",
        CANCELLED: "CANCELED",
        DECLINED: "CANCELED",
        REFUNDED: "REFUNDED",
        NO_SHOW: "NO_SHOW",
        NOSHOW: "NO_SHOW",
    };
    return map[status] || "";
}

function _canonicalPaymentStatus(value) {
    const status = _text(value).toUpperCase();
    const map = {
        UNDEFINED: "UNDEFINED",
        NOT_PAID: "NOT_PAID",
        UNPAID: "NOT_PAID",
        PENDING: "PENDING",
        PENDING_PAYMENT: "PENDING",
        PENDING_LEDGER: "PENDING_LEDGER",
        PAID: "PAID",
        EXEMPT: "EXEMPT",
        PARTIALLY_PAID: "PARTIALLY_PAID",
        PARTIAL: "PARTIALLY_PAID",
        PARTIALLY_REFUNDED: "PARTIALLY_REFUNDED",
        REFUNDED: "REFUNDED",
        FULLY_REFUNDED: "REFUNDED",
        CANCELED: "CANCELED",
        CANCELLED: "CANCELED",
        DECLINED: "DECLINED",
    };
    return map[status] || "";
}

function _addIssue(issues, code, severity, source, sourceId, relatedId) {
    issues.push({
        code,
        severity,
        source,
        sourceId: _text(sourceId) || null,
        relatedId: _text(relatedId) || null,
    });
}

/**
 * Builds a privacy-minimized, deterministic reconciliation report.
 *
 * Inputs must be normalized by a trusted server-side adapter. The function
 * performs no I/O and never mutates its inputs or any Wix collection.
 */
export function buildOperationalReconciliationReport(input = {}) {
    const bookings = _list(input.bookings);
    const bookingMirrors = _list(input.bookingMirrors);
    const orders = _list(input.orders);
    const paymentTransactions = _list(input.paymentTransactions);
    const orderInvoices = _list(input.orderInvoices);
    const orderInvoiceSourceStatus = _text(input.orderInvoiceSourceStatus) || "AVAILABLE";
    const tpvTransactions = _list(input.tpvTransactions);
    const movements = _list(input.movements);
    const accountingEntries = _list(input.accountingEntries);
    const integrationEvents = _list(input.integrationEvents);
    const cashRegisters = _list(input.cashRegisters);
    const closures = _list(input.closures);
    const fiscalConfig = _list(input.fiscalConfig);

    const issues = [];
    const bookingIndex = _index(bookings, (item) => item.id || item._id);
    const mirrorIndex = _index(bookingMirrors, (item) => item.bookingId);
    const orderIndex = _index(orders, (item) => item.id || item._id);
    const movementIndex = _index(movements, _id);
    const movementTransactionIndex = _index(movements, (item) => item.transactionId);
    const transactionIndex = _index(tpvTransactions, (item) => item.transactionId || _id(item));
    const transactionOrderIndex = _index(tpvTransactions, (item) => item.orderId);
    const movementIds = new Set(movements.map(_id).filter(Boolean));

    for (const id of bookingIndex.duplicates) {
        _addIssue(issues, "WIX_BOOKING_DUPLICATE_ID", SEVERITIES.BLOCKING, "Bookings", id);
    }
    for (const id of mirrorIndex.duplicates) {
        _addIssue(issues, "CITAS_F2_DUPLICATE_BOOKING_LINK", SEVERITIES.BLOCKING, "CitasF2", id);
    }
    for (const id of orderIndex.duplicates) {
        _addIssue(issues, "WIX_ECOM_DUPLICATE_ORDER_ID", SEVERITIES.BLOCKING, "eCommerce", id);
    }

    let bookingMatches = 0;
    let bookingOrderLinks = 0;
    let bookingOrderMatches = 0;
    let bookingCashLinks = 0;
    let bookingCashMatches = 0;

    for (const mirror of bookingMirrors) {
        const mirrorId = _id(mirror);
        const bookingId = _text(mirror.bookingId);
        if (!bookingId) {
            _addIssue(issues, "CITAS_F2_BOOKING_ID_MISSING", SEVERITIES.BLOCKING, "CitasF2", mirrorId);
            continue;
        }
        const booking = bookingIndex.result.get(bookingId);
        if (!booking) {
            _addIssue(issues, "CITAS_F2_BOOKING_NOT_FOUND_IN_WIX_BOOKINGS", SEVERITIES.WARNING, "CitasF2", mirrorId, bookingId);
        } else {
            bookingMatches += 1;
            const sourceStatus = _canonicalBookingStatus(booking.status);
            const mirrorStatus = _canonicalBookingStatus(mirror.bookingStatus);
            if (sourceStatus && mirrorStatus && sourceStatus !== mirrorStatus) {
                _addIssue(issues, "BOOKING_STATUS_MISMATCH", SEVERITIES.WARNING, "CitasF2", mirrorId, bookingId);
            }
            const sourcePayment = _canonicalPaymentStatus(booking.paymentStatus);
            const mirrorPayment = _canonicalPaymentStatus(mirror.paymentStatus);
            if (sourcePayment && mirrorPayment &&
                sourcePayment !== "PENDING_LEDGER" &&
                mirrorPayment !== "PENDING_LEDGER" &&
                sourcePayment !== mirrorPayment) {
                _addIssue(issues, "BOOKING_PAYMENT_STATUS_MISMATCH", SEVERITIES.WARNING, "CitasF2", mirrorId, bookingId);
            }
        }

        const orderId = _text(mirror.orderId);
        if (orderId) {
            bookingOrderLinks += 1;
            if (orderIndex.result.has(orderId)) bookingOrderMatches += 1;
            else _addIssue(issues, "CITAS_F2_ORDER_NOT_FOUND_IN_ECOMMERCE", SEVERITIES.WARNING, "CitasF2", mirrorId, orderId);
        }

        const movementId = _text(mirror.cashMovementId);
        if (movementId) {
            bookingCashLinks += 1;
            if (movementIndex.result.has(movementId)) bookingCashMatches += 1;
            else _addIssue(issues, "CITAS_F2_CASH_MOVEMENT_NOT_FOUND", SEVERITIES.WARNING, "CitasF2", mirrorId, movementId);
        } else {
            const paymentStatus = _canonicalPaymentStatus(mirror.paymentStatus);
            if (["PAID", "PARTIALLY_PAID", "PENDING_LEDGER", "PARTIALLY_REFUNDED", "REFUNDED"].includes(paymentStatus)) {
                _addIssue(issues, "BOOKING_PAYMENT_WITHOUT_CASH_LEDGER_LINK", SEVERITIES.WARNING, "CitasF2", mirrorId, bookingId);
            }
        }
    }

    let tpvOrderLinks = 0;
    let tpvOrderMatches = 0;
    for (const transaction of tpvTransactions) {
        const transactionId = _id(transaction);
        const orderId = _text(transaction.orderId);
        if (orderId) {
            tpvOrderLinks += 1;
            if (orderIndex.result.has(orderId)) {
                tpvOrderMatches += 1;
                const order = orderIndex.result.get(orderId);
                const tpvAmount = _moneyMinor(transaction.totalVenta);
                const orderAmount = _moneyMinor(order.totalAmount ?? order.priceSummary?.total?.amount);
                if (tpvAmount !== null && orderAmount !== null && Math.abs(tpvAmount - orderAmount) > 1) {
                    _addIssue(issues, "TPV_ECOM_ORDER_AMOUNT_MISMATCH", SEVERITIES.WARNING, "TransaccionesTPV", transactionId, orderId);
                }
            } else {
                _addIssue(
                    issues,
                    "TPV_ORDER_NOT_FOUND_IN_ECOMMERCE",
                    _qaMarked(transaction) ? SEVERITIES.INFO : SEVERITIES.WARNING,
                    "TransaccionesTPV",
                    transactionId,
                    orderId,
                );
            }
        } else if (!_qaMarked(transaction) && transaction.requiresReconciliation === true) {
            _addIssue(issues, "TPV_ORDER_LINK_PENDING", SEVERITIES.WARNING, "TransaccionesTPV", transactionId);
        }
    }

    let movementTpvLinks = 0;
    let movementTpvMatches = 0;
    let movementBookingLinks = 0;
    let movementBookingMatches = 0;
    let movementOrderLinks = 0;
    let movementOrderMatches = 0;
    let movementsWithFiscalSnapshot = 0;
    for (const movement of movements) {
        const movementId = _id(movement);
        const transactionId = _text(movement.transactionId);
        const orderId = _text(movement.orderId);
        const bookingId = _text(movement.bookingId);
        let linkedTransaction = null;

        if (bookingId) {
            movementBookingLinks += 1;
            if (bookingIndex.result.has(bookingId)) movementBookingMatches += 1;
            else if (!_qaMarked(movement)) {
                _addIssue(issues, "CASH_MOVEMENT_BOOKING_NOT_FOUND", SEVERITIES.WARNING, "MovimientosCaja", movementId, bookingId);
            }
        }
        if (orderId) {
            movementOrderLinks += 1;
            if (orderIndex.result.has(orderId)) movementOrderMatches += 1;
            else if (!_qaMarked(movement)) {
                _addIssue(issues, "CASH_MOVEMENT_ORDER_NOT_FOUND", SEVERITIES.WARNING, "MovimientosCaja", movementId, orderId);
            }
        }
        if (transactionId) {
            movementTpvLinks += 1;
            linkedTransaction = transactionIndex.result.get(transactionId) || null;
            if (linkedTransaction) movementTpvMatches += 1;
            else if (!_qaMarked(movement)) {
                _addIssue(issues, "CASH_MOVEMENT_TPV_TRANSACTION_NOT_FOUND", SEVERITIES.WARNING, "MovimientosCaja", movementId, transactionId);
            }
        } else if (orderId) {
            movementTpvLinks += 1;
            linkedTransaction = transactionOrderIndex.result.get(orderId) || null;
            if (linkedTransaction) movementTpvMatches += 1;
            else if (!_qaMarked(movement)) {
                _addIssue(issues, "CASH_MOVEMENT_TPV_ORDER_NOT_FOUND", SEVERITIES.WARNING, "MovimientosCaja", movementId, orderId);
            }
        }

        if (linkedTransaction) {
            const movementAmount = _moneyMinor(movement.amount ?? movement.totalAmount);
            const transactionAmount = _moneyMinor(linkedTransaction.totalVenta);
            if (movementAmount !== null && transactionAmount !== null &&
                Math.abs(movementAmount - transactionAmount) > 1) {
                _addIssue(issues, "CASH_MOVEMENT_TPV_AMOUNT_MISMATCH", SEVERITIES.WARNING, "MovimientosCaja", movementId, _id(linkedTransaction));
            }
        }

        if (movement.payloadFiscalPresent === true || (movement.payloadFiscal && typeof movement.payloadFiscal === "object")) {
            movementsWithFiscalSnapshot += 1;
        } else {
            _addIssue(
                issues,
                "FISCAL_SNAPSHOT_MISSING",
                _qaMarked(movement) ? SEVERITIES.INFO : SEVERITIES.BLOCKING,
                "MovimientosCaja",
                movementId,
            );
        }
    }

    let accountingSourceMatches = 0;
    let accountingOrderLinks = 0;
    let accountingBookingLinks = 0;
    for (const entry of accountingEntries) {
        const entryId = _id(entry);
        const sourceMovementId = _text(entry.sourceMovementId);
        const sourceTransactionId = _text(entry.sourceTransactionId || entry.transactionId);
        const orderId = _text(entry.orderId);
        const bookingId = _text(entry.bookingId);
        if (sourceMovementId) {
            if (movementIds.has(sourceMovementId)) accountingSourceMatches += 1;
            else _addIssue(issues, "ACCOUNTING_MOVEMENT_SOURCE_NOT_FOUND", SEVERITIES.WARNING, "LibroAsientosContablesDetalle", entryId, sourceMovementId);
        } else if (sourceTransactionId) {
            if (movementTransactionIndex.result.has(sourceTransactionId) || transactionIndex.result.has(sourceTransactionId)) {
                accountingSourceMatches += 1;
            } else {
                _addIssue(issues, "ACCOUNTING_TRANSACTION_SOURCE_NOT_FOUND", SEVERITIES.WARNING, "LibroAsientosContablesDetalle", entryId, sourceTransactionId);
            }
        } else if (orderId) {
            if (orderIndex.result.has(orderId)) accountingOrderLinks += 1;
            else _addIssue(issues, "ACCOUNTING_ORDER_SOURCE_NOT_FOUND", SEVERITIES.WARNING, "LibroAsientosContablesDetalle", entryId, orderId);
        } else if (bookingId) {
            if (bookingIndex.result.has(bookingId)) accountingBookingLinks += 1;
            else _addIssue(issues, "ACCOUNTING_BOOKING_SOURCE_NOT_FOUND", SEVERITIES.WARNING, "LibroAsientosContablesDetalle", entryId, bookingId);
        } else if (!_qaMarked(entry)) {
            _addIssue(issues, "ACCOUNTING_SOURCE_LINK_MISSING", SEVERITIES.WARNING, "LibroAsientosContablesDetalle", entryId);
        }
    }

    const tpvTransactionIds = new Set(tpvTransactions.map(_id).filter(Boolean));
    const idempotency = new Map();
    for (const event of integrationEvents) {
        const eventId = _id(event);
        const key = _text(event.idempotencyKey);
        if (key) {
            const prior = idempotency.get(key);
            if (prior) {
                const sameHash = _text(prior.payloadHash) === _text(event.payloadHash);
                _addIssue(
                    issues,
                    sameHash ? "OUTBOX_DUPLICATE_IDEMPOTENCY_KEY" : "OUTBOX_IDEMPOTENCY_CONFLICT",
                    sameHash ? SEVERITIES.WARNING : SEVERITIES.BLOCKING,
                    "RegistroIntegracion",
                    eventId,
                    _id(prior),
                );
            } else idempotency.set(key, event);
        }

        const sourceCollection = _text(event.sourceCollection);
        const sourceItemId = _text(event.sourceItemId);
        if (!sourceItemId) continue;
        let sourceExists = null;
        if (sourceCollection === "MovimientosCaja") sourceExists = movementIds.has(sourceItemId);
        else if (sourceCollection === "TransaccionesTPV") sourceExists = tpvTransactionIds.has(sourceItemId);
        else if (sourceCollection === "CitasF2") sourceExists = new Set(bookingMirrors.map(_id)).has(sourceItemId);
        if (sourceExists === false) {
            _addIssue(
                issues,
                "OUTBOX_SOURCE_ITEM_NOT_FOUND",
                _qaMarked(event) ? SEVERITIES.INFO : SEVERITIES.WARNING,
                "RegistroIntegracion",
                eventId,
                sourceItemId,
            );
        }
    }

    const configRecord = fiscalConfig.find((item) =>
        _id(item) === "CONFIG_SISTEMA_FISCAL" &&
        _text(item.recordType).toUpperCase() === "CONFIG_SISTEMA"
    );
    const fiscalConfigComplete = Boolean(configRecord &&
        configRecord.taxId &&
        configRecord.legalName &&
        configRecord.sistemaInformaticoNombre &&
        configRecord.idSistemaInformatico &&
        configRecord.numeroInstalacion &&
        typeof configRecord.tipoUsoPosibleSoloVerifactu === "boolean" &&
        typeof configRecord.tipoUsoPosibleMultiOT === "boolean" &&
        typeof configRecord.indicadorMultiplesOT === "boolean");

    if (!configRecord) {
        _addIssue(issues, "FISCAL_CONFIG_MISSING", SEVERITIES.BLOCKING, "MapaStaff", "CONFIG_SISTEMA_FISCAL");
    } else if (!fiscalConfigComplete) {
        _addIssue(issues, "FISCAL_CONFIG_INCOMPLETE", SEVERITIES.BLOCKING, "MapaStaff", "CONFIG_SISTEMA_FISCAL");
    }

    for (const register of cashRegisters) {
        if (!_qaMarked(register) &&
            _text(register.posIntegrationStatus).toUpperCase() === "NOT_CONFIGURED") {
            _addIssue(issues, "POS_INTEGRATION_NOT_CONFIGURED", SEVERITIES.WARNING, "CajaActual", _id(register));
        }
    }
    for (const closure of closures) {
        if (_qaMarked(closure)) continue;
        if (closure.isIntegrityVerified !== true) {
            _addIssue(issues, "CLOSURE_INTEGRITY_NOT_VERIFIED", SEVERITIES.WARNING, "HistoricoCierresZ", _id(closure));
        }
        if (!_text(closure.closingHash)) {
            _addIssue(issues, "CLOSURE_HASH_MISSING", SEVERITIES.WARNING, "HistoricoCierresZ", _id(closure));
        }
    }

    const qaMovementCount = movements.filter(_qaMarked).length;
    const qaTpvCount = tpvTransactions.filter(_qaMarked).length;
    const qaClosureCount = closures.filter(_qaMarked).length;
    const qaCashRegisterCount = cashRegisters.filter(_qaMarked).length;
    const severityCounts = issues.reduce((counts, issue) => {
        counts[issue.severity] = (counts[issue.severity] || 0) + 1;
        return counts;
    }, { BLOCKING: 0, WARNING: 0, INFO: 0 });

    const productionMovements = movements.filter((movement) => !_qaMarked(movement));
    const productionSnapshotsComplete = productionMovements.every((movement) =>
        movement.payloadFiscalPresent === true || (movement.payloadFiscal && typeof movement.payloadFiscal === "object")
    );
    const fiscalStatus = !fiscalConfigComplete || !productionSnapshotsComplete
        ? "BLOCKED"
        : "REQUIRES_APPROVAL_AND_AEAT_VALIDATION";
    const operationalStatus = severityCounts.BLOCKING > 0 || severityCounts.WARNING > 0
        ? "REVIEW_REQUIRED"
        : "CONSISTENT";

    return {
        schemaVersion: "1",
        readOnly: true,
        operationalStatus,
        fiscalStatus,
        productionEligible: false,
        counts: {
            wixBookings: bookings.length,
            bookingMirrors: bookingMirrors.length,
            bookingMirrorMatches: bookingMatches,
            bookingsNotMirrored: Math.max(0, bookings.length - bookingMatches),
            ecomOrders: orders.length,
            paymentOrderRecords: paymentTransactions.length,
            orderInvoiceRecords: orderInvoices.length,
            orderInvoiceAssociations: orderInvoices.reduce((sum, item) => sum + (Number(item.invoiceCount) || 0), 0),
            ordersWithInvoices: orderInvoices.filter((item) => Number(item.invoiceCount) > 0).length,
            paymentRecords: paymentTransactions.reduce((sum, item) => sum + (Number(item.paymentCount) || 0), 0),
            refundRecords: paymentTransactions.reduce((sum, item) => sum + (Number(item.refundCount) || 0), 0),
            tpvTransactions: tpvTransactions.length,
            tpvOrderLinks,
            tpvOrderMatches,
            movements: movements.length,
            movementTpvLinks,
            movementTpvMatches,
            movementBookingLinks,
            movementBookingMatches,
            movementOrderLinks,
            movementOrderMatches,
            movementsWithFiscalSnapshot,
            accountingEntries: accountingEntries.length,
            accountingSourceMatches,
            accountingOrderLinks,
            accountingBookingLinks,
            integrationEvents: integrationEvents.length,
            cashRegisters: cashRegisters.length,
            closures: closures.length,
        },
        qa: {
            tpvTransactions: qaTpvCount,
            cashMovements: qaMovementCount,
            cashRegisters: qaCashRegisterCount,
            closures: qaClosureCount,
        },
        coverage: {
            bookingMirrorsMatched: bookingMatches,
            bookingOrderLinks,
            bookingOrderMatches,
            bookingCashLinks,
            bookingCashMatches,
        },
        invoiceSourceStatus: orderInvoiceSourceStatus,
        fiscalConfiguration: {
            present: Boolean(configRecord),
            complete: fiscalConfigComplete,
            productionMovementsWithFiscalSnapshot: productionMovements.filter((movement) =>
                movement.payloadFiscalPresent === true || (movement.payloadFiscal && typeof movement.payloadFiscal === "object")
            ).length,
            productionMovements: productionMovements.length,
        },
        issues: issues.sort((a, b) =>
            a.severity.localeCompare(b.severity) ||
            a.code.localeCompare(b.code) ||
            String(a.sourceId || "").localeCompare(String(b.sourceId || ""))
        ),
        issueCounts: severityCounts,
    };
}
