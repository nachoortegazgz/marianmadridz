# CHAT-HANDOFF — continuidad Marian Madrid

**Corte revalidado:** 2026-12-29 08:30 Europe/Madrid. La única fuente de estado global es [STATE-NOW](STATE-NOW.md); este handoff indica el punto de reentrada.

## Baseline
- Repo: `nachoortegazgz/marianmadridz`, rama `main`.
- HEAD observado: `bbbf5ea0d7b1efb96b62668183b941228b20907a`.
- Último commit: documental; el HEAD no implica despliegue Wix.
- PR abiertas: #2176 Draft, head `60e05042e12c06a80344d42d669a009b608e2d54`, base obsoleta `ae13d30033ad1a02d01d34c7ac7cef2b3ae27763`, `mergeable=false`. Backend y Wix guards SUCCESS en ese SHA; no fusionar porque añade job horario y escrituras automáticas TPV que requieren autorización específica.
- Main CI: Documentation quality SUCCESS run `52472982359`; Backend offline quality gates SUCCESS run `52472982326`; Wix platform guards push no observado para este HEAD. Reconsultar antes de declarar verde.
- Branch API: `protected=false`; issue #210 abierta.

## Integrado / limpiado
- PR2/PR3 y lectores/cierres/Bizum/exportaciones integrados en main; ver auditorías vinculadas desde [INDEX](INDEX.md).
- #2177 retiró JSDoc huérfano y lenguaje de tests residual tras #2168; #2173 corrigió el reader físico y su fixture.
- #2182 restableció SharePoint default-off/fail-closed. No activar writers.
- No se identificó otra eliminación segura de código muerto; no purgar hooks, validadores, helpers con consumidores ni evidencia histórica.

## Issues
30 issues abiertas; inventario y clasificación completos en la cabecera de [STATE-NOW](STATE-NOW.md). No cerrar las que esperan Runtime/tenant/seguridad/conciliación ni el backlog maestro #1640 por CI offline.

## Límites / no autorizaciones
- RELEASE NO-GO. No hay prueba Runtime/E2E ni sincronización Git→Wix demostrada en este corte.
- No modificar Wix, publicar, activar jobs/cron, writers Graph, cobros/capturas, notificaciones, datos productivos, permisos/ACL, secretos ni AEAT.
- #2176 exige autorización expresa para entorno, datos PRUEBA y gate de ejecución antes de actualizar/mergear.

## Siguiente acción
1. Backend offline quality gates terminó SUCCESS en main HEAD `bbbf5ea0d7b1efb96b62668183b941228b20907a` (run `52472982326`). Documentation quality SUCCESS (`52472982359`). Wix platform guards push no observado para este HEAD.
2. PR documental de esta actualización: comprobar checks de su SHA final, sincronización con main y mergeability antes de integrar.
3. Mantener #2176 en Draft y los 30 issues abiertos hasta demostrar su criterio real o resolver sus gates autorizados.

