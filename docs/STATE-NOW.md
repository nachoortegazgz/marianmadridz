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
- [Verificado en código] `.github/workflows/wix-preview-sandbox-tpv.yml` queda automatizado para pushes a main que cambien TPV; usa Preview explícito, storage state privado y modo `read-only`. Si falta `WIX_TPV_STORAGE_STATE_JSON`, se detiene antes de abrir el navegador.
- [Verificado en código] El smoke público LIVE se dispara ante cambios de reservas/TPV y sigue siendo anónimo/read-only.
- [No comprobado] No se ha ejecutado E2E autenticado en Wix Preview ni se ha acreditado bridge, capabilities, persistencia o read-back.
- [Verificado en Wix] Preflight Bookings 2026-12-11: F1 nativa se alineó de 100 a 30 min (HTTP 200, revisión 24→25); F2 pasó a `onlineBooking.enabled=false` (HTTP 200, revisión 17→18). Read-back confirmó F1 30 min, gap 30 min, F2 40 min oculta/NO_FEE y tres recursos comunes. No se crearon reservas.
- [Verificado en Wix, lectura] Se consultaron 161 automatizaciones; 10 ACTIVE, sin modificaciones ni ejecuciones. No se acreditó aislamiento absoluto de todas las notificaciones; las escrituras siguen bloqueadas.
- Evidencia resumida y anonimizada: [preflight Runtime QA](audits/2026-12-11-wix-runtime-qa-preflight.md).
- El conector GitHub disponible no permite leer ni modificar secretos. `WIX_TPV_STORAGE_STATE_JSON` y `WIX_CLI_API_KEY` no se han inspeccionado ni modificado. No compartir sus valores por chat.
- No se ha publicado Wix ni modificado CMS, SharePoint o pasarela. El workflow Preview no abre caja, registra ventas, cobra, reembolsa ni genera Ticket X/Z.

## PRs y limpieza

**Integradas:** #1102, #1103, #1105, #1106, #1107, #1108, #1111, #1112, #1113 y #1114.

**Cerradas por sustitución:** #1098 (auditoría preservada en `docs/audits/2026-12-11-post-merge-runtime-followup.md`), #1099 (corrección trasladada a #1113), #1100 (pruebas trasladadas a #1112) y #1109 (duplicada de #1111).

**Pendientes:**
- #1101: smoke Runtime publicado read-only; necesita actualización/revisión independiente por conflictos. No fusionar a la fuerza.
- #1104: routing raw mensual; PR draft y CI anterior fallido. No fusionar hasta corregir y revalidar.
- #1093 y #1053: documentación/harnesses antiguos; revisar aportación única y cerrar si están supersedidos.
- #1052 y #1072: fiscal/Veri*Factu, aparcadas. No integrar en el MVP operativo sin reabrir expresamente ese alcance.

## Evidencia Wix/M365 anterior

La auditoría documental de 2026-12-11 registró observaciones sobre configuración fiscal, colecciones AEAT, writers de jornada y permisos/estructura SharePoint. Son evidencias fechadas, no una lectura live realizada en este corte. Consultar los informes específicos antes de actuar.

## Gates para avanzar

1. Mantener CI post-merge del checkpoint #1113 en SUCCESS.
2. Ejecutar el workflow automático Preview read-only con storage state QA vigente; conservar run, SHA, informe anonimizado y read-back.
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
