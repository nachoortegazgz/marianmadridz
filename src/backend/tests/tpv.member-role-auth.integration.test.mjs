import test from "node:test";
import assert from "node:assert/strict";
import { mocks } from "./loader.mjs";
const { getTpvStaffCollaboratorAccessContext, getTpvAccessCapabilities, requireTpvStaffCollaboratorAccess, requireTpvMarianManager } = await import("../security.js");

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
    setMemberRole({ _id: "3a929562-bc31-46ac-8799-6daec4be5db2", title: "PROPIETARIO MIEMBROS ROL" });
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-member-owner");
        assert.equal(context.authorized, true);
        assert.equal(context.memberRole, "ADMIN");
        await requireTpvStaffCollaboratorAccess("tpv-member-owner-guard");
        assert.equal(await requireTpvMarianManager("tpv-member-owner-manager"), true);
    } finally {
        reset();
    }
});

test("TPV MEMBER owner display title without the immutable role ID is denied", async () => {
    for (const role of [
        { title: "PROPIETARIO MIEMBROS ROL" },
        { title: "ROL MIEMBROS PROPIETARIO" },
    ]) {
        setMemberRole(role);
        try {
            const context = await getTpvStaffCollaboratorAccessContext("tpv-member-owner-title-only");
            assert.equal(context.authenticated, true);
            assert.equal(context.authorized, false);
            assert.equal(context.memberRole, null);
            await assert.rejects(
                () => requireTpvStaffCollaboratorAccess("tpv-member-owner-title-only-guard"),
                { code: "FORBIDDEN" },
            );
        } finally {
            reset();
        }
    }
});

test("TPV MEMBER STAFF capabilities allow cashier and sales work but deny manager-only actions", async () => {
    setMemberRole({ _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "STAFF MIEMBROS ROL" });
    try {
        const capabilities = await getTpvAccessCapabilities("tpv-member-staff-capabilities");
        assert.equal(capabilities.authorized, true);
        assert.equal(capabilities.isStaff, true);
        assert.equal(capabilities.canOperateTpv, true);
        assert.equal(capabilities.canOpenCash, true);
        assert.equal(capabilities.canRegisterSales, true);
        assert.equal(capabilities.canRegisterCashMovements, true);
        assert.equal(capabilities.canRefund, false);
        assert.equal(capabilities.canViewAudit, false);
        assert.equal(capabilities.canExport, false);
        assert.equal(capabilities.canCloseCash, false);
    } finally {
        reset();
    }
});

test("TPV MEMBER owner capabilities include manager-only operations", async () => {
    setMemberRole({ _id: "3a929562-bc31-46ac-8799-6daec4be5db2", title: "PROPIETARIO MIEMBROS ROL" });
    try {
        const capabilities = await getTpvAccessCapabilities("tpv-member-owner-capabilities");
        assert.equal(capabilities.authorized, true);
        assert.equal(capabilities.isManager, true);
        for (const capability of [
            "canOperateTpv", "canOpenCash", "canRegisterSales",
            "canRegisterCashMovements", "canRefund", "canViewAudit",
            "canExport", "canCloseCash",
        ]) assert.equal(capabilities[capability], true, capability);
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

const staffDirectory = await import("../staff.js");
const ADMIN_RESOURCE_ID = "e556070a-6d6a-402e-8422-11133033ea76";
const STYLIST_RESOURCE_ID = "07f7344f-e7e4-4c53-854b-47fd82ac8d40";

function setUserIdentity(userId) {
    mocks.members._current = null;
    mocks.memberRoles._roles = [];
    mocks.memberRoles._error = new Error("currentMember roles are not bound to USER collaborator identity");
    mocks.auth._tokenInfo = {
        active: true,
        subjectType: "USER",
        subjectId: userId,
        siteId: "188bed94-177c-4bc9-a9f0-35080d874f3e",
    };
}

function mockConnectedStaff(userId, resourceId = STYLIST_RESOURCE_ID, connectionStatus = "CONNECTED") {
    mocks.sdk["bookings::staffMembers"] = {
        queryStaffMembers: async () => ({
            staffMembers: [{
                _id: "33333333-3333-4333-8333-333333333333",
                resourceId,
                name: "Connected collaborator",
                serviceProvider: true,
                associatedWixIdentity: {
                    connection: { status: connectionStatus },
                    identificationData: { wixUserId: userId },
                },
                resource: {},
            }],
            pagingMetadata: { hasNext: false, cursors: { next: "" } },
        }),
    };
}

test("TPV developer USER allowlist grants all TPV and manager operations on the exact site", async () => {
    const userId = "ab7708e9-6471-441e-b5f9-93a9e02bf4b3";
    setUserIdentity(userId);
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-developer-allowlist");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, true);
        assert.equal(context.identityType, "USER");
        assert.equal(context.wixUserId, userId);
        assert.equal(context.isDeveloper, true);
        assert.equal(context.roleWebsite, "ADMIN");
        assert.equal(context.displayName, "DESARROLLADOR");
        await requireTpvStaffCollaboratorAccess("tpv-developer-staff-guard");
        assert.equal(await requireTpvMarianManager("tpv-developer-manager-guard"), true);
    } finally {
        reset();
    }
});

test("TPV developer USER is rejected when the Wix token belongs to another site", async () => {
    const userId = "ab7708e9-6471-441e-b5f9-93a9e02bf4b3";
    setUserIdentity(userId);
    mocks.auth._tokenInfo.siteId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-developer-wrong-site");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, false);
        await assert.rejects(
            () => requireTpvStaffCollaboratorAccess("tpv-developer-wrong-site-guard"),
            { code: "FORBIDDEN" },
        );
    } finally {
        reset();
    }
});

test("TPV USER is authorized by exact Bookings identity and explicit website role", async () => {
    const userId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    setUserIdentity(userId);
    mockConnectedStaff(userId, STYLIST_RESOURCE_ID);
    staffDirectory.invalidateStaffCache();
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-user-stylist");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, true);
        assert.equal(context.identityType, "USER");
        assert.equal(context.wixUserId, userId);
        assert.equal(context.memberRole, null);
        assert.equal(context.roleWebsite, "ESTILISTA");
        assert.equal(context.resourceId, STYLIST_RESOURCE_ID);
        await requireTpvStaffCollaboratorAccess("tpv-user-stylist-guard");
        await assert.rejects(
            () => requireTpvMarianManager("tpv-user-stylist-manager"),
            { code: "ACCESS_DENIED" },
        );
    } finally {
        delete mocks.sdk["bookings::staffMembers"];
        staffDirectory.invalidateStaffCache();
        reset();
    }
});

test("TPV USER with DISCONNECTED Bookings identity is authorized by exact wixUserId and allowed website role", async () => {
    const userId = "98989898-9898-4989-8989-989898989898";
    setUserIdentity(userId);
    mockConnectedStaff(userId, STYLIST_RESOURCE_ID, "DISCONNECTED");
    staffDirectory.invalidateStaffCache();
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-user-disconnected-staff");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, true);
        assert.equal(context.wixUserId, userId);
        assert.equal(context.roleWebsite, "ESTILISTA");
        assert.equal(context.resourceId, STYLIST_RESOURCE_ID);
        await requireTpvStaffCollaboratorAccess("tpv-user-disconnected-staff-guard");
    } finally {
        delete mocks.sdk["bookings::staffMembers"];
        staffDirectory.invalidateStaffCache();
        reset();
    }
});

test("TPV USER ESTILISTA receives staff capabilities only", async () => {
    const userId = "12121212-1212-4212-8212-121212121212";
    setUserIdentity(userId);
    mockConnectedStaff(userId, STYLIST_RESOURCE_ID);
    staffDirectory.invalidateStaffCache();
    try {
        const capabilities = await getTpvAccessCapabilities("tpv-user-stylist-capabilities");
        assert.equal(capabilities.authorized, true);
        assert.equal(capabilities.isStaff, true);
        assert.equal(capabilities.canOperateTpv, true);
        assert.equal(capabilities.canOpenCash, true);
        assert.equal(capabilities.canRegisterSales, true);
        assert.equal(capabilities.canRegisterCashMovements, true);
        assert.equal(capabilities.canRefund, false);
        assert.equal(capabilities.canViewAudit, false);
        assert.equal(capabilities.canExport, false);
        assert.equal(capabilities.canCloseCash, false);
    } finally {
        delete mocks.sdk["bookings::staffMembers"];
        staffDirectory.invalidateStaffCache();
        reset();
    }
});

test("TPV USER ADMIN resource receives manager capabilities", async () => {
    const userId = "13131313-1313-4313-8313-131313131313";
    setUserIdentity(userId);
    mockConnectedStaff(userId, ADMIN_RESOURCE_ID);
    staffDirectory.invalidateStaffCache();
    try {
        const capabilities = await getTpvAccessCapabilities("tpv-user-admin-capabilities");
        assert.equal(capabilities.authorized, true);
        assert.equal(capabilities.isManager, true);
        for (const capability of [
            "canOperateTpv", "canOpenCash", "canRegisterSales",
            "canRegisterCashMovements", "canRefund", "canViewAudit",
            "canExport", "canCloseCash",
        ]) assert.equal(capabilities[capability], true, capability);
    } finally {
        delete mocks.sdk["bookings::staffMembers"];
        staffDirectory.invalidateStaffCache();
        reset();
    }
});

test("TPV USER manager access requires explicit ADMIN Bookings resource mapping", async () => {
    const userId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
    setUserIdentity(userId);
    mockConnectedStaff(userId, ADMIN_RESOURCE_ID);
    staffDirectory.invalidateStaffCache();
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-user-explicit-admin");
        assert.equal(context.authorized, true);
        assert.equal(context.memberRole, null);
        assert.equal(context.roleWebsite, "ADMIN");
        assert.equal(context.resourceId, ADMIN_RESOURCE_ID);
        await requireTpvStaffCollaboratorAccess("tpv-user-explicit-admin-guard");
        assert.equal(await requireTpvMarianManager("tpv-user-explicit-admin-manager"), true);
    } finally {
        delete mocks.sdk["bookings::staffMembers"];
        staffDirectory.invalidateStaffCache();
        reset();
    }
});

test("TPV USER cannot inherit Wix STAFF or Admin roles without a Bookings mapping", async () => {
    const userId = "ffffffff-ffff-4fff-8fff-ffffffffffff";
    setUserIdentity(userId);
    mocks.memberRoles._roles = [
        { _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "STAFF MIEMBROS ROL" },
        { name: "Admin" },
    ];
    mocks.sdk["bookings::staffMembers"] = {
        queryStaffMembers: async () => ({
            staffMembers: [],
            pagingMetadata: { hasNext: false, cursors: { next: "" } },
        }),
    };
    staffDirectory.invalidateStaffCache();
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-user-no-bookings-map");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, false);
        assert.equal(context.memberRole, null);
        assert.equal(context.roleWebsite, null);
        await assert.rejects(
            () => requireTpvStaffCollaboratorAccess("tpv-user-no-bookings-map-guard"),
            { code: "FORBIDDEN" },
        );
        await assert.rejects(
            () => requireTpvMarianManager("tpv-user-no-bookings-map-manager"),
            { code: "ACCESS_DENIED" },
        );
    } finally {
        delete mocks.sdk["bookings::staffMembers"];
        staffDirectory.invalidateStaffCache();
        reset();
    }
});

test("TPV USER Bookings provider outage fails closed even when Wix role lookup reports Admin", async () => {
    const userId = "abababab-abab-4bab-8bab-abababababab";
    setUserIdentity(userId);
    mocks.memberRoles._roles = [{ name: "Admin" }];
    mocks.sdk["bookings::staffMembers"] = {
        queryStaffMembers: async () => { throw new Error("Bookings unavailable"); },
    };
    staffDirectory.invalidateStaffCache();
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-user-bookings-outage");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, false);
        assert.equal(context.memberRole, null);
        await assert.rejects(
            () => requireTpvStaffCollaboratorAccess("tpv-user-bookings-outage-guard"),
            { code: "FORBIDDEN" },
        );
        await assert.rejects(
            () => requireTpvMarianManager("tpv-user-bookings-outage-manager"),
            { code: "ACCESS_DENIED" },
        );
    } finally {
        delete mocks.sdk["bookings::staffMembers"];
        staffDirectory.invalidateStaffCache();
        reset();
    }
});

test("TPV USER with Bookings identity but unmapped resource role is denied without fallback", async () => {
    const userId = "cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd";
    setUserIdentity(userId);
    mockConnectedStaff(userId, "dededede-dede-4ede-8ede-dededededede");
    staffDirectory.invalidateStaffCache();
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-user-unmapped-role");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, false);
        assert.equal(context.roleWebsite, null);
        assert.equal(context.resourceId, null);
        await assert.rejects(
            () => requireTpvStaffCollaboratorAccess("tpv-user-unmapped-role-guard"),
            { code: "FORBIDDEN" },
        );
    } finally {
        delete mocks.sdk["bookings::staffMembers"];
        staffDirectory.invalidateStaffCache();
        reset();
    }
});
