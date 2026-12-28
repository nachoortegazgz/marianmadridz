import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdminPortalPrincipal } from "../../src/backend/adminPortalAccessCore.js";

const config = {
    SITE_ID: "site-marian",
    DEVELOPER_WIX_USER_IDS: ["developer-user-id"],
};

test("admin portal admits only the exact active developer USER on the configured site", () => {
    assert.deepEqual(
        resolveAdminPortalPrincipal({
            active: true,
            subjectType: "USER",
            subjectId: "developer-user-id",
            siteId: "site-marian",
        }, config),
        { kind: "DEVELOPER", userId: "developer-user-id" }
    );
});

test("admin portal rejects another USER, inactive token, wrong site and non-human token", () => {
    const denied = [
        { active: true, subjectType: "USER", subjectId: "other-user", siteId: "site-marian" },
        { active: false, subjectType: "USER", subjectId: "developer-user-id", siteId: "site-marian" },
        { active: true, subjectType: "USER", subjectId: "developer-user-id", siteId: "other-site" },
        { active: true, subjectType: "VISITOR", subjectId: "developer-user-id", siteId: "site-marian" },
        { active: true, subjectType: "APP", subjectId: "developer-user-id", siteId: "site-marian" },
    ];
    for (const tokenInfo of denied) {
        assert.equal(resolveAdminPortalPrincipal(tokenInfo, config), null);
    }
});

test("MEMBER is only a candidate and must be matched to Marian by the security boundary", () => {
    assert.deepEqual(
        resolveAdminPortalPrincipal({
            active: true,
            subjectType: "MEMBER",
            subjectId: "member-id",
            siteId: "site-marian",
        }, config),
        { kind: "MEMBER", memberId: "member-id" }
    );
});
