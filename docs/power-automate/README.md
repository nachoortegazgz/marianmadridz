# Power Automate — cinco flujos nuevos (blueprints manuales)

**Fecha:** 2026-12-17  
**Estado:** especificaciones de construcción manual; no son exports ZIP ni flujos desplegados.  
**Entorno objetivo:** `marianmadrid (default)`, `Default-f1524d4e-8509-4e25-b280-dc69d338c1f5`.  
**Sitio:** `/sites/MarianMadridCumplimiento`  
**Biblioteca:** `MarianMadrid_RegistroFiscal`.

## Importante: orden de construcción

El repositorio no puede fabricar un paquete de solución válido sin los IDs reales de conexión y los recursos que aún no existen en el tenant. Estos archivos son guías reproducibles, con nombres, triggers, acciones, condiciones, expresiones, columnas y pruebas. Crear cada flujo manualmente siguiendo su archivo; no importar estos Markdown como si fueran una solución.

**No crear/activar todavía PA-01..PA-05** hasta completar los prerequisitos siguientes.

## Prerequisitos bloqueantes

1. Crear y validar cuatro listas SharePoint en el sitio indicado, fuera de las carpetas fuente:
   - `MM_IntegrationEvents`
   - `MM_IntegrationReconciliation`
   - `MM_IntegrationDeadLetter`
   - `MM_IntegrationHealth`
2. Aplicar esquema de columnas descrito en `SCHEMAS.md`; activar unicidad donde se indique y comprobar permisos.
3. Confirmar que el conector SharePoint de Power Automate usa el sitio y la biblioteca canónicos.
4. Mantener todos los flujos apagados hasta completar pruebas.
5. PA-02 no podrá conciliar con Wix Outbox hasta que exista un endpoint Wix autenticado GET-only, versionado y paginado. Hasta entonces el resultado debe ser `SHAREPOINT_OBSERVATION_ONLY`.
6. PA-03 no puede afirmar verificación SHA-256 sin un checksum fiable y evidencia read-back producidos por el writer Wix. Si faltan, registrar `HASH_NOT_VERIFIABLE`.

## Invariantes de seguridad

- Wix backend → Microsoft Graph sigue siendo el único writer de archivos RAW.
- Power Automate solo observa la biblioteca y escribe en las cuatro listas técnicas aprobadas.
- Prohibido crear, actualizar, mover, renombrar o eliminar archivos/carpetas de la biblioteca.
- No escribir en Wix CMS, TPV, AEAT, caja, laboral ni sistemas comerciales.
- No descargar ni copiar payloads RAW a listas o run history.
- No registrar NIF, nombres, emails, teléfonos, tokens, secretos ni contenido documental.
- Rechazar `_QA_SINTETICO`, bibliotecas distintas, rutas no allowlisted y particiones mensuales no verificadas.
- No crear automáticamente carpetas año/mes.
- Gates vigentes: `RAW_SOURCE_CAPTURE_MODE=disabled`, `EXTERNAL_INTEGRATION_READ_ONLY=true`, escritores comerciales/fiscales/laborales deshabilitados, `RELEASE: NO-GO`.

## Los cinco diseños

| Flujo | Especificación | Tipo |
|---|---|---|
| PA-01 `MM-Raw-Ingest-Monitor` | [PA-01](PA-01-MM-Raw-Ingest-Monitor.md) | Automático, archivo creado |
| PA-02 `MM-Raw-Reconcile` | [PA-02](PA-02-MM-Raw-Reconcile.md) | Instantáneo/manual |
| PA-03 `MM-Raw-Document-Verify` | [PA-03](PA-03-MM-Raw-Document-Verify.md) | Instantáneo, child flow |
| PA-04 `MM-Raw-DeadLetter` | [PA-04](PA-04-MM-Raw-DeadLetter.md) | Instantáneo, child flow |
| PA-05 `MM-Raw-Health` | [PA-05](PA-05-MM-Raw-Health.md) | Instantáneo/manual |

## Orden recomendado de creación

1. Crear listas desde `SCHEMAS.md`.
2. Crear PA-04 y PA-03 como flujos secundarios, sin activar.
3. Crear PA-01 con la acción de registro a lista y rutas allowlisted.
4. Crear PA-02 en modo observación SharePoint-only.
5. Crear PA-05 manual.
6. Ejecutar las pruebas negativas y positivas de cada especificación.
7. Guardar capturas/export de cada flow y documentar Flow ID, owner, connection references y resultado.
8. Activar solo tras aprobación explícita y revisión de permisos mínimos.

**Plan de Whenever:** la cuenta vinculada consultada tiene plan Free con máximo de un workflow activo; este límite pertenece a Whenever y no afecta a los cinco flujos de Power Automate descritos aquí.
