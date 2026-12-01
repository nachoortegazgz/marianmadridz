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


---

## Actualización de verificación — 2026-12-01 (segunda pasada)

### #520 — Inventario corregido y estado del sitio

La consulta filtrada por `configuration.status=ACTIVE`, paginada (100, `hasNext=false`), confirma exactamente **7 automatizaciones ACTIVE**, todas PREINSTALLED:
1. `Notify customer when you save their card details` — `wix_cashier-customers_card_saved` → email.
2. `Send an email to proceed with a task` — `agent_maker-custom_agent_notification` → email.
3. `Aria Assistant send wix notification` — trigger Aria → notificación; readonly.
4. `Send email confirmation to site members` — confirmación de miembro → email.
5. `Send subscription confirmation email` — solicitud de confirmación de suscripción → email.
6. `cms items limit warning email` — límite CMS → email; readonly.
7. `Send site members a reset password email` — reset password → email.

Las siete tienen `disableStatusChange=true`; las dos indicadas como readonly también fijan su acción en `readonlyActionIds`.

La automatización APPLICATION `Configuración de control laboral` (`6e80b403-4903-4c5a-bfb7-d3b40ed014be`) se releyó individualmente: **INACTIVE, revision 5**, trigger programado y acción `agent_maker-delegate_to_llm` permanente/read-only. No se obtuvo la definición del task ID ni historial de ejecuciones. La desactivación ya constaba en el historial del issue #520 desde el 22-11; no se repitió.

**[Verificado en Wix GetSiteContext]** El sitio está Draft. Esto no sustituye la auditoría de run log ni demuestra por sí solo la ausencia de ejecuciones pendientes.

No hay trigger Bookings en las siete automatizaciones actualmente activas. No se disparó ninguna acción.

### #261 — Restricción de inserción aplicada y releída

**[Ejecutado en Wix API, 2026-12-01]** Se cambió solo `HistoricoCierresZ.itemInsert` de `CMS_EDITOR` a `PRIVILEGED`. La actualización devolvió éxito y el GET posterior confirmó:
- `itemRead=CMS_EDITOR` (sin cambio).
- `itemInsert=PRIVILEGED` (cambio aplicado).
- `itemUpdate=PRIVILEGED` (sin cambio).
- `itemRemove=PRIVILEGED` (sin cambio).
- `specialPermissions=[]`.

Las otras tres colecciones `MovimientosCaja`, `LibroAsientosContablesDetalle` y `RegistrosHorariosStaff` ya estaban en PRIVILEGED para las cuatro acciones. `PaquetesGestoria` no existe con ese ID en el sitio actual.

Cross-check Data Collections API para `HistoricoCierresZ`: `permissions={insert:ADMIN, update:ADMIN, remove:ADMIN, read:ADMIN}`. Data Collections documenta ADMIN como site owner; Data Permissions documenta PRIVILEGED como administradores y usuarios con permisos especiales. Son vocabularios distintos de APIs distintas, pero ambas lecturas excluyen CMS_EDITOR para inserción; Data Permissions, que además refleja specialPermissions, queda en PRIVILEGED y sin overrides de inserción.

**Impacto:** un CMS_EDITOR sin special permission ya no cumple el umbral de inserción. Lectura CMS_EDITOR se conserva. Los escritores backend usan las rutas elevadas existentes; no se modificó data.js ni se suprimieron hooks.

**Pendiente Runtime:** no se ejecutó una inserción de prueba como CMS_EDITOR ni un write backend elevado. La restricción de permisos está aplicada y releída, pero la aceptación del writer no se declara PASS.

### CI post-merge de PR #788

**[CI offline ejecutado]** En merge commit `82679131f60e0b69dddaab0dcc370f9295bfcabe`:
- `Backend quality gates`: SUCCESS.
- `Gitleaks full-history scan`: SUCCESS.

Esto valida la documentación integrada y la suite configurada; no acredita Runtime Wix.

### Estado actualizado de Hito 3

- #261: **implementación de permisos aplicada y verificada por API; aceptación Runtime pendiente**.
- #520: **parcial** — siete preinstaladas activas protegidas; control laboral desactivado; falta run log/task definition y contención reversible para las preinstaladas.
- #210: **pendiente** — main sigue `protected=false`, rulesets vacío. La conexión puede consultar metadatos de repo (`admin=true` para el usuario conectado), pero el endpoint de branch protection devuelve 403 `Resource not accessible by integration` y no existe herramienta de escritura de rulesets/protección en la conexión.
- #290: **implementación y CI offline PASS; Runtime pendiente**.

Hito 3 sigue **PARCIAL**. No se cambió código backend, no se escribieron filas CMS y no se ejecutaron automatizaciones.


## Revalidación final — 2026-12-01 (ruleset y gates restantes)

### #210 — CERRADO

**[Verificado directamente por GitHub API]** Ruleset `main-branch-protection`, ID `28436678`, enforcement ACTIVE y aplicada a `~DEFAULT_BRANCH`:
- `deletion`, `non_fast_forward`, `pull_request`, `required_linear_history` y `required_status_checks`.
- Checks obligatorios estrictos: `Backend quality gates` y `Gitleaks full-history scan`.
- Aprobaciones obligatorias: 0; no impone revisión humana.
- `bypass_actors=[]`; `current_user_can_bypass=never`.
- Métodos permitidos: merge, squash y rebase.

La configuración coincide con el adjunto del propietario. Es compatible con trabajo autónomo por ramas/PR y checks. Issue #210 cerrado como completed tras verificación API; comentario de evidencia registrado. No se requiere push directo ni bypass.

### #261 — permisos releídos

**[Ejecutado en Wix API, solo lectura]** GET oficial Data Permissions repetido para las cuatro colecciones:

| Colección | Read | Insert | Update | Remove | Special permissions |
|---|---|---|---|---|---|
| MovimientosCaja | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED | [] |
| LibroAsientosContablesDetalle | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED | [] |
| HistoricoCierresZ | CMS_EDITOR | PRIVILEGED | PRIVILEGED | PRIVILEGED | [] |
| RegistrosHorariosStaff | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED | [] |

La restricción insert de HistoricoCierresZ permanece aplicada. No se hicieron escrituras. No se puede afirmar aceptación por identidad CMS_EDITOR ni por writer backend porque el sitio está Draft y no se ejecutó el Runtime de Velo. Issue #261 permanece abierto solo para esa aceptación Runtime.

### #290 — revisión de código y pruebas

**[Verificado en código de main]** `src/backend/webhookEventClaims.js` contiene hash SHA-256 determinista por tipo+ID, insert create-only, lectura fuerte tras colisión, lease de 10 minutos y CAS/fencing por `controlType/status/traceId/version`. Los ocho handlers Bookings/eCommerce usan el wrapper antes de lógica de dominio. `src/backend/tests/webhookEventClaims.test.mjs` incluye pruebas de ganador concurrente único, replay completado, recuperación de lease, fencing del propietario anterior, retry y BUSY.

**[No ejecutado en Runtime]** No se ha demostrado delivery real ni insert/CAS/fencing contra Wix CMS en el sitio. Issue #290 permanece abierto hasta prueba Runtime controlada. La claim no equivale a exactly-once universal.

### #520 — automatizaciones

El inventario y protocolo seguro están documentados. No se han alterado ni ejecutado las automatizaciones. La inspección del historial/estadísticas exige Automations Builder autenticado; no se dispone de una sesión Builder en esta ejecución y la API pública documentada no ofrece un endpoint de consulta de run log. Issue #520 permanece abierto; no se inventan ejecuciones, destinatarios ni errores.

### Estado de entorno y decisión de cierre

**[Verificado en Wix GetSiteContext, 2026-12-01]** Marian Madrid está en estado **Draft**, Editor clásico, Velo habilitado, EUR / Europe-Madrid. La lectura actual prevalece sobre referencias históricas que indicaban Published.

Hito 3 queda **PARCIAL — NO CERRADO**. #210 sí está cerrado. #261 tiene permisos aplicados y releídos, pero falta identidad/Writer Runtime; #290 tiene implementación y cobertura offline, pero falta Runtime; #520 tiene inventario y protocolo, pero falta run log/estadísticas. No publicar el sitio, no disparar automatizaciones, no crear datos financieros de prueba ni mutar CMS para forzar un PASS. Esos pasos requieren un entorno Runtime QA controlado que actualmente no está disponible.

No se realizaron pagos, bookings, pedidos, refunds, escrituras CMS, movimientos de caja, cierres ni comunicaciones externas.

## Revalidación posterior — 2026-12-01 (estado actual del sitio Published)

Esta sección corrige únicamente el estado de entorno de la fotografía anterior; no borra el historial Draft previo.

### Estado Wix

- [Verificado en Wix GetSiteContext, 2026-12-01] Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`: **Published**, Editor clásico, Velo habilitado, dominio `marianmadrid.es`, EUR / Europe-Madrid.
- [Verificado en Wix List Static Pages] `published=true`; 9 páginas, incluida TPV ID `yl5th`, ruta `/tpv`.
- El hecho de estar Published no acredita que el código de main esté sincronizado ni que el HTML Component TPV esté desplegado; Runtime encontró `/tpv` HTTP 200 pero `iframeCount=0`.

### #290 — claim/marker y append-only

- [Verificado en Wix, read-only] ControlOperativo: 36 WEBHOOK_CLAIM COMPLETED y 18 WEBHOOK_EVENT; correlación por sufijo SHA tipado: 17 pares exactos, 19 claims sin marker y 1 marker legacy sin claim del mismo tipo.
- Los 19 claims sin marker son 14 ORDER_UPDATED, 3 ORDER_PAYMENT_STATUS_UPDATED y 2 ORDER_CREATED; todos COMPLETED, attempts=1, lastError=null. El código contiene rutas no-op que retornan OK sin insertar marker.
- El marker `ORDER_REFUND_STATUS_UPDATED` comparte eventId con un claim `ORDER_PAYMENT_STATUS_UPDATED`; es consistente con un tipo legacy y se conserva append-only.
- [Verificado en main] PR #807 integrada en `e38cb71d3da73c44a452daa66bb077f5c17c4590`. `_runClaimedWixEvent` garantiza un marker `WEBHOOK_EVENT` si un handler retorna sin haberlo creado. El test de ORDER_UPDATED no-refund verifica marker, claim COMPLETED y replay sin duplicación.
- [CI offline] Head de PR #807: 99 suites / 898 PASS / 0 FAIL; Layer 1 432/432; Layer 2 262/262; Gitleaks PASS. Runtime Wix para delivery real, CAS/fencing y permisos CMS sigue pendiente.
- No se reinyectaron ni se backfillearon los 19 registros históricos.

### #520 — inventario Automations completo

- [Verificado en Wix, Query Automations paginado] 160 automatizaciones en 2 páginas: 153 INACTIVE y 7 ACTIVE.
- [Verificado en Wix, Get Automation individual] Las 7 ACTIVE son PREINSTALLED y su `configuration.status=ACTIVE`; todas tienen `disableStatusChange=true`, 2 además `readonly=true`.
- Las 153 restantes aparecen INACTIVE, incluidas las automations APPLICATION del proyecto.
- No se provocó ningún trigger, ni se cambió estado/configuración. No hay evidencia de run log porque la API consultada no expone historial de ejecución; inspección Builder autenticada sigue pendiente.

### Estado de Hito 3

- #210: ruleset de main activa, obligando PR + Backend quality gates + Gitleaks, sin bypass.
- #261: permisos Data Permissions continúan según la última lectura documentada; falta ejecutar prueba Runtime CMS_EDITOR denegado y writer backend autorizado.
- #290: mejora de trazabilidad integrada y CI offline PASS; falta delivery Runtime.
- #520: inventario completo y configuración protegida; falta run log/estadísticas UI.

**Hito 3 permanece PARCIAL — NO CERRADO.** La actualización del sitio a Published cambia el entorno, no la evidencia pendiente. No se realizaron pagos, bookings, pedidos, refunds, escrituras CMS, movimientos de caja, cierres ni comunicaciones externas.

### Revalidación final #261 y #520 — 01-12-2026

**#261 Data Permissions — [Verificado en Wix, GET-only]**
- `MovimientosCaja`: Read/Insert/Update/Remove = PRIVILEGED.
- `LibroAsientosContablesDetalle`: todas las acciones PRIVILEGED.
- `HistoricoCierresZ`: Read CMS_EDITOR; Insert/Update/Remove PRIVILEGED.
- `RegistrosHorariosStaff`: todas las acciones PRIVILEGED.
- En las cuatro colecciones existentes, CMS_EDITOR no tiene Insert/Update/Remove.
- `PaquetesGestoria`: Get Permissions devuelve WDE0025 y List Data Collections no encuentra ese ID ni coincidencias de nombre; no se puede afirmar si fue eliminado o renombrado.
- [No comprobado en Runtime] CMS_EDITOR denegado desde Content Manager y writer backend autorizado con `auth.elevate`. No se cambió ninguna permission ni se hizo write de prueba.

**#520 Automation execution history — [Verificado en documentación oficial]**
- La guía oficial Wix *Automations Activation Status* indica que `configuration.status` solo determina elegibilidad de nuevos triggers y no refleja éxito de ejecuciones pasadas: https://dev.wix.com/docs/api-reference/business-management/automations/skills/automations-activation-status
- La API pública consultada permite Query/Get de configuración, Run Automation, Test Automation y Rerun Activation (este último requiere un activationId obtenido del run log); no expone un endpoint público de consulta del historial.
- Por tanto, el historial y los activationId deben inspeccionarse en Wix Automations Builder autenticado. No se llamó a Run, Test ni Rerun Activation.

**Conclusión Hito 3:** inventario y configuración de Automations y collection-level write permissions quedan verificados por API; la prueba de identidad CMS_EDITOR y la inspección de run logs permanecen como tareas Runtime/UI. No hay mutaciones.

