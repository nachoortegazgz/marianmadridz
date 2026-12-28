import test from "node:test";
import assert from "node:assert/strict";
import { parseRssFeed } from "../../src/backend/businessCoachCore.js";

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
