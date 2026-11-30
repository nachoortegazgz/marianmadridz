# Hito 3 — auditoría autónoma y estado de aceptación

**Fecha:** 2026-12-01  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Main observado:** `6a3399def3c67c8a8e74f2ba6afe8aebfd1d7eb9`  
**Estado:** PARCIAL — inventario, auditoría de código y CI completados; faltan controles administrativos y aceptación Runtime.

## 1. Alcance rector

Hito 3 comprende:
- #520 — automatizaciones Wix y contención de efectos externos.
- #210 — protección de `main` y checks obligatorios.
- #290 — claims atómicos de webhooks.
- #261 — permisos CMS para ledgers y registros laborales.

## 2. #520 — Automatizaciones Wix

**[Ejecutado en Wix API, solo lectura, 2026-12-01]**

Query Automations V2 devolvió 7 automatizaciones ACTIVE, sin páginas siguientes. Se obtuvo el detalle individual de las siete.

| Automatización | Trigger | Acción declarada | Estado/control |
|---|---|---|---|
| Notify customer when you save their card details | `wix_cashier-customers_card_saved` | `APP_DEFINED / triggered-emails-1` | PREINSTALLED, ACTIVE, disableStatusChange=true |
| Send an email to proceed with a task | `agent_maker-custom_agent_notification` | `APP_DEFINED / triggered-emails-1` | PREINSTALLED, ACTIVE, disableStatusChange=true |
| Aria Assistant send wix notification | `aria_assistant-aria_assistant_need_to_send_a_notification` | `APP_DEFINED / ping_platform-send_a_notification-1` | PREINSTALLED, ACTIVE, readonly=true, disableStatusChange=true |
| Send email confirmation to site members | `wix_sitemembers_app-member_email_confirmation_required` | `APP_DEFINED / triggered-emails-1` | PREINSTALLED, ACTIVE, disableStatusChange=true |
| Send subscription confirmation email | `wix_form_platform-subscription_confirmation_request` | `APP_DEFINED / triggered-emails-1` | PREINSTALLED, ACTIVE, disableStatusChange=true |
| cms items limit warning email | `wix_cms-cms_items_limit_approaching` | `APP_DEFINED / triggered-emails-1` | PREINSTALLED, ACTIVE, readonly=true, disableStatusChange=true |
| Send site members a reset password email | `wix_sitemembers_app-member_reset_password` | `APP_DEFINED / triggered-emails-1` | PREINSTALLED, ACTIVE, disableStatusChange=true |

- Las siete son PREINSTALLED y bloquean el cambio de estado mediante `disableStatusChange=true`. No se intentó cambiar estado, eliminar apps ni sortear restricciones.
- Dos son además readonly y fijan su acción en `readonlyActionIds`.
- Ninguna de las siete tiene trigger Bookings en el inventario actual.
- Los namespaces de acción muestran correo/notificación, pero la API de lectura no expone aquí los destinatarios ni el contenido efectivo. No se inspeccionó PII.
- La documentación pública de Wix remite al run log del Automations Builder para consultar ejecuciones; la búsqueda de API no identificó un endpoint público de consulta de historial. No se ejecutó Test Automation, Run Automation ni Rerun Activation.
- **[Verificado en Wix GetSiteContext]** El sitio está Draft. Esto reduce la exposición pública, pero no acredita que procesos internos o programados no se ejecuten.

**Resultado:** inventario y clasificación completados. #520 sigue abierto hasta inspeccionar el run log en Builder, determinar efectos/destinatarios y documentar una contención soportada. No disparar triggers de email/notificación durante E2E.

## 3. #210 — Gobierno de GitHub

**[Verificado por GitHub API, 2026-12-01]**
- El recurso `branches/main` devuelve `protected=false`.
- El endpoint de rulesets devuelve una colección vacía.
- El GET del endpoint de branch protection devuelve HTTP 403 `Resource not accessible by integration`; la integración no tiene acceso administrativo a ese endpoint.
- El HEAD de main observado es `6a3399def3c67c8a8e74f2ba6afe8aebfd1d7eb9`. Sus check runs visibles `Backend quality gates` y `Gitleaks full-history scan` concluyeron SUCCESS. Estos resultados no son obligatorios mientras la rama no esté protegida.

**Configuración requerida en GitHub Settings → Rules → Rulesets (o Branch protection):**
1. Target branch `main`.
2. Require a pull request before merging.
3. Require status checks `Backend quality gates` y `Gitleaks full-history scan`.
4. Require branch to be up to date before merging (o estrategia equivalente que valide el merge result).
5. Block force pushes y branch deletion.
6. No habilitar bypass general; documentar cualquier excepción administrativa.

**Resultado:** no completado. La integración disponible puede leer metadatos de rama, pero no puede crear/modificar rulesets ni acceder al endpoint administrativo de protección. No se simuló la configuración ni se declaró protegida `main`.

## 4. #290 — Claims atómicos de webhooks

**[Verificado en código de main]**
- PR #289 está merged; merge SHA `4efa85021bef253eb522e2290da6c18a8a59e485`.
- `src/backend/webhookEventClaims.js` genera identidad determinista SHA-256 sobre evento/tipo; inserta una claim con ID determinista; usa lectura fuerte ante colisión y transiciones CAS/fencing por `controlType`, `status`, `traceId` y `version`.
- Lease por defecto: 10 minutos. Estados: `IN_PROGRESS`, `COMPLETED`, `FAILED_RETRYABLE`.
- Los ocho exports Bookings/eCommerce usan el wrapper de claim antes de la lógica de dominio. El contrato de test `events.order-id-validation.contract.test.mjs` incluye los ocho handlers.
- `webhookEventClaims.test.mjs` cubre ganador único concurrente, replay completado, lease expirado, fencing de propietario obsoleto, retry y BUSY.
- La claim es una barrera de concurrencia, no una garantía universal exactly-once: cada efecto de dominio conserva su propia idempotencia.

**[CI offline / checks del HEAD de main observado]** `Backend quality gates` y `Gitleaks full-history scan` SUCCESS.

**Resultado:** implementación, tests offline y CI integrados. #290 sigue abierto porque no hay evidencia de delivery, insert determinista ni bulkPatch condicional ejecutados en Wix Runtime. No se publicaron cambios ni se activaron writers para forzar la prueba.

## 5. #261 — Permisos de ledgers

**[Ejecutado en Wix API, solo lectura, 2026-12-01]**

Data Permissions API:
| Colección | Read | Insert | Update | Remove |
|---|---|---|---|---|
| MovimientosCaja | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED |
| LibroAsientosContablesDetalle | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED |
| HistoricoCierresZ | CMS_EDITOR | CMS_EDITOR | PRIVILEGED | PRIVILEGED |
| RegistrosHorariosStaff | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED |
| PaquetesGestoria | 404 WDE0025 | 404 WDE0025 | 404 WDE0025 | 404 WDE0025 |

Data Collections API devuelve `permissions={read:ADMIN, insert:ADMIN, update:ADMIN, remove:ADMIN}` para las cuatro colecciones existentes. Por tanto, `HistoricoCierresZ` presenta una discrepancia entre las dos APIs oficiales: Data Permissions indica CMS_EDITOR para read/insert, mientras Data Collections indica ADMIN. `PaquetesGestoria` no existe con ese ID en el sitio actual y tampoco figura en `BUSINESS_COLLECTIONS` de `internalConfig.js`; no se debe seguir tratándola como colección activa sin resolver su retirada/renombre.

**[Verificado en código]**
- `data.js` contiene hooks beforeInsert para MovimientosCaja, LibroAsientosContablesDetalle, HistoricoCierresZ y RegistrosHorariosStaff con validación de dominio.
- Sus hooks beforeUpdate/beforeRemove rechazan modificaciones.
- `dataAccessPolicy.js` mantiene las cuatro colecciones en append-only para updates/removes.
- `dataAccess.js` eleva operaciones backend autorizadas mediante `auth.elevate` y aplica políticas de DAL antes de las escrituras.

**Resultado:** protección de updates/removes y validadores estáticos verificados. #261 sigue abierto: la discrepancia de permisos de HistoricoCierresZ debe resolverse y falta una prueba con identidad CMS_EDITOR que acredite denegación de inserción y una prueba Runtime del writer backend elevado. No se cambiaron permisos ni se insertaron/modificaron registros.

## 6. Pendientes explícitos para cerrar Hito 3

- [ ] #520: abrir el run log en Automations Builder, clasificar ejecuciones y efectos/destinatarios, y acreditar contención soportada.
- [ ] #210: un administrador debe crear el ruleset/protección y confirmar por API `protected=true` y checks requeridos.
- [ ] #290: probar en Wix Runtime el claim insert determinista y bulkPatch CAS/fencing con efectos externos neutralizados.
- [ ] #261: resolver discrepancia Data Permissions/Data Collections en HistoricoCierresZ; comprobar identidad CMS_EDITOR y writer elevado en QA aislado.
- [ ] Ejecutar E2E solo tras neutralizar/aislar triggers externos y disponer de un entorno QA que permita validar Runtime.

## 7. No-mutación

No se modificaron automatizaciones, permisos CMS, colecciones, datos, bookings, pedidos, pagos, ledgers ni configuración de GitHub. No se ejecutaron triggers ni acciones externas. Las lecturas Wix fueron site-scoped y read-only.
