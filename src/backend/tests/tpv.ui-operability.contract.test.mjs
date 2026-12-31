import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const repoRoot = new URL("../../../", import.meta.url);
const repoRootPath = fileURLToPath(repoRoot);
const source = (path) => readFile(
    path.startsWith("#") ? resolve(repoRootPath, path) : new URL(path, repoRoot),
    "utf8"
);

function htmlScripts(html) {
    return [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
        .map((match) => match[1])
        .join("\n");
}

test("TPV static buttons are wired or explicitly marked unavailable", async () => {
    const html = await source("#htmlTPV.txt");
    const scripts = htmlScripts(html);
    const buttonAttributes = [...html.matchAll(/<button\b([^>]*)>/gi)]
        .map((match) => match[1]);
    const buttonIds = [...new Set(buttonAttributes
        .map((attributes) => attributes.match(/\bid=["']([^"']+)["']/i)?.[1])
        .filter(Boolean))];
    const wiredIds = new Set([...scripts.matchAll(
        /\$\(["']([^"']+)["']\)\.(?:onclick|addEventListener)\s*(?:=|\()/g
    )].map((match) => match[1]));
    const unwired = buttonIds.filter((id) => !wiredIds.has(id));

    assert.ok(buttonAttributes.length >= 50, "the full TPV button inventory must be inspected");
    assert.ok(buttonIds.length >= 30, "the static control inventory must remain complete");
    assert.deepEqual(unwired, ["tabPersonalizada"],
        "only the intentionally unavailable custom-tariff tab may lack a click handler");

    const customTab = buttonAttributes.find((attributes) =>
        /\bid=["']tabPersonalizada["']/i.test(attributes)
    );
    assert.match(customTab || "", /\bdisabled\b/);
    assert.match(customTab || "", /Pendiente de clasificación fiscal y autorización de descuentos/);
    for (const method of ["BONO", "TARJETA_REGALO", "OTROS"]) {
        const control = buttonAttributes.find((attributes) =>
            new RegExp(`data-method=["']${method}["']`).test(attributes)
        );
        assert.match(control || "", /\bdisabled\b/,
            method + " must remain visibly unavailable until its payment contract exists");
    }

    for (const selector of [
        "button[data-action]",
        "button[data-payment-key]",
        "button[data-method]",
        "[data-remove-payment]",
    ]) {
        assert.ok(scripts.includes(selector), "dynamic control selector must be wired: " + selector);
    }
    assert.match(scripts, /dataset\.action/);
    assert.match(scripts, /dataset\.paymentKey/);
});

test("TPV bridge request allowlist and dispatcher cover every declared operation", async () => {
    const html = htmlScripts(await source("#htmlTPV.txt"));
    const controller = await source("src/public/tpvPageController.js");
    const requestBlock = controller.match(/const REQUEST_TYPES = Object\.freeze\(\[([\s\S]*?)\]\);/);
    assert.ok(requestBlock, "controller must declare a request allowlist");
    const requestTypes = [...requestBlock[1].matchAll(/["']([A-Z0-9_]+)["']/g)]
        .map((match) => match[1])
        .sort();
    const dispatchCases = [...controller.matchAll(/case ["']([A-Z0-9_]+)["']\s*:/g)]
        .map((match) => match[1])
        .sort();

    assert.deepEqual(dispatchCases, requestTypes,
        "every accepted bridge request must have exactly one dispatch case");

    for (const operationSet of ["READ_OPERATIONS", "WRITE_OPERATIONS"]) {
        const block = html.match(new RegExp(
            "const " + operationSet + " = Object\\.freeze\\(new Set\\(\\[([\\s\\S]*?)\\]\\)\\);"
        ));
        assert.ok(block, operationSet + " must be declared in the widget");
        const operations = [...block[1].matchAll(/["']([A-Z0-9_]+)["']/g)]
            .map((match) => match[1]);
        for (const operation of operations) {
            assert.ok(requestTypes.includes(operation),
                operationSet + " operation must be accepted by the page controller: " + operation);
        }
    }
});

test("TPV page UI uses Wix native page ACL only; no role or capability visibility gate", async () => {
    const html = await source("#htmlTPV.txt");
    const controller = await source("src/public/tpvPageController.js");
    const page = await source("src/pages/TPV.yl5th.js");

    for (const legacyGate of [
        "state.access",
        "CONTROL_CAPABILITY_BY_ID",
        "canOperateTpv",
        "canRegisterSales",
        "canRegisterCashMovements",
        "canRefund",
        "canViewAudit",
        "canExport",
        "canCloseCash",
    ]) {
        assert.equal(html.includes(legacyGate), false, "HTML must not filter controls using " + legacyGate);
    }
    assert.equal(controller.includes("getTpvAccessContext"), false);
    assert.match(page, /initializeTpvPage\(widget\)/);
    assert.match(html, /aria-live=["']polite["']/);
    assert.match(html, /aria-modal=["']true["']/);
    assert.match(html, /:focus-visible/);
    assert.match(html, /prefers-reduced-motion/);
    assert.match(html, /min-height:\s*48px/);
    assert.match(html, /function handleModalKeydown/);
    assert.match(html, /modalReturnFocus/);
});

test("TPV Wix adapters and CMS repository stay aligned with native sources", async () => {
    const config = await source("src/backend/internalConfig.js");
    const dataAccess = await source("src/backend/dataAccess.js");
    const repository = await source("src/backend/tpv/tpvRepository.js");
    const catalog = await source("src/backend/tpv/tpvCatalogo.web.js");
    const salePreparation = await source("src/backend/tpv/tpvSalePreparation.js");
    const commerce = await source("src/backend/tpv/tpvNativeCommerce.js");
    const directory = await source("src/backend/tpv/tpvNativeDirectory.js");
    const reservations = await source("src/backend/tpv/tpvReservas.web.js");
    const bookingCore = await source("src/backend/booking/bookingCore.js");
    const dataHooks = await source("src/backend/data.js");

    assert.match(config, /CAJA_ACTUAL: "CajaActual"/);
    assert.match(config, /MOVIMIENTOS_CAJA: "MovimientosCaja"/);
    assert.match(config, /TRANSACCIONES_TPV: "TransaccionesTPV"/);
    assert.match(config, /CONTROL_OPERATIVO: "ControlOperativo"/);
    assert.match(config, /CITAS_F2: "CitasF2"/);
    assert.match(dataAccess, /from "@wix\/data"/);
    assert.match(dataAccess, /auth\.elevate/);
    assert.match(repository, /BUSINESS_COLLECTIONS\.TRANSACCIONES_TPV/);
    assert.match(repository, /BUSINESS_COLLECTIONS\.MOVIMIENTOS_CAJA/);
    assert.match(repository, /OPERATIONAL_COLLECTIONS\.CONTROL_OPERATIVO/);

    assert.match(catalog, /from "@wix\/bookings"/);
    assert.match(catalog, /from "@wix\/stores"/);
    assert.match(salePreparation, /services\.queryServices/);
    assert.match(salePreparation, /productsV3\.getProduct/);
    assert.match(salePreparation, /taxCalculation\.calculateTax/);
    assert.match(commerce, /orders\.createOrder/);
    assert.match(commerce, /orderTransactions\.addPayments/);
    assert.match(commerce, /orderBilling\.getOrderRefundability/);
    assert.match(directory, /contactsV5/);
    assert.match(reservations, /extendedBookings\.queryExtendedBookings/);
    assert.match(dataHooks, /fieldName === "dateYmd"/);
    assert.match(dataHooks, /"slotStart", "slotEnd", "dateYmd"/);
    assert.match(bookingCore, /BOOKING_FIELDS\.SLOT_START, startDate/);
    assert.match(bookingCore, /BOOKING_FIELDS\.SLOT_END, endDate/);
    assert.doesNotMatch(bookingCore, /eq\(BOOKING_FIELDS\.DATE_YMD, dateYmd\)/);
});

test("TPV cashier read does not create CajaActual; explicit session open owns bootstrap", async () => {
    const cash = await source("src/backend/tpv/tpvCaja.web.js");
    const readStart = cash.indexOf("export const obtenerEstadoCaja");
    const readEnd = cash.indexOf("export const reconciliarCajaLegacy", readStart);
    const readBlock = cash.slice(readStart, readEnd);
    const openStart = cash.indexOf("export const abrirSesionCaja");
    const openEnd = cash.indexOf("export const ", openStart + 20);
    const openBlock = cash.slice(openStart, openEnd > openStart ? openEnd : undefined);

    assert.ok(readStart >= 0 && readEnd > readStart);
    assert.match(readBlock, /Reads never create state/);
    assert.match(readBlock, /NOT_INITIALIZED/);
    assert.match(readBlock, /canOpenSession/);
    assert.match(openBlock, /initializeTpvCaja\(traceId\)/);
});
