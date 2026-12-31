const TPV_MEMBER_ROLES = Object.freeze({
    STAFF_ID: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc",
    STAFF: "STAFF MIEMBROS ROL",
    OWNER: "ROL MIEMBROS PROPIETARIO",
});

function normalizeRoleTitle(value) {
    return String(value ?? "").trim().replace(/\s+/g, " ").toUpperCase();
}

/**
 * Resolves authorization from roles returned by Wix server-side CurrentMember.getRoles().
 * STAFF authorization uses only the configured immutable Wix role ID.
 * The owner role remains the existing exact Wix role title until its ID is supplied.
 */
export function resolveTpvMemberRole(roles) {
    try {
        const roleList = Array.isArray(roles) ? roles : [];
        const titles = new Set(roleList.map((role) => normalizeRoleTitle(role?.title)).filter(Boolean));
        const systemNames = new Set(roleList.map((role) => normalizeRoleTitle(role?.name)).filter(Boolean));

        // Manager roles must win when Wix returns several roles together. In
        // particular, currentMember.getRoles() adds { name: "Admin" } for site
        // owners/contributors with admin permissions.
        if (systemNames.has("ADMIN")) return "ADMIN";
        if (titles.has(TPV_MEMBER_ROLES.OWNER)) return TPV_MEMBER_ROLES.OWNER;
        if (roleList.some((role) => String(role?._id || "").trim() === TPV_MEMBER_ROLES.STAFF_ID)) {
            return TPV_MEMBER_ROLES.STAFF;
        }
        return null;
    } catch {
        return null;
    }
}

export function isTpvMemberAuthorizedRole(role) {
    return role === TPV_MEMBER_ROLES.STAFF ||
        role === TPV_MEMBER_ROLES.OWNER ||
        role === "ADMIN";
}

export function isTpvMemberManagerRole(role) {
    return role === TPV_MEMBER_ROLES.OWNER || role === "ADMIN";
}
