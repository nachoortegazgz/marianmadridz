# Estado actual del proyecto — 2026-12-18

**Repositorio:** `nachoortegazgz/marianmadridz` · **main HEAD:** `b1cadecbfc35a41b76e8c0ca172152fa6cd38b46` · **MVP:** opción D (ventas + caja + cierre Z) · **Release:** **NO-GO**.

Este corte supersede los estados anteriores al merge de PR #1475 y #1476, incluidos los snapshots del 17-12.

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Se conserva como ancla histórica funcional; no sustituye al HEAD actual ni a la aceptación Runtime pendiente.

## GitHub y CI

- PR #1475 — **MERGED**. Merge commit `2ccc50ac5cba2ae00f1e41c9ab96140af5c7f683`. Alcance D confirmado: ventas, caja y cierre Z.
- PR #1476 — **MERGED**. Merge commit `6bf1a51c02f5b1d514218177544d2e7a7584455f`.
- PR #1474 — **CLOSED, NOT MERGED**.
- PR #1482 — **OPEN**, corrección de marcadores QA explícitos, Ticket Z, gate CMS compartido y doble QA-001; head actual `d43e4f341819c02806d8a03cf77e2f5fea907e3f`. Último CI completado en head anterior `e089c09590ff82d2c7b467e98f3c67e86cb70000`: SUCCESS (`50387693972`, `50387693849`). El commit actual solo corrige la etiqueta del workflow y está pendiente de CI; no fusionada.
- PR #1480 — **OPEN**, base `main@b1cadecbfc35a41b76e8c0ca172152fa6cd38b46`, head `e2a7951cf665b0a6517965d9cb46c0980b97bac1`; Documentation quality, Backend quality gates y Gitleaks: **SUCCESS**. No fusionar sin autorización.
- CI post-merge de `main@b1cadecbfc35a41b76e8c0ca172152fa6cd38b46`: Backend offline quality gates run `50330522972` SUCCESS; Secret scanning run `50330522960` SUCCESS; Documentation quality run `50330523071` SUCCESS.

CI SUCCESS no acredita Wix Runtime, publicación ni persistencia real.

## Modelo físico de caja

- El TPV utiliza la misma colección física `MovimientosCaja` como ledger de movimientos y proyecciones; No hay dos colecciones físicas ni una caja unificada.
- La identidad de la sesión y su proyección canónica se mantienen en `CajaActual` y `conceptOperations.tpvRuntime`.

## Estado de código tras PR #1476

- Retirados `RAW_SOURCE_CAPTURE_MODE`, `EXTERNAL_INTEGRATION_READ_ONLY` y `rawCaptureWindow.web.js`.
- PR #1476 retiró gates voluntarios de entrega RAW; no deben documentarse como gates vigentes.
- Permanecen cerrados los gates fiscales: `FISCAL_EXTERNAL_INTEGRATION_READ_ONLY=true`, `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false`.
- También permanecen `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false`.
- No modificar `src/backend/aeat*.js`, `services/aeat_validator/` ni los gates anteriores.

## Contrato de autorización TPV — verificado en código

- Los WebMethods TPV declaran `Permissions.Anyone` como permiso de transporte.
- La autorización server-side exige `requireTpvStaffCollaboratorAccess()`, directamente o mediante `resolveTpvContext()` (`src/backend/tpv/tpvContext.js:9-11`).
- El guard vincula identidad Wix activa USER/MEMBER con una identidad conectada de Bookings Staff y rol website permitido (`src/backend/security.js:781-824`).
- Cierre Z y migraciones administrativas añaden `requireTpvMarianManager()` (`src/backend/security.js:827-832`), que exige el rol ADMIN permitido.
- `getTpvIdentityContext()` atribuye identidad; no autoriza por sí solo.
- No se usa `Permissions.SiteMember` ni los helpers legacy `requireStaffCollaboratorAccess` / `requireMarianManager` como guard TPV v3.
- `src/backend/security.web.js:87-93` expone `checkStaffCollaboratorAccess` con `Permissions.SiteMember` para `ZONA MARIAN.gn7mx.js`; es otro contrato, no TPV.
- Member/no-Member en Runtime: **NOT RUN**. La inspección estática no acredita el resultado de Wix.

## MVP D — pendientes de aceptación

Los diez criterios se documentan como **[Derivado]** en `docs/mvp-tpv/MVP-TPV.md`; no se encontró una lista canónica previa en QA-TESTING-POLICY, RELEASE-READINESS, WIX-RUNTIME-E2E-RUNBOOK ni qa/.

- [V] 2026-12-19: `https://www.marianmadrid.es/` y `/tpv?rc=test-site` muestran “This domain isn't connected to a site”. El dominio NO está conectado al sitio Wix. B3/B4 bloqueados aguas arriba por dominio/publicación, no por código. No generar storage states ni despachar workflows contra ese dominio hasta confirmación del operador.
- [ ] Precondiciones ordenadas: conectar dominio → publicar sitio con jobs/mutaciones backend de Published realmente protegidos o pausados → sincronizar Wix Editor al SHA elegido → generar storage states reales → ejecutar B3 read-only.
- [ ] B4 solo puede ejecutarse con el workflow que incorpora `WIX_TPV_SHARED_CMS_MUTATIONS_GUARDED`: tras fusionar #1482 o desde `fix/tpv-qa-marker-writers-20261218` sincronizada exactamente al head verificado. El booleano es una atestación; antes de B4 deben existir pruebas y read-back de las protecciones reales de jobs y mutaciones Published sobre el CMS compartido.
- [ ] Storage states reales y secretos Actions necesarios para el workflow, solo después de conectar dominio, publicar y sincronizar.
- [ ] E2E read-only autenticado con artefacto y todos los campos contractuales PASS.
- [ ] Integrar tras CI y autorización la PR #1482; contiene propagación QA explícita en ventas/caja/cierre Z y evita marcar escrituras reales como sintéticas.
- [ ] Resolver la limitación del wrapper Wix `onMessage`: el contrato usado expone `event.data`, no un `event.origin` autenticable. No declarar origin+nonce completo en ambos extremos.
- [ ] E2E write QA- tras B3 PASS y autorización explícita, con efectos externos protegidos, read-back CMS, cierre y concurrencia.
- [ ] Aceptación operativa/fiscal aplicable y autorización final del propietario.

El workflow `.github/workflows/wix-preview-sandbox-tpv.yml` está configurado, pero no se ha ejecutado en este corte. No hay evidencia Runtime de este SHA.

## Capa externa — no bloquea MVP D

RAW / SharePoint / Power Automate se mantienen fuera del núcleo D. PR #1480 documenta PA-05, con run `08584039966144063934723146740CU15` y read-back QA de Health; sigue abierta y no modifica el núcleo TPV. Los índices únicos de las cuatro listas SharePoint están **NO VERIFICADOS** por read-back Graph de la definición de índices; no afirmar cuatro índices únicos.

## Límites de evidencia

- [V] Código inspeccionado en `b1cadecbfc35a41b76e8c0ca172152fa6cd38b46`.
- [V] CI de main y PR #1480: SUCCESS, con los run IDs anteriores.
- [No comprobado] Publicación Wix, SHA cargado en Editor, Test Site HTTP, Actions Secrets actuales, E2E Runtime, ACL e índices SharePoint.
- Release comercial permanece **NO-GO**. No publicar ni activar producción desde este proceso.
