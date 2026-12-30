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
- [STATE-NOW](STATE-NOW.md) es la única fuente de estado operativo vivo. [CHAT-HANDOFF](CHAT-HANDOFF.md) facilita reentrada, pero no sustituye el estado. Auditorías y archive son evidencia histórica, no instrucciones vigentes.

## Baseline verificado — 2026-12-30
- main observado al cierre de esta sesión: `5cb5a8c0b225ea6b85b07d26853a5cbe1b34e9ea`; PR #2249 y #2250 integradas. CI pre-merge y post-merge de #2250 SUCCESS (Backend run 52664907752; Markdown local links run 52664907695). Revalidar GitHub y STATE-NOW antes de continuar.
- Wix GetSiteContext devuelve el sitio Marian Madrid como **Draft** (consulta actual de esta sesión); Editor clásico, Velo activo, EUR y Europe/Madrid. Apps observadas: Bookings, Forms & Payments, Gift Cards, Invoices V1, Members Area, Payments, Stores Catalog V3, Blog y Promote SEO.
- Wix Automations V2, consulta paginada read-only: 166 automatizaciones; 14 ACTIVE (10 PREINSTALLED y 4 APPLICATION). Dos APPLICATION son disparadores programados que delegan a Agent Maker/LLM; dos se disparan por formularios y ejecutan email. No se inspeccionaron las definiciones internas de las tareas LLM ni el historial de ejecuciones. No disparar ni modificar automatizaciones durante QA.
- En código main, SHAREPOINT_SYNC_CONFIG.ENABLED=false; runSharePointSync() retorna SKIPPED/SHAREPOINT_SYNC_DISABLED antes de writers cuando no hay override explícito. El cron horario sigue declarado, pero el gate del runner bloquea escrituras. No se ha ejecutado ni aceptado Runtime/Graph.
- En código, AEAT TPV fiscal writes, comunicaciones externas AEAT y notificaciones de participantes de reservas permanecen deshabilitadas; el entorno fiscal admitido es únicamente TEST_EXTERNAL, con producción no aprobada.
- La aceptación de reservas/TPV continúa **NO-GO** hasta completar Runtime autenticado, persistencia/read-back y conciliación. No confundir CI offline con aceptación Wix.

## Invariantes de entorno y negocio
- Wix Editor clásico + Velo + JavaScript SDK V2; no migrar a Wix Studio ni introducir APIs legacy.
- Wix Test Site ?rc=test-site comparte CMS LIVE; no es sandbox para escrituras/borrados de datos compartidos.
- En desarrollo/CI/fixtures realmente aislados se permite crear, editar, resetear y borrar código, documentos y datos sintéticos necesarios. Los efectos reales/compartidos mantienen sus gates.
- Reservas duales: F1 visible, comercializable y pagada; F2 auxiliar no reservable por clientes, creada por backend tras F1, mismo recurso e inicio F1.end + exposiciónDuracion.
- TPV MVP: efectivo, tarjeta externa, Bizum, pagos mixtos secuenciales, devoluciones en efectivo, movimientos, arqueo X y cierre Z. tpvCierres.web.js es el único responsable del cierre Z; HistoricoCierresZ es read-only. Los roles Wix son ROL MIEMBROS STAFF y ROL MIEMBROS PROPIETARIO.
- Caja 300 EUR es referencia, no inicialización; requiere recuento físico y autorización operativa.
- AEAT/Veri*Factu fuera del MVP; TEST_EXTERNAL únicamente y producción/remisiones bloqueadas.

## Disciplina
Aplicar el único algoritmo F0–F12, recuperar contexto progresivamente, trazar productores/consumidores, definir PASS/FAIL y probar primero el caso focalizado y después regresiones. Máximo dos intentos por hipótesis sin evidencia nueva; cambiar estrategia. Distinguir EJECUTADO/VERIFICADO/CORRECTO/PARCIAL/PENDIENTE/BLOQUEADO y PASS/FAIL/NOT RUN/SKIPPED/IN_PROGRESS/CANCELLED. No afirmar lo no comprobado.

## Mapa de lectura por dominio
- Reservas: [E2E-RESERVAS-MATRIZ](E2E-RESERVAS-MATRIZ.md), [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md).
- TPV: [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md), [backend TPV](../src/backend/tpv/README.md).
- Wix/Velo: [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md), [backend](../src/backend/README.md).
- QA/CMS: [QA-TESTING-POLICY](QA-TESTING-POLICY.md), [ESQUEMA_CMS](ESQUEMA_CMS.md).
- Integraciones: [Integraciones — alcance y vigencia](integraciones/README.md).
- Aceptación: [RELEASE-READINESS](RELEASE-READINESS.md), [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md).
- Navegación: [INDEX](INDEX.md).
