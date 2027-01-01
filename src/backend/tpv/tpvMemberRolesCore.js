const TPV_MEMBER_ROLES = Object.freeze({
    OWNER_ID: "3a929562-bc31-46ac-8799-6daec4be5db2",
    OWNER: "PROPIETARIO MIEMBROS ROL",
    STAFF_ID: "a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc",
    STAFF: "STAFF MIEMBROS ROL",
});

function normalizeRoleTitle(value) {
    return String(value ?? "").trim().replace(/\s+/g, " ").toUpperCase();
}

/**
 * Resolves authorization from roles returned by Wix server-side CurrentMember.getRoles().
 * OWNER and STAFF authorization use only their configured immutable Wix role IDs.
 */
export function resolveTpvMemberRole(roles) {
    try {
        const roleList = Array.isArray(roles) ? roles : [];
        const systemNames = new Set(roleList.map((role) => normalizeRoleTitle(role?.name)).filter(Boolean));
        const roleIds = new Set(roleList.map((role) => String(role?._id || "").trim()).filter(Boolean));

        // Manager roles must win when Wix returns several roles together. In
        // particular, currentMember.getRoles() adds { name: "Admin" } for site
        // owners/contributors with admin permissions.
        if (systemNames.has("ADMIN") || roleIds.has(TPV_MEMBER_ROLES.OWNER_ID)) return "ADMIN";
        if (roleIds.has(TPV_MEMBER_ROLES.STAFF_ID)) return "STAFF";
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
