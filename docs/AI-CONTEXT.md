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
- Baseline funcional verificado: `6b437d2d0c5936efe6e6ceecda9630f7833032a4` (PR #2221); main incluye el seguimiento documental PR #2224 en `d14dbdfdf6fecd722e106292db689f89e790c8ce`, sin cambios funcionales.
- PR #2211 integrada: ejecución development-first; mutaciones de código/documentación/datos sintéticos solo en entornos realmente aislados.
- PR #2213 integrada: retirado el bypass local standalone y logs debug de widgets; handshake nonce/bridge obligatorio.
- PR #2217 integrada en main: consolidación documental post-#2213.
- CI main HEAD: Backend quality gates SUCCESS (run `52489730763`); Markdown local links SUCCESS (run `52489730805`). Wix platform guards SUCCESS en `b86aa43` (run `52483828438`).
- PR #2176 abierta: Backend quality gates FAILURE (run `52483452690`), platform-guards SUCCESS (run `52483452860`) en head `acbc70593b5b685b86483206b084a1a966d35689`. Causa conocida: `crons.js` importa `reconcilePendingTpvSaleInternal`, retirado del módulo por #2168; no restaurar el bypass `systemActorId` del core STAFF. Corregir el contrato/import en la rama, actualizar con main y repetir CI; la activación del job/efecto financiero requiere autorización específica.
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
- SharePoint writer default-off. AEAT/Veri*Factu fuera del MVP; solo `TEST_EXTERNAL`, producción bloqueada.
- M365/SharePoint Capa Externa fuera del MVP Fase 1: no ejecutar provisión, ACL, Graph, Power Automate, uploads ni jobs; writer default-off/job no-op. AEAT/Veri*Factu fuera del MVP; solo `TEST_EXTERNAL`, producción bloqueada.

## Disciplina
Aplicar el único algoritmo F0–F12, recuperar contexto progresivamente, trazar productores/consumidores, definir PASS/FAIL, probar primero el caso focalizado y después regresiones. Máximo dos intentos por hipótesis sin evidencia nueva; cambiar estrategia. No repetir auditorías sin cambio de SHA, requisito, tenant o evidencia. Distinguir EJECUTADO/VERIFICADO/CORRECTO/PARCIAL/PENDIENTE/BLOQUEADO y PASS/FAIL/NOT RUN/SKIPPED/IN_PROGRESS/CANCELLED. No afirmar lo no comprobado.

## Mapa de lectura por dominio
- Reservas: [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md), [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md).
- TPV: [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md), [backend TPV](../src/backend/tpv/README.md).
- Wix/Velo: [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md), [backend](../src/backend/README.md).
- QA/CMS: [QA-TESTING-POLICY](QA-TESTING-POLICY.md), [ESQUEMA_CMS](ESQUEMA_CMS.md).
- Aceptación: [RELEASE-READINESS](RELEASE-READINESS.md), [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md).
- Navegación: [INDEX](INDEX.md).