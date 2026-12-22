import test, { afterEach } from "node:test";
import assert from "node:assert/strict";

import {
    getTpvStaffCollaboratorAccessContext,
    requireTpvStaffCollaboratorAccess,
    requireTpvMarianManager,
} from "../security.js";
import { mocks } from "./loader.mjs";

const previousToken = { ...mocks.auth._tokenInfo };
let previousRoles = mocks.members._roles;
let previousRolesError = mocks.members._rolesError;

afterEach(() => {
    mocks.auth._tokenInfo = { ...previousToken };
    mocks.members._roles = previousRoles;
    mocks.members._rolesError = previousRolesError;
});

function setMemberRoles(roles, subjectType = "MEMBER") {
    mocks.auth._tokenInfo = {
        active: true,
        subjectType,
        subjectId: "11111111-1111-4111-8111-111111111111",
        siteId: "188bed94-177c-4bc9-a9f0-35080d874f3e",
    };
    mocks.members._roles = roles;
    mocks.members._rolesError = null;
}

test("TPV native Wix STAFF role authorizes operational methods but not owner operations", async () => {
    setMemberRoles([{ title: "ROL MIEMBROS STAFF" }]);

    const context = await getTpvStaffCollaboratorAccessContext("qa-staff");
    assert.equal(context.authenticated, true);
    assert.equal(context.authorized, true);
    assert.equal(context.isOwner, false);
    assert.deepEqual(context.roles, ["ROL MIEMBROS STAFF"]);
    assert.equal((await requireTpvStaffCollaboratorAccess("qa-staff")).subjectId,
        "11111111-1111-4111-8111-111111111111");
    await assert.rejects(requireTpvMarianManager("qa-staff"), { code: "ACCESS_DENIED" });
});

test("TPV native Wix OWNER role authorizes operational and owner-only methods", async () => {
    setMemberRoles([{ title: "ROL MIEMBROS PROPIETARIO" }]);

    const context = await getTpvStaffCollaboratorAccessContext("qa-owner");
    assert.equal(context.authorized, true);
    assert.equal(context.isOwner, true);
    assert.equal(await requireTpvMarianManager("qa-owner"), true);
});

test("Wix site owner/admin collaborator is recognized only through Wix Admin role", async () => {
    setMemberRoles([{ title: "Admin" }], "USER");

    const context = await getTpvStaffCollaboratorAccessContext("qa-collaborator");
    assert.equal(context.authorized, true);
    assert.equal(context.isOwner, true);
    assert.equal(await requireTpvMarianManager("qa-collaborator"), true);
});

test("unassigned member and unrelated roles are denied without Bookings or CMS role fallback", async () => {
    setMemberRoles([{ title: "CLIENTE" }]);

    const context = await getTpvStaffCollaboratorAccessContext("qa-forbidden");
    assert.equal(context.authenticated, true);
    assert.equal(context.authorized, false);
    await assert.rejects(requireTpvStaffCollaboratorAccess("qa-forbidden"), { code: "FORBIDDEN" });
});

test("Wix role-provider errors fail closed and remain distinguishable", async () => {
    setMemberRoles([]);
    mocks.members._rolesError = new Error("WIX_ROLES_UNAVAILABLE");

    await assert.rejects(
        getTpvStaffCollaboratorAccessContext("qa-provider-error"),
        { code: "TPV_WIX_ROLE_LOOKUP_FAILED" },
    );
});
