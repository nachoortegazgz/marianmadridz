# Plan de pruebas Runtime — Marian Madrid

**Revisión:** 2026-12-09.  
**Estado:** plan de ejecución; no equivale a pruebas ejecutadas.  
**Política rectora:** [QA-TESTING-POLICY](../../docs/QA-TESTING-POLICY.md).  
**Runbook TPV:** [PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK](../../docs/PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md).  
**Estado vivo:** [STATE-NOW](../../docs/STATE-NOW.md).

## 1. Arquitectura de pruebas vigente

| Capa | Herramienta | Qué acredita | Qué no acredita |
|---|---|---|---|
| CI/offline | Node test runner, contratos, SDK verifiers, ESLint, workflows | Código y contratos en SHA probado | Wix Runtime, persistencia real o despliegue |
| Smoke público | `scripts/wix-runtime-site-smoke.mjs` | Disponibilidad/navegación HTTPS anónima read-only | Login, TPV, CMS o writers |
| TPV Runtime autenticado | `scripts/wix-published-site-tpv-e2e.mjs` | Bridge, contexto, permisos, capacidades y lecturas; escrituras solo con gates | Reservas, hardware, cobro PSP real o notificaciones |
| Harness explícito | `tests/runtime/webhook-claim-concurrency.harness.js` | Sonda manual si se invoca explícitamente en sitio publicado | Suite Playwright automática o evidencia por sí sola |

Wix CLI Preview, PTY y los harnesses ligados a ese CLI están retirados. No reintroducir `wix preview`, `WIX_PREVIEW_URL`, `wix.to` ni los tests históricos como gate o fallback. Esto no elimina la ruta Preview del Editor confirmada por el propietario: el runner actual admite `WIX_TPV_RUNTIME_TARGET=PREVIEW_SANDBOX` con `/tpv?rc=test-site` y `WIX_TPV_RUNTIME_TARGET=PUBLISHED_SITE` con `/tpv`. Preview escribe en Sandbox; Published escribe en Online. El estado Wix consultado el 2026-12-09 es Draft, por lo que Published/Online no se ejecuta hasta verificar el estado Published y el SHA sincronizado.

## 2. Identidad y silencio

- Operador TPV: sesión de navegador autenticada privada en `WIX_STORAGE_STATE_PATH`; debe tener acceso nativo Wix a la página.
- Cliente QA: registro Wix Members confirmado expresamente por el propietario; se resuelve mediante `WIX_QA_CUSTOMER_CONTACT_ID` secreto. El nombre solo se usa como término de búsqueda. El informe no expone PII.
- Para esta batería no se permite ninguna notificación a clientes: email, SMS, WhatsApp, Wix Bookings, Wix Orders, CRM ni automatizaciones.
- El flag `WIX_TPV_NO_CUSTOMER_NOTIFICATIONS=YES` solo registra una verificación humana previa; no desactiva notificaciones. No iniciar escrituras si la configuración real no se ha auditado.
- El runner fuerza `notifyParticipants=false` y `sendSmsReminder=false` en Create Booking, `notifyParticipants=false` en Cancel Booking y Reschedule Booking. ConfirmOrDeclineBooking no expone opción de supresión en su schema SDK; reservas Runtime siguen bloqueadas hasta resolver la ruta de confirmación y auditar notificaciones nativas.

## 3. Orden de ejecución

1. **Preflight read-only:** seleccionar explícitamente `PREVIEW_SANDBOX` o `PUBLISHED_SITE`; host, SHA sincronizado, sesión del operador, permisos nativos, bridge, capabilities, estado de caja y sesión actual.
2. **TPV read-only:** estado de caja, movimientos, auditoría y filtros/paginación permitidos.
3. **TPV escrituras QA:** solo tras confirmar aislamiento de datos, ausencia de actividad comercial, cero notificaciones y guardas de efectos externos; una sola batería secuencial.
4. **Reservas:** no ejecutar hasta que creación, confirmación, cancelación y reprogramación usen las opciones de notificación desactivadas y se hayan auditado las notificaciones nativas/automatizaciones.
5. **Read-back:** comparar pedido, pagos manuales, ledger, movimientos, auditoría, sesión y cierre por IDs y céntimos.
6. **Cierre:** conservar informe y evidencia; no borrar registros append-only.

## 4. Matriz funcional de alto nivel

| Área | Casos | Evidencia mínima |
|---|---|---|
| Acceso | Miembro autorizado por permisos nativos; colaborador USER y miembro MEMBER | Sesión autenticada, contexto, capabilities y operación permitida en Runtime |
| TPV lectura | Caja, sesión, ledger, auditoría, filtros y paginación | Respuesta sanitizada y read-back |
| Caja | Apertura, movimiento, estado y sesión propia | IDs, céntimos, testRunId y read-back |
| Venta | Efectivo, tarjeta externa, Bizum, mixto secuencial | Pedido/venta, pagos, ledger y auditoría correlacionados |
| Devolución | Efectivo | Referencia al original, importe inverso y read-back |
| Tickets | Ticket X, cierre Z manual, segundo conteo ante discrepancia | Totales por medio, conteos, movimiento de cierre y auditoría |
| Idempotencia | Replay idéntico y payload conflictivo | Misma operación en replay; conflicto explícito ante cambio |
| Recuperación | Timeout, error parcial, compensación y lock | Estado incierto visible, sin duplicados ni lock huérfano |
| Reservas | Simple, dual F1-gap-F2, cancelación y reprogramación | Booking nativo, CitasF2, gap, mismo recurso cuando proceda y read-back; bloqueado hasta garantía de silencio |
| Integraciones | SharePoint, hardware, PSP | Solo tras habilitación explícita y prueba específica; no inferir por CI |

## 5. Reglas de ejecución

- Una sola batería escritora a la vez; `workers: 1`, sin paralelismo entre sesiones de caja.
- No reintentar automáticamente escrituras con resultado incierto. Reconciliar el estado nativo y CMS antes de cualquier reentrada.
- No adoptar, cerrar ni modificar una sesión preexistente.
- Si una batería falla después de abrir su propia sesión, el runner solo consulta su estado y exige Cierre Z manual; nunca ejecuta Ticket Z automáticamente como limpieza.
- Importes en céntimos enteros; no redondear discrepancias.
- No invocar PSP, no enviar comunicaciones, no ejecutar refund bancario.
- No usar datos de otros clientes ni exponer datos del cliente QA.
- No ejecutar Cierre Z fuera de la sesión creada por la batería y correlacionada con su `testRunId`.

## 6. Evidencia requerida

Guardar SHA completo, workflow/run si existe, entorno, host, modo, caso, identidad técnica redactada, request/response sanitizados, `testRunId`, `traceId`, IDs de correlación, read-back y resultado. Distinguir:

- `[Ejecutado en CI/offline]`
- `[Ejecutado en web pública]`
- `[Ejecutado en Wix Runtime]`
- `[No comprobado]`

No marcar Runtime PASS por lint, mocks, análisis estático, un HTTP 200 ni documentación.
