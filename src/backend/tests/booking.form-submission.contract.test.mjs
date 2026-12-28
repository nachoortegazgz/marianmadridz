import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const saga = await readFile(resolve(root, "src/backend/booking/bookingSaga.js"), "utf8");
const core = await readFile(resolve(root, "src/backend/booking/bookingCore.js"), "utf8");
const widget = await readFile(resolve(root, "#html1.txt"), "utf8");
const calendar = await readFile(resolve(root, "src/pages/Calendario de reservas 2.q39h6.js"), "utf8");

function section(source, startToken, endToken) {
    const start = source.indexOf(startToken);
    assert.ok(start >= 0, "missing section: " + startToken);
    const end = source.indexOf(endToken, start + startToken.length);
    assert.ok(end > start, "missing section end: " + endToken);
    return source.slice(start, end);
}

test("BOOKING-FORM-01 formSubmission keeps contactId only in contactDetails", () => {
    const writer = section(
        saga,
        "async function _createBookingElevated(",
        "// BLOCK 6 - VALIDACION RESPUESTA"
    );
    assert.match(writer, /safeOptions\.formSubmission/);
    assert.ok(
        writer.includes("safeBooking.contactDetails = contactId ? { contactId } : {};"),
        "Writer V2 must retain only contactId when formSubmission is present"
    );
});

test("BOOKING-FORM-02 formSubmission preserves custom fields and fills standard contact data", () => {
    const form = section(
        saga,
        "const suppliedFormSubmission = unsafePayload?.formSubmission;",
        "const bookedAddOns = _buildBookedAddOns"
    );
    for (const field of ["firstName", "lastName", "email", "phone"]) {
        assert.match(form, new RegExp(field + ": suppliedFormSubmission\\." + field));
    }
    assert.match(form, /\.\.\.suppliedFormSubmission/);
    assert.match(form, /const writerOptions = formSubmission \? \{ formSubmission \} : undefined/);
});

test("BOOKING-FORM-03 both dual phases receive the same optional formSubmission", () => {
    assert.match(saga, /bookingBodyF1,\s*writerOptions,\s*"F1"/);
    assert.match(saga, /bookingBodyF2,\s*writerOptions,\s*"F2"/);
});

test("BOOKING-ADDON-01 grouped widget selection carries group, quantity and IDs", () => {
    assert.match(widget, /groupMaxNumberOfAddOns/);
    assert.match(widget, /selectedAddOnSelections/);
    assert.match(widget, /addOnSelections:selectedAddOnSelections\(\)/);
    assert.match(widget, /addon-quantity/);
    assert.match(calendar, /validateAllowedAddonSelections/);
});

test("BOOKING-ADDON-02 writer uses Wix BookedAddOn V2 id and groupId fields", () => {
    assert.match(saga, /_buildBookedAddOns\(detectedAddonSelections,\s*serviceConfig\.addOnOptions\)/);
    assert.match(core, /const item = \{ _id: addOnId, groupId \}/);
    assert.match(core, /item\.quantity = quantity/);
});
