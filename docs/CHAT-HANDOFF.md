# CHAT-HANDOFF — continuidad entre sesiones

**Propósito:** punto de reentrada breve. El estado global reside únicamente en [STATE-NOW](STATE-NOW.md).
**Autoridad:** [AGENTE](../AGENTE.md), [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) y algoritmo F0–F12.

## Objetivo activo
Consolidar el proyecto desde el último main, completar correcciones verificables y mantener separados CI, Runtime y release.

## Último SHA
`main@bbbf5ea0d7b1efb96b62668183b941228b20907a`. PR #2192 integrada. PR #2196 actualiza este handoff y el estado operativo.

## Trabajo realizado
- Revalidado main, PRs e issues: una PR abierta (#2176, Draft/dirty) y 30 issues abiertas.
- Actualizados STATE-NOW, CHAT-HANDOFF y AI-CONTEXT para retirar baselines duplicados y estados obsoletos.
- No se ejecutaron escrituras Wix CMS, pagos, reservas, SharePoint Graph, ACL, jobs ni publicación.

## Evidencias
- Main post-PR #2192: Documentation quality SUCCESS (run `52472982359`); Backend offline quality gates SUCCESS (run `52472982326`).
- PR #2196: Documentation quality FALLÓ por contrato de encabezados del handoff; corregido en esta revisión. Backend offline quality gates sigue en ejecución al último sondeo.
- Branch protection devuelve 403 desde la integración; rulesets consultados sin resultados. No se acredita protección efectiva de main.
- Wix Runtime/E2E, SharePoint Graph upload/read-back y sincronización manual de embeds no ejecutados en esta intervención.

## Tareas pendientes
1. Reejecutar Documentation quality y terminar Backend offline quality gates sobre el SHA actualizado de PR #2196.
2. Revisar #2176: rama desactualizada, Draft y conflictos; no activar cron ni recuperación financiera hasta validar contrato, pruebas y autorización específica.
3. Resolver protección de main con permisos de propietario.
4. Abordar issues P0/P1 con correcciones acotadas y evidencia; mantener abiertas las que requieren Runtime.
5. Validar Sites.Selected, ACL y upload/read-back SHA-256 en Wix Runtime para SharePoint.
6. Completar aceptación Runtime/E2E y sincronización Wix Editor antes de cambiar RELEASE de NO-GO.

## Restricciones
- Test Site `?rc=test-site` comparte CMS LIVE.
- No cobros/capturas reales, reservas de prueba, notificaciones, automatizaciones, jobs financieros, uploads Graph, purgas CMS ni publicación sin gates.
- AEAT sigue en `TEST_EXTERNAL`; writers fiscales deshabilitados y producción no aprobada.
- No secretos ni PII en logs, commits o artefactos.

## Bloqueos
- Branch protection no acreditada; acceso de lectura devuelve 403.
- Runtime Wix y E2E no ejecutados; el Test Site comparte CMS LIVE.
- SharePoint Graph upload/read-back y ACL no acreditados; gate global activo en el código actual.
- AEAT aislada, sin cambios.

## Siguiente acción
Completar CI de PR #2196, fusionar solo con checks aplicables SUCCESS y rama actualizada; después revalidar main y continuar con el primer P0/P1 implementable sin Runtime externo.
