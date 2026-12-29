# Retirada de LOCAL_FIXTURE del runtime AEAT

**Fecha:** 2026-12-29  
**Baseline:** `main@416ee33582729568f4aa01e8e8ed55d612a59b8a`  
**Rama:** `refactor/remove-local-fixture-from-aeat-runtime`  
**Head de implementación:** `f8c19782d222d0bc7162f0a97af6d8dcd200c55e`

## Hallazgo

`src/backend/aeatRecordBuilder.js` admitía `environment=LOCAL_FIXTURE` junto con `fixtureClass=PRUEBA_ONLY`, devolvía `submissionAllowed=false` y exponía `buildAeatLocalRemittanceXml`. Esa ruta se consumía únicamente desde `aeatRecordBuilder.contract.test.mjs`; no era necesaria para el writer `TEST_EXTERNAL`.

## Corrección

- El builder backend admite solo `TEST_EXTERNAL`.
- El builder exige snapshot canónico reconciliado, identidad fiscal y configuración SIF válidas.
- Se retiran `LOCAL_FIXTURE`, `fixtureClass` como dato de entrada aceptado y el wrapper de remisión local.
- El XML golden PRUEBA se conserva como fixture estático de CI; no se genera desde el runtime.
- Se mantienen las pruebas existentes de construcción `TEST_EXTERNAL` con snapshots canónicos.

## Invariantes

- Veri*Factu continúa fuera del MVP; solo `TEST_EXTERNAL`.
- No se habilita producción fiscal, firma, relay, jobs, remisiones ni llamadas a AEAT.
- No se modifica la autoridad fiscal de Wix ni se realizan escrituras de datos.

## Verificación

Pendiente de CI del head final. Wix Runtime, tenant y sitio publicado: NOT RUN.
