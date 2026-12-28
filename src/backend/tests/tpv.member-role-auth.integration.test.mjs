import test from "node:test";
import assert from "node:assert/strict";
import { mocks } from "./loader.mjs";
const { getTpvStaffCollaboratorAccessContext, requireTpvStaffCollaboratorAccess, requireTpvMarianManager } = await import("../security.js");

const MEMBER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CONTACT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function setMemberRole(role) {
    mocks.members._current = { member: { _id: MEMBER_ID, contactId: CONTACT_ID } };
    mocks.memberRoles._roles = role ? [role] : [];
    mocks.memberRoles._error = null;
    mocks.auth._tokenInfo = { active: true, subjectType: "MEMBER", subjectId: MEMBER_ID };
}

function reset() {
    mocks.members._current = null;
    mocks.memberRoles._roles = [];
    mocks.memberRoles._error = null;
    mocks.auth._tokenInfo = { active: false, subjectType: "UNKNOWN", subjectId: "" };
}

test("TPV MEMBER staff role is authorized without a Bookings Staff mapping", async () => {
    setMemberRole({ _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "STAFF MIEMBROS ROL" });
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-member-staff");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, true);
        assert.equal(context.identityType, "MEMBER");
        assert.equal(context.memberId, MEMBER_ID);
        assert.equal(context.memberRole, "STAFF MIEMBROS ROL");
        assert.equal(context.resourceId, null);
        await requireTpvStaffCollaboratorAccess("tpv-member-staff-guard");
        await assert.rejects(
            () => requireTpvMarianManager("tpv-member-staff-manager"),
            { code: "ACCESS_DENIED" },
        );
    } finally {
        reset();
    }
});

test("TPV MEMBER owner role is authorized for staff and manager operations", async () => {
    setMemberRole({ title: "ROL MIEMBROS PROPIETARIO" });
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-member-owner");
        assert.equal(context.authorized, true);
        assert.equal(context.memberRole, "ROL MIEMBROS PROPIETARIO");
        await requireTpvStaffCollaboratorAccess("tpv-member-owner-guard");
        assert.equal(await requireTpvMarianManager("tpv-member-owner-manager"), true);
    } finally {
        reset();
    }
});

test("TPV MEMBER without an approved Wix role fails closed", async () => {
    setMemberRole({ title: "Customer" });
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-member-customer");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, false);
        assert.equal(context.memberRole, null);
        await assert.rejects(
            () => requireTpvStaffCollaboratorAccess("tpv-member-customer-guard"),
            { code: "FORBIDDEN" },
        );
    } finally {
        reset();
    }
});

test("TPV MEMBER STAFF access depends only on the configured Wix role ID", async () => {
    setMemberRole({ _id: "00000000-0000-0000-0000-000000000000", title: "STAFF MIEMBROS ROL" });
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-member-wrong-role-id");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, false);
        assert.equal(context.memberRole, null);
        await assert.rejects(() => requireTpvStaffCollaboratorAccess("tpv-member-wrong-role-id-guard"), { code: "FORBIDDEN" });
    } finally {
        reset();
    }
});

test("TPV MEMBER STAFF access remains authorized when the Wix role display title changes", async () => {
    setMemberRole({ _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "Display title may change" });
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-member-staff-id-only");
        assert.equal(context.authorized, true);
        assert.equal(context.memberRole, "STAFF MIEMBROS ROL");
        await requireTpvStaffCollaboratorAccess("tpv-member-staff-id-only-guard");
    } finally {
        reset();
    }
});

test("TPV MEMBER role lookup failure fails closed", async () => {
    setMemberRole({ _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "STAFF MIEMBROS ROL" });
    mocks.memberRoles._error = new Error("provider unavailable");
    try {
        await assert.rejects(
            () => getTpvStaffCollaboratorAccessContext("tpv-member-roles-unavailable"),
            { code: "TPV_MEMBER_ROLE_LOOKUP_FAILED" },
        );
    } finally {
        reset();
    }
});

test("TPV USER collaborator without an approved Wix role is denied", async () => {
    mocks.members._current = null;
    mocks.memberRoles._roles = [];
    mocks.memberRoles._error = null;
    mocks.auth._tokenInfo = {
        active: true,
        subjectType: "USER",
        subjectId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
    };
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-user-without-role");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, false);
        assert.equal(context.identityType, "USER");
        assert.equal(context.memberRole, null);
        await assert.rejects(() => requireTpvStaffCollaboratorAccess("tpv-user-without-role-guard"), { code: "FORBIDDEN" });
        await assert.rejects(() => requireTpvMarianManager("tpv-user-without-role-manager"), { code: "ACCESS_DENIED" });
    } finally {
        reset();
    }
});

test("TPV USER collaborator access survives optional Bookings attribution provider failure", async () => {
    mocks.members._current = null;
    mocks.memberRoles._roles = [{ _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "STAFF MIEMBROS ROL" }];
    mocks.memberRoles._error = null;
    mocks.sdk["bookings::staffMembers"] = {
        queryStaffMembers: async () => { throw Object.assign(new Error("Bookings unavailable"), { code: "ECONNRESET" }); },
    };
    mocks.auth._tokenInfo = {
        active: true,
        subjectType: "USER",
        subjectId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    };
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-user-attribution-outage");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, true);
        assert.equal(context.roleWebsite, "WIX_COLLABORATOR");
        assert.equal(context.staffMemberId, null);
        await requireTpvStaffCollaboratorAccess("tpv-user-attribution-outage-guard");
        await assert.rejects(() => requireTpvMarianManager("tpv-user-attribution-outage-manager"), { code: "ACCESS_DENIED" });
    } finally {
        delete mocks.sdk["bookings::staffMembers"];
        reset();
    }
});

test("TPV USER role lookup failure fails closed without Bookings authorization fallback", async () => {
    mocks.members._current = null;
    mocks.memberRoles._roles = [];
    mocks.memberRoles._error = new Error("Wix role service unavailable");
    mocks.sdk["bookings::staffMembers"] = {
        queryStaffMembers: async () => { throw new Error("Bookings Staff must not authorize TPV"); },
    };
    mocks.auth._tokenInfo = {
        active: true,
        subjectType: "USER",
        subjectId: "ffffffff-ffff-4fff-8fff-ffffffffffff",
    };
    try {
        await assert.rejects(
            () => getTpvStaffCollaboratorAccessContext("tpv-user-role-provider-failure"),
            { code: "TPV_MEMBER_ROLE_LOOKUP_FAILED" },
        );
        await assert.rejects(
            () => requireTpvStaffCollaboratorAccess("tpv-user-role-provider-failure-guard"),
            { code: "TPV_MEMBER_ROLE_LOOKUP_FAILED" },
        );
    } finally {
        delete mocks.sdk["bookings::staffMembers"];
        reset();
    }
});
test("TPV USER without an approved Wix role is denied even with connected Bookings Staff", async () => {
    const userId = "22222222-2222-4222-8222-222222222222";
    mocks.members._current = null;
    mocks.memberRoles._roles = [];
    mocks.memberRoles._error = null;
    mocks.sdk["bookings::staffMembers"] = {
        queryStaffMembers: async () => ({
            staffMembers: [{
                _id: "33333333-3333-4333-8333-333333333333",
                resourceId: "07f7344f-e7e4-4c53-854b-47fd82ac8d40",
                name: "Connected Stylist",
                associatedWixIdentity: {
                    connection: { status: "CONNECTED" },
                    identificationData: { wixUserId: userId },
                },
                resource: {},
            }],
            pagingMetadata: { hasNext: false, cursors: { next: "" } },
        }),
    };
    mocks.auth._tokenInfo = { active: true, subjectType: "USER", subjectId: userId };
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-user-empty-roles-denied");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, false);
        assert.equal(context.memberRole, null);
        assert.equal(context.roleWebsite, null);
        assert.equal(context.resourceId, null);
        assert.equal(context.staffMemberId, null);
        await assert.rejects(
            () => requireTpvStaffCollaboratorAccess("tpv-user-empty-roles-guard"),
            { code: "FORBIDDEN" },
        );
    } finally {
        delete mocks.sdk["bookings::staffMembers"];
        reset();
    }
});
test("TPV USER owner role is authorized for staff and manager operations", async () => {
    mocks.members._current = null;
    mocks.memberRoles._roles = [{ title: "ROL MIEMBROS PROPIETARIO" }];
    mocks.memberRoles._error = null;
    mocks.auth._tokenInfo = {
        active: true,
        subjectType: "USER",
        subjectId: "abababab-abab-4bab-8bab-abababababab",
    };
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-user-owner");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, true);
        assert.equal(context.memberRole, "ROL MIEMBROS PROPIETARIO");
        assert.equal(context.staffMemberId, null);
        assert.equal(await requireTpvMarianManager("tpv-user-owner-manager"), true);
    } finally {
        reset();
    }
});

test("TPV Wix Admin collaborator retains manager access without a Bookings Staff row", async () => {
    mocks.members._current = null;
    mocks.memberRoles._roles = [{ name: "Admin" }];
    mocks.memberRoles._error = null;
    mocks.auth._tokenInfo = {
        active: true,
        subjectType: "USER",
        subjectId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    };
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-user-admin");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, true);
        assert.equal(context.identityType, "USER");
        assert.equal(context.memberRole, "ADMIN");
        assert.equal(context.roleWebsite, "ADMIN");
        assert.equal(context.resourceId, null);
        assert.equal(await requireTpvMarianManager("tpv-user-admin-manager"), true);
    } finally {
        reset();
    }
});
