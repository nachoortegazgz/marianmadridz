
## Corte vigente E3.3 — 2026-12-14

**HEAD de main al iniciar la pasada de limpieza:** b018e112cfbc00c0241ccd3f035c3edd2e1d4ac7 (PR #1385, cierre documental E3.3).  
**Estado de release:** NO-GO comercial/fiscal. Ningún merge autoriza publicación Wix, captura RAW, entrega SharePoint, escrituras comerciales, cargos ni remisiones AEAT.

### Hitos integrados
- [x] PR #1379 — E2.2 SharePoint parity y cierre documental; merge 439892c93239a931773205a5883a79ec5d6ee0c8.
- [x] PR #1380 — E3.0 preflight Editor/Preview; merge 31d02b14209dfdbaaeaa19c053e25dbd311f97b3.
- [x] PR #1382 — E3.1 autorización TPV y kill switch independiente legacy; merge 363f75101387308b9607144573cef9edd1684f1b.
- [x] PR #1383 — E3.2 Preview, auditoría XSS y contrato C3 2.0.0 condicionado; merge afcda2cc092b82d08cac11dc6a28c17c7969ad91. Backend offline quality gates y Gitleaks SUCCESS en el SHA de PR.
- [x] PR #1384 / E3.3 — provisionador M365 AAAA/MM, recuperación documental y preflight Wix READ-ONLY fusionados; merge 817ec37c8d4bf2cb886e02fb8366d71aed33ac52. Backend, Documentation, Secret scanning y PowerShell syntax SUCCESS.
- [x] PR #1385 — cierre documental E3.3; merge b018e112cfbc00c0241ccd3f035c3edd2e1d4ac7. Backend quality gates, Gitleaks full-history scan y Markdown local links SUCCESS.

### E3.3 — operador humano pendiente
- [x] Preflight Wix GET/POST-read-only: 9 páginas estáticas, 2 dinámicas, 45 colecciones CMS y 20 nombres de secretos inventariados; sin lectura de valores ni ítems.
- [x] Confirmar estado Wix Draft y selector administrativo Velo #htmlAdmin en ZONA MARIAN.gn7mx.js.
- [x] Documentar límite de API: no hay inventario público de Lightboxes; ConfirmacionReserva aparece en el código fuente, pero el operador debe comprobar su existencia en Editor.
- [ ] Ejecutar manualmente el preflight SharePoint VerifyOnly con identidad administrativa autorizada, ClientId verificado y meses 2026/12 + 2027/01. No se ha ejecutado Graph ni se han creado carpetas.
- [ ] Si faltan rutas, solicitar autorización administrativa independiente antes de ejecutar el modo de provisión (POST Graph).
- [ ] Verificar en GitHub Repository Secrets los nombres Playwright; mantener separado Wix Secrets Manager. Nunca exponer valores.
- [ ] Confirmar Lightboxes, ACL de colecciones, automatizaciones y notificaciones en sus paneles específicos.
- [ ] Mantener Wix en Draft; no publicar ni sincronizar código en Editor como consecuencia del merge.

**Auditoría Wix:** [Preflight READ-ONLY E3.3](audits/2026-12-14-WIX-READONLY-PREFLIGHT-E3-3.md).  
**Guion operador:** [Fase 1 Wix Draft + M365](OPERATOR-RUNBOOK-PHASE1-WIX-M365.md).  
**Auditoría de limpieza:** [Post-E3 cleanup](audits/2026-12-14-POST-E3-CLEANUP-AUDIT.md).

**Invariantes:** RAW_SOURCE_CAPTURE_MODE=disabled; EXTERNAL_INTEGRATION_READ_ONLY=true; AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false; AEAT_TPV_FISCAL_WRITES_ENABLED=false; STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false; BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false. Sin cambios en aeat*.js ni services/aeat_validator/.

---

> **Plan operativo vigente:** [MVP-DEPLOYMENT-MASTER-PLAN](MVP-DEPLOYMENT-MASTER-PLAN.md). Esta checklist conserva contexto e hitos históricos; no usar sus casillas antiguas como estado vivo cuando contradigan el plan maestro. El plan consolida MVP-01..34, corrige estados ya superados y separa Post-MVP.

# Checklist de despliegue y aceptación — Marian Madrid

> **Directriz vigente 2026-12-16:** mantenimiento CMS Draft implementado en PR #1404/#1405. En Draft no se requieren backups persistentes ni campos retroactivos para editar/borrar registros existentes. Esta regla sustituye cualquier checklist histórica que exija snapshot/export o `recordNature/testRunId` retroactivos. Ver [auditoría CMS Draft](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md).


## P0 — CMS Draft maintenance (issue #1403)

**Estado actualizado al 2026-12-16: IMPLEMENTACIÓN DE CÓDIGO INTEGRADA; ACEPTACIÓN WIX RUNTIME PENDIENTE.** La lista original de tareas de implementación queda superada por PR #1404 y #1405.

- [x] Política Draft separada de producción: `DRAFT_MAINTENANCE` solo con `PRODUCTION_APPROVED === false` y flag explícito; en `PRODUCTION_LOCKED` no se admiten excepciones.
- [x] Allowlist de las 16 colecciones propias; exclusión de colecciones Wix Apps y prohibición de `Permissions.Anyone`.
- [x] Hooks CMS `beforeInsert/beforeUpdate/beforeRemove` con control `siteOwner` para CMS Editor y trazas ligeras sin PII.
- [x] DAL administrativo explícito: lectura, insert, update y remove; scope efímero one-shot servidor, strong reads, control de concurrencia por `_updatedDate` y read-back.
- [x] WebMethods con `Permissions.SiteMember`, autorización staff + Marian Manager y rate limit. Sin `bulkRemove` público; genéricos `updateItem/removeById` intactos.
- [x] Tests contractuales offline incorporados a Layer 2.
- [x] PR #1404 fusionada: `528582d7e3b3a98a5ddd28353316e2b8088fd615`.
- [x] PR #1405 fusionada: `820c8e9737609d4242ddc6dff33f0a704cec547a`.
- [x] CI post-merge PR #1405: Backend offline quality gates run 49895146303 SUCCESS; Secret scanning run 49895146480 SUCCESS.
- [ ] Ejecutar Wix Preview/Runtime autenticado: comprobar lectura/insert/update/remove en CMS propio, hooks CMS Editor y read-back real por operación.
- [ ] Verificar sincronización del SHA Velo en el sitio Wix Draft y probar autorización real Staff/Marian Manager; CI offline no acredita Runtime.
- [ ] Preparar y ejecutar, antes de producción, reset sintético controlado con aprobación, recuento y read-back; restaurar/verificar append-only y restricciones de producción.
- [ ] Mantener el gate de publicación fail-closed y demostrar que `PRODUCTION_LOCKED` rechaza las operaciones administrativas.

**Nota de alcance aprobada por el propietario (2026-12-16):** en Draft no se exige colección persistente de backups ni snapshots CMS recuperables, ni campos retroactivos `recordNature/testRunId`. Se permiten ediciones/borrados controlados para desarrollo y limpieza prelaunch. No usar `RegistroIntegracion` ni `ControlOperativo` como almacén de snapshots.

**Límites:** no tocar `aeat*.js` ni `services/aeat_validator/`; no modificar colecciones Wix Apps; no abrir `ANYONE`; no activar pagos, AEAT, notificaciones, automatizaciones externas, captura RAW ni publicación. `RELEASE: NO-GO` se mantiene hasta completar los gates comerciales/fiscales y Runtime.



**Estado rector:** [STATE-NOW](STATE-NOW.md).  
**Estado live de capa externa:** [LIVE-EXTERNAL-CONFIGURATION-STATUS](audits/2026-12-13-LIVE-EXTERNAL-CONFIGURATION-STATUS.md); detalle propuesto PA-01..PA-05: [POWER-AUTOMATE-PA01-PA05-DETAILS](architecture/POWER-AUTOMATE-PA01-PA05-DETAILS.md).  
**Gates de liberación:** [RELEASE-READINESS](RELEASE-READINESS.md).  
**Arquitectura externa:** [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).  
**Auditoría vigente:** [Read-only ecosystem gate](audits/2026-12-12-READONLY-ECOSYSTEM-RELEASE-GATE.md).

**Preflight histórico (2026-12-12):** [SESSION-PREFLIGHT-M365-REPO](audits/2026-12-12-SESSION-PREFLIGHT-M365-REPO.md). Describe las herramientas disponibles en aquella ejecución; no debe interpretarse como estado actual de las conexiones.

## 1. Código y control de cambios

- [x] PR #1158 fusionada: barrera Capa 3, cuatro pruebas de contrato e informe de auditoría.
- [x] PR #1161 fusionada: estado consolidado, checklist/release gates actualizados e inconsistencias documentales de cron corregidas.
- [x] CI offline y Gitleaks SUCCESS para PR #1158 (runs 48900587989 y 48900588112).
- [x] CI offline y Gitleaks SUCCESS para PR #1161 (runs 48902029243 y 48902029259); suite completa, capas 1/2, validadores SDK y ESLint.
- [x] PR #1162 fusionada: fijación final del baseline y estado documental.
- [x] CI offline y Gitleaks SUCCESS para PR #1162 (runs 48902540161 y 48902540322); suite completa, capas 1/2, validadores SDK y ESLint.
- [x] PR #1163 fusionada: writer AEAT TPV fail-closed por defecto; el gate se ejecuta antes de cualquier lectura CMS/escritura ledger.
- [x] CI offline y Gitleaks SUCCESS para PR #1163 (runs 48903443433 y 48903443533).
- [x] Push final de main SUCCESS [run 48904127727](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48904127727), incluyendo npm audit, Layer 1/2, suite completa, SDK verifiers y ESLint; Gitleaks [run 48904127749](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48904127749) SUCCESS.
- [x] `EXTERNAL_INTEGRATION_READ_ONLY=true` y `AEAT_TPV_FISCAL_WRITES_ENABLED=false` permanecen activos.
- [x] PR #1165 fusionada en `f6f9a9eb8425d60676f5a043ba5dac9ce4bf2589`; CI offline y Gitleaks de PR SUCCESS (runs 48906666168 y 48906666170).
- [x] CI post-merge de `main` en SHA `19b13bc4e3a2fccb97927d8da7cee7aa94ff0ea4`: backend SUCCESS [run 48906964825](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48906964825), con npm audit, Layer 1/2, suite completa, verificadores SDK y ESLint; Gitleaks SUCCESS [run 48906964789](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48906964789).
- [x] Revisar diff y checks del SHA exacto de PR #1165 antes de integrar.
- [x] PR #1164 cerrada sin merge por supersesión; rama 81 commits detrás y contratos offline eliminados en su diff. La validación de duración F1 y sus pruebas ya están en `main`.
- [x] Mantener fuera de `main` ramas divergentes sin contrato/pruebas; PR #1164 no se fusionó.
- [ ] Mantener fuera de main ramas fiscales divergentes o cambios sin contrato oficial y pruebas suficientes.

## 2. Wix Runtime, CMS y publicación

- [x] Reintento de conexión Wix y sondeo GET-only: sitio correcto resuelto; inventario actual de 45 colecciones y Data Permissions API consultados sin leer datos personales ni escribir.
- [x] Revalidación Bookings V2 vs `ServiciosCatalogo`: 94/94 servicios enlazados y 94/94 duraciones coincidentes; 0 discrepancias. La matriz completa de permisos por identidad sigue pendiente.

- [ ] Confirmar en Wix Dashboard el estado de publicación y asociación del dominio; el sitio consultado figura Draft y el smoke público previo devolvió HTTP 404.
- [ ] Acreditar el SHA/versión Velo sincronizado con Wix Preview.
- [ ] Ejecutar workflows manuales read-only con sesión QA privada; comprobar que se abren jobs reales y no se exponen storage state.
- [ ] Reconciliar permisos de las colecciones CMS frente a Data Permissions API, con matriz por identidad/operación.
- [ ] Ejecutar E2E simple y dual de Bookings, reprogramación/cancelación y read-back; no habilitar escrituras sin aislamiento de notificaciones/automatizaciones.
- [ ] Antes de publicar, registrar disposición append-only `QA_SYNTHETIC_DISPOSITION` para las 3 compensaciones de #10032/#10033 o implementar cuarentena equivalente; actualmente count=0 y `runPendingCompensationsJob` las considera elegibles. No reintentar ni modificar ledger.
- [ ] Ejecutar E2E TPV autenticado y aislado; verificar sesión, venta, pago, devolución, movimientos, arqueo y Cierre Z manual con read-back.
- [ ] Diseñar la migración del writer de pagos de reservas a TPV v3: idempotencia booking/order, ausencia de sesión física, locks, recuperación y equivalencia fiscal. No cambiar lógica económica hasta aprobar contrato.

## 3. M365 / SharePoint

**Diseño Power Automate:** [POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN](architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md). Define solución y flujos PA-01..PA-05; no equivale a configuración en tenant. La confirmación de conexiones del 2026-12-13 está registrada en [auditoría de estado de conexiones](audits/2026-12-13-POWER-AUTOMATE-CONNECTION-STATUS.md); inventario y configuración de flujos siguen sin comprobarse.

- [x] Estudiar documentación oficial de HTTP triggers OAuth, SharePoint connector, solution-aware flows, connection references, environment variables, secure inputs/outputs, retries y error handling.
- [x] Estudiar eventos/webhooks y HTTP functions/endpoints oficiales Wix; diseñar frontera autenticada/gateway y contrato raw.
- [x] Documentar arquitectura, responsabilidades, flujos, idempotencia, seguridad, recuperación, pruebas T01–T15 y bloqueos.
- [x] Obtener acceso de lectura al Power Platform admin center y confirmar el entorno `marianmadrid (default)` preparado, administrado, con Dataverse y región Europa.
- [x] Confirmar que `marian@marianmadrid.onmicrosoft.com` está habilitado en el entorno y conserva `Environment Maker` y `Basic User`.
- [x] Obtener una ruta de escritura autorizada para asignar roles: el propietario confirmó la asignación administrativa en Entra para `marian@` y `admin@`; la lectura posterior de la tabla de roles de marian@ mostró temporalmente error de recuperación y requiere relectura nominal.
- [x] Asignar `Power Platform Administrator` a `marian@` y `admin@` sin retirar `Global Administrator` (confirmado por el propietario; read-back nominal pendiente).
- [ ] Asignar y verificar `Environment Admin` o el rol de seguridad Dataverse equivalente para administración completa del entorno.
- [ ] Crear solución `MM_RawSource_Integration` en Dev/QA y connection references.
- [ ] Verificar autenticación Wix→trigger mediante service principal/audiencia Flow o desplegar gateway autenticado; no usar trigger “Anyone”.
- [ ] Confirmar lista técnica con EventKey único/indexado, columnas, biblioteca QA y ACL efectiva.
- [ ] Implementar capturador raw/outbox Wix y gateway; no usar `sharePointGraph.js` trimestral como raw.
- [ ] Configurar PA-01..PA-05, Secure Inputs/Outputs, scopes TRY/CATCH/FINALLY, reintentos, dead-letter y alertas.
- [ ] Ejecutar pruebas T01–T15 y E2E sintético con read-back/hash; exportar solución y adjuntar evidencias.
- [ ] Mantener recurrencias, producción y escrituras reales deshabilitadas hasta autorización expresa.


**Corte M365 read-only 2026-12-12 (histórico):** acceso delegado y estructura de biblioteca verificados; presencia de nombres de secretos verificada sin leer valores. El 2026-12-13 el propietario confirmó conexiones autenticadas de Power Automate Management, Power Platform Admin V2 y SharePoint; esta confirmación no acredita inventario, permisos efectivos ni configuración de flujos. No marcar como completados app-only, grant al sitio, ACL, flujos, esquema de columnas, retención, capturador raw ni E2E. Evidencia: [auditoría fechada](audits/2026-12-12-M365-READONLY-REVALIDATION.md). El conector disponible no ofrece administración de Entra/Power Automate/Purview; requiere acceso administrativo apropiado fuera de esta sesión.


- [x] Revalidación online GET-only: identidad delegada ADMIN, sitio, dos bibliotecas, Drive ID canónico y ocho carpetas raíz; evidencia en [M365 revalidation](audits/2026-12-12-M365-READONLY-REVALIDATION.md).
- [x] Verificar nombres de secretos Wix sin valores: 5/5 Graph presentes y `MM_GRAPH_FOLDER_PATH`; bandera `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` ausente.
- [ ] Confirmar identidad efectiva app-only y grant `Sites.Selected` con rol site-specific mínimo; el consentimiento de tenant histórico no acredita grant al sitio.
- [ ] Resolver ACL efectiva por grupo/usuario/carpeta y principal de aplicación; Graph devolvió `roles: []` para Integrantes, resultado no interpretable.
- [ ] Inspeccionar/confirmar columnas, tipos e índices reales de la biblioteca; el conector no expone schema de columnas en esta sesión.
- [ ] Completar matriz evento/campo-origen Wix → destino SharePoint conforme ADR raw-source; no reutilizar el exportador trimestral agregado.
- [ ] Diseñar e implementar JSON Schemas raw versionados, capturador por dominio, idempotencia, minimización y pruebas round-trip.
- [ ] Verificar versionado, auditoría, retención, Records Management, DLP y protección de eliminación con evidencia del tenant/licencias.
- [ ] Configurar flujos Power Automate/alternativa solo tras disponer de conector y revisión de todos los flujos existentes; limitar a recepción/validación/alertas/estado auxiliar, sin mutar fuentes ni Wix.
- [ ] Ejecutar E2E sintético Wix Runtime → Graph app-only → SharePoint → read-back SHA-256 en ruta QA con ACL aislada y autorización específica.
- [ ] No crear carpetas QA, habilitar bandera, subir archivos ni mover/fusionar/borrar histórico antes de ACL y retención verificadas.

## 4. Fiscalidad y AEAT

- [ ] Tratar las especificaciones oficiales de cada elemento AEAT como SSOT.
- [ ] Validar esquemas, algoritmos, hash, firma, QR, XML, numeración y trazabilidad contra las especificaciones vigentes.
- [ ] Completar el mapeo de campos obligatorios desde productores Wix reales; un campo existente no demuestra captura ni completitud.
- [x] Mantener `AEAT_TPV_FISCAL_WRITES_ENABLED=false`: writer TPV local ledger/outbox bloqueado antes de lectura CMS y escritura.
- [ ] Mantener `TEST_EXTERNAL` separado de `PRODUCTION`; producción y remisiones AEAT continúan deshabilitadas.
- [ ] Completar/validar en Runtime el procesador canónico de compensaciones `EVENT_LOG_ORDER`/`EVENT_LOG`; no confundir reconciliación operativa `CitasF2` con emisión fiscal ni marcar `RECORDED` sin movimiento fiscal verificado.
- [x] Retirar la dependencia de `citasManager.confirmPayment` respecto al tombstone `cajas.web.registerBookingPayment`: PR #1400 delega la reparación de `CitasF2` en `events.js::reconcilePendingCitasPaymentProjectionInternal`, sin segundo writer fiscal. PR #1401 cierra la carrera checkout/webhook admitiendo `PENDING_PAYMENT` y `PENDING_LEDGER` solo tras verificar Wix Orders. CI de ambas PRs SUCCESS (1.553 tests, 0 fallos).
- [ ] No crear colecciones, secretos, certificados o writers fiscales en CMS Live sin contrato aprobado y autorización.

## 5. Automatizaciones y continuidad

- [x] Inventario estático de los 17 jobs declarados: `src/backend/jobs.config` (17 funciones) y `docs/audits/2026-12-12-CRON-EFFECTS-AND-FISCAL-PREFLIGHT.md` (snapshot histórico de 15).
- [x] Clasificación de jobs: escritores comerciales/fiscales, escritores de mantenimiento, reconciliadores, alertas y dos scans observacionales.
- [ ] Confirmar en Wix Runtime el mecanismo soportado para aislar/pausar jobs solo en QA, con plan de reanudación. No desactivar procesos del sitio conectado.
- [ ] Completar inventario de Wix Automations, webhooks, apps nativas, notificaciones y rutas de escritura. Lectura actual Wix: 161 automatizaciones; 10 ACTIVE PREINSTALLED (7 bloqueadas por disableStatusChange/readonly, 3 sin esos bloqueos), 151 INACTIVE; sitio DRAFT. No ejecutar ni desactivar sin autorización.
- [ ] Definir ventana de pruebas y demostrar aislamiento de datos/notificaciones antes de cualquier prueba con efectos.
- [x] `cleanAuditLogs` y `cleanExpiredBookingControl` son scans observacionales; los jobs `cleanExpired*` restantes sí retiran lógicamente filas.

## 6. Aceptación final

- [ ] Runtime y persistencia demostrados en entorno aislado con evidencia sanitizada.
- [ ] SharePoint/Graph probado con ACL efectiva y read-back.
- [ ] Gates fiscales y sectoriales validados por responsables competentes.
- [ ] Hardware y notificaciones comprobados en el entorno previsto.
- [ ] Aprobación expresa del propietario antes de publicación, escrituras comerciales, cargos o remisiones fiscales.

**Estado vigente: NO-GO comercial y fiscal.** El merge de GitHub no publica ni sincroniza Velo en Wix. CI offline no acredita Runtime, persistencia Live, permisos efectivos ni conformidad fiscal.


## Registro de ejecución P0 raw-source — 2026-12-13

- [x] **P0-01 — Inventario de fuentes SSOT y productores Wix:** PASS documental/CMS, 45 colecciones consultadas y recuentos completados; sin mutaciones. Evidencia: [P0-01 Wix SSOT Producer Inventory](audits/2026-12-13-P0-01-WIX-SSOT-PRODUCER-INVENTORY.md). No acredita Runtime ni captura.
- [x] **P0-02 — Autoridad de pedidos, pagos y refunds:** PASS de decisión contractual; eCommerce Orders se establece como autoridad del canal eCommerce; Orders y Transactions/Refunds se capturan como hechos separados; Cashier Payment Event es el productor transversal recomendado por Wix. Evidencia: [P0-02 Order/Payment Authority](audits/2026-12-13-P0-02-ORDER-PAYMENT-AUTHORITY.md).
- [ ] **P0-03 — Punto de captura RAW previo a normalización:** revisar handlers Bookings V2 y eCommerce, receptor REST Cashier y payloads fuente. No conectar ni activar hasta cerrar esquema CMS físico, identidad de evento y gates de transporte.
- [ ] **P0-04 — Contratos por dominio y fixtures auténticos:** no inventar payloads; obtener fixtures solo de Preview/Runtime sintético con procedencia verificable.
- [ ] **P0-05 — Transporte RAW:** reconciliar los 31 campos de RawSourceOutbox con el adaptador y probar atomicidad, idempotencia, recuperación, SHA-256 y read-back en QA canónico aislado.

## Capa 3 — cierre operativo RAW (2026-12-14)

### Secretos requeridos en Wix Secrets Manager

Registrar/verificar los nombres siguientes en el sitio Wix correcto. **No almacenar valores en Git, documentación, logs ni chat; no imprimir el Client Secret.** La presencia histórica de nombres no demuestra que sus valores actuales sean correctos ni que el Runtime los pueda leer.

| Clave | Valor esperado / procedencia |
|---|---|
| `MM_GRAPH_TENANT_ID` | Tenant Entra autorizado: `f1524d4e-8509-4e25-b280-dc69d338c1f5`. |
| `MM_GRAPH_CLIENT_ID` | Application (client) ID: `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`; confirmar en el registro de aplicación autorizado antes de usarlo. |
| `MM_GRAPH_CLIENT_SECRET` | Secreto vigente generado en Entra para esa aplicación. Cargar directamente en Wix Secrets Manager; nunca copiarlo a este repositorio. |
| `MM_GRAPH_SITE_ID` | `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`. |
| `MM_GRAPH_DRIVE_ID` | Biblioteca canónica `MarianMadrid_RegistroFiscal`: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`. |

`MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` es opcional y debe permanecer ausente/desactivada hasta que se apruebe una prueba sintética aislada. Estos nombres/valores identificadores no acreditan que los secretos estén cargados, vigentes o accesibles desde Runtime: verificar presencia y consumo mediante una prueba que no revele valores.

### Concesión app-only Sites.Selected — operador Entra/M365

La conexión delegada de solo lectura no acreditó el grant efectivo. El siguiente ejemplo se basa en la sintaxis oficial de Microsoft Graph PowerShell. Es una **mutación de permisos** y debe ejecutarla un administrador autorizado, después de confirmar el tenant, el registro de aplicación y la ausencia de una concesión equivalente. No conceder `owner`, `manage` ni `fullcontrol`: el rol solicitado para esta integración es únicamente `write`.

```powershell
Import-Module Microsoft.Graph.Authentication
Import-Module Microsoft.Graph.Sites

$tenantId = "f1524d4e-8509-4e25-b280-dc69d338c1f5"
$siteId = "marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba"
$appId = "7f2fe5bf-b5b2-483a-bafd-d3479e11ffef"
$appName = "MarianMadrid-WixIntegration"

Connect-MgGraph -TenantId $tenantId -Scopes "Sites.FullControl.All"

# Preflight GET-only: revisar grants existentes antes de crear nada.
$existing = Get-MgSitePermission -SiteId $siteId -All
$matching = @($existing | Where-Object {
    $appIds = @(
        $_.GrantedToIdentities | ForEach-Object { $_.Application.Id }
        $_.GrantedToIdentitiesV2 | ForEach-Object { $_.Application.Id }
        $_.GrantedTo.Application.Id
    ) | Where-Object { $_ }
    $appIds -contains $appId
})
if ($matching.Count -gt 0) {
    $matching | Select-Object Id, Roles
    throw "La aplicación ya tiene una entrada de permisos. Revisar roles y no crear un grant duplicado."
}

# MUTACIÓN: ejecutar solo tras aprobación explícita y confirmar que el preflight fue revisado.
$params = @{
    roles = @("write")
    grantedToIdentities = @(
        @{
            application = @{
                id = $appId
                displayName = $appName
            }
        }
    )
}
$grant = New-MgSitePermission -SiteId $siteId -BodyParameter $params
$grant | Select-Object Id, Roles
```

Después de la concesión, volver a consultar `Get-MgSitePermission -SiteId $siteId -All` y guardar evidencia sanitizada de que la aplicación exacta tiene `write` y ningún rol superior. No inferir el grant a partir de consentimiento API a nivel tenant. Referencia oficial: [New-MgSitePermission — Microsoft Learn](https://learn.microsoft.com/en-us/powershell/module/microsoft.graph.sites/new-mgsitepermission?view=graph-powershell-1.0).

### Estructura física SharePoint

La lectura viva del 2026-12-14 encontró ausentes las raíces `05_Paquetes_Gestoria_Trimestral` y `07_Laboral_RD8_2019`, y las rutas QA comprobadas devolvieron 404. No ejecutar aprovisionamientos hasta reconciliar el mapa canónico y aprobar la creación de las raíces; el script de árbol QA no debe crear raíces de negocio no existentes sin esa aprobación. Ejecutar primero `Provision-MarianaMadridRawQaTree.ps1 -VerifyOnly -ApplicationClientId $appId` una vez revisados/corregidos los IDs canónicos y el grant efectivo.

### Estado y barreras

- CI PR #1357, HEAD `f0d1421df64a3ca581207c067cd8224f338c970c`: Backend run 8261, PowerShell run 67, Documentation run 1037 y Secret scanning run 7514, todos `completed/success`.
- CI verde no acredita Wix Runtime, secretos, permisos app-only, árbol físico ni round-trip.
- Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` y `RAW_SOURCE_CAPTURE_MODE="disabled"`; no habilitar cron, productores ni entrega física.
- Los productores reales y sus contratos/fixtures minimizados siguen pendientes. No copiar payloads de reservas, TPV o fichajes sin whitelist, revisión PII y clave idempotente canónica.
- No fusionar PR #1357 ni declarar Capa 3 completa hasta cerrar los gates técnicos y externos documentados en el estado rector.


---

## Actualización de estado — 2026-12-14 (PR #1358)

- [x] PR #1358 integrada en `main` tras Backend offline quality gates **8266 SUCCESS**, Documentation quality **1042 SUCCESS** y Secret scanning **7519 SUCCESS**.
- [x] Merge squash: `3239e85ddeac20a6ca50bff45d4c36c157ffc713`.
- [x] `dispatchRawSourceBestEffort` y tests de éxito, fallo sync/async y logger integrados en Layer 2.
- [ ] Consultar CI post-merge del SHA integrado; el CI de PR no sustituye al post-merge.
- [ ] Cablear productores Bookings/TPV/Cierre Z/Laboral tras revisar contrato real, punto RAW previo a normalización, aislamiento Preview/Live, whitelist PII e idempotencia.
- [ ] Verificar grant app-only Sites.Selected: write y token Runtime contra el sitio canónico.
- [ ] Resolver discrepancia física de raíces 05/07 y rutas QA ausentes; no provisionar sin reconciliación y autorización.
- [ ] Validar secretos Wix sin exponer valores, despliegue Runtime y correspondencia de SHA.
- [ ] Prueba sintética aislada con insert/read-back SHA-256 solo tras autorización y cierre de gates.
- [ ] Implementar replay de cuarentena y pruebas específicas por dominio.
- [ ] Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`, `RAW_SOURCE_CAPTURE_MODE="disabled"`, cron y entrega Graph bloqueados.

La integración de PR #1358 no completa Capa 3 ni acredita Runtime o transporte físico. Estado operativo: **NO-GO**.

---

## Corte de ejecución — 2026-12-14 (PR #1361–#1364)

- [x] Lote A / PR #1361 fusionada: compensaciones no soportadas pasan a revisión manual durable y alertada; export service con autorización staff/dirección.
- [x] Lote B / PR #1362 fusionada: handshake v1, nonce y bridgeId; saneamiento de modales TPV y cierre Z inline.
- [x] Lote D / PR #1363 fusionada: 26 WebMethods TPV en diez módulos usan `Permissions.SiteMember` + guard Staff; dirección adicional para cierre Z y migraciones. Se endurecieron también los WebMethods operativos/admin definidos en el alcance.
- [x] Corrección PR #1364 fusionada: orden Staff → Manager en cierre Z y documentación widget alineada.
- [x] CI PR #1363 sobre HEAD `54d9d431fcc21e19705ec794d2e42663ddeee181`: Layer 1 709, Layer 2 472, suite completa 1516 tests, cero fallos; Documentation quality y Secret scanning SUCCESS.
- [x] CI PR #1364 sobre HEAD `35c59362b49e870bb5bc0b4a8217732572ac4502`: Backend offline quality gates, Documentation quality y Secret scanning SUCCESS.
- [x] Recuento verificado de `src/backend/jobs.config`: **17 entradas**, no 16. Incluye `recoverRawSourceOutboxJob`; su presencia no autoriza activación.
- [ ] **Lote E RAW no completado:** no cablear productores hasta resolver señal backend confiable Preview/Live, contratos de fuente y whitelist PII. Mantener captura deshabilitada.
- [ ] Sincronizar Wix Editor y acreditar SHA Runtime; sitio conocido Draft.
- [ ] Verificar secretos Graph en Wix Secrets Manager sin leer ni exponer valores.
- [ ] Verificar grant app-only `Sites.Selected: write` en el sitio canónico y ACL efectiva; no reutilizar permisos de sitio QA revocado.
- [ ] Reconciliar/crear raíces 05 y 07 solo tras autorización y preflight sin duplicados; luego ejecutar `Provision-MarianaMadridRawQaTree.ps1 -VerifyOnly`.
- [ ] Ejecutar smokes en Wix Preview: reservas simple/dual → rechazo TPV a MEMBER no staff → TPV completo.
- [ ] Round-trip sintético `_QA_SINTETICO` solo después de cerrar ACL, grant, secretos, entorno aislado y autorización específica.
- [ ] Hardware, aceptación fiscal y aprobación del propietario siguen pendientes.

**Anexo teórico de Capa Externa:** no ejecutar sus dominios/rutas en mayúsculas ni sus pasos de limpieza o activación de flags; primero reconciliar con los esquemas vigentes y autorización explícita. No es un runbook operativo.

**Barreras inalteradas:** `EXTERNAL_INTEGRATION_READ_ONLY=true`, `RAW_SOURCE_CAPTURE_MODE="disabled"`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`, `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`, `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false`. No activar cron, escritura externa ni publicación como consecuencia del merge.

**Estado:** RELEASE **NO-GO** comercial/fiscal. Ver [STATE-NOW](STATE-NOW.md) y [guion operador Fase 1](OPERATOR-RUNBOOK-PHASE1-WIX-M365.md).

---

## Histórico — corte anterior al cierre de E2.2

**HEAD verificado de `main`:** `31d02b14209dfdbaaeaa19c053e25dbd311f97b3` (squash PR #1380).
- [x] PR #1376 revisada en SHA `8ded4e09bf73f0478c299c65f956f063e242428d`.
- [x] PR #1377 integrada en SHA `2e7104f3786f3c28868eebeee5003b6d4b802d18`.
- [x] PR #1378 / E2.1 integrada en `02939ceb06f3ce7055fb730c486c400a35cae7f4`: productores eCommerce `orders`, `payments`, `refunds` separados, claim boundary, minimización y tests DI.
- [x] PR #1379 / E2.2 integrada en `439892c93239a931773205a5883a79ec5d6ee0c8`: paridad SharePoint GET-only, recibos limitados a 25, WebMethod Staff+Marian Manager y alertas deduplicadas.
- [x] Contrato canónico E2.2: `sourceSystem="WIX_ECOMMERCE"`; el writer deriva `eventKey` desde sistema/dominio/eventId.
- [x] CI PR #1379: Backend [8371 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49384924159), Gitleaks [7624 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49384924135), Documentation [1117 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49384924016).
- [x] CI post-merge E2.2: Backend [8372 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49385262044), Secret scanning [7625 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49385262031), Documentation [1118 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49385261775).
- [x] PR #1380 / E3.0 integrada en `31d02b14209dfdbaaeaa19c053e25dbd311f97b3`: preflight estático Frontend ↔ Editor, rutas ONLINE/PRESENCIAL, `PRICING_PLAN`, query Preview y handshake de cinco widgets; amplía `RUNTIME-TEST-PLAN.md` y QA-EXECUTION-MATRIX.
- [x] CI PR #1380: Backend offline [8373 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49386542938), Documentation [1122 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49386542941), Secret scanning [7626 SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49386543001). Layer 1/2, suite completa, P0, SDK y ESLint SUCCESS.
- [ ] CI post-merge E3.0: no se detectó run asociado al SHA en la consulta realizada; verificar si el workflow de push está configurado para este cambio antes de cerrar esa evidencia.
- [ ] Confirmar sincronización/read-back del SHA Velo en Wix Editor y ejecutar los casos Preview autorizados.

### Gates que siguen pendientes del operador humano

- [x] Conexión Wix comprobada read-only: sitio Marian Madrid Peluquería y Estética, Site ID correcto, estado Draft, Editor clásico, Velo habilitado, Bookings y Stores V3 instalados. No se ha sincronizado ni publicado código.
- [ ] Wix Draft/Preview: sincronizar el SHA exacto, comprobar la URL exacta `https://www.marianmadrid.es/tpv?rc=test-site`, identidad QA, read-back y rechazo backend de MEMBER no Staff.
- [ ] Runner TPV Preview: conservar `WIX_TPV_STORAGE_STATE_JSON` como secreto y empezar en `read-only`; no habilitar `session-open`/`e2e` hasta verificar las siete variables de autorización/fondo y el aislamiento efectivo.
- [ ] Ventana RAW 15 min: el símbolo real es `openRawSyntheticCaptureWindow` (no `openRawSyntheticQaWindow`). El gate actual `RAW_SOURCE_CAPTURE_MODE="disabled"` impide abrirla; no cambiar el invariante en esta fase.
- [ ] MFA en `admin@marianmadrid.es` y `marian@marianmadrid.es`; verificar cuenta Break Glass.
- [ ] Crear/verificar rol SharePoint `Wix_AppendOnly_SinBorrado` sin Eliminar elementos, Eliminar versiones ni Editar elementos; obtener read-back de ACL efectiva.
- [ ] Activar versionado principal ≥ 500 versiones en `MarianMadrid_RegistroFiscal`.
- [ ] Decidir Purview/licencia: validar capacidad real de Business Premium o add-on; documentar límite de retención si no hay bloqueo WORM acreditado.
- [ ] Crear/verificar `MM_EventKey` con índice y unicidad.
- [ ] Resolver `Integrantes: roles []`; no inferir permisos de ese resultado.
- [ ] Inventariar PA-01..PA-05 y prohibir escritores paralelos por dominio/ruta entre Power Automate, Wix, cron, Graph y operador.
- [ ] Verificar árbol `_QA_SINTETICO/AAAA/MM` en raíces autorizadas 05/06/07/08 con `Provision-MarianaMadridRawQaTree.ps1 -VerifyOnly`. No crear rutas ausentes sin reconciliar el allowlist; el transporte RAW actual cubre 06/07/08 y 05 es área de paquetes trimestrales.
- [ ] Completar Playwright Preview para compra de bono PRICING_PLAN (QA-013), agenda dual/concurrencia (QA-011/QA-012), devolución Runtime (QA-040), preservación de `?rc=test-site` y round-trip físico Capa 3.
- [ ] Mantener `RAW_SOURCE_CAPTURE_MODE="disabled"`, `EXTERNAL_INTEGRATION_READ_ONLY=true`, AEAT/fiscal/staff writes bloqueados y **RELEASE: NO-GO**.

### Limpieza QA y cutover — directriz corregida 2026-12-16

- [x] Directriz del propietario: en Draft no se exige backup persistente, snapshot recuperable CMS ni campos retroactivos `recordNature/testRunId` para editar/borrar registros existentes.
- [ ] Confirmar colección propia allowlisted, estado Draft y autorización server-side antes de la operación.
- [ ] Respetar hooks, DAL y restricciones por colección. La excepción Draft no deroga controles de producción ni autoriza Wix Apps.
- [ ] Conservar trazas estructuradas ligeras sin PII; no usar `RegistroIntegracion` ni `ControlOperativo` como almacén de snapshots.
- [ ] Antes del cutover, probar rechazo en `PRODUCTION_LOCKED`, restauración/verificación de restricciones y aprobación expresa.
- No hacer wipe global ni borrar ledgers, cierres o registros protegidos por append-only.
