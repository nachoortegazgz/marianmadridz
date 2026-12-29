# FAILURES — registro de fallos con último corte 2026-12-25\n\n> Registro histórico de reproducción y diagnóstico, no fuente de estado vivo. Los elementos listados no se deben asumir abiertos ni resueltos sin revalidación; consultar [docs/STATE-NOW.md](docs/STATE-NOW.md) y la evidencia actual.

## Abiertos

- **Bookings HTML mount (P0):** el Test Site responde <400, pero el runner read-only no encuentra iframe (`iframeElementCount=0`, `frameCount=1`). La página dinámica está publicada. No cambiar el runner a un selector union `#html1, #html2, #htmlWidgetCustomService`: son componentes de páginas distintas. En Wix Editor comprobar que Calendario de reservas 2 contiene `#html1`, que su HTML coincide con `#html1.txt` y que el componente está publicado/montado. PR #1802 ya añade diagnóstico estructural; falta nueva ejecución Runtime.
- **Historial financiero:** 19 reservas CANCELED/PAID sin proyección CitasF2 y pedido POS #10018 (204,50 EUR, PAID/APPROVED, Cash) sin fila TransaccionesTPV. El propietario confirma entorno de prueba y Payments simulado, pero los registros históricos no están clasificados individualmente. No borrar, migrar, reembolsar ni crear asientos.
- **Webhook claims:** 2 FAILED_RETRYABLE (BOOKING_CREATED y BOOKING_CANCELED), attempts=1/version=2. Sin log Runtime correlacionado ni análisis de efectos parciales; no replayar.
- **Permisos TPV Runtime:** WebMethods Permissions.Anyone + guards backend. No sustituir en bloque por SiteMember/Admin sin comprobar los contextos USER/MEMBER y roles STAFF/PROPIETARIO. Prueba Runtime Member/no-Member pendiente.

## Cerrados / corregidos

- **Publicación inicial:** ya no es bloqueo. Wix API confirma URL publicada, 9 páginas estáticas y 2 dinámicas con published=true. No pedir otra publicación inicial.
- **F-001:** corregido por PR #1800, commit `101f905cb7659eea6c3ecaa882b650d5cfbae6c1`. Backend offline quality gates y Wix platform guards SUCCESS. No se ejecutó migración contra CMS.
- **AEAT:** bloqueo intencional conservado. Comunicaciones y escrituras fiscales false; Blueprint Render no aplicado y no hay worker AEAT en el workspace conectado.

## Reproducción mínima Bookings

1. Abrir la ruta simple `/booking-calendar/corte-clásico?rc=test-site`.
2. El runner recibe respuesta HTTP inferior a 400.
3. Tras 60 segundos no encuentra `#btnConfirm` en ningún frame.
4. Reporta `SIMPLE_BOOKING_HTML_COMPONENT_NOT_FOUND`, con cero iframes.
5. No envía reservas ni ejecuta escrituras.

## Aceptación pendiente

- Verificar en Wix Editor el host `#html1` y el contenido publicado del iframe; ejecutar de nuevo Bookings read-only y exigir host/iframe/selectores presentes.
- Ejecutar prueba autenticada Member STAFF y Member no-STAFF en Runtime.
- Clasificar individualmente los registros financieros históricos antes de cualquier reconciliación.
- Correlacionar logs de los dos claims fallidos antes de considerar un reintento.
- Mantener AEAT y staff clocking desactivados.
