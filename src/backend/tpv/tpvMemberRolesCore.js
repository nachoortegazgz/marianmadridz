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
    const titles = new Set(
        (Array.isArray(roles) ? roles : [])
            .map((role) => normalizeRoleTitle(role?.title))
            .filter(Boolean)
    );

    if (titles.has(TPV_MEMBER_ROLES.OWNER)) return TPV_MEMBER_ROLES.OWNER;
    if (titles.has(TPV_MEMBER_ROLES.STAFF)) return TPV_MEMBER_ROLES.STAFF;
    // Wix adds this system role for site owners/contributors with admin access.
    if (titles.has("ADMIN")) return "ADMIN";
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
