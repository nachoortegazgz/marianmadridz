import test from "node:test";
import assert from "node:assert/strict";
import { mocks } from "./loader.mjs";
const { getTpvStaffCollaboratorAccessContext, requireTpvStaffCollaboratorAccess, requireTpvMarianManager } = await import("../security.js");

const MEMBER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const CONTACT_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function setMemberRole(title) {
    mocks.members._current = { member: { _id: MEMBER_ID, contactId: CONTACT_ID } };
    mocks.memberRoles._roles = title ? [{ title }] : [];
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
    setMemberRole("ROL MIEMBROS STAFF");
    try {
        const context = await getTpvStaffCollaboratorAccessContext("tpv-member-staff");
        assert.equal(context.authenticated, true);
        assert.equal(context.authorized, true);
        assert.equal(context.identityType, "MEMBER");
        assert.equal(context.memberId, MEMBER_ID);
        assert.equal(context.memberRole, "ROL MIEMBROS STAFF");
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
    setMemberRole("ROL MIEMBROS PROPIETARIO");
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
    setMemberRole("Customer");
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

test("TPV MEMBER role lookup failure fails closed", async () => {
    setMemberRole("ROL MIEMBROS STAFF");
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
