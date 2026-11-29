# Auditoría de ejecución — Hito 1 Wix Preview

## Actualización 29-11-2026, 21:03 — Workflow Preview #13

- main: `41bd4401fd08b4b6e3d61aedaccf49b3bc8af4a6`.
- Run: [#46304127795](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46304127795), workflow_dispatch, ejecución #13.
- Parámetros: `mode=read-only`, `confirm_writes=NO`, `data_isolation_confirmed=NO`.
- Site binding y validación de URL: PASS. `npm ci`: PASS.
- **CLI_API_KEY: PASS en runtime.** `wix login --api-key` autenticó la CLI; el log confirma cuenta `nachoortegazgz` y ejecución de `wix whoami`.
- **WIX_STORAGE_STATE_B64: MISSING.** El paso `Decode authenticated browser state` terminó explícitamente con `Missing WIX_STORAGE_STATE_B64`.
- Resultado global: FAILURE por falta de storage state. Playwright y TPV Preview smoke no llegaron a ejecutarse. No se puede afirmar `PASS_READ_ONLY`.
- No hubo escrituras TPV/CMS ni publicación.
- Siguiente dependencia: iniciar sesión Wix mediante el perfil de navegador de Preview, exportar storage state local, guardarlo como GitHub Actions secret `WIX_STORAGE_STATE_B64` y relanzar el workflow read-only.


**Fecha:** 2026-11-29, 20:48 Europe/Madrid  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD de código evaluado:** `07e0f0c82a1990adc86afd18008804f2e4f7c162`  
**Merge del fix de Wix events:** `a5b1e29467cb80c400906c3611d15f469f0fd3a0`

## 1. GitHub y CI

- PR #732 está fusionado. Merge commit: `b2f037fdb4668d0fac3cfe000ea8ba44e47e1c79`.
- La comparación del merge commit con el HEAD de código evaluado muestra 5 commits posteriores y 0 commits por detrás. Los únicos archivos cambiados después del merge son documentación; las correcciones de #732 siguen en main.
- Workflow run: [Backend offline quality gates #46302732021](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46302732021).
- SHA probado: `07e0f0c82a1990adc86afd18008804f2e4f7c162`.
- Resultado: **SUCCESS**, 97 suites, 884 tests aprobados, 0 fallos. Las verificaciones SDK Wix y ESLint también finalizaron correctamente.
- Tras el merge documental #733, el SHA de main `6ee361bcdf08e3514b53e7bf686fbd980fb74ae9` volvió a ejecutar CI: run [#46303305471](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46303305471), **SUCCESS**, 97 suites / 884 tests / 0 fallos. Secret scanning run [#46303305494](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46303305494): **SUCCESS**.
- Alcance: CI offline. No acredita compilación/deploy de Wix ni ejecución de WebMethods/CMS Runtime.

## 2. Wix site context

Lectura del contexto Wix: Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, Marian Madrid, Wix Editor clásico, Velo habilitado, Draft, EUR, Europe/Madrid.

## 3. BAD_USER_CODE — causa localizada

El error se relaciona con esta reexportación directa en `src/backend/events.js`:

```js
export { resolveOrderLedgerAmount, resolveOrderFiscalTaxData } from "backend/fiscalOrderData";
```

Wix especifica que las reexportaciones directas de funciones no están soportadas en `events.js`. Fuente oficial: https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/java-script-velo/module-export-syntax

Parche preparado:
- Eliminar la reexportación directa de `events.js`.
- Cambiar `orderLedgerAmount.test.mjs` para importar ambas funciones desde `../fiscalOrderData.js`.
- Añadir contrato `EVENTS-VELO-04` para evitar reintroducir este patrón.
- Mantener los helpers internos que consumen `crons.js` y `bookingSaga.js`.

PR #735 está fusionado en main. CI del PR (`a9f91b5a6d62798fa1bb19dc41f2fd89f913cd02`): **SUCCESS**, 97 suites / 885 tests / 0 fallos; ESLint y secret scanning PASS. CI del merge main `a5b1e29467cb80c400906c3611d15f469f0fd3a0`: run [#46303754476](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46303754476), **SUCCESS**, 97 suites / 885 tests / 0 fallos; secret scanning [#46303754471](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46303754471) **SUCCESS**. Read-back de GitHub confirma que la reexportación ya no está en `events.js`. Falta comprobar el nuevo despliegue Wix Editor.

## 4. Preview y autenticación

- El workflow `.github/workflows/wix-tpv-preview.yml` está configurado con modo predeterminado `read-only`.
- El workflow requiere `CLI_API_KEY` y `WIX_STORAGE_STATE_B64`. No es posible leer el contenido de GitHub Secrets desde esta integración; la existencia actual de `WIX_STORAGE_STATE_B64` no está confirmada.
- El perfil de navegador de Marian Madrid no declara sesión Wix autenticada. No se ha iniciado sesión, copiado cookies ni expuesto credenciales.
- La URL Preview facilitada anteriormente devolvió 404 sin sesión autenticada.
- No se ejecutó el workflow Preview; por tanto, no hay resultado `PASS_READ_ONLY`, ni handshake, ni estado de caja observado en esta ejecución.

## 5. Restricción específica de eventos Wix

Wix documenta que los backend event handlers solo se disparan en sitios publicados y no se ejecutan automáticamente en Preview. En Preview se pueden probar manualmente mediante Functional Testing. El smoke read-only del TPV no acredita la entrega de eventos. Fuente: https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/events/about-backend-events

## 6. Seguridad y no-mutación

No se ejecutaron writers TPV, no se crearon pedidos, no se abrieron/cerraron sesiones de caja, no se modificó CMS y no se publicó el sitio. El modo E2E con escrituras sigue condicionado a verificar Sandbox/Live y efectos de las colecciones nativas Wix Orders/Bookings.

## 7. Acciones necesarias para cerrar el Hito 1

1. Repetir el despliegue/guardado desde Wix Editor y comprobar que desaparece `BAD_USER_CODE`; si persiste, aportar el detalle expandido del error.
2. Autorizar/conectar una sesión Wix en el navegador de configuración y generar el storage state local con `scripts/generate-wix-preview-storage-state.mjs`.
3. Guardar el contenido base64 como GitHub Actions Secret `WIX_STORAGE_STATE_B64`; no compartirlo por chat.
4. Confirmar una URL Preview HTTPS actual y lanzar `wix-tpv-preview.yml` con `mode=read-only`.
5. Revisar el informe anonimizado y correlacionar el código ejecutado por Wix con el SHA de GitHub.

**Conclusión:** avance parcial. Corrección integrada en main y CI PASS; falta comprobar despliegue Wix Editor y ejecutar Preview autenticado.
