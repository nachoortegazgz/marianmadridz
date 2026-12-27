# Corrección Wix deployment — BigInt en snapshot fiscal AEAT

Fecha: 2026-12-28

## Incidencia

Deployment Wix `3fe2a85b-d1a8-477f-b816-17bbd3dd57d6` (28/12/2026 00:42 Europe/Madrid) rechazado por dos diagnósticos:

- `backend/aeatFiscalSnapshot.js`: `no-undef: 'BigInt' is not defined` (20:58).
- `backend/aeatFiscalSnapshot.js`: `no-undef: 'BigInt' is not defined` (20:76).

## Causa raíz

El módulo `src/backend/aeatFiscalSnapshot.js` usa `BigInt` para calcular importes derivados de base y tipo en puntos básicos con aritmética entera exacta. La configuración global `.eslintrc.json` del repositorio no evita necesariamente el diagnóstico del validador de Wix Editor. El patrón ya documentado para este deployment lint es declarar los globals ES2021 en cada fichero Velo afectado.

## Corrección

- Añadida la directiva file-scoped `/* global BigInt */` al inicio de `src/backend/aeatFiscalSnapshot.js`.
- Ampliado el test contractual de globals Wix para exigir la directiva en este módulo.
- No se cambia `amountForRate`, el redondeo, los importes, los límites, el esquema fiscal, ni ningún writer/emisor AEAT.
- No se sustituye `BigInt` por `Number`; se conserva la precisión aritmética.

## Evidencia de GitHub

- Baseline `main`: `105087d2e4f4ea66d87b081b2e12779384575f97`.
- Rama: `fix/wix-aeat-snapshot-bigint-global-20261228`.
- PR: [#1839](https://github.com/nachoortegazgz/marianmadridz/pull/1839).
- SHA de la PR al crearla: `85dbd754dbf69be542bda8a0f699bf29bce11ecc`.
- Compare contra main: `ahead_by=2`, `behind_by=0`; solo dos ficheros de código/test, cinco líneas añadidas y una eliminada.
- Read-back de GitHub confirma la directiva en la primera línea del módulo fiscal.
- CI de PR: todavía no aparece ninguna ejecución asociada al SHA en la consulta realizada; estado NOT RUN / pendiente de reconsulta.

## Alcance y límites

La corrección resuelve el diagnóstico estático `no-undef` si Wix Editor aplica la directiva ESLint file-scoped, siguiendo el patrón previamente aceptado en otros ficheros del sitio. No demuestra que el Runtime Wix soporte `BigInt`, ni acredita deployment, sincronización GitHub→Wix, publicación o aceptación fiscal.

Sin escrituras CMS, cambios de tenant, pagos, notificaciones, automatizaciones, emisión/remisión AEAT ni publicación.

## Siguiente paso

Reconsultar checks de la PR #1839 y, tras CI PASS, repetir la validación del deployment en Wix Editor. Si persiste el mismo error, recuperar el log completo y comprobar qué parser/linter ejecuta Wix; no modificar la aritmética para ocultarlo.
