> **Supersedencia 2026-12-07:** las secciones históricas que exigen Wix CLI Preview quedan retiradas. No ejecutar sus pasos. El flujo vigente es CI offline en PR y smoke público read-only fuera de PR: [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).

# Plan de cierre y despliegue — Marian Madrid

**Revisión:** 2026-12-07 08:05 Europe/Madrid  
**HEAD observado:** `main@699182358488e32badb62b3b9c8fb34a706a44ad`  
**Decisión:** NO-GO comercial.  
**Sitio QA designado:** `https://www.marianmadrid.es`. El Runtime automatizado debe usar Wix Preview; no utilizar el dominio publicado como fallback de Preview.

Este plan ordena el cierre técnico en una puerta previa de estabilización y siete hitos funcionales. No duplica lógica de negocio ni crea una segunda arquitectura de pruebas.

## Puerta previa G0 — Estabilización CI y controlador Preview

**Estado:** BLOQUEADO.

Evidencia del HEAD actual:
- Backend offline quality gates: run [47762879040](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47762879040), FAILURE; 118 suites / 1.097 PASS / 1 FAIL. Suite: `wix.preview.workflow.contract.test.mjs`.
- Wix Runtime: run [47762878890](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47762878890), FAILURE en `Validate runtime runner and PTY controller`; no llega a CLI ni Preview.
- PR #980: self-test PTY falla en `highlighted_source(clean_ansi_publish_selector) == "remote"`; no fusionar.

Tareas:
- [ ] Inspeccionar la aserción individual fallida del contrato offline; no inferirla del resumen.
- [ ] Corregir parser/selector del PTY y self-test con salida real del Wix CLI, ANSI y contexto PR vs main.
- [ ] Confirmar el selector por respuesta visible del CLI, no por el mero envío de Enter.
- [ ] Separar confirmación de selección, inicio de despliegue y disponibilidad de URL Preview.
- [ ] Reintentar únicamente errores transitorios explícitos, con límite y backoff; fallar rápido ante otros errores.
- [ ] Pasar self-test, contrato, Backend quality gates y Secret scanning en el mismo SHA.
- [ ] Repetir Runtime workflow hasta crear Preview; conservar logs de cada intento.

**Cierre G0:** CI offline y secret scan verdes; controlador PTY y contrato verdes; el workflow puede continuar a autenticación CLI/Preview.

## Hito 1 — Wix Preview, identidad, baseline y reconciliación #416

- [ ] Crear Preview del SHA integrado exacto y validar URL.
- [ ] Confirmar CLI login y `whoami` sin exponer identidad/secretos.
- [ ] Validar `STORAGE_STATE_B64`, Playwright browser launch y sesión QA privada.
- [ ] Ejecutar bridge-smoke y read-only smoke; no ejecutar writers en esta fase.
- [ ] Obtener fingerprint del código instalado en Wix Editor y compararlo con GitHub.
- [ ] Leer el estado actual de `CajaActual`, `ControlOperativo`, `CitasF2`, `TransaccionesTPV` y `MovimientosCaja`.
- [ ] Reconstruir cada compensación y proyección pendiente desde su origen.
- [ ] Reconciliar mediante writer canónico con lock/CAS, idempotencia, auditoría y read-back.
- [ ] Abrir caja mediante `SESSION_OPEN` solo cuando el snapshot y el flujo lo justifiquen.

**Cierre:** Preview y sesión autenticada operativos; SHA instalado identificado; estado CMS coherente sin registros huérfanos.

## Hito 2 — Reservas Bookings V2 (#211, #164)

- [ ] Reserva simple: disponibilidad, selección, confirmación y read-back.
- [ ] Reserva dual F1 → gap → F2 con recurso/profesional coherente.
- [ ] Validar duración, zona horaria, slots, solapamientos, locks e idempotencia.
- [ ] Fallos entre fases, compensación, cancelación y reprogramación.
- [ ] Bridge de calendario: allowlist, `MessageEvent.source`, nonce/correlación y actualización visual.
- [ ] Read-back Bookings V2 y `CitasF2` para cada caso.

**Cierre:** cero reservas duplicadas, fases huérfanas, gaps incorrectos o proyecciones inconsistentes.

## Hito 3 — TPV y ciclo de caja

- [ ] Apertura de caja y fondo inicial declarado.
- [ ] Entradas/salidas, arqueo parcial y Ticket X tras transacciones.
- [ ] Venta pendiente, venta en efectivo y read-back Wix Orders.
- [ ] Pagos parciales secuenciales en un pedido único, con justificante por parcial y saldo correcto.
- [ ] Rechazo, timeout, replay, idempotencia y recuperación.
- [ ] Cancelación de pedido, stock y read-back según configuración nativa Wix.
- [ ] Cierre Z manual con arqueo por cada medio habilitado.
- [ ] Segundo conteo completo si el primero difiere; si persiste, segundo conteo definitivo y motivo auditado.
- [ ] Fondo retenido, efectivo retirado, movimiento de cierre, secuencias y exportación.
- [ ] Conciliar importes en céntimos entre Orders, pagos, ledger, caja y Z.

**Cierre:** ciclo de caja completo y conciliado, sin duplicados ni pendientes silenciosos.

## Hito 4 — Devoluciones, pagos e inventario (#972)

- [ ] Devolución parcial/total y correlación con venta/pago original.
- [ ] Read-back del proveedor antes de declarar un refund confirmado.
- [ ] Cancelación y reposición de stock con el trigger Wix configurado.
- [ ] Clasificar pedidos POS históricos y resolver Order #10001 desde evidencia Wix nativa; no importar al ledger TPV por inferencia.
- [ ] Validar proveedor/terminal de tarjeta y Bizum o declarar el alcance sin esas integraciones.
- [ ] Mantener bonos y gift cards fuera de alcance hasta implementar balance, redemption, void y refund.

**Cierre:** reembolsos, inventario y ledger conciliados; límites de medios documentados.

## Hito 5 — Capa 3: auditoría, exportación y SharePoint

- [ ] Completar filtros/cursor y exportación paginada.
- [ ] Verificar redacción de PII/secrets y permisos.
- [ ] Revisar PR #979: creación de todos los segmentos de carpetas permitidos y contrato Graph.
- [ ] Confirmar grant `Sites.Selected` `write` sobre el sitio correcto.
- [ ] Verificar secretos Wix sin imprimir valores.
- [ ] Resolver clasificación `SYNTHETIC_TEST`/`PRODUCTION_CANDIDATE` con productor probado, no por fecha.
- [ ] Mapear tipos internos a Choice `TipoDocumento` únicamente con correspondencia aprobada.
- [ ] Ejecutar upload controlado a `MarianMadrid_RegistroFiscal`, PATCH permitido, read-back y SHA-256.
- [ ] Correlacionar paquete con SHA, entorno, IDs, `testRunId` y `traceId`.

**Cierre:** entrega Wix → SharePoint verificada por lectura posterior y checksum; sin automatización recurrente prematura.

## Hito 6 — Fiscalidad, facturación y SIF/Veri*Factu (#209)

- [ ] Resolver modelo fiscal y configuración canónica del titular.
- [ ] Validar series, emisor, identidad fiscal, IVA y tipos de factura.
- [ ] Cubrir rectificativas, anticipos, devoluciones y correlación con pagos.
- [ ] Contrastar XML, QR, hash, encadenamiento, remisión y recuperación con BOE/AEAT y documentación oficial vigente.
- [ ] Ejecutar vectores oficiales y entorno de pruebas; obtener validación profesional.
- [ ] Mantener el módulo fiscal desacoplado de los flujos generales TPV mientras no esté aceptado.

**Cierre:** aceptación fiscal documentada; no declarar conformidad por implementación parcial.

## Hito 7 — Hardware, regresión y aceptación

- [ ] Probar impresora, cajón portamonedas y terminal físico.
- [ ] Ejecutar regresión integral reserva → agenda → servicio/venta → cobro → devolución/cancelación → caja → X/Z → auditoría/exportación.
- [ ] Verificar móvil/desktop, permisos nativos Wix, errores visibles y recuperación.
- [ ] Confirmar SHA/fingerprint GitHub↔Wix y versión instalada.
- [ ] Cerrar evidencias CI, Preview, Runtime, CMS, integraciones y hardware.
- [ ] Emitir GO técnico, operativo y fiscal por separado.
- [ ] Obtener autorización expresa del propietario para apertura comercial.

## Método y reglas de ejecución

1. Un hito activo cada vez; lotes pequeños, atómicos y con dependencia explícita.
2. Inspeccionar código, productor, consumidor, persistencia y tests antes de corregir.
3. No insertar ni editar directamente registros CMS para simular operaciones; usar writers canónicos.
4. Cada escritura QA: identidad autorizada, marcador, SHA, `testRunId`, `traceId`, before/after y read-back.
5. Una sola lógica de dominio; los adaptadores solo sustituyen efectos externos irreversibles.
6. No borrar ledgers append-only, movimientos contabilizados ni cierres; rectificar mediante eventos trazables.
7. Registrar por separado CI offline, Preview, Runtime, integración externa y aceptación fiscal.

La lista ejecutable por tareas está en [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md). Los criterios GO/NO-GO están en [RELEASE-READINESS](RELEASE-READINESS.md).


---

## Addendum de secuencia vigente — 2026-12-07 (sustituye G0/G1 Preview)

El propietario ha ordenado omitir Wix Preview y la verificación online de PR. El flujo de aceptación de cambios se limita a tests offline. El workflow Runtime publicado no participa en los checks de PR.

### G0 — Baseline offline y candidata actual #999

- [x] Consolidar cambios de crawler publicado read-only y SharePoint en una sola PR Draft.
- [x] Eliminar workflow heredado Wix CLI Preview de `main` (commit `8806d0e`).
- [x] Quitar trigger `pull_request` del workflow de Runtime publicado.
- [x] Retirar auditoría npm online del evento PR.
- [x] Ejecutar Layer 1, Layer 2 y suite completa sobre el SHA baseline `a0041d8...`: run 47812807958, 120 suites / 1.084 PASS / 0 FAIL.
- [x] Ejecutar verificadores SDK (Cart V2, Order Transactions, TPV) y ESLint: SUCCESS.
- [ ] Repetir `npm ci`, Layer 1, Layer 2, suite completa, verificadores SDK y ESLint sobre el HEAD actual de #999; registrar nuevo run/SHA.
- [ ] Corregir fallos con diffs verificables; no aceptar mocks que oculten defectos.

**Evidencia baseline:** run [47812807958](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47812807958), SHA `a0041d892af1f7b6e2b15b76d43998d8d0f1447b`: Layer 1 40/538/0; Layer 2 18/295/0; suite completa 120/1.084/0; SDK Cart V2, Order Transactions y TPV SUCCESS; ESLint SUCCESS. Secret scanning SUCCESS en run 47812807905. El candidato #999 añade guard POS, test nuevo y elimina PTY; su batería completa aún no tiene run verde. El último run 47816273385 falló porque un test Z leía el workflow Preview eliminado; se corrigió. `main` ya no contiene el workflow Preview desde `8806d0e`.

### G1 — Readiness funcional sin Preview

- [ ] Mantener el crawler publicado exclusivamente read-only y fuera del gate PR.
- [ ] Revisar estáticamente el bridge y sus contratos offline.
- [ ] Reconciliar #416 únicamente tras snapshot CMS actual y writer canónico.
- [ ] No efectuar reservas, pagos, cierres ni cambios CMS como parte de este hito offline.

### Hitos 2–7 conservan su alcance

Reservas Bookings V2, ciclo TPV/caja, devoluciones/inventario, SharePoint Runtime, fiscalidad y hardware siguen pendientes según sus listas originales. La retirada de Preview no convierte esos hitos en aceptados: Runtime, CMS, proveedores, permisos externos, hardware y conformidad fiscal siguen sin comprobarse.

**Release:** NO-GO comercial. El baseline offline está verde; el candidato #999 necesita nueva ejecución por el guard POS añadido. Runtime/CMS/SharePoint, reservas, TPV operativo, fiscalidad y hardware siguen pendientes.


### G1 — snapshot y reconciliación P0 #416 (2026-12-07)

- [x] Snapshot consistente read-only de CMS.
- [x] Cruce de Wix eCommerce Orders + Transactions.
- [x] Cruce de Wix Bookings Reader V2.
- [x] Evidencia incorporada al issue #416.
- [x] Confirmación del titular: #10032/#10033 son QA sintético (auditoría 2026-11-23); `demo=false` no demuestra settlement externo.
- [ ] Definir disposición terminal y auditable de las tres filas PENDING_RECOVERY sin generar ledger productivo.
- [ ] Reconciliar Booking V2 y CitasF2 (CANCELED/PAID vs CONFIRMED/PENDING_LEDGER) mediante writer canónico y read-back.
- [ ] Resolver discrepancia Bookings `PAID` / eCommerce `FULLY_REFUNDED` para #10033.
- [ ] Reconciliar espejo `CitasF2` solo con evidencia de origen.
- [ ] Recuperar documento fiscal original antes de proyectar ventas/refunds.

**P0 de integridad QA sigue abierto:** el titular confirmó #10032/#10033 como sintéticos; ambos son canal POS, métodos Cash/Other Payment Method, `providerTransactionId=null`. El payload de recuperación los clasifica ONLINE/WIX_PAYMENTS. El cron ahora revalida el canal nativo antes de replay; el test añadido está pendiente de ejecución. Las tres filas siguen PENDING_RECOVERY y CitasF2 está desactualizado. No crear movimientos, asientos, rectificativas ni cierre Z.
