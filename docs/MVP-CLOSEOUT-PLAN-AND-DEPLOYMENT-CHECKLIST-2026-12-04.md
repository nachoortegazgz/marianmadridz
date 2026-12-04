## ACTUALIZACIÓN RECTORA — DESPLIEGUE Y CUENTA ATRÁS (04-12-2026, 21:05 CET)

> Este bloque prevalece sobre SHA, métricas, estados y secuencias históricas que aparezcan más abajo. Fuente del documento SharePoint: [CAPA_EXTERNA_PLAN.md](CAPA_EXTERNA_PLAN.md). Estado resumido: [STATE-NOW.md](STATE-NOW.md). La cuenta atrás contiene **10 hitos**; no se marca un hito Runtime por tener código o CI verde.

## Estado de partida verificado

- GitHub `main`: `479cc1defe66985050817ec1998189304798e6ce` (renombrado del documento de Capa Externa; el código operativo viene del commit `f0ee1363` y de PR #940).
- PR #940: MERGED en `c6fc0fb`. PR #941: abierta, `mergeable=true`, HEAD `af2b5e3e`; no está fusionada.
- CI de `main` en el SHA actual: backend quality gates SUCCESS (run [47413615255](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47413615255)) y secret scan SUCCESS (run [47413615401](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47413615401)). La última métrica exacta verificada para el mismo código de `main` (commit base `48edda3a`, antes de los commits documentales) es 118 suites / 1.057 PASS / 0 FAIL, ESLint SUCCESS. No equivale a Runtime.
- Wix GetSiteContext: Marian Madrid está **Published**, plan Premium, Editor clásico, Velo activo; última actualización indicada por Wix: 04-12-2026 17:34. No se ha acreditado que el SHA de `main` esté sincronizado con Editor/Published ni se ha ejecutado Preview autenticado.
- [Wix read-only query 04-12-2026 (lectura live de esta intervención)] Confirmación actual de la precondición: `CajaActual` total=1, `_id=SINGLE_ITEM_ID`, `singletonKey=CAJA_PRINCIPAL`, `recordNature=PRUEBA`, `cashRegisterStatus=OPEN`, `snapshotSource=ONLINE`, sin `sessionId`, `openingCashAmount=0`, `sequenceCounters={creditNote:0,invoice:0,ticket:0}`, `conceptOperations=[]`; `TransaccionesTPV=0` y `MovimientosCaja=0`. El importe legacy 0 no se toma como fondo inicial: el fondo se introduce tras conteo físico.
- Snapshot Wix read-only fechado 04-12-2026: `CajaActual` 1 singleton legacy `PRUEBA/OPEN/ONLINE`, sin sesión/metadatos TPV v3; `TransaccionesTPV` 0; `MovimientosCaja` 0; `ControlOperativo` 119 (3 compensaciones `PENDING_RECOVERY`, 13 `TPV_TEST_RUN` históricos); `CitasF2` 17 (2 `PENDING_LEDGER`, 0 €); `TPV_TEST_SESSION_LOCK` 0. No se han ejecutado writers, pagos, pedidos, reservas ni crons en esta intervención.
- Se detectó y corrigió en PR [#942](https://github.com/nachoortegazgz/marianmadridz/pull/942) la brecha UI/backend: el snapshot read-only ahora expone como abrible solo el singleton legacy exacto que el writer sí sabe reconciliar. CI PR: 118 suites / 1.059 PASS / 0 FAIL; ESLint SUCCESS; contrato TPV estático 14 PASS / 0 FAIL; secret scan SUCCESS. PR abierta y mergeable; aún no integrada en main. No es Runtime.

## Cuenta atrás: 10 hitos de despliegue

1. **Preview autenticado — apertura controlada y read-back (HITO ACTUAL).** Verificar fingerprint/código instalado, operador autorizado y estado inicial mediante `CASHIER_STATE`. La interfaz debe habilitar exclusivamente el singleton legacy exacto `SINGLE_ITEM_ID / CAJA_PRINCIPAL / PRUEBA / OPEN / ONLINE`, sin sesión. Abrir desde la UI con el efectivo inicial contado y confirmado. El workflow manual `mode=session-open` exige `opening_cash` explícito (sin default), autorización de escritura, sitio QA confirmado y efectos externos protegidos; invoca la UI real, valida `persisted=true` y `CASHIER_STATE` y termina tras el read-back, sin movimiento adicional, venta, pago, Ticket X/Z ni devolución. El modo `e2e` completo también exige importe explícito; se elimina el 300 € hardcodeado. Aceptación: read-back de sesión `ABIERTA`, movimiento de apertura con importe/idempotencyKey correctos, auditoría correlacionada y `CajaActual=CANONICAL/ABIERTA` con el mismo `sessionId`. Ante `TPV_SESSION_OPEN_READBACK_INCOMPLETE` o resultado incierto, no reintentar a ciegas: consultar los cuatro recursos y recuperar por idempotencia. No asumir 300 € ni reutilizar importes de la proyección antigua.
2. **Venta TPV V1.** Venta pendiente, read-back, cobro offline (efectivo/tarjeta externa/Bizum externo) o cancelación; verificar Orders, `TransaccionesTPV`, ledger y estado final. Sin pasarela integrada ni split tender.
3. **Movimientos y cierre.** Entradas/salidas, Ticket X, cierre Z, bloqueo post-cierre, exportación keyset y auditoría; conciliar sesión, secuencia y hash.
4. **Devoluciones.** Devolución en efectivo V1, idempotencia/replay y conciliación con Orders/Refunds; los reembolsos por tarjeta/Bizum externos requieren comprobante del proveedor y quedan fuera de automatización hasta integrar PSP.
5. **Reservas.** E2E Bookings V2 simple y dual (F1 + gap + F2, mismo profesional), add-ons, pagos nativos, cancelación y reprogramación; read-back Bookings y `CitasF2`.
6. **Saneamiento #416.** Resolver individualmente las 2 proyecciones `CitasF2/PENDING_LEDGER` y las 3 compensaciones `PENDING_RECOVERY` tras inspeccionar su origen. Prohibido lanzar el cron global mientras mezcle compensaciones fiscales de distinta naturaleza.
7. **Identidad, calendario y automatizaciones.** Verificar roles nativos, colaboradores/miembros autorizados, handshake de iframe y automatizaciones Wix (#211/#164); comprobar ausencia de correos/efectos externos no deseados.
8. **Decisión fiscal #209.** Aprobación del titular/asesoría sobre facturación delegada a Wix Invoices/sistema externo o SIF/Veri*Factu propio. No declarar conformidad ni activar remisión AEAT sin configuración, pruebas oficiales y requisitos legales completos.
9. **Hardware y smoke Published.** Impresora, cajón, datáfono/lector y operación real de apertura-venta-cierre; fingerprint Git↔Wix, monitorización, recuperación y aceptación de Release Readiness. Mantener NO-GO hasta superar los gates aplicables.
10. **FASE FINAL — Capa Externa M365 / SharePoint.** Integración unidireccional Wix → outbox `RegistroIntegracion` → Microsoft Graph/SharePoint, con read-back y SHA-256, sin sobrescritura; Power Automate solo para avisos/aprobaciones/tareas, no como SSOT. Antes de conectar: confirmar siteId, biblioteca/drive y rutas reales; resolver discrepancia documental entre el sitio actual descrito como **“Marian Madrid - Archivo de Cumplimiento”** y el nombre lógico histórico **“MarianMadrid-Administracion”**; aprobar clasificación, matriz de permisos, versionado, retención y destinatarios; inventariar flujos reales. Clasificar los 33 elementos de `MarianMadrid_RegistroFiscal` antes de mover/borrar; conservarlos intactos mientras tanto. No ejecutar Script Delta ni crear `Sys_*` sin aprobar modelo y permisos. Si se usa identidad de aplicación, conceder solo `Sites.Selected` y permiso `write` específico sobre el sitio tras aprobación expresa; nunca `Sites.ReadWrite.All`. Configurar secretos `MM_GRAPH_*` en Wix Secrets Manager, no en Git ni frontend. Validar paquete → Graph → descarga/read-back → checksum → evento `C3_PACKAGE_VERIFIED` → acuse/revisión. No presentar borradores como facturas, diario PGC ni registros AEAT.

**Regla de cierre de la Capa Externa:** el código de outbox/transporte Graph está documentado como implementado, pero secretos, identidad/permisos, tenant/site/drive, Power Automate y Runtime E2E no están acreditados. La estructura de carpetas ya creada no equivale a transporte operativo. Esta fase es la última del despliegue integral y no bloquea la apertura diaria del MVP TPV/agenda mientras no se defina como requisito contractual de lanzamiento.

**Condición para ejecutar Hito 1 en Preview:** se necesita operador real autorizado, acceso autenticado al Preview correspondiente y el importe físico exacto contado para el fondo inicial. Las lecturas son no destructivas; la apertura sí escribe CMS. No se ejecuta por REST ni se edita `CajaActual` manualmente.

---

> **ACTUALIZACIÓN CONSOLIDADA — 2026-12-04.** Estado vivo: [STATE-NOW](STATE-NOW.md). `main` = `f0ee1363b7c1f2006f4ef4ed7a984b441e4d8ee4`; CI del HEAD: 119 suites / 1.062 PASS / 0 FAIL, ESLint y secret scan SUCCESS. PR [#940](https://github.com/nachoortegazgz/marianmadridz/pull/940) abierta; HEAD de código/test `03f91a5e` verificado con backend quality gates SUCCESS (119 suites / 1.062 PASS / 0 FAIL), contrato TPV estático SUCCESS y Gitleaks SUCCESS. El workflow TPV no dispone de credenciales Wix y no acredita Runtime. Release: **NO-GO comercial**.
>
> **Consolidación de `bugstpv.md` y auditorías posteriores.** El adjunto del 28-11 es evidencia histórica, no una lista vigente de bugs. Corregidos en código/CI o superados por el contrato actual: orderId raíz en conciliación Bookings; idempotencia de webhooks de refund; paginación de crons; regex de zona horaria; doble liberación de locks; ciclo de clave `tpv_key_SALE` para PENDING persistido; exportaciones keyset conectadas al controlador; cierre Z TPV unificado con movimiento/proyección; estados de venta compatibles; capabilities y errores de auditoría. Se elimina ahora el simulador puro de pagos y su test aislado: no tenía WebMethod ni consumidores operativos; la prueba no validaba el flujo de venta real. Mantener como pendientes de Runtime: TPV-3 venta→cobro/cancelación→read-back, TPV-34 límite de `event.origin` del wrapper Wix, TPV-38 prueba de auditoría por medio y los flujos de devolución externa/proveedor. Descuentos, tarifa libre, bonos, gift cards y split tender siguen fuera del alcance V1 deliberadamente. El endpoint legacy `exportarMovimientos` se conserva hasta rastrear consumidores Wix externos; no retirarlo por ausencia de referencias internas.
>
> **Ledgers y bloqueos.** `MovimientosCaja` sigue siendo colección física compartida, separada por `recordSource=TPV_LEDGER`; `cajas.web.js`, `eventLog.js` y `fiscalAggregator.web.js` excluyen TPV de la cadena fiscal, mientras el writer TPV consulta exclusivamente su origen. `CajaActual.sequenceCounters` se preserva. El lock global TPV serializa solo los append físicos necesarios para la secuencia/hash; el lock de sesión limita concurrencia a la sesión y el lock de proyección protege la actualización corta del singleton compartido. Las lecturas no adquieren esos locks. No hay un gate global que bloquee consultas, reservas o preparación de ventas. No existen métricas Runtime de contención/latencia; no eliminar los locks sin sustituir la garantía de secuencia y CAS.
>
> **#416 — estado Wix read-only 04-12-2026.** `CajaActual`: una fila `PRUEBA/OPEN/ONLINE`, sin sesión ni metadatos TPV v3; `ControlOperativo`: 119 filas, 3 compensaciones fiscales pendientes; `CitasF2`: 17 filas, 2 proyecciones `PENDING_LEDGER` de 0 €; `TransaccionesTPV` y `MovimientosCaja`: 0 filas; `MapaStaff`: 5 filas, sin `CONFIG_SISTEMA`. Pedidos POS correlacionados previamente: #10033 `FULLY_REFUNDED` (18,15 €) y #10032 `PAID` (92,45 €). No se han ejecutado writers ni crons.
>
> **Siguiente hito técnico.** La ruta canónica ya existe: tras autenticar operador y validar la previsualización, `abrirSesionCaja()` ejecuta `reconcileUnverifiedPruebaCajaActual()` bajo lock; solo normaliza el singleton exacto `PRUEBA/OPEN/ONLINE`, sin sesión y con cero transacciones/movimientos TPV, preserva identidad/contadores/resumen histórico, hace read-back y exige `CANONICAL_BOOTSTRAP/CERRADA/canStartSession=true`. Después inicializa y abre sesión con el importe confirmado, registra apertura y auditoría. No llamar al writer por REST ni editar CMS directamente. El paso Runtime requiere operador autorizado y el importe de apertura real de la prueba; no se inventa ese importe.
>
> **Orden de despliegue.** 1) Preview autenticado: apertura controlada y read-back de CajaActual/ledger; 2) venta pendiente → cobro offline o cancelación → read-back Orders/CMS; 3) movimientos, X, Z y exportación paginada; 4) reservas duales/calendario; 5) compensaciones fiscales bajo revisión individual; 6) SIF/Veri*Factu, Capa 3, hardware y aprobación expresa. No ejecutar el cron global mientras mezcle compensaciones fiscales pendientes.
>
> **Uso de este plan:** conservar procedimientos técnicos históricos que sigan vigentes, pero no reutilizar SHA, ramas, métricas o snapshots de las secciones posteriores como estado actual. La fuente de estado es [STATE-NOW](STATE-NOW.md); los criterios de aceptación están en [RELEASE-READINESS](RELEASE-READINESS.md).
>
> ---
>
# Plan de cierre del MVP y checklist de despliegue — Marian Madrid

**Corte verificado:** 2026-12-04 12:56 UTC  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD main verificado:** `85d3b6283cc14370a4f1f87a0c4e0c2d3d7049c7`  
**Rama de ejecución:** `fix/mvp-hardening` · [PR #931](https://github.com/nachoortegazgz/marianmadridz/pull/931) (SHA vigente en la cabecera de la PR).  
**Baseline funcional:** `fa4d457c384e8f617865badce6260cf911c4cd7d`  
**PR #927:** MERGED por squash; **PRs abiertas antes de esta intervención:** 0.  
**Release:** NO-GO comercial.  
**Sitio QA designado:** `https://www.marianmadrid.es` · Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e` · Wix Editor clásico + Velo · EUR / Europe-Madrid.

> Este documento sustituye los estados de despliegue anteriores que aún describen PR #927 como abierta, el HEAD `cf5af4b` como actual o el runner autenticado como integrado con Wix CLI. Las casillas Runtime solo se marcan con evidencia real de Preview/Published.

## 1. Estado consolidado

| Área | Estado | Evidencia |
|---|---|---|
| Código base | Integrado | [Verificado en GitHub] main `fa4d457c384e8f617865badce6260cf911c4cd7d` |
| PR #927 | Cerrada por merge | [Verificado en GitHub] squash merge; el parámetro `bookingLineAmounts = {}` está presente en `processCompletedEcommerceRefund` |
| CI backend offline | PASS | [CI offline] 116 suites / 1.028 PASS / 0 FAIL; Layer 1: 40 suites / 504 PASS; Layer 2: 18 suites / 292 PASS |
| Wix SDK / ESLint | PASS | Checks de eCommerce Cart, Order Transactions, TPV SDK y ESLint SUCCESS |
| Secret scanning | PASS | Run [47334977721](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47334977721) |
| Wix Runtime autenticado | NO VERIFICADO | El workflow de PR #927 omitió URL Runtime, autorización, browser state y E2E autenticado |
| Conciliación operativa #416 | BLOQUEANTE | CMS contiene compensaciones pendientes, dos proyecciones pendientes y singleton CajaActual legacy inválido |
| Bookings/Payments E2E #211 | PENDIENTE | Tests offline existen; falta campaña browser/Runtime completa |
| SIF/Veri*Factu #209 | NO HABILITADO | No existe el singleton `MapaStaff.recordType=CONFIG_SISTEMA` (0 filas; ID esperado `CONFIG_SISTEMA_FISCAL`) |
| Bridge calendario #164 | Código corregido; Runtime pendiente | `#html1.txt` comprueba `e.source === window.parent` y origen confiable |
| Despliegue Git↔Wix | NO VERIFICADO | No hay SHA/fingerprint leído desde Wix Editor/Published |

### CI post-merge

- Backend offline quality gates: [run 47334977820](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47334977820) SUCCESS.
- Secret scanning: [run 47334977721](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47334977721) SUCCESS.
- Total literal del log: `TOTAL: suites=116 pass=1028 fail=0 failedSuites=0`.
- El workflow TPV asociado a PR #927 terminó como contrato estático. No hubo ejecución E2E autenticada. CI no es Runtime.

## 2. Diagnóstico operativo actual — Wix CMS read-only

Consulta directa Wix Data API, 2026-12-04. No se hicieron escrituras, reintentos, cobros, devoluciones ni cierres.

| Recurso | Resultado |
|---|---|
| `ControlOperativo` | 109 filas; 3 compensaciones `FISCAL_LEDGER/PENDING_RECOVERY`, todas con `attempts=0` |
| `CitasF2` | 17 filas; 2 `PENDING_LEDGER`, ambas `totalAmount=0`; 6 con `amountReconciliationRequired=true` |
| `CajaActual` | 1 singleton `SINGLE_ITEM_ID`, `recordNature=PRUEBA`, `cashRegisterStatus=OPEN`, `snapshotSource=ONLINE`, sin `sessionId`, sin metadatos `tpvRuntime`; apertura/esperado/contado 0; `lastOperationType=INITIAL_STATE`; `openedAt=closedAt` |
| `TransaccionesTPV` | 0 filas |
| `MovimientosCaja` | 0 filas |
| `MapaStaff` con `recordType=CONFIG_SISTEMA` | 0 filas; ID singleton esperado `CONFIG_SISTEMA_FISCAL` |

### Causa raíz #416 — caja

[Verificado en código] `tpvRepository.readTpvCajaSnapshot()` solo reconoce una sesión canónica si `CajaActual` contiene `snapshotSource=TPV_LEDGER`, metadatos `conceptOperations.tpvRuntime` válidos (sourceType, siteId, ledgerVersion, schemaVersion), `sessionId` y hash de evento. El bootstrap canónico debe estar `CERRADA`, con metadatos correctos y sin sesión.

El singleton actual es `OPEN/ONLINE`, no tiene `sessionId` ni metadatos runtime y tiene apertura/cierre con el mismo timestamp. No satisface el contrato canónico ni el legacy openable. `readTpvCajaSnapshot()` lo clasifica como `LEGACY_UNVERIFIED`; `initializeTpvCaja()` lo rechaza mediante `assertTpvCajaIntegrity`. Por tanto, no es una sesión TPV v3 válida y no debe adoptarse ni cerrarse como si lo fuera.

**Trabajo necesario:** migración puntual mediante writer backend con lock, condición exacta del singleton, auditoría append-only, preservación del marcador y read-back. Prohibido editar CMS directamente o normalizar el estado solo desde el frontend.

### Causa raíz #416 — pagos y compensaciones

Los dos pedidos vinculados a las proyecciones pendientes se han reconsultado directamente en Wix Orders:

| Order ID | Estado Wix | Composición | Importe de la línea Bookings |
|---|---|---|---:|
| `d3a4ada9-6720-4816-bcef-51b7a0b64403` | `FULLY_REFUNDED` | 1 línea Bookings | 18,15 € (15,00 € base + 3,15 € IVA) |
| `0749bb38-34b6-4255-988b-34e42138dab7` | `PAID` | 2 líneas Stores + 1 línea Bookings | 18,15 € (15,00 € base + 3,15 € IVA) |

El código `_getBookingLineAmountMap` consume `lineItems[].totalPriceAfterTax.amount`; los dos pedidos devuelven 18,15 € para su línea Bookings. El importe `price.amount=15` es la base antes de IVA y no debe usarse como total cobrado.

Las tres compensaciones son:

1. Reembolso: `WAIT_FOR_ORIGINAL_ORDER_LEDGER`; no existe movimiento original `ORDER-...`, el payload fiscal está vacío y no hay processor recuperable. Debe quedar en revisión fiscal manual hasta reconstruir el asiento original.
2. Pago original del pedido Bookings-only reembolsado: `recoveryProcessor=EVENT_LOG_ORDER`, `recoveryScope=BOOKINGS_ONLY`; `transactionId` de la envoltura sí existe y coincide con el del payload. El bloqueo real es que el payload guarda `channelType=ONLINE` y no `sourceChannelType=WEB`, campo que exige `_runOneCompensation`. El processor debe seguir fallando cerrado hasta reconciliar el contrato y la fuente de canal.
3. Pedido mixto Booking + Store: `recoveryProcessor=MANUAL`, `UNSUPPORTED_ORDER_COMPOSITION`. Requiere revisión manual; no convertir el pedido mixto en venta Booking-only.

[Verificado en código] `runPendingCompensationsJob` está programado cada hora en el minuto 30. Antes de permitir su ejecución debe mantenerse el control de los payloads y read-back. La recuperación de proyección `reconcilePendingCitasPaymentProjectionInternal` consulta el pedido Wix, verifica canal WEB y líneas Bookings, obtiene `bookingLineAmounts` y actualiza `CitasF2` separando `paymentStatus` de `meta.fiscalLedgerStatus`. No declara fiscalidad RECORDED si no existe el asiento original. La ejecución Runtime de ese cron no está acreditada.

## 3. Integraciones, complementos y flujos disponibles

| Integración | Estado comprobado | Uso correcto |
|---|---|---|
| GitHub | Conectado y operativo | SSOT del código, PR, issues, checks, historial y evidencias |
| Wix MCP | Conectado; lectura Wix Data y Automations ejecutada | Consultas read-only, configuración y operaciones autorizadas |
| Wix CLI for Sites | Script `dev: wix dev` y `wix: wix` en package.json | Local Editor, preview y publicación controlada desde el repo |
| GitHub Actions | Offline CI y workflow manual TPV presentes | Calidad offline y Playwright autenticado cuando se despache manualmente |
| Microsoft SharePoint | Conector autenticado; búsqueda `Marian Madrid TPV` sin documentos coincidentes | Destino de evidencias solo después de confirmar biblioteca/carpeta |
| Wix Automations | 160 consultadas; 8 activas | Preflight de destinatarios y efectos externos |
| ChatGPT Automations | Disponible | Seguimiento programado opcional; no se ha creado ninguna automatización |
| Render / Base44 | Disponibles, sin necesidad acreditada | No introducirlos: añadirían infraestructura sin resolver un bloqueo del MVP |

### Wix Automations — inventario read-only

Hay 8 automatizaciones activas, todas `PREINSTALLED`: 7 tienen `disableStatusChange=true` y una (`Get notified when a subscription is updated`) permite cambiar estado. Las activas corresponden a tarjeta guardada, notificación de agente, notificación Aria, confirmación de miembro, confirmación de suscripción, aviso de límite CMS, actualización de suscripción y reset de contraseña. No se identificó un trigger Bookings entre estas ocho activas.

La mayoría usa destinatario dinámico `contactId`; una acción envía notificación de plataforma. No desactivar en bloque automatizaciones nativas ni disparar suscripción/alta/reset en E2E sin controlar identidad y destinatario. La configuración nativa de emails de Wix Bookings sigue pendiente de revisión independiente.

### Wix CLI for Sites — flujo correcto

El proyecto es Wix Editor clásico + Velo. El CLI aplicable es **Wix CLI for Sites**, no el CLI for Apps/Headless.

1. En el equipo Windows con el repo clonado: Node.js 24.22.1+, Git, npm y CLI instalado globalmente mediante `npm install -g @wix/cli`.
2. `git fetch origin`; `git checkout main`; `git pull --ff-only origin main`; `npm ci`.
3. `wix login` y `wix whoami` para comprobar la identidad de Wix.
4. `npm run dev` abre el Local Editor y sincroniza el checkout local. Para validar main, no introducir cambios locales sin commit.
5. Usar Preview del Editor para el runner actual. El CLI `wix preview` crea un Preview compartible distinto del Preview del Editor; antes de introducirlo en Playwright debe comprobarse que el origen padre está en la allowlist del bridge.
6. Solo tras aceptación completa y autorización expresa: `wix publish`, seleccionando **Latest commit from origin/main**, nunca Local code. El CLI publica la UI version indicada en `wix.config.json`; publicar Local code puede desincronizar GitHub y Wix.

**Desajuste documental corregido en este corte:** `.github/workflows/wix-tpv-preview.yml` no instala ni autentica Wix CLI, no ejecuta `wix whoami` y no consume `CLI_API_KEY`. Su workflow manual recibe `preview_url`, instala Playwright y usa el secreto **`STORAGE_STATE_B64`**. No `WIX_STORAGE_STATE_B64`. Los checks de PR solo validan sintaxis/contratos estáticos. No afirmar que el workflow actual usa CLI_API_KEY.

## 4. Plan inteligente de cierre — orden obligatorio

### Fase 0 — Base de código y documentación

- [x] Confirmar main y SHA actual.
- [x] Confirmar PR #927 fusionada y bug `bookingLineAmounts` resuelto.
- [x] Revalidar CI offline y secret scanning post-merge.
- [x] Reconsultar CMS y automatizaciones sin mutaciones.
- [x] Verificar en código el guard de `MessageEvent.source` y origin en calendario.
- [x] Reconciliar documentación del runner, secreto real y uso real de Wix CLI.
- [x] PR documental #929 fusionada tras CI verde; commit main `517615e178287001b883a63448f08d174cf31908`.

### Fase 1 — Recuperación de datos #416

- [x] Verificar mediante Wix Orders los estados y líneas de los dos pedidos asociados a `CitasF2`; importes confirmados desde `totalPriceAfterTax`, no inferidos del precio de catálogo.
- [ ] Ejecutar/observar la recuperación programada de proyección. Confirmar que actualiza `CitasF2.totalAmount` desde `bookingLineAmounts` y conserva `MANUAL_REVIEW_REQUIRED/PENDING_RECOVERY` en estado fiscal cuando no hay asiento.
- [ ] Verificar por read-back que las dos filas dejan `PENDING_LEDGER` solo cuando el estado operativo está correctamente conciliado.
- [ ] Resolver las tres compensaciones con su evidencia original; las incompletas deben pasar a revisión manual, no a RECORDED.
- [ ] Implementar la migración canónica del singleton `CajaActual` legacy: lock, compare-and-set, audit append-only, preservación PRUEBA y read-back.
- [ ] Abrir sesión TPV nueva mediante `SESSION_OPEN` canónico solo después de que `CASHIER_STATE` devuelva proyección CANONICAL/NOT_INITIALIZED y `canOpenSession=true`.

### Fase 2 — Reservas y calendario #211 / #164

- [ ] Crear runner Playwright de Bookings que interactúe con la UI real; no crear reservas con token owner ni saltarse el flujo visitante.
- [ ] Reserva simple: disponibilidad → reserva → confirmación → read-back Wix Bookings + CitasF2.
- [ ] Reserva dual: F1 → gap/exposición → F2; validar profesional/recurso, slots, locks, idempotencia y ausencia de huérfanos.
- [ ] Add-ons, cancelación, reprogramación, timeout y replay.
- [ ] Probar calendario desde iframe real: mensaje de iframe hermano rechazado, origen no permitido rechazado, parent/origin permitido aceptado.
- [ ] Verificar emails nativos de Bookings y destinatarios antes de activar casos que notifiquen.

### Fase 3 — TPV E2E

- [ ] Ejecutar primero `bridge-smoke`, después `read-only`, finalmente `e2e` en el workflow manual existente.
- [ ] Usar el secreto `STORAGE_STATE_B64`; nunca imprimirlo ni subirlo como artefacto.
- [ ] Apertura, venta sin pago, efectivo, pagos offline registrados, mixtos, rechazo/timeout/replay, devolución interna, X, Z y exportación.
- [ ] Cada escritura con marcador PRUEBA, `testRunId`, `traceId`, SHA, identidad y read-back.
- [ ] No declarar captura PSP para `Add Payments`: registra un pago offline ya recibido; no recauda ni captura tarjeta.
- [ ] Verificar hardware real: impresora, cajón y datáfono; hoy no acreditado.

### Fase 4 — Fiscal/SIF #209

- [ ] Confirmar con asesoría el alcance de SIF, emisor de factura y exclusiones aplicables.
- [ ] Completar el modelo de `MapaStaff.recordType=CONFIG_SISTEMA`: hoy hay 0 registros. El seeder actual solo guarda taxId/legalName/identidad y no cubre los campos que exige `eventLog.js`.
- [ ] Resolver la contradicción de esquema: `eventLog.js` exige sistemaInformaticoNombre, idSistemaInformatico, verifactuVersion, numeroInstalacion y flags AEAT; `data.js`/hook `MapaStaff_beforeInsert/Update` prohíbe varios de esos campos. No crear un registro incompleto ni introducir datos provisionales.
- [ ] Contrastar especificación, hash, registros, XML, QR, autenticación, certificados y respuestas con documentación oficial AEAT/BOE vigente.
- [ ] Preparar pruebas locales y simulador de respuestas; no remitir a AEAT ni activar firma productiva.
- [ ] Mantener fiscalidad fail-closed y separada del TPV operativo hasta validación profesional y autorización.

### Fase 5 — Evidencia Capa 3 y salida

- [ ] Confirmar biblioteca/carpeta SharePoint concreta; no se encontró aún una ubicación documental del proyecto.
- [ ] Exportar informes redacted con IDs técnicos, SHA, testRunId y traceId; nunca secretos ni PII innecesaria.
- [ ] Verificar permisos y read-back SharePoint.
- [ ] Acreditar SHA/fingerprint realmente instalado en Wix Editor/Published.
- [ ] Ejecutar smoke final y conciliación sin discrepancias.
- [ ] GO comercial solo con aceptación funcional, operativa y fiscal, y aprobación expresa del propietario.

## 5. Checklist de bugs/PRs abiertos

- [x] **PR #927 / bookingLineAmounts:** resuelto e integrado en main.
- [ ] **#416 P0:** conciliación fiscal/caja y proyecciones pendientes.
- [ ] **#209 P0:** SIF/Veri*Factu y configuración fiscal.
- [ ] **#211 P1:** Bookings + Payments + agentes E2E autenticado.
- [ ] **#164 P1:** código de bridge corregido; Runtime pendiente.
- [x] **PR #928:** cerrada como informe histórico supersedido por PR #929.

## 6. Criterio final

- **MVP de código:** alcanzado e integrado; CI offline PASS.
- **MVP funcional:** NO alcanzado hasta completar Fases 1–3 y demostrar Runtime.
- **MVP fiscal/productivo:** NO alcanzado hasta completar Fase 4.
- **Capa 3 y despliegue:** no aceptados hasta completar Fase 5.
- **GO comercial:** NO-GO en este corte.

**Regla de evidencia:** [Verificado en código] ≠ [CI offline] ≠ [Runtime/Preview] ≠ [No comprobado]. Ninguna casilla Runtime se marca por tests offline, documentación o consultas CMS.


## Referencias oficiales Wix CLI for Sites

- [Configurar Git Integration y Wix CLI for Sites](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/setting-up-git-integration-wix-cli-for-sites).
- [Comandos Wix CLI for Sites](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/wix-cli-for-sites-commands).
- [Probar código en Local Editor](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/test-your-code-in-the-local-editor).
- [Configurar GitHub Actions con Wix CLI for Sites](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/set-up-github-actions-with-wix-cli-for-sites).


### Verificación de la consolidación documental PR #929

- Merge commit: `517615e178287001b883a63448f08d174cf31908` (docs-only).
- Backend offline quality gates PR #929: [run 47338113159](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47338113159) SUCCESS — 116 suites / 1.028 PASS / 0 FAIL; Layer 1 40/504; Layer 2 18/292; SDK, ESLint y audit dependencies SUCCESS.
- Secret scanning PR #929: [run 47338111769](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47338111769) SUCCESS.
- PR #928 cerrada sin merge como informe histórico supersedido.


---

## 7. Protocolo de ejecución por lotes atómicos — revisión operativa 2026-12-04

Este protocolo gobierna la ejecución del plan desde la rama fix/mvp-hardening. No sustituye los gates funcionales, fiscales ni Runtime de las secciones anteriores.

### 7.1 Unidad de trabajo y control de cambios

- Una sesión/hilo ejecuta un lote atómico con un objetivo, un contrato y un criterio de salida.
- Máximo recomendado: 2–4 archivos acoplados por lote, incluidos los tests. Si el contrato exige más archivos, dividirlo en sublotes sin romper la pareja productor/consumidor.
- No mezclar backend, HTML, CMS vivo, configuración Wix y QA Runtime en un mismo parche.
- Cada lote termina con: diagnóstico, test de regresión en rojo antes del parche cuando sea reproducible, patch mínimo, diff revisado, ejecución de los comandos reales, commit y evidencia.
- Trabajar en fix/mvp-hardening; no modificar main directamente. Integrar mediante PR tras revisar diff y checks del SHA exacto.
- No tocar Wix Editor/Published hasta cerrar el lote de código y sus gates offline. La sincronización Wix es una fase separada.
- Congelar el diseño visual durante la depuración funcional. La limpieza CSS/tokens se ejecuta en un lote independiente, sin cambios de diseño.

### 7.2 Regla de pares de contrato

Entregar siempre en el mismo contexto los dos lados de cada contrato:

| Archivo intervenido | Contexto/pareja obligatoria |
|---|---|
| #htmlTPV.txt | src/public/tpvPageController.js + src/public/widgetBridge.js |
| #htmlWidgetCustomService.txt | src/pages/Pagina de servicio 2.xnfr4.js |
| tpvVentas.web.js, tpvRefunds.web.js, tpvCaja.web.js | tpvRepository.js + tpvError.js; añadir tpvUtils.js cuando se use normalización/identidad |
| events.js o crons.js | eventLog.js + docs/TPV-UNIFIED-FLOW.md |
| widgetBridge.js | consumidor HTML + controlador que publica/consume el mensaje |
| Reconciliación CajaActual | writer/reader canónicos + dataAccessPolicy.js + tests del lock |

No asumir que un nombre de archivo existe o está activo: confirmarlo con git ls-files y leerlo en el SHA de trabajo.

### 7.3 Formato obligatorio de cada tarea

**Contrato → Test que falla → Patch mínimo → Comando de verificación.**

1. Contrato: invariantes, precondiciones, postcondiciones, errores y efectos laterales.
2. Test: caso reproducible que falle antes del parche y pase después. Si no puede reproducirse, documentar por qué y no fabricar un test rojo.
3. Patch: diff unificado completo o reemplazo completo de función; nunca pseudocódigo ni “resto igual”.
4. Verificación: comandos exactos y salida literal. Distinguir test focalizado, suite completa, ESLint, validación de scripts HTML y CI.
5. Cierre: revisión del diff, commit de un único lote, SHA, workflows y criterios que continúan pendientes.

No coercionar valores ausentes/ambiguos con || 0, || "", defaults equivalentes ni return true. Validar explícitamente y devolver error tipado/estructurado con traceId. Los defaults solo se aceptan cuando el contrato del dominio los define de forma expresa y el test demuestra esa semántica.

### 7.4 Orden de lotes

| Orden | Lote | Alcance | Criterio de salida |
|---|---|---|---|
| 0 | Inventario | git status, git ls-files, árbol activo, tests, workflows, scripts, package.json y lockfile | Mapa de rutas reales y contratos; sin cambios funcionales |
| 1A | Backend TPV | Refunds, ventas, movimientos, repository y tests contractuales, en sublotes de 2–4 archivos | Tests focalizados + npm test + npm run lint + diff + commit |
| 1B | HTML/Bridge/Controlador | TPV HTML, controlador, bridge; widgets de servicio y página servicio en sublotes separados | Contratos offline + extracción/sintaxis de scripts + npm test + lint + commit |
| 1C | Limpieza/Tests | Código muerto, validadores duplicados, E-02 readers/exports, CSS/tokens en lote aislado | Consumidores rastreados, contratos actualizados y sin cambios visuales no solicitados |
| 2 | Sincronización Wix | Wix CLI for Sites, Editor clásico, roles nativos, automatizaciones y SHA/fingerprint | SHA sincronizado acreditado; permisos/automatizaciones comprobados en Dashboard |
| 3 | Reconciliación CMS | CajaActual, CitasF2, compensaciones y ControlOperativo mediante writers/jobs canónicos | Antes/después, IDs, traceId, idempotencia y read-back; sin edición CMS manual |
| 4 | Runtime E2E | Bookings simple/dual, calendario, add-ons, TPV, Admin X/Z, exportación | Matriz Runtime con evidencias reales; ningún PASS inferido |
| 5 | Cierre | Fiscal/SIF, Capa 3, hardware, Release Readiness y aprobación | Todos los gates aplicables acreditados; decisión GO/NO-GO expresa |

Los lotes 1A–1C son secuenciales por dependencia de contratos. La paralelización solo se permite entre lotes independientes y con archivos no compartidos; nunca dos agentes editan el mismo archivo o contrato simultáneamente.

### 7.5 Inventario y verificación de scripts HTML

Primero ejecutar y conservar:

- git status --short --branch
- git ls-files
- node --version
- npm --version
- npm run (inventario de scripts disponibles)
- git log -1 --format=%H

Para cada #html*.txt activo: identificar el archivo mediante git ls-files, extraer cada bloque <script>...</script> a un archivo temporal y validar con node --check. Ejecutar ESLint sobre el JS extraído con la configuración del repo. No inventar rutas ni asumir que un HTML adjunto está versionado. Si el script depende de globals Wix/DOM, separar error de sintaxis de errores de entorno; no declarar ejecución de navegador.

Ejemplo de extracción adaptable tras confirmar la ruta real:

~~~bash
node --input-type=module -e '
import fs from "node:fs";
const sourcePath = process.argv[1];
const source = fs.readFileSync(sourcePath, "utf8");
const blocks = [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
if (blocks.length === 0) throw new Error("No script block found");
blocks.forEach((match, index) => fs.writeFileSync(sourcePath + "." + (index + 1) + ".check.js", match[1]));
' "RUTA_REAL_CONFIRMADA"
node --check "RUTA_REAL_CONFIRMADA.1.check.js"
~~~

Borrar los temporales al finalizar; no incorporarlos al commit salvo que se conviertan deliberadamente en fixtures de test.

### 7.6 Packet de fallo Runtime

Toda incidencia de Preview/Runtime/Playwright se entrega sin PII ni secretos con:
- SHA desplegado/fingerprint y URL/entorno;
- testRunId, traceId, sessionId, idempotencyKey cuando existan;
- payload y respuesta postMessage relevantes (MM_READY, MM_BOOK, SALE_REGISTER, etc.);
- error literal de consola, Site Monitoring o WebMethod;
- read-back de las colecciones relacionadas (CajaActual, TransaccionesTPV, MovimientosCaja, CitasF2, ControlOperativo);
- pasos mínimos para reproducir y resultado esperado.

Clasificar primero: desfase Git↔Wix, permiso/configuración nativa, dato previo CMS o bug reproducible de código. No parchear hasta aislar la causa.

### 7.7 Invariantes no negociables

- Permissions.SiteMember en WebMethods TPV y visibilidad por roles nativos Wix en la página; no duplicar RBAC por rol.
- Locks canónicos, idempotencia, secuencias físicas, append-only y liberación segura ante error.
- No modificar la política fail-closed de eventLog.js ni relajar SIF/Veri*Factu.
- No targetOrigin="*", no retirar allowlist, nonce, bridgeId o correlación.
- No wix-data legacy en backend nuevo: usar SDK V2 realmente instalado y DAL vigente (dataAccess.js/abstracción activa, confirmada por inventario).
- No editar CMS manualmente ni escribir ownerToken/recordNature en raíz cuando el contrato de política los prohíba. Cualquier archivado de campos históricos requiere esquema/consumidores verificados; no inventar legacyProjection.
- No borrar/reescribir ledgers, movimientos contabilizados o cierres; rectificar append-only.
- hasPruebaMarker() solo se amplía a lectores/exportaciones tras rastrear consumidores y definir el comportamiento de cada reader; no ocultar registros históricos sin migración/evidencia.
- CI/offline no equivale a Runtime; Runtime no equivale a conformidad fiscal ni GO comercial.

## 8. Prompts operativos aprobados

Los prompts siguientes son plantillas. Antes de usarlos, adjuntar la salida real del inventario y los archivos completos del SHA objetivo. El prompt no sustituye inspección, tests, diff ni evidencia.

### Prompt 0 — Inventario de sesión

~~~text
Actúa como desarrollador senior y auditor estricto de Wix Classic + Velo + JavaScript SDK V2 para nachoortegazgz/marianmadridz.
Lee primero docs/AI-ENTRYPOINT.md, docs/PROJECT-CANON.md, docs/PROJECT-DIRECTIVES.md, docs/QA-TESTING-POLICY.md y docs/STATE-NOW.md.

Reglas:
- No asumas rutas. Usa solo archivos que aparezcan en git ls-files y confirma el SHA.
- Una tarea por lote, máximo 2–4 archivos acoplados.
- Cero defaults inventados para datos ausentes; no coercionar a 0, cadena vacía o éxito.
- No wix-data legacy en backend nuevo; confirma el SDK V2 instalado y el DAL real antes de proponer imports.
- No tocar eventLog.js fail-closed, Permissions.SiteMember, locks, idempotencia ni seguridad postMessage para suavizar errores.
- Cada afirmación debe llevar [Verificado en código], [Ejecutado en CI/offline], [Ejecutado en Wix Preview/Runtime] o [No comprobado], según evidencia.

Entradas obligatorias:
<PEGAR_SHA_Y_SALIDA_GIT_STATUS>
<PEGAR_SALIDA_GIT_LS_FILES>
<PEGAR_PACKAGE_JSON_Y_SCRIPTS>

Entrega:
1. Mapa real de src/pages, src/backend (incluidos jobs.config/http-functions/Capa 3), src/public, scripts, tests y workflows.
2. Mapa de tests por productor/consumidor para los contratos que se van a tocar.
3. Dependencias de cada lote y orden exacto.
4. No modifiques archivos hasta terminar inventario y proponer un lote de máximo 4 archivos.
~~~

### Prompt 1 — Lote 1A, backend TPV

~~~text
Trabajamos exclusivamente en un sublote Backend TPV de máximo 2–4 archivos, tests incluidos. Confirma el SHA y lee completos los productores, consumidores y tests.

Invariantes: Permissions.SiteMember; locks reales withTpvSessionLock/withTpvSaleLock/withCajaActualProjectionLock según operación; idempotencia; append-only; eventLog.js fail-closed intocable; tpvError.js/tpvUtils.js como SSOT tras verificar sus contratos.

Contexto que debe adjuntarse según el sublote:
- Refunds/Ventas/Movimientos: módulo .web.js afectado + tpvRepository.js + tpvError.js; incluir tpvUtils.js cuando se use normalización/identidad.
- No mezclar refund, venta y movimientos en un único parche si excede cuatro archivos.

Tareas candidatas del plan:
1. Refunds: canonicalizar lineItems en fingerprint para creación y replay; mantener paymentMethod en wixStarting; respetar contrato V1 efectivo-only si el código actual lo confirma.
2. Ventas: fingerprint sobre input normalizado; consultar readExisting(idempotencyKey) antes de validaciones de catálogo que impidan replay; corregir paymentStatus del audit; unificar validación de sessionId en helper SSOT.
3. Movimientos: validar inputs antes de adquirir lock cuando sea seguro; filtrar TICKET_Z por sessionId con WQL compatible con el SDK instalado.
4. Repository: retirar rama muerta solo tras confirmar consumidores; proteger secuencia física fuera de lock sin duplicar secuenciadores.

Secuencia obligatoria:
A. Escribe/ajusta el test que reproduce el bug y demuestra RED en el SHA base.
B. Aplica patch mínimo, completo y exacto.
C. Ejecuta suite focalizada con el mecanismo real del runner; no inventes un script de filtrado. Después npm test y npm run lint.
D. Entrega diff, comandos, salida literal, SHA y estado de CI. Si no puedes ejecutar algo, marca [No comprobado].
~~~

### Prompt 2 — Lote 1B, HTML/Bridge/Controlador/Servicio

~~~text
Trabajamos exclusivamente en un sublote de máximo 2–4 archivos acoplados. Congela diseño visual: solo lógica funcional salvo limpieza CSS expresamente aislada.

Pares obligatorios:
- #htmlTPV.txt + src/public/tpvPageController.js + src/public/widgetBridge.js.
- #htmlWidgetCustomService.txt + src/pages/Pagina de servicio 2.xnfr4.js.

Invariantes: allowlist HTTPS, source === window.parent cuando corresponda, nonce/bridgeId/correlación; nunca targetOrigin="*". Ningún campo vacío/null se convierte en 0 o éxito. Mantener contratos de Bookings V2 y permisos nativos.

Revisar, solo si siguen presentes en el SHA:
- normalizeError(error.solution) como fallback de remediation;
- mensaje TPV_PAYMENT_METHOD_UNSUPPORTED con efectivo, tarjeta externa y Bizum externo;
- openingCash vacío rechazado; TPV_VALUE_TOO_LONG como validación no reconciliable; paginación limit/offset en CATALOG_SERVICES;
- refreshContext publica contexto mediante publishContext; component configurable vía options.component;
- MM_BOOK SUCCESS antes de navegar; primaryActionLabel; duración de add-ons; texto PRICING_PLAN; bridgeId; pageshow; retirar solo constantes/CSS demostrablemente muertos.

TDD y cierre:
1. Test contractual RED antes del patch.
2. Patch mínimo y diff completo.
3. Extraer cada script de los HTML confirmados por git ls-files; node --check y ESLint.
4. Ejecutar suite focalizada, npm test y npm run lint.
5. Revisar diff visual: no debe haber rediseño ni cambios CSS funcionales no solicitados.
6. Commit separado por sublote y evidencias.
~~~

### Prompt 3 — Bloque 3, reconciliación CMS segura

~~~text
Trabajamos en reconciliación de datos QA mediante el código canónico. No editar CMS directamente ni reintentar jobs/compensaciones a ciegas.

Antes de proponer migración, adjuntar y leer:
- tpvRepository.js, tpvCaja.web.js, dataAccessPolicy.js, dataAccess.js/DAL activo;
- events.js, crons.js, eventLog.js y docs/TPV-UNIFIED-FLOW.md;
- snapshot read-only actual de CajaActual, TransaccionesTPV, MovimientosCaja, CitasF2 y ControlOperativo;
- tests de locks, bootstrap, reconciliación y compensaciones.

Invariantes:
- withCajaActualProjectionLock y compare-and-set/capacidad equivalente; lock liberado también en error.
- No adoptar OPEN sin sessionId ni fabricar movimientos/saldos.
- No escribir ownerToken/recordNature en raíz si dataAccessPolicy los prohíbe. No inventar el contenedor legacyProjection: verificar esquema, hooks y lectores antes de archivar; si no hay campo autorizado, preservar evidencia fuera de la proyección.
- Ledgers y auditorías append-only; no borrar históricos.
- eventLog.js sigue fail-closed; no habilitar writer fiscal ni CONFIG_SISTEMA con datos provisionales.

Tareas:
1. Determinar si CajaActual puede migrarse con evidencia suficiente y definir transición idempotente mediante writer/lock canónico. Si no se puede demostrar el origen, mantenerla no operativa y devolver error accionable.
2. Para cada CitasF2 PENDING_LEDGER y cada compensación PENDING_RECOVERY, trazar orderId/paymentId/refundId/bookingId/transactionId y explicar qué haría el reconciliador/crón actual antes de ejecutarlo.
3. Separar pago operativo Wix PAID/REFUNDED del estado fiscal meta.fiscalLedgerStatus.
4. Test offline de singleton y escenarios de recuperación sin mutaciones reales; demostrar RED/GREEN.
5. Solo tras revisión y autorización operativa, ejecutar el writer/job en Runtime QA; guardar before/after y read-back.
~~~

### Prompt 4 — Diagnóstico de fallo Wix Runtime

~~~text
Analiza el caso Runtime indicado usando exclusivamente la evidencia pegada. No supongas pasos ni efectos.

Caso: <ID_CASO_Y_RESULTADO_ESPERADO>
Evidencia:
- SHA/fingerprint Wix y URL/entorno:
- testRunId / traceId / sessionId / idempotencyKey:
- payload y respuesta postMessage/WebMethod sin PII:
- error literal de navegador/Site Monitoring:
- read-back CMS de las colecciones afectadas:
- pasos reproducibles:

Clasifica la causa como: desfase Git↔Wix; permiso/configuración Wix nativa; dato previo CMS; bug reproducible; o evidencia insuficiente.

Entrega:
1. Diagnóstico raíz en cinco líneas como máximo.
2. Una comprobación mínima para confirmar la causa.
3. Si es código: test RED, patch mínimo, test GREEN y comandos.
4. Si es configuración: paso exacto de Dashboard/Editor y evidencia posterior.
5. Qué queda [No comprobado]. No declarar éxito sin read-back.
~~~

### Prompt 5 — Auditoría de cierre y GO/NO-GO

~~~text
Audita el cierre del MVP con las evidencias reales adjuntas. No rellenes huecos con supuestos.

Entradas:
- SHA candidato y SHA/fingerprint realmente instalado en Wix;
- logs npm test, npm run lint y CI;
- matriz tests/runtime/QA-EXECUTION-MATRIX.md completa;
- evidencia before/after/read-back de CMS;
- Bookings, Orders, Payments, roles, automatizaciones y Capa 3;
- revisión fiscal SIF/Veri*Factu y decisión documentada del titular/asesoría;
- estado hardware y aprobación del propietario.

Tareas:
1. Revisar bloqueadores P0/P1 abiertos y casos [No comprobado].
2. Comprobar marcador PRUEBA en writers/readers/exports/reports sin ocultar históricos.
3. Verificar CajaActual, ledger, movimientos, cierres X/Z, conciliación y automatizaciones.
4. Actualizar STATE-NOW y RELEASE-READINESS con evidencias, no con expectativas.
5. Emitir GO/NO-GO por capa y global. No GO comercial si falta cualquier gate obligatorio o aprobación expresa.
6. Adjuntar runbook del primer día solo si la operación está aceptada; si no, entregar runbook de QA controlado.
~~~

## 9. Estado de aplicación de este protocolo

- [x] Protocolo, orden de lotes, reglas de pares y plantillas de prompts registrados en este documento.
- [ ] Inventario git ls-files ejecutado en el checkout de trabajo por el operador/runner de código.
- [ ] Lote 1A implementado, probado y commiteado.
- [ ] Lote 1B implementado, probado y commiteado.
- [ ] Lote 1C implementado, probado y commiteado.
- [ ] Sincronización Wix, roles y automatizaciones acreditadas.
- [ ] Reconciliación CMS ejecutada con read-back.
- [ ] Runtime E2E completo.
- [ ] Fiscal/SIF y gates de release aceptados.

[Verificado en GitHub] Este addendum es documentación de proceso. No modifica código, CMS, Wix Runtime, automatizaciones, pedidos, pagos, reservas ni ledgers.
