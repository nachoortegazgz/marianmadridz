# Checklist operativa de despliegue — Marian Madrid

**Corte vigente:** 2026-12-07  
**HEAD observado en main:** `8806d0e394e42757923159a8f7b64637a8734ed1`  
**Estado:** **NO-GO comercial**. Esta checklist es el registro operativo de pendientes; marcar una casilla solo con evidencia verificable del SHA/run/entorno correspondiente.

Fuentes de autoridad:
- [Estado actual](STATE-NOW.md): HEAD, CI, bloqueadores y certeza.
- [Release readiness](RELEASE-READINESS.md): gates GO/NO-GO.
- [Plan de cierre por hitos](SEVEN-MILESTONE-CLOSEOUT-PLAN.md): dependencias y secuencia.
- [Smoke sitio publicado read-only](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md): workflow, allowlist, límites y artefacto.

> **Aviso vigente:** las secciones A/B y las tareas de Preview que aparecen debajo son históricas y no deben ejecutarse. El workflow Wix CLI Preview fue eliminado de `main`. La secuencia actual está en los addenda G0/G1 al final de este documento y en [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).

## A. Recuperación inmediata del pipeline — P0 (HISTÓRICO / SUPERSEDED)

- [ ] Inspeccionar el fallo individual de `wix.preview.workflow.contract.test.mjs` en HEAD `6991823`; el resumen confirma 24/25, pero no identifica la aserción exacta.
- [ ] Corregir `scripts/wix-preview-pty.py::highlighted_source` y el self-test de selección; contemplar ANSI, texto real del CLI y diferencias entre PR/local code y main/remote default branch.
- [ ] Verificar que la selección solo se considera aceptada tras confirmación visible del CLI.
- [ ] Verificar espera separada para selección aceptada, inicio del despliegue y URL Preview disponible.
- [ ] Mantener reintentos limitados al error transitorio exacto; otros errores deben fallar rápido.
- [ ] Ejecutar self-test PTY, tests contractuales y Backend quality gates completos.
- [ ] Ejecutar Secret scanning.
- [ ] Repetir workflow Wix Runtime sobre el mismo SHA integrado; comprobar que no se omite ningún paso por un preflight fallido.
- [ ] No fusionar PR #980 hasta que los checks requeridos estén SUCCESS.

**Criterio de salida:** Backend quality gates y Secret scanning SUCCESS en un mismo SHA; preflight PTY y contrato Wix Preview verdes.

## B. Wix CLI Preview y autenticación — RETIRADO 2026-12-07

- [ ] Ejecutar Wix CLI login con `CLI_API_KEY` sin imprimir ni registrar el secreto.
- [ ] Confirmar `wix whoami` correctamente, sin exponer datos de cuenta en logs.
- [ ] Crear Preview desde el SHA exacto de checkout.
- [ ] Confirmar URL Wix Preview válida; no sustituir por `www.marianmadrid.es` si Preview falla.
- [ ] Confirmar que no se ha ejecutado publicación productiva salvo autorización expresa y paso de bootstrap aprobado.
- [ ] Verificar presencia/validez de `STORAGE_STATE_B64` y secretos privados QA sin exponer sus valores.
- [ ] Instalar navegador Playwright fijado y verificar lanzamiento real.
- [ ] Ejecutar autenticación del miembro QA y smoke read-only del sitio.
- [ ] Registrar SHA, run ID, URL Preview, identidad técnica, resultado y artefactos sin PII innecesaria.

**Criterio de salida:** Preview real + Playwright autenticado + smoke read-only SUCCESS.

## C. Baseline Wix y reconciliación — P0 (#416)

- [ ] Obtener snapshot read-only actual de `CajaActual`, `ControlOperativo`, `CitasF2`, `TransaccionesTPV` y `MovimientosCaja`.
- [ ] Correlacionar cada `PENDING_RECOVERY` con su operación origen y estado externo.
- [ ] Correlacionar cada `PENDING_LEDGER` con Booking, Order, refund y proyección.
- [ ] Confirmar locks activos, expiración y ausencia de operaciones concurrentes.
- [ ] Ejecutar reconciliación solo mediante writer canónico, con idempotencia, lock/CAS, auditoría y read-back.
- [ ] Abrir sesión mediante `SESSION_OPEN` si el flujo canónico determina que procede; no reconciliar el singleton mediante edición CMS.
- [ ] Verificar que no se duplican movimientos, compensaciones ni proyecciones.

**Criterio de salida:** estado coherente demostrado con lectura posterior; ninguna operación huérfana ni pendiente sin causa trazada.

## D. Reservas Bookings V2 — P0/P1 (#211, #164)

- [ ] Reserva simple: disponibilidad, selección, envío, confirmación y read-back nativo.
- [ ] Reserva dual F1 → gap → F2: mismo profesional/recurso, vínculo de fases y duración correcta.
- [ ] Validar zona horaria, slots, solapamientos, locks e idempotencia.
- [ ] Probar fallo entre fases y compensación; no dejar reservas huérfanas.
- [ ] Cancelar y reprogramar reservas simples y duales; comprobar ambas fases y `CitasF2`.
- [ ] Validar bridge de calendario: allowlist, `MessageEvent.source`, nonce/correlación y actualización visual.
- [ ] Adjuntar read-back de Bookings V2 y CMS por `testRunId`.

**Criterio de salida:** cero fases duplicadas, bookings huérfanos o proyecciones inconsistentes.

## E. TPV y caja — P0

- [ ] Apertura de sesión con fondo inicial declarado y movimiento de apertura.
- [ ] Entradas, salidas, arqueo parcial y Ticket X después de cada operación.
- [ ] Venta pendiente y read-back de Wix Orders/ledger.
- [ ] Cobros parciales secuenciales en un único pedido, con medios distintos y saldo pendiente correcto tras cada parcial.
- [ ] Venta en efectivo con contrato Wix offline/manual; verificar ledger y proyección.
- [ ] Rechazo, timeout, replay e idempotencia con recuperación trazable.
- [ ] Cancelación de pedido y read-back de reposición de stock según configuración Wix.
- [ ] Cierre Z manual: arqueo completo por cada medio habilitado.
- [ ] Si el primer conteo difiere, solicitar segundo conteo completo de todos los medios; si persiste, registrar como definitivo el segundo conteo y el motivo.
- [ ] Declarar fondo retenido en cajón y efectivo retirado; comprobar ambos importes.
- [ ] Read-back de movimiento de cierre, ledger, resumen, secuencias y exportación paginada.
- [ ] Devoluciones parciales/totales y recuperación de justificantes sin duplicar cobros ni refunds.

**Criterio de salida:** Wix Orders, pagos, stock, ledger, caja, X/Z y exportación conciliados en céntimos.

## F. Pagos e integraciones — P1 (#972)

- [ ] Clasificar los pedidos históricos Wix POS identificados en #972 con evidencia nativa.
- [ ] Resolver la discrepancia de Order #10001 mediante fuente Wix Payments/Orders; no importar pedidos al ledger TPV por inferencia.
- [ ] Verificar tarjeta/Bizum solo con proveedor y confirmación real; en QA no realizar cargos bancarios.
- [ ] Mantener bonos y gift cards fuera del alcance hasta disponer de contrato completo balance/redemption/void/refund.
- [ ] Registrar expresamente integraciones no conectadas y su alternativa manual/simulada.

## G. Auditoría y SharePoint — P1 (Capa 3)

- [ ] Revisar y, si procede, integrar PR #979 solo después de CI verde y revisión de diff.
- [ ] Crear/verificar grant Graph `Sites.Selected` con rol `write` sobre el site correcto.
- [ ] Comprobar configuración de secretos Wix sin revelar valores.
- [ ] Confirmar destino `MarianMadrid_RegistroFiscal`; no usar la biblioteca `Documentos` ni crear bibliotecas paralelas.
- [ ] Resolver el productor de `PRODUCTION_CANDIDATE` y el mapeo semántico de `TipoDocumento`; no inferir por fecha ni enviar Choices no admitidas.
- [ ] Ejecutar entrega controlada: token app-only, carpeta permitida, upload, metadatos, read-back de bytes/metadatos y SHA-256.
- [ ] Verificar idempotencia, outbox, reintentos, errores estructurados y trazabilidad.
- [ ] Mantener flujo unidireccional Wix → SharePoint.

**Criterio de salida:** recepción efectiva y checksum verificado; consentimiento Entra o HTTP 2xx aislados no bastan.

## H. Fiscalidad y Veri*Factu — P0 fiscal (#209)

- [ ] Completar modelo fiscal canónico y configuración del titular/asesoría.
- [ ] Validar series, emisor, identidad fiscal, facturas simplificadas/completas, rectificativas, anticipos y devoluciones.
- [ ] Contrastar IVA, QR, hash, encadenamiento, XML, remisión y recuperación con BOE/AEAT y documentación oficial vigente.
- [ ] Ejecutar vectores oficiales y pruebas en entorno de pruebas.
- [ ] Obtener validación profesional y documentar alcance/fecha de cumplimiento.
- [ ] Mantener remisión productiva y firma fiscal separadas de QA hasta aceptación.

**Criterio de salida:** aceptación fiscal documentada; no bloquear por ello las pruebas generales del TPV.

## I. Hardware y aceptación final

- [ ] Probar impresora de tickets, formato, corte y reimpresión controlada.
- [ ] Probar cajón portamonedas y apertura asociada a cobro en efectivo.
- [ ] Probar terminal de pago compatible y conciliación con el proveedor.
- [ ] Regresión integral: reserva → agenda → servicio/venta → cobro → devolución/cancelación → caja → X/Z → auditoría/exportación.
- [ ] Verificar móvil/desktop, permisos nativos Wix, errores visibles y recuperación.
- [ ] Confirmar fingerprint GitHub↔Wix y versión desplegada.
- [ ] Obtener evidencias de CI, Preview, Runtime, CMS read-back, integraciones y hardware.
- [ ] Emitir decisión separada: GO técnico, GO operativo y GO fiscal.
- [ ] Obtener autorización expresa del propietario para apertura comercial.

## Reglas para marcar tareas

Cada casilla completada debe enlazar o identificar evidencia verificable: SHA completo, workflow/run, entorno, caso, `testRunId`, `traceId`, before/after y read-back. No marcar Runtime por mocks, lint o CI offline. No reutilizar snapshots CMS históricos como lectura actual. No alterar ledgers append-only ni cierres finalizados.


---

## Addendum operativo vigente — 2026-12-07 (supersede A/B anteriores de Preview)

**Decisión del propietario:** no usar Wix Preview. No ejecutar verificación online de PR ni smoke Runtime publicado como gate de aceptación. La aceptación de PR se limita a calidad offline.

### G0 — Candidata offline #999

- [x] Consolidar Runtime publicado read-only, SharePoint y guard fiscal POS en PR #999.
- [x] Eliminar el workflow heredado Wix CLI Preview de `main` (commit `8806d0e`).
- [x] Retirar trigger `pull_request` del workflow Runtime publicado.
- [x] Excluir `npm audit` online del workflow de validación de PR.
- [x] Añadir contratos de URL, regresión SharePoint y CRON-FISCAL-RECOVERY-05.
- [x] Ejecutar `npm ci --ignore-scripts --include=dev --no-audit --no-fund` (run 47812807958).
- [x] Ejecutar `npm run test:layer1`: 40 suites / 538 PASS / 0 FAIL.
- [x] Ejecutar `npm run test:layer2`: 18 suites / 295 PASS / 0 FAIL.
- [x] Ejecutar `npm test`: 120 suites / 1.084 PASS / 0 FAIL.
- [x] Ejecutar `npm run verify:wix-ecom-cart-v2`: PASS.
- [x] Ejecutar `npm run verify:wix-ecom-order-transactions`: PASS.
- [x] Ejecutar `npm run verify:wix-tpv-native-sdk`: PASS.
- [x] Ejecutar `npm run lint`: PASS.
- [x] Guardar salida literal y SHA exacto: run 47812807958, SHA `a0041d892af1f7b6e2b15b76d43998d8d0f1447b`.
- [ ] Repetir `npm ci`, Layer 1, Layer 2, `npm test`, los tres verificadores SDK y ESLint sobre el HEAD actual de #999; registrar nuevo run y SHA.

**Baseline G0 verificado:** run [47812807958](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47812807958), SHA `a0041d892...`: Layer 1 538/0, Layer 2 295/0, suite completa 120 suites / 1.084 PASS / 0 FAIL; tres verificadores SDK PASS y ESLint PASS. Secret scanning SUCCESS en run 47812807905. Ese run es anterior al guard POS y a la retirada del PTY. El run #999 [47816273385](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47816273385) falló porque un test Z aún leía el workflow Preview eliminado; se corrigió. **Pendiente** repetir la batería completa sobre el HEAD actual #999, que incorpora el guard POS, su test y la eliminación del PTY.

### G1 — Integración SharePoint (sin escrituras reales todavía)

- [x] Corregir creación de cada segmento dentro de las rutas allowlist.
- [x] Mover `@microsoft.graph.conflictBehavior=fail` a la query URL.
- [x] Añadir contrato offline para ambos cambios.
- [x] Ejecutar `sharePointGraph.contract.test.mjs` dentro de `npm test` en el baseline verde 47812807958; repetir en el HEAD actual #999.
- [ ] Confirmar grant Graph `Sites.Selected` con `write` efectivo.
- [ ] Resolver productor de `PRODUCTION_CANDIDATE` y mapeo Choice `TipoDocumento`.
- [ ] Solo tras autorización: upload controlado, PATCH, read-back bytes/metadatos y SHA-256.

### G2 — TPV, reservas y caja

- [x] Snapshot read-only actual de #416 completado; mantener bloqueados writers hasta definir disposición auditada de las compensaciones y reconciliar las proyecciones con evidencia.
- [ ] Ejecutar regresión offline de apertura, pagos parciales, idempotencia, devoluciones, Cierre Z y exportación.
- [ ] Ejecutar regresión offline de reservas simples/duales, gap, cancelación, reprogramación y locks.
- [ ] Resolver los fallos con diffs completos y evidencia literal.
- [ ] No inferir aceptación Runtime a partir de mocks/contratos.

### G3 — Gates independientes

- [ ] Fiscal/SIF/Veri*Factu: validación normativa y profesional independiente.
- [ ] Hardware: impresora, cajón y terminal físico.
- [ ] Emitir GO técnico, operativo y fiscal por separado.

**Estado:** NO-GO comercial hasta cerrar los gates aplicables. Las secciones A/B históricas que describen Wix Preview quedan sustituidas por este addendum.


### G1 — snapshot read-only #416 (actualización 2026-12-07)

- [x] Inventario consistente de las 13 colecciones nativas.
- [x] Query actual de `CajaActual`, `ControlOperativo`, `MovimientosCaja`, `TransaccionesTPV`, `LibroAsientosContablesDetalle`, `HistoricoCierresZ`, `RegistroIntegracion` y `CitasF2`.
- [x] Get Order + List Transactions para #10032 y #10033.
- [x] Query Extended Bookings V2 para los dos bookingId.
- [x] Documentar discrepancias en [issue #416](https://github.com/nachoortegazgz/marianmadridz/issues/416).
- [x] Confirmación del titular: #10032 y #10033 son sintéticos de QA, documentado en auditoría 2026-11-23.
- [x] No clasificar como actividad comercial: ambos pedidos son POS QA sintéticos según el titular; `providerTransactionId=null`, métodos `Cash`/`Other Payment Method`. No existe evidencia de settlement externo en la API consultada.
- [ ] Localizar factura/documento original o acreditar que no fue emitido.
- [x] #10032 queda clasificado como QA sintético y `UNSUPPORTED_ORDER_COMPOSITION`; no generar asiento ni replay.
- [ ] Reconciliar Booking V2 y CitasF2 solo tras evidencia y autorización.

**Bloqueo vigente:** el titular confirmó ambos pedidos como QA sintético. Wix los devuelve POS y `demo=false`, con métodos Cash/Other Payment Method y sin `providerTransactionId`. El payload de recuperación los clasifica ONLINE/WIX_PAYMENTS; no cumple el canal nativo. Añadido guard para revalidar `channelInfo.type` en el cron; su nuevo test offline está pendiente de ejecución. No ejecutar writers automáticos.
