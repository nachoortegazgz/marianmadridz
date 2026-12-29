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
- Baseline funcional de reservas integrado en `main`: `c7f1cb26dafb00cc358bd82136be76320c7dcd1f` (squash de PR #2235). Los PRs documentales posteriores pueden mover el HEAD sin cambiar este baseline; consultar GitHub para el SHA exacto actual.
- PR #2211 integrada: ejecución development-first; mutaciones de código/documentación/datos sintéticos solo en entornos realmente aislados.
- PR #2213 integrada: retirado el bypass local standalone y logs debug de widgets; handshake nonce/bridge obligatorio.
- PR #2217 integrada en main: consolidación documental post-#2213.
- Últimos PASS CI documentados en SHA anteriores: Backend quality gates `340a28e` (run `52493054214`), Markdown local links (run `52493054218`) y platform-guards `7073ab7` (run `52490134091`). No equivalen a CI del main HEAD actual `5db085f`; no revalidado en esta intervención.
- PR #2176 sigue abierta (head `6933b7a3321939d49a0bb5ea9d65e8024f9d4c5d`, base antigua `d14dbdfdf6fecd722e106292db689f89e790c8ce`); último CI consultado registró Backend quality gates FAILURE por import `reconcilePendingTpvSaleInternal` no exportado en `tpvVentas.web`. Revalidar antes de continuar; no restaurar el bypass `systemActorId` del core STAFF.\n- PR #2222 sigue abierta como PR documental con base anterior; no confundir con cambios integrados.\n- PR #2235 integrada por squash en `main@c7f1cb26`: fianza fija opcional, máximo tres complementos, disponibilidad mensual de 15 días y confirmación F1-only. En el SHA de la PR (`e47622b`) pasaron 1.738 tests offline (853 Layer 1, 430 Layer 2, 202 suites), ESLint, Wix platform guards y Documentation quality. La CI de push sobre el merge SHA `c7f1cb26` pasó: Backend offline quality gates run `52511670159`, Wix platform guards `52511670148`, Documentation quality `52511670155`. No hay Runtime ni publicación Wix. Issue #2236 registra la validación/sustitución de la página nativa /my-bookings.
- PR #2216, #2218, #2219 y #2220 cerradas sin merge; sus snapshots documentales quedaron supersedidos. PR #2221 integrada por squash en `main@6b437d`.
- Branch protection desactivada; issue #210 abierta. RELEASE NO-GO: Runtime/E2E, conciliación comercial y sincronización Git→Wix no aceptadas.

## Invariantes de entorno
- Wix Editor clásico + Velo + JavaScript SDK V2; no migrar a Wix Studio ni introducir APIs legacy.
- Wix Test Site `?rc=test-site` comparte CMS LIVE; no es sandbox para escrituras/borrados de datos compartidos.
- En desarrollo/CI/fixtures realmente aislados se permite crear, editar, sobrescribir, resetear y borrar código, documentos y datos sintéticos necesarios. No extrapolar gates de producción a esas operaciones.
- Los efectos reales/compartidos mantienen sus gates: CMS LIVE, datos comerciales, cobros/capturas, notificaciones, automatizaciones, jobs, writers externos, ACL/secrets, publicación y remisiones AEAT.
- Reservas: F1 visible/pagada; F2 auxiliar no reservable, mismo recurso, inicio `F1.end + exposiciónDuracion`.
- Política comercial vigente: fianza fija opcional por servicio en `ServiciosCatalogo.depositType/depositAmount`; valor actual 0 EUR en todos los registros, pago presencial por defecto y online como alternativa. Máximo tres complementos por servicio. El calendario se abre en el mes en curso y ofrece solo slots reales dentro de 15 días móviles. F1 es la reserva comercial; F2 es interna y no debe mostrarse al cliente.\n- Read-back Wix/CMS del 2026-12-29 (solo lectura): 94 servicios Bookings (70 visibles con online=true, inPerson=true, deposit=false; 24 F2 ocultos NO_FEE, online=false), 95 registros CMS y todos depositAmount=0. El registro CMS extra es un pricing plan sin serviceId.\n- GetSiteContext del 2026-12-29 devuelve Wix Draft, en contradicción con Published observado el 2026-12-28; no publicar/desplegar sin autorización.
- TPV: efectivo, tarjeta externa, Bizum, pagos mixtos secuenciales, devoluciones efectivo; `MovimientosCaja` fuente de movimientos; `tpvCierres.web.js` único cierre Z.
- Caja 300 EUR es referencia, no inicialización; última lectura `CajaActual=0`, requiere recuento físico.
- PR #2223 integrada: eliminó el gate global SharePoint. El cron `syncSharePointRegistryJob` está programado (`9 * * * *`) y llama al runner con dominios por defecto y `dryRun=false`; no es default-off/no-op. Preflight app-only Runtime 2026-12-29 12:45:43Z: PASS configuración, identidad y lectura de raíz; `identityValid=true` en el código exige client ID canónico, rol único `Sites.Selected` y `scopes=[]`. Escritura/ACL, upload/read-back SHA-256 y conciliación E2E siguen sin probar. Wix continúa Draft; no publicar/activar cron ni writers antes de QA controlado y aceptación. Evidencia: [auditoría preflight](audits/2026-12-29-sharepoint-app-only-preflight-runtime.md). AEAT/Veri*Factu fuera del MVP; solo `TEST_EXTERNAL`, producción bloqueada.

## Disciplina
Aplicar el único algoritmo F0–F12, recuperar contexto progresivamente, trazar productores/consumidores, definir PASS/FAIL, probar primero el caso focalizado y después regresiones. Máximo dos intentos por hipótesis sin evidencia nueva; cambiar estrategia. No repetir auditorías sin cambio de SHA, requisito, tenant o evidencia. Distinguir EJECUTADO/VERIFICADO/CORRECTO/PARCIAL/PENDIENTE/BLOQUEADO y PASS/FAIL/NOT RUN/SKIPPED/IN_PROGRESS/CANCELLED. No afirmar lo no comprobado.

## Mapa de lectura por dominio
- Reservas: [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md), [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md).
- TPV: [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md), [backend TPV](../src/backend/tpv/README.md).
- Wix/Velo: [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md), [backend](../src/backend/README.md).
- QA/CMS: [QA-TESTING-POLICY](QA-TESTING-POLICY.md), [ESQUEMA_CMS](ESQUEMA_CMS.md).
- Aceptación: [RELEASE-READINESS](RELEASE-READINESS.md), [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md).
- Navegación: [INDEX](INDEX.md).