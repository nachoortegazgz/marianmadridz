# Auditoría de ejecución — Hito 1 Wix Preview

**Fecha:** 2026-11-29, 20:48 Europe/Madrid  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD de código evaluado:** `07e0f0c82a1990adc86afd18008804f2e4f7c162`  
**main actual tras integrar el informe:** `9ab86d23554e8c9a4072d1c7ecb9ca0294370eff`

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

La causa está localizada con soporte documental oficial; falta CI del parche y comprobar el nuevo despliegue Wix Editor para certificar la resolución.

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

1. Ejecutar CI del PR correctivo y fusionarlo solo tras PASS.
2. Aportar el detalle expandido del error si Wix sigue devolviendo `BAD_USER_CODE` tras eliminar la reexportación.
3. Autorizar/conectar una sesión Wix en el navegador de configuración y generar el storage state local con `scripts/generate-wix-preview-storage-state.mjs`.
4. Guardar el contenido base64 como GitHub Actions Secret `WIX_STORAGE_STATE_B64`; no compartirlo por chat.
5. Confirmar una URL Preview HTTPS actual y lanzar `wix-tpv-preview.yml` con `mode=read-only`.
6. Revisar el informe anonimizado y correlacionar el código ejecutado por Wix con el SHA de GitHub.

**Conclusión:** avance parcial. CI del main previo verificado y causa de `BAD_USER_CODE` localizada; falta desplegar el parche y ejecutar Preview autenticado.
