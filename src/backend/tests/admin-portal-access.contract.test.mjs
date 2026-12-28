import test from "node:test";
import assert from "node:assert/strict";

const { mocks } = await import("./loader.mjs");
const staff = await import("../staff.js");
const securityWeb = await import("../security.web.js");
const { ADMIN_PORTAL_ACCESS, STAFF } = await import("../internalConfig.js");

test("ADMIN-PORTAL-ACCESS-01 rejects the Workspace accountId as a Wix USER identity", async () => {
    mocks.members._current = null;
    mocks.auth._tokenInfo = {
        active: true,
        subjectType: "USER",
        subjectId: "ab7708e9-6471-441e-b5f9-93a9e02bf4b3",
        siteId: ADMIN_PORTAL_ACCESS.SITE_ID,
    };

    try {
        const result = await securityWeb.checkAdminPortalAccess();
        assert.notEqual(result.status, "SUCCESS");
        assert.deepEqual(ADMIN_PORTAL_ACCESS.DEVELOPER_WIX_USER_IDS, []);
    } finally {
        mocks.members._current = null;
        mocks.auth._tokenInfo = { active: false, subjectType: "UNKNOWN", subjectId: "" };
    }
});

test("ADMIN-PORTAL-ACCESS-02 rejects a different Wix USER identity", async () => {
    mocks.members._current = null;
    mocks.auth._tokenInfo = {
        active: true,
        subjectType: "USER",
        subjectId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        siteId: ADMIN_PORTAL_ACCESS.SITE_ID,
    };

    try {
        const result = await securityWeb.checkAdminPortalAccess();
        assert.notEqual(result.status, "SUCCESS");
    } finally {
        mocks.members._current = null;
        mocks.auth._tokenInfo = { active: false, subjectType: "UNKNOWN", subjectId: "" };
    }
});

test("ADMIN-PORTAL-ACCESS-03 rejects a token from a different authenticated site", async () => {
    mocks.members._current = null;
    mocks.auth._tokenInfo = {
        active: true,
        subjectType: "USER",
        subjectId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        siteId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    };

    try {
        const result = await securityWeb.checkAdminPortalAccess();
        assert.notEqual(result.status, "SUCCESS");
    } finally {
        mocks.members._current = null;
        mocks.auth._tokenInfo = { active: false, subjectType: "UNKNOWN", subjectId: "" };
    }
});

test("ADMIN-PORTAL-ACCESS-03 admits Marian only after exact MEMBER and Bookings Staff identity match", async () => {
    const memberId = "55555555-5555-4555-8555-555555555555";
    const contactId = "66666666-6666-4666-8666-666666666666";
    const resourceId = STAFF.IDS[0];
    staff.invalidateStaffCache();
    mocks.members._current = { _id: memberId, contactId };
    mocks.auth._tokenInfo = {
        active: true,
        subjectType: "MEMBER",
        subjectId: memberId,
        siteId: ADMIN_PORTAL_ACCESS.SITE_ID,
    };
    mocks.sdk["bookings::staffMembers"] = {
        queryStaffMembers: async (query = {}) => {
            const filter = query?.filter || {};
            const requestedResource = filter?.resourceId?.$eq || "";
            const requestedContact = filter?.["associatedWixIdentity.identificationData.contactId"]?.$eq || "";
            const rows = [{
                _id: "77777777-7777-4777-8777-777777777777",
                resourceId,
                name: "Marian",
                serviceProvider: true,
                resource: { workingHoursSchedules: [], eventsSchedule: {} },
                associatedWixIdentity: {
                    identificationData: { contactId, memberId },
                    connection: { status: "CONNECTED" },
                },
            }];
            if (requestedResource && requestedResource !== resourceId) return { staffMembers: [], pagingMetadata: { hasNext: false, cursors: {} } };
            if (requestedContact && requestedContact !== contactId) return { staffMembers: [], pagingMetadata: { hasNext: false, cursors: {} } };
            return { staffMembers: rows, pagingMetadata: { hasNext: false, cursors: {} } };
        },
    };

    try {
        const result = await securityWeb.checkAdminPortalAccess();
        assert.equal(result.status, "SUCCESS");
        assert.equal(result.data.authorized, true);
        assert.equal(result.data.role, "OWNER");
        assert.equal(result.data.roleLabel, "PROPIETARIA");
    } finally {
        mocks.members._current = null;
        mocks.auth._tokenInfo = { active: false, subjectType: "UNKNOWN", subjectId: "" };
        delete mocks.sdk["bookings::staffMembers"];
        staff.invalidateStaffCache();
    }
});
