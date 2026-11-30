# Revalidación Hito 1 — 30-11-2026

**Resultado: HITO 1 NO CERRADO.** Se completó el trabajo autónomo posible en GitHub y Wix API sin alterar datos operativos ni publicar. El cierre Runtime sigue pendiente por falta de una sesión Preview autenticada y porque el sitio figura actualmente como Draft.

## Diagnóstico vigente

- [Verificado en Wix GetSiteContext, 30-11-2026] Sitio 188bed94-177c-4bc9-a9f0-35080d874f3e, Editor clásico, Velo habilitado, estado Draft, EUR / Europe-Madrid. Esta lectura es posterior y prevalece sobre la anotación anterior que indicaba Published.
- [Verificado en Wix GetSiteContext] Apps instaladas: Bookings, Forms & Payments, Gift Cards, Invoices V1, Members Area, Payments, Stores Catalog V3, Blog y Promote SEO.
- [Verificado en código] #htmlTPV.txt sigue en la raíz del repositorio. La página Velo src/pages/TPV.yl5th.js referencia #htmlTPV, pero GitHub no demuestra que el contenido guardado dentro del HTML Component coincida con el fichero.
- [Verificado en código] El widget tiene allowlist cerrada de tres orígenes, nonce de handshake y fallback exacto al renderer Editor https://nachoortegazgz-marianmadrid.editor.wix.com. No se añadieron comodines ni postMessage("*").
- [No comprobado en Runtime] No hay evidencia actual de MM_CONTEXT, respuesta CASHIER_STATE, estado Conectado ni ausencia de Origen no autorizado en Preview.
- [No comprobado] La existencia actual del secreto GitHub Actions WIX_STORAGE_STATE_B64 no puede leerse por esta integración. El run histórico #13 falló porque estaba ausente en ese momento; no se extrapola a su estado actual.
- [Verificado en configuración] El workflow de Preview exige WIX_STORAGE_STATE_B64 y CLI_API_KEY; el segundo autenticó wix whoami en el run #13. La integración GitHub disponible en esta sesión no expone una acción workflow_dispatch, por lo que no se ha podido iniciar un run manual desde aquí.
- [No comprobado] No se obtuvo artefacto PASS_READ_ONLY ni se correlacionó el SHA del HTML efectivo instalado en Wix.

## Trabajo autónomo completado

1. Simulador de pasarela y bridge: PR #746 integrada en main, merge SHA 29d1bc6ede9303eee819938912161f0f1c136dec. El simulador determinista trabaja en céntimos/EUR y no llama PSP/Wix Payments, no persiste ni crea efectos externos. CI del HEAD de PR #746: run #46424298292, SUCCESS; Layer 1 32 suites / 428 PASS, Layer 2 15 suites / 260 PASS, suite completa 98 suites / 892 PASS / 0 fallos; Wix SDK checks y ESLint PASS. Secret scanning #46424298451, SUCCESS. No existe en esta evidencia un run post-merge para el merge SHA.
2. Generador de sesión autenticada Playwright: PR #748 fusionada mediante squash, merge SHA 4d49922a84585d15aabbc5bf852e2fbbd4f65337. El generador ahora valida host HTTPS y metaSiteId, navega a /tpv, exige que el frame TPV muestre Conectado, rechaza storageState vacío y captura cookies/localStorage/IndexedDB sin imprimir valores. CI sobre HEAD b89529a09c1502f6638f33c60591ecf5c0cc514c: run #46486923104, SUCCESS; secret scanning #46486923108, SUCCESS. Son pruebas offline/CI, no ejecución del generador en navegador real.
3. Prueba de permisos TOTAL_TOKEN: PR #749 añade un script local read-only y documentación para comprobar SITE_LIST.READ y SITE_SETTINGS.VIEW. CI sobre su HEAD: run #46488575653, SUCCESS; secret scanning #46488575714, SUCCESS. No se ha leído ni usado el valor del secreto. Esta tarea es auxiliar y no bloquea Hito 1.
4. No mutación: no se publicaron cambios Wix, no se escribieron colecciones CMS, no se abrieron/cerraron cajas, no se crearon Orders ni se ejecutaron cobros/reembolsos.

## Checklist de cierre

- [x] Simulador determinista y bridge PAYMENT_SIMULATE integrados en GitHub.
- [x] CI offline y secret scanning de PR #746 completados.
- [x] Generador Playwright endurecido y fusionado en main; CI y secret scanning de PR #748 completados.
- [ ] H1-WIX-HTML-01: leer/verificar fuente efectiva de #htmlTPV en Wix Editor y correlacionarla con el fichero GitHub.
- [ ] H1-WIX-BRIDGE-02: ejecutar Preview autenticado y verificar MM_CONTEXT, CASHIER_STATE, origen real y estado conectado.
- [ ] H1-CI-AUTH-03: confirmar/crear WIX_STORAGE_STATE_B64 mediante el flujo local documentado. Nunca exponer su valor.
- [ ] H1-CI-READONLY-04: ejecutar .github/workflows/wix-tpv-preview.yml con URL Preview auténtica, mode=read-only, confirm_writes=NO, data_isolation_confirmed=NO; revisar artefacto PASS_READ_ONLY.
- [ ] H1-SHA-05: registrar SHA efectivo del widget y evidencia Runtime correlacionada.

## Decisiones técnicas y siguiente ejecución

- No usar https://www.marianmadrid.es/tpv como destino de QA mientras GetSiteContext devuelva Draft; el informe histórico de noviembre documentó que ese dominio devolvía "This domain isn't connected to a site". No cambiar la clasificación del sitio a Published por una URL asumida.
- No usar wix preview como atajo: la documentación oficial indica que requiere que el sitio haya sido publicado previamente. La vía sin publicación es Local Editor / Preview desde wix dev, con sesión autenticada.
- La única dependencia humana residual es autenticar el navegador una vez en el Preview del Editor y guardar el estado local como secreto GitHub. Después, el workflow read-only es automatizable. No solicitar ni compartir contraseñas, cookies o tokens en el chat.
- No ejecutar modo e2e con escrituras ni marcar Hito 1 cerrado sin el read-only Runtime y la evidencia del componente efectivo.

**Conclusión:** trabajo de código y CI completado hasta el límite verificable. Hito 1 continúa ABIERTO por dos evidencias Runtime ausentes: fuente efectiva del HTML Component y ejecución autenticada read-only.

## Actualización 30-11-2026 — quality gate TPV observado en PR de Hito 2

Durante la ejecución de PR #752 y #753, GitHub Actions volvió a ejecutar el quality gate global del repositorio y falló en Layer 1:

- `tpv-ui.qa-source.test.mjs`: 5 tests, 2 PASS, 3 FAIL.
- `tpv-widget.contract.test.mjs`: 14 tests, 8 PASS, 6 FAIL.
- Resto de Layer 1: PASS; las suites focalizadas de Bookings modificadas en Hito 2 pasan.
- Las aserciones fallidas comparan el contrato esperado por esos tests con el contenido actual de `#htmlTPV.txt` y `src/public/tpvPageController.js` (disponibilidad de medios, refund, marker de build, handshake e impresión).

Runs observados:
- PR #752: quality gates #46519553797 FAILED; secret scanning #46519553816 SUCCESS.
- PR #753: quality gates #46520585435 FAILED; secret scanning #46520585424 SUCCESS.

Estos archivos TPV no forman parte del diff de las PR de Hito 2. No se han cambiado ni relajado sus tests. Se incorpora como pendiente adicional de Hito 1/quality gate: reconciliar el contrato actual del widget y controlador con las aserciones de esas dos suites, determinar qué expectativas siguen siendo requisito y volver a ejecutar Layer 1/2/full suite. No atribuir el fallo a las modificaciones de Bookings sin evidencia causal.

**Estado:** Hito 1 ABIERTO. Runtime/Preview no ejecutado; quality gate global actual FAIL.
