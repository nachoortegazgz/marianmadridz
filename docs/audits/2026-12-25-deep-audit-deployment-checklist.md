# Auditoría profunda y checklist de despliegue — 2026-12-25

**Veredicto: RELEASE NO-GO.** Esta revisión es de solo lectura y no autoriza publicación, escrituras de negocio, notificaciones, cobros, activación de automatizaciones ni remisiones fiscales.

## 1. Alcance y método de doble pasada

- **Pasada 1 — Gobierno y baseline:** repositorio, rama/SHA, documentación obligatoria, PR, issues, workflows y checks.
- **Pasada 2 — Integridad operativa:** Wix Runtime/tenant, reservas F1/F2, TPV/caja, CMS, AEAT/SIF, SharePoint/Graph y controles de despliegue.
- Fuentes: GitHub en SHA identificado, documentación interna vigente, GetSiteContext, Wix Data API con lecturas consistentes y logs de Actions.
- GitHub: se creó una rama aislada y una PR documental PR #1795; no se modificó main, no se fusionó ni se desplegó. Wix, CMS, Bookings, TPV, AEAT, SharePoint y Power Automate permanecieron en solo lectura. No se crearon reservas, ventas, pagos, cierres ni anotaciones.

## 2. Baseline observado

| Elemento | Evidencia |
|---|---|
| Repositorio | nachoortegazgz/marianmadridz |
| Rama objetivo | main |
| HEAD observado | ab083a875f28139534c406160e3e8316285f9dda |
| PR abiertas | 1: #1782, Draft |
| Issues abiertas | 29 en la consulta |
| PR #1782 | head 2212f2b3093904acab3800b93202f034711f4b12; base f6e72035cb84c1749cfffb5b6f20184cb6015c33; CI PASS; Runtime WebMethod/read-back NOT RUN |
| Sitio Wix | Published; Editor clásico; Velo activo; EUR; Europe/Madrid |
| Sincronización GitHub → Editor Wix | NOT VERIFIED |

Documentación obligatoria encontrada: AGENTE.md, README.md, docs/INDEX.md, docs/AI-CONTEXT.md, docs/STATE-NOW.md y docs/AGENT-EXECUTION-ALGORITHM.md. También existen docs/WIX-DEVELOPMENT-CONTRACT.md y docs/RELEASE-READINESS.md.

**Defecto documental:** STATE-NOW conserva un baseline anterior y afirmaciones ya supersedidas sobre el CMS QA. La checklist antigua DEPLOYMENT-PENDING-CHECKLIST.md se declara expresamente supersedida y contiene procedimientos históricos que no deben ejecutarse. Esta auditoría pasa a ser la referencia de despliegue de este corte; STATE-NOW recibe un addendum de precedencia.

## 3. CI y PR

### main — SHA ab083a875f28139534c406160e3e8316285f9dda

- Backend offline quality gates: SUCCESS, run 51710688823.
- Wix platform guards: SUCCESS, run 51710688845.
- AEAT XML validator and gateway tests: SUCCESS, run 51710688853.
- Wix Booking Preview Runtime read-only: FAILURE, run 51710688862.
- La suite de disponibilidad detectó las rutas simple y dual, pero el caso simple falló con SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND. Diagnóstico: iframeElementCount=0; frameCount=1. QA-011 dual no se alcanzó. Intentos de creación, requests de creación y escrituras de negocio: 0.

### PR #1782 — Replace QA E2E CMS collection with operational execution traces

- Estado: OPEN / DRAFT; no integrada.
- Head SHA: 2212f2b3093904acab3800b93202f034711f4b12.
- Base SHA declarada: f6e72035cb84c1749cfffb5b6f20184cb6015c33, anterior al HEAD actual de main.
- Backend quality gates y Wix platform guards: SUCCESS en el head de la PR.
- El nuevo WebMethod y su read-back en Runtime Wix: NOT RUN.
- Antes de aceptar la PR, actualizar su base al main actual, revisar el diff completo y volver a ejecutar los checks sobre el SHA final. No fusionar por el mero hecho de que los checks históricos estén verdes.

## 4. Hallazgos críticos de la segunda pasada

### P0 — Workflow de escritura de Bookings no está fail-closed

El archivo .github/workflows/wix-booking-preview-runtime.yml sigue exponiendo workflow_dispatch y contiene una ejecución real del runner de escritura. Solo contiene condiciones if: always() para limpieza/evidencia; no hay una condición de bloqueo del job. Configura WIX_BOOKING_TARGET=preview, WIX_BOOKING_E2E_MODE=sandbox-write y WIX_BOOKING_NOTIFICATIONS_ATTESTED=YES como valor fijo. No se encontró una guarda que lo convierta en bloqueo previo al checkout/runner. El runner declara notificationRouting=MANUAL_ATTESTATION; NATIVE_WIX_BOOKINGS_SETTINGS_NOT_VERIFIED: la configuración nativa de notificaciones no se lee ni se demuestra como contenida.

La URL usada contiene rc=test-site. La decisión del propietario y la documentación del proyecto establecen que Test Site comparte el CMS LIVE y no es un Sandbox aislado. La constante YES no demuestra contención real de notificaciones.

**Resultado:** BLOCKER. No despachar este workflow. La documentación que lo describe como deshabilitado fail-closed contradice el archivo actual. Corregir el workflow mediante cambio revisado y autorizado antes de cualquier E2E de escritura.

### P0 — Código main y colecciones CMS del tenant desalineados

Lectura Wix Data API consistente:

| Colección | Resultado |
|---|---:|
| QAE2ESimulaciones | HTTP 404; no existe |
| TrazabilidadEjecuciones | 11 registros |
| CajaActual | 0 registros |
| MovimientosCaja | 1 registro |
| TransaccionesTPV | 8 registros |
| HistoricoCierresZ | 0 registros |
| ControlOperativo | 63 registros |
| AeatFiscalLedger | 0 registros |
| AeatFiscalOutbox | 0 registros |

Los 11 registros de TrazabilidadEjecuciones se leyeron con campos no personales:
- 8 registros LEGACY_UNVERIFIED, executionId TPV-1797976047595.
- 3 registros SYNTHETIC_TEST, asociados a dos ejecuciones recientes.
- Estados observados: 8 passed, 1 BLOCKED y 2 PASS. Los estados de anotaciones no acreditan aceptación funcional de TPV.

El código de main todavía declara QAE2ESimulaciones en qaE2eAnnotationsCore.js y lo consume desde qaE2eAnnotations.web.js y exports/sharePointSync.js. La PR #1782 contiene la migración a TrazabilidadEjecuciones, pero sigue en Draft y no integrada.

**Resultado:** BLOCKER de compatibilidad tenant/código. No invocar los WebMethods antiguos ni habilitar la proyección qaAnnotations hasta integrar y validar la migración. Preservar los 11 IDs y no borrar ni reclasificar evidencias heredadas.

### P0 — Clasificación incorrecta del entorno en el runner read-only

scripts/wix-booking-preview-readonly-e2e.mjs valida expresamente rc=test-site, pero construye el informe con runtimeTarget=WIX_EDITOR_PREVIEW_SANDBOX y dataEnvironment=WIX_PREVIEW_SANDBOX. El workflow también se titula Editor Preview Sandbox mientras apunta a la URL Test Site. El runner de escritura repite la ambigüedad: valida rc=test-site, pero WIX_BOOKING_TARGET=preview y reporta Preview/Sandbox-write.

**Resultado:** el informe puede atribuir aislamiento Sandbox a una ejecución dirigida al Test Site compartido. Corregir la detección y etiquetar el entorno por evidencia observada, no por el nombre del workflow. El fallo actual no realizó escrituras.

### P0 — Disponibilidad simple y dual no aceptada en Runtime

El run 51710688862 no encontró el componente HTML de calendario: cero iframes y cero selectores internos. La ruta dual se detectó, pero su disponibilidad no llegó a probarse. No se demuestra que el HTML del Editor esté sincronizado con el artefacto GitHub ni que el DOM publicado/Preview monte el componente esperado.

**Resultado:** FAIL para el smoke simple; dual NOT REACHED; ciclo F1/F2 y read-back NOT RUN. No cambiar selectores para forzar PASS. Inspeccionar montaje, ruta, configuración del Editor y artefacto servido.

### P0 — Integridad de rectificaciones AEAT pendiente

Issue #1792 registra bloqueos que impiden aceptar la fase fiscal:
1. La naturaleza de la factura F2 original debe resolverse desde registros backend autoritativos, no desde un booleano sin procedencia.
2. El motivo R1–R5 requiere evidencia y decisión trazable.
3. La modalidad de rectificación S o I debe resolverse explícitamente; el snapshot actual fija I.
4. Las devoluciones acumuladas deben conciliarse con el historial íntegro confirmado de TPV/Wix; no confiar en refundedToDateCents del llamador.

Los tests AEAT offline y el validador XML están verdes, pero no resuelven esos cuatro defectos de procedencia/conciliación. Mantener TEST_EXTERNAL, AEAT_TPV_FISCAL_WRITES_ENABLED=false y PRODUCTION_APPROVED=false. No alterar XSD ni artefactos oficiales AEAT; producción fiscal y remisiones siguen bloqueadas.

### P0 — TPV/caja sin aceptación de tenant

Lecturas consistentes y proyección no personal:
- CajaActual=0: singleton operativo no inicializado.
- MovimientosCaja=1, projectionStatus=not-projected.
- TransaccionesTPV=8, sourceType=qa, status=simulated y requiresReconciliation=false; no son ventas reales.
- HistoricoCierresZ=0.
- ControlOperativo=63: 20 alertas OPEN, 3 RATE_LIMIT ACTIVE, 2 registros FAILED_RETRYABLE y 38 COMPLETED.
- 19 alertas corresponden a CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED.

**Resultado:** no abrir caja ni insertar datos desde CMS. El bootstrap y la apertura deben ejecutarse por el WebMethod canónico con gate autorizado; fondo de referencia 300 EUR. No cerrar las 19 alertas ni realizar devoluciones/compensaciones sin conciliación y autorización. Cierre Z, segundo recuento prevalente, X, devoluciones en efectivo, venta mixta y RBAC Runtime siguen NOT RUN.

### P1 — SharePoint/Graph

SHAREPOINT_SYNC_CONFIG.ENABLED=false verificado en código. No se ejecutó upload, Graph read-back, ACL efectiva, conciliación de cursores ni avance de checkpoint. La custodia documental no sustituye la autoridad transaccional Wix. Mantener desactivado hasta preflight, autorización y evidencia de lectura posterior.

## 5. Checklist actualizada para despliegue

Estados: PASS = evidencia actual suficiente para este control; FAIL = defecto observado; BLOCKED = no ejecutar hasta cumplir precondiciones; NOT RUN = no ejecutado; NOT VERIFIED = sin evidencia actual.

### A. Gobierno y baseline
- [x] Repositorio, rama y SHA de referencia identificados.
- [x] Documentos rectores obligatorios localizados.
- [ ] FAIL — Reconciliar STATE-NOW y referencias documentales con el SHA y tenant actuales.
- [ ] BLOCKED — Confirmar que el código que se pretende publicar es el SHA aprobado y que está sincronizado con Wix Editor.
- [x] RELEASE permanece NO-GO.

### B. Seguridad de workflows y efectos externos
- [ ] FAIL — Retirar o convertir en fail-closed el workflow de escritura Bookings; no basta con que sea manual.
- [ ] BLOCKED — Demostrar contención efectiva de notificaciones y automatizaciones, no una variable fija de attestation.
- [ ] BLOCKED — Acreditar entorno no productivo realmente aislado antes de cualquier escritura E2E.
- [x] PASS — No se despachó ningún workflow de escritura durante esta auditoría.
- [x] PASS — Writers fiscales y sincronización SharePoint permanecen desactivados en el código inspeccionado.

### C. CMS y trazabilidad
- [x] PASS — QAE2ESimulaciones devuelve 404 y TrazabilidadEjecuciones devuelve 11 registros.
- [x] PASS — Se conservan 8 registros LEGACY_UNVERIFIED y 3 SYNTHETIC_TEST, sin mutaciones.
- [ ] FAIL — Integrar la migración de código a TrazabilidadEjecuciones; PR #1782 sigue Draft y su base es antigua.
- [ ] BLOCKED — Validar WebMethod en Runtime y read-back fuerte sobre el tenant, sin alterar evidencias históricas.
- [ ] BLOCKED — Reconciliar referencias documentales a QAE2ESimulaciones y la proyección SharePoint.

### D. Reservas F1/F2
- [ ] FAIL — Resolver SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND en la página/Editor real.
- [ ] BLOCKED — Verificar disponibilidad simple en Runtime read-only.
- [ ] BLOCKED — Verificar disponibilidad dual F1+F2: mismo recurso e inicio F2 = F1.end + exposiciónDuracion.
- [ ] BLOCKED — Verificar que F2 sigue oculta y no reservable por clientes.
- [ ] BLOCKED — Ejecutar ciclo de escritura únicamente con aislamiento y efectos externos demostrados y autorización específica.
- [ ] BLOCKED — Read-back de F1/F2, expiración, cancelación/compensación, duplicados y ausencia de huérfanos.
- [ ] FAIL — Corregir la clasificación del entorno en los informes del runner.

### E. TPV, caja y conciliación
- [ ] FAIL — Inicializar CajaActual mediante el WebMethod canónico y validar singleton, idempotencia y fondo inicial 300 EUR.
- [ ] BLOCKED — Verificar RBAC Runtime para STAFF, PROPIETARIO, Admin, miembro sin rol y anónimo.
- [ ] BLOCKED — Verificar pagos externos, efectivo, tarjeta, Bizum y pagos mixtos secuenciales sin capturas reales.
- [ ] BLOCKED — Verificar devolución en efectivo, movimientos, Ticket X y cierre Z.
- [ ] BLOCKED — Demostrar que el segundo recuento prevalece ante discrepancia.
- [ ] FAIL — Conciliar las 19 alertas CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED y cualquier otro pendiente financiero.
- [ ] BLOCKED — Verificar persistencia, lectura posterior, idempotencia, locks y conciliación de todos los flujos.

### F. AEAT / SIF / Veri*Factu
- [x] PASS — AEAT_TPV_FISCAL_WRITES_ENABLED=false.
- [x] PASS — AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false.
- [x] PASS — Ledger y Outbox AEAT sin registros en la lectura actual.
- [ ] FAIL — Resolver procedencia de F2 original, motivo R1–R5, modalidad S/I y devoluciones acumuladas.
- [ ] BLOCKED — Validación legal/técnica completa en TEST_EXTERNAL con evidencia autoritativa.
- [ ] BLOCKED — Producción fiscal, firma, QR productivo y remisión AEAT: fuera del MVP y no autorizados.

### G. SharePoint / Microsoft 365
- [x] PASS — Sincronización deshabilitada.
- [ ] NOT RUN — Lectura efectiva de ACL, identidad y rutas.
- [ ] NOT RUN — Upload/read-back con hash, paginación, cursores y reintentos.
- [ ] BLOCKED — Activación de writers, jobs o Power Automate sin autorización y gates explícitos.

### H. Cierre de release
- [ ] BLOCKED — Todos los P0 anteriores cerrados con evidencia.
- [ ] BLOCKED — Checks CI verdes sobre los SHA finales de cada PR.
- [ ] BLOCKED — Runtime Wix, tenant y E2E acreditados por separado.
- [ ] BLOCKED — Read-back y conciliación completa de los dominios afectados.
- [ ] BLOCKED — Revisión humana y autorización expresa de publicación/despliegue.

**Decisión final: NO-GO.** Publicado en Wix no significa que el código Git actual esté desplegado. CI verde no acredita Runtime. No desplegar ni habilitar escrituras mientras exista cualquiera de los bloqueos P0.

## 6. Próximas acciones priorizadas

1. Contener el workflow de escritura Bookings y corregir la clasificación de entorno; mantenerlo sin dispatch.
2. Actualizar/revisar PR #1782 sobre el main actual; completar Runtime y read-back antes de integrarla.
3. Corregir el componente HTML simple en Wix Editor/Preview y repetir la lectura simple/dual sin escrituras.
4. Resolver los cuatro bloqueos de rectificación AEAT con fuentes de datos backend y pruebas de rechazo.
5. Conciliar las 19 alertas financieras y completar la validación TPV/caja por los WebMethods canónicos.
6. Reconciliar documentación, permisos y evidencias M365; mantener SharePoint sync desactivado.

## 7. Evidencias directas

- Main commit: https://github.com/nachoortegazgz/marianmadridz/commit/ab083a875f28139534c406160e3e8316285f9dda
- PR #1782: https://github.com/nachoortegazgz/marianmadridz/pull/1782
- Issue #1792: https://github.com/nachoortegazgz/marianmadridz/issues/1792
- Issue de release #1640: https://github.com/nachoortegazgz/marianmadridz/issues/1640
- Backend quality gates: https://github.com/nachoortegazgz/marianmadridz/actions/runs/51710688823
- Wix platform guards: https://github.com/nachoortegazgz/marianmadridz/actions/runs/51710688845
- AEAT XML validator/gateway tests: https://github.com/nachoortegazgz/marianmadridz/actions/runs/51710688853
- Booking Preview Runtime failure: https://github.com/nachoortegazgz/marianmadridz/actions/runs/51710688862



## 8. Addendum de aceptación y cierre de auditoría — segunda verificación (2026-12-25)

Esta sección complementa el baseline histórico de la auditoría. No reescribe los resultados obtenidos en el SHA anterior: registra la evidencia posterior observada en el HEAD actual de `main`.

### 8.1 Identidad y CI del HEAD actual

- `main` observado: `767feb1adfd8a1348aeccc2dd80643ad05f25079`.
- Commit: `fix(qa): stop labeling rc=test-site as isolated Wix Preview (#1793)`.
- Backend offline quality gates: **SUCCESS**, run [51712259174](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51712259174).
- Wix platform guards: **SUCCESS**, run [51712259095](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51712259095).
- Wix Published Site Test-Site Route — read-only availability: **FAILURE**, run [51712259138](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51712259138).
- Job fallido: `Wix published site test-site route — simple and dual availability (read-only)`; falló el paso `Inspect simple and dual booking availability without submitting`. Validación del runner/contrato y publicación del resumen: SUCCESS.
- El artefacto de evidencia fue generado: `wix-booking-preview-readonly-51712259138`, ID `17819198255`, SHA-256 `6a6d93250cdf313cb8d4d0544fd52f99e2bf57ef03486d78e4b27248374796f4`. No se interpreta el artefacto como PASS funcional.
- Status API combinado del SHA `767feb1...`: sin status contexts; los resultados anteriores proceden de ejecuciones Actions asociadas al commit y no de un status combinado verde.

### 8.2 Clasificación del entorno y seguridad

El nuevo runner read-only de `main` etiqueta el destino como sitio Wix publicado/Test Site con CMS LIVE compartido (`WIX_PUBLISHED_SITE_READ_ONLY` / `WIX_LIVE_CMS_SHARED`), y bloquea intentos de creación de reservas. Esto corrige la clasificación engañosa Preview/Sandbox del runner read-only anterior. No demuestra aislamiento del CMS ni valida la configuración nativa de notificaciones.

El workflow histórico de escritura `.github/workflows/wix-booking-preview-runtime.yml` permanece en el repositorio. La presencia del nuevo workflow read-only no acredita que el workflow escritor esté deshabilitado o sea fail-closed. No se despachó ningún workflow de escritura durante esta verificación.

### 8.3 Estado de PR y trazabilidad documental

- PR [#1795](https://github.com/nachoortegazgz/marianmadridz/pull/1795): OPEN / ready for review; rama creada directamente desde `main@767feb1adfd8a1348aeccc2dd80643ad05f25079`, compare 4 ahead / 0 behind. Documentation quality SUCCESS; Backend offline quality gates pending al cierre de esta edición. PR #1794 se cerró sin merge como supersedida.
- PR [#1782](https://github.com/nachoortegazgz/marianmadridz/pull/1782): OPEN / DRAFT / unmerged; la evidencia CI disponible corresponde a su head `2212f2b3093904acab3800b93202f034711f4b12` (Backend quality gates y Wix platform guards SUCCESS). Su base declarada es anterior al HEAD actual. WebMethod/read-back en Runtime Wix continúa **NOT RUN**.
- Los checks históricos de las PR no se extrapolan al SHA actual de `main`; no se declara CI completo ni aceptación Runtime por inferencia.

### 8.4 Criterios de aceptación para cerrar esta intervención

| Criterio | Resultado | Evidencia / alcance |
|---|---|---|
| Doble pasada documentada | PASS | Secciones 1–7 y este addendum. |
| Baseline actual de GitHub reconciliado | PASS | `main@767feb1...`, PR #1782/#1794 y ejecuciones Actions consultadas. |
| Backend offline y platform guards en HEAD actual | PASS | Runs 51712259174 y 51712259095. |
| Disponibilidad simple/dual Runtime read-only | FAIL | Run 51712259138, paso de inspección fallido. |
| Ausencia de escrituras E2E en la ejecución read-only | PASS limitado | Workflow configurado read-only; no acredita el resto del Runtime. |
| Workflow de escritura Bookings fail-closed | BLOCKED | El workflow escritor permanece; no se ejecutó. |
| Migración CMS de PR #1782 integrada y validada en Runtime | BLOCKED | PR Draft y WebMethod/read-back NOT RUN. |
| TPV/caja, cierres Z, devoluciones y conciliación financiera | NOT ACCEPTED | Evidencia de tenant anterior: CajaActual 0, HistoricoCierresZ 0 y alertas pendientes; no se hicieron escrituras. |
| AEAT producción / remisión fiscal | BLOCKED | Fuera del MVP; producción no aprobada y writers deshabilitados. |
| SharePoint writer / Graph read-back | NOT RUN | Sin activación ni escrituras. |
| Release / despliegue | NO-GO | Fallo Runtime y gates de seguridad/aceptación pendientes. |

### 8.5 Dictamen de cierre

**Cierre de la intervención de auditoría: ACCEPTED WITH BLOCKERS.** Se completó la doble pasada, se conservaron los límites de solo lectura y se dejó evidencia trazable del SHA y de los workflows actuales. Esto cierra únicamente el trabajo de auditoría/documentación de esta intervención.

**Aceptación del producto y autorización de despliegue: NOT ACCEPTED / NO-GO.** No se certifican reservas F1/F2, TPV, AEAT, SharePoint ni el sitio publicado como funcionalmente aceptados. No se fusiona PR, no se modifica `main`, no se despliega y no se habilitan efectos externos.


## 9. Addendum posterior al merge documental — 2026-12-25

Este addendum prevalece sobre las secciones que describen el workflow escritor como activo. La evidencia posterior está identificada por SHA y no altera los resultados históricos de la doble pasada.

- Baseline al iniciar la reconciliación: `main@91a9e9174b49a912874b463c64f8e0edfa17a34a`.
- PR #1795: MERGED, squash SHA `91a9e9174b49a912874b463c64f8e0edfa17a34a`.
- Workflow `.github/workflows/wix-booking-preview-runtime.yml`: **PASS — deshabilitado fail-closed** por `1ad643d4ce454beec29d2b1b1efa18c78aa02fc2`. El job termina antes de checkout, secretos, Playwright, Wix API o escrituras. No despachar ni reactivar hasta probar entorno aislado y gates explícitos.
- CI asociado al SHA de merge: Backend offline quality gates **SUCCESS**, run [51713819442](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51713819442); Documentation quality **SUCCESS**, run [51713819452](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51713819452); Wix Published Site Test-Site Route — read-only availability **PENDING en última consulta**, run [51713819500](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51713819500). El resultado de este último run debe reconsultarse; no se presume PASS.
- PR #1782 permanece OPEN/DRAFT y no integrada. Requiere rebase y revisión de seguridad/integridad de su diff, gates en SHA final y WebMethod/read-back Runtime en entorno autorizado.
- La auditoría tenant Wix previa es histórica; no hubo nueva lectura tenant en esta actualización ni mutaciones. El Test Site sigue sin ser un entorno aislado de escrituras.

### Estado de aceptación actualizado

| Control | Estado | Evidencia |
|---|---|---|
| Documentación de auditoría integrada | PASS | PR #1795, merge SHA 91a9e917… |
| Workflow escritor Bookings fail-closed | PASS estático/CI | Commit 1ad643d4…; tests contractuales actualizados |
| Backend offline quality gates | PASS | Run 51713819442 |
| Documentation quality | PASS | Run 51713819452 |
| Wix published read-only availability | PENDING en última lectura | Run 51713819500 |
| Reservas F1/F2 Runtime y read-back | NOT ACCEPTED | No existe prueba aislada aprobada |
| TPV/caja Runtime y conciliación | NOT ACCEPTED | Sin validación integral; alertas financieras pendientes |
| PR #1782 migración de trazabilidad | BLOCKED | OPEN/DRAFT; Runtime/read-back NOT RUN |
| AEAT producción | BLOCKED / fuera del MVP | TEST_EXTERNAL; writers apagados; issue #1792 abierta |
| SharePoint Graph writer/read-back | NOT RUN | Sync deshabilitada |
| Release | **NO-GO** | Gates funcionales, Runtime y conciliación sin cerrar |

### Próximas acciones obligatorias

1. Reconsultar run 51713819500 y registrar su conclusión real.
2. Rebase y auditoría de PR #1782; no fusionar sin pruebas y aceptación de cada dominio afectado.
3. Corregir el montaje del componente HTML de calendario en Wix Editor/Preview; validar disponibilidad simple y dual read-only y sincronización del SHA.
4. Conseguir entorno no productivo verdaderamente aislado antes de pruebas con escrituras de Bookings o TPV.
5. Conciliar las alertas de reservas canceladas/pagadas con fuente transaccional Wix; no automatizar devoluciones.
6. Resolver los cuatro bloqueos de issue #1792 antes de cualquier cambio fiscal.
7. Mantener SharePoint Sync, pagos reales, notificaciones, automatizaciones y producción fiscal desactivados hasta autorización y gates explícitos.

**Cierre:** esta actualización cierra la reconciliación documental posterior al merge. No cierra el producto ni autoriza despliegue: **RELEASE NO-GO**.


## 10. Verificación final de CI y PR — 2026-12-25

- Run Wix Published Site Test-Site Route — read-only availability [51713819500](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51713819500), SHA `91a9e9174b49a912874b463c64f8e0edfa17a34a`: **FAILURE**. El artefacto de ejecución informa QA-010 simple `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`; `iframeElementCount=0`, un único frame principal y cero coincidencias para `#btnConfirm`, `#heroServiceTitle`, `#calendarGrid` y `#slotsContainer`. Las rutas simple/dual se detectaron por inputs explícitos, no por inspección UI. QA-011 dual quedó `NOT_REACHED`; `bookingSubmissionAttempted=false`, `bookingCreateRequestsObserved=0`, `businessWritesInvoked=false`. No es evidencia de una reserva creada ni de una prueba de ciclo completo.
- La causa raíz exacta todavía no está aislada: hipótesis a discriminar en Editor/Preview/runtime son montaje del HTML component, código/widget no sincronizado o ruta/publicación/caché. No cambiar selectores para forzar PASS.
- PR #1798: consolidación documental en 3 archivos. En su head inicial `2e0716e1273fb04a7448039ca730c6826519d56b`, Documentation quality SUCCESS (run 51714098653) y Backend offline quality gates SUCCESS (run 51714098730). Tras esta actualización de precisión deben repetirse en el head nuevo antes de integrar.
- PR #1797: solapamiento documental con #1798; no integrar ambas. Cerrar #1797 como supersedida solo después de comprobar que #1798 contiene la actualización final.
- PR #1782: OPEN/DRAFT; comparación contra main `91a9e917...` = 43 commits ahead / 10 behind; 26 archivos cambiados. Cambios incluyen `#htmlTPV.txt`, runner TPV, `dataAccess.js`, `dataAccessPolicy.js`, módulos de trazabilidad y sincronización SharePoint. Exige rebase, inspección de diff por archivo, pruebas y aceptación de dominio; no fusionar como simple cambio de colección.
- Canonical docs check: `AGENTE.md`, `README.md`, `docs/INDEX.md`, `docs/AI-CONTEXT.md`, `docs/STATE-NOW.md`, `docs/AGENT-EXECUTION-ALGORITHM.md` existen en main. Los nombres `docs/ACCEPTANCE.md`, `docs/TRACEABILITY.md` y `docs/WIX-CONTRACT.md` no existen; no son contratos verificados con esos nombres.
- **Dictamen:** consolidación documental puede integrarse con gates exactos; proyecto y despliegue siguen **RELEASE NO-GO** por Runtime de reservas, TPV/conciliación, fiscal y Microsoft 365 sin aceptación.