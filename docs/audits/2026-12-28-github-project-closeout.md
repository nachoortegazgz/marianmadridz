# Auditoría de consolidación GitHub — 2026-12-28 (corte preintegración PR #2088)

## Alcance y método

Lectura directa de GitHub REST mediante la conexión autorizada: repositorio, rama principal, PR abiertas/todas, issues abiertas, workflow runs recientes, árbol del repositorio y documentos vigentes. No se modificaron datos Wix, SharePoint, Entra ID, Power Automate, secretos, permisos, automatizaciones ni publicación.

## Estado confirmado — actualización 21:20 Europe/Madrid

- Repositorio: `nachoortegazgz/marianmadridz`, público y no archivado.
- Rama por defecto: `main`.
- HEAD vigente al corte: `f9be93fb9e0bd7c13d1571808f9165ae94eb110a` (`docs(state): supersede historical SharePoint latch references`).
- PR abierta: 1 (#2088, restauración del gate fail-closed de executionTraces con actualización documental). PR #2085, #2086, #2087 y #2089 cerradas sin merge por sustitución/obsolescencia.
- Issues abiertas: 32 (consulta paginada de la colección de issues; se excluyen PR por su campo `pull_request`).
- PR #2084 integrada en HEAD `3158c10912a22e2d4abc7c25fafbbdb9a42408c4`.
- PR #2083 integrada en `22a2a3e7b94d118db0504195522afd9fbbb87f50`.
- PR #2081 integrada en `2aab58966ac519ff6546f854cf2915295eafb1d2`.
- PR #2082 cerrada sin merge; no incorporar su estado como código vigente.
- PR #2080 integrada en `79307571d0de80cfab58c9a878c64854d3a17460`.
- Hay otras PR cerradas como duplicadas/sustituidas; el estado individual se conserva en GitHub.

## CI sobre HEAD y PR actual

- HEAD `f9be93fb9e0bd7c13d1571808f9165ae94eb110a`: Markdown local links SUCCESS; Backend quality gates IN_PROGRESS en la última lectura.
- PR #2088 head vigente `10f18ee9e7c094d6aae8931e18f558f449688b8b`: Markdown local links SUCCESS, platform-guards SUCCESS y Backend quality gates IN_PROGRESS al corte. No fusionar hasta SUCCESS de todos los checks y base actualizada.
- Los checks PR de #2084 sobre head `3b334c906438d58dc11840eefffe44b3632ed805`: Backend offline quality gates SUCCESS y Wix platform guards SUCCESS.
- El check del head PR no sustituye la verificación post-merge del SHA final. Debe conservarse el estado de run post-merge.

## Revisión del último cambio SharePoint

- PR #2084 eliminó el latch fail-closed y dejó el writer manual manager-only ejecutable en el código de `main`; no hay evidencia de despliegue Wix ni ejecución Graph Runtime. PR #2088 restaura `EXECUTION_TRACES_SYNC_ENABLED=false` y aplica el guard a cualquier llamada donde `domains.includes("executionTraces")`, también en mezclas con otros dominios. La prueba mixta verifica cero consultas/uploads. El fix aún no está integrado.

PR #2084 retira `EXECUTION_TRACES_SYNC_ENABLED` y la rama `SKIPPED` para el dominio manual `executionTraces`. Su descripción afirma que el writer sigue manual, protegido por `requireTpvMarianManager`, fuera del cron y de los dominios de negocio por defecto. El diff elimina la configuración y las referencias en pruebas.

La eliminación del latch no equivale a habilitar sincronización automática ni a certificar Graph. Deben seguir verificándose el call graph, el control de autorización, la allowlist de campos, el destino canónico y los gates independientes. No se ha ejecutado upload/read-back desde Wix ni se ha probado Runtime sobre este SHA.

## Incidencias abiertas representativas

La colección devolvió 32 issues abiertas. Entre las de prioridad/impacto más relevantes:
- #1640 backlog de correcciones MVP comercial; RELEASE NO-GO.
- #1792 rectificaciones AEAT y Runtime del calendario simple.
- #1918 clasificación del cobro offline de saldo de reserva.
- #1931 auditoría de versiones fijadas del Wix JavaScript SDK V2.
- #173 ACL y upload/read-back Graph de anotaciones QA.
- #520 contención/auditoría de automatizaciones Wix.
- #210 protección de `main` y checks obligatorios.
- #1212 entorno no productivo de checkout Wix Bookings.
- #1210 lifecycle nativo F2 tras pago F1.
- #1204 expiración Cart V2 y pago tardío.
- #525 serialización/CAS de CajaActual; #523 cancelaciones Bookings; #522 flags de pago; #441 webhook POS; #416 compensaciones fiscales; #415 CMS fiscal; #290 claims atómicos de webhooks.

No se cerraron issues automáticamente: los títulos y cuerpos evidencian aceptación pendiente de Runtime, tenant, seguridad, pagos o controles. El cierre administrativo sin evidencia sería incorrecto.

## Protección de rama

La lectura de `GET /branches/main/protection` devolvió HTTP 403 `Resource not accessible by integration`. Por tanto, este corte no acredita el estado de protección/ruleset. Issue #210 sigue abierta y debe considerarse pendiente hasta obtener lectura administrativa válida y confirmar required checks, PR obligatoria y bloqueo de force-push/borrado.

## Coherencia documental

- `docs/STATE-NOW.md` es la autoridad para estado vigente.
- `docs/DEPLOYMENT-PENDING-CHECKLIST.md` está expresamente supersedida como checklist operativa; su cuerpo es histórico y no debe ejecutarse.
- `docs/INDEX.md` mantiene los enlaces a estado, auditorías y documentación histórica.
- Esta auditoría registra el corte GitHub; no reemplaza contratos de aceptación ni evidencias de tenant.

## Decisión

**Consolidación GitHub parcial: PR abiertas = 1 (#2088); repositorio no cerrado como proyecto. RELEASE = NO-GO.**

Criterios todavía no satisfechos:
1. Resolver o aceptar formalmente las 32 issues abiertas con evidencia y responsables.
2. Obtener protección efectiva de `main` y required checks.
3. Obtener SUCCESS del SHA final de PR #2088, integrar solo con base actualizada y checks verdes, y verificar CI post-merge sobre el nuevo HEAD.
4. Completar Preview/Runtime/E2E autorizado de Wix para reservas, TPV, roles, pagos, webhooks y reconciliaciones.
5. Validar app-only Graph `Sites.Selected`, ACL efectiva, upload/read-back y SHA-256 sin abrir escritores productivos.
6. Completar validación fiscal oficial AEAT/VeriFactu; no confundir XML/XSD offline con conformidad.
7. Reconciliar SDK Wix fijado vs publisher mediante changelogs y lockfile reproducible (#1931).
8. Actualizar/archivar documentos históricos obsoletos sin perder trazabilidad.

No se ha publicado Wix, ni activado Power Automate, Graph writer, AEAT, cobros, notificaciones o tareas programadas.
