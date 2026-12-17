**Plan de ejecución MVP:** [MVP-DEPLOYMENT-MASTER-PLAN](MVP-DEPLOYMENT-MASTER-PLAN.md). La cola atómica, estados y dependencias vigentes están centralizados allí; esta página conserva los gates de aceptación.

# Release readiness

## P0 — CMS Draft maintenance (issue #1403)

**Implementación CMS Draft integrada; aceptación Runtime pendiente.** PR #1404 (`528582d7...`) y PR #1406 (`3defd538...`) fusionadas. Hooks, allowlist, DAL y WebMethods: [auditoría CMS Draft](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md).

- En Draft se permite mantenimiento controlado de 16 colecciones propias con autorización server-side.
- No se exige backup persistente, snapshot CMS recuperable ni marcadores retroactivos `recordNature/testRunId` para registros existentes.
- Nunca incluir Wix Apps ni abrir permisos `ANYONE`.
- En `PRODUCTION_LOCKED` no se admiten excepciones, incluso para `siteOwner`.
- Runtime Preview, matriz real de permisos y prueba de rechazo de producción pendientes.
- `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false`; los endpoints `registerManualTransaction` y `registerBookingPayment` son tombstones fail-closed. No existen los antiguos métodos internos de escritura.
- `src/backend/jobs.config` declara **17 cron jobs**. `citasManager.confirmPayment` ya no llama al tombstone `registerBookingPayment`; la reconciliación de CitasF2 no emite movimiento fiscal.

- Cierre T1.4: PR #1404 (`528582d7...`), PR #1406 (`3defd538...`) y PR #1407 (squash `055a87e3ae66decaebf5147aa5ef5d3090511974`) integradas. CI post-merge de #1407: Backend `49904747666`, Documentation `49904747768`, Secret scanning `49904747826` — `SUCCESS`.
- Fase 1 T1.1–T1.4 integrada por PR #1407, squash SHA `055a87e3ae66decaebf5147aa5ef5d3090511974`; CI post-merge Backend `49904747666`, Documentation `49904747768` y Secret scanning `49904747826`: `SUCCESS`.

**Estado vivo y evidencia:** [STATE-NOW](STATE-NOW.md).  
**Veredicto vigente:** **NO-GO comercial y fiscal**.

Este documento define gates de aceptación; los SHA, runs, inventarios y evidencias fechadas se mantienen en STATE-NOW y en las auditorías enlazadas.

## Matriz de aceptación

| Dominio | Estado comprobado | Gate para aceptación |
|---|---|---|
| Código / CI | PR #1361, #1362, #1363 y #1364 integradas. CI de sus HEAD exactos SUCCESS; último corte de main y evidencia detallada en [STATE-NOW](STATE-NOW.md). No se confunde CI offline con despliegue Runtime. | Repetir CI en cada cambio y revisar el SHA exacto. No equiparar CI offline con Runtime. |
| Barrera Capa 3 | Dispatcher best-effort y worker fail-closed integrados; captura deshabilitada y transporte externo bloqueado. Productores de dominio aún sin cablear; estructura/permisos SharePoint y Runtime pendientes. | Mantener bloqueada hasta entorno sintético aislado, permisos efectivos verificados y aprobación específica de pruebas de escritura. |
| Wix / publicación | Sitio en estado `Draft`; SHA de GitHub no acredita sincronización Velo. Smoke público previo devolvió HTTP 404, causa no determinada. | Confirmar publicación/dominio en Wix Dashboard, identificar SHA Velo y ejecutar Preview/Runtime controlado. |
| CMS / permisos | Inventario Wix actual: 45 colecciones. `AeatFiscalLedger` y `AeatFiscalOutbox` existen pero están vacías; `MapaStaff` conserva placeholders fiscales con `verifactuEnabled=false`; no hay `CONFIG_SISTEMA_FISCAL`. Data Permissions API devuelve `PRIVILEGED` para las colecciones económicas/fiscales/fichajes consultadas; `PaquetesGestoria` no existe. Falta prueba Runtime de escritores elevados y read-back del SHA desplegado. | Verificar writer backend elevado en QA, schema/read-back de los dos ledgers AEAT y configuración fiscal canónica. No habilitar escrituras. |
| Bookings | Corrección de duración nativa F1/F2 integrada y verificada por lecturas/slots; persistencia E2E no acreditada. | E2E simple/dual, gap, cancelación, reprogramación, notificaciones aisladas y read-back. |
| TPV / caja | Autorización TPV USER/MEMBER está propuesta en PR #1397 (Draft, no mergeable; Runtime pendiente), no integrada: no asumir que main admite USER por esta vía. Los módulos TPV vigentes deben contrastarse con el SHA actual antes de aceptar. PR #1400/#1401/#1402 integran confirmación de pagos mediante reconciliador canónico, cierre de carrera checkout/webhook y auditoría persistente `PAYMENT_CONFIRMED`; no crean movimiento fiscal. Ciclo comercial Runtime no acreditado. | Validar autorización TPV con USER/MEMBER reales en Wix Runtime antes de integrar #1397; probar reservas/pagos y read-back; probar por separado webhook/cola fiscal, compensaciones y reconciliación ledger/proyección. |
| SharePoint / Graph | Lectura delegada 2026-12-17 confirma sitio, biblioteca canónica y las ocho raíces. El QA RAW bajo 08 existe pero conserva nombres de rutas antiguos; los subárboles `_QA_SINTETICO` de 06 y 07 devuelven 404. La lectura ACL devuelve concesiones heterogéneas y entradas `existingAccess`; el grant app-only Wix `Sites.Selected` no está probado. | Reconciliar/provisionar rutas con Drive ID exacto mediante el workflow protegido; verificar ACL y grant app-only; después, y solo con autorización específica, realizar upload sintético, metadatos, read-back y checksum. Mantener captura/entrega bloqueadas. |
| Fiscal / AEAT / Veri*Factu | Writer TPV v3 local fail-closed (`AEAT_TPV_FISCAL_WRITES_ENABLED=false`). `AeatFiscalLedger` y `AeatFiscalOutbox` existen pero tienen 0 registros; `MapaStaff` contiene un placeholder `verifactuEnabled=false`, no existe `CONFIG_SISTEMA_FISCAL`. La implementación signer/QR legacy de `cajas.web.js` está retirada; `registerManualTransaction` y `registerBookingPayment` son tombstones fail-closed. PR #1400 elimina la dependencia de `confirmPayment` del segundo: la reconciliación de CitasF2 no emite por sí sola el movimiento fiscal. Tres compensaciones QA sintéticas siguen PENDING_RECOVERY sin `QA_SYNTHETIC_DISPOSITION`; dos órdenes POS #10032/#10033 están clasificadas por el propietario como QA en #972. | Validar Runtime de la reconciliación y del procesador fiscal de webhooks/cola; crear disposición append-only de los controles QA antes de publicar; completar SIF/Veri*Factu oficial y pruebas de cadena/QR/XSD. No reactivar writer legacy ni remitir a producción. |
| Automatizaciones | `jobs.config` declara 17 scheduled jobs; varios son escritores comerciales/fiscales. Wix Automations: 161 registros, 10 ACTIVE (todos PREINSTALLED; 7 con `disableStatusChange/readonly`, 3 sin esos bloqueos), 151 INACTIVE; USER (6), APPLICATION (34), RECIPE (1) están inactivas. Sitio DRAFT. No se ejecutó ninguna automatización ni cron. | Inventariar triggers/acciones, resolver los 10 ACTIVE antes de publicar y demostrar aislamiento de notificaciones/QA. Confirmar ejecución Runtime y continuidad de jobs. |
| Aceptación | Pendiente. | Aprobación explícita del propietario y responsables aplicables tras cerrar los gates. |

## Reglas de decisión

- CI PASS acredita únicamente los checks ejecutados en el SHA indicado.
- Lecturas de esquemas no demuestran integridad de registros, captura legal ni correspondencia fiscal completa.
- Smoke público anónimo no acredita identidad, backend autenticado, CMS ni persistencia.
- Preview no es sandbox por defecto; verificar datos, automatizaciones y notificaciones.
- No borrar ni sobrescribir ledgers, movimientos contabilizados o cierres finalizados. Cualquier corrección económica debe ser trazable y autorizada.
- No habilitar cargos reales, firma fiscal productiva, entrega Graph ni remisiones AEAT por el mero hecho de completar código.

**GO comercial/fiscal** solo tras evidencia de los gates aplicables y aprobación expresa del propietario.


## M365 RAW parity audit — code gate (2026-12-17)

- PR #1416 is merged at `7ab328129ac9b388957aaaf38a86f0a98ce2b1e4`. Its exact PR HEAD passed Backend offline quality gates, Secret scanning and SharePoint PowerShell syntax. T5 is an offline synthetic Graph fixture, not a physical tenant delivery.
- `verifyRawSourceParity` is a bounded, read-only WebMethod protected by SiteMember, Staff collaborator and Marian Manager checks, with rate limiting; Graph parity reads are GET-only. PR #1418 is merged at `d4b89eef1b971c4344bcdf1c867a10a572466eb9`: Zona Marian now exposes the parity audit action through bridge v1, nonce and bridgeId. Its exact PR HEAD passed Backend offline quality gates, Documentation quality and Secret scanning. This is code/contract acceptance only, not Wix Runtime acceptance.
- **External acceptance remains pending:** execute the protected M365 Readonly Preflight workflow against the canonical tenant/site/drive, retain the JSON artifact, and independently verify ACL, app-only `Sites.Selected`, and the expected QA paths. No folder creation, ACL mutation or physical RAW upload is authorized by the offline pass.
- Wix Editor synchronization and authenticated Preview/Runtime acceptance remain pending. Other outstanding domains remain as listed in the matrix below, including Playwright simple/dual bookings, remaining RAW producer wiring, AEAT schema/field mapping and fiscal acceptance.
- **Release verdict remains NO-GO commercial and fiscal.** Preserve read-only/capture/AEAT gates until separate acceptance evidence and explicit approval.


## QA folder provisioning — PR #1423 merged

PR #1423 merged the manual workflow `.github/workflows/m365-sharepoint-qa-provision.yml` for empty QA folder provisioning. It requires a dedicated protected Environment, reviewer approval, literal confirmation, an administrative app-only certificate distinct from Wix, and exact canonical Drive/site checks. It is intentionally separate from the GET-only preflight. It has not been run; missing QA folders remain physically pending. No ACL, business data, RAW capture or delivery is changed by the workflow.


## TPV identity transport vs authorization — PR #1425 merged

PR #1425 merged the USER/MEMBER implementation with linear history after the original PR was rejected by the full-history secret-scanning policy. `Permissions.Anyone` is used only as transport; backend guards resolve an exact CONNECTED Bookings Staff identity (USER by wixUserId; MEMBER by memberId + contactId), reject ambiguous mappings, and reserve manager actions for the Marian manager role. Offline tests do not establish Wix Runtime identity behavior. Keep the TPV writer and fiscal gates disabled until authenticated USER and MEMBER Preview tests pass.


## Updated M365 and TPV gates — 2026-12-17

- PR #1423 merged (`19f2b691eb5bbb94a037ac472d377284c00faec3`): protected manual QA folder provisioning workflow is present. It has not been dispatched. Configure the `m365-qa-provision` Environment, required reviewers and app/certificate secrets before running it.
- PR #1425 merged (`c63b4a0d49dc4844ea795af9ba3977ab9943b712`): USER/MEMBER transport and backend staff authorization are implemented. Exact PR HEAD passed Backend offline quality gates, Documentation quality and Secret scanning. Authenticated Wix Preview/Runtime tests remain mandatory.
- Delegated SharePoint permission readback identifies `Propietarios` as `owner` on all eight roots; `Integrantes` has `write` on 01–04 and 06 but only `read` on 08; `Visitantes` has `read` on 01–04 and 06; no explicit Integrantes/Visitantes entries were returned for 05 and 07. The `Primary` connection (`marian@`) receives `existingAccess/read` on all eight roots, while the `ADMIN` connection (`admin@`) receives an `owner` entry with principal not expanded on all eight. This mismatch requires reconciliation against the approved access model; no ACL changes were made. The Wix app-only `Sites.Selected` grant remains unverified.
- Power Automate flows PA-01…PA-05 remain uninspected and unchanged; there is no connected Power Automate management/action surface in this session. Do not claim flow deployment or activation.
- **Release remains NO-GO.** No physical QA folder provisioning, Wix Runtime acceptance, RAW delivery, fiscal writer activation or production cutover has occurred.


## Power Automate inventory — code prepared, tenant run pending

The repository now includes a read-only inventory script for the default Power Platform environment. It uses the official admin PowerShell `Get-*` cmdlets, interactive MFA and a sanitized report; it does not export flow definitions or connection secrets and does not change flow state, owners, connections or permissions. It has not been executed against the tenant. PA-01…PA-05 and manual trigger/action review remain open.
