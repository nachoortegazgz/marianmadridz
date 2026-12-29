# CHAT-HANDOFF — continuidad Marian Madrid

**Corte revalidado:** 2026-12-29. STATE-NOW es la única fuente del estado operativo global.

## Baseline GitHub
- Repo: `nachoortegazgz/marianmadridz`, rama `main`.
- HEAD: `ebf7b2aead098c819e2ccd3568abf7b89ffedacc` (merge PR #2195, test-only).
- Baseline funcional: `70fe0d735d1fdcd938df27f3b98d7be9ffdf2ba7`; commits posteriores documentales y prueba contractual #2195.
- PR #2195 integrada: Backend offline quality gates SUCCESS (`52473166140`) y Wix platform guards SUCCESS (`52473165997`) en su head; post-merge Wix guards SUCCESS (`52473382268`), Backend run `52473382271` IN_PROGRESS en última consulta.
- Única PR abierta funcional: #2176 Draft, head `60e05042e12c06a80344d42d669a009b608e2d54`, base SHA antigua `ae13d30033ad1a02d01d34c7ac7cef2b3ae27763`, `mergeable=false`. No fusionar ni activar: job horario y writer de recuperación TPV requieren autorización específica.
- PR #2197 cerrada sin merge por quedar supersedida por actualización de main.
- Branch API devuelve `protected=false`; issue #210 abierta.

## Integrado / limpiado
- PR2/PR3, Bizum, cierres Z, reader físico, CSV y paginación integrados; ver auditorías desde [INDEX](INDEX.md).
- #2177 retiró JSDoc huérfano y lenguaje de tests residual; #2173 corrigió reader físico/fixture.
- #2182 mantiene SharePoint default-off/fail-closed. #2195 añade aserciones de origen de cierres Z y exclusión de HistoricoCierresZ sin activar Graph.
- No se ha probado más código muerto para purga segura. Conservar hooks, validadores, helpers con consumidores y evidencia histórica.

## Issues y release
- 30 issues abiertas; inventario y criterio de cada una en [auditoría de cierre e inventario vivo](audits/2026-12-29-project-closeout-review.md).
- RELEASE NO-GO: Runtime/E2E, Wix Editor, roles efectivos, caja tras recuento físico, F1/F2/Cart V2, conciliación TPV y hardware no aceptados.
- No activar pagos/capturas, notificaciones, automatizaciones, jobs, Graph writers, cambios ACL/secrets, remisiones AEAT ni publicación.

## Siguiente acción
1. Reconsultar el resultado de Backend offline quality gates run `52473382271` sobre main HEAD.
2. Mantener #2176 Draft hasta autorización explícita del job y escrituras TPV.
3. Continuar aceptación Runtime/tenant por gates; no cerrar issues sin evidencia del criterio.
