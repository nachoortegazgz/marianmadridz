import {
    getQuarterlyTaxSummaryInternal,
    getLibroRegistroFacturasExpedidasInternal,
} from "backend/fiscalAggregator.web";
import { buildQuarterlyRegistryPackage } from "backend/exports/exportContract";
import {
    appendC3PreparedEvent,
    appendC3VerifiedEvent,
    appendC3DeliveryFailureEvent,
    getC3ArtifactEvents,
    listC3IntegrationEvents,
} from "backend/exports/integrationOutbox";
import {
    getSharePointConfigurationStatus,
    uploadAndVerifySharePointPackage,
} from "backend/exports/sharePointGraph";
import { makeTraceId } from "public/mmUtils";

const MAX_DELIVERIES_PER_RUN = 10;
const MAX_DELIVERY_ATTEMPTS = 5;
const MAX_OUTBOX_SCAN = 5000;
const OUTBOX_PAGE_SIZE = 100;
const RETRY_BACKOFF_MS = [15, 60, 180, 360].map((minutes) => minutes * 60 * 1000);

function fail(code) {
    return Object.assign(new Error(code), { code });
}

function madridDateParts(value) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Madrid",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(value);
    return Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
}

function lastClosedQuarter(dateParts) {
    const year = Number(dateParts.year);
    const month = Number(dateParts.month);
    const currentQuarter = Math.ceil(month / 3);
    if (currentQuarter > 1) return { year, quarter: currentQuarter - 1 };
    return { year: year - 1, quarter: 4 };
}

function quarterReadyAt({ year, quarter }) {
    const quarterEndUtc = new Date(Date.UTC(year, quarter * 3, 0));
    return new Date(quarterEndUtc.getTime() + 5 * 24 * 60 * 60 * 1000);
}

async function listAllC3IntegrationEvents() {
    const items = [];
    let offset = 0;
    let totalCount = 0;

    do {
        const page = await listC3IntegrationEvents(OUTBOX_PAGE_SIZE, offset);
        totalCount = Number(page.totalCount);
        if (!Number.isSafeInteger(totalCount) || totalCount < 0) {
            throw fail("C3_OUTBOX_TOTAL_COUNT_INVALID");
        }
        items.push(...page.items);
        offset += page.items.length;
        if (items.length >= MAX_OUTBOX_SCAN && items.length < totalCount) {
            throw fail("C3_OUTBOX_SCAN_LIMIT_EXCEEDED");
        }
        if (page.items.length === 0) break;
    } while (offset < totalCount);

    if (items.length < totalCount) throw fail("C3_OUTBOX_SCAN_INCOMPLETE");
    return items;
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
    if (!String(traceId || "").trim()) throw fail("C3_OUTBOX_TRACE_ID_REQUIRED");
    const artifact = await loadQuarterArtifact({ year, quarter, traceId, generatedAt: generatedAt || new Date() });
    const outbox = await appendC3PreparedEvent({ manifest: artifact.manifest, traceId });
    return { manifest: artifact.manifest, outbox };
}

export async function deliverExternalRegistryPackageInternal({ artifactId, traceId } = {}) {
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

export async function runC3QuarterlyAutomationInternal({
    now = new Date(),
    traceId,
    prepareDueQuarter = true,
    deliverPending = true,
} = {}) {
    const normalizedTraceId = String(traceId || makeTraceId("cron-c3")).trim();
    const result = {
        status: "SUCCESS",
        period: null,
        prepared: false,
        deliveryAttempts: 0,
        delivered: 0,
        alreadyVerified: 0,
        retryDeferred: 0,
        terminalFailures: 0,
        failed: 0,
        missingSecrets: [],
        errors: [],
        traceId: normalizedTraceId,
    };

    const parts = madridDateParts(now);
    const period = lastClosedQuarter(parts);
    result.period = period;
    if (prepareDueQuarter && Number(parts.day) >= 5 && now.getTime() >= quarterReadyAt(period).getTime()) {
        try {
            const preparation = await prepareExternalRegistryPackageInternal({
                ...period,
                traceId: normalizedTraceId,
            });
            result.prepared = preparation.outbox?.created === true;
        } catch (error) {
            result.status = "PARTIAL";
            result.errors.push({ phase: "PREPARE", code: error?.code || "C3_PREPARATION_FAILED" });
        }
    }

    if (!deliverPending) return result;

    const configuration = await getSharePointConfigurationStatus();
    if (!configuration.configured) {
        result.status = result.prepared ? "PARTIAL" : result.status;
        result.missingSecrets = configuration.missingSecrets;
        return result;
    }

    const events = await listAllC3IntegrationEvents();
    const preparedByArtifact = new Map();
    const verifiedArtifacts = new Set();
    const latestFailureByArtifact = new Map();
    for (const event of events) {
        const artifactId = String(event.payload?.artifactId || "");
        if (!/^[a-f0-9]{64}$/.test(artifactId)) continue;
        if (event.eventType === "C3_PACKAGE_PREPARED" && !preparedByArtifact.has(artifactId)) {
            preparedByArtifact.set(artifactId, event);
        } else if (event.eventType === "C3_PACKAGE_VERIFIED") {
            verifiedArtifacts.add(artifactId);
        } else if (event.eventType === "C3_PACKAGE_DELIVERY_FAILED") {
            latestFailureByArtifact.set(artifactId, event);
        }
    }

    let processed = 0;
    for (const [artifactId, prepared] of preparedByArtifact) {
        if (processed >= MAX_DELIVERIES_PER_RUN) break;
        if (verifiedArtifacts.has(artifactId)) {
            result.alreadyVerified++;
            continue;
        }
        const previousFailure = latestFailureByArtifact.get(artifactId);
        if (previousFailure?.deliveryStatus === "TERMINAL_ERROR") {
            result.terminalFailures++;
            continue;
        }
        const nextAttemptAt = previousFailure?.payload?.nextAttemptAt;
        if (nextAttemptAt && Number.isFinite(Date.parse(nextAttemptAt)) && Date.parse(nextAttemptAt) > now.getTime()) {
            result.retryDeferred++;
            continue;
        }

        processed++;
        const attemptNumber = Number(previousFailure?.payload?.attemptNumber || 0) + 1;
        result.deliveryAttempts++;
        try {
            const delivery = await deliverExternalRegistryPackageInternal({ artifactId, traceId: normalizedTraceId });
            if (delivery.alreadyVerified) result.alreadyVerified++;
            else result.delivered++;
        } catch (error) {
            const errorCode = /^[A-Z0-9_]{3,80}$/.test(String(error?.code || ""))
                ? String(error.code)
                : "C3_DELIVERY_FAILED";
            const terminal = attemptNumber >= MAX_DELIVERY_ATTEMPTS || errorCode === "C3_DELIVERY_SOURCE_CHANGED";
            const retryAt = terminal
                ? null
                : new Date(now.getTime() + RETRY_BACKOFF_MS[Math.min(attemptNumber - 1, RETRY_BACKOFF_MS.length - 1)]).toISOString();
            try {
                await appendC3DeliveryFailureEvent({
                    prepared,
                    errorCode,
                    attemptNumber,
                    nextAttemptAt: retryAt,
                    terminal,
                    traceId: normalizedTraceId,
                });
            } catch (appendError) {
                result.status = "PARTIAL";
                result.errors.push({ artifactId, phase: "FAILURE_EVENT", code: appendError?.code || "C3_FAILURE_EVENT_APPEND_FAILED" });
            }
            result.failed++;
            if (terminal) result.terminalFailures++;
            if (result.errors.length < 10) result.errors.push({ artifactId, phase: "DELIVERY", code: errorCode });
        }
    }

    if (result.failed > 0 || result.terminalFailures > 0) result.status = "PARTIAL";
    return result;
}
