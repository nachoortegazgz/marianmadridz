# Capa 1 — consolidación de reservas y trazabilidad (2026-12-31)

## Alcance y estado

Esta intervención se ejecuta sobre la rama `fix/capa1-reservations-traces-contracts-20261231`, derivada de `main` después de integrar Pricing Plans (#2281), la retirada de marcadores automáticos E2E (#2279) y el contrato TPV V1 (#2282).

La PR #2279 se integró antes de incorporar este paquete completo. Por ello, las modificaciones pendientes de esta consolidación se presentan en una PR de seguimiento única (#2285), sin reabrir ni alterar el merge ya realizado.

## Reservas — invariantes ya presentes en main

- `src/backend/internalConfig.js`: `SLOT_SEARCH.DIAS_LIMITE = 15`.
- `src/backend/reservas.web.js`: el límite efectivo usa `Number(SLOT_SEARCH?.DIAS_LIMITE) || 15`; los filtros aceptan desde mañana (+1) hasta el día +15 inclusive. La fecha +16 queda fuera.
- `src/backend/tests/reservas.web.test.mjs`: el contrato `RES-15` comprueba hoy, +1, +15 y +16.
- `src/public/bookingPageUtils.js`: `normalizeAddOnIds` toma `DEFAULT_MAX_ADDONS`, enlazado a `BOOKINGS_ADDON_CONFIG.MAX_POR_RESERVA = 3`. `tests/unit/frontend-pruning.test.mjs` verifica el valor por defecto y el rechazo de cuatro extras.
- `src/backend/reservas.web.js`: `_mapServiceToDTO` habilita pago online para `NO_FEE` solo cuando `nativePaymentOptions.online === true`. La matriz de `src/backend/tests/reservas.web.test.mjs` cubre ambas respuestas de Wix.

Estos puntos se verificaron en el HEAD de main usado como base de esta consolidación; no se duplican modificaciones de código que ya estaban implementadas.

## Trazabilidad — cambio de esta PR

- `src/backend/executionTraces.web.js` conserva únicamente `readExecutionTraces`, manager-only, con lectura fuerte y paginación fail-closed.
- Se retiran los WebMethods `createExecutionTrace` y `cleanupSyntheticExecutionTraces`.
- Se elimina `EXECUTION_TRACE_CREATE` del puente `src/public/tpvPageController.js` y del allowlist del widget `#htmlTPV.txt`.
- Se retira `removeSyntheticExecutionTrace` del DAL y la excepción `assertSyntheticExecutionTraceRemovalAllowed` de la política append-only.
- Las nuevas inserciones en `TrazabilidadEjecuciones` admiten exclusivamente `OPERATIONAL_TRACE`. El writer backend `appendOperationalExecutionTrace` permanece como productor legítimo.
- Los registros históricos `SYNTHETIC_TEST` no se eliminan; siguen siendo proyectables/consultables como evidencia histórica. Esta intervención no ejecuta escrituras ni borrados CMS.

## Marcadores QA — eliminación de generación y fricción

- Se eliminan el generador `scripts/qaRecordMarker.js`, el prefijado automático de conceptos y la exigencia de `recordMarker` en los flujos TPV/Bookings.
- Se retiran el campo de marcador del widget TPV y los mensajes de simulacro condicionados por ese marcador. Los pagos y cierres conservan sus flujos operativos; no se añade una vía alternativa.
- La clasificación de una operación nueva corresponde al humano. La anotación libre en campos descriptivos es opcional.
- `legacySyntheticClassification.js` conserva la lectura histórica de prefijos explícitos. `qaRecordMarker.js` queda como fachada de compatibilidad de solo lectura para `aeatFiscalSnapshot.js`; no genera, valida ni prefija nuevas operaciones.
- Los registros históricos no se borran ni reclasifican. Las nuevas inserciones de `TrazabilidadEjecuciones` admiten solo `OPERATIONAL_TRACE`.

## Seguridad y límites de validación

- Acceso CMS permanece centralizado en `src/backend/dataAccess.js` mediante el wrapper elevado existente; no se añaden llamadas directas a `wix-data`.
- No se modifica AEAT/Veri*Factu, su configuración ni su estado de bloqueo.
- No se habilitan sincronizaciones SharePoint, cobros reales, notificaciones, automatizaciones ni publicación Wix.
- `RELEASE` continúa en `NO-GO`.
- Las pruebas offline/CI no acreditan Wix Runtime, tenant, permisos reales, E2E ni publicación.

## Verificación

La PR #2285 debe validarse sobre su SHA final con Backend offline quality gates, Wix platform guards y Documentation quality. Los resultados se consideran pendientes hasta que GitHub Actions los marque como `success` en ese SHA exacto.
