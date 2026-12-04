# Estado actual del proyecto — Marian Madrid

**Última revisión:** 2026-12-04 22:46 CET  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD main verificado:** `a1faa35bbbaf4a5b74fa9c4016e91dc0e9305014`.  
**PR #941:** MERGED en el HEAD actual. **PR #942:** abierta, modo aislado de apertura Preview aún no integrado.  
**CI actual de main:** backend quality gates FAILED en el paso `Audit dependencies` (run [47429342483](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47429342483)); secret scan SUCCESS (run [47429342172](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47429342172)). El artefacto npm audit registra 1 HIGH, 7 MODERATE, 0 CRITICAL. No hay un nuevo resultado PASS de la suite completa en este HEAD.  
**Decisión:** **NO-GO comercial**. No se ha acreditado Runtime E2E, apertura de caja, conciliación de reservas ni habilitación fiscal.

> Este documento es la única fuente de estado resumido. Los informes con fecha, SHA o snapshots anteriores son evidencia histórica, no estado vivo. Revalidar GitHub y Wix antes de cada intervención.

## 1. Estado verificable de GitHub

- [Verificado en GitHub] `main` apunta a `a1faa35bbbaf4a5b74fa9c4016e91dc0e9305014`.
- [Verificado en GitHub] PR [#941](https://github.com/nachoortegazgz/marianmadridz/pull/941) está MERGED en `a1faa35`.
- [Verificado en GitHub] PR [#942](https://github.com/nachoortegazgz/marianmadridz/pull/942) sigue OPEN; contiene la apertura controlada `session-open` y exige fondo inicial explícito. No acredita ejecución Preview.
- [CI ejecutado] Backend quality gates: [run 47429342483](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47429342483) — FAILED en `Audit dependencies`. Resumen literal del artefacto: `high=1, moderate=7, critical=0, total=8`. El paquete `cross-spawn` está fijado en 7.1.0; el advisory HIGH afecta a versiones anteriores a 7.1.1. No se ha aplicado todavía la corrección.
- [CI ejecutado] Secret scanning: [run 47429342172](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47429342172) — SUCCESS.
- [No comprobado] Suite completa, ESLint y gates Wix SDK sobre el HEAD actual: el workflow se detuvo antes de ejecutarlos por el gate de dependencias.
- [No comprobado] SHA/fingerprint realmente instalado en Wix Editor/Preview/Published.

## 2. Avances integrados

### Reservas y sincronización

- [Verificado en código] Writer Bookings V2 elevado para F1/F2; `processDualBooking` exige miembro y resuelve `memberId/contactId` en servidor.
- [Verificado en Wix read-only 2026-12-04] El miembro solicitado existe, está APPROVED, ACTIVE y con loginEmailVerified=true; sus IDs coinciden con la identidad persistida en CitasF2. Esto no demuestra una sesión activa en navegador.
- [Verificado en Wix read-only 2026-12-04] CitasF2: 17/17 registros tienen todos los campos requeridos, tipos y formatos correctos; 17/17 scheduleId GUID y timeZone Europe/Madrid. Cuatro pares duales cumplen mismo resourceId y gap configurado (20/20/20/40 minutos).
- [Verificado en Wix read-only 2026-12-04] 11/17 registros tienen memberId+contactId+email y evidencia de aviso de privacidad; los 6 restantes son SIMPLE y requieren clasificación de origen. Los 17 registros son PRESENCIAL; no hay evidencia live de ONLINE/Cart V2 ni add-ons.
- [Verificado en Wix read-only 2026-12-04] 6 proyecciones tienen bookingStatus distinto del Bookings nativo (nativo CANCELED); 2 reservas nativas activas no tienen proyección. ControlOperativo: 19 WEBHOOK_EVENT, 37 WEBHOOK_CLAIM, 0 BOOKING_CANCELED y 3 COMPENSATION/PENDING_RECOVERY.
- [Verificado en código] `reconcileMissingConfirmedBookingProjections` contempla reconciliar proyecciones canceladas y reservas confirmadas ausentes; está programado a los minutos 15 y 45. [No comprobado] Ejecución real del cron. No ejecutarlo sin autorización y revisión del alcance.
- [No comprobado] Reserva simple/dual completa desde navegador, checkout online, add-ons, confirmación visible, cancelación, reprogramación y read-back E2E.
- [No aceptado como E2E] El fragmento Cline 3/3 solo prueba carga superficial; dos aserciones son tautológicas y no existen esos tests en `main`.
- Informe completo: [auditoría Bookings/CitasF2 2026-12-04](qa/2026-12-04-bookings-live-readonly-audit.md).

### TPV y caja
- [Verificado en PR #933/#934] Idempotencia de venta y refund, recuperación de replay, locks de sesión y lock CAS global del ledger físico, validación de movimientos, filtro de Ticket Z por sesión y recuperación protegida por estado de pedido PAID.
- [Verificado en PR #934] Reconciliador CajaActual usa `recordSource` canónico, comprueba identidad del singleton y conserva snapshot monetario legado antes de normalizar la proyección.
- [CI ejecutado] Contratos y suite offline verdes en el HEAD revisado.
- [No comprobado] Caja, venta, pago, devolución, X/Z, read-back y conciliación en Wix Runtime.

### Identidad y configuración
- [Verificado en historial Git] Identidad colaborador USER diferenciada de MEMBER; seeder fiscal administrativo con singleton canónico y validación de identidad fiscal.
- [No comprobado] Configuración fiscal real aprobada ni activación SIF.

## 3. Bloqueos abiertos

| Issue | Prioridad | Situación | Criterio pendiente |
|---|---|---|---|
| [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416) | P0 | Abierta | Snapshot read-only 04-12: CajaActual PRUEBA/OPEN/ONLINE sin sesión/metadatos v3; 3 compensaciones PENDING_RECOVERY; 2 CitasF2 PENDING_LEDGER (0 €) vinculadas a Orders POS #10033 FULLY_REFUNDED y #10032 PAID. Writer `reconcileUnverifiedPruebaCajaActual` ya está conectado a `abrirSesionCaja` bajo lock; no se ha ejecutado. Pendientes compensaciones/proyecciones y read-back Runtime |
| [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209) | P0 | Abierta | SIF/Veri*Factu: mapa fiscal, contrato/hash, vectores oficiales, remisión/recuperación y aprobación |
| [#211](https://github.com/nachoortegazgz/marianmadridz/issues/211) | P1 | Abierta | Campaña E2E autenticada Bookings + Payments + agentes, con efectos externos controlados |
| [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164) | P1 | Abierta | Handshake del calendario en navegador/Wix Preview; conservar allowlist y validación de source |

El estado de las issues se ha consultado en GitHub durante esta revisión. Los detalles CMS contenidos en sus cuerpos son históricos salvo que incluyan una lectura fechada posterior.

## 4. Límites de aceptación

- [No comprobado] SHA/fingerprint de código instalado en Wix Editor/Published y sincronización Git↔Wix.
- [No comprobado] Wix CLI autenticado (`wix whoami`), Preview/Published E2E y Playwright autenticado.
- [Verificado en Wix read-only 2026-12-04] CajaActual=1 legacy PRUEBA/OPEN/ONLINE, sin sessionId ni metadata TPV v3; ControlOperativo=119 (3 compensaciones PENDING_RECOVERY, 13 TPV_TEST_RUN históricos); CitasF2=17 (2 PENDING_LEDGER, totalAmount=0); TransaccionesTPV=0; MovimientosCaja=0; MapaStaff=5 (0 CONFIG_SISTEMA). TPV_TEST_SESSION_LOCK=0. No se han realizado escrituras CMS, pedidos, pagos, reservas ni automatizaciones.
- [No comprobado] Impresión física, cajón, lector, conciliación bancaria y transporte real de Capa 3.
- SIF/Veri*Factu permanece separado y fail-closed. No declarar conformidad ni activar remisiones productivas.

## 5. Cuenta atrás de despliegue — máximo 10 hitos

| Hito | Alcance de aceptación | Estado |
|---:|---|---|
| **1** | Preview autenticado: apertura controlada con fondo contado de **300,00 €** y read-back de CajaActual/sesión/ledger | EN CURSO — PR #942 abierta; Runtime no ejecutado |
| **2** | Reserva simple y dual: miembro, disponibilidad, profesional, gap, persistencia completa CitasF2 y confirmación/agenda | EN CURSO — 17/17 campos estructurales; Runtime E2E pendiente |
| **3** | Ciclo Bookings: cancelación, reprogramación, webhooks, reconciliación de estados y read-back de pares | BLOQUEADO — 6 divergencias; 0 marcadores BOOKING_CANCELED |
| **4** | TPV: venta, cobro efectivo/tarjeta/Bizum manual, cancelación y read-back Orders/CMS | PENDIENTE |
| **5** | Movimientos, arqueo X, cierre Z, exportación keyset y auditoría | PENDIENTE |
| **6** | Devoluciones, pagos externos, Orders y compensaciones pendientes | PENDIENTE — no ejecutar cron global a ciegas |
| **7** | Roles, permisos, configuración, Wix Automations y notificaciones | PENDIENTE |
| **8** | SIF/Veri*Factu, facturación, cadena y validación BOE/AEAT | PENDIENTE — fail-closed |
| **9** | Hardware, Published smoke, monitorización y aceptación operativa | PENDIENTE |
| **10** | Capa externa M365/SharePoint/Power Automate: evidencia, hash, permisos y read-back | FASE FINAL — [CAPA_EXTERNA_PLAN.md](CAPA_EXTERNA_PLAN.md) |

No pasar un hito por CI offline o por existencia de código. Cada aceptación requiere evidencia Runtime del recorrido completo, campos, formato, colección, identidad y read-back. No crear/cancelar reservas en Published ni ejecutar reconciliadores hasta confirmar aislamiento y autorizar escrituras.

## 6. Documentación rectora

- [Directrices maestras](PROJECT-DIRECTIVES.md)
- [Política QA](QA-TESTING-POLICY.md)
- [Canon de arquitectura](PROJECT-CANON.md)
- [Flujo TPV](TPV-UNIFIED-FLOW.md)
- [Plan de cierre y prompts](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md)
- [Release readiness](RELEASE-READINESS.md)
- [Índice documental](INDEX.md)

## 7. Registro de esta revisión

Se actualiza el estado GitHub al HEAD `a1faa35`, se registra el fallo actual de dependency audit y se incorpora la auditoría Wix read-only de Bookings/CitasF2. No se modifican CMS, reservas, pedidos, pagos ni ledgers; no se ejecutan crons ni Wix Runtime. El informe de auditoría está en [docs/qa/2026-12-04-bookings-live-readonly-audit.md](qa/2026-12-04-bookings-live-readonly-audit.md).
