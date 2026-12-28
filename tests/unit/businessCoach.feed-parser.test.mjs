import test from "node:test";
import assert from "node:assert/strict";
import { aggregateConfirmedTpvSales, parseRssFeed } from "../../src/backend/businessCoachCore.js";

const source = {
    id: "test-source",
    publisher: "Fuente de prueba",
    category: "Actualidad",
    allowedHosts: ["boe.es"],
};

test("parseRssFeed normalizes a valid RSS item and strips markup", () => {
    const xml = `<?xml version="1.0"?><rss><channel><item>
      <title><![CDATA[Actualización &amp; novedades]]></title>
      <link>https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-123</link>
      <description><![CDATA[<p>Texto <strong>breve</strong> de prueba.</p><script>bad()</script>]]></description>
      <pubDate>Mon, 28 Dec 2026 10:00:00 GMT</pubDate>
    </item></channel></rss>`;
    const [item] = parseRssFeed(xml, source);
    assert.equal(item.title, "Actualización & novedades");
    assert.equal(item.summary, "Texto breve de prueba.");
    assert.equal(item.publisher, "Fuente de prueba");
    assert.equal(item.sourceType, "OFFICIAL_RSS");
    assert.equal(item.editorialStatus, "SOURCE_FEED");
    assert.equal(item.canonicalUrl, "https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-123");
    assert.equal(item.publishedAt, "2026-12-28T10:00:00.000Z");
});

test("parseRssFeed rejects unsafe protocols and hosts", () => {
    const xml = `<rss><channel>
      <item><title>HTTP</title><link>http://www.boe.es/a</link></item>
      <item><title>External</title><link>https://evil.example/a</link></item>
    </channel></rss>`;
    assert.deepEqual(parseRssFeed(xml, source), []);
});

test("parseRssFeed rejects oversized or malformed source inputs", () => {
    assert.throws(() => parseRssFeed("x".repeat(1000001), source), /PAYLOAD_INVALID/);
    assert.throws(() => parseRssFeed("<rss/>", null), /SOURCE_CONFIG_INVALID/);
});

test("aggregateConfirmedTpvSales includes only fully paid, ledger-backed, reconciled non-QA sales", () => {
    const result = aggregateConfirmedTpvSales([
        {
            _id: "sale-current",
            createdAt: "2026-12-15T12:00:00.000Z",
            status: "CONFIRMADA",
            orderPaymentStatus: "PAID",
            requiresReconciliation: false,
            totalVentaMinor: 5000,
            paymentSelection: [{ confirmed: true, ledgerMovementId: "ledger-current", amountMinor: 5000 }],
        },
        {
            _id: "sale-previous",
            createdAt: "2026-11-15T12:00:00.000Z",
            status: "CONFIRMADA",
            orderPaymentStatus: "PAID",
            requiresReconciliation: false,
            totalVentaMinor: 3000,
            paymentSelection: [{ confirmed: true, ledgerMovementId: "ledger-previous", importeAplicado: 30 }],
        },
        {
            _id: "sale-qa",
            createdAt: "2026-12-16T12:00:00.000Z",
            recordMarker: "PRUEBA-20261216-ABCDEFG",
            status: "CONFIRMADA",
            orderPaymentStatus: "PAID",
            requiresReconciliation: false,
            totalVentaMinor: 7000,
            paymentSelection: [{ confirmed: true, ledgerMovementId: "ledger-qa", amountMinor: 7000 }],
        },
        {
            _id: "sale-pending",
            createdAt: "2026-12-17T12:00:00.000Z",
            status: "PENDING_PAYMENT",
            orderPaymentStatus: "PARTIALLY_PAID",
            requiresReconciliation: true,
            totalVentaMinor: 9000,
            paymentSelection: [{ confirmed: true, ledgerMovementId: "ledger-pending", amountMinor: 1000 }],
        },
    ], {
        previousStart: "2026-11-01T00:00:00.000Z",
        currentStart: "2026-12-01T00:00:00.000Z",
        periodEnd: "2027-01-01T00:00:00.000Z",
    });
    assert.equal(result.current.grossSalesMinor, 5000);
    assert.equal(result.current.ticketCount, 1);
    assert.equal(result.current.averageTicketMinor, 5000);
    assert.equal(result.previous.grossSalesMinor, 3000);
    assert.equal(result.changePercent, 66.7);
    assert.equal(result.includedCount, 2);
    assert.equal(result.excluded.qa, 1);
    assert.equal(result.excluded.unsettled, 1);
});

test("aggregateConfirmedTpvSales returns no fabricated growth when prior sales are zero", () => {
    const result = aggregateConfirmedTpvSales([], {
        previousStart: "2026-11-01T00:00:00.000Z",
        currentStart: "2026-12-01T00:00:00.000Z",
        periodEnd: "2027-01-01T00:00:00.000Z",
    });
    assert.equal(result.current.grossSalesMinor, 0);
    assert.equal(result.current.ticketCount, 0);
    assert.equal(result.current.averageTicketMinor, null);
    assert.equal(result.changePercent, null);
});

test("parseRssFeed filters official items by accent-insensitive relevance terms", () => {
    const filteredSource = { ...source, relevanceTerms: ["peluqueria"] };
    const xml = `<rss><channel>
      <item>
        <title>Actualización profesional</title>
        <link>https://www.boe.es/a</link>
        <description>Normativa relacionada con PELUQUERÍA y estética.</description>
      </item>
      <item>
        <title>Actualización general</title>
        <link>https://www.boe.es/b</link>
        <description>Información sin relación con el salón.</description>
      </item>
    </channel></rss>`;
    const items = parseRssFeed(xml, filteredSource);
    assert.equal(items.length, 1);
    assert.equal(items[0].canonicalUrl, "https://www.boe.es/a");
});
