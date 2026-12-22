const CATALOG_LABEL = /^cat[aá]logo$/i;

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

    return [...links];
}

export async function openCatalogNavigation(page) {
    for (const frame of page.frames()) {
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

    return false;
}
