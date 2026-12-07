# Release readiness — Marian Madrid

**Estado vivo y fuente de evidencia:** [STATE-NOW](STATE-NOW.md).  
**Guía consultiva:** [AI-CONTEXT](AI-CONTEXT.md).  
**Veredicto al corte 2026-12-07:** **NO-GO comercial**.

Este documento define únicamente los gates de aceptación. No replica SHA, runs, snapshots CMS ni listas extensas de tareas; esos datos pertenecen a STATE-NOW.

## Matriz de aceptación

| Dominio | Estado | Criterio de aceptación |
|---|---|---|
| Código / CI offline | Main tras merge #1012: [run 47828192214](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47828192214), 121 suites / 1.089 PASS / 0 FAIL; Layer 1 40/538, Layer 2 20/303; SDK, ESLint y npm audit SUCCESS | Mantener gates offline verdes en cada SHA de código nuevo |
| Smoke web pública | Workflow disponible; ejecución del último corte no acreditada | HTTPS, allowlist, navegación read-only, sin login, storage state ni operaciones |
| Wix Runtime autenticado | Runner publicado disponible; ejecución no comprobada | Modo read-only autenticado, después operaciones de prueba sintéticas autorizadas, con respuesta y read-back |
| Bookings V2 | Tests offline ejecutados: Layer 1 40 suites / 538 PASS / 0 FAIL (run 47828192214); Runtime E2E no acreditado | Reserva simple y dual, gap, cancelación/reprogramación, idempotencia y conciliación en Wix Runtime |
| TPV / caja | Tests offline ejecutados: Layer 2 20 suites / 303 PASS / 0 FAIL; suite completa 121 / 1.089 PASS / 0 FAIL (run 47828192214); ciclo Runtime no acreditado | Apertura, venta, pago, movimientos, Ticket X, Cierre Z manual y conciliación por medio en Wix Runtime |
| Issue #416 | Pendiente | Relectura CMS actual, trazabilidad de origen, resolución auditable y read-back |
| SharePoint | Tests contractuales y conductuales offline PASS en main tras merge #1012: creación de carpeta, upload, conflicto y read-back SHA-256; escritura real no acreditada | Permiso Graph write efectivo, upload real, metadatos, read-back y checksum contra tenant autorizado |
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
