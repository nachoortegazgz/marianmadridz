# Revisión documental — 2026-12-13

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama:** `docs/agent-and-documentation-governance`  
**Base:** `main` en `bbc453958ca2014c12cfc08190ada83f85876177`  
**Alcance:** dos pasadas de documentación, gobernanza del agente y navegación.  
**Efectos externos:** ninguno; no se modificaron Wix, CMS, SharePoint, Power Automate, Entra, secretos, permisos ni automatizaciones.

## Pasada 1 — localización e inventario

Se localizó y leyó documentación rectora y evidencia representativa:

- Entrada: `README.md`, `docs/AI-CONTEXT.md`, `docs/AI-ENTRYPOINT.md`, `docs/AI-INDEX.md`, `docs/INDEX.md`, `ROL_IA.md`, `.github/copilot-instructions.md`.
- Gobierno: `docs/PROJECT-DIRECTIVES.md`, `docs/PROJECT-CANON.md`, `docs/QA-TESTING-POLICY.md`.
- Estado y operación: `docs/STATE-NOW.md`, `docs/OPERATIONS-QUICK-REFERENCE.md`, `docs/DEPLOYMENT-PENDING-CHECKLIST.md`, `docs/PREDEPLOY-SAFE-TEST-GATES.md`, `docs/PREDEPLOY-RECOVERED-WORK-2026-12-12.md`.
- Registro fuente: planes raw-source, contratos de eventos, diseño Power Automate y arquitectura SharePoint.
- Evidencia M365: revalidación read-only y preflight de sesión 2026-12-12.
- Conservación: `docs/ARCHIVE-MANIFEST.md`.

## Pasada 2 — contraste y decisiones

| Hallazgo | Tratamiento |
|---|---|
| Instrucciones de rol dispersas entre AI-CONTEXT, AI-ENTRYPOINT, ROL_IA y Copilot | Se crea `AGENTE.md` como charter humano/agente; AI-CONTEXT queda como contexto compacto y los entrypoints enlazan al charter. No se elimina ROL_IA ni Copilot, porque son puntos de entrada de compatibilidad. |
| Consejos de documentación dispersos en conversaciones y auditorías históricas | Se crea `docs/DOCUMENTATION-POLICY.md` con jerarquía, evidencia, método didáctico, revisión profunda y conservación histórica. |
| Navegación sin un punto visible para el agente y la política documental | Se alinean README, AI-CONTEXT, AI-ENTRYPOINT, INDEX y guía operativa. |
| Riesgo de presentar flujos diseñados como implementados | AGENTE y guías declaran expresamente que PA-01..PA-05/raw-source son diseños pendientes de configuración y E2E, según las auditorías M365. |
| Evidencia temporal extensa en STATE-NOW y documentos fechados | Se conserva íntegra en este lote; no se reescriben métricas ni snapshots sin una revalidación completa de HEAD, CI, Runtime y tenant. La reducción del estado acumulado queda como deuda documental separada. |
| Posibles diferencias entre documentos de QA y decisiones posteriores | Se evita alterar reglas funcionales de seguridad/QA en este lote; requieren auditoría específica de contrato y evidencia actual. |

## Cambios realizados

- Añadido `AGENTE.md`: misión, expertises, jerarquía de autoridad, fuentes, principios, flujo de trabajo, patrones históricos respaldados por evidencia, capacidades no acreditadas y prompt negativo.
- Añadido `docs/DOCUMENTATION-POLICY.md`: fuentes únicas, modelo didáctico, certeza, fechas, limpieza, revisión profunda y aceptación.
- Actualizados: `README.md`, `docs/AI-CONTEXT.md`, `docs/AI-ENTRYPOINT.md`, `docs/INDEX.md`, `docs/OPERATIONS-QUICK-REFERENCE.md`.

## Validación

- Se releyeron los siete archivos principales modificados/creados en la rama.
- Se comprobó la existencia de todos los destinos de enlaces a archivos Markdown en esos documentos. Los enlaces a directorios `docs/audits/` y `docs/integraciones/` se validan como directorios del árbol del repositorio, no como archivos.
- Se abrió PR draft #1201 para revisión.
- CI backend offline para PR: run `49053859115`, estado `queued` en el momento de esta auditoría. No atribuir PASS hasta que finalice.
- No se ejecutó validador local de Markdown ni test de código: el lote es documental y el workflow CI está pendiente.

## Pendientes de revisión profunda posterior

1. Reducir `docs/STATE-NOW.md` a un estado operativo breve y mover bloques históricos cerrados a auditorías/archivo, después de revalidar cada afirmación contra evidencia viva.
2. Auditar contradicciones históricas de alcance/seguridad entre PROJECT-CANON, PROJECT-DIRECTIVES, QA-TESTING-POLICY, runbooks y workflows; resolver solo con instrucción del propietario y evidencia vigente.
3. Revisar individualmente todos los documentos activos y enlaces entrantes antes de archivar o convertir documentos redundantes en punteros.
4. Actualizar el estado operativo solo cuando exista un corte verificable nuevo; esta PR no declara un nuevo estado de Runtime, tenant ni release.

## Dictamen

La gobernanza documental y el charter del agente quedan propuestos en PR #1201. No están integrados en `main` ni constituyen autorización para operaciones externas. No se ha borrado histórico. Release y automatización externa permanecen sujetos al estado rector y a sus gates.
