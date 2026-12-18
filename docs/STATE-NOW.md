> **Revalidación de estado y Runtime — 17-12-2026, supersede los cortes anteriores de esta fecha.** `main` = `d34dafd874b0b9861b6fcea5d9a32612cc0de35f`. PR #1463 sigue abierta en Draft, con 35 archivos respecto a main y sin divergencia de base; los checks del HEAD actual están en curso. Los checks SUCCESS de HEADs anteriores no acreditan el HEAD actual. Main push: Backend quality gates y Gitleaks full-history scan: SUCCESS. El dominio público acredita publicación previa; GetSiteContext indica que la revisión actual del editor está Draft. No se ha verificado una revisión Test Site activa ni su exposición. Wix Data API read-only: RawSourceOutbox revisión 19, 35 campos, 0 filas; permisos nativos insert/update/remove/read=ADMIN; serialized encrypted+immutable, payload es OBJECT sin cifrar (solo puntero/checksum). CitasF2 revisión 61: 20 filas/20 bookingIds únicos; bookingStatus=17 CONFIRMED, 3 PENDING; paymentStatus=17 NOT_PAID, 1 EXEMPT, 2 PENDING_LEDGER; recordNature=3 PRUEBA y 17 sin valor; 0 meta.nativeStatusReconciliation. Bookings Reader V2: 20/20 IDs encontrados, 20 CANCELED; paymentStatus nativo=14 NOT_PAID, 1 EXEMPT, 2 PAID, 3 UNDEFINED. Divergencia de estado=20/20; divergencia de pago=5 filas. No se leyeron contactos, órdenes ni transacciones; no se modificó CMS ni se ejecutó el cron. La respuesta Bookings V2 solo expone createdDate/updatedDate, no una fecha de cancelación autoritativa; updatedDate no debe etiquetarse como cancellation timestamp. Issue #523 permanece P1 abierta. PR #1473, #1468, #1464 y #1472 fusionadas; PR #1467 cerrada sin merge. El script de retirada de Documentos está integrado, pero no ejecutado; la biblioteca sigue presente vacía. Se mantienen `RAW_SOURCE_CAPTURE_MODE=disabled`, `EXTERNAL_INTEGRATION_READ_ONLY=true`, AEAT/TPV/caja/escritura externa cerrados y RELEASE NO-GO. La PR #1463 no se fusiona hasta verificar publicación previa, aislamiento CMS y un Test Site apto para la prueba. En Wix Editor los backend events no se disparan en Preview; Test Site requiere publicación previa y comparte la base CMS con la revisión publicada. Los scheduled jobs solo corren en la revisión publicada. CI offline no acredita Runtime.

---

> **Revalidación conectada posterior — 17-12-2026.** Informe completo: [LIVE-READBACK-WIX-SHAREPOINT-AUTOMATIONS](audits/2026-12-17-LIVE-READBACK-WIX-SHAREPOINT-AUTOMATIONS.md). Wix CMS: 45 colecciones; RawSourceOutbox=0 (revision 19; serialized encrypted=true/immutable=true; payload unencrypted pointer), CitasF2=20 (17 CONFIRMED y 3 PENDING en CMS frente a 20/20 CANCELED en Bookings Reader V2; dos nativos PAID, 0 markers BOOKING_CANCELED y 0 meta.nativeStatusReconciliation; issue #523 abierta), CajaActual=1, MovimientosCaja=1, RegistrosHorariosStaff=0, HistoricoCierresZ=1, ServiciosCatalogo=95; PaquetesGestoria no existe como colección. SharePoint: las ocho raíces canónicas existen en MarianMadrid_RegistroFiscal. La biblioteca Documentos permanece en el sitio, pero se eliminó su única carpeta duplicada vacía y el read-back posterior de su raíz devuelve 0 elementos; el conector no permite eliminar la biblioteca. PR #1473 integra un script PnP de reciclaje con preflight de vacío y confirmación de dependencias/retención; no se ha ejecutado y requiere admin. Las cuatro listas técnicas conservan cinco filas sintéticas (Events=1, Reconciliation=2, DeadLetter=1, Health=1). Wix Automations: 161/161 IDs consultados por Get; siete ACTIVE, todas PREINSTALLED y bloqueadas por la aplicación; Configuración de control laboral está INACTIVE. No se modificaron automations, colecciones, ACL, secretos ni conexiones. Gates RAW disabled / EXTERNAL read-only / RELEASE NO-GO permanecen.

---

> **CORTE CONSOLIDADO — 17-12-2026 20:16 CET.** Estado de referencia comprobado sobre el código de la rama en `5e5a580426e164859899b31b7bac52e3d58b2ef7`; la actualización documental de este corte generará un nuevo commit, por lo que este SHA identifica la base comprobada, no el nuevo HEAD. PR #1463 sigue abierta en Draft, sin merge; comparación contra `main`: 98 commits ahead, 0 behind, 32 archivos modificados. `main` no se ha modificado. Los cuatro workflows de ese SHA terminaron SUCCESS: Backend offline quality gates (Layer 1, Layer 2, suite completa, P0, SDK Cart/Transactions/TPV y ESLint), Documentation quality, SharePoint PowerShell syntax y Secret scanning. `npm audit` y la carga del informe figuran SKIPPED en `pull_request`. Wix GetSiteContext confirma el sitio Marian Madrid en Draft; no existe ejecución Wix Preview `workflow_dispatch` acreditada ni read-back que pruebe que el SHA de la rama esté sincronizado en el Editor. **Lectura Graph delegada de las cuatro listas técnicas (17-12):** Events=1, Reconciliation=2, DeadLetter=1, Health=1; total 5 filas sintéticas conservadas. PA-01 registra `OBSERVED` / `PATH_PERIOD_UNVERIFIED`; PA-02 `SHAREPOINT_OBSERVATION_ONLY` sin evidencia Wix; PA-03 `INCOMPLETE_EVIDENCE` / `HASH_NOT_VERIFIABLE_NO_BYTES_READ`; PA-04 `OPEN` / `SIMULATED_503`, RetryCount=0; PA-05 `WARNING`, contadores sintéticos 1/1/1. Esto acredita lectura delegada de esas filas, no acceso app-only de Wix ni reconciliación real. PA-01..PA-05 están en Started con trigger manual Request/Button; 10 ejecuciones previas Succeeded, 5 inserciones + 5 replays secuenciales; no hay triggers automáticos ni deduplicación concurrente acreditada. Los 17 jobs solo están declarados y cubiertos por paridad offline; instalación/ejecución Runtime no verificada. Se mantienen `RAW_SOURCE_CAPTURE_MODE=disabled`, `EXTERNAL_INTEGRATION_READ_ONLY=true`, sin publicación ni escrituras comerciales/fiscales/externas, RELEASE NO-GO. **No fusionar:** falta Wix Preview E2E autenticado read-only, sincronización SHA/read-back, y cierre de ACL/índices/app-only/Graph. Las afirmaciones históricas inferiores sobre listas vacías o PA inexistentes quedan supersedidas por este corte.

---


# Estado vigente — 17/12/2026

> **Addendum de supersedencia del estado anterior.** Las referencias históricas posteriores a #1446 que indiquen ausencia de las listas MM_Integration*, flujos antiguos, endpoint PA-02 o sincronización de HTML quedan supersedidas por el estado verificado que sigue.

## Estado actual consolidado — PR #1449 a #1451

- Repositorio: `nachoortegazgz/marianmadridz`; rama `main`.
- PR #1452 (micro-PR 2B) integrada mediante squash-merge en `2157a03cbc764b612e6c2c0c302ec9692a9d443a` (baseline de implementación consolidada; este addendum posterior solo actualiza el estado documental).
- PR #1449 integrada en `b0e6df2a9d28ab6b632e0431819bc44c03a35414`.
- PR #1450 integrada en `34082267d2a89730b5c932403e014c37ca7b9a90`.
  - Backend offline quality gates #50030249409: SUCCESS.
  - Secret scanning #50030249379: SUCCESS.
  - SharePoint PowerShell syntax #50030249331: SUCCESS.
- PR #1451 (PA-02 + ciclo RAW Bookings) integrada en `fff9df85d4fb6736b52e781deddd8e5227359770`.
  - Backend offline quality gates #50031515000: SUCCESS.
  - Documentation quality #50031515002: SUCCESS.
  - Secret scanning #50031515048: SUCCESS.
  - Layer 1, Layer 2, suite offline completa, tests P0 modificados y ESLint: SUCCESS.
- Las cuatro listas técnicas `MM_IntegrationEvents`, `MM_IntegrationReconciliation`, `MM_IntegrationDeadLetter` y `MM_IntegrationHealth` existen en `MarianMadridCumplimiento`, están alineadas con `docs/power-automate/SCHEMAS.md` y tienen herencia de permisos rota.
- El usuario confirmó la eliminación de todos los flujos antiguos de Power Automate del entorno `marianmadrid (default)`; el nuevo diseño parte de cero.
- Los cinco archivos `#html*.txt` de `main` están actualizados en Wix Editor y permanecen en `Draft`. No se ha publicado el sitio.
- `Define-SharePointRoles.ps1` y `Provision-SharePointMonthlyPartitions.ps1` están preparados para ejecución local del operador. No se afirma que se hayan ejecutado ni que sus ACL/particiones hayan quedado aplicadas.
- PR #1452 (micro-PR 2B) integrada en `2157a03cbc764b612e6c2c0c302ec9692a9d443a`; retiró la clave legacy `SECRETS.FISCAL_NIF_EMISOR` del mapa, corrigió comentarios obsoletos y actualizó el estado operativo. CI: Backend offline #50032136635 SUCCESS; Gitleaks #50032136552 SUCCESS; Markdown local links #50032136568 SUCCESS (el run push #50032099672 también SUCCESS).

## PA-02 y Bookings RAW — estado de código

- Existe `src/backend/http-functions.js::get_rawSourceReconcile`, GET-only y versionado. El token `MM_RAW_RECONCILE_API_TOKEN` se lee en backend mediante Secrets Manager y se compara con `timingSafeEqual`.
- El endpoint consulta `RawSourceOutbox` con lectura fuerte, paginación limitada a 100 y filtros `eventKey`, `domain` y `after`. Combina eventos con recibos append-only y devuelve únicamente metadatos técnicos permitidos.
- `events.js` conecta cancelación y reprogramación Bookings V2 tras éxito de la proyección y del marcador, omitiendo replays/revisiones obsoletas. La captura RAW es best-effort y no altera el resultado comercial.
- El código está integrado en GitHub; **no** se ha provisionado el token, sincronizado en Wix Runtime ni publicado. PA-02 no debe declarar conciliación real hasta completar ese despliegue y la prueba autenticada.
- No se conecta un productor de facturas RAW desde AEAT. `tpvVentas.web.js` conserva su llamada existente a `aeatTpvEmission`, cuyo gate fiscal permanece cerrado; no se modifican `src/backend/aeat*.js`.
- Los productores de `inventory` y `documents` quedan diferidos fuera de MVP v1.

## SharePoint / Power Automate — estado de operador

- Las cuatro listas técnicas y los flujos antiguos se encuentran en el estado confirmado arriba; los flujos nuevos aún requieren inventario/diseño, conexiones y ejecución controlada.
- `Define-SharePointRoles.ps1` cubre raíz de biblioteca y carpetas 01, 02, 03, 04, 06 y 08; incluye versionado 500 y `NoCrawl=true`. Requiere PowerShell 7, PnP.PowerShell, autenticación interactiva y parámetros del operador. Ejecutar primero sin `-Apply`; la aplicación de ACL requiere autorización y read-back.
- `Provision-SharePointMonthlyPartitions.ps1` ofrece `-Mode Audit | Apply`, PowerShell 5.1/7 y Graph; rutas mensuales alineadas con `sharePointGraph.js::isAllowedRawFolderPath`, sin `_QA_SINTETICO`. Ejecutar primero `Audit`; `Apply` requiere consentimiento y revisión del operador.
- La existencia de scripts no acredita ACL efectiva, permisos app-only, particiones creadas ni round-trip SharePoint.

## Limpieza de referencias legacy — decisión verificada

- Se retiró `SECRETS.FISCAL_NIF_EMISOR` de `mmSecrets.js`: la búsqueda global de código activo no encontró consumidores de esa clave. No se elimina el secreto externo de Wix Secrets Manager; su retirada allí requiere comprobar dependencias externas.
- Se conserva `SECRETS.FISCAL_KEY`: sigue consumido por `securityEngine.js` y `horario.web.js`.
- Se conserva `isCajero` / `LEGACY_CASHIER_ROLES`: `security.web.js` lo consume para el DTO informativo de ZONA MARIAN. No es guard de TPV v3.
- Se conserva la comprobación de `MapaStaff` en `systemHealthCheck`: la colección mantiene mapeos de personal y proyecciones fiscales/operativas. Se corrigió el comentario que la describía erróneamente como autorización TPV.
- `src/backend/aeat*.js` y `services/aeat_validator/` permanecen intactos.

## Invariantes de seguridad vigentes

```text
RAW_SOURCE_CAPTURE_MODE = "disabled"
EXTERNAL_INTEGRATION_READ_ONLY = true
RELEASE = NO-GO
```

También permanecen cerrados los escritores AEAT/TPV fiscal, legacy de caja y fichaje. El estado Draft de Wix se mantiene; CI verde no autoriza publicación ni habilitación de efectos externos.

---


## Baseline funcional histórica verificada

- **Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220` (referencia histórica de aceptación funcional; no sustituye al HEAD actual ni acredita pruebas online).

## Baseline GitHub verificada

- Repositorio: `nachoortegazgz/marianmadridz`.
- Rama: `main`.
- HEAD base al inicio de la reconciliación: `a211a5e939664298af9534729c16fc14ddf5478b` (antes de PR #1433).  
- Última consolidación documental: PR #1433, merge `7cd28203de5a738b190ca61e0b6d86d8e72edccf`.
- Último commit: merge de PR #1432, `docs: add master knowledge base SSOT`.
- Runs `push` asociados a este SHA:
  - Backend offline quality gates #8689: **SUCCESS**.
  - Documentation quality #1484: **SUCCESS**.
  - Secret scanning #7942: **SUCCESS**.
- PR abiertas: **0**.
- Issues abiertos: **30**. Se mantienen abiertos porque los criterios pendientes incluyen aceptación Wix Runtime, evidencia M365, fiscal, seguridad o conciliación. No cerrar por CI/documentación únicamente.

## Invariantes de seguridad

Verificados en `src/backend/internalConfig.js`:

- `RAW_SOURCE_CAPTURE_MODE = "disabled"`.
- `EXTERNAL_INTEGRATION_READ_ONLY = true`.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`; entorno permitido `TEST_EXTERNAL`.
- `AEAT_TPV_FISCAL_WRITES_ENABLED = false`.
- `LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false`.
- `CMS_DRAFT_MAINTENANCE_ENABLED = true`, limitado por allowlist de colecciones propias. La bandera no demuestra que el sitio siga en Draft; deshabilitar y verificar antes de publicar.
- `RELEASE: NO-GO`.

No activar captura RAW, entrega Graph, escritores fiscales, fichaje, notificaciones, automatizaciones externas ni publicación Wix por superar CI.

## Fase 1 — Core, CMS y TPV

El modelo de caja mantiene la misma colección física `MovimientosCaja`; No hay dos colecciones físicas ni una caja unificada. La implementación y los contratos offline integrados en main tienen CI verde. La política CMS Draft es allowlisted y no habilita colecciones Wix Apps ni acceso anónimo. La validación Wix Runtime, sincronización real Velo y comprobación de Draft siguen pendientes. No confundir éxito offline con aceptación runtime.

## Fase 2 — Wix Preview / Runtime

Pendiente:
- Confirmar estado Draft/Preview actual y SHA sincronizado en Velo.
- Ejecutar recorridos autenticados read-only para reservas simple/dual y TPV.
- Completar Playwright autenticado, sin crear reservas comerciales, pagos, reembolsos, borrados ni notificaciones externas.
- Validar lifecycle nativo F2, Cart V2, expiración y pago tardío en un entorno Bookings no productivo soportado.
- No afirmar runtime PASS con mocks/fixtures.

## Fase 3 — Microsoft 365 / SharePoint

- Sitio y biblioteca canónicos: `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal`.
- Lectura Graph GET-only del 17/12/2026 confirmó las ocho raíces funcionales; el usuario confirmó la eliminación física de las carpetas QA y la lectura de raíz no devolvió `_QA_SINTETICO`. No recrear QA ni usar `Documents`.
- El subárbol RAW operativo está en `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` con ocho dominios; la ruta de inventario está en `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente`.
- La ruta laboral física observada es `07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales`. El router se alinea para generar `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM`; la carpeta hermana `01_Fuentes_Atomicas_Raw` no es destino laboral.
- La matriz Wix→SharePoint enumera 16 colecciones NATIVE y 756 campos físicos en `docs/audits/WIX-SHAREPOINT-FIELD-MAP-2026-12-17.json`. La correspondencia de campos es al envelope/artefacto, no una columna por campo CMS. WIX_APP sigue sujeto a APIs/eventos autoritativos y minimización.
- No se ha certificado ACL efectiva por dominio ni grant Graph app-only `Sites.Selected`; el árbol de carpetas no equivale a autorización de escritura.
- Power Automate: el corte de inventario de las 19:05 registró 0 flows antes de la ejecución sintética posterior. El addendum PA-01..PA-05 de 20:16 documenta cinco flows manuales en Started y diez ejecuciones sintéticas Succeeded (cinco inserciones y cinco replays secuenciales deduplicados). Read-back SharePoint posterior conserva 1 fila en Events, 2 en Reconciliation, 1 en DeadLetter y 1 en Health. No hay triggers automáticos ni deduplicación concurrente acreditada. La sesión actual revalidó esas cinco filas, pero no dispone de administración Power Automate para revalidar definiciones, propietarios o run history; los flows permanecen limitados a harness manual y no deben activarse automáticamente.
- Round-trip Wix→Graph→SharePoint, create-only y read-back SHA-256 siguen pendientes. No provisionar carpetas desde eventos sin gate explícito.

Mantener captura RAW deshabilitada, integración externa read-only y escritores fiscales/laborales/comerciales bloqueados.

## AEAT / fiscalidad

El núcleo AEAT no se declara certificado. Producción no aprobada; writers fiscales deshabilitados. Siguen pendientes validaciones oficiales de esquemas/firmas/QR, pruebas externas, runtime y aprobación profesional. No alterar históricos ni realizar escrituras fiscales reales.

## Issues y cierre

Los 30 issues abiertos siguen representando criterios no acreditados. Los cierres requieren evidencia por issue: tests, runtime, read-back, aprobación de negocio o prueba de tenant según el caso. No borrar issues ni cerrar por antigüedad, documentación o CI.

## Dictamen

**Repositorio:** PR #1463 abierta en draft sobre rama fix/raw-source-e2e-contracts-20261217; main sin modificar. Head 19b8963c6dc93aacf98662e5687d3216b554ace2; backend offline (193 suites/1.615 tests), PowerShell syntax, documentación y secret scanning: SUCCESS. npm audit se omite deliberadamente en eventos pull_request y no se considera validado.  
**Integración Wix Runtime/M365/AEAT:** aceptación incompleta.  
**Release:** **NO-GO**. Release comercial permanece **NO-GO**. Mantener fail-closed y no habilitar escrituras comerciales, fiscales o externas.


## Power Automate — catálogo normativo vigente (17-12-2026)

- La única especificación implementable PA-01..PA-05 está en [POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md, sección 12](architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md).
- Los diseños anteriores de recepción HTTP, escritura de archivos por PA, precreación QA, correo de proveedores, Cierre Z/PA-02B y evidencia laboral quedan retirados de este catálogo.
- Inventario administrativo conectado del entorno Default: 0 flows visibles. No hay definiciones actuales que inspeccionar o ejecutar en ese entorno; los nombres históricos Wix Fiscal España, Gestor Wix Microsoft, FLUJO CIERRE Z DIARIO y FLUJO REGISTRO CONTA no aparecen en el inventario actual. No se infiere su eliminación fuera de ese entorno.


## Addendum — Power Automate / SharePoint live read-back (17-12-2026)

- PR #1443 dejó alineado el diseño PA-01..PA-05 con las rutas canónicas, pero no desplegó flows.
- Read-back Graph autenticado: sitio MarianMadridCumplimiento, biblioteca MarianMadrid_RegistroFiscal, ocho raíces funcionales presentes.
- Ocho carpetas terminales 01–08 bajo 08/01_Fuentes_Atomicas_Raw presentes; ninguna contiene particiones AAAA/MM.
- Inventario: 06/03_Fuentes_Atomicas_Raw/Movimientos_Fuente existe y está vacío.
- Laboral: 07/2026/Registros_Horarios_Mensuales existe y está vacío; no hay MM. 07/01_Fuentes_Atomicas_Raw es legacy vacío y no se usa.
- No existen listas MM_IntegrationEvents, MM_IntegrationReconciliation, MM_IntegrationDeadLetter ni MM_IntegrationHealth.
- Wix RawSourceOutbox count con consistentRead=true: 0. El código de outbox actual sigue filtrando synthetic-qa; endpoint GET-only para PA-02 no desplegado.
- Herramientas disponibles: Wix, SharePoint, GitHub y FlowStudio Power Automate. La lectura administrativa de entornos y flows funciona; el inventario actual del entorno Default devuelve 0 flows. update_live_flow permite crear, pero no se ha invocado.
- PA-01..PA-05 no están desplegados ni activos; el inventario admin devuelve 0 flows. Los nombres históricos no aparecen en el entorno Default. No se han creado/activado flujos nuevos; la conciliación end-to-end no está certificada.

Auditoría: docs/audits/2026-12-17-POWER-AUTOMATE-TENANT-AND-PHYSICAL-READBACK.md.

Mantener gates RAW/externos/fiscales/laborales cerrados y RELEASE NO-GO. No crear particiones, listas ni flows como workaround ni desplegar PA-01..PA-05 hasta cerrar esquema/ACL y aprobación.


## Addendum — auditoría ACL y captura RAW (17-12-2026)

- Nueva auditoría: [CAPA3-ACL-AND-RAW-GATES](audits/2026-12-17-CAPA3-ACL-AND-RAW-GATES.md), PR #1445.
- Lecturas Graph de permisos en elementos seleccionados: Integrantes aparece con `write` en 06 Inventario, sin asignación visible del grupo en 07 Laboral, y con `read` en 08 RAW. La raíz de biblioteca también mostró `write` para Integrantes. Es una instantánea de asignaciones, no una evaluación completa de permisos efectivos ni del principal app-only.
- El script `Define-SharePointRoles.ps1` prevé rol append-only en 06/08, pero el read-back actual no demuestra que se haya aplicado. No ejecutar `-Apply` sin inventario completo de herencia/ACL y plan aprobado.
- Búsqueda estática de callers: `writeRawSourceEventCore` solo se invoca desde el wrapper y tests; `dispatchRawSourceBestEffort` no está conectado a productores de eventos de negocio. Los diez dominios son rutas, no diez capturadores operativos.
- El writer/Outbox siguen limitados a `synthetic-qa`; el gate global read-only y captura disabled impiden reservas y entregas. No cambiar esos gates aisladamente.
- Pendiente P0: ACL completa + identidad/grant app-only; contrato y wiring revisado de productores por dominio. Pendiente P1: endpoint Wix autenticado GET-only para conciliación PA-02, particiones mensuales y controles de retención.
- No se modificaron permisos, secretos, carpetas, listas, flujos, CMS ni datos Wix. **RELEASE NO-GO**.


## Addendum — lectura CMS Wix en vivo (17-12-2026)

- Consulta GET de colecciones Wix: 45 colecciones.
- `RawSourceOutbox`: NATIVE, recuento 0, permisos de colección insert/update/remove/read = ADMIN.
- `AeatFiscalOutbox`: NATIVE, recuento 0, permisos de colección insert/update/remove/read = ADMIN.
- En `RawSourceOutbox`, `serialized` está marcado `encrypted=true`; `payload` es OBJECT no cifrado, pero el writer lo limita al puntero `{storageField:"serialized", contentChecksum}`. La suite offline prueba que no incluye el payload de negocio. Mantener esta restricción y revisar todos los escritores que puedan tocar el campo.
- Lectura exclusivamente GET y count; no se modificaron colecciones ni datos. Outbox vacío confirma ausencia de flujo de captura/entrega real.
- Auditoría ampliada en [2026-12-17-CAPA3-ACL-AND-RAW-GATES.md](audits/2026-12-17-CAPA3-ACL-AND-RAW-GATES.md). **RELEASE NO-GO**.


## Addendum — ACL SharePoint ampliada (17-12-2026)

- Read-back Graph de las ocho raíces: Integrantes = write en 01, 02, 03, 04 y 06; sin asignación visible en 05 y 07; read en 08.
- En 06, las carpetas 03_Fuentes_Atomicas_Raw, Actas_Ajuste_Recuento y Cierres_Inventario_Anual también devuelven write para Integrantes.
- Las ocho carpetas terminales RAW de 08 devuelven read para Integrantes.
- La carpeta laboral 07/2026/Registros_Horarios_Mensuales no devuelve asignación de Integrantes.
- El catálogo Graph de etiquetas de sensibilidad devolvió vacío. No equivale a auditoría de retención/DLP.
- Riesgo P0: el script Define-SharePointRoles.ps1 solo intenta endurecer 06 y 08; no cubre las raíces 01–04 ni la segregación de 07. No ejecutar -Apply sin matriz aprobada y auditoría PnP/CSOM de herencia/grupos anidados.
- Detalle y límites de la evidencia: [2026-12-17-CAPA3-ACL-AND-RAW-GATES.md](audits/2026-12-17-CAPA3-ACL-AND-RAW-GATES.md).


## Addendum — wiring parcial y corrección de captura eCommerce (17-12-2026)

- Se corrigió el alcance de la auditoría: hay productores conectados en events.js (eCommerce), bookingSaga.js (alta de saga), tpvVentas.web.js (venta confirmada), tpvCierres.web.js (cierre Z) y horario.web.js (fichajes). Esto no equivale a cobertura integral ni a Runtime E2E.
- PR #1446 integrada en main (merge commit 41a51514ba5566e2ff133bc7acbc004446c731f1): la captura de eventos eCommerce originales se adelanta antes del handler de negocio, sigue siendo best-effort, añade ORDER_CANCELED y captura todos los estados de ORDER_PAYMENT_STATUS_UPDATED con el ID/tipo original y fuente Orders.
- Refunds de Order Transactions siguen siendo snapshots derivados y separados del evento original.
- Siguen sin productores RAW equivalentes acreditados los dominios de facturas, inventario y documentos; faltan los eventos nativos del ciclo completo de Bookings.
- No se ha desplegado Wix ni se han habilitado gates. RawSourceOutbox continúa con 0 registros.
- La corrección y matriz de productores están en docs/audits/2026-12-17-CAPA3-ACL-AND-RAW-GATES.md. RELEASE NO-GO.


## Addendum — ventana de captura sintética (17-12-2026)

- Consulta CMS solo lectura de ControlOperativo con controlType=SYSTEM_FLAG, dedupeKey=RAW_SYNTHETIC_CAPTURE_WINDOW y status=ACTIVE: 0 registros.
- No hay autorización temporal activa para captura sintética local. El gate de código sigue RAW_SOURCE_CAPTURE_MODE=disabled y EXTERNAL_INTEGRATION_READ_ONLY=true.
- El resolver exige además secreto y hash válidos, actor autorizado y expiración de máximo 15 minutos. No se leyó ningún secreto ni se creó ventana.
- Evidencia incorporada a docs/audits/2026-12-17-CAPA3-ACL-AND-RAW-GATES.md. No se realizaron escrituras CMS.


## Validación CI de la captura eCommerce (PR #1446)

- PR #1446 integrada en main: merge commit 41a51514ba5566e2ff133bc7acbc004446c731f1.
- Documentation quality: SUCCESS, run 50004687431.
- Secret scanning / Gitleaks full-history: SUCCESS, run 50004687266.
- Backend offline quality gates: SUCCESS, run 50004687642. Layer 1, Layer 2, suite offline completa, tests P0 modificados, verificadores SDK eCommerce/transactions/TPV y ESLint: SUCCESS.
- npm audit y upload de informe: SKIPPED por las condiciones del workflow; no se atribuye PASS a ese gate.
- No se recibió un run de push post-merge asociado al merge commit. La validación demostrada es la de PR #1446 sobre el HEAD revisado.
- No se ejecutó Wix Runtime ni se desplegó código al sitio. Los gates y el estado RELEASE NO-GO permanecen.

## Addendum — cierre de sesión M365 / SharePoint / Power Automate (17-12-2026)

Informe detallado: [SESSION-CLOSEOUT-2026-12-17.md](audits/SESSION-CLOSEOUT-2026-12-17.md).

- Baseline actual verificada antes del cierre: main en 4d02179acb535cfaf77894af147b9b21b688b304; PR #1448 integrada; consulta de PR abiertas devolvió 0.
- Read-back SharePoint confirmó grants directos write para admin@marianmadrid.es y marian@marianmadrid.onmicrosoft.com en raíz de biblioteca, ocho carpetas funcionales y ocho carpetas RAW terminales. Esto no certifica ACL efectiva de todos los descendientes ni permisos app-only.
- Dos archivos probe (MM_QA_PERMISSION_PROBE_20261217.txt y MM_QA_PERMISSION_PROBE_PRIMARY_20261217.txt) siguen pendientes: el borrado devolvió 404 y el listado posterior los mostró presentes. No declarar limpieza completada.
- La enumeración recursiva recibió 429 con Retry-After 62; la auditoría de ACL de descendientes queda pendiente.
- Power Automate: cinco blueprints en repo; FlowStudio expone administración de entorno y flows. El inventario admin actual devuelve 0 flows. Las cuatro listas técnicas existen y están vacías; sus columnas/Choices se han leído dinámicamente, pero Indexed/EnforceUniqueValues y ACL por lista siguen sin verificar.
- Entorno objetivo confirmado: marianmadrid (default), Default-f1524d4e-8509-4e25-b280-dc69d338c1f5, Europe.
- Whenever MM · SharePoint QA bridge (read-only) permanece guardado, versión 1, sin publicar, sin ejecutar y con conexión SharePoint en setup-required. Error OAuth AADSTS70011 por mezcla de .default y scopes explícitos. Alternativa OneDrive descartada por scopes read-write excesivos.
- El usuario confirma que wix-marianmadrid-capa3-sync tiene secreto configurado; no se inspeccionó ni se leyó el valor y no hay cliente API Power Platform ejecutable en esta sesión.
- Gates preservados: RAW_SOURCE_CAPTURE_MODE=disabled, EXTERNAL_INTEGRATION_READ_ONLY=true, escritores comerciales/fiscales/laborales deshabilitados, RELEASE: NO-GO.
- Este addendum precisa las afirmaciones históricas: grants directos de usuario sí verificados en los elementos consultados, pero no equivalen a ACL recursiva, permiso app-only ni autorización de producción.


## Addendum — read-back vivo Wix / SharePoint y reservas duales (17-12-2026)

Corte de verificación conectado, sin escrituras en Wix ni SharePoint. El repositorio de este addendum parte de `3a74bb27e9b0a31e26393ad5f0b875554adad107`; los resultados de servicios/CMS proceden de consultas Wix API consistentes.

### SharePoint — MarianMadrid_RegistroFiscal

- Las cuatro listas `MM_IntegrationEvents`, `MM_IntegrationReconciliation`, `MM_IntegrationDeadLetter` y `MM_IntegrationHealth` existen, están alineadas 1:1 con `docs/power-automate/SCHEMAS.md`, tienen herencia rota y cada GET devolvió **0 elementos**.
- Las diez carpetas terminales del periodo `2026/12` están presentes y vacías: ocho dominios bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`, Inventario en `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente` y Laboral en `07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales/12`.
- Las diez rutas `2027/01` siguen pendientes. Crearlas únicamente con `scripts/m365/Provision-SharePointMonthlyPartitions.ps1 -Mode Apply`, que resuelve padres mediante Graph/DriveId. No usar el conector genérico de creación de carpetas sin selección explícita de biblioteca.
- Read-back de permisos: `Integrantes` conserva `write` en raíces 01, 02, 03, 04 y 06. No se acredita que el rol `Wix_AppendOnly_SinBorrado` esté aplicado ni que `NoCrawl=true` haya quedado configurado. No se modificaron ACLs.

### Wix — sitio Marian Madrid, Draft

- Secretos visibles por nombre: presentes los seis `MM_GRAPH_*` (`CLIENT_ID`, `CLIENT_SECRET`, `DRIVE_ID`, `FOLDER_PATH`, `SITE_ID`, `TENANT_ID`). Faltan `MM_FISCAL_ISSUER_CONFIG` y `MM_RAW_RECONCILE_API_TOKEN`. La auditoría no leyó valores.
- Bookings Staff: cuatro fichas conectadas a Members, estado `CONNECTED`; miembros `APPROVED` y `ACTIVE`: Marian, Nacho, Andrea y Alba. Nacho conserva `serviceProvider=false`.
- Páginas/rutas listadas por Wix: `/service-page`, `/booking-calendar`, `/reserva-online`, `/tpv` y `/zona-marian`. No aparece una página `/confirmacion-reserva`.
- El calendario presencial invoca `wixWindow.openLightbox("ConfirmacionReserva", ...)`. El controlador `src/pages/ConfirmacionReserva.q5vps.js` también intenta recuperar `bookingId` o `displayToken` desde la query cuando no recibe contexto de Lightbox. La API de páginas no enumera Lightboxes; por tanto, la existencia/estado del Lightbox no queda certificada por esta lectura.
- El checkout online no configura una URL de retorno propia: `src/backend/booking/bookingCore.js::createBookingCartCheckout` obtiene `cartV2.getCheckoutUrl(cartId)`; `src/pages/Calendario de reservas 2.q39h6.js` navega a la URL HTTPS devuelta. No hay `returnUrl` ni `successUrl` en ese contrato. La creación de `/confirmacion-reserva` en Wix Editor queda pendiente si se quiere ofrecer una página de retorno directa; no se debe asumir que Cart V2 redirige allí sin configurar/verificar el comportamiento de checkout Wix.
- `ServiciosCatalogo`: consulta consistente de 95 registros; 24 tienen `exposureDuration > 0` y `phase2Duration > 0`, y las 24 referencias `linkedPhases` resuelven a un registro F2 existente. Ejemplos verificados: Babylights (50/40/60 min), Terapia de Alisado Espejo Premium (45/20/55 min) y Coloración Raíces Perfectas (30/30/40 min), en orden F1/exposición/F2. Esto confirma la configuración dual CMS, no el E2E Runtime de reservas.

### Regresión fiscal — estado real del código

- En el SHA base `3a74bb27e9b0a31e26393ad5f0b875554adad107`, `secretAccess.js` ya asigna `tipoUsoPosibleMultiOT: raw.multiTaxpayerUse`; no existe el identificador erróneo `raw.multipleTaxpayerUse`. Por ello no se altera esa línea.
- La suite `fiscalIssuerSecrets.contract.test.mjs` no cubría ambos valores de entrada. La PR de seguimiento añade la regresión integrada: `true → S` y `false → N`, pasando por el booleano normalizado de `getFiscalIssuerConfig` y la conversión S/N de `eventLog.js`. El runner Layer 2 ya incluye esta suite.
- El sitio permanece Draft; ningún secreto se ha cargado y ningún flujo fiscal se ha habilitado.

### Invariantes

```text
RAW_SOURCE_CAPTURE_MODE = "disabled"
EXTERNAL_INTEGRATION_READ_ONLY = true
AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false
AEAT_TPV_FISCAL_WRITES_ENABLED = false
LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false
STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false
RELEASE = NO-GO
```


## Addendum — iteración 1: reserva dual F1→F2 y M365 read-only (17-12-2026)

### GitHub / reservas duales

- PR #1456 integrada mediante squash en `d0b6e5a5584135790f9d2d06be1ad8bba20790e6`; `main` re-leída después del merge y sin PR abiertas.
- Defecto P1 corregido en `src/backend/booking/bookingSaga.js`: una guarda rechazaba F2 con ambos límites ausentes antes de llegar al cálculo automático. Ahora se aceptan ambos límites ausentes (derivación server-side) o ambos presentes (validación), y se rechaza una entrada parcial.
- F2 derivada = fin F1 + `ServiciosCatalogo.exposureDuration`; fin F2 = inicio F2 + duración enlazada. La validación del gap exacto y de disponibilidad nativa permanece activa.
- Regresión offline `qa.dual-booking.writer.offline.test.mjs`: 7/7 PASS, incluidos F1-only, gap no coincidente y F2 parcial.
- CI PR SHA `ae046addd8c628e3771657e6e8941c7d52a6447b`: Layer 1 `55 suites / 721 PASS / 0 FAIL`; Layer 2 `63 suites / 555 PASS / 0 FAIL`; suite completa `191 suites / 1606 PASS / 0 FAIL`; SDK cart/transactions/TPV, ESLint, Gitleaks y Markdown local links SUCCESS.
- CI post-merge para SHA `d0b6e5a5584135790f9d2d06be1ad8bba20790e6`: Backend offline, Gitleaks y Documentation quality SUCCESS.
- Este resultado es offline/CI. No acredita Wix Editor Preview ni Bookings Runtime E2E.

### SharePoint — lectura Graph

- Se revalidaron las diez particiones físicas `2026/12`: ocho dominios operativos bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`, inventario bajo `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente` y laboral bajo `07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales/12`. Las diez existen y están vacías.
- La carpeta laboral `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw` existe como carpeta hermana, pero no es la ruta canónica del router; no se ha eliminado.
- Asignaciones Graph observadas en las ocho carpetas RAW terminales: grupo `Integrantes de la Marian Madrid - Archivo de Cumplimiento` (principalId 5) = `read`; propietarios = `owner`; `admin@marianmadrid.es` y `marian@marianmadrid.onmicrosoft.com` = `write`. El resumen de permisos no acredita ACL recursiva completa, herencia efectiva ni el grant app-only de Wix.
- En la partición de inventario se observa `Integrantes=write`; en la partición laboral 2026 no aparece una asignación de Integrantes. No se modificaron ACL, grupos, archivos, carpetas ni listas.
- Los listados de las particiones mensuales devuelven cero elementos. No se han creado carpetas 2027/01 ni se ha usado la biblioteca como zona de pruebas.
- Existen las cuatro listas MM_IntegrationEvents, MM_IntegrationReconciliation, MM_IntegrationDeadLetter y MM_IntegrationHealth; todas devuelven 0 filas. El esquema dinámico de SharePoint ha expuesto 15/9/11/10 columnas físicas, tipos, required y Choices. Title es el único campo required; las claves idempotentes aparecen opcionales. Indexed/EnforceUniqueValues y ACL por lista siguen sin verificarse. Result carece de cuatro estados previstos en el plan y Domain incluye el valor adicional rejected. FlowStudio permite inventario admin de flows (0), lectura y actualización; update_live_flow puede crear, pero no se ha usado para crear flujos.

### Estado de puertas

- Offline Gate A: PASS para el SHA de PR indicado.
- Wix Preview read-only Gate B: NOT RUN; GitHub connector no expone `workflow_dispatch` y no se dispone de navegador Preview en esta ejecución.
- Wix synthetic-write Gate C: NOT RUN; no crear reservas, cobros ni datos comerciales reales.
- M365 Gate D: GET-only parcial; inventario PA (0 flows), conexiones y estructura de listas re-leídos. ACL completa por lista, Sites.Selected app-only y round-trip Graph permanecen NOT VERIFIED.
- Mantener `RAW_SOURCE_CAPTURE_MODE=disabled`, `EXTERNAL_INTEGRATION_READ_ONLY=true`, escritores fiscales/comerciales/laborales cerrados y `RELEASE: NO-GO`.

## Addendum — revalidación conectada y corrección ACL (17-12-2026)

### SharePoint

- Las diez rutas canónicas 2026/12 existen y están vacías: ocho dominios RAW, Inventario y Laboral. 2027/01 no aparece en las raíces consultadas. No se crearon ni modificaron carpetas.
- Integrantes=write heredado en 06_Inventario_y_Stock; Integrantes=read en 08_Auditoria_y_Trazabilidad y subárbol RAW. Visitantes=read heredado en 06/Movimientos_Fuente; la membresía de ese grupo no se ha verificado. 05_Paquetes_Gestoria_Trimestral y 07_Laboral_RD8_2019 no muestran asignación de Integrantes; ambos tienen permisos directos write para las dos cuentas administrativas, además de enlaces existingAccess read devueltos por Graph.
- La rama PR #1463 corrige Define-SharePointRoles.ps1: lectura general solo en raíces operativas aprobadas; 05 y 07 son RestrictedRoots, requieren ACL única y quedan sin acceso para Integrantes. Si heredan permisos, -Apply falla sin romper herencia. No se ejecutó -Apply ni se alteraron ACL.
- Las tres conexiones SharePoint delegadas pasaron TestConnection HTTP 200. Dos muestran expirationTime anterior a la prueba, pero la autenticación funcionó; investigar discrepancia sin recrear conexiones.

### Wix

- RawSourceOutbox existe, revisión 19, 35 campos, NATIVE. serialized TEXT required, encrypted=true e immutable=true; payload OBJECT unencrypted guarda solo el puntero/checksum. Permisos configurados read/insert/update/remove=ADMIN. CountDataItems fuertemente consistente=0. ListIndexes devuelve solo _createdDate y _id SYSTEM; la idempotencia se apoya en _id determinista raw_<SHA256(eventKey)> + insertOrRead, no en unique(eventKey), porque el receipt comparte eventKey. Runtime concurrente pendiente.
- La lectura de configuración no acredita productor runtime ni entrega Graph. RAW_SOURCE_CAPTURE_MODE permanece disabled y EXTERNAL_INTEGRATION_READ_ONLY=true.

### Gates pendientes

- App-only Sites.Selected del principal Wix y MM_RAW_RECONCILE_API_TOKEN no verificados funcionalmente.
- Columnas, tipos y Choices de las cuatro MM_Integration* verificados; Indexed/EnforceUniqueValues y ACL efectiva por lista siguen NOT VERIFIED. Corregir Choice Result y decidir Domain=rejected antes de despliegue.
- PA-01..PA-05 no desplegados; el entorno Default muestra 0 flows.
- Diseño de backfill histórico documentado; implementación y ejecución pendientes. Wix Runtime, entrega Graph create-only, read-back SHA-256 y reconciliación end-to-end pendientes.
- Mantener Release NO-GO; no sincronizar el branch con Wix ni activar writers.
## Power Automate — actualización tenant E2E 2026-12-17 18:55 CET

- PA-01..PA-05 ya están creados y editables en Default. IDs y pruebas: [auditoría E2E sintética](audits/2026-12-17-POWER-AUTOMATE-PA01-PA05-SYNTHETIC-E2E.md).
- Los cinco flows están Started con trigger manual Request/Button únicamente; sin Recurrence ni suscripción automática de SharePoint. No confundir Started con ingestión automática activa.
- La conexión SharePoint delegada `shared-sharepointonl-31f6443f-2ab9-41f5-ba3e-899f647339c7` ejecutó lecturas y escrituras en las listas técnicas. No acredita Sites.Selected app-only de Wix.
- E2E sintético: PA-01 insertó 1 observación en MM_IntegrationEvents; PA-02 y PA-03 insertaron 2 observaciones en MM_IntegrationReconciliation; PA-04 insertó 1 dead-letter; PA-05 insertó 1 health. Todos los títulos llevan [SIMULACRO E2E SIM-PA-20261217-01].
- Reejecución duplicada en los cinco flows: Succeeded; se encontró la clave existente, la acción de escritura se omitió y se devolvió DUPLICATE. Prueba de deduplicación secuencial, no de concurrencia.
- Corrección real durante despliegue: PA-05 rechazó item/FlowName/Value porque la columna FlowName es texto; se corrigió a item/FlowName tras leer el esquema dinámico. Se volvió a crear y probar con éxito.
- PA-01 sigue harness manual y acepta routeStatus desde su payload; no validar rutas automáticamente ni cambiar al trigger de biblioteca hasta implementar allowlist y reglas de path. PA-02 no accede a Wix Outbox; PA-03 no calcula SHA-256; PA-04 no reintenta; PA-05 aún recibe contadores por payload.
- Las claves idempotentes siguen opcionales y no hay índice único acreditado. Read-before-write no protege contra carrera concurrente; no activar procesamiento paralelo.
- Los registros sintéticos permanecen en las listas como evidencia; no eliminarlos automáticamente.
- Estado de salida: base PA editable creada y pruebas sintéticas limitadas satisfactorias; integración automática, app-only Graph, ACL/índices, endpoint Wix GET-only y trigger real pendientes. RELEASE NO-GO, RAW_SOURCE_CAPTURE_MODE=disabled y EXTERNAL_INTEGRATION_READ_ONLY=true.
