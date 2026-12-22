# Auditoría Runtime E2E — anotación LIVE controlada — 2026-12-22

## Resultado

**Runtime E2E: BLOCKED / PARTIAL.** Se creó una reserva demo real de Wix Bookings, se confirmó como no pagada y se solicitó una notificación nativa por email. No se demuestra la entrega efectiva del email. No se realizó cobro ni recordatorio SMS.

## Reserva sintética

- Escenario: servicio Barba Perfecta: Arreglo y Perfilado.
- Ventana: 2026-12-23 09:00–09:20, Europe/Madrid.
- Cliente de prueba: identidad confirmada en CRM por coincidencia exacta de email y teléfono; no replicar PII en este informe.
- Marcador QA: `QA-20261222-1H23GNN`.
- Read-back posterior de Wix Bookings confirmó el marcador en `additionalFields` (campo de notas nativo), con etiqueta de notas del formulario y tipo `SHORT_TEXT`; la anotación de agenda está persistida.
- Wix Bookings: `demo=true`, `status=CONFIRMED`, `paymentStatus=NOT_PAID`, `selectedPaymentOption=OFFLINE`. Wix define `demo` como test booking y especifica que Bookings lo maneja como cualquier otra reserva: [Create Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking). No es un sandbox de datos.
- La confirmación solicitó `notifyParticipants=true`, canal EMAIL; `sendSmsReminder=false`.
- El intento inicial de confirmación devolvió `INVALID_REVISION`; se leyó la revisión vigente y se confirmó con revisión 2. Wix devolvió revisión 3 y estado CONFIRMED.
- El intento de cancelación para liberar el hueco devolvió `BOOKING_POLICY_VIOLATION`; no se forzó `ignoreCancellationPolicy`. El hueco puede seguir ocupado y requiere gestión de la política desde Wix.

## Proyección y anotación

- Read-back de Wix Bookings confirmó el marcador QA en `additionalFields` (campo nativo de notas del formulario, tipo `SHORT_TEXT`); la anotación de agenda está persistida.
- Lectura de `CitasF2` por bookingId y una segunda lectura posterior: cero registros. Lectura de `ControlOperativo` filtrada por `WEBHOOK_EVENT`: cero registros. No se puede afirmar entrega/procesamiento del webhook ni creación de F2.
- Causa técnica compatible con la evidencia: el sitio Wix está en estado Draft. La documentación oficial de Wix indica que los backend events de sitios Velo solo se disparan en sitios publicados; Preview no los ejecuta. No publicar sin autorización.
- `QAE2ESimulaciones` se provisionó como colección NATIVE. Read-back confirmó los 11 campos, permisos de colección ADMIN y permisos por elemento PRIVILEGED; recuento actual de elementos: 0.
- No se insertó anotación CMS durante aquella intervención: el writer estaba pendiente de PR #1610 en ese momento. Posteriormente el writer admin-only y sus pruebas contractuales se integraron en `main` mediante PR #1614. No se ha acreditado despliegue ni ejecución Runtime posterior; esta auditoría conserva el resultado histórico, no el estado actual del código.

## SharePoint canónico — lectura y gate de escritura

- `get_site` con la ruta derivada de la metadata exacta del drive (`/sites/MarianMadridCumplimiento`) devolvió el Site ID canónico fijado en `sharePointGraph.js`.
- `list_site_drives` devolvió la biblioteca canónica `MarianMadrid_RegistroFiscal` con el Drive ID canónico del repositorio. La metadata del elemento `root` confirmó `site_url=/sites/MarianMadridCumplimiento`.
- La raíz de la biblioteca devolvió las ocho carpetas funcionales 01–08. `08_Auditoria_y_Trazabilidad` (item ID `01KPIOMP2C3BIREQ5OURGJBFM6KIHG4OTO`) contiene 15 elementos inmediatos, incluidos los artefactos previos `MM-RUNTIME-SAFE-ANNOTATIONS-20261222-03.json` y `MM-RUNTIME-RECONCILIATION-20261222-02.json`.
- Se leyeron ambos artefactos existentes. Son snapshots anteriores al booking de esta intervención y no se sobrescribieron.
- No se escribió un archivo nuevo: la política del proyecto reserva la escritura operativa a Wix backend → Graph. El preflight app-only histórico acredita lectura de raíz con `Sites.Selected`, pero no acredita el grant de escritura en el sitio canónico. El conector delegado no se usó como segundo writer.

## Restricciones preservadas

Sin cobros, sin SMS, sin TPV, sin ventas, sin cierres, sin escrituras fiscales, sin sincronización SharePoint ni Power Automate. La cancelación no se forzó ante la política de Wix.


## Addendum — read-back CMS QA posterior

En la lectura consistente de Wix realizada durante la intervención del 2026-12-22 se localizó la colección NATIVE `QAE2ESimulaciones` (displayName `QA E2E — Anotaciones sintéticas`) con 8 elementos. Los ocho pertenecen al mismo `testRunId=TPV-1797976047595` y declaran escenarios de venta efectivo/tarjeta/Bizum, pago dividido, devolución, Ticket X, cierre Z e idempotencia/error controlado. Sus metadatos declaran `paymentsSimulated=true`, `notificationsSimulated=true` y `aeatIsolated=true`.

**No son evidencia E2E aceptable ni se atribuyen al writer canónico.** El `testRunId` no es UUID; el marcador no sigue el formato QA; `status=passed`, `recordNature=qa-evidence`, `environment=synthetic` y `commitSha=main` incumplen el contrato de `qaE2eAnnotations.web.js`. Además, el objeto `evidenceJson` usa claves ajenas a su allowlist. El writer canónico habría rechazado esos valores.

No se leyó PII, no se escribieron ni modificaron registros y no se ejecutó cleanup. La limpieza canónica no puede seleccionar esta tanda porque exige `testRunId` UUID y valida `recordNature`/`qaMarker`. Mantener los ocho registros intactos hasta definir una migración o limpieza explícita y segura. La existencia de estas anotaciones no prueba que se hayan ejecutado ventas, cobros, devoluciones, arqueos o cierres en los módulos TPV.
