import test from "node:test";
import assert from "node:assert/strict";
import {
    resolveTpvMemberRole,
    isTpvMemberAuthorizedRole,
    isTpvMemberManagerRole,
} from "../tpv/tpvMemberRolesCore.js";

test("TPV member authorization reads only exact Wix role titles", () => {
    assert.equal(resolveTpvMemberRole([{ title: "ROL MIEMBROS STAFF" }]), "ROL MIEMBROS STAFF");
    assert.equal(resolveTpvMemberRole([{ title: "ROL MIEMBROS PROPIETARIO" }]), "ROL MIEMBROS PROPIETARIO");
    assert.equal(resolveTpvMemberRole([{ name: "ROL MIEMBROS STAFF" }]), null);
    assert.equal(resolveTpvMemberRole([{ name: "Admin" }]), "ADMIN");
    assert.equal(resolveTpvMemberRole([{ title: "ROL MIEMBROS STAFF EXTRA" }]), null);
    assert.equal(resolveTpvMemberRole([{ title: "Customer" }]), null);
});

test("TPV owner role has manager authority; staff role does not", () => {
    const staff = resolveTpvMemberRole([{ title: " rol   miembros staff " }]);
    const owner = resolveTpvMemberRole([{ title: "ROL MIEMBROS PROPIETARIO" }]);
    assert.equal(isTpvMemberAuthorizedRole(staff), true);
    assert.equal(isTpvMemberManagerRole(staff), false);
    assert.equal(isTpvMemberAuthorizedRole(owner), true);
    assert.equal(isTpvMemberManagerRole(owner), true);
    assert.equal(isTpvMemberManagerRole("ADMIN"), true);
    assert.equal(isTpvMemberAuthorizedRole(null), false);
});
