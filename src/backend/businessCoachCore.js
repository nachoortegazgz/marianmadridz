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
    const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = new RegExp("<" + escaped + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + escaped + "\\s*>", "i").exec(block);
    return match ? decodeXml(match[1]) : "";
}

function toPlainText(value) {
    return decodeXml(value)
        .replace(/<script\\b[^>]*>[\\s\\S]*?<\\/script>/gi, " ")
        .replace(/<style\\b[^>]*>[\\s\\S]*?<\\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\\s+/g, " ")
        .trim();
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

    const blocks = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\\/item>/gi)].slice(0, 20);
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
