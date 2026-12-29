# CHAT-HANDOFF — continuidad Marian Madrid

**Corte revalidado:** 2026-12-29. STATE-NOW es la única fuente del estado operativo global.

## Objetivo activo
Mantener la integración Git consolidada y preparar la aceptación Runtime/tenant sin activar efectos externos no autorizados. RELEASE sigue NO-GO.

## Último SHA
- Repo: `nachoortegazgz/marianmadridz`, rama `main`.
- HEAD: `ebf7b2aead098c819e2ccd3568abf7b89ffedacc` (merge PR #2195, test-only).
- Baseline funcional: `70fe0d735d1fdcd938df27f3b98d7be9ffdf2ba7`; commits posteriores documentales y prueba contractual #2195.
- Única PR abierta funcional: #2176 Draft, head `60e05042e12c06a80344d42d669a009b608e2d54`, base SHA antigua `ae13d30033ad1a02d01d34c7ac7cef2b3ae27763`, `mergeable=false`. No fusionar ni activar: job horario y writer de recuperación TPV requieren autorización específica.
- PR #2197 cerrada sin merge por quedar supersedida por actualización de main.

## Trabajo realizado
- PR2/PR3, Bizum, cierres Z, reader físico, CSV y paginación integrados; ver auditorías desde [INDEX](INDEX.md).
- #2177 retiró JSDoc huérfano y lenguaje de tests residual; #2173 corrigió reader físico/fixture.
- #2182 mantiene SharePoint default-off/fail-closed. #2195 añade aserciones de origen de cierres Z y exclusión de HistoricoCierresZ sin activar Graph.
- Añadida auditoría con el inventario de las 30 issues abiertas y clasificación de pendientes.

## Evidencias
- PR #2195: Backend offline quality gates SUCCESS (`52473166140`) y Wix platform guards SUCCESS (`52473165997`) en su head; post-merge Wix guards SUCCESS (`52473382268`), Backend quality gates SUCCESS (`52473382271`) en main HEAD.
- PR #2176: Backend y Wix guards SUCCESS en su head, pero la rama está desactualizada y no es mergeable.
- Branch API devuelve `protected=false`; issue #210 abierta.
- PR documental de inventario: checks de documentación y backend deben ejecutarse sobre su head final; no reutilizar checks de otros SHA.
- No se ejecutó Wix Runtime, E2E, tenant, CMS, pagos, SharePoint, jobs ni publicación en esta intervención.

## Tareas pendientes
- Resolver los 30 issues abiertos según su criterio; inventario completo en [auditoría de cierre e inventario vivo](audits/2026-12-29-project-closeout-review.md).
- Esperar y corregir los checks de PR documental de inventario; solo integrar si Backend offline y Documentation quality SUCCESS en el SHA final, base actualizada y mergeable clean.
- Mantener #2176 Draft hasta autorización específica para job/cron y escrituras TPV.

## Bloqueos
- RELEASE NO-GO: Runtime/E2E, Wix Editor, roles efectivos, caja tras recuento físico, F1/F2/Cart V2, conciliación TPV y hardware no aceptados.
- No se ha aplicado protección de rama; requiere intervención del propietario/admin.
- No se ha demostrado sincronización Git→Wix Editor ni lectura autenticada completa del tenant.

## Restricciones
- No activar pagos/capturas, notificaciones, automatizaciones, jobs, Graph writers, cambios ACL/secrets, remisiones AEAT ni publicación.
- AEAT/Veri*Factu fuera del MVP; mantener TEST_EXTERNAL y producción fiscal bloqueada.
- No purgar hooks, validadores, helpers con consumidores ni evidencia histórica por similitud de nombre.

## Siguiente acción
1. Reconsultar Backend offline quality gates y Documentation quality de PR documental de inventario sobre el SHA final.
2. Si fallan, corregir la causa, repetir los workflows sobre el nuevo SHA y revisar diff.
3. Mantener #2176 Draft y continuar aceptación Runtime/tenant solo con gates autorizados.
