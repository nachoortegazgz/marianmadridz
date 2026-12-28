/*
 * Read-only external news sources for Marian Madrid Business Coach.
 * Only the Marian owner identity can request these feeds. No CMS writes,
 * external publication, customer data, or third-party AI processing.
 */
import { Permissions, webMethod } from "wix-web-module";
import { fetch } from "wix-fetch";
import { requireMarianManagerIdentity } from "backend/security";
import { parseRssFeed } from "backend/businessCoachCore";
import { makeTraceId, withTimeout } from "public/mmUtils";
import { successResponse, errorResponse } from "backend/responseUtils";

const FEED_SOURCES = Object.freeze([
    {
        id: "boe-general",
        publisher: "Boletín Oficial del Estado",
        category: "Normativa",
        url: "https://www.boe.es/rss/boe.php?s=1",
        allowedHosts: ["boe.es"],
    },
    {
        id: "aeat-news",
        publisher: "Agencia Tributaria",
        category: "Fiscalidad · consulta oficial",
        url: "https://sede.agenciatributaria.gob.es/Sede/todas-noticias.xml",
        allowedHosts: ["agenciatributaria.gob.es"],
    },
]);

async function readFeed(source) {
    try {
        const xml = await withTimeout(async () => {
            const response = await fetch(source.url, {
                method: "get",
                headers: {
                    Accept: "application/rss+xml, application/xml, text/xml",
                },
            });
            if (!response?.ok) {
                throw new Error("BUSINESS_COACH_FEED_HTTP_" + String(response?.status || "UNKNOWN"));
            }
            return response.text();
        }, 9000, "BusinessCoach RSS " + source.id);

        const items = parseRssFeed(xml, source);
        return {
            sourceId: source.id,
            publisher: source.publisher,
            category: source.category,
            status: items.length ? "AVAILABLE" : "EMPTY",
            itemCount: items.length,
            items,
        };
    } catch (error) {
        return {
            sourceId: source.id,
            publisher: source.publisher,
            category: source.category,
            status: "UNAVAILABLE",
            itemCount: 0,
            items: [],
            errorCode: String(error?.code || error?.message || "FEED_UNAVAILABLE").slice(0, 80),
        };
    }
}

export const getBusinessCoachNews = webMethod(
    Permissions.SiteMember,
    async () => {
        const traceId = makeTraceId("coach-news");
        try {
            await requireMarianManagerIdentity(traceId);
            const results = await Promise.all(FEED_SOURCES.map(readFeed));
            const items = results
                .flatMap((result) => result.items)
                .sort((a, b) => {
                    const left = a.publishedAt ? Date.parse(a.publishedAt) : 0;
                    const right = b.publishedAt ? Date.parse(b.publishedAt) : 0;
                    return right - left;
                })
                .slice(0, 16);
            const availableSources = results.filter((result) => result.status === "AVAILABLE").length;
            return successResponse({
                asOf: new Date().toISOString(),
                status: availableSources === FEED_SOURCES.length
                    ? "COMPLETE"
                    : availableSources > 0 ? "PARTIAL" : "UNAVAILABLE",
                items,
                sources: results.map(({ items: _items, ...source }) => source),
            }, { traceId });
        } catch (error) {
            return errorResponse(
                error?.code || "BUSINESS_COACH_NEWS_FAILED",
                "No se pudo verificar el acceso o consultar la actualidad externa.",
                { traceId }
            );
        }
    }
);
