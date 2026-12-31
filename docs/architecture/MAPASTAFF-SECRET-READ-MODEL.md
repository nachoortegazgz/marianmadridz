# MapaStaff: lectura exclusiva desde Wix Secrets Manager

**Fecha:** 2026-12-31  
**Base:** `main` en `f1ffaeebf01a821c941a72b79304a2e129172040`  
**Implementación:** rama `fix/mapa-staff-secret-readonly-source`  
**Ámbito:** lecturas backend de datos que antes consultaban la colección CMS `MapaStaff`.

## Decisión

El maestro JSON se consume desde el secreto Wix `MAPA_STAFF`, exclusivamente en backend mediante `getSecretValue()` (SDK oficial `@wix/secrets` elevado con `auth.elevate`). El valor nunca se devuelve a widgets, navegadores, logs ni respuestas públicas.

La colección CMS `MapaStaff` no se elimina ni se modifica. Sus definiciones físicas y hooks se conservan para compatibilidad e histórico, pero los flujos migrados dejan de consultarla.

## Contrato JSON

El lector acepta un array JSON de registros o un objeto exportado que contenga uno de estos arrays: `items`, `records` o `dataItems`. En exportaciones Wix, cada elemento puede tener `data` y `id`; el lector extrae el objeto `data` y normaliza `id` a `_id` cuando sea necesario.

Cada registro debe declarar `recordType` con uno de estos valores:

- `STAFF`
- `GESTORIA`
- `TERCERO`
- `CONFIG_SISTEMA`

Si existe `taxId`, debe ser texto. Los registros `TERCERO` no pueden repetir el mismo `taxId` normalizado. JSON mal formado, raíz no soportada, registros inválidos, duplicados o indisponibilidad del secreto producen error cerrado y no recurren a CMS.

El resultado parseado se cachea hasta el TTL configurado en `SDK_CONFIG.SECURITY.SECRET_CACHE_TTL_MS` (actualmente 300 segundos). Solo se cachean lecturas válidas.

## Flujos migrados

1. **EventLog:** `_resolveMapaStaffThirdParty()` resuelve el tercero por `recordType=TERCERO` y `taxId` a través de `findMapaStaffRecord()`. No ejecuta `dalQuery` ni `dalInsert` sobre `MapaStaff`. Si el tercero no está en el JSON, usa los datos ya validados de la operación como contexto transaccional, sin asignar un ID CMS ni crear una fila. Los campos fiscales se conservan en el snapshot y `thirdPartyId` queda nulo si no hay coincidencia en el maestro.
2. **systemHealthCheck:** deja de consultar el conteo CMS de `MapaStaff`; verifica el secreto y expone únicamente `accessible` y `recordCount`, sin datos personales.

## Seguridad y operación

- El nombre exacto del secreto es `MAPA_STAFF`.
- El contenido es JSON serializado como string.
- No se registra ni se devuelve el valor del secreto.
- La ausencia o invalidez del secreto bloquea el lookup; no hay fallback silencioso a CMS.
- No se migran, purgan ni sobrescriben registros CMS existentes.
- El cron de salud informa el estado del secreto, no la accesibilidad de la colección antigua.

## Pruebas añadidas

- Array JSON y envoltorio Wix `dataItems`.
- JSON/forma/registro inválidos.
- Duplicidad de terceros por NIF.
- Cache TTL y relectura tras expiración.
- Lookup por tipo y NIF normalizado.
- Contratos que prohíben consultas e inserciones de `MapaStaff` en EventLog y el cron de salud.

## Requisito de despliegue

El secreto debe existir en el sitio Wix como `MAPA_STAFF` y contener la exportación JSON vigente. No se copia ningún valor secreto a GitHub. Después del merge, la verificación Runtime debe confirmar que el secreto se resuelve correctamente; la suite offline solo valida el parser y los contratos.
