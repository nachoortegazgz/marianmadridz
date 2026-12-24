# FAILURES

## Corte verificado — 2026-12-24

- **CI:** PR #1771 integrada. Backend offline SUCCESS (`51583558219`), Documentation quality SUCCESS (`51583557993`), Wix platform guards SUCCESS (`51583558142`).
- **Bookings QA run `51583804453`:** storage state e identidad sintética validadas; contratos offline y marcador QA PASS; rutas nativas explícitas confirmadas; Playwright recibió `SIMPLE_PREVIEW_PAGE_HTTP_ERROR` al navegar a `/booking-calendar/corte-clásico?rc=test-site`. No llegó a submit ni creó reservas; pagos externos y notificaciones: ninguno.
- **Causa de entorno comprobada por Wix API:** GetSiteContext Draft; List Static Pages `published=false`; List Dynamic Pages `published=false`; List Published Site URLs `[]`. Wix no tiene una revisión publicada que permita servir el Test Site.
- **Confirmación del propietario:** colecciones seguras, entorno test sin actividad real y Payments simulado. Autoriza QA sintético cuando el entorno esté disponible; esta atestación no crea la revisión publicada ni sustituye Runtime.
- **Wix catálogo:** Get Service confirma servicios y URLs nativas válidas; el error no es de catálogo ni de descubrimiento de rutas.
- **TPV:** runner E2E exige Preview autenticado, SHA inmutable, identidad QA y gates explícitos; workflow actual read-only. Falta ejecutar la batería en Preview.
- **Payments:** simulador confirmado; flujo Runtime no probado.
- **SharePoint:** flags general y QA annotations false; Graph preflight, ACL y upload/read-back SHA-256 no acreditados.
- **AEAT:** conexión externa no disponible; producción fiscal, escrituras y comunicaciones siguen deshabilitadas. No modificar módulos AEAT sellados.

## Criterios pendientes de aceptación

- Propietario publica una primera versión desde Wix Editor para que Wix habilite Test Site; después ejecutar manualmente Bookings QA y acreditar SIMPLE/DUAL, persistencia, IDs y cero pagos/notificaciones.
- Verificar SHA desplegado en Wix Editor Preview y ejecutar batería TPV autenticada.
- Probar pagos simulados separadamente, con read-back de órdenes/transacciones y sin gateway real.
- Verificar perfiles STAFF/PROPIETARIO/no-STAFF, eventos, idempotencia y concurrencia Runtime.
- SharePoint fuera del cutover hasta preflight ruta/ACL y upload/read-back sintético autorizado.

## Límites vigentes

- AEAT desconectada: `TEST_EXTERNAL`, sin producción, escrituras fiscales ni comunicaciones externas. No modificar `aeat*.js` ni `services/aeat_validator/`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- QA solo con identidad sintética y marcador canónico `QA-`; no secretos/PII en logs o commits.
