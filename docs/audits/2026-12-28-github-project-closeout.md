> **SNAPSHOT HISTÓRICO — 2026-12-28:** sus SHA, PR, issue count, checks y estados de runner/cron no son vigentes. PR #2223 retiró después el gate global SharePoint; no asumir que el cron es no-op. Consultar [STATE-NOW](../STATE-NOW.md) y [Integraciones — alcance y vigencia](../integraciones/README.md) antes de cualquier acción.

# Auditoría de consolidación GitHub — 2026-12-28 (corte post-merge)

## Alcance y método

Lectura directa de GitHub REST mediante la conexión autorizada: repositorio, rama principal, PR abiertas/todas, issues abiertas, workflow runs recientes y documentos vigentes. Se revisaron los hilos y resúmenes de conversaciones del proyecto disponibles en el contexto de esta sesión y se contrastaron con el código/documentación. No se dispuso del texto íntegro de todos los chats del proyecto; por tanto, no se afirma una revisión exhaustiva de conversaciones no visibles. No se modificaron datos Wix, SharePoint, Entra ID, Power Automate, secretos, permisos, automatizaciones ni publicación.

## Estado confirmado

- Repositorio: `nachoortegazgz/marianmadridz`, rama por defecto `main`.
- HEAD de código verificado en el corte post-merge: `1cf909fc000bcbaabcedd142e106c5a5c6aec321`; la actualización documental final se integró después mediante PR #2091.
- PR abiertas: 0. Issues abiertas: 32.
- PR #2088 integrada mediante merge commit `1cf909fc000bcbaabcedd142e106c5a5c6aec321`; restaura el gate fail-closed de escrituras SharePoint del dominio manual `executionTraces`.
- PR #2084 fue integrada previamente y retiró el latch; el cambio de seguridad quedó revertido por #2088. La configuración vigente vuelve a ser `EXECUTION_TRACES_SYNC_ENABLED=false`.
- PR #2083 integrada en `22a2a3e7b94d118db0504195522afd9fbbb87f50`, reconciliando Wix Published, runner/cron general y snapshots históricos.
- PR #2081 integrada en `2aab58966ac519ff6546f854cf2915295eafb1d2`; PR #2080 integrada en `79307571d0de80cfab58c9a878c64854d3a17460`.
- PR #2082, #2085–#2090 cerradas sin merge por sustitución/duplicidad; el estado integrado se determina por `main`, no por ramas cerradas.
- `main` informa `protected=false`; la lectura administrativa de branch protection devolvió HTTP 403. Issue #210 permanece abierta.

## CI post-merge sobre el HEAD final

- Backend offline quality gates: SUCCESS, run [52379097578](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52379097578).
- Wix platform guards: SUCCESS, run [52379097546](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52379097546).
- Documentation quality: SUCCESS, run [52379097558](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52379097558).
- Estos checks verifican código y documentación; no acreditan publicación del nuevo HEAD en Wix, aceptación Runtime ni permisos Graph de escritura.

## Revisión de seguridad SharePoint

- PR #2084 retiró temporalmente `EXECUTION_TRACES_SYNC_ENABLED`, dejando el writer manual manager-only ejecutable sin demostrar grant `Sites.Selected: write`, ACL efectiva, despliegue Wix Runtime ni upload/read-back SHA-256.
- PR #2088 restauró `EXECUTION_TRACES_SYNC_ENABLED=false` y el guard en `runSharePointSync` para cualquier llamada donde `domains.includes("executionTraces")`, también si se mezcla con otros dominios.
- El dry-run sigue permitido; la ejecución real devuelve `SKIPPED` por defecto. Los tests inyectan el override únicamente para probar la proyección; se comprueban cero consultas/uploads en los casos bloqueados.
- `executionTraces` no se añade a defaults ni cron. No se ejecutó el WebMethod writer ni upload Graph en esta revisión.
- El runner general y su cron horario permanecen habilitados en código desde PR #2074. Esto no demuestra que el código esté sincronizado con Wix ni que se haya ejecutado en Runtime.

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
