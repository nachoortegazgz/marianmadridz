# Estado vigente de cierre — 29-11-2026

**Hito 1: PARCIAL — mantener abierto.** Los siguientes elementos no están completados y quedan expresamente como tareas pendientes:

- [ ] **H1-WIX-HTML-01 — Sincronizar el HTML Component efectivo.** Aplicar el contenido íntegro vigente de `#htmlTPV.txt` en el editor de código del componente Wix `#htmlTPV`, guardar en Draft y verificar que el código efectivo corresponde al commit de GitHub. La existencia del archivo en la raíz del repositorio no acredita la sincronización del componente.
- [ ] **H1-WIX-BRIDGE-02 — Verificar handshake en Preview/Local Editor.** Confirmar en Runtime que el bridge conecta, que se recibe `MM_CONTEXT` y que `CASHIER_STATE` responde. Investigar el origen padre real y confirmar que desaparece `Origen no autorizado`; no ampliar allowlists con comodines.
- [ ] **H1-CI-AUTH-03 — Configurar storage state de Playwright.** Crear el secret GitHub Actions `WIX_STORAGE_STATE_B64` usando el procedimiento local documentado. `CLI_API_KEY` ya está autenticada y no debe duplicarse ni renombrarse. No compartir cookies ni el valor del secret.
- [ ] **H1-CI-READONLY-04 — Ejecutar el workflow read-only.** Lanzar `wix-tpv-preview.yml` con URL Preview actual, `mode=read-only`, `confirm_writes=NO` y `data_isolation_confirmed=NO`; revisar logs y artefacto y obtener `PASS_READ_ONLY`.
- [ ] **H1-SHA-05 — Correlacionar versión.** Registrar SHA de `main`, código efectivo del componente y evidencia Runtime del Preview. No inferir el SHA instalado a partir de un merge.

No publicar el sitio ni ejecutar escrituras TPV/CMS/Orders para resolver estas tareas. La CI offline no sustituye Preview/Runtime.

---

## Actualización 29-11-2026 — Reanudación: paridad del runner y límites del Preview

### Corrección adicional detectada en el runner E2E

- [Verificado en código] El widget `#htmlTPV.txt` ya resuelve el origen con candidatos observados y, si ninguno coincide, usa el fallback exacto `https://nachoortegazgz-marianmadrid.editor.wix.com`.
- [Verificado en código] El runner `scripts/wix-preview-tpv-e2e.mjs` no reproducía ese fallback: `invokeWidget()` solo examinaba `ancestorOrigins` y `document.referrer` y terminaba con `TPV_PARENT_ORIGIN_UNAVAILABLE`. Era una divergencia entre la implementación real y el test, independiente del handshake del widget.
- PR [#743](https://github.com/nachoortegazgz/marianmadridz/pull/743) corrige la paridad: usa el mismo fallback exacto y añade al reporte `parentOriginResolution` con candidatos, origen resuelto y `fallbackUsed`. No añade wildcard ni modifica los métodos de negocio.
- CI del PR: [Backend offline quality gates #46315585047](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46315585047), **SUCCESS**, 97 suites / 886 tests / 0 fallos; [Secret scanning #46315585009](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46315585009), **SUCCESS**. Merge commit: `54f7f3b1e4b9267a9113ed0a01a187e2171ba57b`.
- [No comprobado] La corrección del runner no demuestra que el widget esté conectado en Wix Preview ni que `CASHIER_STATE` responda correctamente en Runtime.
- **Dependencia concreta de sincronización:** `#htmlTPV.txt` está en la raíz del repositorio, mientras que la documentación oficial de [estructura GitHub de Wix](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/git-hub-repository-file-structure) describe como código sincronizado las carpetas `src/pages`, `src/backend` y `src/public`. Además, el contrato interno [TPV-HTML-WIDGET-BRIDGE.md](../archive/2026-11/architecture/TPV-HTML-WIDGET-BRIDGE.md#22-sincronización-del-html-component) especifica que el HTML pegado en `#htmlTPV` debe copiarse/aplicarse en el componente Wix; Git no acredita esa operación. Por tanto, los merges #740/#742 del archivo raíz no prueban que el HTML del componente haya cambiado.

### Reintento de inspección del Editor

- Se intentó leer el código actual del componente `#htmlTPV` en el Editor clásico mediante la sesión de navegador disponible.
- Resultado de ambos intentos: el contexto del Editor no expuso páginas/canvas; mensajes devueltos: `No pages are available in the browser context` y `el editor no está devolviendo páginas ni elementos en el contexto del navegador`.
- No se leyó el contenido fuente efectivo del componente, no se guardó ni publicó nada y no se ejecutó ninguna operación TPV/CMS/Orders.
- Por tanto, sigue sin estar demostrado que el HTML Component del Editor tenga sincronizado el contenido de `main`.

### Vía oficial Wix CLI revisada

- El contexto Wix confirma que Marian Madrid es **Editor clásico**, **Velo habilitado**, estado **Draft**, siteId `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- La documentación oficial de [Wix CLI for Sites](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/wix-cli-for-sites-commands) indica que `wix preview` crea un preview compartible, pero solo puede utilizarse si el sitio ya se ha publicado previamente. No se ha ejecutado: el sitio figura como Draft y el objetivo de este hito es probar sin publicar.
- La vía oficial de pruebas sin publicar es el [Local Editor](https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/test-your-code-in-the-local-editor): `wix dev` abre el editor local y su botón Preview ejecuta el código del repositorio; para entornos cloud la documentación contempla `wix dev --tunnel`. Este flujo requiere mantener abierto el terminal y una pestaña del navegador. No se ha podido ejecutar aquí un Local Editor Runtime completo.
- El workflow `wix-tpv-preview.yml` sigue requiriendo `WIX_STORAGE_STATE_B64` para el navegador Playwright autenticado. El run #13 falló por ese secreto ausente; `CLI_API_KEY` sí autenticó `wix whoami`. No se ha exportado ni compartido ninguna cookie o sesión.

**Estado Hito 1:** parcialmente completado. Código del widget y runner alineados; CI offline verde. Pendientes obligatorios para cierre: verificar el código efectivo del HTML Component en Wix/Local Editor, observar que el bridge conecta y que `CASHIER_STATE` responde, y obtener un reporte `PASS_READ_ONLY` sin escrituras. No ejecutar modo E2E con escrituras ni publicar para superar estas verificaciones.

---

# Auditoría de ejecución — Hito 1 Wix Preview

## Actualización 29-11-2026, 22:26 — Revalidación posterior al merge #740

- [Ejecutado en navegador] Se seleccionó la página interna **TPV (yl5th)** desde el panel Pages & Menu del Editor clásico; el canvas cambió a `TPV.yl5th.js`.
- Se activó Preview/Test Site y el widget TPV se renderizó. La Developer Console mostró `[TPV] Widget bridge initialized`.
- **El error persiste tras el merge #740:** la interfaz sigue mostrando `Origen no autorizado` en rojo. Sesión y operador permanecen vacíos; no se consultó ni abrió caja.
- Por tanto, el fallback al renderer exacto integrado en #740 **no está validado como solución Runtime**. No se ha obtenido desde el navegador el valor efectivo de `document.referrer` ni de `window.location.ancestorOrigins`; no se debe ampliar la allowlist con comodines ni inventar otro origen.
- La inspección de la fuente Wix cargada en el editor para confirmar si el HTML Component ya refleja el último SHA de `main` quedó inconclusa. Hay que separar dos hipótesis: código Wix aún sin sincronizar con `origin/main`, o un origen padre real distinto del renderer observado.
- La URL pública `https://www.marianmadrid.es/tpv` devuelve `This domain isn't connected to a site`; no es un destino válido para probar el Draft. La ruta directa del renderer sin contexto de editor devolvió HTTP 400; la navegación válida debe hacerse seleccionando TPV desde Pages & Menu y pulsando Preview.
- No se pulsaron controles TPV ni se ejecutaron WebMethods de escritura, Orders, CMS, apertura/cierre de caja o publicación.

**Estado Hito 1:** sigue parcial. CI offline está verde, pero faltan resolver el handshake en el Preview real y ejecutar el workflow autenticado `read-only`. El run #13 sigue siendo FAILURE por `Missing WIX_STORAGE_STATE_B64`; `CLI_API_KEY` sí autentica. No marcar PASS_RUNTIME ni cerrar Hito 1.

---

## Actualización 29-11-2026, 21:51 — Preview real y corrección de origen

### Acceso y Preview
- [Ejecutado en navegador] Se accedió al sitio Marian Madrid con la sesión Wix ya autenticada; se abrió el Editor clásico y se activó Preview/Test Site sin publicar ni guardar cambios.
- El Preview se renderiza dentro del editor. La página TPV está identificada como ruta `/tpv`, página Wix `yl5th`, y el iframe del sitio se muestra bajo el dominio canónico `www.marianmadrid.es`.
- El enlace antiguo `/external_preview/document/...` devolvió 404 y no es la URL de Preview vigente. El Preview actual no generó un enlace externo con `wixPreviewToken` o `previewId`; se carga dentro del iframe del editor.
- La interfaz TPV cargó y la consola de Wix mostró `Running the code for the TPV page` y `[TPV] Widget bridge initialized`. Estado observado antes del parche: `Origen no autorizado`, `Caja no consultada`, sesión y operador vacíos. No se pulsaron controles ni se invocaron WebMethods.

### Causa raíz y parche
- [Verificado en código] `#htmlTPV.txt` resolvía el origen padre únicamente con `document.referrer` o `window.location.ancestorOrigins[0]`. Si ambos faltaban en Preview sandboxed, devolvía `null`; el widget mostraba `Origen no autorizado` y no enviaba `MM_READY`.
- PR [#738](https://github.com/nachoortegazgz/marianmadridz/pull/738) integró inicialmente un fallback al dominio canónico. La comprobación de `https://www.marianmadrid.es/tpv` fuera del Editor devolvió el placeholder de Wix `This domain isn't connected to a site`; ese dominio no es un destino fiable para el Preview actual.
- PR [#740](https://github.com/nachoortegazgz/marianmadridz/pull/740) sustituyó el fallback por el origen exacto del renderer observado en el `src` del iframe principal del Editor: `https://nachoortegazgz-marianmadrid.editor.wix.com`. Merge commit: `075de4585d40cc7e0ac377f2525e7ae7cdb629a7`. Mantiene la allowlist y `targetOrigin` exacto; no introduce `*`, no habilita origen opaco ni modifica la autorización backend.
- CI de #740: [#46309540484](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46309540484), **SUCCESS**, 97 suites / 885 tests / 0 fallos; secret scanning [#46309540435](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46309540435) **SUCCESS**. El contrato `tpv-widget.contract.test.mjs` pasó 14/14.
- [No comprobado todavía] La recarga del Preview con el fallback del renderer y la desaparición de `Origen no autorizado` están pendientes de confirmación en navegador. La inspección posterior al merge no consiguió navegar hasta la página TPV; mostró el menú del sitio, por lo que no se considera validación Runtime.

### Workflow de Preview
- Run [#46304127795](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46304127795), ejecución #13, terminó FAILURE por `Missing WIX_STORAGE_STATE_B64`. La autenticación `CLI_API_KEY` sí pasó (`wix whoami`).
- No se ejecutó Playwright ni el smoke read-only en ese run. No existe evidencia `PASS_READ_ONLY`.
- La sesión de navegador de Wix está operativa para inspección del Editor, pero no se ha exportado ni compartido su estado de autenticación. No se han leído cookies ni secretos.
- No hubo escrituras TPV/CMS/Orders, apertura/cierre de caja, ni publicación.

**Estado Hito 1:** avance técnico significativo; no cerrar todavía. Requiere verificar en Preview post-merge que el bridge queda conectado y, por separado, ejecutar el workflow autenticado `read-only`. No ejecutar la batería E2E con escrituras hasta confirmar aislamiento y efectos de Wix Apps.

---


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
- La sesión Wix autenticada se verificó posteriormente al abrir el Editor clásico y el Preview desde el navegador. El estado anterior basado únicamente en metadatos del perfil queda superado por esa comprobación directa.
- La URL antigua `/external_preview/document/...` devuelve 404; el Preview vigente se renderiza dentro del iframe del Editor, sin token externo observado.
- El workflow Preview sí se ejecutó en run #46304127795, pero falló en `Decode authenticated browser state` por falta de `WIX_STORAGE_STATE_B64`. No se ejecutó Playwright ni existe resultado `PASS_READ_ONLY`.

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


## Actualización 30-11-2026 — sitio publicado como QA y pasarela simulada

### Cambio de contexto confirmado

- **[Verificado en Wix GetSiteContext, 30-11-2026 12:46 Europe/Madrid]** Sitio `188bed94-177c-4bc9-a9f0-35080d874f3e`, URL `https://www.marianmadrid.es/`, estado `Published`, Wix Editor clásico, Velo habilitado, EUR y Europe/Madrid.
- **[Confirmado por el propietario]** El sitio publicado se usa para pruebas, los datos anteriores a 2027 son sintéticos y la pasarela real está desactivada.
- La URL de ejecución para el workflow pasa a ser `https://www.marianmadrid.es/tpv`. El runner ya admite el dominio público; esta rama añade clasificación explícita `WIX_PUBLISHED_QA` para no etiquetar sus datos como Preview.

### Pasarela simulada añadida en esta rama

- `src/backend/tpv/tpvPaymentSimulator.js`: simulador determinista, importes en céntimos, EUR, clave idempotente y fingerprint.
- `src/backend/tpv/tpvPaymentSimulation.web.js`: WebMethod protegido por `requireTpvOperator`.
- `src/public/tpvPageController.js`: nuevo mensaje bridge `PAYMENT_SIMULATE`.
- `scripts/wix-preview-tpv-e2e.mjs`: el smoke invoca el simulador y exige estado `CAPTURED`, `providerCalled=false`, `realPayment=false`, `persisted=false`, `externalSideEffects=false` y `dataPlane=NO_CMS_ACCESS`.
- El simulador **no** llama a Wix Payments ni a un PSP, no crea Orders/Payments, no persiste y no escribe en ledgers. Es un doble de contrato, no una captura bancaria ni la confirmación de una venta TPV.
- Se conserva el flujo comercial actual: el E2E de caja, si se autoriza, usa el pago manual en efectivo ya implementado. No se convierte una respuesta del simulador en un pago Wix ni en un movimiento fiscal.

### Pendientes para cerrar Hito 1

- [ ] CI de la rama y revisión del diff del simulador + bridge.
- [ ] Confirmar que el componente HTML `#htmlTPV` efectivo en Wix incorpora el bridge/código correspondiente al HEAD validado. El archivo raíz `#htmlTPV.txt` por sí solo no lo acredita.
- [ ] Confirmar que existe `WIX_STORAGE_STATE_B64`; la última ejecución observada falló por ausencia del secret, pero su estado actual no se puede leer desde GitHub.
- [ ] Lanzar workflow `Wix TPV Runtime E2E — Editor Preview / Published QA` con `preview_url=https://www.marianmadrid.es/tpv`, primero `read-only`, `confirm_writes=NO`, `data_isolation_confirmed=NO`.
- [ ] Obtener `PASS_READ_ONLY` y artefacto con handshake, `MM_CONTEXT`, `CASHIER_STATE` y `PAYMENT_SIMULATE`.
- [ ] Después, si el smoke es correcto, ejecutar modo `e2e` con `confirm_writes=YES` y `data_isolation_confirmed=YES`, para apertura, movimiento, venta pendiente, venta en efectivo, X/Z y read-backs. No se captura tarjeta ni se invoca proveedor.
- [ ] Correlacionar SHA GitHub, componente HTML efectivo y versión ejecutada.

**Estado actual:** el sitio publicado está confirmado y el soporte de runtime publicado + simulador se implementa en esta rama. Hito 1 sigue abierto hasta CI y evidencia de ejecución real. No declarar PASS Runtime ni cierre del hito por cambios de código.


## Actualización 30-11-2026 — PR #746 integrada y CI PASS

- PR [#746](https://github.com/nachoortegazgz/marianmadridz/pull/746) integrada en `main`, merge SHA `29d1bc6ede9303eee819938912161f0f1c136dec`.
- CI de PR #746, HEAD `96e24e3d4dae428e3a882de302fe28ced510def1`: Layer 1 32/428, Layer 2 15/260, suite completa 98/892; cero fallos. Wix eCommerce Cart/Transactions/TPV SDK y ESLint PASS. Runs [quality gates #46424298292](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46424298292) y [secret scan #46424298451](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46424298451) PASS.
- No hay ejecución CI post-merge para el merge SHA; la evidencia corresponde al HEAD de PR #746.
- El simulador `PAYMENT_SIMULATE` queda integrado en código. Runtime todavía no ejecutado.
- Pendiente: HTML Component efectivo, `WIX_STORAGE_STATE_B64`, smoke read-only en el dominio publicado, resultado `PASS_READ_ONLY` y E2E Runtime/read-backs.

