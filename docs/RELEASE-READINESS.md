# Release readiness — Marian Madrid

**Estado vivo y fuente de evidencia:** [STATE-NOW](STATE-NOW.md).  
**Guía consultiva:** [AI-CONTEXT](AI-CONTEXT.md).  
**Veredicto al corte 2026-12-07:** **NO-GO comercial**.

Este documento define únicamente los gates de aceptación. No replica SHA, runs, snapshots CMS ni listas extensas de tareas; esos datos pertenecen a STATE-NOW.

## Matriz de aceptación

| Dominio | Estado | Criterio de aceptación |
|---|---|---|
| Código / CI offline | PR #1006: 120 suites / 1.086 PASS / 0 FAIL en SHA `278d232...`; main HEAD no revalidado por separado | Checks requeridos verdes sobre el SHA exacto que se pretende integrar |
| Smoke web pública | Workflow disponible; ejecución del último corte no acreditada | [Runbook smoke público](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md), HTTPS, allowlist, navegación read-only, sin login/storage state/operaciones |
| Wix Runtime autenticado | Runner publicado disponible; ejecución no comprobada | [Runbook TPV autenticado](PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md), modo read-only y después operaciones sintéticas autorizadas con respuesta/read-back |
| Bookings V2 | Código existente; E2E Runtime no acreditado | Reserva simple y dual, gap, cancelación/reprogramación, idempotencia y conciliación |
| TPV / caja | Código/contratos existentes; ciclo Runtime no acreditado | Apertura, venta, pago, movimientos, Ticket X, Cierre Z manual y conciliación por medio |
| Issue #416 | Pendiente | Relectura CMS actual, trazabilidad de origen, resolución auditable y read-back |
| SharePoint | Contrato parcial en código; escritura real no acreditada | Permiso Graph write, upload, metadatos, read-back y checksum |
| Fiscal / SIF / Veri*Factu | No aceptado como productivo | Contrato legal vigente, configuración del emisor, pruebas oficiales y validación profesional |
| Hardware | No comprobado | Impresora, cajón y terminal físico probados en el entorno previsto |
| Aceptación operativa | Pendiente | Aprobación explícita del propietario tras cerrar los gates aplicables |

## Reglas de decisión

- **CI PASS** acredita únicamente los checks ejecutados en el SHA indicado.
- El smoke web público no acredita backend, identidad, CMS ni persistencia.
- La ausencia de Wix Preview no se considera fallo: no es el método acordado para esta fase.
- No declarar Runtime PASS con mocks, análisis estático, lint o CI offline.
- No declarar conformidad fiscal por disponer de una bandera, módulo aislado o cálculo interno.
- No declarar GO comercial hasta cerrar los gates técnicos, operativos, fiscales y de hardware aplicables.

**Decisión vigente: NO-GO comercial.**
