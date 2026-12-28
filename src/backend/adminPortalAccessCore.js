/**
 * Pure allowlist classification for the private Marian administration portal.
 * This module never authorizes a MEMBER by itself; its canonical staff identity
 * must be checked by the security boundary.
 */
export function resolveAdminPortalPrincipal(tokenInfo, config) {
    const siteId = String(config?.SITE_ID || "").trim();
    const subjectType = String(tokenInfo?.subjectType || "").trim().toUpperCase();
    const subjectId = String(tokenInfo?.subjectId || "").trim();
    const developerIds = Array.isArray(config?.DEVELOPER_WIX_USER_IDS)
        ? config.DEVELOPER_WIX_USER_IDS
        : [];

    if (
        tokenInfo?.active !== true ||
        !siteId ||
        String(tokenInfo?.siteId || "").trim() !== siteId ||
        !subjectId
    ) {
        return null;
    }

    if (subjectType === "USER" && developerIds.includes(subjectId)) {
        return { kind: "DEVELOPER", userId: subjectId };
    }

    if (subjectType === "MEMBER") {
        return { kind: "MEMBER", memberId: subjectId };
    }

    return null;
}
