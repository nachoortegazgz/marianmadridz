# Auditoría — errores de validación Wix deployment a6acd759 (2026-12-24)

## Alcance
Errores reportados por Wix en `public/mmUtils.js`, `backend/fiscal/ublEn16931Builder.js`, `public/widgetBridge.js`, `backend/citasManager.web.js`, `backend/tpv/tpvVentas.web.js` y `backend/qaRecordMarker.js`.

## Causa raíz y correcciones
1. `BigInt` (8 referencias): primitiva ES2020 utilizada por conversión decimal exacta, cálculo de IVA UBL y marcador QA. El error reportado es `no-undef`, no un error de sintaxis ni una prueba de incompatibilidad de runtime. Se declara como global readonly en ESLint y se activa el entorno ES2021. No se sustituye aritmética exacta por Number ni se altera redondeo fiscal.
2. `globalThis` (1 referencia): global ES2020 usado para obtener `crypto` y generar identificadores criptográficamente seguros del bridge. Se declara readonly en ESLint; se conserva el fail-closed si no hay `getRandomValues`.
3. `FIELD_TRACE_ID` (1 referencia): uso real sin declaración en `citasManager.web.js`. Se define desde SSOT `BOOKING_FIELDS.TRACE_ID` (`traceId`), evitando literal duplicada.
4. `fiscalRecipient` (1 referencia): declarado con `const` dentro del bloque `try` pero leído en el `catch` de recuperación idempotente. Se mueve a ámbito de función como `let` y se asigna tras validar la entrada. Conserva los mismos datos normalizados y la comparación de replay; evita que un error secundario de referencia oculte la recuperación.

## Archivos cambiados
- `.eslintrc.json`: entorno ES2021 y globals readonly BigInt/globalThis.
- `src/backend/citasManager.web.js`: constante FIELD_TRACE_ID desde BOOKING_FIELDS.
- `src/backend/tpv/tpvVentas.web.js`: ámbito de fiscalRecipient.
- `src/backend/tests/tpv.web-modules.contract.test.mjs`: contratos para globals y ámbito de recuperación.
- `docs/INDEX.md` y esta auditoría.

## Criterios de aceptación
- Las referencias a BigInt/globalThis dejan de generar no-undef sin alterar su semántica.
- FIELD_TRACE_ID queda ligado al campo canónico traceId.
- fiscalRecipient sigue validado y disponible en las rutas de replay, incluida recuperación tras error.
- No se cambia configuración fiscal, emisión AEAT, cobros, reservas, permisos ni datos productivos.

## Verificación y límites
- [Inspección de código] Baseline main: `c630ea55b478c8bcf5563c891282e2e7f6495f32`.
- [Cambios versionados] Rama `fix/wix-deployment-undefined-globals`.
- [Pendiente] Ejecutar pruebas contractuales y CI sobre SHA final.
- [Pendiente] Reintentar validación/deployment Wix para comprobar los mismos 11 diagnósticos.
- [Pendiente] Runtime Wix y E2E; esta corrección de lint no acredita compatibilidad runtime.
- No se ha publicado ni desplegado en Wix.

## Riesgo residual
Si Wix Runtime no soportase realmente BigInt o globalThis, declarar ESLint globals no resolvería una incompatibilidad de ejecución. El error aportado solo acredita no-undef; se exige validación runtime separada antes de dar el despliegue por válido.
