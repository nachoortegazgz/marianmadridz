const QA_CUSTOMER_NAME = "Nacho Ortega";
const QA_CUSTOMER_EMAIL = "nachoortegazgz@gmail.com";
const ANNOTATION_PATTERN = /^PRUEBA-\\d{8}-[A-Z0-9][A-Z0-9-]{2,31}$/;

export function validateTpvSharedCmsWriteAuthorization(env = {}) {
    if (env.WIX_TPV_SHARED_CMS_WRITE_AUTHORIZED !== "YES") {
        throw new Error("TPV_SHARED_CMS_WRITE_REQUIRES_EXPLICIT_AUTHORIZATION");
    }
    if (env.WIX_TPV_E2E_ALLOW_WRITES !== "YES") {
        throw new Error("TPV_E2E_WRITE_GATE_NOT_ENABLED");
    }
    const annotation = String(env.WIX_TPV_HUMAN_ANNOTATION || "").trim();
    if (!ANNOTATION_PATTERN.test(annotation)) {
        throw new Error("TPV_SHARED_CMS_WRITE_REQUIRES_PRUEBA_ANNOTATION");
    }
    if (String(env.WIX_QA_CUSTOMER_NAME || "").trim() !== QA_CUSTOMER_NAME ||
        String(env.WIX_QA_CUSTOMER_EMAIL || "").trim().toLowerCase() !== QA_CUSTOMER_EMAIL) {
        throw new Error("TPV_SHARED_CMS_WRITE_REQUIRES_DESIGNATED_QA_CUSTOMER");
    }
    if (env.WIX_TPV_TEST_CUSTOMER_CONFIRMED !== "YES") {
        throw new Error("TPV_SHARED_CMS_WRITE_REQUIRES_QA_CUSTOMER_CONFIRMATION");
    }
    return Object.freeze({
        authorized: true,
        dataPlane: "WIX_EDITOR_PREVIEW_SHARED_CMS",
        markerFormat: "PRUEBA-YYYYMMDD-SUFFIX",
        marker: annotation,
        customer: "DESIGNATED_QA_CUSTOMER",
    });
}

export const TPV_QA_CUSTOMER = Object.freeze({
    name: QA_CUSTOMER_NAME,
    email: QA_CUSTOMER_EMAIL,
});
