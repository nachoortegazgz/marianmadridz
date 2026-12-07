import test from "node:test";
import assert from "node:assert/strict";
import {
    normalizeInternalLink,
    sameOriginOrMarianAlias,
} from "../../../scripts/wix-runtime-site-smoke.mjs";

const runtimeOrigin = "https://www.marianmadrid.es";

test("trusted runtime origins accept only the HTTPS Marian Madrid apex and www hosts", () => {
    assert.equal(sameOriginOrMarianAlias(runtimeOrigin, "https://marianmadrid.es"), true);
    assert.equal(sameOriginOrMarianAlias(runtimeOrigin, runtimeOrigin), true);
    assert.equal(sameOriginOrMarianAlias(runtimeOrigin, "http://www.marianmadrid.es"), false);
    assert.equal(sameOriginOrMarianAlias(runtimeOrigin, "https://marianmadrid.es:8443"), false);
    assert.equal(sameOriginOrMarianAlias(runtimeOrigin, "https://evil.example"), false);
    assert.equal(sameOriginOrMarianAlias("https://user:pass@marianmadrid.es", runtimeOrigin), false);
});

test("internal links are normalized to the configured Marian Madrid origin", () => {
    const result = normalizeInternalLink(
        "https://marianmadrid.es/reservas?campaign=summer",
        runtimeOrigin + "/",
        runtimeOrigin,
    );
    assert.equal(result, runtimeOrigin + "/reservas?campaign=summer");
});

test("sensitive query parameters and fragments are removed before crawling", () => {
    const result = normalizeInternalLink(
        "/reservas?email=cliente%40example.com&bookingId=secret&campaign=summer#confirm",
        runtimeOrigin + "/",
        runtimeOrigin,
    );
    const url = new URL(result);
    assert.equal(url.pathname, "/reservas");
    assert.equal(url.searchParams.has("email"), false);
    assert.equal(url.searchParams.has("bookingId"), false);
    assert.equal(url.searchParams.get("campaign"), "summer");
    assert.equal(url.hash, "");
});

test("foreign, insecure, credential-bearing and operational links are never crawled", () => {
    const rejected = [
        "https://evil.example/path",
        "http://www.marianmadrid.es/path",
        "https://user:pass@www.marianmadrid.es/path",
        "https://www.marianmadrid.es:8443/path",
        "/tpv",
        "/checkout",
        "/cancel/booking",
    ];
    for (const href of rejected) {
        assert.equal(
            normalizeInternalLink(href, runtimeOrigin + "/", runtimeOrigin),
            null,
            "must reject " + href,
        );
    }
});
