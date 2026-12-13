# Limpieza de errores DAL en consulta económica

Fecha: 2026-12-13  
Repositorio: `nachoortegazgz/marianmadridz`  
Base: `main` (`57c9b487f94bc8c9720e514a419f9240e1a609af`)  
Rama: `fix/eventlog-dal-read-errors-20261213`

## Diagnóstico

`src/backend/eventLog.js`, método `getEventoPorId()`: la lectura `dalGet(...).catch(() => null)` convertía cualquier error de consulta en ausencia de registro. La capa `src/backend/dataAccess.js`, función `getItem()`, ya convierte a `null` los errores Wix reconocidos como elemento inexistente y propaga el resto. El catch local borraba esa distinción.

## Corrección

- Se elimina el `catch(() => null)` redundante.
- `NOT_FOUND` solo se devuelve cuando `dalGet()` resuelve a `null`.
- Los errores de consulta llegan al catch exterior y devuelven `LOOKUP_FAILED` con `traceId`.
- Se añade un test de contrato que comprueba la separación de ambos casos y evita reintroducir la supresión.

## Impacto

- No modifica el esquema ni los datos de `MovimientosCaja`.
- No modifica la firma de `getEventoPorId`, permisos `Permissions.Admin` ni el shape superior `{status,data,error}`.
- No toca escrituras append-only, secuencias, locks, pagos, cierres ni transporte RAW.
- El error público mantiene el código existente `LOOKUP_FAILED`; incorpora `traceId` para correlación.

## Verificación

- [Verificado en código] `dataAccess.getItem()` devuelve `null` solo para códigos/mensajes Wix explícitos de elemento inexistente y relanza el resto.
- [Verificado en código] parche aplicado en rama y test de contrato añadido.
- [No comprobado] tests offline, ESLint, CI y runtime Wix hasta obtener resultados de Actions/Preview.

## Estado

PR #1338 creada; CI pendiente de inicio. No fusionar hasta que los gates automáticos terminen correctamente. Release NO-GO.
