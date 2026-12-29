import assert from "node:assert/strict";
import { bookings, extendedBookings, services, staffMembers } from "@wix/bookings";
import { contactsV5 } from "@wix/crm";
import { catalogVersioning, productsV3 } from "@wix/stores";
import { manualTaxMappings, taxCalculation, taxGroups, taxRegions, taxSettings, orderBilling } from "@wix/ecom";

assert.equal(typeof services?.queryServices, "function", "@wix/bookings services.queryServices must be exported");
assert.equal(typeof catalogVersioning?.getCatalogVersion, "function", "@wix/stores catalogVersioning.getCatalogVersion must be exported");
assert.equal(typeof productsV3?.queryProducts, "function", "@wix/stores productsV3.queryProducts must be exported");
assert.equal(typeof productsV3?.getProduct, "function", "@wix/stores productsV3.getProduct must be exported");
assert.equal(typeof taxCalculation?.listTaxCalculators, "function", "@wix/ecom taxCalculation.listTaxCalculators must be exported");
assert.equal(typeof taxCalculation?.calculateTax, "function", "@wix/ecom taxCalculation.calculateTax must be exported");
assert.equal(typeof taxRegions?.queryTaxRegions, "function", "@wix/ecom taxRegions.queryTaxRegions must be exported");
assert.equal(typeof taxGroups?.listDefaultTaxGroupsByAppIds, "function", "@wix/ecom taxGroups.listDefaultTaxGroupsByAppIds must be exported");
assert.equal(typeof manualTaxMappings?.listManualTaxMappings, "function", "@wix/ecom manualTaxMappings.listManualTaxMappings must be exported");
assert.equal(typeof taxSettings?.getTaxSettings, "function", "@wix/ecom taxSettings.getTaxSettings must be exported");
assert.equal(typeof orderBilling?.getOrderRefundability, "function", "@wix/ecom orderBilling.getOrderRefundability must be exported");
assert.equal(typeof orderBilling?.calculateRefund, "function", "@wix/ecom orderBilling.calculateRefund must be exported");
assert.equal(typeof orderBilling?.refundPayments, "function", "@wix/ecom orderBilling.refundPayments must be exported");

process.stdout.write("Wix TPV SDK contracts OK: Bookings services, Stores Catalog V3 and eCommerce tax calculation\n");

assert.equal(typeof staffMembers?.queryStaffMembers, "function", "@wix/bookings staffMembers.queryStaffMembers must be exported");
assert.equal(typeof bookings?.confirmOrDeclineBooking, "function", "@wix/bookings bookings.confirmOrDeclineBooking must be exported");
assert.equal(typeof extendedBookings?.queryExtendedBookings, "function", "@wix/bookings extendedBookings.queryExtendedBookings must be exported");

assert.equal(typeof contactsV5?.searchContacts, "function", "@wix/crm contactsV5.searchContacts must be exported");
assert.equal(typeof contactsV5?.getContact, "function", "@wix/crm contactsV5.getContact must be exported");
