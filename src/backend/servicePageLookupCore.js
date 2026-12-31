const DEFAULT_EXCLUDED_PATHS = new Set([
    "servicios",
    "service",
    "servicio",
    "servicio-2",
    "pagina-de-servicio-2",
    "pagina-de-servicio",
    "service-page",
    "service-page-2",
]);

export function resolveServicePageLookup({
    pathSegments = [],
    explicitServiceId = "",
    explicitSlug = "",
    queryServiceId = "",
    querySlug = "",
    normalize = (value) => String(value ?? "").trim(),
    isGuid = () => false,
    excludedPaths = DEFAULT_EXCLUDED_PATHS,
} = {}) {
    const segments = Array.isArray(pathSegments) ? pathSegments : [];
    const pathLookup = normalize(segments[segments.length - 1]);
    if (pathLookup && !excludedPaths.has(String(pathLookup).toLowerCase().trim())) {
        return pathLookup;
    }

    const explicitId = String(explicitServiceId || "").trim();
    if (explicitId && isGuid(explicitId)) return explicitId.toLowerCase();

    const urlSlug = normalize(explicitSlug);
    if (urlSlug) return urlSlug;

    const queryId = String(queryServiceId || "").trim();
    if (queryId && isGuid(queryId)) return queryId.toLowerCase();

    return normalize(querySlug) || null;
}
