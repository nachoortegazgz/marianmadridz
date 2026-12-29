# CHAT-HANDOFF — reentrada consolidada

**Estado vigente:** [STATE-NOW](STATE-NOW.md). Este documento solo indica el siguiente punto de trabajo.

## Baseline

- Repo: `nachoortegazgz/marianmadridz`
- `main@bbbf5ea0d7b1efb96b62668183b941228b20907a`
- PR #2192 integrada. Documentation quality SUCCESS; Backend offline quality gates todavía IN_PROGRESS al corte. Wix platform guards no observados para este SHA.
- PR abierta: #2176 Draft y dirty contra la base actual. No integrar sin rebase, revisión del job TPV y autorización específica.
- 30 issues abiertas; consultar GitHub en vivo. No cerrar aceptación Runtime sin evidencia del tenant.

## Trabajo de esta consolidación

- Revalidado main, PRs e issues.
- Detectado que el estado superior de STATE-NOW y este handoff seguían en el baseline anterior a PR #2192; se actualizan para eliminar esa contradicción.
- No se ejecutaron escrituras Wix CMS, pagos, reservas, SharePoint Graph, cambios ACL, jobs ni publicación.
- No se afirma aceptación Runtime ni cierre de release.

## Bloqueos verificables

- Branch protection no legible desde la integración (403); rulesets devuelve lista vacía.
- Wix Test Site comparte CMS LIVE; Runtime/E2E de caja, reservas, roles, checkout y conciliación pendientes.
- SharePoint writer conserva gate global en el código actual; falta demostrar Sites.Selected, ACL y upload/read-back SHA-256 desde Wix.
- AEAT sigue aislada; no tocar sus módulos ni habilitar escrituras.

## Próxima acción

Terminar CI del SHA actual; revisar/rebasar #2176 sin activar el job; después abordar #210 y las incidencias P0/P1 con cambios pequeños, pruebas offline y aceptación Runtime separada.

