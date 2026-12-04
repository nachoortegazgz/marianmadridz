import test from "node:test";
import assert from "node:assert/strict";
import { isOrderEligibleForOriginalSaleRecovery } from "../compensation/compensationRecoveryCore.js";

test("original-sale fiscal recovery is allowed only while Wix confirms the order is paid", () => {
    assert.equal(isOrderEligibleForOriginalSaleRecovery("PAID"), true);
    assert.equal(isOrderEligibleForOriginalSaleRecovery("FULLY_PAID"), true);
    assert.equal(isOrderEligibleForOriginalSaleRecovery("PAID_FULL"), true);
    assert.equal(isOrderEligibleForOriginalSaleRecovery("FULLY_REFUNDED"), false);
    assert.equal(isOrderEligibleForOriginalSaleRecovery("PARTIALLY_REFUNDED"), false);
    assert.equal(isOrderEligibleForOriginalSaleRecovery("NOT_PAID"), false);
    assert.equal(isOrderEligibleForOriginalSaleRecovery(undefined), false);
});
