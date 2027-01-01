import test from "node:test";
import assert from "node:assert/strict";
import { validateTpvSharedCmsWriteAuthorization } from "../../scripts/wix-tpv-write-authorization.mjs";

const valid = {
    WIX_TPV_SHARED_CMS_WRITE_AUTHORIZED: "YES",
    WIX_TPV_E2E_ALLOW_WRITES: "YES",
    WIX_TPV_HUMAN_ANNOTATION: "PRUEBA-20270101-TPV001",
    WIX_QA_CUSTOMER_NAME: "Nacho Ortega",
    WIX_QA_CUSTOMER_EMAIL: "nachoortegazgz@gmail.com",
    WIX_TPV_TEST_CUSTOMER_CONFIRMED: "YES",
};

test("rejects shared-CMS writes without explicit authorization", () => {
    assert.throws(() => validateTpvSharedCmsWriteAuthorization({
        ...valid, WIX_TPV_SHARED_CMS_WRITE_AUTHORIZED: "NO",
    }), /TPV_SHARED_CMS_WRITE_REQUIRES_EXPLICIT_AUTHORIZATION/);
});

test("rejects shared-CMS writes when the operational write gate is absent", () => {
    assert.throws(() => validateTpvSharedCmsWriteAuthorization({
        ...valid, WIX_TPV_E2E_ALLOW_WRITES: "NO",
    }), /TPV_E2E_WRITE_GATE_NOT_ENABLED/);
});

test("rejects missing or malformed PRUEBA markers", () => {
    for (const marker of ["", "QA-20270101-TPV001", "PRUEBA-2027-TPV001", "PRUEBA-20270101"]) {
        assert.throws(() => validateTpvSharedCmsWriteAuthorization({
            ...valid, WIX_TPV_HUMAN_ANNOTATION: marker,
        }), /TPV_SHARED_CMS_WRITE_REQUIRES_PRUEBA_ANNOTATION/);
    }
});

test("rejects any customer other than the unique designated QA identity", () => {
    assert.throws(() => validateTpvSharedCmsWriteAuthorization({
        ...valid, WIX_QA_CUSTOMER_EMAIL: "other@example.com",
    }), /TPV_SHARED_CMS_WRITE_REQUIRES_DESIGNATED_QA_CUSTOMER/);
});

test("requires explicit confirmation of the designated QA customer", () => {
    assert.throws(() => validateTpvSharedCmsWriteAuthorization({
        ...valid, WIX_TPV_TEST_CUSTOMER_CONFIRMED: "NO",
    }), /TPV_SHARED_CMS_WRITE_REQUIRES_QA_CUSTOMER_CONFIRMATION/);
});

test("permits only the explicitly authorized, annotated, designated-customer path", () => {
    assert.deepEqual(validateTpvSharedCmsWriteAuthorization(valid), {
        authorized: true,
        dataPlane: "WIX_EDITOR_PREVIEW_SHARED_CMS",
        markerFormat: "PRUEBA-YYYYMMDD-SUFFIX",
        marker: "PRUEBA-20270101-TPV001",
        customer: "DESIGNATED_QA_CUSTOMER",
    });
});
