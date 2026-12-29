# CHAT-HANDOFF — continuidad entre sesiones

**Propósito:** conservar el punto de reentrada de la última sesión sin duplicar el estado global.  
**Autoridad:** [STATE-NOW](STATE-NOW.md) gobierna el estado del proyecto; [AGENTE](../AGENTE.md), el contrato operativo y el algoritmo gobiernan instrucciones y permisos. Este handoff es una nota de transferencia que debe revalidarse.

## Objetivo activo
Consolidar gobierno IA y documentación maestra, exclusivamente documental.

## Último SHA
Baseline F0: `main@3d7d08fbc4cc10513c8532a872634b412d81fa93`. Rama de trabajo: `docs/ai-governance-consolidation-20261229`.

## Trabajo realizado
Auditoría de autoridad, fuentes canónicas, algoritmo F0–F12, autocorrección, estado y navegación. PR #2166 ya está integrada; PR #2165 estaba abierta y basada en SHA antiguo al corte F0.

## Evidencias
- Wix platform guards SUCCESS: run `52465532901`, SHA F0.
- Backend offline quality gates IN_PROGRESS: run `52465532932`, SHA F0.
- No se observó Documentation quality para el SHA F0.
- No se ejecutaron npm local, Wix Runtime, tenant, E2E, CMS, pagos, SharePoint ni AEAT.

## Tareas pendientes
Revisar el diff, ejecutar el validador documental, enlaces Markdown y CI sobre el SHA final; actualizar estado y handoff tras integración.

## Bloqueos
Ninguno demostrado para el trabajo documental. La PR #2165 debe reconciliarse o sustituirse; no usar su base antigua.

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
