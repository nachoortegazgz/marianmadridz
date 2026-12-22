import { FISCAL_EXTERNAL_INTEGRATION_READ_ONLY, C3_LEGACY_QA_DELIVERY_ENABLED } from "backend/internalConfig";
import {
    getQuarterlyTaxSummaryInternal,
    getLibroRegistroFacturasExpedidasInternal,
} from "backend/fiscalAggregator.web";
import { buildQuarterlyRegistryPackage } from "backend/exports/exportContract";
import {
    appendC3PreparedEvent,
    appendC3VerifiedEvent,
    getC3ArtifactEvents,
} from "backend/exports/integrationOutbox";
import { uploadAndVerifySharePointPackage } from "backend/exports/sharePointGraph";

function fail(code) {
    return Object.assign(new Error(code), { code });
}

async function loadQuarterArtifact({ year, quarter, traceId, generatedAt = new Date() }) {
    const normalizedYear = Number(year);
    const normalizedQuarter = Number(quarter);
    if (!Number.isInteger(normalizedYear) || normalizedYear < 2000 || normalizedYear > 2100 ||
        !Number.isInteger(normalizedQuarter) || normalizedQuarter < 1 || normalizedQuarter > 4) {
        throw fail("C3_EXPORT_PERIOD_INVALID");
    }

    const [summaryResult, bookResult] = await Promise.all([
        getQuarterlyTaxSummaryInternal(normalizedYear, normalizedQuarter, { traceId }),
        getLibroRegistroFacturasExpedidasInternal(normalizedYear, normalizedQuarter, { traceId }),
    ]);
    if (summaryResult?.status !== "SUCCESS" || bookResult?.status !== "SUCCESS" ||
        !summaryResult.data || !Array.isArray(bookResult.data?.filas) ||
        summaryResult.data.reachedMaxPages === true || bookResult.data.reachedMaxPages === true) {
        throw fail("C3_EXPORT_SOURCE_DATA_INCOMPLETE");
    }

    return buildQuarterlyRegistryPackage({
        year: normalizedYear,
        quarter: normalizedQuarter,
        generatedAt,
        traceId,
        summary: summaryResult.data,
        rows: bookResult.data.filas,
    });
}

export async function prepareExternalRegistryPackageInternal({ year, quarter, traceId, generatedAt } = {}) {
    if (FISCAL_EXTERNAL_INTEGRATION_READ_ONLY) throw fail("C3_READ_ONLY_MODE");
    if (!String(traceId || "").trim()) throw fail("C3_OUTBOX_TRACE_ID_REQUIRED");
    const artifact = await loadQuarterArtifact({ year, quarter, traceId, generatedAt: generatedAt || new Date() });
    const outbox = await appendC3PreparedEvent({ manifest: artifact.manifest, traceId });
    return { manifest: artifact.manifest, outbox };
}

export async function deliverExternalRegistryPackageInternal({ artifactId, traceId } = {}) {
    if (C3_LEGACY_QA_DELIVERY_ENABLED !== true) throw fail("C3_LEGACY_QA_DELIVERY_DISABLED");
    if (FISCAL_EXTERNAL_INTEGRATION_READ_ONLY) throw fail("C3_READ_ONLY_MODE");
    const normalizedArtifactId = String(artifactId || "").trim();
    if (!/^[a-f0-9]{64}$/.test(normalizedArtifactId)) throw fail("C3_DELIVERY_ARTIFACT_ID_INVALID");
    if (!String(traceId || "").trim()) throw fail("C3_OUTBOX_TRACE_ID_REQUIRED");

    const events = await getC3ArtifactEvents(normalizedArtifactId);
    if (events.verified) return { alreadyVerified: true, event: events.verified };
    if (!events.prepared) throw fail("C3_DELIVERY_PREPARATION_NOT_FOUND");

    const year = Number(events.prepared.payload?.year);
    const quarter = Number(events.prepared.payload?.quarter);
    const artifact = await loadQuarterArtifact({ year, quarter, traceId });
    if (artifact.manifest.artifactId !== normalizedArtifactId ||
        artifact.manifest.contentChecksum !== events.prepared.payload?.contentChecksum) {
        throw fail("C3_DELIVERY_SOURCE_CHANGED");
    }

    const delivery = await uploadAndVerifySharePointPackage(artifact);
    const outbox = await appendC3VerifiedEvent({ manifest: artifact.manifest, delivery, traceId });
    return {
        deliveryStatus: "VERIFIED",
        fileName: delivery.fileName,
        webUrl: delivery.webUrl,
        alreadyExisted: delivery.alreadyExisted === true,
        outbox: outbox.event,
    };
}
