# FAILURES — fallos y bloqueos vigentes

**Corte:** 2026-12-30. Un issue abierto identifica trabajo pendiente; no todos sus escenarios están reproducidos en Runtime. Revalidar antes de implementar una corrección.

## Fallos reproducidos

- **Bookings E2E — #2244:** último runner terminó `FAIL / BOOKING_QA_WRONG_SERVICE`; el título del widget no correspondió al servicio F1 esperado. Evidencia: `bookingSubmissionAttempted=false`, `businessWritesInvoked=false`, `bookingResult=NOT_STARTED`; no hubo reserva ni pago. Corregir solo tras reproducir el binding/widget en Wix Editor.
- **Test Site autenticado:** intento de navegación a `?rc=test-site` no alcanzó el flujo de reserva; el código HTTP exacto no quedó registrado. No presentar esto como fallo del backend ni como E2E ejecutado.

## Bloqueos P0 abiertos

- **#520 — Wix Automations:** 14 automatizaciones ACTIVE. Dos tareas Agent Maker programadas no tienen definición completa ni run history inspeccionados. Inspección manual de Dashboard pendiente; no pulsar Test/Run/Rerun ni editar estados.
- **#1212 — Bookings checkout:** entorno Wix no productivo compatible con checkout no acreditado.
- **#1210 — ciclo F2:** lifecycle nativo tras pago F1 por Cart V2 pendiente de verificación.
- **#1204 — Cart V2:** expiración y carrera de pago tardío pendientes.
- **#525 — CajaActual:** serialización/CAS de escritores y read-back pendientes.
- **#441 / #416 — TPV y compensaciones:** recuperación histórica y conciliación de operaciones/caja pendientes.
- **#290 — webhooks:** claims atómicos antes de side effects pendientes.

## Otros pendientes relevantes

- **#210:** `main.protected=false`; exigir PR y checks sigue pendiente.
- **#173:** ACL, upload/read-back SHA-256 y conciliación del writer Graph app-only no aceptados.
- **#2236:** presentación F1-only de My Bookings sin E2E.
- **#1616:** autorización TPV por roles sin Runtime autenticado.
- **#522:** conciliación de flags de pago Bookings/CMS.
- **#237:** aceptación Runtime del inventario nativo Wix Stores V3 pendiente; no restaurar inventario custom.
- **#523 / #188:** reconciliación CitasF2 y acciones de cliente F1/F2 pendientes.
- **#291 / #261:** controles CMS y restricciones de inserción en ledgers pendientes de validación según issues.

## Reglas de corrección

1. Reproducir el fallo en el entorno autorizado y guardar evidencia mínima.
2. Trazar productor, consumidor, writer, persistencia y read-back.
3. Un fallo reproducido, un fix mínimo y una prueba que lo acredite.
4. No usar CMS LIVE compartido para generar fixtures ni hacer cleanup.
5. No tocar AEAT ni habilitar efectos externos para forzar un PASS.
6. Si no hay reproducción o falta acceso al entorno, registrar el bloqueo y continuar con tareas independientes.
