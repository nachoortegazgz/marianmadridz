/*
 * Read-only external news sources for Marian Madrid Business Coach.
 * Only Marian's exact owner identity and the allowlisted Wix developer can
 * request these reads. No CMS writes,
 * external publication, customer data, or third-party AI processing.
 */
import { Permissions, webMethod } from "wix-web-module";
import { requireAdminPortalAccess } from "backend/security";
import { aggregateConfirmedTpvSales, parseRssFeed } from "backend/businessCoachCore";
import { queryTpvRecords } from "backend/tpv/tpvRepository";
import { TPV_COLLECTIONS } from "backend/internalConfig";
import { wql } from "backend/dataAccess";
import { makeTraceId, withTimeout } from "public/mmUtils";
import { successResponse, errorResponse } from "backend/responseUtils";

const FEED_SOURCES = Object.freeze([
    {
        id: "boe-general",
        publisher: "Boletín Oficial del Estado",
        category: "Normativa",
        url: "https://www.boe.es/rss/boe.php?s=1",
        allowedHosts: ["boe.es"],
        relevanceTerms: [
            "peluqueria", "estetica", "cosmetica", "imagen personal", "salon de belleza",
            "convenio colectivo", "trabajo", "empleo", "seguridad social", "autonomos",
            "consumo", "proteccion de datos", "productos cosmeticos", "sanidad",
            "iva", "irpf", "factura electronica", "verifactu",
        ],
    },
    {
        id: "boe-other-provisions",
        publisher: "Boletín Oficial del Estado",
        category: "Convenios y disposiciones",
        url: "https://www.boe.es/rss/boe.php?s=3",
        allowedHosts: ["boe.es"],
        relevanceTerms: [
            "peluqueria", "estetica", "cosmetica", "imagen personal", "salon de belleza",
            "convenio colectivo", "trabajo", "empleo", "salario", "jornada", "seguridad social",
            "autonomos", "consumo", "proteccion de datos", "productos cosmeticos", "sanidad",
        ],
    },
    {
        id: "aeat-news",
        publisher: "Agencia Tributaria",
        category: "Fiscalidad · consulta oficial",
        url: "https://sede.agenciatributaria.gob.es/Sede/todas-noticias.xml",
        allowedHosts: ["agenciatributaria.gob.es"],
        relevanceTerms: [
            "iva", "irpf", "autonomos", "factura", "facturacion", "retenciones",
            "modelo 303", "modelo 130", "modelo 111", "modelo 190", "modelo 036",
            "modelo 037", "modelo 347", "verifactu", "sistema de facturacion",
        ],
    },
]);

async function readFeed(source) {
    try {
        // Use the native backend Fetch API; do not introduce the legacy wix-fetch module.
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
            status: "AVAILABLE",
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
    Permissions.Anyone,
    async () => {
        const traceId = makeTraceId("coach-news");
        try {
            await requireAdminPortalAccess(traceId);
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


export const getBusinessCoachOverview = webMethod(
    Permissions.Anyone,
    async () => {
        const traceId = makeTraceId("coach-overview");
        try {
            await requireAdminPortalAccess(traceId);
            const periodEnd = new Date();
            const currentStart = new Date(periodEnd.getTime() - 30 * 24 * 60 * 60 * 1000);
            const previousStart = new Date(currentStart.getTime() - 30 * 24 * 60 * 60 * 1000);
            const records = await withTimeout(
                () => queryTpvRecords(
                    TPV_COLLECTIONS.VENTAS,
                    wql.and(
                        wql.gte("createdAt", previousStart),
                        wql.lt("createdAt", periodEnd)
                    ),
                    { limit: 250, maxRecords: 5000, sort: ["createdAt ASC"] }
                ),
                12000,
                "BusinessCoach TPV sales query"
            );
            const aggregate = aggregateConfirmedTpvSales(records, {
                currentStart,
                previousStart,
                periodEnd,
            });
            return successResponse({
                status: "AVAILABLE",
                metric: "GROSS_CONFIRMED_TPV_SALES",
                currencyCode: "EUR",
                periodType: "ROLLING_30_DAYS",
                asOf: periodEnd.toISOString(),
                source: "TransaccionesTPV via queryTpvRecords",
                current: aggregate.current,
                previous: aggregate.previous,
                changePercent: aggregate.changePercent,
                includedCount: aggregate.includedCount,
                excludedCount: aggregate.excludedCount,
                excluded: aggregate.excluded,
                coverage: {
                    complete: true,
                    queriedRecords: records.length,
                    maximumRecords: 5000,
                },
                limitations: [
                    "Ventas TPV brutas: no se restan devoluciones en este indicador.",
                    "No incluye reservas online ni pedidos ajenos al TPV.",
                    "Excluye registros con marcador PRUEBA explícito.",
                    "Solo incluye ventas CONFIRMADA, pagadas, con ledger persistido y sin conciliación pendiente.",
                ],
            }, { traceId });
        } catch (error) {
            return errorResponse(
                error?.code || "BUSINESS_COACH_OVERVIEW_FAILED",
                "No se pudo obtener un resumen comercial completo y conciliado.",
                { traceId }
            );
        }
    }
);
