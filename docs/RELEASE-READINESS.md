# Release readiness — Marian Madrid

**Estado vivo y fuente de evidencia:** [STATE-NOW](STATE-NOW.md).  
**Guía consultiva:** [AI-CONTEXT](AI-CONTEXT.md).  
**Veredicto al corte 2026-12-08:** **NO-GO comercial**.

Este documento define los gates de aceptación. No replica inventarios CMS ni métricas antiguas: los SHA, runs y resultados vigentes pertenecen a STATE-NOW.

## Matriz de aceptación

| Dominio | Estado al corte | Criterio de aceptación |
|---|---|---|
| Código / CI offline | PR #1036 integrada en main. Checks previos al merge verdes sobre el HEAD exacto de la rama. Backend quality gates del merge commit SUCCESS: 123 suites / 1.101 PASS / 0 FAIL; tres verificadores SDK y ESLint SUCCESS. Gitleaks full-history SUCCESS. | Consultar el resultado final del run de merge y mantener los gates requeridos verdes sobre el SHA de main vigente. |
| Smoke web pública | Runbook disponible; ejecución no acreditada en esta intervención. | HTTPS, allowlist, navegación read-only, sin login, storage state ni operaciones. |
| Wix Runtime autenticado | Runner publicado disponible; ejecución y sincronización de main al sitio no acreditadas. | Modo read-only autenticado y después pruebas sintéticas autorizadas, con respuesta y read-back. |
| Bookings V2 | Correcciones integradas; E2E Runtime no acreditado. | Reserva simple y dual, gap, cancelación/reprogramación, idempotencia y conciliación en Wix Runtime. |
| TPV / caja | Correcciones integradas; ciclo Runtime no acreditado. | Apertura, venta, pago, movimientos, Ticket X, Cierre Z manual y conciliación por medio en Wix Runtime. |
| Fiscal / SIF / Veri*Factu | No aceptado como productivo; configuración SIF no sembrada en esta intervención. | Contrato legal vigente, configuración real del emisor, pruebas oficiales y validación profesional. |
| SharePoint | Código y pruebas offline no equivalen a escritura real; permisos site-specific y E2E no acreditados. | Permiso Graph write efectivo, upload real, metadatos, read-back y checksum contra tenant autorizado. |
| Hardware | No comprobado. | Impresora, cajón y terminal físico probados en el entorno previsto. |
| Aceptación operativa | Pendiente. | Aprobación explícita del propietario tras cerrar los gates aplicables. |

## Reglas de decisión

- CI PASS acredita únicamente los checks ejecutados en el SHA indicado.
- El smoke público no acredita backend autenticado, identidad, CMS ni persistencia.
- La ausencia de Wix Preview no se considera fallo ni requisito alternativo.
- No declarar Runtime PASS con mocks, análisis estático, lint o CI offline.
- No declarar conformidad fiscal por disponer de una bandera, módulo aislado o cálculo interno.
- No declarar GO comercial hasta cerrar los gates técnicos, operativos, fiscales y de hardware aplicables.

**Decisión vigente: NO-GO comercial.**
