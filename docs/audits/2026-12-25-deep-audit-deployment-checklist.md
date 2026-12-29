> **CHECKLIST HISTÓRICO — 2026-12-25:** los estados de writer default-off y cron no-op quedaron supersedidos por PR #2223 (`main@7073ab7`), que retiró el gate global. El runner puede intentar Graph writes si se publica. No usar este checklist para afirmar que el writer está apagado ni para autorizar despliegue.

# Revalidación operativa — Lote C — 2026-12-25 15:45 Europe/Madrid

Este bloque es la referencia vigente de este hito y prevalece sobre snapshots anteriores. Evidencia consultada en GitHub Actions, Wix GetSiteContext y Microsoft Graph en modo lectura.

## Baseline y CI
- `main@fd48011c8d060c6d382b5d0a5287d387886523a0`; PR #1824 CLOSED/MERGED por squash.
- Push CI del merge SHA #1824: Backend offline quality gates SUCCESS (run 51801655193); Documentation quality SUCCESS (run 51801655120).
- Backend: npm ci, dependencias críticas, npm audit y upload de informe SUCCESS; compatibilidad CommonJS VeriFactu SUCCESS; Layer 1: 61 suites / 782 PASS / 0 FAIL; Layer 2: 44 suites / 416 PASS / 0 FAIL; suite offline completa SUCCESS; tests P0 específicos SUCCESS (35 + 101 PASS); Wix Cart SDK, Transactions SDK, TPV SDK y ESLint SUCCESS. El paso "Publish required commit status" quedó SKIPPED; el job y workflow global concluyeron SUCCESS.
- PR abierta: #1821, Draft. Head `08d1482801b6cd500227960d832608cd52425dc9`; comparación viva con main: 75 ahead / 3 behind, 31 archivos (+1.960/-627). CI 3/3 SUCCESS disponible corresponde a ese head, no a una rama reconciliada sobre el main actual.
- Issue #210 sigue abierta. No se pudo verificar/configurar branch protection mediante la conexión disponible; no afirmar que los checks bloquean merges.

## Wix
- GetSiteContext actual: Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado Draft, Wix Editor clásico, Velo enabled, moneda EUR y zona Europe/Madrid.
- No se publicó ni desplegó. La sincronización del código Git con el Editor Wix no está demostrada.
- Reservas: último fallo conocido `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`; F1/F2 Runtime no aceptadas.
- TPV: Runtime/RBAC, pagos, devoluciones, arqueo X, cierre Z, conciliación y read-back siguen NOT RUN.

## SharePoint — preflight delegado GET-only
- Sitio Graph: `MarianMadridCumplimiento`; biblioteca `MarianMadrid_RegistroFiscal`.
- Lectura actual de `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos`: aparecen `2026`, `2027` y `QA_Annotations`; no aparece `Ejecuciones`. La ruta de entrega configurada `08_Documentos/Ejecuciones/YYYY/MM` sigue sin existir. No se creó ninguna carpeta ni se reutilizó QA_Annotations.
- ACL actual de `08_Documentos`: grupo Propietarios owner; grupo Integrantes read; cuentas Admin Marian Madrid y Marian Madrid write. El acceso read de Integrantes es amplio y sigue pendiente de aprobación por finalidad. No se ha demostrado ACL efectiva por usuario ni permiso app-only.
- No se ejecutó el WebMethod Wix `runSharePointAppOnlyPreflight`, no hubo upload, read-back Graph ni avance de cursores. Se preserva `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `EXECUTION_TRACES_SYNC_ENABLED=false`.
- Mantener preservados y sin reclasificar los 11 IDs documentados: 8 `LEGACY_UNVERIFIED` y 3 `SYNTHETIC_TEST`.

## Decisión y criterios
- PASS de lote C: auditoría de baseline, PR #1824 integrada, CI post-merge exacto SUCCESS, Wix Draft revalidado y preflight físico/ACL SharePoint GET-only.
- BLOCKED: reconciliación técnica de #1821 sobre main y CI del SHA final; aprobación de destino/ACL SharePoint; app-only preflight Wix; Runtime STAFF/OWNER/Admin/Member; read-back de trazas.
- FAIL histórico no resuelto: montaje HTML de reservas simple.
- NOT RUN: pruebas Runtime de TPV y reservas; no extrapolar CI offline.
- **RELEASE NO-GO.** No activar sync, Graph upload, cron, writers, pagos/capturas reales, notificaciones, automatizaciones, jobs, despliegue Wix ni producción AEAT.

## Próxima acción
Reconciliar #1821 con main, revisar el diff completo y repetir CI sobre el SHA final. No fusionar ni activar hasta resolver privacidad/ACL, preservar los 11 IDs y completar los gates Runtime y Graph app-only.
## Reconciliación posterior al merge #1822 — 2026-12-25 14:28 UTC

Este corte prevalece sobre las métricas y snapshots anteriores cuando describan PR abiertas, SHA de main o estado de integración.

- Merge commit: `bf2f445ef401888b9bd155f00375bc8634ea0316`; PR #1822 CLOSED/MERGED.
- SHA de PR validado: `4117e12947b7f58ec103bc261a254684e2142e83`.
- Checks PR: Documentation quality SUCCESS; Backend offline quality gates SUCCESS. Layer 1, Layer 2, suite completa, tests P0, contratos Wix cart/transactions/TPV y ESLint completados SUCCESS.
- npm audit y carga del informe de auditoría fueron SKIPPED; no se cuentan como éxito ni como fallo.
- Única PR abierta observada: #1821 (Draft, SharePoint/trazabilidad). #1810 y #1782 cerradas sin merge como supersedidas.
- Push CI del merge commit estaba queued en la última consulta; pendiente de resultado.
- No se ejecutó Wix Runtime/tenant/E2E, SharePoint app-only preflight/read-back, ni se cambió Wix Draft. No se activaron writers, cobros, notificaciones ni procesos AEAT.
- Release global: NO-GO. La resolución del bloqueo AEAT no elimina los bloqueos técnicos/operativos de reservas, TPV y SharePoint.
- La rama protegida/required checks no se pudieron verificar (403); issue #210 sigue abierta.

---

# Addendum de auditoría y métricas — 2026-12-25 14:34 Europe/Madrid

> Este corte supersede los estados dinámicos anteriores de este documento. No sustituye evidencias históricas ni implica aceptación funcional. Baseline GitHub consultado en vivo; Runtime y tenant solo se consideran verificados donde se indica expresamente.

## 1. Baseline verificable

- Repositorio: `nachoortegazgz/marianmadridz`; rama principal `main`; HEAD **`d9d1fefca23dc6f980777685799a412ce74e6e77`** (commit documental #1820).
- Documentación obligatoria presente en `main`: `AGENTE.md`, `README.md`, `docs/INDEX.md`, `docs/AI-CONTEXT.md`, `docs/STATE-NOW.md`, `docs/AGENT-EXECUTION-ALGORITHM.md`.
- Pull requests abiertas observadas en la revalidación final: **2**. #1821 (integración SharePoint + trazabilidad, Draft) y #1822 (auditoría documental). #1810 y #1782 están cerradas sin merge como supersedidas por #1821.
- Pull requests de la secuencia Draft-aware: #1814 y #1817 cerradas sin merge por supersesión; #1818 fusionada. El gate Draft-aware de los workflows públicos quedó integrado mediante #1818.
- Issues abiertas observadas: **29**; **9** títulos contienen clasificación P0 o P0/P1. La consulta de issues no acredita resolución técnica ni prioridad contractual de todas ellas.
- Protección de rama: issue #210 continúa abierta. La lectura actual del endpoint de protección fue denegada por la integración GitHub (HTTP 403); por tanto, protección y required checks están **NOT VERIFIED** en este corte. No inferir que los checks verdes bloquean técnicamente un merge.

## 2. Integración #1821 — evidencia y revisión

- PR: [#1821](https://github.com/nachoortegazgz/marianmadridz/pull/1821), Draft, abierta, mergeable; base `main@d9d1fefca23dc6f980777685799a412ce74e6e77`; head `08d1482801b6cd500227960d832608cd52425dc9`.
- Comparación con main: **75 commits ahead / 0 behind**, merge-base igual a main. Diff: **31 archivos, +1.960 / -627 líneas**. Es una integración extensa; mergeable no significa revisada ni apta.
- CI asociado al head exacto: **3/3 workflows SUCCESS**:
  - Backend offline quality gates, run `51792412362`: **189 suites / 1.584 PASS / 0 FAIL**.
  - Layer 1: **61 suites / 782 PASS / 0 FAIL**.
  - Layer 2: **44 suites / 418 PASS / 0 FAIL**.
  - Wix platform guards, run `51792412446`: SUCCESS.
  - Documentation quality, run `51792412364`: SUCCESS.
  - npm audit y publicación del informe de auditoría de dependencias aparecen **SKIPPED** en el evento pull_request; no contarlos como PASS.
- Revisión estática focalizada:
  - Trazabilidad: colección `TrazabilidadEjecuciones`, validaciones de schema/IDs/estados/evidence, identidad idempotente y read-back fuerte. WebMethods usan transporte `Permissions.Anyone` con guards backend STAFF para crear y manager para leer/limpiar. Esto es CODE + CI, no autorización Runtime demostrada.
  - Proyección CMS: `CMS_ALLOWED_FIELDS` limita el payload; `RegistrosHorariosStaff` tiene allowlist vacío. Campos conocidos excluidos con valor no nulo generan `RESTRICTED_FIELDS_OMITTED_PENDING_APPROVAL`; el sincronizador lanza `SHAREPOINT_SYNC_PRIVACY_REVIEW_REQUIRED` antes de upload. Campos desconocidos sensibles y PII anidada fallan cerrados. Los tests verifican que el fallo no sube artefacto ni avanza cursor.
  - Sincronización: `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `EXECUTION_TRACES_SYNC_ENABLED=false`. No se ha habilitado upload, cron, writer, ACL ni Graph.
  - La revisión estática no acredita mapeo de finalidad/retención aprobado, ACL efectiva, secretos OAuth ni lectura app-only desde Wix.
- Bloqueos externos reportados en el propio PR:
  - La ruta física `08_Documentos/Ejecuciones/YYYY/MM` no existe en la biblioteca SharePoint inspeccionada.
  - El grupo Integrantes dispone de lectura amplia; requiere aprobación por finalidad.
  - No se ejecutó el WebMethod `runSharePointAppOnlyPreflight` en Wix Runtime ni read-back Graph.
  - Deben preservarse/clasificarse los **11 IDs** existentes: 8 `LEGACY_UNVERIFIED` y 3 `SYNTHETIC_TEST`. No borrar, resetear ni reclasificar por heurística.
- Decisión: mantener #1821 Draft. No fusionar hasta revisión de diff completo, gates humanos de datos/ACL, CI del head final, Runtime autenticado y preflight Graph read-only. No activar sincronización.

## 3. Estado operativo por dominio

| Dominio / control | Estado medido | Evidencia y limitación |
|---|---|---|
| Wix publicación | DRAFT según lectura GetSiteContext registrada por #1818 | No se ha publicado. El skip de crawling no prueba indisponibilidad HTTP externa. |
| Smoke público | SKIPPED_SITE_DRAFT | No es PASS funcional ni verificación HTTP. |
| Reservas simple | FAIL histórico | Último fallo conocido: `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`; QA-011 dual no alcanzado. No hay Runtime PASS posterior. |
| TPV Runtime / roles | NOT RUN | No hay ejecución autenticada de WebMethods, ventas, devoluciones, X/Z ni matriz STAFF/OWNER/Admin/member. |
| TPV tenant | Última lectura consistente 25-12, no revalidada en esta pasada | CajaActual 0; MovimientosCaja 1 sintético no proyectado; TransaccionesTPV 8 simuladas; HistoricoCierresZ 0; ControlOperativo 63. |
| SharePoint Graph | BLOCKED / NOT RUN | Ruta Ejecuciones ausente, ACL Integrantes por aprobar, app-only preflight y read-back pendientes. |
| Fiscal / AEAT | BLOQUEADO para producción | Veri*Factu fuera del MVP; TEST_EXTERNAL únicamente. |
| Release | **NO-GO** | No se acredita cierre E2E, tenant, aceptación ni sincronización Editor. |

## 4. Checklist operativa actualizada

Estados: PASS = evidencia ejecutada y vigente para el control; FAIL = fallo observado; BLOCKED = no ejecutar hasta resolver precondición; NOT RUN = no ejecutado; NOT VERIFIED = sin lectura suficiente.

### A. Gobierno y CI
- [x] HEAD main y SHA identificados.
- [x] Seis documentos rectores obligatorios presentes.
- [x] PR #1821 tiene base igual a main y 0 commits behind.
- [x] Backend, Wix platform guards y Documentation quality: 3/3 SUCCESS sobre head #1821.
- [ ] NOT VERIFIED — branch protection y required checks (issue #210; lectura API actual 403).
- [ ] BLOCKED — merge #1821; requiere revisión completa y gates Runtime/privacidad/ACL.
- [x] PASS — PR #1810 y #1782 cerradas sin merge como supersedidas; #1821 es la única rama de integración funcional.

### B. Wix / publicación
- [x] DRAFT registrado por GetSiteContext en #1818; no publicar.
- [x] Workflows públicos Draft-aware integrados por #1818.
- [x] Smoke público se omite explícitamente como SKIPPED_SITE_DRAFT.
- [ ] NOT VERIFIED — indisponibilidad pública externa/HTTP.
- [ ] BLOCKED — smoke público solo tras publicación autorizada y estado confirmado.
- [ ] NOT RUN — TPV Editor external_preview read-only con sesión QA.

### C. Reservas
- [ ] FAIL — corregir montaje/identificación de HTML Component que causó `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`.
- [ ] NOT RUN — disponibilidad simple Runtime tras corrección.
- [ ] NOT RUN — F1/F2: mismo recurso, F2 = F1.end + exposiciónDuracion y F2 no reservable.
- [ ] BLOCKED — lifecycle Cart V2, expiración, pago tardío, cancelación/compensación y read-back hasta disponer de entorno válido y contención de efectos externos.

### D. TPV / caja
- [ ] NOT RUN — RBAC Runtime MEMBER STAFF, MEMBER PROPIETARIO, Admin, miembro sin rol y anónimo.
- [ ] BLOCKED — bootstrap/apertura CajaActual mediante WebMethod canónico; tenant snapshot anterior indica 0 registros.
- [ ] NOT RUN — pagos secuenciales efectivo/tarjeta externa/Bizum, mixtos, devolución en efectivo y movimientos.
- [ ] NOT RUN — arqueo X, segundo recuento y cierre Z por `tpvCierres.web.js`; histórico solo lectura.
- [ ] NOT RUN — idempotencia, concurrencia, timeout incierto, recuperación y read-back.
- [ ] BLOCKED — hardware y cobros reales; fuera del alcance sin autorización específica.

### E. SharePoint / trazabilidad
- [x] PASS CI — contratos offline de proyección, idempotencia y fail-closed en #1821.
- [x] PASS código — sync y trace sync permanecen deshabilitados.
- [ ] BLOCKED — aprobación de finalidad, retención y ACL para el grupo Integrantes.
- [ ] BLOCKED — decidir/provisionar ruta Ejecuciones; no crear carpeta ni reutilizar QA_Annotations automáticamente.
- [ ] NOT RUN — app-only preflight GET-only desde Wix Runtime, resolución de ruta y read-back.
- [ ] BLOCKED — preservar y clasificar los 11 IDs antes de cualquier migración/limpieza.
- [ ] BLOCKED — no habilitar uploads, cron ni writers externos.

### F. Fiscal y salida
- [x] PASS código — producción fiscal y remisiones AEAT permanecen bloqueadas.
- [ ] NOT RUN — validación Runtime fiscal aplicable; no requerida para el MVP actual.
- [ ] BLOCKED — publicación, pagos reales, notificaciones, automatizaciones y jobs.
- [ ] RELEASE NO-GO — no cambiar hasta superar criterios P0/P1, Runtime, tenant, E2E, read-back, conciliación y aceptación humana.

## 5. Métricas de avance reproducibles

| Indicador | Valor en este corte | Interpretación |
|---|---:|---|
| Workflows CI de #1821 | 3/3 SUCCESS (100%) | Solo gates estáticos/offline/documentales. |
| Suite offline | 189 suites; 1.584 PASS; 0 FAIL | No acredita Runtime Wix. |
| Layer 1 | 61 suites; 782 PASS; 0 FAIL | Contratos/unitarias según suite configurada. |
| Layer 2 | 44 suites; 418 PASS; 0 FAIL | Integración offline según suite configurada. |
| PR abiertas | 2 | #1821 integración funcional Draft + #1822 auditoría documental. |
| Issues abiertas | 29 | 9 títulos P0/P0-P1; no equivalen a 9 defectos nuevos. |
| Runtime dominios críticos aceptados en esta revisión | 0/3 | Reservas, TPV y SharePoint no tienen PASS Runtime actual. |
| Gates de release | NO-GO | El 100% CI no se traduce a porcentaje de release. |
| Diff #1821 | 31 archivos; +1.960 / -627 | Revisión de alto impacto, no trivial. |

**Regla de medición:** no calcular un porcentaje global mezclando CI, Runtime, tenant, aceptación y despliegue. Mantener denominadores por capa y por requisito. Los controles NOT RUN/BLOCKED no cuentan como PASS.

## 6. Autoevaluación del agente

- **Eficacia de la auditoría actual: 7/10.** Se revalidó HEAD, PR, issues, checks exactos, documentación y una muestra crítica del código. Se detectó el desfase del README, la sustitución de #1814/#1817 por #1818 y los bloqueos físicos de SharePoint. No se pudo leer branch protection por 403 ni ejecutar Runtime.
- **Eficiencia del ciclo anterior (#1814): 3/10.** Se intentó corregir una PR sin revalidar primero si seguía siendo la rama vigente; la inserción inicial del test quedó mal formada y la PR terminó supersedida/cerrada sin merge. El commit correctivo de esa rama no es evidencia de cambio integrado. Esto generó actividad y commits sin progreso de release.
- **Calidad de evidencia: 8/10.** Los resultados de CI se atan a SHA y se separan de Runtime; quedan lagunas de tenant y permisos.
- **Cierre del trabajo en este corte: 6/10 hasta que esta documentación pase CI y se integre.** El checklist queda actualizado en esta rama, no en main todavía.

### Medidas autocorrectoras obligatorias
1. Antes de editar cualquier PR, ejecutar F0 y comprobar estado, head/base SHA, merge/supersesión y archivos actuales.
2. Antes de commit, validar sintaxis y ejecutar el test focalizado; después ejecutar el gate completo.
3. Tras cada push, volver a consultar checks del SHA exacto y no asumir que se han iniciado.
4. No mantener PR paralelas supersedidas: etiquetar su estado y evitar nuevos commits hasta decidir reemplazo/cierre.
5. Medir avance por criterios de aceptación cerrados, no por commits, líneas o número de tareas.
6. No repetir acciones que no cambian la evidencia; documentar bloqueo y continuar trabajo independiente.

---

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