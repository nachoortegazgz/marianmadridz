/*
=============================================================================
MODULE: backend/aeatXadesClient.js
RESPONSIBILITY: Authenticated Wix-backend client for the isolated XAdES
signing service. Private keys and certificates remain outside Wix.
ENVIRONMENT: TEST_EXTERNAL only, as enforced by aeatSif.js.
=============================================================================
*/
import { getSecretValue } from "backend/secretAccess";
import { fetch } from "wix-fetch";
import { SECRETS } from "./mmSecrets.js";
import {
    buildAeatSignatureContract,
    requireAeatSigningAdapter,
    validateAeatSigningResponse,
} from "./aeatSif.js";

function _clientError(code) {
    return Object.assign(new TypeError(code), { code });
}

function _endpoint(value) {
    if (typeof value !== "string" || !value.trim()) {
        throw _clientError("AEAT_XADES_ADAPTER_NOT_CONFIGURED");
    }
    let parsed;
    try {
        parsed = new URL(value.trim());
    } catch {
        throw _clientError("AEAT_XADES_ADAPTER_ENDPOINT_INVALID");
    }
    if (parsed.protocol !== "https:" ||
        parsed.username ||
        parsed.password ||
        parsed.search ||
        parsed.hash) {
        throw new TypeError("AEAT_XADES_ADAPTER_ENDPOINT_INVALID");
    }
    return parsed.toString();
}

function _bearer(value) {
    if (typeof value !== "string" || value.trim().length < 24) {
        throw _clientError("AEAT_XADES_ADAPTER_NOT_CONFIGURED");
    }
    return value.trim();
}

export function createAeatXadesClient({
    getSecretValueImpl = getSecretValue,
    fetchImpl = fetch,
} = {}) {
    if (typeof getSecretValueImpl !== "function" || typeof fetchImpl !== "function") {
        throw _clientError("AEAT_XADES_ADAPTER_CLIENT_DEPENDENCY_INVALID");
    }

    return Object.freeze({
        async signXml(input) {
            const request = buildAeatSignatureContract(input);
            let endpoint;
            let bearer;
            try {
                const values = await Promise.all([
                    getSecretValueImpl(SECRETS.AEAT_XADES_ADAPTER_ENDPOINT),
                    getSecretValueImpl(SECRETS.AEAT_XADES_ADAPTER_BEARER),
                ]);
                endpoint = _endpoint(values[0]);
                bearer = _bearer(values[1]);
            } catch (error) {
                if (error?.code === "AEAT_XADES_ADAPTER_NOT_CONFIGURED" ||
                    error?.code === "AEAT_XADES_ADAPTER_ENDPOINT_INVALID") {
                    throw error;
                }
                throw Object.assign(new Error("AEAT_XADES_ADAPTER_NOT_CONFIGURED"), {
                    code: "AEAT_XADES_ADAPTER_NOT_CONFIGURED",
                });
            }

            let response;
            try {
                response = await fetchImpl(endpoint, {
                    method: "POST",
                    redirect: "error",
                    cache: "no-store",
                    headers: {
                        "Authorization": "Bearer " + bearer,
                        "Content-Type": "application/json",
                        "Accept": "application/json",
                        "Idempotency-Key": request.dedupeKey,
                        "X-Trace-Id": request.traceId,
                        "X-Request-Id": request.requestId,
                        "X-Schema-Digest-SHA256": request.schemaDigestSha256,
                    },
                    body: JSON.stringify(request),
                });
            } catch {
                throw Object.assign(new Error("AEAT_XADES_ADAPTER_RESPONSE_UNKNOWN"), {
                    code: "AEAT_XADES_ADAPTER_RESPONSE_UNKNOWN",
                    requestId: request.requestId,
                    traceId: request.traceId,
                });
            }

            if (!response || response.ok !== true) {
                throw Object.assign(new Error("AEAT_XADES_ADAPTER_HTTP_ERROR"), {
                    code: "AEAT_XADES_ADAPTER_HTTP_ERROR",
                    httpStatus: Number.isInteger(response?.status) ? response.status : null,
                    requestId: request.requestId,
                    traceId: request.traceId,
                });
            }

            let responseBody;
            try {
                responseBody = await response.json();
            } catch {
                throw Object.assign(new Error("AEAT_XADES_ADAPTER_RESPONSE_INVALID"), {
                    code: "AEAT_XADES_ADAPTER_RESPONSE_INVALID",
                    requestId: request.requestId,
                    traceId: request.traceId,
                });
            }
            return validateAeatSigningResponse(request, responseBody);
        },
    });
}

const defaultAeatXadesClient = createAeatXadesClient();

export async function signAeatXmlExternal(input) {
    return requireAeatSigningAdapter(defaultAeatXadesClient).signXml(input);
}
