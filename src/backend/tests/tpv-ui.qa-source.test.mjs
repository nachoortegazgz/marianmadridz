import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";
import { toMinorUnitsExact } from "public/mmUtils";

const repoRoot = new URL("../../../", import.meta.url);
const read = (path) => readFile(new URL(path, repoRoot), "utf8");

test("TPV HTML script parses and wires every visible POS operation", async () => {
    const html = await read("%23htmlTPV.txt");
    const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    assert.ok(script);
    assert.doesNotThrow(() => new Script(script));
    for (const id of ["openCash", "tabServicios", "tabProductos", "tabPersonalizada", "selectClient", "clearTicket", "saveSale", "cashIn", "cashOut", "refund", "cashSummary", "audit", "exportMovements", "exportAudit", "printLast", "ticketX", "ticketZ"]) {
        assert.ok(html.includes('id="' + id + '"'), "missing visible POS control " + id);
    }
    assert.doesNotMatch(html, /id="refreshCatalog"|refreshCatalog/);
    assert.match(script, /function refreshContextOnReturn\(\)/);
    assert.match(script, /refresh: true/);
    assert.doesNotMatch(html, /id="refreshPermissions"|id="refreshAccess"/);
    assert.doesNotMatch(script, /partialCount|PARTIAL_CASH_COUNT|Arqueo parcial/);
    for (const type of ["SESSION_OPEN", "CATALOG_SERVICES", "CATALOG_PRODUCTS", "CATALOG_VARIANTS", "CUSTOMERS_SEARCH", "SALE_REGISTER", "SALE_READBACK", "SALE_COLLECT_PAYMENT", "SALE_CANCEL_PENDING", "SALE_VALIDATE", "CASH_MOVEMENT", "TICKET_X", "TICKET_Z", "SESSION_SUMMARY", "AUDIT_LIST"]) {
        assert.ok(script.includes('"' + type + '"'), "missing widget operation " + type);
    }
    assert.doesNotMatch(html, /id="refresh(?:Permissions|Access)"/);
    assert.doesNotMatch(script, /requestContextRefresh|refreshPermissions|refreshAccess|pendingContextRefreshes|refreshScope/);
    assert.doesNotMatch(html, /data-requires-tpv-write|PERMANENTLY_DISABLED/);
    const messageHandlerStart = script.indexOf('window.addEventListener("message", (event)');
    const messageHandlerEnd = script.indexOf("  /* ---------- Inicialización ---------- */", messageHandlerStart);
    const messageHandler = script.slice(messageHandlerStart, messageHandlerEnd);
    assert.match(messageHandler, /applyNativeWixContext\(context\);[\s\S]*?const connected =/);
    assert.equal((messageHandler.match(/applyNativeWixContext\(context\);/g) || []).length, 1);
    const refreshBranch = script.match(/if \(connected && context\.data\?\.contextRefresh === true\) \{([\s\S]*?)\n    \}/)?.[1] || "";
    assert.doesNotMatch(refreshBranch, /applyContextPermissions\(context\)/);
    assert.match(refreshBranch, /renderSession\(cashier\.data\)/);
    assert.doesNotMatch(refreshBranch, /state\.staff|renderProfessionals|CATALOG_STAFF/);
    assert.doesNotMatch(refreshBranch, /CASHIER_BOOTSTRAP|SESSION_OPEN|SALE_REGISTER/);
    assert.match(script, /\$\("tabServicios"\)\.onclick = \(\) => loadCatalog\("SERVICES"\)/);
    assert.match(script, /\$\("tabProductos"\)\.onclick = \(\) => loadCatalog\("PRODUCTS"\)/);
    assert.match(script, /\$\("clearTicket"\)\.onclick =/);
    assert.match(script, /\$\("cashIn"\)\.onclick = \(\) => openCashMovement\("ENTRADA"\)/);
    assert.match(script, /\$\("cashOut"\)\.onclick = \(\) => openCashMovement\("SALIDA"\)/);
    assert.match(script, /\$\("ticketX"\)\.onclick =/);
    assert.match(script, /\$\("ticketZ"\)\.onclick =/);
    assert.match(script, /\$\("printOpeningTicket"\)\.onclick = \(\) => window\.print\(\)/);
    assert.match(script, /\$\("printTicketX"\)\.onclick = \(\) => window\.print\(\)/);
    assert.match(script, /cashIn: fromMinorUnits|ticket\.cashIn/);
    assert.match(script, /ticket\.cashOut/);
    assert.match(script, /ticket\.cashRegisterStatus/);
    assert.match(script, /ticket\.incidences/);
    assert.match(html, /id="tabPersonalizada" class="btn" type="button" disabled/);
    assert.match(html, /id="printLast" class="btn(?:\s[^"]*)?"[^>]*title="Reimprime el último comprobante de venta o devolución de esta sesión de navegador"/);
    assert.match(html, /id="printLast"[^>]*aria-label="Imprimir último ticket"/);
    assert.doesNotMatch(script, /La venta registrada permanece pendiente de pago/);
    assert.doesNotMatch(script, /CATALOG_STAFF|renderProfessionals|professionalSelect/);
    
    for (const dynamicId of ["searchCustomers", "customerResults", "clearCustomer", "variantChoice", "printOpeningTicket", "printTicketX"]) {
        assert.ok(html.includes('id="' + dynamicId + '"'), "missing dynamic POS control " + dynamicId);
    }
    assert.match(script, /element\.className\s*=\s*"catalog-item"/);
    assert.match(script, /function selectCatalogItem/);
    assert.match(script, /function refreshSaleQuote/);
    assert.match(html, /data-cash="exact"/);
    assert.match(script, /\$\("searchCustomers"\)\.onclick/);
    assert.match(script, /\$\("clearCustomer"\)\.onclick/);
});

test("TPV randomToken uses cryptographic randomness and fails closed when unavailable", async () => {
    const html = await read("%23htmlTPV.txt");
    const randomTokenSource = html.match(/function randomToken\(\) \{[\s\S]*?\n  \}/)?.[0];
    assert.ok(randomTokenSource, "randomToken helper must exist");

    const run = (cryptoValue) => {
        const context = cryptoValue ? { crypto: cryptoValue } : {};
        new Script(randomTokenSource + "\nglobalThis.randomToken = randomToken;").runInNewContext(context);
        return context.randomToken();
    };
    const secureFallback = run({
        getRandomValues(bytes) {
            bytes.fill(0);
            return bytes;
        },
    });
    const uuidV4Pattern = /^[0-9a-f]{12}4[0-9a-f]{3}[89ab][0-9a-f]{15}$/i;
    assert.match(secureFallback, uuidV4Pattern);
    assert.throws(() => run(null), { code: "TPV_SECURE_RANDOM_UNAVAILABLE" });
    assert.throws(() => run({ getRandomValues() { throw new Error("crypto failure"); } }), { code: "TPV_SECURE_RANDOM_UNAVAILABLE" });
});

test("POS DTOs map to operational WebMethods without trusting client prices or totals", async () => {
    const html = await read("%23htmlTPV.txt");
    const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] || "";
    const controller = await read("src/public/tpvPageController.js");
    assert.match(controller, /Cash requires physical receipt; card\/Bizum require an external reference and explicit operator confirmation/);
    assert.match(controller, /function normalizeSalePayments\(value\)/);
    assert.match(controller, /pagos: normalizeSalePayments\(payload\.payments\)/);
    assert.match(controller, /TPV_PAYMENT_METHOD_UNSUPPORTED/);
    assert.match(controller, /TPV_SALE_NOT_PERSISTED: Object\.freeze/);
    assert.doesNotMatch(controller, /TPV_PAYMENT_DISABLED/);
    assert.match(script, /differenceReason(?:\s*:|\s*,)/);
    assert.match(script, /call\("SALE_VALIDATE"/);
    assert.match(script, /saleReady !== true/);
    assert.doesNotMatch(script, /testReady|testCatalogReady|testRuntimeAvailable|testPersisted/);
    assert.doesNotMatch(script, /TPV_TEST_|sesión de prueba|venta de prueba|prueba V1/);
    assert.match(script, /selectCatalogItem/);
    assert.match(script, /CATALOG_VARIANTS/);
    assert.match(script, /call\("CUSTOMERS_SEARCH"/);
    const saleWriteBlock = controller.match(/case "SALE_REGISTER": \{([\s\S]*?)case "CASH_MOVEMENT":/)?.[1] || "";
    assert.match(saleWriteBlock, /return registrarVenta\(\{/);
    const saleLineNormalizer = controller.slice(
        controller.indexOf("function normalizeSaleLines(payload)"),
        controller.indexOf("function normalizeRefundLineItems", controller.indexOf("function normalizeSaleLines(payload)"))
    );
    assert.match(saleLineNormalizer, /itemId,/);
    assert.match(saleLineNormalizer, /tipoLinea,/);
    assert.match(saleLineNormalizer, /const cantidad = Number\(line\.cantidad\)/);
    assert.match(saleWriteBlock, /const lineas = normalizeSaleLines\(payload\)/);
    assert.match(saleWriteBlock, /idempotencyKey: saleUuidV4Key\(payload\.idempotencyKey\)/);
    assert.doesNotMatch(saleWriteBlock, /precioUnitario|descuentoImporte|impuestosImporte|subtotalNeto|impuestosTotal|totalVenta/);
    assert.match(controller, /case "SALE_VALIDATE":[\s\S]*?return validarVentaBorrador\(\{[\s\S]*?lineas,[\s\S]*?pagos: normalizeSalePayments\(payload\.payments\)/);
    assert.match(controller, /case "SALE_REGISTER":[\s\S]*?pagos: normalizeSalePayments\(payload\.payments\)/);
    assert.match(script, /function parseLocalizedAmount/);
    assert.match(script, /function keyedAction/);
    assert.match(script, /sessionStorage\.setItem\(storageKey, key\)/);
    assert.match(script, /response\.status === "PENDING"/);
    assert.match(script, /outcomeUnknown:\s*true/);
    assert.match(script, /operationMayContinue:\s*true/);
    assert.match(script, /collect\.id = "collectPendingPayment"/);
    assert.match(script, /payload\.cashReceivedConfirmed = true/);
    assert.match(script, /payload\.externalPaymentConfirmed = true/);
    assert.match(script, /sale\.auditPersisted === false/);
    assert.match(script, /saleData\.auditErrorCode \|\| "TPV_SALE_AUDIT_WRITE_FAILED"/);
    assert.match(script, /falló la persistencia de auditoría \(" \+ auditErrorCode \+ "\)[\s\S]*?\{ persistent: true \}/);
    assert.match(script, /call\("SALE_COLLECT_PAYMENT"/);
    assert.match(script, /const canResolvePayment = sale\.orderPersisted === true &&[\s\S]*?state\.session\?\.operationalStatus === "ABIERTA"/);
    assert.doesNotMatch(script, /accessCanOperate|operationalWritesAvailable|permissionsStatus|accessState/);
    assert.match(script, /TPV_CASH_PAYMENT_CONFIRMATION_REQUIRED/);
    assert.match(script, /TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED/);
    assert.match(script, /TPV_ORDER_CANCELLATION_CONFIRMATION_REQUIRED/);
    assert.match(script, /call\("SALE_CANCEL_PENDING"/);
    assert.match(script, /saleData\.status === "CANCELADA"[\s\S]*?saleData\.cancellationPersisted === true/);
    assert.match(script, /sale\.status === "PENDING_PAYMENT"[\s\S]*?sale\.orderStatus\)\)/);
});

test("TPV fiscal quotes expose readiness blockers and enable confirmed offline cash, card and Bizum", async () => {
    const html = await read("%23htmlTPV.txt");
    assert.match(html, /id="tax"[^>]*disabled/);
    assert.match(html, /Impuestos \(cálculo fiscal Wix\)/);
    assert.match(html, /call\("SALE_VALIDATE"/);
    assert.match(html, /data-method="TARJETA"/);
    assert.match(html, /data-method="TARJETA" disabled/);
    assert.match(html, /data-method="BIZUM"/);
    assert.match(html, /data-method="BIZUM" disabled/);
    assert.match(html, /data-method="BONO"/);
    assert.match(html, /data-method="BONO" disabled/);
    assert.match(html, /data-method="TARJETA_REGALO"/);
    assert.match(html, /data-method="TARJETA_REGALO" disabled/);
    assert.match(html, /data-method="OTROS"/);
    assert.match(html, /data-method="OTROS" disabled/);
    assert.match(html, /Efectivo, tarjeta con datáfono externo o Bizum/);
    assert.match(html, /Saldo no verificable en esta versión/);
    assert.match(html, /state\.saleQuote\.totalVenta/);
    assert.match(html, /state\.busy !== true/);
    assert.match(html, /Procesando la operación; los controles de cobro permanecen bloqueados/);
    assert.match(html, /function setBusy\(value\)[\s\S]*?renderPaymentSummary\(\)/);
    assert.match(html, /paymentStatus/);
    assert.match(html, /Referencia de pago/);
    assert.match(html, /sale\.ledgerPersisted === true/);
    assert.match(html, /sale\.requiresReconciliation === true/);
    assert.doesNotMatch(html, /state\.operationalWritesAvailable|state\.permissionsStatus|accessState|accessCanOperate/);
    assert.doesNotMatch(html, /state\\.capabilities|BUTTON_CAPABILITIES|SESSION_REQUIRED_CAPABILITIES/);
    assert.match(html, /state\.session\?\.operationalStatus === "ABIERTA"/);
    assert.doesNotMatch(html, /state\.session\?\.status === "OPEN"/);
    assert.match(html, /Abre una sesión de caja activa antes de registrar la venta/);
    assert.match(html, /function applyNativeWixContext\(context\)/);
    assert.doesNotMatch(html, /state\.permissionsStatus|state\.permissions = accessState|No se han podido verificar los permisos del TPV/);
    assert.match(html, /!\["EFECTIVO", "TARJETA", "BIZUM"\]\.includes\(button\.dataset\.method\)/);
    assert.match(html, /state\.payments = \[\{[\s\S]*?method: "EFECTIVO"/);
    assert.match(html, /const appliedMinor = Math\.min\(tenderedMinor, totalMinor\)/);
    assert.match(html, /Math\.abs\(tenderedScaled - tenderedMinor\) > 1e-7/);
    assert.match(html, /Confirmar cobro en efectivo/);
    assert.match(html, /payments: selectedPayments/);
    assert.match(html, /const paymentConfirmed = saleData\.paymentStatus === "PAID"/);
    assert.match(html, /const readbackData = readback\?\.data \?\? readback/);
    assert.match(html, /readbackData\?\.found !== true \|\| readbackData\?\.persisted !== true[\s\S]*?sessionStorage\.removeItem\("tpv_key_SALE"\)/);
    assert.match(html, /catch \(operationError\)[\s\S]*?error\(operationError\);[\s\S]*?return false;/);
    assert.match(html, /const STATE_SYNCHRONIZED_OPERATIONS = new Set\(/);
    assert.match(html, /async function executeSynchronizedCall\([\s\S]*?await refreshCashState\(\);[\s\S]*?callRaw\(type, payload, responseType\)[\s\S]*?await refreshCashState\(\)/);
    assert.match(html, /TPV_POST_OPERATION_REFRESH_FAILED/);
    assert.match(html, /state\.cashStateSyncStatus = "SYNCED"/);
    assert.match(html, /function call\(type, payload, responseType\)[\s\S]*?stateSyncQueue\.then/);
    assert.match(html, /function runOperation\(fn\)[\s\S]*?return await fn\(\)/);
    assert.match(html, /function applyCatalogBootstrap\(bootstrap\)/);
    assert.match(html, /applyCatalogBootstrap\(bootstrap\)/);


    assert.doesNotMatch(html, /testRuntimeAvailable|testReady|testCatalogReady|testPersisted|TPV_TEST_/);

    const controller = await read("src/public/tpvPageController.js");
    assert.match(controller, /async function dispatch\(message\)/);
    assert.match(controller, /validarVentaBorrador/);
    assert.match(controller, /registrarVenta/);
    assert.match(controller, /requiresReconciliation/);
    const sales = await read("src/backend/tpv/tpvVentas.web.js");
    const preparation = await read("src/backend/tpv/tpvSalePreparation.js");
    assert.match(sales, /saleReady: saleReadinessBlockers\.length === 0/);
    assert.match(sales, /PENDING_PAYMENT/);
    assert.match(sales, /BUSINESS_COLLECTIONS\.TRANSACCIONES_TPV/);
    assert.match(preparation, /getWixTaxConfiguration/);
    assert.match(preparation, /assertWixTaxCalculation/);
    assert.match(preparation, /taxCalculation\.calculateTax/);
    assert.doesNotMatch(preparation, /taxSettings\.getTaxSettings/);
    assert.match(preparation, /auth\.elevate/);
});

test("TPV controller parses localized amounts without guessing ambiguous separators", async () => {
    const controller = await read("src/public/tpvPageController.js");
    const numericSource = controller.match(/function numeric\([\s\S]*?\n}\n/)?.[0];
    assert.ok(numericSource, "controller numeric normalizer must exist");
    const context = { toMinorUnitsExact };
    new Script(numericSource + "\nglobalThis.numeric = numeric;").runInNewContext(context);
    assert.equal(context.numeric("12,50", "AMOUNT"), 12.5);
    assert.equal(context.numeric("12.50", "AMOUNT"), 12.5);
    assert.equal(context.numeric("1.234,56", "AMOUNT"), 1234.56);
    assert.equal(context.numeric("1,234.56", "AMOUNT"), 1234.56);
    assert.throws(() => context.numeric("1.234", "AMOUNT"), /TPV_INVALID_AMOUNT/);
    assert.throws(() => context.numeric("12,345", "AMOUNT"), /TPV_INVALID_AMOUNT/);
    assert.throws(() => context.numeric(12.345, "AMOUNT"), /TPV_INVALID_AMOUNT/);
});

test("product selection resolves a concrete Catalog V3 variant and fails closed on unknown stock", async () => {
    const html = await read("%23htmlTPV.txt");
    const catalog = await read("src/backend/tpv/tpvCatalogo.web.js");
    assert.match(html, /if \(item\.tipoLinea === "PRODUCTO"\) \{/);
    assert.match(html, /if \(variants\.length === 1\)[\s\S]*?selected\.varianteId/);
    assert.match(html, /typeof variant\.varianteId === "string"/);
    assert.match(catalog, /variant\.inventoryStatus\?\.inStock === true/);
    assert.match(catalog, /variant\.inventoryStatus\s*\?\.preorderEnabled === true/);
    assert.match(catalog, /toMinorUnitsStrict\(raw, "CATALOG_PRICE"\)/);
});

test("sale receipt helpers are shared outside renderTicket and each confirmed partial opens its receipt", async () => {
    const widget = await read("%23htmlTPV.txt");
    const renderTicket = widget.indexOf("function renderTicket()");
    const storeLastSale = widget.indexOf("function storeLastSale(saleData, fallbackSessionId)");
    const normalizeSaleResponse = widget.indexOf("function normalizeSaleResponse(saleData)");
    const presenter = widget.indexOf("function showSaleReceipt(saleData)");
    const collectPendingSale = widget.indexOf("function collectPendingSale(sale)");
    const cancelPendingSale = widget.indexOf("function cancelPendingSale(sale)");
    const receiptStart = widget.indexOf("function saleReceiptHtml(sale)");
    const receiptEnd = widget.indexOf("function refundReceiptHtml(refund)", receiptStart);
    const receipt = widget.slice(receiptStart, receiptEnd);
    assert.ok(storeLastSale >= 0 && storeLastSale < renderTicket, "storeLastSale must be visible to persistSale");
    assert.ok(normalizeSaleResponse >= 0 && normalizeSaleResponse < renderTicket, "sale response normalization must be shared");
    assert.ok(presenter >= 0 && presenter < renderTicket, "receipt presenter must be shared");
    assert.ok(collectPendingSale >= 0 && collectPendingSale < renderTicket, "payment resolver must not be recreated during ticket rendering");
    assert.ok(cancelPendingSale >= 0 && cancelPendingSale < renderTicket, "sale cancellation helper must be shared");
    assert.ok(receiptStart >= 0 && receiptEnd > receiptStart);
    assert.match(receipt, /sale\.lastPayment \|\| selection\[selection\.length - 1\]/);
    assert.match(receipt, /JUSTIFICANTE DE PAGO PARCIAL/);
    assert.match(receipt, /Pago de este justificante/);
    assert.match(receipt, /SALDO PENDIENTE/);
    assert.match(receipt, /pendingMinor > 0/);
    assert.match(widget, /if \(hasConfirmedPayment\) \{[\s\S]*?showSaleReceipt\(saleData\)/);
    assert.match(widget, /if \(confirmedIntent\) \{[\s\S]*?showSaleReceipt\(saleData\)/);
});

test("a sale with a fully recorded payment but pending audit can be reconciled without another tender", async () => {
    const widget = await read("%23htmlTPV.txt");
    const controller = await read("src/public/tpvPageController.js");
    const sales = await read("src/backend/tpv/tpvVentas.web.js");
    assert.match(widget, /const reconciliationOnly = sale\.requiresReconciliation === true && !existingPayment/);
    assert.match(widget, /Reconciliar sin cobrar/);
    assert.match(widget, /Esta acción solo reintentará la auditoría y conciliación/);
    assert.match(controller, /if \(payload\.amount !== undefined && payload\.amount !== null\)/);
    assert.match(sales, /const auditOnlyReconciliation = current\.requiresReconciliation === true &&[\s\S]*?!hasUnresolvedPaymentIntent/);
    assert.match(sales, /if \(auditOnlyReconciliation\) \{[\s\S]*?persistSaleAuditEntries\([\s\S]*?includePayment: true/);
});

test("TPV payment controller normalizes cash and externally confirmed card/Bizum", async () => {
    const controller = await read("src/public/tpvPageController.js");
    const optionalString = controller.match(/function optionalString\([\s\S]*?\n}\n/)?.[0];
    const numeric = controller.match(/function numeric\([\s\S]*?\n}\n/)?.[0];
    const normalizer = controller.match(/function normalizeSalePayments\([\s\S]*?\n}\n/)?.[0];
    assert.ok(optionalString, "optionalString normalizer must exist");
    assert.ok(numeric, "numeric normalizer must exist");
    assert.ok(normalizer, "sale payment normalizer must exist");
    const context = { toMinorUnitsExact };
    new Script("const MAX_KEY_LEN = 120;\n" + optionalString + "\n" + numeric + "\n" + normalizer + "\nglobalThis.normalizeSalePayments = normalizeSalePayments;").runInNewContext(context);
    assert.deepEqual(JSON.parse(JSON.stringify(context.normalizeSalePayments([{ method: "EFECTIVO", amount: 20, change: 4.5 }]))),
        [{ medioPago: "EFECTIVO", importe: 20, importeCambio: 4.5 }]);
    assert.deepEqual(JSON.parse(JSON.stringify(context.normalizeSalePayments([{ method: "TARJETA", amount: 20, change: 0, externalReference: "TPV-84721", externalPaymentConfirmed: true }]))),
        [{ medioPago: "TARJETA", importe: 20, importeCambio: 0, externalReference: "TPV-84721", externalPaymentConfirmed: true }]);
    assert.deepEqual(JSON.parse(JSON.stringify(context.normalizeSalePayments([{ method: "BIZUM", amount: 20, change: 0, externalReference: "BIZUM-84721", externalPaymentConfirmed: true }]))),
        [{ medioPago: "BIZUM", importe: 20, importeCambio: 0, externalReference: "BIZUM-84721", externalPaymentConfirmed: true }]);
    assert.deepEqual(JSON.parse(JSON.stringify(context.normalizeSalePayments(undefined))), []);
    assert.throws(() => context.normalizeSalePayments([{ method: "TARJETA", amount: 20, change: 0 }]), /TPV_EXTERNAL_PAYMENT_REFERENCE_REQUIRED/);
    assert.throws(() => context.normalizeSalePayments([{ method: "BIZUM", amount: 20, change: 0, externalReference: "BIZUM-1" }]), /TPV_EXTERNAL_PAYMENT_CONFIRMATION_REQUIRED/);
    assert.throws(() => context.normalizeSalePayments([{ method: "BONO", amount: 20, change: 0 }]), /TPV_PAYMENT_METHOD_UNSUPPORTED/);
    assert.throws(() => context.normalizeSalePayments([{ method: "EFECTIVO", amount: 10, change: 0 }, { method: "EFECTIVO", amount: 10, change: 0 }]), /TPV_PAYMENT_BATCH_UNSUPPORTED/);
    assert.throws(() => context.normalizeSalePayments([{ method: "EFECTIVO", amount: 0, change: 0 }]), /TPV_INVALID_PAYMENT_AMOUNT/);
    assert.throws(() => context.normalizeSalePayments([{ method: "EFECTIVO", amount: 10, change: 10.01 }]), /TPV_INVALID_PAYMENT_CHANGE/);
});



test("TPV keyedAction clears terminal keys and preserves uncertain/unpersisted outcomes", async () => {
    const html = await read("%23htmlTPV.txt");
    const keyedAction = html.match(/function keyedAction\([\s\S]*?\n  \}/)?.[0];
    assert.ok(keyedAction, "keyedAction helper must exist");

    const execute = async (callImpl) => {
        const values = new Map();
        const sessionStorage = {
            getItem: (key) => values.get(key) ?? null,
            setItem: (key, value) => values.set(key, value),
            removeItem: (key) => values.delete(key),
        };
        const context = {
            sessionStorage,
            crypto: { randomUUID: () => "12345678-1234-4234-8234-123456789abc" },
            randomToken: () => "test-token",
            call: callImpl,
        };
        new Script(`${keyedAction}\nglobalThis.keyedAction = keyedAction;`).runInNewContext(context);
        let error = null;
        try {
            await context.keyedAction("SALE", "SALE_REGISTER", { total: 10 }, "SALE_REGISTER_RES");
        } catch (caught) {
            error = caught;
        }
        return { key: values.get("tpv_key_SALE") ?? null, error };
    };

    const persistedPending = await execute(async () => ({
        status: "PENDING",
        data: { persisted: true, paymentStatus: "PENDING", requiresReconciliation: true },
    }));
    assert.equal(persistedPending.key, null, "known persisted PENDING releases the UI key for the next ticket");
    assert.equal(persistedPending.error, null);

    const unpersistedPending = await execute(async () => ({
        status: "PENDING",
        data: { persisted: false, requiresReconciliation: true },
    }));
    assert.ok(unpersistedPending.key);
    assert.equal(unpersistedPending.error, null);

    const pendingWithoutPersistence = await execute(async () => ({
        status: "PENDING",
        data: null,
    }));
    assert.ok(pendingWithoutPersistence.key);
    assert.equal(pendingWithoutPersistence.error, null);

    const successWithoutPersistence = await execute(async () => ({
        status: "SUCCESS",
        data: { persisted: false },
    }));
    assert.ok(successWithoutPersistence.key);
    assert.equal(successWithoutPersistence.error, null);

    const persistedSuccess = await execute(async () => ({
        status: "SUCCESS",
        data: { persisted: true },
    }));
    assert.equal(persistedSuccess.key, null);
    assert.equal(persistedSuccess.error, null);

    const persistedError = await execute(async () => {
        const failure = new Error("projection pending");
        failure.persisted = true;
        throw failure;
    });
    assert.ok(persistedError.key);
    assert.equal(persistedError.error?.persisted, true);

    const knownFailure = await execute(async () => {
        const failure = new Error("validation");
        failure.code = "TPV_INVALID_INPUT";
        throw failure;
    });
    assert.equal(knownFailure.key, null);
    assert.equal(knownFailure.error?.code, "TPV_INVALID_INPUT");

    const unknownOutcome = await execute(async () => {
        const failure = new Error("unknown outcome");
        failure.outcomeUnknown = true;
        failure.operationMayContinue = true;
        throw failure;
    });
    assert.ok(unknownOutcome.key);
    assert.equal(unknownOutcome.error?.outcomeUnknown, true);
});

test("TPV production UI has no payment simulator and records only confirmed offline payments", async () => {
    const html = await read("%23htmlTPV.txt");
    const controller = await read("src/public/tpvPageController.js");
    const nativeCommerce = await read("src/backend/tpv/tpvNativeCommerce.js");
    assert.doesNotMatch(html, /simulatePayment|paymentSimulationResult|PAYMENT_SIMULATE|TPV_SIMULATOR/);
    assert.doesNotMatch(controller, /PAYMENT_SIMULATE|tpvPaymentSimulation/);
    assert.match(html, /externalPaymentReference/);
    assert.match(html, /externalPaymentConfirmed/);
    assert.match(nativeCommerce, /offlinePayment: true/);
    assert.match(nativeCommerce, /userDefinedName: \{ custom: config\.custom \}/);
    assert.match(nativeCommerce, /does not collect or authorize money|never charges money/);
});


test("TPV catalog search, category exploration and individual ticket removal stay wired", async () => {
    const html = await read("%23htmlTPV.txt");
    const script = html.split("<script>")[1]?.split("</script>")[0] || "";
    assert.doesNotThrow(() => new Script(script));
    assert.match(html, /id="catalogSearch"[^>]*type="search"/);
    assert.match(html, /id="catalogCategoryTree"[^>]*aria-label="Explorar catálogo por categorías"/);
    assert.match(script, /function catalogCategoryPath\(item\)/);
    assert.match(script, /function applyCatalogFilters\(\)/);
    assert.match(script, /name\.includes\(query\) \|\| description\.includes\(query\)/);
    assert.match(script, /path\.startsWith\(category \+ " \/ "\)/);
    assert.match(script, /\$\("catalogSearch"\)\.addEventListener\("input"/);
    assert.match(script, /remove\.dataset\.action = "remove"/);
    assert.match(script, /remove\.setAttribute\("aria-label", "Eliminar "/);
    assert.match(script, /else if \(btn\.dataset\.action === "remove"\) \{\s*state\.items\.splice\(idx, 1\);/);
    assert.match(html, /\.ticket-line \.ticket-remove/);
    assert.match(html, /@media \(min-width:800px\) and \(max-width:1199px\) and \(orientation:landscape\)/);
    assert.match(html, /grid-template-columns:minmax\(155px,\.72fr\) minmax\(290px,1\.35fr\) minmax\(190px,\.9fr\)/);
});


test("TPV Marian brand visual layer uses Avenir light, uppercase labels and one-column commercial catalog rows", async () => {
    const html = await read("%23htmlTPV.txt");
    const script = html.split("<script>")[1]?.split("</script>")[0] || "";
    assert.match(html, /id="mm-tpv-final-visual-system"/);
    assert.match(html, /font-family:"Avenir Next","Avenir","Avenir LT Std",Arial,sans-serif;font-weight:300/);
    assert.match(html, /#tpvApp h1,#tpvApp h2,#tpvApp h3[\s\S]*?text-transform:uppercase/);
    assert.match(html, /#tpvApp \.catalog-list\{display:flex!important;flex-direction:column!important/);
    assert.match(script, /className = "catalog-item-heading"/);
    assert.match(script, /className = "catalog-item-name"/);
    assert.match(script, /className = "catalog-item-category"/);
    assert.match(script, /className = "catalog-item-description"/);
    assert.match(script, /className = "catalog-item-duration"/);
    assert.match(html, /data-tpv-help="true"/);
    assert.match(html, /button\[data-tpv-help="true"\]:hover::after/);
    assert.match(html, /cashIn: "Registra una entrada de efectivo/);
    assert.match(html, /cashOut: "Registra una salida de efectivo/);
    assert.match(html, /refund: "Inicia el flujo autorizado de devolución/);
});

test("TPV exposes numeric keypad and catalog discovery without client-side role/member/staff filtering", async () => {
    const html = await read("%23htmlTPV.txt");
    const controller = await read("src/public/tpvPageController.js");
    assert.match(html, /id="numericPadPanel"/);
    assert.match(html, /id="numericPad"[^>]*aria-label="Teclado numérico del importe"/);
    for (const digit of ["0","1","2","3","4","5","6","7","8","9"]) {
        assert.match(html, new RegExp('data-payment-key="' + digit + '"'));
    }
    assert.match(html, /id="catalogSearch"[^>]*type="search"/);
    assert.match(html, /id="catalogCategoryTree"/);
    assert.doesNotMatch(html, /roleFilter|memberRoleFilter|bookingsStaffFilter|filterByMemberId|allowedMemberIds/);
    assert.match(controller, /const contextStatus = "SUCCESS"/);
    assert.match(controller, /Backend WebMethods independently authorize MEMBER TPV roles/);
    assert.match(controller, /connected Bookings Staff record and configured website role/);
});


test("TPV session controls place opening, manual X and manual Z together in the session bar", async () => {
    const html = await read("%23htmlTPV.txt");
    const sessionBar = html.split('<div class="bar session-bar"')[1]?.split("</div>")[0] || "";
    assert.match(sessionBar, /class="session-actions"[^>]*aria-label="Operaciones manuales de caja"/);
    assert.match(sessionBar, /id="openCash"/);
    assert.match(sessionBar, /id="ticketX"/);
    assert.match(sessionBar, /id="ticketZ"/);
    assert.doesNotMatch(html, /Barra inferior: Control X y Cierre Z/);
    assert.match(html, /operationalStatus === "ABIERTA"/);
    assert.match(html, /state\.session\?\.canOpenSession === true/);
    assert.match(html, /state\.busy \|\| isOpen \|\| !canOpenSession/);
    assert.match(html, /function refreshCashState\(\)/);
    assert.match(html, /TICKET_X/);
    assert.match(html, /TICKET_Z/);
});
