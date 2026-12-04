# Plan de cierre del MVP y checklist de despliegue — Marian Madrid

**Corte verificado:** 2026-12-04  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD main al abrir PR #930:** `517615e178287001b883a63448f08d174cf31908` (PR #929 docs-only)  
**Baseline funcional:** `fa4d457c384e8f617865badce6260cf911c4cd7d`  
**PR #927:** MERGED por squash.  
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
