# CHAT-HANDOFF — continuidad entre sesiones

**Propósito:** conservar el punto de reentrada de la última sesión sin duplicar el estado global.  
**Autoridad:** [STATE-NOW](STATE-NOW.md) gobierna el estado del proyecto; [AGENTE](../AGENTE.md), el contrato operativo y el algoritmo gobiernan instrucciones y permisos. Este handoff debe revalidarse.

## Objetivo activo
Cerrar la actualización post-merge de estado y auditorías, sin extender el alcance a Wix Runtime ni a cambios funcionales.

## Último SHA
Baseline F0 revalidado: `main@70fe0d735d1fdcd938df27f3b98d7be9ffdf2ba7`. PR #2174 integrada mediante squash.

## Trabajo realizado
PR #2174 integrada: gobierno del agente, contrato operativo, algoritmo F0–F12, antibucle, contexto, prompting, política documental, handoff, índice, validador y test node:test. Se conservaron documentos históricos. PR #2184 y #2186 cerradas sin merge; PR #2183 cerrada y supersedida por #2187.

## Evidencias
- Main merge SHA `70fe0d735d1fdcd938df27f3b98d7be9ffdf2ba7`: Documentation quality SUCCESS run `52471014025`; Wix platform guards SUCCESS run `52471013947`; Backend offline quality gates SUCCESS run `52471013933`.
- El diff integrado de PR #2174 fue exclusivamente documental, workflow de calidad, validador y test documental; sin cambios funcionales ni eliminaciones históricas.
- GET `/branches/main/protection` devuelve 403 desde esta integración; la configuración de branch protection no pudo confirmarse. Los checks observados sí terminaron SUCCESS.
- No se ejecutó Wix Runtime, E2E, tenant, CMS, pagos, SharePoint, jobs ni publicación como parte de esta consolidación.

## Tareas pendientes
Completar checks de PR #2192 sobre su head SHA final y fusionar solo si está actualizada con main, mergeable_state=clean y checks requeridos SUCCESS. Mantener PR #2176 Draft; PR #2188/#2189/#2190 cerradas sin merge y SharePoint writer default-off.

## Bloqueos
La aceptación comercial Runtime/E2E de reservas, TPV y caja sigue pendiente fuera del alcance documental. El gate de branch protection no es legible desde esta conexión (HTTP 403); solo un propietario/admin puede confirmarlo.

## Restricciones
No modificar código funcional, lógica de negocio, Wix, CMS, pagos, reservas, AEAT, SharePoint, secretos, permisos ni configuración externa. No publicar ni desplegar.

## Siguiente acción
Revalidar PR #2187 y el main HEAD en vivo; completar la integración documental post-merge.

## Plantilla de actualización
- Fecha/hora y agente/sesión:
- Objetivo y criterio observable:
- Último SHA comprobado y rama:
- PR/issues y estado vivo:
- Trabajo realizado:
- Evidencias (comando/run, SHA, entorno, resultado):
- Pendientes (EJECUTADO/VERIFICADO/CORRECTO/PARCIAL/PENDIENTE/BLOQUEADO):
- Bloqueos demostrados:
- Siguiente acción:
