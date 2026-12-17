> **CORTE CONSOLIDADO — 17-12-2026 20:16 CET.** Estado de referencia comprobado sobre el código de la rama en `5e5a580426e164859899b31b7bac52e3d58b2ef7`; la actualización documental de este corte generará un nuevo commit, por lo que este SHA identifica la base comprobada, no el nuevo HEAD. PR #1463 sigue abierta en Draft, sin merge; comparación contra `main`: 98 commits ahead, 0 behind, 32 archivos modificados. `main` no se ha modificado. Los cuatro workflows de ese SHA terminaron SUCCESS: Backend offline quality gates (Layer 1, Layer 2, suite completa, P0, SDK Cart/Transactions/TPV y ESLint), Documentation quality, SharePoint PowerShell syntax y Secret scanning. `npm audit` y la carga del informe figuran SKIPPED en `pull_request`. Wix GetSiteContext confirma el sitio Marian Madrid en Draft; no existe ejecución Wix Preview `workflow_dispatch` acreditada ni read-back que pruebe que el SHA de la rama esté sincronizado en el Editor. **Lectura Graph delegada de las cuatro listas técnicas (17-12):** Events=1, Reconciliation=2, DeadLetter=1, Health=1; total 5 filas sintéticas conservadas. PA-01 registra `OBSERVED` / `PATH_PERIOD_UNVERIFIED`; PA-02 `SHAREPOINT_OBSERVATION_ONLY` sin evidencia Wix; PA-03 `INCOMPLETE_EVIDENCE` / `HASH_NOT_VERIFIABLE_NO_BYTES_READ`; PA-04 `OPEN` / `SIMULATED_503`, RetryCount=0; PA-05 `WARNING`, contadores sintéticos 1/1/1. Esto acredita lectura delegada de esas filas, no acceso app-only de Wix ni reconciliación real. PA-01..PA-05 están en Started con trigger manual Request/Button; 10 ejecuciones previas Succeeded, 5 inserciones + 5 replays secuenciales; no hay triggers automáticos ni deduplicación concurrente acreditada. Los 17 jobs solo están declarados y cubiertos por paridad offline; instalación/ejecución Runtime no verificada. Se mantienen `RAW_SOURCE_CAPTURE_MODE=disabled`, `EXTERNAL_INTEGRATION_READ_ONLY=true`, sin publicación ni escrituras comerciales/fiscales/externas, RELEASE NO-GO. **No fusionar:** falta Wix Preview E2E autenticado read-only, sincronización SHA/read-back, y cierre de ACL/índices/app-only/Graph. Las afirmaciones históricas inferiores sobre listas vacías o PA inexistentes quedan supersedidas por este corte.

---


# Checklist de despliegue MVP — operador

**Corte de referencia:** 17/12/2026. Main consolidada mediante PR #1433; baseline técnica previa `a211a5e939664298af9534729c16fc14ddf5478b`.  
**CI:** Backend offline, Documentation y Secret scanning SUCCESS en la baseline; repetir/consultar los runs del SHA que se vaya a probar.  
**Release:** **NO-GO** para publicación/producción. Esta lista cubre únicamente la ejecución controlada pendiente.

## 1. Wix Editor / Preview / Runtime

- [ ] Sincronizar Velo desde el SHA aprobado para la ventana de pruebas y verificar read-back de los archivos; registrar ese SHA en la evidencia.
- [ ] Confirmar en Wix que el sitio sigue en Draft; no publicar.
- [ ] Ejecutar pruebas autenticadas de CMS/identidad y Playwright read-only para reservas simple/dual y TPV; no crear/cancelar reservas, cobrar, reembolsar ni disparar notificaciones.
- [ ] Guardar evidencia con SHA, identidad, trazas y confirmación de cero escrituras comerciales.
- [x] Los cinco archivos `#html*.txt` de `main` están sincronizados en Wix Editor y permanecen en `Draft` (confirmación del operador). Revalidar SHA/read-back antes de Preview; no publicar.

## 2. Microsoft 365 / SharePoint

- [x] Retirados el aprovisionador `Provision-MarianaMadridRawQaTree.ps1` y los workflows QA/preflight heredados: son no-op y no conectan a Graph ni crean carpetas.
- [x] Corregido `Define-SharePointRoles.ps1`: mantiene `Integrantes` en `Read`, retira `Contribute`/`Write`/`Edit` y el rol append-only heredado, incluye la raíz laboral 07 y conserva el read-back de versionado 500 y `NoCrawl=true`. El script no concede escritura a usuarios ni aplicaciones.
- [x] Creado `Provision-SharePointMonthlyPartitions.ps1` con `-Mode Audit | Apply`, PowerShell 5.1/7 y rutas canónicas de `sharePointGraph.js::isAllowedRawFolderPath` (sin `_QA_SINTETICO`).
- [ ] Operador: ejecutar primero `Define-SharePointRoles.ps1` sin `-Apply` (PLAN_ONLY) con `SiteUrl` y `ClientId` verificados; revisar el informe. Aplicar solo con aprobación expresa y comprobar ACL efectiva/herencia después.
- [ ] Operador: ejecutar `Provision-SharePointMonthlyPartitions.ps1 -Mode Audit` con tenant autorizado; revisar todas las rutas y periodos 2026/12 y 2027/01. Ejecutar `-Mode Apply` solo tras aprobación y read-back.
- [ ] Verificar grant app-only `Sites.Selected`, herencia efectiva, grupos anidados, versionado/retención y permisos de escritura por dominio. Los scripts no sustituyen esa auditoría.

## 3. Power Automate

- [x] Los flujos antiguos de Power Automate del entorno `marianmadrid (default)` han sido eliminados; el entorno parte de cero (confirmación del operador).
- [x] Las listas `MM_IntegrationEvents`, `MM_IntegrationReconciliation`, `MM_IntegrationDeadLetter` y `MM_IntegrationHealth` están creadas, alineadas con `docs/power-automate/SCHEMAS.md` y con herencia de permisos rota.
- [x] Crear PA-01..PA-05 como flujos manuales editables y ejecutar E2E sintético inicial + repetición deduplicada; evidencias y Flow IDs en `docs/audits/2026-12-17-POWER-AUTOMATE-PA01-PA05-SYNTHETIC-E2E.md`.
- [ ] Completar revisión de definición, allowlist de rutas canónicas, propietario, conexiones, retries, concurrencia, unicidad física e idempotencia antes de activar triggers automáticos.
- [ ] Verificar PA-01..PA-05 contra `POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md` v1.2: no `_QA_SINTETICO`, no creación de carpetas, no escrituras de archivos, laboral bajo `07/AAAA/Registros_Horarios_Mensuales/MM`.
- [x] Implementado en `main` el endpoint GET-only versionado `get_rawSourceReconcile`, autenticado por `MM_RAW_RECONCILE_API_TOKEN`, lectura fuerte y respuesta minimizada con join de recibos.
- [ ] Provisionar `MM_RAW_RECONCILE_API_TOKEN` en Wix Secrets Manager, sincronizar el backend en Wix Draft/Preview y probar 401/403, paginación, filtros, minimización y read-back autenticado. No publicar ni declarar conciliación Runtime hasta aprobación.
- [ ] Comprobar que las listas técnicas propuestas existen y tienen columnas/índices/permisos aprobados antes de permitir que PA escriba en ellas.

## 4. Fiscalidad / AEAT

- [x] `src/backend/aeat*.js` y `services/aeat_validator/` se mantienen intactos en las micro-PR #1449–#1451 y en esta limpieza.
- [x] `inventory` y `documents` quedan diferidos fuera de MVP v1. El llamador TPV existente conserva su llamada gated a `aeatTpvEmission`; no se incorpora un productor RAW de facturas ni se habilitan escrituras AEAT.

- [ ] Completar contraste oficial de XSD, algoritmo, firma, hash, QR, numeración y reglas SIF/Veri*Factu.
- [ ] Completar mapeo de campos obligatorios desde productores Wix reales y validar ledger/outbox/compensaciones en entorno aislado.
- [ ] Mantener `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false`.

## 5. Aprobación y cutover

- [ ] Revisar permisos, secretos, automatizaciones, jobs y efectos externos.
- [ ] Obtener aprobación expresa del propietario y responsables fiscales/operativos antes de cualquier cambio de producción.
- [ ] Publicar o habilitar componentes individualmente solo después de cerrar todos los gates y documentar evidencia.

## Invariantes de seguridad

```text
RAW_SOURCE_CAPTURE_MODE = "disabled"
EXTERNAL_INTEGRATION_READ_ONLY = true
AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false
AEAT_TPV_FISCAL_WRITES_ENABLED = false
LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false
STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false
RELEASE = NO-GO
```

No ejecutar escrituras comerciales, captura RAW, entrega Graph, remisión AEAT ni publicación como parte de esta checklist.


## Addendum — estado vivo y pasos de operador (17-12-2026)

### SharePoint — estado conectado

- [x] Cuatro listas `MM_Integration*` presentes, alineadas 1:1 con `docs/power-automate/SCHEMAS.md`, herencia rota; GET de cada lista: 0 elementos.
- [x] Diez rutas terminales `2026/12` presentes y vacías en `MarianMadrid_RegistroFiscal`: ocho RAW, Inventario y Laboral.
- [ ] Crear únicamente las diez rutas `2027/01` con `scripts/m365/Provision-SharePointMonthlyPartitions.ps1 -Mode Apply`. No usar el conector genérico de carpetas sin DriveId explícito.
- [ ] Ejecutar `scripts/m365/Define-SharePointRoles.ps1` en modo plan y revisar el informe. El read-back Graph actual muestra `Integrantes=read` en las ocho carpetas RAW; hay dos asignaciones directas de escritura a cuentas humanas. Revisar si son cuentas administrativas previstas antes de cambiar ACL.
- [ ] Verificar por separado el grant app-only `Sites.Selected` de `wix-marianmadrid-capa3-sync` y la herencia/ACL efectivas. No conceder escritura al grupo general `Integrantes`; el permiso de aplicación se gestiona a nivel de sitio y el append-only se aplica en el backend Wix. NoCrawl/versionado requieren read-back administrativo. Ninguna ACL se cambió desde el conector.

### Wix — estado conectado

- [x] Seis secretos `MM_GRAPH_*` presentes por nombre. No se leyeron sus valores.
- [ ] Cargar `MM_FISCAL_ISSUER_CONFIG` y `MM_RAW_RECONCILE_API_TOKEN` en Wix Secrets Manager. No cargar storage state de Playwright en Wix.
- [x] Cuatro Bookings Staff conectados a Members (`CONNECTED`); Members `APPROVED`/`ACTIVE`. Nacho tiene `serviceProvider=false`.
- [x] Catálogo CMS: 95 registros; 24 duales con exposición positiva y referencia F2 resuelta. E2E Runtime sigue pendiente.
- [ ] Crear/verificar en Wix Editor la página `/confirmacion-reserva` si se va a utilizar como retorno directo de checkout. La API de páginas no la lista. El flujo actual Cart V2 no fija `returnUrl`/ `successUrl`; solo navega a `getCheckoutUrl(cartId)`. El Lightbox presencial se invoca desde el calendario, pero su existencia no puede confirmarse mediante el inventario de páginas.

### GitHub Actions — secretos Playwright

Los estados de sesión son secretos de **GitHub Repository**, no secretos Wix ni valores versionados. Configurarlos con GitHub CLI (los comandos solicitan el valor de forma interactiva; no pegarlo en chat ni en código):

```bash
gh secret set WIX_TPV_STORAGE_STATE_JSON --repo nachoortegazgz/marianmadridz
gh secret set WIX_BOOKING_STORAGE_STATE_JSON --repo nachoortegazgz/marianmadridz
gh secret set WIX_TPV_NON_STAFF_STORAGE_STATE_JSON --repo nachoortegazgz/marianmadridz
```

- [ ] Generar ambos storage states desde `scripts/playwright-auth.mjs`, con sesiones QA separadas y autenticación mínima. No reutilizar la sesión de producción de un cliente.
- [ ] Configurar `WIX_TPV_NON_STAFF_STORAGE_STATE_JSON` con una sesión QA dedicada de un `SiteMember` que no sea colaborador Staff. Es obligatorio para QA-001; no se admite sustituirlo por `WIX_BOOKING_STORAGE_STATE_JSON`.
- [ ] Despachar manualmente `wix-booking-preview-authenticated-readonly-runtime.yml` y `wix-preview-sandbox-tpv.yml` después de validar los storage states y la URL exacta de Preview. Comandos:
  ```bash
  gh workflow run wix-booking-preview-authenticated-readonly-runtime.yml --repo nachoortegazgz/marianmadridz --ref fix/raw-source-e2e-contracts-20261217 -f preview_root_url="https://www.marianmadrid.es/?rc=test-site"
  gh workflow run wix-preview-sandbox-tpv.yml --repo nachoortegazgz/marianmadridz --ref fix/raw-source-e2e-contracts-20261217 -f preview_url="https://www.marianmadrid.es/tpv?rc=test-site"
  ```
- [ ] Descargar los artefactos `marian-runtime-booking-readonly-report-<run_id>` y `tpv-sandbox-summary-<run_id>`. El primero informa QA-011 como cobertura parcial de disponibilidad (no valida el ciclo dual completo) y QA-012 como no ejecutado en modo read-only; el segundo debe acreditar QA-001 con `FORBIDDEN` y `requiresReconciliation: false`.
- [ ] Mantener QA-011/QA-012 completos (F1-gap-F2, concurrencia, timeout, replay y recuperación Bookings/CMS) como E2E separado; no inferirlos del sondeo read-only.
- [ ] Despachar primero los workflows read-only manuales; no ejecutar workflows sandbox-write ni TPV con escrituras.
- [ ] Antes del dispatch, sincronizar manualmente en Wix Editor/Preview el SHA exacto de la rama y verificar read-back de los archivos. `--ref fix/raw-source-e2e-contracts-20261217` selecciona el código del runner GitHub, no despliega ese código en Wix; si el Editor no contiene el mismo SHA, el E2E no valida los cambios de esta PR.
- [ ] `WIX_PREVIEW_URL` es input de `workflow_dispatch`, no un secreto.

### Orden PA

- [x] PA-04 y PA-05 creados como base editable. Estado técnico `Started`, pero únicamente con trigger manual Request/Button; no tienen Recurrence ni trigger de SharePoint.
- [ ] No activar triggers automáticos hasta validar propietarios, conexiones, idempotencia, concurrencia, ACL e índice único. No interpretar `Started` como ingestión automática.

### Fiscal

- [x] `secretAccess.js` ya usa `raw.multiTaxpayerUse` en el SHA base; no había typo de producción que corregir.
- [ ] La PR de regresión añade cobertura de ambos casos (`true → S`, `false → N`) sin cambiar el contrato booleano interno ni tocar `src/backend/aeat*.js` o `services/aeat_validator/`.
- [ ] Mantener `MM_FISCAL_ISSUER_CONFIG` sin cargar hasta completar los datos fiscales oficiales y la revisión legal.

No publicar Wix, no activar captura RAW, no habilitar escritores AEAT/TPV/caja/fichaje y mantener `RELEASE: NO-GO`.


## Addendum — auditoría de ejecución, impacto y deuda — 17-12-2026

La auditoría de ejecución más reciente está en [PROJECT-ACTIONS-EXECUTION-AUDIT.md](audits/2026-12-17-PROJECT-ACTIONS-EXECUTION-AUDIT.md). Sustituye el estado anterior de PA-01..PA-05 y conserva como pendientes los gates que no han sido acreditados.

- PA-01..PA-05: cinco flujos existentes, todos Started con trigger manual Button; diez ejecuciones tenant (una de inserción y una repetición deduplicada por flujo) con estado Succeeded. Las filas sintéticas permanecen en las listas técnicas como evidencias.
- No se ha habilitado trigger automático ni escritor Wix/Graph. La deduplicación read-before-write se probó secuencialmente; sin unicidad física no se acredita concurrencia.
- El inventario de código declara 17 jobs en `src/backend/jobs.config`; la paridad de 17 exports está cubierta por `crons.jobsConfigParity.test.mjs`. Esto no demuestra que los 17 schedules estén instalados/activos en Wix.
- La rama de auditoría tiene cuatro workflows CI SUCCESS en el último head; npm audit y artefactos se omiten en pull_request. Los workflows Runtime Wix no se ejecutaron.
- ChatGPT tiene una tarea activa de revisión documental semanal; las otras dos tareas de automatización del inventario están desactivadas/finalizadas o pausadas.
- RELEASE permanece NO-GO. Mantener sin cambios los gates fiscales, comerciales, RAW y de fichaje.
