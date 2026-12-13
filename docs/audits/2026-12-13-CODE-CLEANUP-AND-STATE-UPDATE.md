# Limpieza de código obsoleto y actualización de estado

Fecha: 2026-12-13
Repositorio: `nachoortegazgz/marianmadridz`
Base: `main` en `57c9b487f94bc8c9720e514a419f9240e1a609af`
Rama: `chore/cleanup-obsolete-debt-20261213`

## Alcance ejecutado

### `src/backend/securityEngine.js`

- Eliminada la función privada `_bytesToHex`.
- Validación previa: búsqueda del símbolo en el repositorio devolvió únicamente su declaración; no hay consumidores ni export público.
- La función no intervenía en SHA-256, HMAC, firma de fichajes, comparación timing-safe ni contratos de hash.
- No se sustituyeron implementaciones criptográficas ni se modificó ningún formato de bytes/hash.
- Se conservaron `hashSHA256Bytes`, `hashSHA256`, `hmacSha256Hex`, `hashChain`, `timingSafeEqual`, `signTimeclockRecord` y `verifyTimeclockSignature`.

## Decisiones de no eliminación

- No se borran exports, WebMethods ni handlers Wix por falta de referencias locales: el Editor clásico puede mantener referencias fuera del grafo de código versionado.
- No se elimina código de ledgers, reservas, pagos, cierres, facturación ni compatibilidad histórica sin mapa de consumidores y pruebas de equivalencia.
- No se altera el contrato de `RawSourceOutbox`: `serialized` conserva el sobre original cifrado e inmutable; `payload` contiene solo el puntero técnico y checksum. No se integra la regresión de las PR #1328/#1329.
- No se activan productores RAW, escritores externos, cron, webhooks ni efectos en SharePoint/Graph. `EXTERNAL_INTEGRATION_READ_ONLY=true` permanece como gate.

## Verificación

- [Verificado en código] El helper eliminado tenía una única aparición (su declaración) en `securityEngine.js`; la búsqueda de repositorio devolvió únicamente esa declaración.
- [Verificado en código] El bloque eliminado coincidió exactamente con la implementación privada esperada.
- [No comprobado] Tests offline, ESLint y CI de esta rama todavía no se han ejecutado.
- [No comprobado] Wix Preview/Runtime, operaciones CMS, pagos, reservas y Graph no se han ejecutado.

## Deuda pendiente

1. Ejecutar los gates offline/CI sobre esta rama y revisar cualquier regresión.
2. Continuar la auditoría de helpers privados solo con búsqueda global y validación de consumidores.
3. Resolver P0 de integración RAW y secuenciador global antes de activar captura o transporte.
4. Mantener el release NO-GO hasta acreditar Wix Runtime, SharePoint/Graph, permisos, retención y aceptación fiscal/laboral.

## Resultado

Limpieza de bajo riesgo limitada a un helper privado sin consumidores. Ninguna API pública, contrato Wix, dato histórico ni integración externa ha sido modificada. La rama requiere CI antes de solicitar merge.
