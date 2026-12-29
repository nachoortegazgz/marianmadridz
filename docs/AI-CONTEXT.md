# AI-CONTEXT — entrada compacta para agentes

## Orden de lectura
[AGENTE](../AGENTE.md) → [STATE-NOW](STATE-NOW.md) → [CHAT-HANDOFF](CHAT-HANDOFF.md) → [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md) → [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md) → contrato del dominio afectado.

## Autoridad y fuentes
- El propietario define objetivo, alcance, prioridades y autorizaciones mediante su instrucción explícita más reciente.
- La documentación oficial vigente y normativa aplicable gobiernan contratos técnicos y legales.
- Los contratos y ADR internos gobiernan decisiones de arquitectura aprobadas.
- Código/tests acreditan únicamente el SHA inspeccionado.
- Lecturas actuales de Wix/Microsoft/proveedores acreditan solo la configuración leída.
- CI, Runtime, E2E y despliegue son capas distintas; ninguna acredita una capa superior.
- [STATE-NOW](STATE-NOW.md) es la única fuente de estado vivo. [CHAT-HANDOFF](CHAT-HANDOFF.md) solo facilita reentrada. [AI-HISTORY](AI-HISTORY.md), auditorías y archive son históricos, no instrucciones vigentes.

## Baseline GitHub — 2026-12-29
- Baseline funcional verificado en `main`: `7073ab7fbf8a7b6c3a3cffd7b4cd55ee5ef7460c` (PR #2223).
- PR #2211 integrada: ejecución development-first; mutaciones de código/documentación/datos sintéticos solo en entornos realmente aislados.
- PR #2213 integrada: retirado el bypass local standalone y logs debug de widgets; handshake nonce/bridge obligatorio.
- PR #2217 integrada en main: consolidación documental post-#2213.
- CI main HEAD: Backend quality gates SUCCESS en main docs-only HEAD `340a28e` (run `52493054214`); Markdown local links SUCCESS (run `52493054218`); platform-guards SUCCESS en baseline funcional `7073ab7` (run `52490134091`).
- PR #2176 abierta: head `6933b7a3321939d49a0bb5ea9d65e8024f9d4c5d`, base `d14dbdfdf6fecd722e106292db689f89e790c8ce`, 8 ahead/3 behind. Backend quality gates FAILURE (`52490116973`), platform-guards SUCCESS (`52490116997`). Layer 1 falla al cargar `crons.js:96`: importa `reconcilePendingTpvSaleInternal`, que `tpvVentas.web` no exporta; dos suites de cron fallan antes de ejecutar tests. Actualizar con main y corregir el contrato; no restaurar el bypass `systemActorId` del core STAFF.
- PR #2216, #2218, #2219 y #2220 cerradas sin merge; sus snapshots documentales quedaron supersedidos. PR #2221 integrada por squash en `main@6b437d`.
- Branch protection desactivada; issue #210 abierta. RELEASE NO-GO: Runtime/E2E, conciliación comercial y sincronización Git→Wix no aceptadas.

## Invariantes de entorno
- Wix Editor clásico + Velo + JavaScript SDK V2; no migrar a Wix Studio ni introducir APIs legacy.
- Wix Test Site `?rc=test-site` comparte CMS LIVE; no es sandbox para escrituras/borrados de datos compartidos.
- En desarrollo/CI/fixtures realmente aislados se permite crear, editar, sobrescribir, resetear y borrar código, documentos y datos sintéticos necesarios. No extrapolar gates de producción a esas operaciones.
- Los efectos reales/compartidos mantienen sus gates: CMS LIVE, datos comerciales, cobros/capturas, notificaciones, automatizaciones, jobs, writers externos, ACL/secrets, publicación y remisiones AEAT.
- Reservas: F1 visible/pagada; F2 auxiliar no reservable, mismo recurso, inicio `F1.end + exposiciónDuracion`.
- Política comercial: depósito 30% para importes >100 EUR; configuración efectiva Bookings no revalidada.
- TPV: efectivo, tarjeta externa, Bizum, pagos mixtos secuenciales, devoluciones efectivo; `MovimientosCaja` fuente de movimientos; `tpvCierres.web.js` único cierre Z.
- Caja 300 EUR es referencia, no inicialización; última lectura `CajaActual=0`, requiere recuento físico.
- PR #2223 integrada: eliminó el gate global SharePoint. El cron `syncSharePointRegistryJob` está programado cada hora y llama al runner con dominios por defecto y `dryRun=false`; no es default-off/no-op. No Runtime/Graph/ACL/upload/read-back verificado; no publicar ni despachar sin aceptación. AEAT/Veri*Factu fuera del MVP; solo `TEST_EXTERNAL`, producción bloqueada.

## Disciplina
Aplicar el único algoritmo F0–F12, recuperar contexto progresivamente, trazar productores/consumidores, definir PASS/FAIL, probar primero el caso focalizado y después regresiones. Máximo dos intentos por hipótesis sin evidencia nueva; cambiar estrategia. No repetir auditorías sin cambio de SHA, requisito, tenant o evidencia. Distinguir EJECUTADO/VERIFICADO/CORRECTO/PARCIAL/PENDIENTE/BLOQUEADO y PASS/FAIL/NOT RUN/SKIPPED/IN_PROGRESS/CANCELLED. No afirmar lo no comprobado.

## Mapa de lectura por dominio
- Reservas: [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md), [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md).
- TPV: [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md), [backend TPV](../src/backend/tpv/README.md).
- Wix/Velo: [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md), [backend](../src/backend/README.md).
- QA/CMS: [QA-TESTING-POLICY](QA-TESTING-POLICY.md), [ESQUEMA_CMS](ESQUEMA_CMS.md).
- Aceptación: [RELEASE-READINESS](RELEASE-READINESS.md), [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md).
- Navegación: [INDEX](INDEX.md).