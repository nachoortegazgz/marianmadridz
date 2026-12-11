# Estado operativo vigente — Marian Madrid

**Corte:** 2026-12-11. **Main HEAD:** `151fe5f237eeacea5a3449f82d86f41942ad7f82` (PR #1114, solo documentación). **Último checkpoint de código:** `b91292448293e86973d46d768bdc19883e20d313` (merge de #1113). **Release:** **NO-GO**.

Este resumen consolida código, CI y documentación. La referencia SHA se debe refrescar desde GitHub antes de cada intervención; el SHA indicado es el checkpoint previo a esta actualización documental.

## Autoridad y límites

- GitHub `main` es SSOT del código versionado; un merge no acredita despliegue Wix.
- Wix publicado/LIVE y Wix Editor Preview/Sandbox conviven según la configuración confirmada por el propietario. Preview usa la URL QA exacta `https://www.marianmadrid.es/tpv?rc=test-site`.
- Wix Apps gobiernan sus dominios nativos; CMS gobierna entidades y proyecciones propias. SharePoint conserva evidencias/exportaciones, no corrige operaciones.
- MVP operativo y fiscalidad son alcances separados. Veri*Factu permanece fuera de este ciclo operativo.

## Código y CI

Main integra #1102, #1103, #1105, #1106, #1107, #1108, #1111, #1112 y #1113, además de #1114 (consolidación documental) y las fusiones anteriores del MVP.

**PR #1113 — reservas duales F1/gap/F2**
- La consulta de `ServiciosCatalogo` debe devolver `SUCCESS` con datos; una configuración no disponible falla cerrada con error estructurado.
- `exposureDuration` de F1 se normaliza en minutos: cero es válido; ausente, vacío, no numérico o negativo se rechaza.
- El valor validado se reutiliza para calcular F2 y validar el gap; se elimina el fallback silencioso a cero.
- Pruebas cubren normalización y fallo cerrado por configuración ausente.

**CI de PR #1113:** Backend quality gates SUCCESS — [run 48827372704](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48827372704); Gitleaks SUCCESS — [run 48827372707](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48827372707).

**CI post-merge del checkpoint #1113:** Gitleaks SUCCESS — [run 48827659900](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48827659900); Backend quality gates SUCCESS — [run 48827659975](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48827659975).

## Wix Runtime, Git Integration y pruebas

- [Verificado en código] `wix.config.json` contiene el `siteId` de Marian Madrid y `uiVersion=15941`; el `siteId` coincide con el contexto Wix consultado. Es consistente con Git Integration para Wix Editor, pero no acredita por sí solo qué SHA está cargado en el Editor.
- [Verificado en Wix context] Sitio en estado Draft, Editor clásico y Velo habilitado; contexto consultado con última actualización 2026-12-09 16:28.
- Wix documenta el Local Editor como vía de prueba de código: `wix dev` desde el repo y `wix dev --tunnel` en cloud IDE. El botón Preview ejecuta el código local. No confundir con `wix preview` (vista compartible, no Test Site y usa HTTP Functions LIVE) ni con `wix publish` (publica en producción).
- [No comprobado] No existe read-back del SHA cargado en Wix Editor ni ejecución de Local Editor en esta sesión. El contenedor actual usa Node 22.16.0 y no tiene Wix CLI ni API key disponible; Wix CLI para Sites requiere Node 24.22.1 o superior.
- [Verificado en código] `.github/workflows/wix-preview-sandbox-tpv.yml` usa Preview explícito, storage state privado y modo `read-only`; se ejecuta en pushes a main de TPV y mediante dispatch manual. Un guard de job restringe ejecución a main o dispatch.
- [Verificado en código] El smoke público LIVE se dispara ante cambios de reservas/TPV, sigue anónimo/read-only y tiene guard equivalente.
- [Ejecutado en CI/offline] PR #1115, head anterior `97c8750910b2103b1593dd12ab1db1c520a77587`: 142 suites / 1.251 PASS / 0 FAIL; ESLint y verificadores SDK SUCCESS; Gitleaks SUCCESS; `npm audit` SKIPPED. El último cambio de guard de job está pendiente de su propio CI.
- [No comprobado] El workflow Preview generó una ejecución push en rama de PR con `total_count=0` jobs; no validó secretos, no abrió navegador y no llamó a Wix. Se añadió condición de job para evitar ejecución fuera de main/dispatch.
- [Verificado en Wix] Preflight Bookings 2026-12-11: F1 nativa se alineó de 100 a 30 min (HTTP 200, revisión 24→25); F2 pasó a `onlineBooking.enabled=false` (HTTP 200, revisión 17→18). Read-back confirmó F1 30 min, gap 30 min, F2 40 min oculta/NO_FEE y tres recursos comunes. No se crearon reservas.
- [Ejecutado en Wix Runtime — solo lectura] Run `MM-QA-RUN-20261211-01`: 3/3 reservas nativas y 3/3 proyecciones CMS recuperadas; pareja F1/F2 con mismo recurso y gap de 30 min; fixture SIMPLE recuperado. El fixture F2 se había creado con excepción administrativa de disponibilidad, por lo que no valida la saga.
- [Incidencia abierta] Wix devuelve `F2.payment.options.inPerson=true`, mientras CMS mantiene `inPersonPayment=false`. No se ha reconciliado.
- [Verificado en Wix, lectura] CajaActual contiene 300 EUR y `recordNature=PRUEBA`, pero no `conceptOperations.tpvRuntime`; el reader la clasifica `LEGACY_UNVERIFIED`, sin sesión TPV canónica. ControlOperativo: 128 filas; quedan 9 TPV_TEST_RUN OPEN y 3 COMPENSATION PENDING_RECOVERY para revisión.
- [Verificado en código] Cierre Z relee sesión bajo lock y bloquea reembolsos pendientes antes del resumen/finalización. La regresión contractual añadida a PR #1115 pasó en el CI anterior; el smoke público separa `bookingWidgetStatus=READY|NOT_DETECTED|FAIL` y redacta credenciales/URLs en evidencia.
- [Verificado en Wix, lectura] Se consultaron 161 automatizaciones; 10 ACTIVE, sin modificaciones ni ejecuciones. No se acreditó aislamiento absoluto de todas las notificaciones; las escrituras siguen bloqueadas.
- Evidencias resumidas y anonimizadas: [preflight Bookings](audits/2026-12-11-wix-runtime-qa-preflight.md), [fixtures](audits/2026-12-11-wix-runtime-qa-fixture-readback.md), [TPV Caja/Cierre Z](audits/2026-12-11-tpv-caja-runtime-readonly.md), [revisión de workflow](audits/2026-12-11-wix-runtime-workflow-proposal-review.md).
- El conector GitHub disponible no permite leer ni modificar secretos. `WIX_TPV_STORAGE_STATE_JSON` y `WIX_CLI_API_KEY` no se han inspeccionado ni modificado. No compartir sus valores por chat.
- No se ha publicado Wix ni modificado CMS, SharePoint o pasarela. No se han ejecutado ventas, cobros, reembolsos, apertura de caja, Cierre Z, cron ni automatizaciones.

## PRs y limpieza

**Integradas:** #1102, #1103, #1105, #1106, #1107, #1108, #1111, #1112, #1113 y #1114.

**Cerradas por sustitución:** #1098 (auditoría preservada en `docs/audits/2026-12-11-post-merge-runtime-followup.md`), #1099 (corrección trasladada a #1113), #1100 (pruebas trasladadas a #1112) y #1109 (duplicada de #1111).

**Pendientes:**
- #1115: concentra la automatización read-only, endurecimiento del smoke, regresión Cierre Z y auditorías sanitizadas extraídas selectivamente de #1093/#1101. CI del head anterior SUCCESS; nuevo guard pendiente de CI. No fusionar hasta cerrar esa verificación.
- #1093: su preflight útil está resumido en auditoría sanitizada dentro de #1115; cerrar tras integrar #1115.
- #1101: se portaron redacción de evidencia, estado independiente del widget y regresión Cierre Z; se excluye su workflow autenticado contra LIVE. Cerrar tras integrar #1115.
- #1104: routing raw mensual; PR draft y CI anterior fallido. No fusionar hasta corregir y revalidar.
- #1053: documentación/harness antiguo; revisar aportación única y cerrar si está supersedido.
- #1052 y #1072: fiscal/Veri*Factu, aparcadas. No integrar en el MVP operativo sin reabrir expresamente ese alcance.

## Evidencia Wix/M365 anterior

La auditoría documental de 2026-12-11 registró observaciones sobre configuración fiscal, colecciones AEAT, writers de jornada y permisos/estructura SharePoint. Son evidencias fechadas, no una lectura live realizada en este corte. Consultar los informes específicos antes de actuar.

## Gates para avanzar

1. Mantener CI post-merge del checkpoint #1113 en SUCCESS.
2. Tras CI del head actual de #1115, integrar solo con todos los gates requeridos en verde; el push a main lanzará Preview Sandbox read-only. Verificar primero que el secreto QA exista y que el job alcance navegador.
3. Para pruebas interactivas de código, abrir Local Editor con `wix dev` desde el repo; no usar `wix preview` como sustituto del Sandbox ni `wix publish` para QA.
4. Resolver/revisar #1101 y #1104 de forma independiente, sin importar ramas históricas enteras.
5. Mantener fiscalidad, conectividad externa y efectos irreversibles bloqueados hasta autorización y validación específica.
6. No declarar GO comercial sin Runtime, persistencia, conciliación, seguridad, fiscalidad y aceptación operativa acreditadas.

## Convención de certeza

- `[Verificado en código]`: archivos inspeccionados en SHA identificado.
- `[Ejecutado en CI/offline]`: run y SHA concretos.
- `[Ejecutado en Wix Runtime]`: ejecución real con request/response y read-back.
- `[No comprobado]`: evidencia insuficiente.

Leer [AI-CONTEXT](AI-CONTEXT.md), [QA-TESTING-POLICY](QA-TESTING-POLICY.md) y [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md). Los históricos se consultan solo para trazabilidad.
