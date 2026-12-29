# CHAT-HANDOFF — continuidad Marian Madrid

**Corte verificado:** 2026-12-29. [STATE-NOW](STATE-NOW.md) es la única fuente del estado global; este archivo conserva solo el punto de reentrada.

## Objetivo activo
Resolver bloqueos P0/P1 y preparar aceptación Runtime sin activar efectos reales no autorizados. RELEASE permanece NO-GO.

## Último SHA
- Rama: `main`; HEAD documental: `f8fd057f5f592b2a27b38fe50ebd452c338f97ea`; baseline funcional: `b86aa43c5a5e6f79770e44df2a4942943b8e6b79`.
- PR #2211 integrada: ejecución development-first; efectos reales/compartidos mantienen sus gates.
- PR #2213 integrada: retirada del bypass local standalone, helper query-param huérfano y logs debug de widgets; handshake nonce/bridge obligatorio.
- PR #2217 integrada: consolidación documental posterior a #2213.
- CI main HEAD: Documentation quality IN_PROGRESS (`52485062555`); Backend offline QUEUED (`52485062535`). Wix platform guards SUCCESS en `b86aa43` (`52483828438`).
- Branch protection: `main.protected=false`; issue #210 abierta.
- PR #2176: OPEN; head `acbc70593b5b685b86483206b084a1a966d35689`; Backend quality gates FAILURE (`52483452690`), Wix guards SUCCESS (`52483452860`). Causa: `reconcilePendingTpvSaleInternal` se importa desde `tpvVentas.web` sin export. No integrar ni activar job/cron financiero sin corregir, actualizar y autorizar.
- PR #2218: consolidación documental en revisión; corrige la compresión de STATE-NOW y archiva la versión anterior. #2219 cerrada por duplicidad; #2216 cerrada sin merge.

## Trabajo realizado
- TPV: Bizum, fuente canónica de cierres Z, reader físico de `MovimientosCaja`, paginación de trazas y CSV administrativo/libro de facturas.
- #2182: SharePoint writer default-off y fail-closed; #2195 añade contratos de origen de cierres Z y exclusión del histórico.
- #2204: generación de marcadores QA aislada en scripts; runtime acepta solo marcadores explícitos.
- #2205: retirados objetos `__test__` de `eventLog.js` y `fiscalAggregator.web.js`.
- #2206: eliminado `LOCAL_FIXTURE/PRUEBA_ONLY` del builder AEAT runtime; solo `TEST_EXTERNAL`, XML golden estático de CI.
- #2211: AGENTE development-first; mutaciones sintéticas solo en entornos realmente aislados.
- #2213: retirado bypass standalone y logs debug; handshake nonce/bridge permanece obligatorio.
- Cinco embeds Avenir Light/mayúsculas presentes en main; sincronización en Wix Editor y validación visual Runtime pendientes.
- Reconciliación documental: STATE-NOW reducido a un único corte y archivo histórico preservado; se actualizan AI-CONTEXT, PROJECT-CANON, PROJECT-DIRECTIVES, AI-OPERATING-CONTRACT, algoritmo, RELEASE-READINESS e INDEX.

## Evidencias
- 30 issues abiertas reconsultadas; inventario en STATE-NOW.
- PR #2213 checks SUCCESS sobre SHA exacto y main post-merge CI SUCCESS en b86aa43.
- PR #2176 failure reproducible: import de `reconcilePendingTpvSaleInternal` inexistente; suite se detiene en Layer 1, resto SKIPPED.
- PR #2218 primer CI documental falla por falta de headings `Último SHA`, `Trabajo realizado`, `Evidencias`, `Tareas pendientes`, `Restricciones` y SHA main de 40 caracteres; corregir y repetir.
- No se ejecutó Wix Runtime/E2E, CMS, pagos, SharePoint/Graph, jobs ni publicación en esta intervención.

## Tareas pendientes
- Corregir el contrato/import de #2176, actualizar con main y repetir Backend quality gates; no fusionar el job/writer sin autorización específica.
- Finalizar #2218 y comprobar CI sobre su SHA final y base actualizada.
- Resolver P0/P1 de integridad TPV/automatizaciones mediante cambios offline focalizados, sin activar jobs.
- Preparar batería Runtime autenticada cuando los efectos externos estén contenidos y el tenant/gates autorizados.
- Revalidar read-only la configuración Bookings de depósitos antes de afirmar que el 30% está aplicado.
- Sincronizar los cinco embeds al Wix Editor clásico y verificar visualmente en Runtime.

## Bloqueos
- RELEASE NO-GO: Runtime/E2E, roles efectivos, caja tras recuento físico, F1/F2/Cart V2, conciliación TPV y hardware no aceptados.
- Configuración efectiva de depósitos Bookings no revalidada.
- No se ha demostrado sincronización Git→Wix Editor ni lectura autenticada completa del tenant.
- Branch protection no configurada.

## Restricciones
- #2211 no convierte Test Site en sandbox: `?rc=test-site` comparte CMS LIVE; mutaciones de datos compartidos mantienen gates/autorización.
- No activar pagos/capturas reales, notificaciones, automatizaciones, jobs, Graph writers, cambios ACL/secrets, remisiones AEAT ni publicación.
- AEAT/Veri*Factu fuera del MVP; mantener TEST_EXTERNAL y producción fiscal bloqueada.
- No purgar hooks, validadores, helpers con consumidores ni evidencia histórica por similitud de nombre.
- Caja 300 EUR es referencia; no inicializar sin recuento físico.

## Siguiente acción
1. Corregir y revalidar #2218 sobre main actual; solo fusionar con checks SUCCESS y mergeable_state clean.
2. Corregir #2176 en rama aislada; no integrar job/cron ni writer TPV sin autorización específica.
3. Continuar desde el estado canónico y los 30 issues; no repetir auditorías sin evidencia nueva.
