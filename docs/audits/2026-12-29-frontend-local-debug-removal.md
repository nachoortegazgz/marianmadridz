# Retirada de depuración local del frontend

**Fecha:** 2026-12-29  
**Baseline funcional:** `main@714e19046977fadd0ba890093c333f9500c48b03`  
**Rama:** `refactor/remove-frontend-local-debug-paths`  
**Head verificado:** `010d7d2d52b6a43e0ef61d520bec04bfbb9a3e3d`

## Hallazgo

`#html2.txt` incluía un modo standalone local activable mediante `__debug_standalone` y `__debug`, que renderizaba datos de reserva desde query parameters y omitía el handshake seguro del widget. Aunque estaba restringido a localhost, era un bypass de desarrollo que permanecía en el código fuente desplegable.

También existían logs `console.info` en los widgets de confirmación/calendario y un `console.debug` al recibir contexto en el widget de servicio.

## Corrección

- Eliminados `getQueryParam`, el detector `localDebugHost`, el modo standalone y su warning asociado.
- El widget de confirmación exige siempre `HANDSHAKE_NONCE` y `BRIDGE_ID`; no existe ruta alternativa de renderizado.
- Retirados logs `console.info` de `#html2.txt` y `#html1.txt`, y `console.debug` de `#htmlWidgetCustomService.txt`.
- Conservados `console.warn` de fallos operativos y el logger estructurado backend.
- Actualizado el contrato frontend para exigir ausencia del modo local y de logs de depuración.

## Invariantes preservados

No se modifican el protocolo de bridge, CSPRNG nonce, origen exacto, navegación, reservas F1/F2, datos de reserva, ni lógica de negocio. No se realizan escrituras Wix ni se publica el sitio.

## Verificación

- Backend quality gates: SUCCESS en `010d7d2d52b6a43e0ef61d520bec04bfbb9a3e3d`; Layer 1: 62 suites / 844 PASS; Layer 2: 42 suites / 429 PASS; suite offline completa y P0 tests: SUCCESS; ESLint SUCCESS.
- Wix platform guards: SUCCESS en el mismo SHA.
- Markdown local links: SUCCESS en el mismo SHA.
- El primer intento falló por un `else` huérfano al retirar el log del calendario y por un contrato que esperaba `MM_CONTEXT_RECEIVED`; ambos se corrigieron y el SHA final pasó todas las comprobaciones.
