# Auditoría y baseline de limpieza de código — 2026-12-11

## Identidad del baseline

- Repositorio: `nachoortegazgz/marianmadridz`.
- Rama: `refactor/codebase-debt-cleanup-and-baseline-reset`.
- Base exacta de `main`: `eb9f0a12e77ee28eb9b5b20ba34bab049681e46f`.
- Rama creada desde ese SHA. No se modifica `main`, Wix Live, Wix Editor ni CMS.

## Estado de PRs solicitadas

| PR | Estado | Merge commit |
|---|---|---|
| #1046 | MERGED | `f359fbc7b7e7ab505464159652e37cf66da772f7` |
| #1049 | MERGED | `c9cd46462e7c354ddb6a527877084df795f42597` |
| #1057 | MERGED | `35668dff1e521578ec34f0c1c55f69fd81d44acf` |
| #1058 | MERGED | `2f49e541c83c4208e38be776be885fa6809cb058` |

## Matriz de auditoría estática

| Elemento | Evidencia inspeccionada | Diagnóstico / acción |
|---|---|---|
| Frontera frontend/backend | `src/backend/tests/frontend.backend-import-boundary.contract.test.mjs` inspeccionado. Recorre `src/pages` y `src/public` y rechaza imports `backend/*` que no terminen en `.web` / `.web.js`. | Contrato existente. La ejecución de la PR se verificará en el SHA final. |
| Métodos legacy de caja y Z | `src/backend/cajas.web.js` inspeccionado. | `getCashierState`, `registerZClosing`, `registerZClosingInternal` y `_registerZClosing` no están presentes. Tests existentes comprueban expresamente su ausencia. No se borró código adicional. |
| Writers de caja/fiscal | `_updateCajaActual`, `registerBookingPayment` y la guarda `TPV_LEDGER_SOURCE` conservados. | No alterar: mantienen proyección, reservas y compatibilidad fiscal. |
| Validadores TPV y generales | `validation.js` exporta `isValidNifOrEuVat`; `tpvVentas.web.js` ya importa el validador compartido. `tpvValidation.js` exporta `validateSaleDraft` y contiene validación de DTO de líneas, pagos y cantidades. | No hay duplicación demostrada de NIF/CIF entre ambos módulos. Las validaciones TPV son específicas; no se unifican por similitud superficial. Sin cambios de firmas. |
| Aritmética monetaria | `tpvValidation.js` consume `toMinorUnits` desde `tpvUtils.js`; `validation.js` no duplica esa conversión. | Conservar el helper monetario TPV y los importes en céntimos. |
| Cinco páginas plantilla | Los cinco archivos eran boilerplate `$w.onReady` sin handlers ni exports. | Se han reducido a la cabecera solicitada; los archivos permanecen en el empaquetado. El estado de publicación en Wix Editor no se verificó mediante API en esta auditoría. |
| Catálogo TPV | `tpvCatalogo.web.js` consulta `services.queryServices` de Bookings y `productsV3.queryProducts/getProduct` de Stores V3. No importa ni consulta `ServiciosCatalogo` para precios TPV. | Los precios del TPV se leen del catálogo nativo. `reservas.web.js` y `bookingSaga.js` consultan metadatos de `ServiciosCatalogo` para la orquestación de reservas y el gap dual; esas lecturas no se eliminan. |
| Capa 3 / M365 | PRs activas de alineación revisadas; #1102, #1103, #1104 y #1105 no incluyen los archivos modificados aquí. | No se modifican archivos de Capa 3 ni documentos de esas PRs. |
| Documentación de estado | `docs/STATE-NOW.md` está en los diffs de PRs abiertas #1093 y #1098. | No se modifica para evitar colisión con trabajo activo. El baseline se registra aquí y la checklist se actualiza por separado. |
| Esquema CMS | `docs/ESQUEMA_CMS.md` figuraba en el diff de PR #1052, ya integrada. | No modificado; no es necesario para esta limpieza. |
| Release readiness | `docs/RELEASE-READINESS.md` mantiene gates de aceptación separados del estado operativo. | No modificado; se conserva NO-GO y no se infiere Runtime desde CI. |

## CI de esta PR — SHA `be43a58affdb2682615d9ce790feac8a02bb6795`

- [Backend offline quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48820949156) SUCCESS.
- Layer 1: 52 suites / 642 PASS / 0 FAIL.
- Layer 2: 26 suites / 293 PASS / 0 FAIL.
- Suite completa: 140 suites / 1.227 PASS / 0 FAIL.
- Verificadores Wix eCommerce Cart, eCommerce Order Transactions y TPV SDK: SUCCESS.
- ESLint: SUCCESS.
- [AEAT XML validator and gateway tests](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48820949320) SUCCESS: 12 tests de validador XSD y 20 tests de gateway/seguridad/transporte; 32 en total.
- [Secret scanning / Gitleaks](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48820949250) SUCCESS.
- `npm audit` y carga del informe: SKIPPED por las condiciones del workflow; no se presentan como PASS.

## CI previo ya verificado en main

- PR #1057: [Backend offline quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48700287225) SUCCESS. Registro de PR: Layer 1, 46 suites / 597 tests; Layer 2, 25 suites / 282 tests; suite completa, 134 suites / 1.176 tests; 0 fallos. Tres verificadores Wix SDK y ESLint SUCCESS.
- PR #1057: [AEAT XML validator tests](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48700287228) SUCCESS, 12 tests.
- PR #1057: [Secret scanning](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48700287188) SUCCESS.
- PR #1058: [Backend offline quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48719631078) SUCCESS; Layer 1, Layer 2, suite completa, verificadores Wix SDK y ESLint completados SUCCESS.
- PR #1058: [Secret scanning](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48719631032) SUCCESS.
- HEAD base `eb9f0a12e77ee28eb9b5b20ba34bab049681e46f`: [Backend quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48790720809) SUCCESS y [Secret scanning](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48790720813) SUCCESS. No se extrajo una cifra de tests para este SHA; no se inventa.

## Límites

- Auditoría estática por lectura de archivos, búsqueda de referencias y lectura de tests. La regresión offline de esta PR se ejecutó en GitHub Actions y los tres workflows requeridos finalizaron SUCCESS en el SHA indicado.
- CI offline no equivale a ejecución Wix Runtime.
- No se ejecutó ni publicó Wix Runtime, Preview, CMS Live, M365/SharePoint, AEAT Runtime ni hardware.
- El baseline offline de código queda cerrado en el SHA indicado. Wix Runtime, Preview, CMS Live, M365/SharePoint, AEAT Runtime y hardware continúan pendientes.