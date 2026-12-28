> **Corte vigente — 2026-12-28 09:36 Europe/Madrid:** consultar [STATE-NOW](STATE-NOW.md) para el baseline actual. `main` @ `7bff2569b67f4470b8bd91ecbd80ce39807d0bfc`; Backend offline quality gates y Documentation quality SUCCESS sobre ese SHA. No hay Wix platform guards acreditado sobre el mismo SHA y no se ejecutó Wix Runtime/E2E. PR #1892 está abierta; sus checks no son checks de main.
>
> **Cambios funcionales integrados desde el corte anterior:** PR #1883 proyecta depósitos parciales aprobados en CitasF2 y mantiene F2 exenta; PR #1885 impide Cierre Z con intents de liquidación sin resultado verificado; PR #1891 añade consulta y liquidación presencial de saldo Bookings en TPV sobre el pedido Wix original, con caja abierta, confirmación explícita e idempotencia. Estas integraciones no prueban checkout ni Runtime.
>
> **Capa externa:** PR #1881 añade CSV mensual de cierres Z; #1887 separa la ruta documental de cierres; #1888 incorpora particiones mensuales al provisioner. La ejecución tenant de provisionamiento/cleanup y el writer Wix→Graph app-only siguen sin acreditación completa en la evidencia revisada. No activar sincronización ni automatizaciones.
>
> **Decisión del propietario:** `RawSourceOutbox` retirada el 2026-12-22; no recrear ni reactivar. Los contratos anteriores quedan como históricos.
>
> **Veredicto: NO-GO.** Permanecen bloqueos P0 de Cart V2/F2, automatizaciones Wix, concurrencia de CajaActual y conciliación; además de autorización TPV Runtime, pruebas de persistencia/read-back y validación de efectos externos. CI offline/documental no constituye Runtime PASS ni autorización de publicación, pagos, reservas de prueba o writers externos.

# Release readiness — evidencias históricas y gates

> **Lectura obligatoria:** este documento conserva gates y evidencias de cortes anteriores; sus tablas de configuración/estado no son lectura live. Para estado actual, SHA, CI y bloqueadores consulta [STATE-NOW](STATE-NOW.md). La decisión vigente es NO-GO hasta evidencia Runtime/E2E y aceptación. Revalidar cada flag y recurso en código/tenant antes de actuar. Los addenda están fechados y no convierten una observación histórica en estado actual.

**Base histórica:** `0d538451bae7eb2a672b943bc1845a7810b3bce6`. Para el corte vigente consulta [STATE-NOW](STATE-NOW.md); el último baseline de código/runner verificado tras PR #1668 es `339e61a9b422064d74da5c0d28b55df3d9bf01c6`; el último corte documental tras PR #1669 es `17d2a53f5025de84b95c83cc362797c9944ed2b1`.  
**Veredicto:** **NO-GO**. No autoriza publicación Wix, producción, pagos reales, notificaciones, escritores fiscales ni activación automática de Power Automate.


## Directiva vigente de entorno Wix — 2026-12-24

El propietario confirma Test Site `https://www.marianmadrid.es/?rc=test-site`, CMS propio exclusivamente LIVE (Sandbox eliminado) y Payments simulado en TEST. El Test Site comparte las colecciones CMS con Published y no constituye aislamiento. PR #1655 alinea el workflow TPV a read-only manual y elimina su modo de escritura; no se ha despachado. Los runners de Bookings read-only también apuntan a `rc=test-site`; el workflow `wix-booking-preview-runtime.yml` de escritura está deshabilitado fail-closed por PR #1663 y no carga secretos ni ejecuta el runner. La falta de evidencia de Payments TEST/contención de notificaciones impide reactivarlo. GetSiteContext muestra Draft; no está verificado que el sitio se haya publicado alguna vez, precondición Wix para backend events del Test Site. Payments TEST, automatizaciones, notificaciones y read-back LIVE requieren evidencia Runtime. Release continúa **NO-GO**.

## Gates de código y configuración

| Control | Estado en main |
|---|---|
| Latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` | Retirados |
| Módulo temporal `rawCaptureWindow.web.js` | Retirado |
| `FISCAL_EXTERNAL_INTEGRATION_READ_ONLY` | `true` |
| `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED` | `false` |
| `AEAT_TPV_FISCAL_WRITES_ENABLED` | `false` |
| `STAFF_CLOCKING_CONFIG.WRITES_ENABLED` | `false` |
| `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED` | `false` |
| RAW delivery | `GRAPH_QA_DELIVERY_ENABLED` y `EXPORT_TARGET_MODE="QA_SINTETICO"`; no equivalen a aprobación de producción |
| Endpoint `get_rawSourceReconcile` | NO VERIFICADO: `src/backend/http-functions.js` y el export no existen en la rama inspeccionada; no declarar ni provisionar token hasta implementar y probar |

## Evidencia física M365

- Cuatro listas `MM_Integration*` creadas, alineadas 1:1 con SCHEMAS, cuatro índices únicos y herencia rota.
- Diez particiones `2026/12` presentes y vacías.
- Diez particiones `2027/01` pendientes.
- Flujos Power Automate antiguos eliminados.
- Hardening pendiente: `Wix_AppendOnly_SinBorrado`, retirada de `write` a Integrantes en raíz/01–04/06, versionado 500, NoCrawl, MFA y Break Glass.
- Los flujos PA-01..PA-05 deben construirse/revisarse dentro de Solución y mantenerse OFF. PA-02 requiere Premium para HTTP; en Business Standard + Power Automate Free queda en `SHAREPOINT_OBSERVATION_ONLY` y la paridad se realiza con `verifyRawSourceParity` desde Zona Marian a 0 €.

## Evidencia Wix

- Cinco HTML `#html*.txt` actualizados manualmente en Editor Draft.
- 24/24 servicios duales verificados en `ServiciosCatalogo`.
- Seis secretos `MM_GRAPH_*` presentes por nombre.
- Pendiente cargar `MM_FISCAL_ISSUER_CONFIG` (12 claves). PA-02 sigue sin endpoint/token operativo verificable; no provisionar `MM_RAW_RECONCILE_API_TOKEN` sin código consumidor y pruebas.
- Pendiente verificar `/confirmacion-reserva` si se configura como retorno directo Cart V2.
- Pendiente ejecutar el workflow autenticado TPV read-only contra Test Site y verificar su disponibilidad; el sitio figura Draft y no se ha acreditado publicación previa. No tratar `?rc=test-site` como Sandbox aislado: Test Site comparte CMS con Published. E2E write permanece bloqueado; requiere entorno no productivo aislado o contención demostrada de efectos externos y proveedor de pagos TEST.

## GitHub

PR #1475 continúa en curso y fuera del alcance de esta PR documental. La PR documental no modifica `src/`, no modifica PR #1475 y no cambia gates de release.

## Condición de salida

No cambiar a GO hasta verificar Test Site E2E, read-back de Runtime/CMS, permisos SharePoint/Entra, endpoint/token, PA, conciliación, ausencia de efectos externos no autorizados y aceptación fiscal/operativa aplicable. CI documental u offline no sustituye estos gates.


## TPV — closeout técnico verificado (2026-12-18)

- Código actual verificado: WebMethods TPV usan `Permissions.Anyone` como permiso de transporte y guard server-side `requireTpvStaffCollaboratorAccess()` (directo o mediante `resolveTpvContext()`); Cierre Z/migraciones requieren además `requireTpvMarianManager()`. La prueba Member/no-Staff sigue **NOT RUN**.
- Cada nuevo write sintético debe usar `QA-AAAAMMDD-XXXXXXX`; `PRUEBA-` solo se conserva para lectura histórica. `TransaccionesTPV` carece de campos QA observados en otras colecciones; propagación no acreditada.
- Wix Site Context confirma Draft, Editor clásico y Velo. No acredita URL Preview ni Sandbox por colección.
- **Editor Preview** puede usar Sandbox opcional; ejecuta como Admin. **Test Site** (`?rc=test-site`) comparte CMS con Published. No confundirlos ni declarar aislamiento por la URL.
- Wix Payments está instalado y existen 8 transacciones históricas, incluida una tarjeta aprobada. Estado actual del proveedor no verificado; no autorizar escrituras E2E.
- Inspección CMS read-only: 45 colecciones; `CajaActual` 1, `TransaccionesTPV` 1, `MovimientosCaja` 1, `AeatFiscalLedger` 0, `AeatFiscalOutbox` 0. No existe `ProcessedEvents` en el inventario; no crear colección paralela.
- PR #1482 (QA marker/runtime runner) y #1484 (bridge crypto) superaron CI offline, pero Runtime E2E pendiente. No fusionar hasta evidencia Runtime y aceptación.
- Informe: [WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md](WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md). Release continúa **NO-GO**.


## Revisión de PR y limpieza — 2026-12-19

- PR #1487 fusionada en `0a469c2536d4d539370270655ed81c168d6e0b29`; los tres workflows de validación terminaron SUCCESS. El cambio inicializa el almacenamiento PostgreSQL del gateway con AEAT deshabilitado, sin reclamar jobs ni abrir transporte TLS/HTTP.
- PR #1482 y #1484 continúan abiertas: controles offline y secret scanning SUCCESS, pero Wix Runtime E2E autenticado y aceptación siguen pendientes. No se consideran aptas para merge.
- No se retiraron políticas append-only de ledgers ni hooks CMS: no son obsoletos por evidencia disponible y protegen registros económicos/auditoría. La eliminación de restricciones de edición/borrado de agenda requiere identificar la colección y hook exactos y probarlo en Runtime.
- Sin publicación Wix, escrituras CMS, pagos, AEAT externo ni cambios de configuración. **NO-GO**.
- Informe: [auditoría PR/limpieza 2026-12-19](audits/2026-12-19-pr-review-and-cleanup.md).


## Reconciliación de CI y Runtime — 2026-12-21

La base actual inspeccionada es `main` en `70eaf572a201e3e935a381328b3a8003cb0c1db1`. El workflow Backend offline quality gates del HEAD actual terminó SUCCESS ([run 50504183607](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50504183607)). No se ha acreditado un run Documentation quality para este HEAD en la consulta de ejecuciones recientes. El workflow dedicado de Gitleaks fue retirado por PR #1497; no hay secret scanning vigente que pueda etiquetarse PASS.

La verificación Wix permanece incompleta: el run Test Site 50434428940 terminó FAILURE; la evidencia de PR #1495 describe sitio Draft y HTTP 404. PR #1496 integró navegación autenticada por menú en Wix External Preview, pero su descripción deja el dispatch autenticado pendiente. No existe Runtime PASS ni base para cambiar NO-GO.

No se autoriza publicación, escrituras CMS, cobros, reservas, notificaciones, escritores fiscales ni activación de automatizaciones como consecuencia de CI offline.
