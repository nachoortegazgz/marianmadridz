# REALITY — corte verificado 2026-12-24

- **GitHub:** PR #1768–#1773 integradas. PR #1773 Backend offline quality gates SUCCESS (run `51585862797`) y Documentation quality SUCCESS (`51585862861`); Wix platform guards de PR #1772 SUCCESS.
- **Wix:** GetSiteContext MARIAN MADRID **Draft**, Editor clásico, Velo activo. List Static Pages: 9, todas `published=false`; Dynamic Pages: 2, `published=false`; List Published Site URLs: `[]`.
- **Owner attestation:** colecciones de prueba seguras; modo test sin actividad real; Payments simulado. Autoriza QA sintético, no clasifica por sí sola el historial pagado/cancelado anterior.
- **CMS:** `CajaActual=0`; `MovimientosCaja=1` (25 EUR, QA sintético, `not-projected`, AEAT aislada); `TransaccionesTPV=8` simuladas; `HistoricoCierresZ=0`; `CitasF2=3`.
- **ControlOperativo:** 63 registros: 37 WEBHOOK_EVENT/COMPLETED, 3 WEBHOOK_CLAIM (1 COMPLETED, 2 FAILED_RETRYABLE), 20 ALERT/OPEN y 3 RATE_LIMIT/ACTIVE. No hay filas COMPENSATION en la lectura actual; la ausencia no prueba cómo se resolvió el historial de noviembre.
- **Reservas históricas:** 19 alertas `CANCELED_PAID_BOOKING_FINANCIAL_REVIEW_REQUIRED`; las 19 reservas nativas están CANCELED/PAID y ninguna tiene proyección en las 3 filas actuales de `CitasF2`. Fechas de creación entre abril y noviembre. No crear proyecciones, reembolsos ni asientos sin clasificación del propietario.
- **Pedido POS:** alerta `ORDER_CREATED_RECONCILIATION_REQUIRED` para pedido #10018: 204,50 EUR, PAID/APPROVED, canal POS, pago Cash, sin refund; no existe correspondencia en las 8 filas de `TransaccionesTPV`. El guard POS debe mantenerlo en revisión, sin writer fiscal.
- **Webhooks:** 2 claims FAILED_RETRYABLE (BOOKING_CREATED y BOOKING_CANCELED), attempts=1, version=2, `HANDLER_FAILED`; no se reintentaron. La colección `ProcessedEvents` no se encontró; los claims actuales están en `ControlOperativo`.
- **Bookings QA Runtime:** rutas simples/duales verificadas con Get Service y disponibilidad nativa. Run `51583804453` falló HTTP al abrir `?rc=test-site`; no hubo submit, reservas, pagos ni notificaciones. El workflow queda manual-only.
- **Precondición Runtime:** el site id conectado no tiene URL publicada ni revisión publicada. El Test Site no es accesible en el dominio usado hasta que el propietario publique una primera versión desde Wix Editor.
- **TPV:** lock/CAS, bootstrap y conciliación cubiertos offline; workflow de Runtime sigue read-only. No se abrió caja ni ejecutó venta.
- **SharePoint:** `SHAREPOINT_SYNC_CONFIG.ENABLED=false`, `QA_ANNOTATIONS_SYNC_ENABLED=false`; Graph preflight/ACL/upload/read-back SHA-256 no ejecutados.
- **AEAT — único bloqueo de integración externa:** conexión/gateway no disponible. Mantener `TEST_EXTERNAL`, `PRODUCTION_APPROVED=false`, fiscal writers y comunicaciones externas false; no modificar `aeat*.js` ni `services/aeat_validator/`.
- **Staff:** `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- **Decisión:** desarrollo offline/QA sintético continúa. Runtime y cutover esperan primera publicación del propietario y clasificación de los registros financieros históricos. CI offline no equivale a Runtime PASS.
