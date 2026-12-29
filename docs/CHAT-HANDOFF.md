# CHAT-HANDOFF — continuidad entre sesiones

**Propósito:** conservar el punto de reentrada de la última sesión sin duplicar el estado global.  
**Autoridad:** [STATE-NOW](STATE-NOW.md) gobierna el estado del proyecto; [AGENTE](../AGENTE.md), el contrato operativo y el algoritmo gobiernan instrucciones y permisos. Este handoff es una nota de transferencia que debe revalidarse.

## Objetivo activo
Consolidar gobierno IA y documentación maestra, exclusivamente documental.

## Último SHA
Baseline F0 revalidado: `main@6a09dd011b885b74fd5fa24c4acaae7799429be1`. Rama de trabajo: `docs/ai-governance-consolidation-20261229-r2`.

## Trabajo realizado
Auditoría de autoridad, fuentes canónicas, algoritmo F0–F12, autocorrección, estado, prompting, navegación y validación automatizada. PR #2182 integrada (SharePoint default-off); PR #2173 integrada (lector TPV); PR #2174 es esta consolidación. PR #2184 propone 30 eliminaciones históricas y tiene comentario de retención; PR #2179 cerrada sin merge; PR #2183 actualiza auditoría.

## Evidencias
- Main F0 `6a09dd011b885b74fd5fa24c4acaae7799429be1`: Wix platform guards SUCCESS run `52469610990`; Documentation quality SUCCESS run `52469611031`; Backend offline quality gates SUCCESS run `52469611106`.
- En el último SHA observado de PR #2174 `ef69e67e008fcf7f34046b252fd20432ff251a9f`: Documentation quality SUCCESS run `52470252311`; Wix platform guards SUCCESS run `52470252251`; Backend offline quality gates IN_PROGRESS run `52470252394`.
- No se ejecutaron npm local, Wix Runtime, tenant, E2E, CMS, pagos, SharePoint ni AEAT.

## Tareas pendientes
Revisar el diff, ejecutar el validador documental, enlaces Markdown y CI sobre el SHA final; actualizar estado y handoff tras integración.

## Bloqueos
PR #2184 contiene eliminaciones históricas contrarias a la retención solicitada; no integrar sin corregir. PR #2176 y #2185 son funcionales y quedan fuera de alcance.

## Restricciones
No modificar código funcional, lógica de negocio, Wix, CMS, pagos, reservas, AEAT, SharePoint, secretos, permisos ni configuración externa. No publicar ni desplegar.

## Siguiente acción
Crear la PR documental desde el HEAD F0, validar el SHA final y aplicar el gate permanente de merge solo si se cumplen todas sus condiciones.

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
