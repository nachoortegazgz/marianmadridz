# Actualización TPV y verificación online — 2026-12-03

## Alcance y referencia

- Repositorio: `nachoortegazgz/marianmadridz`, rama local `main`.
- HEAD base de los cambios: `40ea3c54`.
- Evidencia: inspección de código, pruebas locales focalizadas y consultas HTTP públicas de solo lectura.
- Commit publicado en GitHub `main`: [`f226dabf`](https://github.com/nachoortegazgz/marianmadridz/commit/f226dabf58f8d7a5d4d95a06b702041cd533a265).
- El código no se publicó/sincronizó en Wix y no se ejecutó un Runtime autenticado.

## Correcciones aplicadas localmente

- El controlador responde `MM_CONTEXT(PENDING)` a `MM_READY` como acuse de transporte, con nonce, `component`, versión del protocolo y timeout de contexto. El contexto final continúa por el flujo del bridge con la correlación original.
- El widget presenta un estado de carga explícito; no deriva permisos ni inicializa operaciones desde el acuse `PENDING`. El deadline de UI toma el timeout compartido por `PROTOCOL_UI` y añade margen.
- Los errores con resultado incierto o que requieren conciliación se conservan hasta el cierre explícito del aviso y se anuncian mediante `role=alert` y `aria-live=assertive`.
- La allowlist del widget ahora incluye `CUSTOMER_BOOKINGS`, presente en el controlador. Se retiró la entrada de timeout `SESSION_CLOSE`, que no tiene operación equivalente en el contrato de mensajes.
- El plan Runtime describe el handshake con acuse `PENDING` y contexto final sin otorgar acceso durante la carga.

## Verificación ejecutada

- `tpv-widget.contract.test.mjs`: 24/24 PASS.
- `widget.handshake.contract.test.mjs`: 4/4 PASS.
- `sdk-config.consumers.contract.test.mjs`: 1/1 PASS.
- ESLint dirigido a `src/public/tpvPageController.js` y `src/backend/tests/tpv-widget.contract.test.mjs`: PASS.
- `git diff --check`: PASS.
- `npm run lint` global: interrumpido por el entorno, código 143; no se considera aprobado.
- GitHub Actions sobre `f226dabf`: [Backend offline quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47024770414) SUCCESS (Layer 1: 37 suites/476 PASS; Layer 2: 17 suites/277 PASS; suite completa: 105 suites/957 PASS; SDK checks y ESLint SUCCESS); [Secret scanning](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47024770475) SUCCESS.

## Comprobación del sitio público

- `https://www.marianmadrid.es/reserva-online`: la respuesta extraída contiene catálogo, servicios y enlaces a reserva.
- `https://www.marianmadrid.es/booking-calendar/corte-de-autor-styling`: la extracción HTTP no devolvió contenido de calendario. No permite concluir si el calendario renderiza correctamente en un navegador Wix.
- `https://www.marianmadrid.es/tpv`: la extracción HTTP solo devolvió una imagen. No acredita que el widget TPV esté operativo ni que la ruta sea accesible a un operador autenticado.
- La inspección pública no envió formularios ni creó citas.

## Bloqueos de aceptación Runtime

- No estaban configurados `WIX_PREVIEW_URL` ni `WIX_STORAGE_STATE_B64`; el workflow requiere Preview autenticado para ejecutar el runner.
- No se pudo confirmar la versión de código cargada en Wix ni la identidad/rol Runtime.
- No está acreditado el destino Sandbox/Live de CMS ni el aislamiento de Orders, Bookings y automatizaciones.
- No se invocaron WebMethods; no se crearon reservas, pedidos, pagos, movimientos de caja ni cierres.

**Conclusión:** las mejoras de bridge y UX están verificadas a nivel de código y pruebas contractuales locales, no a nivel Runtime. TPV operativo/comercial permanece **NO-GO** hasta ejecutar la suite autenticada en el entorno aislado y verificar sus efectos.
