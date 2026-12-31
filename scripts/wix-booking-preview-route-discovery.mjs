const CATALOG_LABEL = /cat[aá]logo|reserva\s*online|reservar/i;
const AUTH_REQUIRED_HOSTS = new Set(["users.wix.com", "manage.wix.com"]);
const ACCESS_DENIED_TEXT = /(?:access denied|access is denied|permission denied|you do not have permission|you don't have permission|not authorized|unauthorized|forbidden|acceso denegado|permiso denegado|no tienes permiso|no está autorizado|no autorizado)/i;
const LOGIN_PAGE_TITLE = /^(?:(?:wix|account)\s*[-|:]\s*)?(?:sign in|log in|login|iniciar sesión|acceder)(?:\s*[-|:].*)?$/i;
const LOGIN_CONTINUE_TEXT = /(?:sign in|log in|iniciar sesión|acceder)\s+(?:to continue|to proceed|para continuar|para seguir)/i;

export function isPreviewAuthenticationRequired({ url = "", frameUrls = [], title = "", text = "", status = 0 } = {}) {
    const hostnames = [url, ...frameUrls].flatMap((value) => {
        try { return [new URL(value).hostname.toLowerCase()]; } catch { return []; }
    });
    if (hostnames.some((hostname) => AUTH_REQUIRED_HOSTS.has(hostname)) ||
        Number(status) === 401 || Number(status) === 403) {
        return true;
    }
    return ACCESS_DENIED_TEXT.test(String(title) + " " + String(text).slice(0, 12000)) ||
        LOGIN_PAGE_TITLE.test(String(title).trim()) ||
        LOGIN_CONTINUE_TEXT.test(String(text).slice(0, 12000));
}

export function assertPreviewAuthenticationAvailable(context) {
    if (!isPreviewAuthenticationRequired(context)) return;
    throw Object.assign(new Error("PREVIEW_AUTH_REQUIRED"), { code: "PREVIEW_AUTH_REQUIRED" });
}

function bookingRoutePriority(href) {
    try {
        const path = new URL(href).pathname.toLowerCase();
        if (/\/(?:catalogo|reserva-online)(?:\/|$)/.test(path)) return 0;
        if (/\/service-page(?:\/|$)/.test(path)) return 1;
        if (/\/booking-calendar(?:\/|$)/.test(path)) return 2;
    } catch {
        // Keep malformed links last; the caller applies the URL allowlist.
    }
    return 3;
}

export async function collectBookingPreviewLinks(page) {
    const links = new Set();

    for (const frame of page.frames()) {
        const frameLinks = await frame.locator("a[href]")
            .evaluateAll((anchors) => anchors.map((anchor) => anchor.href).filter(Boolean))
            .catch(() => []);

        for (const href of frameLinks) {
            links.add(href);
        }
    }

    return [...links].sort((left, right) =>
        bookingRoutePriority(left) - bookingRoutePriority(right) || left.localeCompare(right)
    );
}

export async function openCatalogNavigation(page) {
    for (const frame of page.frames()) {
        const hrefLocator = frame.locator('a[href*="/reserva-online"]');
        const hrefCount = await hrefLocator.count().catch(() => 0);
        const hrefMatches = [];
        for (let index = 0; index < hrefCount; index += 1) {
            const item = hrefLocator.nth(index);
            if (await item.isVisible().catch(() => false)) hrefMatches.push(item);
        }
        if (hrefMatches.length === 1) {
            await hrefMatches[0].click({ timeout: 5000 });
            return true;
        }

        for (const role of ["menuitem", "link", "button"]) {
            const locator = frame.getByRole(role, { name: CATALOG_LABEL });
            const count = await locator.count().catch(() => 0);
            const visible = [];
            for (let index = 0; index < count; index += 1) {
                const item = locator.nth(index);
                if (await item.isVisible().catch(() => false)) visible.push(item);
            }
            if (visible.length === 1) {
                await visible[0].click({ timeout: 5000 });
                return true;
            }
        }
    }

    // Preview fallback: navigate only within the current Marian Madrid origin,
    // preserving rc=test-site (or other Preview query parameters).
    if (typeof page.goto === "function") {
        try {
            const current = new URL(page.url());
            if (current.protocol === "https:" && current.hostname === "www.marianmadrid.es") {
                current.pathname = "/reserva-online";
                current.hash = "";
                const response = await page.goto(current.toString(), {
                    waitUntil: "domcontentloaded",
                    timeout: 20000,
                });
                return Boolean(response && response.status() < 400);
            }
        } catch {
            // The caller can continue link discovery if direct Preview navigation is unavailable.
        }
    }
    return false;
}


export function isEditorPreviewUrl(value) {
    try {
        const url = new URL(value);
        return url.protocol === "https:" &&
            url.hostname.endsWith(".editor.wix.com") &&
            url.pathname.includes("/renderer/external_preview/document/");
    } catch {
        return false;
    }
}

/** Resolve a site route without dropping Wix Editor Preview's document context. */
export function resolvePreviewUrl(rootUrl, route) {
    if (!rootUrl) return null;
    const cleanRoute = String(route || "").trim();
    if (!cleanRoute) return rootUrl;

    const root = new URL(rootUrl);
    if (isEditorPreviewUrl(rootUrl)) {
        const rootPath = root.pathname.replace(/\\/+$/, "");
        const routePath = cleanRoute.replace(/^\\/+/, "").replace(/\\/+$/, "");
        root.pathname = rootPath + "/" + routePath;
        root.hash = "";
        return root.toString();
    }

    return new URL(cleanRoute, root).toString();
}
