# REALITY — corte verificado 2026-12-24

- **GitHub:** PR #1768, #1769 y #1770 integradas en `main`; última integración `63aaa0403b186eb8c02dee2a1b05b976b449c870`. PR #1770 Backend, Documentation y Wix platform guards SUCCESS; suite offline completa SUCCESS.
- **Wix:** GetSiteContext devuelve MARIAN MADRID **Draft**, Editor clásico, Velo activo, EUR y Europe/Madrid. No acredita SHA sincronizado ni Runtime.
- **Confirmación del propietario (12:57 Europe/Madrid):** colecciones de prueba seguras; Wix en modo test, sin actividad real; Payments simulado. Autoriza pruebas sintéticas con marcador QA en el entorno designado. Es una atestación del propietario, no un read-back técnico.
- **CMS:** lectura consistente de `ServiciosCatalogo` devuelve 95 registros. `Corte Clásico`: `allowCombine=false`, visible, servicio ID `9c98d417-c6ff-4ac0-a410-f7f953c98dbd`. `Balayage Signature`: `allowCombine=true`, visible, F1 40 min + exposición 40 min + F2 50 min, servicio ID `35db5fcf-c076-4221-81bf-953481d51079`, F2 vinculada.
- **Bookings nativo:** Get Service confirma ambos servicios como APPOINTMENT, `hidden=false`, `onlineBooking.enabled=true`, pago presencial habilitado y rutas exactas `/booking-calendar/corte-clásico` y `/booking-calendar/balayage-signature-degradado-natural`.
- **TPV:** lock/CAS, bootstrap, operaciones y conciliación cubiertos offline. Runner E2E requiere Preview autenticado, SHA inmutable, identidad QA y gates explícitos; workflow sigue read-only. No se ha ejecutado apertura ni ciclo TPV Runtime.
- **Reservas:** workflow QA usa identidad sintética reservada `example.test`, canal PRESENCIAL, sin checkout/pago y con notificaciones de participantes desactivadas. Run `51582742648` falló en descubrimiento: root Preview visitado 1 vez, 0 rutas de reserva encontradas; SIMPLE/DUAL no ejecutadas y no hubo escrituras. La causa observada es que el crawler no encontró enlaces desde la raíz; no demuestra fallo del writer.
- **Corrección en PR en curso:** se inyectan los dos bookingPage URLs devueltos por Wix Get Service y el reporte distingue `EXPLICIT_ROUTES` de `PASS` del crawler. Próxima ejecución verificará ambas rutas, persistencia e IDs.
- **Payments:** simulador de pruebas confirmado por el propietario; reserva presencial no inicia checkout ni gateway.
- **SharePoint:** `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `QA_ANNOTATIONS_SYNC_ENABLED=false`. Graph preflight, ACL y upload/read-back SHA-256 no ejecutados; mantener writers cerrados.
- **AEAT — único bloqueo de integración externa:** conexión/gateway AEAT no disponible. Mantener `TEST_EXTERNAL`, `PRODUCTION_APPROVED=false`, fiscal writers y comunicaciones externas `false`; no modificar `aeat*.js` ni `services/aeat_validator/`.
- **Staff:** `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- **Runtime/publicación:** E2E autenticado de reservas no completado; SHA cargado en Wix Editor no acreditado. No se ha publicado desde el agente.
- **Decisión:** desarrollo y QA sintético continúan; AEAT sigue desconectada. Publicación/cutover tras verificar SHA en Wix Preview y cerrar aceptación funcional. CI offline no equivale a Runtime PASS.
