# Capa 3 — evaluación de cierre de Hitos 4 y 5

Fecha: 2026-12-14
Base revisada: `main` en `11fe82a2b64a83b23fbfe067d36fb1dcee9ee264`.

## Resultado

**NO-GO para declarar Hitos 4 y 5 completados.** Este informe evita convertir verificaciones de código en afirmaciones de runtime o tenant no demostradas.

## Evidencia comprobada

- `src/backend/jobs.config` usa `Europe/Madrid`; no contiene un job RAW recovery.
- `src/backend/exports/rawSourceRecoveryAdmin.web.js` ya tiene una recuperación manual, pero usa `Permissions.Admin`, no la superficie SiteMember + staff + manager solicitada.
- `runRawSourceRecoveryWithLock` implementa el lock CAS con propietario, renovación y liberación condicionada.
- `recoverPendingRawSourceEvents` limita por parámetro, emite eventos inmutables de intento/resultado y exige read-back verificado. La reserva original no se modifica.
- `rawSourceWriter.js` devuelve `NOT_QUEUED` con `EXTERNAL_INTEGRATION_READ_ONLY` salvo el modo sintético expresamente habilitado. La captura está deshabilitada por defecto.
- El mapa oficial sitúa las fuentes operativas bajo las raíces 05/06/07/08; el propio documento declara que no existe `_QA_SINTETICO` en ninguna de esas raíces.
- `scripts/m365/Provision-MarianaMadridRawQaTree.ps1` apunta a un SiteId QA antiguo y a un DriveId cuyo nombre esperado es `Documents`. No es el sitio/biblioteca canónicos.
- Los identificadores canónicos del repositorio están en `scripts/m365/Provision-MarianaMadridFiscalFolders.ps1`: SiteId `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`; DriveId `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`; biblioteca `MarianMadrid_RegistroFiscal`.

## Bloqueos que impiden completar con seguridad

1. **Cron RAW:** programarlo con el gate cerrado solo produce ejecuciones bloqueadas. Abrir la recuperación HTTP exigiría cambiar la política de seguridad y el gate de runtime; no se hace. Antes de programarlo como activo, el worker debe demostrar gate fail-closed antes de cualquier acceso/transporte, lock CAS, lote <=25 y liberación por propietario. Mientras el gate siga cerrado, el job debe permanecer deshabilitado o ser explícitamente observacional.
2. **Consola Marian:** falta la comprobación de staff colaborador en el método existente y la autorización debe mantener `requireMarianManager`. La interfaz HTML/bridge no se puede modificar a ciegas: requiere inspeccionar y validar el documento HTML real y su contrato `version:1`, `nonce`, `bridgeId`. El controlador de página actual solo cablea acciones C3.
3. **Productores:** no se han conectado reservas, TPV, cierres, fichajes ni snapshots a `rawSourceWriter`. Hacerlo requiere payloads fuente canónicos, claves de idempotencia, rutas del mapa y pruebas de no-regresión best-effort por productor. El núcleo AEAT no debe modificarse.
4. **VerifyOnly / Sites.Selected:** el script debe usar los IDs canónicos anteriores, comprobar en modo estrictamente GET las cuatro raíces y sus subárboles QA, y comprobar la concesión efectiva de la aplicación mediante su ClientId. El grant de `Sites.Selected` no se puede inferir de scopes delegados ni del nombre del sitio; la comprobación debe fallar cerrada si la aplicación no aparece con rol suficiente.
5. **Round-trip E2E:** los tests unitarios actuales cubren outbox, recuperación, lock y transporte en suites separadas. No se ha demostrado todavía una prueba integrada única Productor → reserva → lock → Graph mock → read-back SHA-256 → recibo inmutable → cuarentena.

## Invariantes preservados

- `EXTERNAL_INTEGRATION_READ_ONLY=true` permanece como gate de producción; no se ha cambiado en esta rama.
- No se ha habilitado cron RAW ni se ha realizado ninguna escritura en Wix CMS, SharePoint o Power Automate.
- No se han modificado los módulos oficiales AEAT ni `services/aeat_validator/`.
- No se ha cambiado ACL ni se han cargado secretos.

## Acciones humanas exactas pendientes en M365 / Wix

1. Ejecutar el script corregido con `-VerifyOnly` desde una sesión PowerShell 7 autenticada en el tenant correcto, una vez incorporado el ClientId de la aplicación de integración.
2. Confirmar que existen `_QA_SINTETICO` y los subárboles autorizados bajo 05, 06, 07 y 08; si faltan, aprobar/provisionar las carpetas mediante un cambio separado y auditado.
3. En Entra ID, verificar el permiso de aplicación `Sites.Selected` y conceder explícitamente acceso al sitio canónico `MarianMadridCumplimiento` con el rol mínimo requerido; guardar evidencia del grant efectivo.
4. En Wix Secrets Manager, cargar/validar el ClientId, TenantId y ClientSecret de la aplicación autorizada. No copiar secretos al repositorio ni al chat.
5. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` hasta que ACL, subárbol QA, round-trip sintético, idempotencia, cuarentena y aprobación operativa estén verificados.

## Decisión

No declarar CAPA 3 completada en runtime. Hitos 1–3 siguen siendo el alcance integrado previamente verificado; Hitos 4–5 permanecen abiertos hasta resolver los bloqueos anteriores y obtener CI verde sobre la implementación real.
