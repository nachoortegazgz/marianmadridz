# Auditoría y baseline de limpieza de código — 2026-12-11

> **Actualización 2026-12-24:** la retirada se completó: `registerManualTransaction`, `registerBookingPayment` y `getMovimientoByBooking` se eliminaron al no tener consumidores operativos en código/páginas/HTML del repositorio. `MovimientosCaja` lee solo claves canónicas y campos físicos declarados; se retiró el fallback histórico y se rechaza `recordHash`. `MOVEMENT_INPUT_FIELD_ALIASES` se conserva exclusivamente para normalizar entradas nuevas de `eventLog`/hooks. Permanecen la proyección `CajaActual`, la cola de recuperación y el verificador de integridad; el writer fiscal canónico de pagos online sigue pendiente.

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
| Proyección y recuperación de caja | `updateCajaActualFromMovement`, `queueFiscalRecovery` y `verifyFiscalHashChainIntegrity` conservados; tombstones de writer/recibo eliminados por cero callers operativos. | No confundir la proyección con el ledger fiscal; la escritura fiscal canónica de pagos online sigue pendiente. |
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

## Segunda pasada — consolidación del ejecutor de suites offline — 2026-12-12

**Base inspeccionada:** `main` en `6e138b218a6611241aa2466bd2d4a63388f15e65`.  
**Rama de trabajo:** `cleanup/shared-offline-suite-runner-20261212`.

### Hallazgo confirmado y cambio

Los tres runners (`run-all.mjs`, `run-layer1.mjs` y `run-layer2.mjs`) repetían la misma implementación de:
- construcción de URL del loader para compatibilidad Windows;
- ejecución aislada de cada suite con Node;
- interpretación del resumen TAP y condición de aceptación;
- acumulación de resultados, anotaciones de error y salida de diagnósticos.

Se extrae esa lógica a `src/backend/tests/suiteRunner.mjs`. Los tres entrypoints conservan sus listas de suites y su modo de salida. No se altera qué pruebas se ejecutan, el loader, los criterios de PASS/FAIL, los límites de diagnóstico ni los códigos de salida.

### Elementos deliberadamente conservados

- Los cinco archivos `#html*.txt` no se eliminan: el ADR `ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md` los sitúa dentro del repositorio de fuentes atómicas del sitio. Su retirada exige una migración de fuente aprobada, no una inferencia de código muerto.
- `wix.lock` y los manifiestos de dependencias no se eliminan sin validar el contrato de Wix CLI y el estado de instalación.
- `AUDITORI GEMINI H2O.md` y `bugstpv.md` no se tratan como código ejecutable. Su contenido es material de auditoría/histórico; cualquier retirada requiere reconciliar referencias y preservar evidencia útil.
- No se retiran suites por solapamiento nominal: una misma suite puede formar parte intencionadamente de más de una capa de gate.
- No se modifican writers económicos/fiscales, jobs, integraciones Wix/SharePoint/AEAT, contratos CMS, datos, secretos ni configuración del sitio.

### Verificación

- CI de PR debe ejecutar suite completa, Layer 1, Layer 2, validadores SDK, ESLint y secret scanning.
- La ejecución local de esta sesión no está disponible; no se atribuye PASS hasta consultar los workflows del SHA de la PR.
- El resultado offline no acredita Wix Preview/Runtime, SharePoint read-back, aceptación fiscal ni publicación.

### Siguiente auditoría

La detección de módulos huérfanos y exports sin consumidores requiere un grafo de dependencias que incluya imports dinámicos, exports de Velo, nombres de WebMethods, eventos, jobs, páginas Wix y referencias desde HTML. No se elimina ningún módulo por una búsqueda textual aislada. La revisión de duplicidad semántica debe seguir por dominio y micro-lotes con pruebas de contrato.


## Cierre de la segunda pasada — 2026-12-12

**Main integrado:** `cb6081df79a070ee3b0133dc1ccbd76a9c955112` · **PR:** [#1166](https://github.com/nachoortegazgz/marianmadridz/pull/1166).

### Verificación ejecutada

- PR CI Backend SUCCESS [run 48907580355](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48907580355).
- PR CI AEAT validator/gateway SUCCESS [run 48907580294](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48907580294): 20 pruebas Python; validación XSD y pruebas de gateway/seguridad/transporte.
- PR Gitleaks SUCCESS [run 48907580297](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48907580297).
- Post-merge main Backend SUCCESS [run 48907734996](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48907734996): npm audit SUCCESS; Layer 1 52 suites/658 PASS/0 FAIL; Layer 2 27 suites/317 PASS/0 FAIL; suite completa 146 suites/1.283 PASS/0 FAIL; tres verificadores SDK Wix y ESLint SUCCESS.
- Post-merge Gitleaks SUCCESS [run 48907735005](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48907735005).
- La primera ejecución de la PR detectó un test contractual que buscaba `loaderUrl` dentro del entrypoint antiguo. Se corrigió el contrato para verificar el ejecutor compartido y la ubicación del loader; la segunda ejecución y el post-merge finalizaron SUCCESS.

### Inventario de duplicados exactos

El árbol de `main` en el SHA integrado contiene cuatro grupos de blobs idénticos, todos bajo `src/pages/`: 13, 5, 5 y 7 archivos (30 archivos en total).
- 25 archivos son stubs de página sin lógica de negocio: manejadores `$w.onReady` vacíos con comentarios de plantilla.
- 5 archivos son stubs idénticos que se identifican como plantillas huérfanas/despublicadas en Wix Editor.

No se borran en este lote: la existencia del archivo puede formar parte del mapeo de páginas del proyecto Wix, y no se obtuvo un inventario de páginas del Editor que permita confirmar su retirada sin riesgo. La duplicidad física está confirmada; la obsolescencia funcional de cada página y la autorización para retirar su fuente requieren contraste de mapeo Wix. No se clasifica como duplicado funcional ningún módulo backend por semejanza de nombres o fragmentos.

### Resultado y límites

- La duplicación de la mecánica de ejecución de los tres runners se elimina y queda cubierta por CI.
- No se ha demostrado ni ejecutado una eliminación segura de módulos backend, writers, WebMethods, eventos, jobs, dependencias npm o archivos de página Wix.
- No se modifican lockfiles, fuentes HTML Wix, CMS, jobs, writers fiscales/económicos, integraciones ni datos.
- CI confirma calidad offline del SHA; no acredita Wix Runtime, SharePoint read-back, aceptación fiscal ni publicación.
- La auditoría de módulos huérfanos queda condicionada a construir el grafo completo de dependencias Velo (imports estáticos/dinámicos, exports, WebMethods, eventos, jobs, referencias desde HTML y mapeo Wix Editor).


## Tercera pasada — deduplicación de pertenencia de suites — 2026-12-12

La comparación de las listas explícitas de Layer 1 y Layer 2 encontró una única suite repetida: `aeatFiscalLedger.test.mjs` (5 pruebas). La suite cubre append/idempotencia del ledger AEAT, outbox, reconciliación, cadena y asignación de secuencia bajo lock; se asigna a Layer 2, que es el gate de ledgers fiscales/proyecciones. Layer 1 conserva sus pruebas específicas de lock compartido y contratos de writers (`fiscalLedgerWriters.locking` y `fiscalLedgerLock`).

- Se elimina la segunda ejecución de `aeatFiscalLedger.test.mjs` en Layer 1; permanece en Layer 2 y en la suite completa.
- Se añade un contrato que exige listas Layer 1/Layer 2 disjuntas y fija la pertenencia de la suite AEAT a Layer 2.
- No se elimina ninguna prueba del descubrimiento completo ni se cambia el código de producción.


## Reconciliación live de páginas Wix — 2026-12-12

**Sitio verificado:** Marian Madrid Peluquería y Estética, Editor clásico, Velo habilitado, estado global Draft. Apps relevantes: Bookings, Members Area, Gift Cards, Stores V3 e Invoices V1.

**Lecturas Wix documentadas:**
- Ricos Static Pages: 9 páginas (`b3z7b`, `d4fc7`, `cjg9`, `ly4ej`, `s7ap5`, `vd6cx`, `twv9b`, `yl5th`, `gn7mx`).
- SEO `STATIC_PAGE`: 12 IDs (añade `is9jt`, `sodym`, `zhpcj`).
- Ricos Dynamic Pages: 2 (`q39h6` y `xnfr4`).
- Ricos advierte que no lista todas las páginas gestionadas por apps; la ausencia no prueba que una página Bookings/Members esté retirada.

**Acciones seguras:**
- Se corrigió el comentario de `src/pages/MUY PRONTO.ly4ej.js`: el ID `ly4ej` aparece en Ricos y SEO, aunque el sitio global esté Draft.
- Se retiró `src/pages/Fullscreen Page.p92dv.js`: stub de 125 bytes, solo comentario, ausente de inventarios estático/dinámico/SEO y sin referencias en código/HTML.
- Se conservaron los stubs de Bookings/Members y otras páginas no listadas por completo por las APIs Ricos. No se modificó Wix Editor.

La verificación de páginas no enumeradas por las APIs requerirá inventario del Editor completo; no se eliminan por inferencia.


## Cierre verificado en main — PR #1170 y #1172 — 2026-12-12

**HEAD:** `c439201bb4f71bb819aa6edb892f675395985b47`.

- Post-merge Backend SUCCESS [run 48909559298](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48909559298): npm audit SUCCESS; Layer 1 51 suites/653 PASS/0 FAIL; Layer 2 27 suites/318 PASS/0 FAIL; suite completa 146 suites/1.284 PASS/0 FAIL; tres verificadores Wix SDK y ESLint SUCCESS.
- Post-merge Gitleaks SUCCESS [run 48909559288](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48909559288).
- PR #1172 Backend SUCCESS [run 48909403673](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48909403673), AEAT validator/gateway SUCCESS [run 48909403733](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48909403733), Gitleaks SUCCESS [run 48909403732](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48909403732).

### Duplicados exactos después de la limpieza de páginas

La comparación SHA del árbol de main posterior a PR #1172 encuentra 4 grupos de archivos idénticos, todos bajo `src/pages/`, con tamaños 13, 3, 5 y 7 (28 archivos en total). La instantánea anterior tenía 30; se retira `Fullscreen Page.p92dv.js` y `MUY PRONTO.ly4ej.js` deja de compartir el marcador erróneo al corregirse su comentario.

Los grupos restantes son stubs de páginas Wix, no duplicados de lógica backend. Varios IDs están confirmados en inventarios SEO/estáticos y otros pertenecen a superficies gestionadas por apps. Se conservan hasta disponer del inventario completo del Editor para las páginas app-managed. No se detectaron grupos de blobs idénticos en módulos backend, scripts o tests.

### Estado de la limpieza

- Consolidado el ejecutor offline; las listas de Layer 1/Layer 2 son disjuntas y una prueba contractual impide volver a solaparlas.
- Archivados tres informes/registries históricos con punteros de compatibilidad en sus rutas anteriores.
- Retirado un stub Velo vacío confirmado como huérfano; corregido un comentario de página que sí existe en Wix.
- No se ha eliminado ningún módulo backend, WebMethod, evento, job ni dependencia npm por falta de evidencia de ausencia de consumidores.
- Las pruebas offline y CI no certifican Wix Runtime, persistencia E2E, SharePoint read-back, aceptación fiscal ni publicación. Release comercial/fiscal continúa **NO-GO**.


## Corrección de clasificación de páginas Bookings — 2026-12-12

Los archivos `src/pages/Calendario de reservas.zfv13.js` y `src/pages/Página de servicio.af54v.js` estaban etiquetados erróneamente como plantillas huérfanas. La auditoría QA de Wix Bookings identifica ambas como superficies nativas gestionadas por la app. Ricos Static/Dynamic Pages no enumera todas las páginas app-managed; se corrigen los comentarios para evitar futuras eliminaciones por inferencia. No se altera lógica ni se elimina ninguno de los dos archivos.


## Limpieza de workflows y auditoría de ramas — 2026-12-12

### Workflows

- PR #1177 archiva `pin-aeat-schemas.yml`: su rama trigger `fix/aeat-xsd-validation-20261208` ya no existe y el marcador no está en main; los XSD/WSDL oficiales ya están fijados con manifest y SHA256SUMS. La ejecución one-shot fue SUCCESS [run 47977701798](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47977701798).
- `aeat-validator-tests.yml` ejecuta en `main` y en la rama feature aún existente; se valida a sí mismo y cubre los paths del ledger AEAT. El commit `1313d832` añadió los paths de ledger y test a push/PR. Validación post-merge SUCCESS [run 48911184853](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48911184853).
- PR #1178 elimina el trigger de `feat/aeat-phase3-gateway-worker`, rama inexistente, de `backend-offline-quality.yml`. Backend post-merge SUCCESS [run 48910982906](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48910982906).

### Ramas Git

- Inventario: 538 referencias de rama, 0 PR abiertas; `delete_branch_on_merge=true`.
- No se borraron manualmente ramas restantes: no corresponden a PR fusionadas con el mismo HEAD y podrían contener commits no integrados. Se preservan hasta comparar cada rama con main y confirmar ausencia de commits únicos.
- Se retiraron únicamente triggers de workflows para ramas cuya referencia Git ya no existe.

### Última verificación main

HEAD `1313d832b781cfa643d587bb27d860407266f582`: Backend SUCCESS [run 48911184945](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48911184945), AEAT SUCCESS [run 48911184853](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48911184853), Gitleaks SUCCESS [run 48911184859](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48911184859). 51 suites/653 PASS en Layer 1; 27/318 en Layer 2; 146/1.284 en suite completa; 0 fallos.


## Revalidación de limpieza sobre main — 2026-12-12 03:46 CET

**HEAD auditado:** `43da1ff40a73b70cd0400630b3c4479d43ab3464`.

- Árbol Git: 734 entradas, sin truncamiento.
- Duplicación exacta por SHA: no hay grupos en módulos backend, scripts ni tests. Permanecen 3 grupos de stubs idénticos bajo `src/pages/` (13 + 5 + 7 = 25 archivos). Son stubs de páginas Wix; se preservan hasta confirmar su retirada en Editor/SEO/apps. El grupo de 3 páginas identificado en la pasada anterior dejó de ser idéntico tras los comentarios específicos de clasificación.
- `#htmlWidgetCustomService.txt` está en uso: página `Pagina de servicio 2.xnfr4.js`, contrato `htmlComponents.source-contract.test.mjs` y flujo `booking.flow.retry.contract.test.mjs`. No es artefacto muerto.
- Dependencias directas Wix comprobadas tienen usos en los módulos inspeccionados. React carece de import directo localizado, pero no se elimina hasta contrastar peer dependencies/contrato Wix CLI.
- No se retiran ramas sin demostrar que sus commits estén integrados en main. El borrado de referencias con posibles commits únicos no es limpieza segura.
- Post-merge main: Backend quality gates SUCCESS [run 48920530852], incluyendo npm audit, Layer 1/2, suite completa, validadores Wix SDK y ESLint; Secret scanning SUCCESS [run 48920530870].
- Resultado: sin eliminación adicional de código ejecutable porque las únicas coincidencias exactas restantes son páginas Wix generadas cuya condición de huérfanas no está demostrada. Se mantiene la política de no inferir código muerto por similitud o ausencia en inventarios parciales.


## Cuarta pasada — deuda de parsing y redondeo financiero — 2026-12-13

### Código retirado o centralizado
- Eliminado `_readPositiveAmount` tras confirmar sus dos únicos consumidores (`cajas.web.js`, `citasManager.web.js`) y migrarlos a `parseFiniteNumber` con validación positiva explícita.
- Eliminado `_isFiniteNonNegative` de `data.js` tras comprobar cero referencias.
- Eliminado parsing/redondeo duplicado en writers y lectores de eventos fiscales, pedidos, devoluciones, contabilidad, reservas y TPV.
- `toMinorUnitsExact` centraliza conversión decimal exacta a céntimos para cálculos/conciliación; `roundMoney` centraliza redondeo EUR sin `Number.EPSILON`.
- `fiscalHashPayload.js` calcula offsets Madrid a partir de `Intl.DateTimeFormat.formatToParts`, sin parsear cadenas localizadas.
- No se migra el esquema persistido EUR decimal ni se modifica ningún histórico: los minor units son la representación interna de cálculo y no alteran el contrato de Wix/CMS.

### Evidencia
- Tests de regresión añadidos en `mmUtils.money.contract`, `refundTransactions`, `orderLedgerAmount`, `fiscalAggregator.read`, `site.flows.offline`, `payment.status.guard.contract`, `events.backend-events.contract`, `tpv.qa.persistence.policy`, `tpv.caja-reconciliation.core`, `tpv.z-close-session.regression` y `fiscalLedgerLock`.
- PR #1310 fusionada mediante squash en `main`, commit `1f3eb630d59547305b0033bc2da4f992c10bedf6`. CI post-merge SUCCESS: Layer 1 53 suites/687 PASS; Layer 2 33 suites/427 PASS; suite completa 153 suites/1.433 PASS; tres validadores SDK Wix, ESLint, npm audit, Gitleaks y Documentation quality SUCCESS.
- No se eliminan dependencias npm ni módulos Velo sin grafo de referencias que incluya eventos, WebMethods, jobs, imports dinámicos, HTML y mapeo de páginas Editor.


## Reconciliación PR #1622 sobre main — 2026-12-23

- La PR #1622 original partía de una base anterior a la integración #1629 y no debe fusionarse directamente: incluye un cambio de workflow ya integrado y una compactación de STATE-NOW que, aplicada sobre main actualizado, descartaría addenda posteriores.
- La ejecución redundante de ESLint ya fue retirada por #1629; no repetir ese cambio.
- La reconciliación documental se rehace en una rama nueva desde main `18aacc0749bbafda3f0a2d3ae6d2cbea11b12346`, preservando el estado completo y archivando su snapshot exacto.
- No se elimina código de negocio, dependencias, guards, hooks, ledgers ni registros Wix sin trazabilidad suficiente de productores/consumidores y aprobación cuando corresponda.
- La evidencia CI se atribuye únicamente al SHA ejecutado. CI offline no acredita Runtime, tenant, E2E ni release.


## Revisión Lote 1 — helpers públicos y páginas Wix — 2026-12-30

- `_roundMoney` se conserva como alias de `roundMoney`; ambas exportaciones comparten la conversión decimal exacta de `toMinorUnitsExact` sin duplicar validación ni política de redondeo.
- `normalizeAddOnIds` adopta por defecto `BOOKINGS_ADDON_CONFIG.MAX_POR_RESERVA` (3). El parámetro explícito permite aplicar límites de esquema distintos cuando un consumidor lo necesita.
- Se conservan `Calendario de reservas.zfv13.js`, `Página de servicio.af54v.js` y `MUY PRONTO.ly4ej.js`: el inventario disponible identifica las dos primeras como superficies nativas de Wix Bookings y la tercera como página presente en inventario estático/SEO. La ausencia de referencias en código local no demuestra que estén desconectadas del Editor o de Wix Apps.
- Contratos añadidos para identidad de exportación, límite por defecto/override y preservación de controladores gestionados por Wix. CI se atribuye al SHA de la PR; no implica validación Runtime ni aceptación de release.


## Revisión Lote 2 — salud de crons y append-only — 2026-12-30

- `systemHealthCheck` deja de auditar `HistoricoCierresZ` como colección crítica operativa. Comprueba `CajaActual` y `TrazabilidadEjecuciones`, manteniendo el histórico Z como colección legacy de solo lectura/evidencia.
- No se elimina `_isEventLogProjectionCompletion` de `MovimientosCaja_beforeUpdate`: la política DAL bloquea `updateItem`, pero Wix documenta ejecución de hooks también para operaciones de datos y actualizaciones desde CMS. El flujo `bulkPatch` de EventLog tiene una política CAS estrecha para cambiar únicamente `projectionStatus`; el hook mantiene una validación de igualdad del resto del registro.
- `assertHistoricoCierresZ` ya estaba ausente de la rama de inserción `dataAccess.insertItem`; el rechazo se mantiene en `assertInsertAllowed` y en su contrato de política. `LEGACY_CASHIER_ROLES` ya reutiliza `ALLOWED_STAFF_ROLES`.
- Referencias oficiales: [Wix Data beforeUpdate hooks](https://dev.wix.com/docs/velo/apis/wix-data/hooks/before-update) y [Wix Data Items bulkPatch](https://dev.wix.com/docs/sdk/data-items-sdk/data/items/bulk-patch).
- La suite offline acredita contratos de código, no la ejecución del hook ni permisos efectivos en el Runtime del tenant.


## Revisión Lote 3 — React peer y bloqueo ESLint Wix — 2026-12-30

- La búsqueda de código propio no localiza imports `react`/`react-dom`, `React.createElement` ni `require("react")`. Se retira `react@18.3.1` de la declaración directa `devDependencies` y de las dependencias raíz del lockfile.
- React permanece resuelto en `package-lock.json` como peer dependency no opcional requerida por paquetes Wix instalados (incluido `@wix/form-public` y módulos headless); no se purga del árbol ni se cambia su versión.
- No se activa `@wix/cli/no-invalid-backend-import`: el intento en ESLint 8.25.0 + `@wix/eslint-plugin-cli@1.0.2` falló en el SHA de PR con `ERR_INVALID_ARG_TYPE` al cargar la regla, antes de analizar imports (Actions run 52845019419). `src/velo.dependencies.json` no existe; Wix documenta que el CLI lo genera y que no debe editarse manualmente. No se altera el tenant para generarlo sin autorización específica.
- Se mantiene la regla oficial en `off` para preservar CI. Se añade un control estático propio, limitado y explícito, que verifica que los imports backend desde páginas/public apuntan a módulos `.web.js` existentes. Este control no se declara equivalente a la regla oficial.
- React y el guard Wix quedan condicionados a nueva verificación tras disponer del manifiesto Wix generado oficialmente y una versión/entorno compatible del plugin.
