const TPV_MEMBER_ROLES = Object.freeze({
    STAFF: "ROL MIEMBROS STAFF",
    OWNER: "ROL MIEMBROS PROPIETARIO",
});

function normalizeRoleTitle(value) {
    return String(value ?? "").trim().replace(/\s+/g, " ").toUpperCase();
}

/**
 * Resolves only titles returned by Wix's server-side CurrentMember.getRoles().
 * The browser never supplies or selects the role used for authorization.
 */
export function resolveTpvMemberRole(roles) {
    const roleList = Array.isArray(roles) ? roles : [];
    const titles = new Set(roleList.map((role) => normalizeRoleTitle(role?.title)).filter(Boolean));
    const systemNames = new Set(roleList.map((role) => normalizeRoleTitle(role?.name)).filter(Boolean));

    if (titles.has(TPV_MEMBER_ROLES.OWNER)) return TPV_MEMBER_ROLES.OWNER;
    if (titles.has(TPV_MEMBER_ROLES.STAFF)) return TPV_MEMBER_ROLES.STAFF;
    // Wix returns the system role as { name: "Admin" }, not as a custom title.
    if (systemNames.has("ADMIN")) return "ADMIN";
    return null;
}

export function isTpvMemberAuthorizedRole(role) {
    return role === TPV_MEMBER_ROLES.STAFF ||
        role === TPV_MEMBER_ROLES.OWNER ||
        role === "ADMIN";
}

export function isTpvMemberManagerRole(role) {
    return role === TPV_MEMBER_ROLES.OWNER || role === "ADMIN";
}
