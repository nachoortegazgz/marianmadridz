# CHAT-HANDOFF — continuidad entre sesiones

**Propósito:** conservar el punto de reentrada de la última sesión sin duplicar el estado global.  
**Autoridad:** [STATE-NOW](STATE-NOW.md) gobierna el estado del proyecto; [AGENTE](../AGENTE.md), el contrato operativo y el algoritmo gobiernan instrucciones y permisos. Este handoff es una nota de transferencia que debe revalidarse.

## Objetivo activo
Consolidar gobierno IA y documentación maestra, exclusivamente documental.

## Último SHA
Baseline F0 revalidado: `main@70fe0d735d1fdcd938df27f3b98d7be9ffdf2ba7`. PR #2174 integrada; continuidad posterior en PR #2187.

## Trabajo realizado
Auditoría de autoridad, fuentes canónicas, algoritmo F0–F12, autocorrección, estado, prompting, navegación y validación automatizada. PR #2174 integrada mediante squash; PR #2182 mantiene SharePoint default-off; PR #2185 integra proyección Z sanitizada; PR #2173 integra lector físico TPV. PR #2184/#2186/#2183 cerradas sin merge; PR #2176 permanece Draft.

## Evidencias
- Main merge SHA `70fe0d735d1fdcd938df27f3b98d7be9ffdf2ba7`: Wix platform guards SUCCESS run `52471013947`; Documentation quality SUCCESS run `52471014025`; Backend offline quality gates SUCCESS run `52471013933`.
- PR #2187 mantiene pendiente la actualización post-merge; consultar su head SHA y checks en vivo antes de integrarla.
- No se ejecutaron npm local, Wix Runtime, tenant, E2E, CMS, pagos, SharePoint ni AEAT.

## Tareas pendientes
Completar checks de PR #2187 sobre su SHA final y fusionar solo con rama actualizada y mergeable_state=clean.

## Bloqueos
La aceptación Runtime/E2E de Wix sigue pendiente; PR #2176 Draft es funcional y requiere autorización para jobs financieros.

## Restricciones
No modificar código funcional, lógica de negocio, Wix, CMS, pagos, reservas, AEAT, SharePoint, secretos, permisos ni configuración externa. No publicar ni desplegar.

## Siguiente acción
Verificar PR #2187 y cerrar la transferencia con SHA, CI y estado post-merge.

## Plantilla de actualización
- Fecha/hora y agente/sesión:
- Objetivo y criterio observable:
- Último SHA comprobado y rama:
- PR/issues y estado vivo:
- Trabajo realizado:
- Evidencias (comando/run, SHA, entorno, resultado):
- Pendientes (EJECUTADO/VERIFICADO/CORRECTO/PARCIAL/PENDIENTE/BLOQUEADO):
- Bloqueos demostrados y condición de desbloqueo:
- Restricciones/gates:
- Hipótesis e intentos:
- Siguiente acción ejecutable:

## Reglas
1. Mantener una sola entrada vigente; no convertir el handoff en diario cronológico.
2. No copiar el dossier ni la cronología de STATE-NOW.
3. No incluir secretos, tokens, PII ni payloads sensibles.
4. Revalidar SHA, PR, checks, permisos y estado externo antes de continuar.
5. No reiniciar tareas completadas ni repetir intentos sin nueva evidencia o cambio sustancial de estrategia.
