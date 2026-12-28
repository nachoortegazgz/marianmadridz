import { hasPruebaMarker } from "backend/qaRecordMarker";

/*
 * Business Coach external-feed normalization.
 * Pure functions only: no network, Wix APIs, storage, or personal data.
 */

function decodeXml(value) {
    return String(value || "")
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
        .replace(/&quot;/gi, '"')
        .replace(/&apos;/gi, "'")
        .replace(/&#(\d+);/g, (_, code) => {
            const point = Number(code);
            return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : "";
        })
        .replace(/&#x([\da-f]+);/gi, (_, code) => {
            const point = parseInt(code, 16);
            return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : "";
        });
}

function extractTag(block, tagName) {
    const match = new RegExp("<" + tagName + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + tagName + "\\s*>", "i").exec(block);
    return match ? decodeXml(match[1]) : "";
}

function toPlainText(value) {
    return decodeXml(value)
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function normalizeSearchText(value) {
    return String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}

function safeHttpsUrl(value, allowedHosts) {
    try {
        const url = new URL(String(value || "").trim());
        if (url.protocol !== "https:" || url.username || url.password) return null;
        const hostname = url.hostname.toLowerCase();
        const allowed = Array.isArray(allowedHosts) && allowedHosts.some((host) => {
            const normalized = String(host || "").toLowerCase();
            return normalized && (hostname === normalized || hostname.endsWith("." + normalized));
        });
        if (!allowed) return null;
        url.hash = "";
        return url.toString();
    } catch (_) {
        return null;
    }
}

export function parseRssFeed(xml, source) {
    if (typeof xml !== "string" || xml.length > 1000000) {
        throw new Error("BUSINESS_COACH_FEED_PAYLOAD_INVALID");
    }
    if (!source || typeof source !== "object" ||
        typeof source.id !== "string" ||
        typeof source.publisher !== "string" ||
        !Array.isArray(source.allowedHosts)) {
        throw new Error("BUSINESS_COACH_SOURCE_CONFIG_INVALID");
    }

    const blocks = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].slice(0, 20);
    const items = [];
    for (const match of blocks) {
        const block = match[1];
        const title = toPlainText(extractTag(block, "title")).slice(0, 220);
        const link = safeHttpsUrl(extractTag(block, "link"), source.allowedHosts);
        if (!title || !link) continue;
        const rawDate = toPlainText(extractTag(block, "pubDate"));
        const parsedDate = rawDate ? new Date(rawDate) : null;
        const publishedAt = parsedDate && !Number.isNaN(parsedDate.getTime())
            ? parsedDate.toISOString()
            : null;
        const summary = toPlainText(
            extractTag(block, "description") || extractTag(block, "content:encoded")
        ).slice(0, 280);
        const relevanceTerms = Array.isArray(source.relevanceTerms) ? source.relevanceTerms : [];
        const searchableText = normalizeSearchText(title + " " + summary);
        if (relevanceTerms.length && !relevanceTerms.some((term) =>
            normalizeSearchText(term) && searchableText.includes(normalizeSearchText(term))
        )) continue;
        items.push({
            articleId: source.id + ":" + link,
            title,
            summary,
            publisher: source.publisher,
            publishedAt,
            canonicalUrl: link,
            category: source.category || "Actualidad",
            sourceType: "OFFICIAL_RSS",
            editorialStatus: "SOURCE_FEED",
        });
    }
    return items;
}


/**
 * Aggregates only fully settled TPV sales. Refunds are intentionally not
 * netted here; the metric is explicitly gross confirmed TPV sales.
 */
function appliedPaymentMinor(payment) {
    const stored = Number(payment?.amountMinor);
    if (Number.isSafeInteger(stored) && stored > 0) return stored;
    const applied = Number(payment?.importeAplicado);
    if (!Number.isFinite(applied) || applied <= 0) return null;
    const minor = Math.round(applied * 100);
    return Number.isSafeInteger(minor) && minor > 0 &&
        Math.abs(applied * 100 - minor) <= 0.0000001
        ? minor
        : null;
}

export function aggregateConfirmedTpvSales(records, { currentStart, previousStart, periodEnd } = {}) {
    const currentFrom = new Date(currentStart);
    const previousFrom = new Date(previousStart);
    const end = new Date(periodEnd);
    if ([currentFrom, previousFrom, end].some((date) => Number.isNaN(date.getTime())) ||
        previousFrom >= currentFrom || currentFrom >= end) {
        throw new Error("BUSINESS_COACH_PERIOD_INVALID");
    }

    const totals = {
        current: { grossSalesMinor: 0, ticketCount: 0, includedCount: 0 },
        previous: { grossSalesMinor: 0, ticketCount: 0, includedCount: 0 },
    };
    const excluded = { qa: 0, unsettled: 0, outsidePeriod: 0 };

    for (const record of Array.isArray(records) ? records : []) {
        const createdAt = new Date(record?.createdAt || record?._createdDate || NaN);
        if (Number.isNaN(createdAt.getTime()) || createdAt < previousFrom || createdAt >= end) {
            excluded.outsidePeriod += 1;
            continue;
        }
        if (hasPruebaMarker(record)) {
            excluded.qa += 1;
            continue;
        }
        const totalMinor = Number(record?.totalVentaMinor);
        const payments = Array.isArray(record?.paymentSelection) ? record.paymentSelection : [];
        const paymentAmounts = payments.map(appliedPaymentMinor);
        const paymentRowsValid = payments.length > 0 && payments.every((payment, index) =>
            payment?.confirmed === true &&
            Boolean(String(payment?.ledgerMovementId || "").trim()) &&
            paymentAmounts[index] !== null
        );
        const paidMinor = paymentRowsValid
            ? paymentAmounts.reduce((sum, amount) => sum + amount, 0)
            : null;
        const settled = record?.status === "CONFIRMADA" &&
            record?.orderPaymentStatus === "PAID" &&
            record?.requiresReconciliation !== true &&
            Number.isSafeInteger(totalMinor) &&
            totalMinor > 0 &&
            paymentRowsValid &&
            paidMinor === totalMinor;
        if (!settled) {
            excluded.unsettled += 1;
            continue;
        }

        const bucket = createdAt >= currentFrom ? totals.current : totals.previous;
        bucket.grossSalesMinor += totalMinor;
        bucket.ticketCount += 1;
        bucket.includedCount += 1;
    }

    for (const bucket of [totals.current, totals.previous]) {
        if (!Number.isSafeInteger(bucket.grossSalesMinor)) {
            throw new Error("BUSINESS_COACH_TOTAL_OVERFLOW");
        }
    }

    const average = (bucket) => bucket.ticketCount > 0
        ? Math.round(bucket.grossSalesMinor / bucket.ticketCount)
        : null;
    const changePercent = totals.previous.grossSalesMinor > 0
        ? Math.round(
            ((totals.current.grossSalesMinor - totals.previous.grossSalesMinor) /
                totals.previous.grossSalesMinor) * 1000
        ) / 10
        : null;

    return {
        current: {
            ...totals.current,
            averageTicketMinor: average(totals.current),
            from: currentFrom.toISOString(),
            to: end.toISOString(),
        },
        previous: {
            ...totals.previous,
            averageTicketMinor: average(totals.previous),
            from: previousFrom.toISOString(),
            to: currentFrom.toISOString(),
        },
        changePercent,
        excluded,
        excludedCount: Object.values(excluded).reduce((sum, value) => sum + value, 0),
        includedCount: totals.current.includedCount + totals.previous.includedCount,
    };
}
