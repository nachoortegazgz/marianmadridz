import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
    resolveTpvMemberRole,
    isTpvMemberAuthorizedRole,
    isTpvMemberManagerRole,
} from "../tpv/tpvMemberRolesCore.js";

test("TPV staff authorization uses the exact Wix role ID as its sole identifier", () => {
    const staffRole = { _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "STAFF MIEMBROS ROL" };
    assert.equal(resolveTpvMemberRole([staffRole]), "STAFF");
    assert.equal(resolveTpvMemberRole([{ title: "STAFF MIEMBROS ROL" }]), null);
    assert.equal(resolveTpvMemberRole([{ _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "Any display title" }]), "STAFF");
    assert.equal(resolveTpvMemberRole([{ _id: "00000000-0000-0000-0000-000000000000", title: "STAFF MIEMBROS ROL" }]), null);
    assert.equal(resolveTpvMemberRole([{ title: "PROPIETARIO MIEMBROS ROL" }]), null);
    assert.equal(resolveTpvMemberRole([{ title: "ROL MIEMBROS PROPIETARIO" }]), null);
    assert.equal(resolveTpvMemberRole([{ _id: "3a929562-bc31-46ac-8799-6daec4be5db2", title: "PROPIETARIO MIEMBROS ROL" }]), "ADMIN");
    assert.equal(resolveTpvMemberRole([{ _id: "3a929562-bc31-46ac-8799-6daec4be5db2", title: "Renamed title" }]), "ADMIN");
    assert.equal(resolveTpvMemberRole([{ name: "Admin" }]), "ADMIN");
    assert.equal(resolveTpvMemberRole([{ title: "Customer" }]), null);
});

test("TPV owner role has manager authority; staff role does not", () => {
    const staff = resolveTpvMemberRole([{ _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "STAFF MIEMBROS ROL" }]);
    const owner = resolveTpvMemberRole([{ _id: "3a929562-bc31-46ac-8799-6daec4be5db2", title: "PROPIETARIO MIEMBROS ROL" }]);
    assert.equal(isTpvMemberAuthorizedRole(staff), true);
    assert.equal(isTpvMemberManagerRole(staff), false);
    assert.equal(isTpvMemberAuthorizedRole(owner), true);
    assert.equal(isTpvMemberManagerRole(owner), true);
    assert.equal(isTpvMemberManagerRole("ADMIN"), true);
    assert.equal(isTpvMemberAuthorizedRole(null), false);
});


test("TPV manager roles take precedence over STAFF when Wix returns multiple roles", () => {
    const staff = { _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "STAFF MIEMBROS ROL" };
    const owner = { _id: "3a929562-bc31-46ac-8799-6daec4be5db2", title: "PROPIETARIO MIEMBROS ROL" };
    const admin = { name: "Admin" };

    assert.equal(resolveTpvMemberRole([staff, owner]), "ADMIN");
    assert.equal(resolveTpvMemberRole([staff, admin]), "ADMIN");
    assert.equal(resolveTpvMemberRole([owner, admin]), "ADMIN");
    assert.equal(resolveTpvMemberRole([staff, owner, admin]), "ADMIN");
    assert.equal(isTpvMemberManagerRole(resolveTpvMemberRole([staff, owner])), true);
    assert.equal(isTpvMemberManagerRole(resolveTpvMemberRole([staff, owner, admin])), true);
});


test("TPV role resolution fails closed when Wix returns malformed role objects", () => {
    const malformed = { get title() { throw new Error("WIX_ROLE_UNAVAILABLE"); } };
    assert.equal(resolveTpvMemberRole([malformed]), null);
    assert.equal(resolveTpvMemberRole(null), null);
});

 
test("TPV MEMBER operator attribution is ID-based and does not depend on Bookings displayName", async () => {
    const source = await readFile(new URL("../tpv/tpvOperatorContext.js", import.meta.url), "utf8");
    assert.ok(source.includes("function sameIdentityId(left, right)"));
    assert.ok(source.includes("sameIdentityId(staff.memberId, subjectId)"));
    assert.ok(source.includes("sameIdentityId(staff.wixUserId, subjectId)"));
    assert.ok(source.includes('memberId: identityType === "MEMBER" ? subjectId : null'));
    assert.ok(source.includes("operatorDisplayName: displayName || null"));
    assert.equal(source.includes("staff.displayName === subjectId"), false);
});
