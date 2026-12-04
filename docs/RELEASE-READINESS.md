# Release readiness — Marian Madrid

**Corte:** 2026-12-04 21:05 CET · **main:** `479cc1defe66985050817ec1998189304798e6ce`  
**Veredicto global: NO-GO comercial.**

El sitio Wix está Published y Velo activo, pero no se ha verificado el fingerprint Git↔Wix ni ejecutado Preview autenticado. CI offline SUCCESS no equivale a aceptación Runtime.

## Matriz de aceptación

| Dominio | Estado actual | Evidencia necesaria |
|---|---|---|
| Capa 0 — seguridad, DAL, validación y persistencia | CI offline SUCCESS | WebMethods en Runtime, permisos, errores, locks, idempotencia y persistencia |
| Capa 1 — Bookings simples/duales | Código integrado; Runtime pendiente | F1/F2, gap, mismo profesional, add-ons, pagos nativos, cancelación/reprogramación y read-back |
| Capa 2 — TPV/caja | Código integrado; Runtime pendiente | Apertura, venta, cobro offline, movimientos, devoluciones, X/Z, exportación, auditoría y read-back |
| Capa 3 — auditoría/exportación | Outbox y transporte Graph en código; conexión pendiente | Identidad, secretos, permisos, site/drive, entrega, descarga, SHA-256, acuse y aceptación |
| Fiscal/SIF/Veri*Factu | NO habilitado | Decisión #209, configuración aprobada, pruebas oficiales, cadena, remisión y recuperación |
| Git↔Wix | No comprobado | SHA/fingerprint en Editor/Published |
| Hardware | No comprobado | Impresora, cajón y lector en flujo real |
| SharePoint / M365 | Estructura base creada; Runtime no comprobado | Cierre de la fase 10 del plan de despliegue |

## Hito actual 1/10 — Preview controlado

El código main contiene la ruta de reconciliación del singleton legacy, pero se detectó que el estado de solo lectura no habilitaba el botón de apertura para el singleton exacto `PRUEBA/OPEN/ONLINE`. La corrección de elegibilidad estricta y el modo manual `session-open` con efectivo contado explícito están en PR [#942](https://github.com/nachoortegazgz/marianmadridz/pull/942), CI offline PASS (118 suites / 1.060 PASS / 0 FAIL; ESLint SUCCESS; contrato TPV estático 15 PASS / 0 FAIL; secret scan SUCCESS), abierta y aún no integrada en main.

Criterios de aceptación de apertura:
1. Operador autenticado y autorizado; `CASHIER_STATE` muestra el día/sesión esperada y permite abrir.
2. Se introduce el efectivo físico contado; no se reutiliza el importe de la proyección legacy.
3. `SESSION_OPEN` reconcilia el singleton exacto bajo lock y crea sesión, movimiento `APERTURA` y auditoría.
4. Read-back confirma sesión `ABIERTA`, importe y claves de idempotencia, movimiento/auditoría correlacionados y `CajaActual=CANONICAL/ABIERTA` con el mismo `sessionId`.
5. Si el resultado es incierto, no se reintenta a ciegas; se consulta estado persistido y se recupera por idempotencia.

## Condiciones no negociables

- No ejecutar el cron global de compensaciones hasta clasificar/reconciliar individualmente los 2 casos `CitasF2` y 3 compensaciones pendientes (#416).
- No modificar CMS directamente ni llamar al writer de reconciliación por REST.
- No declarar fiscalidad SIF/Veri*Factu conforme sin completar #209 y validar requisitos oficiales.
- No declarar SharePoint operativo por tener carpetas creadas: la fase final exige Graph E2E, read-back, checksum y control de permisos.
- Mantener NO-GO hasta superar los gates Runtime, fiscales y de operación aplicables.

## Cuenta atrás

La secuencia completa de 10 hitos, con responsables y criterios de aceptación, está en [MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md). La Capa Externa SharePoint/M365 es el hito 10 y fase final integral; no bloquea por sí sola la apertura diaria del MVP TPV/agenda si no se convierte en requisito contractual de lanzamiento.

