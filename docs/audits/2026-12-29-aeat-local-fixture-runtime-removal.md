# Retirada de LOCAL_FIXTURE del runtime AEAT

**Fecha:** 2026-12-29  
**Baseline:** `main@416ee33582729568f4aa01e8e8ed55d612a59b8a`  
**Rama:** `refactor/remove-local-fixture-from-aeat-runtime`  
**Head verificado:** `b40c73bb8641ba129d2b900ed679ea3884785e00`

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

- Backend quality gates: SUCCESS en `b40c73bb8641ba129d2b900ed679ea3884785e00`; Layer 1: 62 suites / 844 PASS; Layer 2: 42 suites / 429 PASS; suite offline completa: 200 suites / 1.717 PASS; 0 fallos; ESLint SUCCESS.
- Wix platform guards: SUCCESS en el mismo SHA.
- Markdown local links: SUCCESS en el mismo SHA.
- AEAT XML validator and gateway tests: SUCCESS en el mismo SHA; 6 XSD oficiales compilados, validación de schemas y gateway sin red externa.

Wix Runtime, tenant y sitio publicado: NOT RUN.
