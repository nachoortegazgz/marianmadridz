# Auditoría — correlación MM_BOOK del widget de servicio (2026-12-24)

## Resultado
Causa raíz identificada en el contrato de mensajería: el bridge Velo exige que todo mensaje distinto de `MM_READY` incluya ambos identificadores, `messageId` y `requestId`. El iframe `#htmlWidgetCustomService.txt` enviaba únicamente `messageId`. El mensaje `MM_BOOK` era rechazado en `normalizeMessage()` antes de alcanzar el handler de reserva.

## Evidencia de código
- Baseline inspeccionada: `main` @ `c630ea55b478c8bcf5563c891282e2e7f6495f32`.
- Validador: `src/public/widgetBridge.js`, `normalizeMessage()`; condición `requiresCorrelation && (!messageId || !requestId)`.
- Productor: `#htmlWidgetCustomService.txt`, `sendMessage()`; emitía `messageId` sin `requestId`.
- El tipo `MM_BOOK` está permitido y no debe retirarse de la allowlist. El catálogo del servicio no es la causa del error mostrado.

## Cambio propuesto
En la rama `fix/service-widget-request-correlation`, el widget envía `requestId: messageId`. Se mantiene una sola clave de correlación, sin relajar validaciones de origen, nonce, bridgeId, versión o autorización backend. Se añade una prueba contractual para exigir ambos campos con el mismo valor.

## Verificación y límites
- [Verificado en código] El contrato del bridge y el mensaje emitido presentan la incompatibilidad descrita.
- [No ejecutado] Suite automatizada/CI para el SHA de la rama.
- [No ejecutado] Wix Runtime, Test Site y E2E de reserva; no se acredita todavía que el widget corregido esté sincronizado o desplegado.
- [No autorizado/No realizado] No se modificó Bookings, CMS, pagos ni configuración productiva.

## Integración
PR: https://github.com/nachoortegazgz/marianmadridz/pull/1714
SHA de rama tras consolidar código, prueba y documentación: `1543b4a5d67b78de555f802fb0562c04467268c1`.
