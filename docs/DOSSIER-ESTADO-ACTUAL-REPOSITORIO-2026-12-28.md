> **AVISO — SNAPSHOT HISTÓRICO:** este dossier conserva la fotografía de las 05:29 Europe/Madrid del 2026-12-28 y sus snapshots anteriores. Ha quedado supersedido por commits posteriores del mismo día, incluidos PR #1883, #1885, #1891, #1893 y #1894. No usar sus SHA, métricas, lista de PR ni estados de CI como actuales. La única fuente de estado vigente es [STATE-NOW](STATE-NOW.md); para reglas de dominio usar los contratos enlazados desde [INDEX](INDEX.md). Se conserva por trazabilidad, no como punto de entrada operativo.

# Dossier consolidado — estado actual del repositorio Marian Madrid

**Actualización vigente:** 2026-12-28 05:29 Europe/Madrid. La sección inicial de este dossier es la fuente del corte actual; el snapshot de las 02:08 que sigue se conserva como histórico.

# Estado vigente — corte verificado 2026-12-28 05:29 Europe/Madrid

**Baseline GitHub:** `main` @ `da2ec120d9eab1a47396fbfe8d53aea38c4b3b0c` (`fix(tpv): remove manual cash reconciliation UI`).  
**CI sobre ese SHA:** Wix platform guards #955 (run ID `52210216644`) y Backend offline quality gates #10983 (run ID `52210216634`), ambos `SUCCESS`. Documentation quality del SHA documental nuevo queda pendiente de ejecución en PR #1850.  
**Issues abiertas:** 29, recuento exacto de `GET /issues?state=open` excluyendo la PR #1850 de la colección de Issues.  
**PR abiertas:** #1850 durante esta actualización; el objetivo es integrarla solo tras los tres workflows SUCCESS.

## Wix — estado vivo

- `GetSiteContext` (2026-12-28 05:29): sitio **Published**, Wix Editor clásico, Velo enabled, Premium, EUR y Europe/Madrid.
- `List Static Pages`: respuesta `published=true`, 9 páginas estáticas; la API documenta que no incluye las páginas que administra Wix Bookings.
- Páginas de Bookings `Calendario de reservas 2` y `Pagina de servicio 2`: constan como activas en la configuración operativa comunicada para este corte; la consulta de páginas estáticas no las enumera por ser páginas gestionadas por la app.
- Consulta viva de Bookings Services V2: el servicio F2 `F2-Decoloración Total` devuelve `hidden=true` y `onlineBooking.enabled=true`. La propiedad `hidden=true` mantiene F2 oculto/no ofrecido como servicio cliente; no interpretar `onlineBooking.enabled` aislado como autorización para reservar F2 directamente.
- No se ha sincronizado ni publicado código desde GitHub. `Published` describe el sitio, no la revisión de código cargada.

## Frontera MVP y exclusiones

- Pago presencial por defecto para servicios de importe `<= 100 EUR`.
- Para importes `> 100 EUR`: fianza online del **30 %**; saldo restante presencial.
- AEAT/Veri*Factu, SharePoint/M365 y Control Horario quedan diferidos a **Fase 2**; sus flags permanecen `false`.
- AEAT sellado: `FISCAL_EXTERNAL_INTEGRATION_READ_ONLY = true`. Producción fiscal y remisiones bloqueadas.
- `RELEASE: NO-GO`. La publicación del sitio y CI offline no constituyen aceptación Runtime/E2E.
- Sin cambios en `src/`, secretos, PII, permisos, writers, automatizaciones, pagos reales, notificaciones ni remisiones fiscales.

## CI — alcance de evidencia

- Wix platform guards #955, run ID `52210216644`: `SUCCESS` en el SHA de `main` indicado arriba.
- Backend offline quality gates #10983, run ID `52210216634`: `SUCCESS` en el mismo SHA.
- Ambos resultados son evidencia de CI en el commit base; no sustituyen los checks requeridos de PR #1850 ni validación Wix Runtime.
- El dossier de abajo conserva snapshots anteriores; esta cabecera prevalece ante cualquier contradicción.

---



**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama inspeccionada:** `main`  
**HEAD del snapshot histórico:** `861906c22d179bfeca5ba072e65d241892ed5b26`  
**Sitio Wix:** `188bed94-177c-4bc9-a9f0-35080d874f3e` · https://www.marianmadrid.es/  
**Plataforma:** Wix Editor clásico, Velo, JavaScript SDK V2.

> Este dossier distingue código versionado, CI, lectura de proveedor y Runtime. No interpreta CI como despliegue. Los estados de tenant históricos se identifican como tales si no se releyeron en este corte.

## 1. Dictamen ejecutivo

**Repositorio integrado; producto no aceptado para release.** El último `main` contiene la corrección de reconciliación de compensaciones duales de PR #1847 y la documentación de PR #1848. PR #1849 añadió un commit vacío: GitHub confirma que el commit está un SHA por delante de su padre, pero la comparación no contiene archivos modificados. No representa una nueva entrega funcional.

- PR abiertas: **0** en la consulta GitHub `GET /pulls?state=open`.
- Incidencias abiertas: **29** en la consulta `GET /issues?state=open`.
- Backend offline quality gates del HEAD exacto: **SUCCESS**, run #10971.
- Documentation quality: **SUCCESS** en el SHA padre `0b805a018bc7585a956347f6e3a63b32f1a4373a`; la comparación con HEAD actual confirma cero cambios de archivos entre ambos commits.
- Wix platform guards: último PASS identificado en run #944 sobre el SHA de código de PR #1847 (`d76ea93e84e94c552ea4d062281c848cff59187f`). Después solo se integraron documentación y un commit vacío; no cambió el código cubierto por esos guards.
- Rama `main`: API de ramas devuelve `protected=false`. La lectura del endpoint de branch protection devolvió 403; por tanto no se pudo inspeccionar la configuración detallada de required checks. Issue #210 sigue abierta.
- Wix GetSiteContext, lectura actual: sitio **Published**, Editor clásico, Velo enabled, Premium, EUR, Europe/Madrid. Esto no demuestra que el código de `main` esté sincronizado con Wix.
- RELEASE: **NO-GO**. No hay aceptación Runtime/E2E suficiente de reservas, TPV/caja, checkout Bookings, conciliación y capa documental externa.

## 2. Baseline GitHub

### 2.1 Repositorio y rama

- Repositorio público: `nachoortegazgz/marianmadridz`.
- Rama por defecto: `main`.
- HEAD: `861906c22d179bfeca5ba072e65d241892ed5b26`.
- Commit HEAD: `chore(reconcile): carry verified compensation phase patch to clean branch (#1849)`.
- Padre: `0b805a018bc7585a956347f6e3a63b32f1a4373a`.
- Compare padre → HEAD: `ahead_by=1`, `behind_by=0`, `files=[]`. El commit #1849 no altera el árbol de archivos.
- Rama reportada por GitHub: `protected=false`. Endpoint de protección: 403 Resource not accessible by integration. No afirmar que los required checks están configurados.

### 2.2 Pull requests recientes relevantes

| PR | Resultado | Alcance |
|---|---|---|
| #1840 | MERGED | Recuperación parcial de compensación dual; parser de error nativo y reparación fail-closed. |
| #1845 | MERGED | Sincronización de estado de compensación entre `status` y `payload.compensationStatus`. |
| #1846 | CLOSED, no merged | Rama sustituida por la corrección limpia posterior. |
| #1847 | MERGED | Reconciliación de fase hermana F2 y job para compensaciones nativas ya completadas. |
| #1848 | MERGED | Documentación de estado y auditoría de la corrección #1847. |
| #1849 | MERGED | Commit vacío según compare GitHub: cero archivos modificados. No se cuenta como cambio funcional. |

La consulta de PR abiertas devuelve cero. No se ha hecho limpieza destructiva de ramas auxiliares; la lista de ramas muestra una acumulación histórica considerable. No borrar ramas sin comprobar consumidores, PR y evidencia asociada.

## 3. CI y calidad del código

### 3.1 HEAD exacto

Backend offline quality gates:
- Run #10971 · run ID `52207117144`.
- SHA exacto: `861906c22d179bfeca5ba072e65d241892ed5b26`.
- Resultado: **SUCCESS**.
- Pasos completados correctamente: sincronización package/lockfile; validación sintáctica de runners; instalación de dependencias bloqueadas; dependencias críticas; compatibilidad CommonJS de VeriFactu en Node; Layer 1; Layer 2; suite offline completa; tests P0 modificados; contratos Wix eCommerce Cart V2, Order Transactions y TPV SDK; Node 24 y ESLint. Los pasos `Audit dependencies` y `Upload npm audit report` constan como **SKIPPED** en este run; no se atribuye a este SHA una auditoría npm ejecutada.
- `Publish required commit status`: **SKIPPED**. El workflow terminó correctamente, pero ese paso no publicó el required status. No confundir workflow SUCCESS con required check configurado o branch protection activa.

Documentation quality:
- Run #4209 · run ID `52205316883`, SHA `0b805a018bc7585a956347f6e3a63b32f1a4373a`, SUCCESS.
- El SHA es padre directo de HEAD actual y el compare padre→HEAD devuelve cero archivos; por ello el contenido documental validado es el mismo árbol que HEAD.

Wix platform guards:
- Run #944: SUCCESS en el SHA de código PR #1847 `d76ea93e84e94c552ea4d062281c848cff59187f`.
- No hay evidencia en este corte de un nuevo run #944 sobre el SHA literal #1849. El código funcional no cambió después de ese run; los cambios siguientes fueron documentación y un commit vacío.

### 3.2 Herramientas de desarrollo

- Node de referencia: 24.22.1 (README y SETUP).
- Scripts declarados en `package.json`: `npm test`, `npm run lint`, `npm run test:layer1`, `npm run test:layer2`, verificadores Cart V2, Order Transactions y TPV native SDK.
- El resultado de CI es offline/estático/contractual. No prueba permisos efectivos, CMS, datos persistidos, cron Runtime, checkout Bookings, pagos ni conciliación E2E.

## 4. Documentación canónica y calidad documental

Existencia comprobada en `main`:
- `AGENTE.md`
- `README.md`
- `docs/INDEX.md`
- `docs/AI-CONTEXT.md`
- `docs/STATE-NOW.md`
- `docs/AGENT-EXECUTION-ALGORITHM.md`
- `docs/WIX-DEVELOPMENT-CONTRACT.md)
- También existen `docs/AI-OPERATING-CONTRACT.md`, `docs/REQUIREMENT-TRACEABILITY.md`, `docs/RELEASE-READINESS.md` y `docs/AI-PROJECT-CONTEXT.md`.

Discrepancias encontradas:
1. `docs/STATE-NOW.md` aún presenta como HEAD vigente `876fa211...`, no `861906c...`, y contiene snapshots previos con datos de reservas/compensaciones que no deben presentarse como estado vivo actual.
2. `README.md` declara que Wix Draft está registrado; la lectura actual GetSiteContext devuelve Published. El texto README está desactualizado.
3. `docs/audits/2026-12-28-dual-booking-compensation-phase-reconciliation.md` contiene secuencias literales `\\n-` en las últimas líneas, un defecto de formato.
4. `docs/REQUIREMENT-TRACEABILITY.md` declara un corte base de 2026-12-24 y SHA histórico. Sirve como matriz de trazabilidad, no como baseline de HEAD actual.
5. Hay numerosos snapshots históricos en STATE-NOW y documentos fechados. Deben conservarse como evidencia, pero distinguirse de la cabecera vigente.

Este PR documental añade un dossier con baseline actual, corrige el punto de entrada y explicita la precedencia: la cabecera de STATE-NOW gobierna el estado; los snapshots inferiores son históricos cuando contradicen el corte actual.

## 5. Wix — contexto actual y límites

GetSiteContext consultado en este corte:
- Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- URL: https://www.marianmadrid.es/
- Estado: **Published**.
- Editor: clásico (`Editor`), Velo habilitado, plan Premium.
- Idioma es, región ES, Europe/Madrid, EUR.
- Apps: Wix Bookings, Wix Forms & Payments, Wix Gift Cards, Wix Invoices V1, Wix Members Area, Wix Payments y Wix Stores Catalog V3, además de Promote SEO y Wix Blog.

Límites:
- Esta lectura confirma contexto y estado de publicación; no lee el código cargado, ni compara backend/editor con GitHub.
- No se ejecutó despliegue, publicación, sincronización de ficheros, modificación de settings, cron, reserva, pago, notificación ni escritura CMS en esta auditoría.
- No se consultó en este corte el estado de Wix Automations, permisos por rol, CMS ni Bookings. Los datos de auditorías anteriores no se convierten en evidencia fresca por estar en el repositorio.
- La publicación del sitio no implica que el entorno de checkout Bookings admita transacciones de prueba ni que el CMS esté aislado.

## 6. Reservas simples y duales

### 6.1 Contrato de dominio

- F1: fase visible, comercializable y reservable por cliente; único elemento cobrado en el checkout dual.
- F2: fase auxiliar, no reservable directamente por clientes; creada por backend después de F1, mismo recurso y comienzo `F1.end + exposiciónDuracion`.
- No sustituir por Bookings multyservice.
- No confirmar manualmente F2 usando APIs que Wix prohíbe para checkout eCommerce.
- Estados de proyección CMS no sustituyen al estado nativo Bookings Reader V2.

### 6.2 Corrección integrada

PR #1847 está en el árbol actual:
- `src/backend/booking/bookingCore.js`: reconciliación de fase hermana con Reader V2; exige lease vencido, Writer suficientemente antiguo y fingerprint completo; solo marca `NOT_CREATED` cuando la consulta nativa completa no encuentra candidato; resultados activos o ambiguos pasan a reparación manual.
- `src/backend/crons.js`: `reconcileCompletedBookingCompensations`, idempotente, procesa compensaciones completadas y reconcilia el estado de transacción.
- `src/backend/jobs.config`: job cada hora en minuto 40 (`40 * * * *`).
- `src/backend/tests/compensation.contract.test.mjs`: contratos COMPENSATION-05/06 junto con COMPENSATION-04.
- Configuración declarada: 18 jobs. La declaración en Git no demuestra que Wix Runtime la haya cargado.

### 6.3 Estado de las cinco transacciones

Última evidencia documentada read-only del tenant (corte anterior a la ejecución del nuevo job; **no revalidada mediante lectura CMS en esta auditoría**):
- Cinco compensaciones `CANCEL_BOOKING` observadas `COMPLETED`; cinco F1 verificados nativamente `CANCELED`, revisión 2.
- Cinco transacciones idempotentes relacionadas seguían `FAILED_RETRYABLE`, F1 `COMPENSATION_PENDING`, F2 `INTENT`.
- Cinco consultas Bookings Reader V2 por fingerprint F2 devolvieron cero candidatos.
- Las proyecciones `CitasF2` no son prueba suficiente de ausencia de F2.
- La corrección #1847 pretende resolver la discrepancia, pero no se ha ejecutado ni verificado el job en Wix Runtime. No declarar las cinco transacciones reparadas.

**Gate:** sincronización aprobada del backend en Wix, comprobación del job cargado, ejecución controlada con fixtures explícitos `PRUEBA`, read-back de F1/F2/transacción e idempotencia. No usar reservas sin marcador de prueba como fixtures.

## 7. TPV, caja y ledgers

Contrato MVP:
- Efectivo, tarjeta externa, Bizum y pagos mixtos secuenciales.
- Devoluciones en efectivo, movimientos, arqueo X, cierre Z e histórico.
- CajaActual con apertura de referencia 300 EUR.
- `tpvCierres.web.js` es el único responsable del cierre Z.
- `HistoricoCierresZ` es histórico read-only; ante discrepancia prevalece el segundo recuento.
- Acceso TPV por roles Wix `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; no duplicar autorización.
- Ledgers y cierres finalizados append-only.

Estado de aceptación:
- Código y pruebas offline/CI existen; no equivalen a Runtime.
- Issue #1616 mantiene pendiente la validación Runtime de autorización TPV por roles.
- Issue #525 mantiene pendiente la serialización/CAS de todos los escritores de CajaActual en Runtime.
- Issue #416 mantiene abierta la conciliación de compensaciones fiscales históricas y singleton de caja; no resolver mediante escrituras o cierres artificiales.
- Ventas, devoluciones, arqueo, cierre Z, read-back y conciliación E2E no quedan aceptados por este dossier.

## 8. Fiscalidad / AEAT / Veri*Factu

- Veri*Factu queda fuera del MVP operativo; solo entorno `TEST_EXTERNAL`.
- Producción fiscal bloqueada.
- No remisiones AEAT, certificados, writers fiscales, pagos ni rectificaciones reales.
- PR #1847 no modifica módulos fiscales; #1848 y #1849 son documentales/vacío. El workflow backend verifica compatibilidad CommonJS de paquete VeriFactu, pero eso no habilita producción fiscal.
- Issue #1792 agrupa bloqueos de rectificaciones AEAT y Runtime del calendario simple; issues #415, #416, #441 y #223 conservan tareas fiscales históricas/operativas. Mantenerlas aisladas del cierre MVP mientras no exista autorización y gate fiscal explícito.

## 9. Microsoft 365 / SharePoint / Power Automate

- SharePoint es capa documental y de evidencias; no autoridad transaccional.
- Wix/Graph es el writer operativo de SharePoint.
- Power Automate se limita a alertas y conciliación.
- La arquitectura vigente conserva flags de sincronización cerrados; el corte anterior documenta `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `EXECUTION_TRACES_SYNC_ENABLED=false`.
- Última evidencia documental de 2026-12-26: lectura delegada de rutas/ACL; preflight app-only desde Wix, upload/read-back/hash y sincronización operativa no demostrados.
- Issue #173 mantiene pendiente ACL y upload/read-back Graph de anotaciones QA.
- No activar escritores, uploads, flujos ni automatizaciones en esta consolidación.

## 10. Incidencias abiertas relevantes

La consulta devolvió 29 issues abiertas. Priorización orientativa, sin cerrar ni reetiquetar issues:

| Prioridad | Issue | Bloqueo |
|---|---:|---|
| P0 | #1212 | Entorno no productivo válido para checkout Wix Bookings. |
| P0 | #1210 | Ciclo de vida nativo F2 después del pago único F1. |
| P0 | #1204 | Expiración Cart V2 y carreras de pago tardío. |
| P0 | #520 | Clasificar y contener automatizaciones Wix con efectos externos potenciales antes de E2E. |
| P0 | #525 | Serialización/CAS de CajaActual y concurrencia Runtime. |
| P0 | #290 | Claims atómicos de webhooks antes de efectos secundarios. |
| P0 | #416 | Compensaciones fiscales históricas y singleton de caja. |
| P0 | #415 / #441 | Integridad fiscal CMS/webhook y recuperación histórica. |
| P1 | #1616 | RBAC TPV en Wix Runtime. |
| P1 | #523 | Reconciliación de CitasF2 con cancelaciones nativas. |
| P1 | #173 | ACL, upload/read-back Graph y evidencia SharePoint. |
| P1 | #210 | Protección de main y required checks. |
| P1 | #1792 | Rectificaciones AEAT y fallo Runtime del calendario simple. |
| P1 | #164 / #162 / #159 | Seguridad de widget, recuperación de reprogramación y emisión idempotente de tokens. |

Las issues contienen evidencia fechada y algunas descripciones antiguas; antes de ejecutar una tarea se debe revalidar el código y tenant actual. No tomar automáticamente el texto de una issue como estado vivo.

## 11. Riesgos de gobierno y mantenimiento

1. **Protección de main:** el endpoint de ramas informa `protected=false`; el detalle de protección no fue accesible (403). Issue #210 abierta. Recomendación P0: activar protección y required checks mediante el propietario/admin; no se ha cambiado.
2. **Drift documental:** README y STATE-NOW no reflejan el último GetSiteContext/HEAD. Corregir la cabecera y mantener los snapshots como históricos.
3. **Ramas acumuladas:** numerosas ramas antiguas sin PR abierta. Inventariar relaciones con PR/issues antes de eliminar; no ejecutar borrado masivo.
4. **CI vs Runtime:** CI verde no acredita despliegue ni persistencia en Wix.
5. **Jobs:** 18 jobs están declarados en el repositorio; ninguno se considera activo en Runtime por inferencia.
6. **Fiscal:** separar el backlog AEAT de la entrega comercial y no desbloquear writers por cerrar issues técnicas.

## 12. Plan de cierre recomendado

**P0 — seguridad y entorno**
1. Configurar protección de `main` y required checks; verificarlo con lectura posterior.
2. Obtener un entorno Wix Bookings no productivo soportado, aislado de CMS LIVE y con contención probada de pagos/notificaciones/automatizaciones.
3. Revalidar Wix Automations, permisos y estado Runtime antes de cualquier E2E.

**P0 — integridad de reservas**
4. Sincronizar el backend integrado tras autorización específica.
5. Verificar que `reconcileCompletedBookingCompensations` está cargado y no se ejecuta en LIVE de forma no controlada.
6. Reconciliar las cinco transacciones con lectura nativa y CMS; conservar `REPAIR_REQUIRED` ante ambigüedad.

**P0/P1 — TPV y capa externa**
7. Probar RBAC por identidades reales de test, CajaActual concurrente, ledger, X/Z y read-back en entorno aislado.
8. Validar SharePoint app-only, ACL, upload/read-back y hash con datos sintéticos allowlisted; Power Automate permanece limitado a alertas/conciliación.

**P1/P2 — higiene**
9. Reconciliar las 29 issues, cerrar únicamente con criterios y evidencia, y agrupar backlog por dependencia.
10. Auditar ramas antiguas y retirar solo las demostrablemente huérfanas.
11. Mantener dossier, STATE-NOW, README y matriz de trazabilidad sincronizados con cada SHA.

## 13. Cambios realizados por esta consolidación

Esta rama contiene solo documentación:
- Nuevo dossier `docs/DOSSIER-ESTADO-ACTUAL-REPOSITORIO-2026-12-28.md`.
- Actualización de cabecera canónica de `docs/STATE-NOW.md`.
- Corrección de estado de release/entorno en `README.md`.
- Enlace desde `docs/INDEX.md`.
- Corrección de saltos de línea literales defectuosos en la auditoría de compensación dual.

No se modifica código, configuración, jobs, secretos, permisos, Wix CMS, reservas, pagos, SharePoint ni AEAT. La rama debe validarse en CI y someterse a revisión; no se fusiona ni publica automáticamente.

## 14. Evidencias principales

- GitHub HEAD: https://github.com/nachoortegazgz/marianmadridz/commit/861906c22d179bfeca5ba072e65d241892ed5b26
- Backend quality gates #10971: https://github.com/nachoortegazgz/marianmadridz/actions/runs/52207117144
- Documentation quality #4209: https://github.com/nachoortegazgz/marianmadridz/actions/runs/52205316883
- PR #1847: https://github.com/nachoortegazgz/marianmadridz/pull/1847
- PR #1848: https://github.com/nachoortegazgz/marianmadridz/pull/1848
- PR #1849: https://github.com/nachoortegazgz/marianmadridz/pull/1849
- Wix GetSiteContext: lectura realizada el 2026-12-28; estado Published, Editor clásico y Velo habilitado.
