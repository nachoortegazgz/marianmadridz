# Release readiness — Marian Madrid

**Estado vivo y fuente de evidencia:** [STATE-NOW](STATE-NOW.md).  
**Guía consultiva:** [AI-CONTEXT](AI-CONTEXT.md).  
**Veredicto al corte 2026-12-07:** **NO-GO comercial**.

Este documento define únicamente los gates de aceptación. No replica SHA, runs, snapshots CMS ni listas extensas de tareas; esos datos pertenecen a STATE-NOW.

## Matriz de aceptación

| Dominio | Estado | Criterio de aceptación |
|---|---|---|
| Código / CI offline | Main tras merge #1028: [run 47835656086](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47835656086), 122 suites / 1.096 PASS / 0 FAIL; Layer 1 40/541, Layer 2 21/278; SDK, ESLint y npm audit SUCCESS; Gitleaks [47835655491](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47835655491) SUCCESS | Mantener gates offline verdes en cada SHA de código nuevo |
| Smoke web pública | Workflow disponible; ejecución del último corte no acreditada | HTTPS, allowlist, navegación read-only, sin login, storage state ni operaciones |
| Wix Runtime autenticado | Runner publicado disponible; ejecución no comprobada y sincronización de main al sitio publicado no acreditada | Modo read-only autenticado, después operaciones de prueba sintéticas autorizadas, con respuesta y read-back |
| Bookings V2 | Tests offline ejecutados: Layer 1 40 suites / 541 PASS / 0 FAIL (run 47835656086); Runtime E2E no acreditado | Reserva simple y dual, gap, cancelación/reprogramación, idempotencia y conciliación en Wix Runtime |
| TPV / caja | Tests offline ejecutados: Layer 2 21 suites / 278 PASS / 0 FAIL; suite completa 122 / 1.096 PASS / 0 FAIL (run 47835656086); ciclo Runtime no acreditado | Apertura, venta, pago, movimientos, Ticket X, Cierre Z manual y conciliación por medio en Wix Runtime |
| Issue #416 | Core, contratos y writer probados offline contra CMS mock; CI main SUCCESS. Runtime/CMS real no ejecutados | Snapshot CMS read-only del 2026-12-07 capturado; refrescar antes de la acción, correlacionar orígenes, verificar deployment SHA en el sitio publicado y autorizar reconciliación Runtime |
| SharePoint | Tests contractuales y conductuales offline PASS en main tras merge #1012 y repetidos en #1016: creación de carpeta, upload, conflicto y read-back SHA-256; escritura real no acreditada | Permiso Graph write efectivo, upload real, metadatos, read-back y checksum contra tenant autorizado |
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
