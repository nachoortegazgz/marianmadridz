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

- HEAD de main verificado: 3794e18d27fe2f0cbbb5e1c7ecfb3aa1b90c5238. PRs abiertas en la consulta: ninguna.
- PR #2235 integrada por squash en c7f1cb26: fianza fija opcional por servicio, pago presencial predeterminado, máximo tres complementos, ventana móvil de 15 días y confirmación F1-only.
- PR #2237 integrada por squash en c9866079: consolidación documental post-#2235. PR temporal #2241 cerrada sin merge; su runner de escritura se detuvo antes de enviar el formulario.
- CI de PR #2235 y de su merge: 1.738 tests offline PASS, ESLint PASS, Wix platform guards PASS y Documentation quality PASS. Runs de merge: Backend 52511670159, platform guards 52511670148 y Documentation 52511670155.
- CI de push del merge documental #2237: Backend 52512387337 y Documentation 52512387316 PASS.
- Read-back Wix de complementos 2026-12-29: se actualizaron 34 prompts que decían «hasta 2» pese a tener tres opciones y maxNumberOfAddOns=3. Read-back posterior de 94 servicios/68 grupos: cero límites superiores a tres y cero textos «hasta 2».
- Intento E2E autenticado [run 52542193545](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52542193545): storage state QA y marcador válidos; ruta /booking-calendar/balayage-signature-degradado-natural?rc=test-site no fue accesible con Wix en Draft; el artefacto registró BOOKING_QA_PAGE_HTTP_ERROR pero no guardó el código HTTP exacto. El runner no envió el formulario: bookingSubmissionAttempted=false y businessWritesInvoked=false. No se creó ni alteró ninguna reserva/CMS.
- Backend offline CI del runner temporal [run 52542193430](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52542193430): 1.738/1.738 tests y ESLint PASS; no demuestra Runtime.
- Issue #2236 permanece abierta: verificar /my-bookings F1-only. Se necesita URL de Editor Preview accesible con sesión autenticada o un Test Site accesible. No publicar para sortear el HTTP 404.
- AEAT/Veri*Factu permanece aislado y no fue consultado ni modificado en este lote. No hay sincronización/publicación Wix acreditada.

## Invariantes de entorno
- Wix Editor clásico + Velo + JavaScript SDK V2; no migrar a Wix Studio ni introducir APIs legacy.
- Wix Test Site `?rc=test-site` comparte CMS LIVE; no es sandbox para escrituras/borrados de datos compartidos.
- En desarrollo/CI/fixtures realmente aislados se permite crear, editar, sobrescribir, resetear y borrar código, documentos y datos sintéticos necesarios. No extrapolar gates de producción a esas operaciones.
- Los efectos reales/compartidos mantienen sus gates: CMS LIVE, datos comerciales, cobros/capturas, notificaciones, automatizaciones, jobs, writers externos, ACL/secrets, publicación y remisiones AEAT.
- Reservas: F1 visible/pagada; F2 auxiliar no reservable, mismo recurso, inicio `F1.end + exposiciónDuracion`.
- Política comercial vigente: fianza fija opcional por servicio en `ServiciosCatalogo.depositType/depositAmount`; valor actual 0 EUR en todos los registros, pago presencial por defecto y online como alternativa. Máximo tres complementos por servicio. El calendario se abre en el mes en curso y ofrece solo slots reales dentro de 15 días móviles. F1 es la reserva comercial; F2 es interna y no debe mostrarse al cliente.\n- Read-back Wix/CMS del 2026-12-29 (solo lectura): 94 servicios Bookings (70 visibles con online=true, inPerson=true, deposit=false; 24 F2 ocultos NO_FEE, online=false), 95 registros CMS y todos depositAmount=0. El registro CMS extra es un pricing plan sin serviceId.\n- GetSiteContext del 2026-12-29 devuelve Wix Draft, en contradicción con Published observado el 2026-12-28; no publicar/desplegar sin autorización.
- TPV: efectivo, tarjeta externa, Bizum, pagos mixtos secuenciales, devoluciones efectivo; `MovimientosCaja` fuente de movimientos; `tpvCierres.web.js` único cierre Z.
- Caja 300 EUR es referencia, no inicialización; última lectura `CajaActual=0`, requiere recuento físico.
- PR #2223 retiró el gate global y PR #2239 lo restauró en `main@b19d0991`: `SHAREPOINT_SYNC_CONFIG.ENABLED=false`, cron y runner fail-closed antes de cualquier efecto; dry-run read-only disponible. Preflight app-only Runtime 2026-12-29 12:45:43Z: PASS configuración, identidad (client ID canónico, rol único `Sites.Selected`, `scopes=[]`) y lectura de raíz. Grant/ACL write, upload/read-back SHA-256 y conciliación E2E siguen NOT RUN. No habilitar cron/writer antes de auditoría tenant y canario sintético. Evidencia: [auditoría preflight](audits/2026-12-29-sharepoint-app-only-preflight-runtime.md). AEAT/Veri*Factu fuera del MVP; solo `TEST_EXTERNAL`, producción bloqueada.

## Disciplina
Aplicar el único algoritmo F0–F12, recuperar contexto progresivamente, trazar productores/consumidores, definir PASS/FAIL, probar primero el caso focalizado y después regresiones. Máximo dos intentos por hipótesis sin evidencia nueva; cambiar estrategia. No repetir auditorías sin cambio de SHA, requisito, tenant o evidencia. Distinguir EJECUTADO/VERIFICADO/CORRECTO/PARCIAL/PENDIENTE/BLOQUEADO y PASS/FAIL/NOT RUN/SKIPPED/IN_PROGRESS/CANCELLED. No afirmar lo no comprobado.

## Mapa de lectura por dominio
- Reservas: [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md), [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md).
- TPV: [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md), [backend TPV](../src/backend/tpv/README.md).
- Wix/Velo: [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md), [backend](../src/backend/README.md).
- QA/CMS: [QA-TESTING-POLICY](QA-TESTING-POLICY.md), [ESQUEMA_CMS](ESQUEMA_CMS.md).
- Aceptación: [RELEASE-READINESS](RELEASE-READINESS.md), [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md).
- Navegación: [INDEX](INDEX.md).