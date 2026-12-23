import test from "node:test";
import assert from "node:assert/strict";
import {
    resolveTpvMemberRole,
    isTpvMemberAuthorizedRole,
    isTpvMemberManagerRole,
} from "../tpv/tpvMemberRolesCore.js";

test("TPV staff authorization requires the exact Wix role ID and role name", () => {
    const staffRole = { _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "STAFF MIEMBROS ROL" };
    assert.equal(resolveTpvMemberRole([staffRole]), "STAFF MIEMBROS ROL");
    assert.equal(resolveTpvMemberRole([{ title: "STAFF MIEMBROS ROL" }]), null);
    assert.equal(resolveTpvMemberRole([{ _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "STAFF" }]), null);
    assert.equal(resolveTpvMemberRole([{ _id: "00000000-0000-0000-0000-000000000000", title: "STAFF MIEMBROS ROL" }]), null);
    assert.equal(resolveTpvMemberRole([{ _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "STAFF MIEMBROS ROL EXTRA" }]), null);
    assert.equal(resolveTpvMemberRole([{ title: "ROL MIEMBROS PROPIETARIO" }]), "ROL MIEMBROS PROPIETARIO");
    assert.equal(resolveTpvMemberRole([{ name: "Admin" }]), "ADMIN");
    assert.equal(resolveTpvMemberRole([{ title: "Customer" }]), null);
});

test("TPV owner role has manager authority; staff role does not", () => {
    const staff = resolveTpvMemberRole([{ _id: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc", title: "STAFF MIEMBROS ROL" }]);
    const owner = resolveTpvMemberRole([{ title: "ROL MIEMBROS PROPIETARIO" }]);
    assert.equal(isTpvMemberAuthorizedRole(staff), true);
    assert.equal(isTpvMemberManagerRole(staff), false);
    assert.equal(isTpvMemberAuthorizedRole(owner), true);
    assert.equal(isTpvMemberManagerRole(owner), true);
    assert.equal(isTpvMemberManagerRole("ADMIN"), true);
    assert.equal(isTpvMemberAuthorizedRole(null), false);
});
