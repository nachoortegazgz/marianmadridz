# Auditoría profunda TPV y decisión E2E — 2027-01-02

## Resultado ejecutivo

**Estado: NO-GO para escrituras E2E en Wix compartido; PASS para CI offline del SHA auditado.** No se ejecutaron escrituras CMS, operaciones económicas, reservas, movimientos, devoluciones, cierres, pagos ni remisiones fiscales. No se generaron anotaciones en colecciones porque el destino operativo sigue siendo el CMS LIVE compartido y no existe evidencia suficiente de ventana/caja aislada ni contención de efectos secundarios. Esta decisión respeta la política QA vigente y evita contaminar la caja operativa.

## F0 — Baseline verificado

- Repositorio: `nachoortegazgz/marianmadridz`.
- Rama: `main`.
- HEAD: `ce25dd2f1fb214c7b29b6ba0a7c30394100e17f3`.
- CI push de ese SHA: Backend offline quality gates run [53227751595](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53227751595) y Wix platform guards run [53227751616](https://github.com/nachoortegazgz/marianmadridz/actions/runs/53227751616), ambos `completed/success`.
- Backend job completó Layer 1, Layer 2, suite offline completa, P0 tests modificados, verificadores SDK Wix (Cart, Order Transactions, TPV) y ESLint. No equivale a Runtime.
- Wix GetSiteContext: MetaSite `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado **Draft**, Editor clásico, Velo activo, EUR/Europe-Madrid. Instaladas Wix Bookings, Wix Payments, Wix Stores catálogo V3, Wix Members Area, Wix Invoices V1.
- PR #2417 sigue abierta. API de PR/patch devuelve 0 archivos, mientras el endpoint de commits lista seis commits y el head es un merge commit. La comparación `main...docs/revalidate-2027-01-02-live-state` informa `diverged`, seis commits ahead y cero archivos en el resultado. No fusionar una PR con diff no verificable; requiere reconciliar la rama/PR antes de decidir.

## F1–F4 — Contratos e invariantes auditados

Fuentes versionadas leídas: `docs/AGENT-EXECUTION-ALGORITHM.md`, `docs/TPV-UNIFIED-FLOW.md`, `docs/QA-TESTING-POLICY.md`, `docs/TPV-DEVELOPMENT-GUIDE.md`, `tests/runtime/QA-EXECUTION-MATRIX.md`, runner y workflow TPV.

- Flujo canónico: HTML TPV → bridge V1 → controlador Velo → WebMethods backend → DAL/repositorio → CMS y Wix Apps → read-back/conciliación.
- `TransaccionesTPV` es intención/registro comercial; no prueba cobro ni movimiento físico.
- `MovimientosCaja` es ledger físico canónico; `CajaActual` es proyección de sesión; `ControlOperativo` guarda locks/idempotencia/auditoría; `HistoricoCierresZ` es legacy, no writer canónico del Cierre Z v3.
- Autorización se decide en backend; la ACL de página Wix Members es independiente y sigue sin aceptación Runtime acreditada.
- Pagos TPV V1 admitidos: EFECTIVO, TARJETA y BIZUM. Tarjeta/Bizum son declaración manual/externa; no equivalen a confirmación PSP. No hay pago batch de varios medios en una llamada; pagos parciales secuenciales según contrato. No se ha acreditado integración de captura TPV con Wix Payments.
- Cierre Z debe bloquear pagos PENDING/RECONCILIATION_REQUIRED, conciliar cada medio y conservar ledger append-only.
- No asumir atomicidad multi-documento Wix; exigir idempotencia, locks, recuperación, read-back y conciliación.
- AEAT/Veri*Factu, QR, SIF, hash y validador oficial quedan fuera de cambios; ningún writer/remisión fiscal se ejecutó.

## F5–F7 — Pruebas y simulacros

### Ejecutado y PASS

| Prueba | Evidencia | Resultado |
|---|---|---|
| Backend offline quality gates | Run 53227751595, job Backend quality gates | PASS |
| Wix platform guards | Run 53227751616 | PASS |
| Layer 1 / Layer 2 / suite offline completa | Steps del job 164833314394 | PASS |
| Tests P0 modificados | Step “Run changed P0 tests with node:test” | PASS |
| SDK Wix Cart / Order Transactions / TPV | Tres steps SDK en el mismo job | PASS |
| ESLint | Step “Run ESLint” | PASS |
| Contrato de runner y guards de escritura | Incluido en la suite offline del SHA | PASS contractual, no Runtime |

### No ejecutado / bloqueado

| Simulacro E2E | Estado | Motivo |
|---|---|---|
| Apertura de caja en CMS | BLOCKED | `CajaActual` es singleton compartido; requiere reconciliación inmediata y ventana reservada. |
| Venta + pago efectivo simulado + read-back | BLOCKED | El workflow de escritura usa CMS LIVE compartido y Wix Apps no quedan aisladas. |
| Tarjeta/Bizum simulados | BLOCKED | No ejecutar datáfono/PSP/Bizum; requiere adaptador offline o autorización específica de flujo sintético y no confundir confirmación manual con liquidación. |
| Pago parcial secuencial / mixto | BLOCKED | El contrato permite parciales secuenciales, pero las escrituras tenant no están autorizadas por los gates actuales. |
| Movimiento entrada/salida | BLOCKED | Modifica ledger físico y efectivo esperado de caja compartida. |
| Devolución en efectivo | BLOCKED | Afecta ledger, saldo y conciliación; no hay entorno de datos aislado acreditado. |
| Ticket X / Cierre Z | BLOCKED | Cierre real de la sesión singleton compartida podría bloquear la operativa y crear histórico económico. |
| Bookings simples/duales F1/F2 | BLOCKED | Test Site comparte CMS y Bookings App data; los workflows disponibles son read-only. |
| Wix Runtime Preview autenticado | NOT RUN | No se ha despachado workflow; no hay evidencia de sesión Preview válida ni de sincronización Editor↔GitHub. |
| Persistencia de anotación en CMS | NOT RUN | El runner no escribe `TrazabilidadEjecuciones` ni persiste `human_annotation`; el run-name no es evidencia CMS. |

## Guardas de entorno y autorización

- La política QA vigente establece que `?rc=test-site` comparte CMS LIVE con Published y que Wix Apps/Bookings/Orders/Payments/automatizaciones tampoco quedan aisladas por esa ruta.
- El workflow `wix-preview-sandbox-tpv.yml` es read-only. La batería `wix-preview-readonly-battery.yml` también es read-only.
- Existe `wix-preview-controlled-tpv-write-e2e.yml`, pero sus propios inputs requieren confirmaciones independientes: escritura CMS compartida, anotación humana, cliente QA, Preview reservado, reconocimiento de Wix Apps LIVE, ventana de caja reservada, efectos externos bloqueados, automatizaciones contenidas, notificaciones desactivadas y transacciones ficticias. La conexión GitHub disponible no expone `workflow_dispatch`; no se ha ejecutado.
- El marcador obligatorio del workflow de escritura está en tensión con la política vigente 2026-12-31, que retiró el prefijado automático y dejó la anotación como decisión humana opcional. No inventar un marcador para sortear el gate.
- No se ha verificado en vivo el modo efectivo del PSP, las automatizaciones protegidas, la contención de notificaciones ni la sincronización del código Wix Editor al SHA.
- El estado Draft del sitio no constituye aislamiento de CMS.

## Hallazgos / riesgos

1. **P0 — Datos compartidos:** el Test Site y Editor Preview usan el CMS LIVE. Ejecutar apertura, venta, movimiento, refund o Z podría alterar caja/contabilidad de negocio.
2. **P0 — Caja singleton:** el estado actual debe leerse inmediatamente antes de cualquier operación; snapshots anteriores mencionan una sesión OPEN y `PENDING_RECONCILIATION`, no se presume que haya cambiado ni se muta.
3. **P0 — Contención de efectos externos incompleta:** no existe evidencia de read-back reciente de automations/notificaciones ni de Payments TEST efectivo en este corte.
4. **P1 — Anotación sin persistencia:** `human_annotation` del workflow se usa como etiqueta del run, no como anotación CMS correlacionada; no satisface trazabilidad persistida.
5. **P1 — Falta Runtime:** identidad, roles, ACL de página, puente HTML, persistencia Wix, read-back, conciliación y recuperación no están aceptados en Runtime.
6. **P1 — Conciliación de pagos:** tarjeta/Bizum son externos/manuales y no hay prueba de liquidación PSP; no declarar pagado por la confirmación del operador.
7. **P1 — PR #2417:** diff API vacío pero commits divergentes; mantener sin merge hasta reconciliar el diff.

## Decisión y siguientes acciones

1. Mantener `RELEASE: NO-GO`, AEAT `TEST_EXTERNAL` y comunicaciones/remisiones bloqueadas.
2. Mantener los simulacros offline con dobles para probar reglas de negocio, sin cambiar el código de dominio.
3. Antes de cualquier write tenant, exigir verificación contemporánea de caja, ventana de caja reservada, control de concurrencia, confirmación de transacciones ficticias, contención de automations y notificaciones, Payments TEST efectivo y autorización específica de los efectos sobre CMS/Wix Apps LIVE.
4. Corregir el gap de anotación: si se exige trazabilidad de simulacro en colecciones, añadirla mediante el writer canónico `ControlOperativo`/`TrazabilidadEjecuciones`, con transactionId/traceId, read-back e idempotencia; no crear colección QA ni writer paralelo. Este cambio requiere diseño de contrato y tests antes de ejecutar en tenant.
5. Reconciliar PR #2417 con un diff verificable y revisar checks de su SHA exacto.

## Evidencia negativa importante

En esta sesión no se hicieron llamadas de escritura Wix, CMS, Bookings, Orders, Payments, AEAT o SharePoint; no se ejecutaron cargos, capturas, notificaciones, automatizaciones, jobs, refunds, cierres, remisiones ni despliegues. No se declara Runtime E2E PASS.
