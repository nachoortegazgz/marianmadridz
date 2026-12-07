# Estado actual — Marian Madrid

**Corte:** 2026-12-07 (acceso TPV y bridge HTML↔Velo corregidos; CI main SUCCESS; Runtime Wix pendiente)  
**Repositorio:** `nachoortegazgz/marianmadridz` · rama `main`  
**Referencia viva:** rama `main` (consultar HEAD en GitHub antes de cada intervención).  
**Último SHA de código/workflow con CI SUCCESS en main:** `06dfdc64d88b49ce77970bf13cc5bd61a596dd17`.    
**Release:** **NO-GO comercial**.

**Último commit funcional en main (merge PR #1035):** `06dfdc64d88b49ce77970bf13cc5bd61a596dd17` (`fix(tpv): align access with native Wix page roles`). Backend offline quality gates `47853871196` SUCCESS; Gitleaks `47853870978` SUCCESS.

## Corrección de acceso TPV — 2026-12-07

- [Declarado por el propietario] La página TPV usa permisos nativos de Wix para los roles `PROPIETARIO MIEMBROS ROL` y `STAFF MIEMBROS ROL`; ambos pueden operar todas las funciones TPV.
- [Verificado en código en main `06dfdc6`] Los diez módulos TPV v3 declaran `Permissions.Anyone`; ninguno invoca guards por usuario/rol. `getMyCajeroContext()` es atribución opcional; `MapaStaff` no autoriza. Los límites GCRA son antiabuso, no RBAC.
- [Verificado en código] Los helpers legacy `isCajero/requireCajero` permanecen en módulos no TPV v3 (caja/fiscalidad y administración); no deben confundirse con controles del TPV ni importarse desde sus diez WebMethods.
- [No comprobado] No se ha leído la configuración de permisos del Dashboard Wix ni se ha probado con sesiones reales de ambos roles en Preview/Published. La declaración de roles procede del propietario.
- [Límite técnico] `Permissions.Anyone` no hereda la visibilidad nativa de página: los WebMethods pueden invocarse directamente por quien conozca sus contratos. No añadir guards de rol en código según la decisión del propietario; mantener esta limitación explícita.

## Revisión de comunicación TPV — 2026-12-07

- [Verificado en código, integrado en main por PR #1035] Se detectó una incompatibilidad de protocolo: el HTML generaba nonce de 16 bytes/32 hex, mientras el controlador exigía 32 bytes/64 hex (`requireNonce: true`). Corregido: nonce 256-bit con `crypto.getRandomValues`; ausencia de CSPRNG falla cerrada sin enviar READY.
- [Verificado en código, integrado en main por PR #1035] Handshake actualizado de 120 envíos fijos cada 500 ms a backoff exponencial 250/500/1.000/2.000/4.000 ms (cap 4.000), con presupuesto 60 s y margen de 5 s frente al watchdog Velo 65 s. El primer envío sigue siendo inmediato.
- [Verificado en código, integrado en main por PR #1035] El backoff de carga de contexto ya existente (500 ms, 1.000 ms; máximo 4.000 ms, tres intentos) ahora cancela y libera la espera si el bridge se destruye o sustituye.
- [Verificado en código, integrado en main por PR #1035] Los timeouts de bootstrap no disparan un segundo intento porque Wix no permite cancelar el WebMethod ya enviado; se evita multiplicar lecturas concurrentes. El backoff queda reservado a fallos recuperables del callback.
- [Verificado en código, integrado en main por PR #1035] Eliminado `pendingRequests`: el Map solo recibía set/delete y no participaba en la búsqueda ni validación de respuestas. La correlación real permanece en el listener temporal de cada petición y en messageId/requestId.
- [Verificado en código, integrado en main por PR #1035] Timeouts explícitos por operación: SESSION_OPEN 60 s; SESSION_RECONCILE, CASH_MOVEMENT y SALE_READBACK 45 s; operaciones de cobro/devolución/cancelación 60 s; TICKET_Z 55 s; 30 s por defecto. Son presupuestos de espera del cliente, no métricas de latencia Runtime.
- [Verificado en código] El iframe valida parent source/origen HTTPS, nonce, bridgeId, versión y correlación; no usa `postMessage(..., "*")`. El controlador valida allowlist, nonce, versión, bridgeId del peer y correlación. Las operaciones de escritura no se reintentan automáticamente ante timeout incierto.
- [Verificado en CI main] Backend offline quality gates `47853871196`: Layer 1 = 40 suites / 546 PASS / 0 FAIL; Layer 2 = 21 suites / 278 PASS / 0 FAIL; suite completa = 122 suites / 1.102 PASS / 0 FAIL; ESLint SUCCESS. Gitleaks `47853870978` SUCCESS.
- [No comprobado] Wix Preview/Published Runtime y sincronización manual del HTML Component pendientes. CI offline no acredita handshake E2E ni permisos reales de página.

## Backlog TPV consolidado — auditoría 2026-12-07

[Verificado en documentación GitHub] Los 22 hallazgos de la auditoría TPV/Wix están incorporados en [TPV-AUDIT-IMPLEMENTATION-BACKLOG](TPV-AUDIT-IMPLEMENTATION-BACKLOG.md) y referenciados desde la checklist operativa. Se ordenan por dependencias: baseline (#416/#972 y discrepancias de snapshots), ledger/caja/Cierre Z, Orders/Payments/refunds, Bookings/CitasF2/dual, fiscalidad/privacidad/jornada y Runtime/UI/hardware.

[No comprobado] No se ha implementado código para resolver estos hallazgos ni se han ejecutado nuevas pruebas o Runtime como parte de esta consolidación. Los 22 puntos permanecen pendientes. El estado global sigue NO-GO comercial.

## 1. CI verificado

<badge color="success">CI offline SUCCESS</badge>

| Control | Run | Resultado |
|---|---:|---|
| Backend offline quality gates | [47823327654](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47823327654) | SUCCESS |
| Gitleaks full-history scan | [47823327590](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47823327590) | SUCCESS |
| CI offline + sintaxis runner/URL guard | [47824220570](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220570) | SUCCESS (PR #1009 head) |
| Gitleaks PR #1009 | [47824220571](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220571) | SUCCESS |
| CI offline tras merge #1010 | [47825861004](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47825861004) | SUCCESS (main `251d711`) |
| Gitleaks tras merge #1010 | [47825860877](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47825860877) | SUCCESS |
| CI offline tras merge #1012 | [47828192214](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47828192214) | SUCCESS (main `d62f458`) |
| Gitleaks tras merge #1012 | [47828192259](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47828192259) | SUCCESS |
| CI offline tras merge #1028 | [47835656086](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47835656086) | SUCCESS (main `0325ce3`) |
| Gitleaks tras merge #1028 | [47835655491](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47835655491) | SUCCESS |
| Gitleaks tras merge #1016 | [47833968551](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47832101294) | SUCCESS |
| CI offline ampliado SharePoint | [47827517805](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47827517805) | SUCCESS (PR #1012 head `bbad89f`) |
| Gitleaks PR #1012 | [47827517830](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47827517830) | SUCCESS |
| CI offline tras merge #1035 | [47853871196](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47853871196) | SUCCESS (main `06dfdc6`) |
| Gitleaks tras merge #1035 | [47853870978](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47853870978) | SUCCESS |

**Salida literal del push main `47835656086` sobre `0325ce37df66700bef43bb4492a535881a78372d`:**
- Layer 1: 40 suites · 541 PASS · 0 FAIL.
- Layer 2: 21 suites · 278 PASS · 0 FAIL.
- Suite offline completa: 122 suites · 1.096 PASS · 0 FAIL.
- SDK eCommerce cart, transactions y TPV: SUCCESS.
- ESLint y npm audit: SUCCESS.
- Gitleaks full-history: run `47835655491` SUCCESS.

El run anterior [47822718174](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47822718174) falló con 1.085 PASS / 1 FAIL por una aserción demasiado amplia que prohibía la mera lectura de `WIX_STORAGE_STATE_PATH`. Se corrigió para comprobar que la variable está vacía y que no se usa `storageState`; el run posterior de main quedó verde.

El push posterior al merge #1028 volvió a ejecutar el workflow completo sobre `0325ce3`: 40 suites / 541 PASS en Layer 1; 21 / 278 en Layer 2; 122 / 1.096 PASS / 0 FAIL en suite completa; SDK, ESLint, npm audit y Gitleaks SUCCESS.

## 2. Integración de código en main

[Verificado en código]

- **Recuperación fiscal POS:** `src/backend/crons.js` vuelve a consultar el pedido Wix y comprueba su canal nativo. Solo `WEB` permite recuperación automática; POS, canal vacío o no verificable requieren conciliación manual. Test de regresión `CRON-FISCAL-RECOVERY-05`.
- **SharePoint Graph:** `ensureTargetFolder()` crea todos los segmentos de las dos rutas allowlist; `@microsoft.graph.conflictBehavior=fail` está en la query URL de creación de carpetas. Tests contractuales incorporados.
- **Smoke público:** workflow `.github/workflows/wix-published-site-runtime.yml`, sin trigger `pull_request`; solo HTTPS, allowlist, navegación anónima read-only. No se ha ejecutado smoke web en este corte.
- **Runner TPV autenticado:** `scripts/wix-published-site-tpv-e2e.mjs`, modo `read-only` por defecto. Los modos de escritura requieren flags explícitos, secretos privados y verificación real de automatizaciones/efectos externos. No ejecutado en Wix Runtime.
- **Privacidad QA:** nombre/email/teléfono del cliente QA se leen de secretos privados `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL`, `WIX_QA_CUSTOMER_PHONE`; no están hardcoded ni se incorporan a informes.
- Wix CLI Preview y Playwright Editor retirados: eliminados runner/PTY/workflow Preview, `playwright.config.js`, setup de autenticación del Editor, spec de navegación y README asociado; retirados dos harnesses manuales Preview sin consumidores. El helper webhook queda como `.harness.js` y no se descubre como spec Playwright. Los gates siguen ejecutando `*.test.mjs` con `run-all.mjs`.
- **Cierre Z:** tests contractuales cubren el flujo manual y el recuento; no se ha ejecutado Cierre Z en Runtime.

## 3. PRs y ramas

**PR revisadas hasta #1034:** #1028 y #1031/#1033 integradas; #1024, #1026, #1027 y #1032 cerradas como supersedidas/no fusionadas. #1034 documenta la correlación Wix Orders/Bookings V2 y la acción Runtime pendiente. Consultar GitHub para el estado vivo de PR abiertas.

Motivos principales:
- Ramas divergidas con conflictos o sin checks en su HEAD.
- Duplicidad entre candidatas con el mismo SHA.
- PR fiscal antigua que reintroducía resolución de operador/rol TPV y Wix Preview, contraria a decisiones vigentes.
- Cambios ya integrados selectivamente y sustituidos por documentación rectora actual.

## 4. Entornos y pruebas

- **CI/offline:** verificado en el SHA indicado.
- **Smoke web pública:** workflow y crawler versionados; no ejecutado en esta intervención, cuyo alcance fue offline.
- **TPV publicado autenticado:** runner versionado, modo read-only por defecto; no ejecutado.
- **Escrituras QA E2E:** no ejecutadas en este corte.
- **Wix Runtime autenticado / persistencia:** no acreditado; sincronización/despliegue del SHA main al sitio publicado no verificado.
- **Bookings simple/dual y gap:** tests offline existentes; E2E Runtime y read-back no acreditados.
- **TPV / caja / Cierre Z:** tests offline existentes; ciclo completo Runtime, conciliación y hardware no acreditados.
- **SharePoint:** contrato y transporte Graph ejercitados offline con mock determinista: creación de carpeta, upload, read-back SHA-256, conflicto 409 y mismatch fail-closed; 3 tests PASS. Permiso Graph write, tenant real, metadatos y read-back real no acreditados.
- **CajaActual / #416:** `reconciliarCajaLegacy` integrado; contexto autenticado, rate-limit, locks, elegibilidad estructural/ledger, bootstrap cerrado, read-back y auditoría append-only con atribución del operador. Core/contratos y writer probados offline sobre CMS mock; `payload.legacySource` conserva snapshot y `payload.source` identifica `TPV_WEB_METHOD`. Lectura CMS consistente por Data Items API completada: singleton `PRUEBA/OPEN/ONLINE`, sin sessionId y sin actividad/importes; `MovimientosCaja=0`, `TransaccionesTPV=0`, sin lock fiscal activo. Wix Orders/Bookings V2 correlacionados: #10033 POS/FULLY_REFUNDED con booking CANCELED/PAID frente a CitasF2 CONFIRMED/PENDING_LEDGER/0 €; #10032 POS/PAID mixto Stores+Bookings con booking CANCELED/PAID frente a CitasF2 CONFIRMED/PENDING_LEDGER/0 €. Tres compensaciones PENDING_RECOVERY/attempts=0; una refund compensation carece de orderId/refundId/transactionId/fiscalPayload y no tiene vínculo probado. 3 asientos y 1 cierre Z son sintéticos, no settlement. Se ha leído CMS real solo por API read-only; no se ha invocado la WebMethod ni escrito desde Wix Runtime.
- **Fiscal / SIF / Veri*Factu:** no aceptado ni habilitado como flujo productivo.
- **Hardware:** impresora, cajón y terminal físico no comprobados.

## 5. Issues que requieren relectura antes de actuar

- [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416): implementación y pruebas offline completas; snapshot CMS y correlación nativa Wix Orders/Bookings V2 realizados en read-only. #10033 es POS/FULLY_REFUNDED; su booking nativo CANCELED/PAID discrepa de CitasF2 CONFIRMED/PENDING_LEDGER (0 €). #10032 es POS/PAID mixto Stores+Bookings; su booking CANCELED/PAID discrepa de CitasF2 CONFIRMED/PENDING_LEDGER (0 €). Tres compensaciones siguen PENDING_RECOVERY/attempts=0; una refund compensation no contiene IDs de origen. Pendiente verificar en el sitio publicado que el botón `Regularizar caja inicial` aparece solo con `projectionStatus=LEGACY_UNVERIFIED`, confirmar la acción desde sesión autenticada y comprobar read-back. La respuesta exitosa + read-back son la evidencia de que el frontend/backend actual están desplegados; no inferirlo desde GitHub main. No reintentar compensaciones ni crear asientos/rectificativas.
- [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164): bridge/calendario.
- [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209): SIF/Veri*Factu.
- [#972](https://github.com/nachoortegazgz/marianmadridz/issues/972): pedidos POS históricos; no importarlos automáticamente al ledger TPV.

## 6. Decisiones operativas vigentes

1. Sitio QA designado: `https://www.marianmadrid.es`; clasificación QA solo cambia por orden expresa del propietario.
2. Smoke público anónimo read-only; no login, reservas, ventas, pagos, cancelaciones, escrituras CMS ni notificaciones.
3. No usar Wix CLI Preview como requisito ni fallback.
4. Una sola lógica de dominio para pruebas y operación; fixtures/adaptadores sustituyen dependencias externas, no reglas.
5. No cargos/capturas bancarias reales ni remisiones AEAT no autorizadas.
6. No borrar ledgers ni cierres append-only; rectificar mediante eventos trazables.
7. Cierre Z manual en el flujo de negocio y arqueo separado por medio de pago.
8. No declarar Runtime PASS, conciliación, conformidad fiscal o GO comercial por CI offline.

**Decisión vigente: NO-GO comercial.**


## Consolidación Capa 3 Wix → SharePoint — 2026-12-07

**Estado de misión tras comprobaciones en Entra y SharePoint.** Esta sección prevalece para el estado operativo Capa 3 de este documento y debe leerse junto con [el dossier de implementación](integraciones/CAPA3-SHAREPOINT-IMPLEMENTATION-STATE-2026-12-07.md) y [la arquitectura real](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).

### Hechos completados y verificados

- [Verificado en GitHub] Existe en `main` el flujo de exportación Capa 3: contrato determinista/manifest/SHA-256, outbox append-only en Wix `RegistroIntegracion`, coordinador PREPARE/DELIVER/VERIFY y adaptador Microsoft Graph. Los tests de Graph/outbox son offline/mock; no son una entrega real.
- [Verificado en CI documentada] La última ejecución registrada para el cambio funcional de main indicada en este documento fue CI offline y Gitleaks SUCCESS. No equivale a Runtime Wix ni a E2E SharePoint.
- [Verificado en SharePoint connector, 2026-12-07] El sitio `MarianMadridCumplimiento` existe y su Site ID coincide con el documentado. La biblioteca `MarianMadrid_RegistroFiscal` existe y su Drive ID coincide con el documentado. También existe otra biblioteca `Documentos`; no es el destino de Capa 3.
- [Verificado en Entra portal mediante sesión administrativa, 2026-12-07] La app `wix-marianmadrid-capa3-sync` existe en el tenant MARIANMADRID.EU. Microsoft Graph `Sites.Selected` tipo Application aparece con admin consent Granted.
- [Verificado en Entra portal, 2026-12-07] La inspección visual de la ficha de Enterprise Application no mostró un grant específico de sitio. **Límite de evidencia:** esa vista no es una consulta autoritativa del recurso `/sites/{site-id}/permissions`; por ello, registrar el grant como **no verificado**, no como ausencia demostrada. Hay que consultar directamente los permisos del sitio y comprobar principal + rol.
- [Verificado en código] Los cinco secretos que consume el adaptador son `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID` y `MM_GRAPH_DRIVE_ID`. `MM_GRAPH_FOLDER_PATH` no es requerido; las rutas se derivan de una allowlist.

### Pendientes y bloqueos

1. [BLOQUEANTE] Consultar el recurso de permisos del sitio `GET /sites/{site-id}/permissions` y comprobar si existe una entrada cuyo `application.id` sea el Client ID de Wix y cuyo rol incluya `write`. Si no existe, aprovisionar únicamente ese grant para el Site ID exacto, con identidad administrativa separada/temporal y privilegios mínimos. No ampliar la app Wix a `Sites.ReadWrite.All` ni `Sites.FullControl.All`.
2. [BLOQUEANTE] Verificar en Wix Secrets Manager la presencia y correspondencia de los cinco nombres canónicos anteriores, sin leer, imprimir ni copiar valores secretos. Corregir únicamente valores erróneos tras comprobar tenant/site/drive.
3. [BLOQUEANTE] Confirmar el contrato de clasificación: el constructor actual produce `SYNTHETIC_TEST` para datos marcados como sintéticos y no produce `PRODUCTION_CANDIDATE`. No habilitar paquetes productivos ni inferir clasificación por fecha.
4. [PENDIENTE] Aprobar semánticamente el mapeo del tipo interno `ACCOUNTING_QUARTERLY` a la Choice `TipoDocumento`; no enviar ese valor, ni asumir que equivale a `Paquete`.
5. [PENDIENTE] Validar las columnas SharePoint que realmente se escribirán, sus nombres internos, tipos y obligatoriedad. No dar por verificados los 13 campos solo por la declaración del ADR.
6. [PENDIENTE] Ejecutar una prueba controlada sintética en `_QA_SINTETICO` usando la identidad app-only de Wix: token, lectura del sitio/biblioteca, carga de artefacto no sensible, lectura posterior de bytes/metadatos y SHA-256 coincidente. Correlacionar `traceId`, IDs, eTag/version y eventos Outbox. No tocar el histórico.
7. [PENDIENTE] Confirmar despliegue/sincronización del código en Wix Runtime y ejecutar E2E desde Wix. Solo después, decidir activación de cron.

### No realizado / salvaguardas

- No se concedió ni modificó ningún permiso Entra/SharePoint en esta intervención.
- No se configuraron ni revelaron secretos Wix.
- No se cargaron archivos, crearon carpetas ni modificaron metadatos en SharePoint.
- No se activaron cron jobs ni Power Automate.
- No se ejecutó una prueba app-only desde Wix Runtime.
- No se modificaron datos de origen Wix ni el histórico de SharePoint.

**Estado global Capa 3: código preparado; destino e IDs verificados; consentimiento Graph Sites.Selected verificado; grant site-specific write pendiente de consulta autoritativa; secretos Wix, clasificación productiva y prueba Runtime/E2E pendientes. NO-GO para activación productiva.**
