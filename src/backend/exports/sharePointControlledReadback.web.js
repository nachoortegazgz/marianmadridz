import { Permissions, webMethod } from "wix-web-module";
import wixFetch from "wix-fetch";
import { elevate } from "wix-auth";
import { secrets } from "wix-secrets-backend.v2";
import {
    FISCAL_EXTERNAL_INTEGRATION_READ_ONLY,
    SHAREPOINT_CONTROLLED_READBACK_PROBE_ENABLED,
} from "backend/internalConfig";
import { runSharePointPreflight } from "backend/exports/sharePointPreflightCore";
import { uploadAndVerifyControlledSharePointProbe } from "backend/exports/sharePointGraph";
import { appendC3VerifiedEvent } from "backend/exports/integrationOutbox";
import { makeTraceId } from "public/mmUtils";

const elevatedGetSecretValue = elevate(secrets.getSecretValue);

async function readSecret(name) {
    const response = await elevatedGetSecretValue(name);
    if (typeof response?.value !== "string" || !response.value.trim()) {
        throw Object.assign(new Error("SECRET_VALUE_EMPTY"), { code: "SECRET_VALUE_EMPTY" });
    }
    return response.value;
}

function publicCode(error) {
    const code = error?.code;
    return typeof code === "string" && /^[A-Z0-9_]{2,100}$/.test(code)
        ? code
        : "CONTROLLED_PROBE_FAILED";
}

/**
 * Manual Admin-only synthetic probe. It is disabled by default, requires the
 * external integration write gate to be explicitly opened, runs the read-only
 * App-Only preflight first, and appends C3_PACKAGE_VERIFIED only after SHA-256
 * read-back succeeds. No scheduler, event hook, or automatic trigger calls it.
 */
export const runControlledSharePointReadbackProbe = webMethod(
    Permissions.Admin,
    async () => {
        const traceId = makeTraceId("c3-readback-probe");
        if (SHAREPOINT_CONTROLLED_READBACK_PROBE_ENABLED !== true) {
            return {
                status: "BLOCKED",
                data: null,
                error: { code: "CONTROLLED_PROBE_DISABLED" },
                traceId,
            };
        }
        if (FISCAL_EXTERNAL_INTEGRATION_READ_ONLY !== false) {
            return {
                status: "BLOCKED",
                data: null,
                error: { code: "EXTERNAL_INTEGRATION_READ_ONLY" },
                traceId,
            };
        }

        try {
            const preflight = await runSharePointPreflight({
                getSecret: readSecret,
                fetchFn: wixFetch.fetch,
            });
            if (preflight?.status !== "OK") {
                return {
                    status: "BLOCKED",
                    data: { preflightStatus: preflight?.status || "UNKNOWN" },
                    error: { code: preflight?.error?.code || "GRAPH_APP_ONLY_PREFLIGHT_NOT_OK" },
                    traceId,
                };
            }

            const now = new Date();
            const payload = {
                schemaVersion: "1",
                recordType: "PRUEBA",
                dataClassification: "SYNTHETIC_TEST",
                artifactPurpose: "CONTROLLED_READBACK_PROBE",
                traceId,
                createdAt: now.toISOString(),
            };
            const safeTrace = traceId.replace(/[^A-Za-z0-9_-]/g, "_");
            const fileName = "PRUEBA_C3_READBACK_" + safeTrace + ".json";
            const delivery = await uploadAndVerifyControlledSharePointProbe({ fileName, payload });
            if (delivery?.readBackVerified !== true || !/^[a-f0-9]{64}$/.test(delivery.contentChecksum || "")) {
                throw Object.assign(new Error("CONTROLLED_PROBE_READBACK_NOT_VERIFIED"), {
                    code: "CONTROLLED_PROBE_READBACK_NOT_VERIFIED",
                });
            }

            const quarter = Math.floor(now.getUTCMonth() / 3) + 1;
            const manifest = {
                exportId: "PRUEBA_C3_READBACK",
                artifactId: delivery.contentChecksum,
                contentChecksum: delivery.contentChecksum,
                period: { year: now.getUTCFullYear(), quarter },
                recordCount: 1,
                dataClassification: "SYNTHETIC_TEST",
                artifactPurpose: "CONTROLLED_READBACK_PROBE",
                legalUseStatus: "NOT_FOR_PRODUCTION",
                reconciliationStatus: "NOT_APPLICABLE",
                traceId,
            };
            const outbox = await appendC3VerifiedEvent({ manifest, delivery, traceId });
            return {
                status: "SUCCESS",
                data: {
                    traceId,
                    targetFolder: delivery.targetFolder,
                    fileName: delivery.fileName,
                    sha256: delivery.contentChecksum,
                    readBackVerified: true,
                    eventType: "C3_PACKAGE_VERIFIED",
                    eventId: outbox?.event?.eventId || null,
                },
                error: null,
            };
        } catch (error) {
            return {
                status: "ERROR",
                data: null,
                error: { code: publicCode(error) },
                traceId,
            };
        }
    }
);
