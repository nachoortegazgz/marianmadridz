# Preflight de sesión M365 y repositorio — 2026-12-12

## Alcance

Esta evidencia registra únicamente las comprobaciones realizadas en la sesión que procesó el prompt maestro de configuración administrativa M365 para MARIANMADRIDZ. El objetivo fue inspeccionar el repositorio, preservar las barreras de seguridad y determinar qué operaciones podían ejecutarse con herramientas y autorizaciones realmente disponibles.

## Identidad de la ejecución

- Repositorio: `nachoortegazgz/marianmadridz`
- Rama inspeccionada: `main`
- Checkout local: `/home/ubuntu/marianmadridz`
- Modo de clonación: profundidad 1 (`--depth=1`)
- Cuenta GitHub visible para esta sesión: `nachoortegazgz` (autenticación existente; token no registrado)
- Estado inicial del checkout: limpio, sin cambios locales

## Comprobaciones realizadas

| Control | Resultado | Evidencia/interpretación |
|---|---|---|
| Clonación del repositorio | Completado y verificado | El repositorio se clonó y `git status --short --branch` mostró `main...origin/main` sin cambios. |
| Documentación objetivo | Inspeccionada | Se revisaron `STATE-NOW.md`, `DEPLOYMENT-PENDING-CHECKLIST.md`, `INDEX.md`, `architecture/SHAREPOINT-REAL-ARCHITECTURE.md` y `architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md`. |
| Conectores MCP disponibles | Inspeccionado | La sesión expone `manus-tools`, `manus-device`, `microsoft-learn`, `manus-tasks`, `slides`, `triggers`, `webdev-mcp` y `workflow`; no expone un conector administrativo de Entra ID, Power Platform, Power Automate, SharePoint o Graph para esta ejecución. |
| Configuración de conectores | Cargada | `manus-config config load` confirmó una sesión no-proyecto; no se habilitó ni modificó ningún conector. |
| Variables Graph en el sandbox | Ausentes | No están disponibles como variables de entorno `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID`, `MM_GRAPH_DRIVE_ID` ni `MM_GRAPH_FOLDER_PATH`. Esto no permite inferir el estado de Wix Secrets Manager. |
| Entrega sintética | No ejecutada | `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` no está presente en el sandbox. No se habilitó ni se intentó activar. |
| Escrituras externas | Cero | No se realizaron escrituras en Wix, SharePoint, Graph, Entra, Power Automate, licencias, permisos, flujos ni producción. |
| Compras/elevaciones | Cero | No se compraron ni asignaron licencias y no se modificaron roles, ACL, consentimientos, secretos o conexiones. |

## Estado resultante

- **[Confirmado por el propietario; lectura posterior parcial]** El propietario confirmó que se añadió `Administrador de Power Platform` a `marian@marianmadrid.onmicrosoft.com` y `admin@marianmadrid.es`. El perfil de marian@ mostró `2` roles asignados, pero la tabla no pudo recuperar temporalmente los nombres (`Error al recuperar los roles de directorio`); no se considera read-back nominal completo.
- **[Verificado online en My Browser]** La sesión `admin@marianmadrid.es` accedió al Centro de administración Microsoft Entra y al Power Platform admin center del tenant `MARIANMADRID (MARIANMADRID.ES)`. En Entra, `admin@` muestra exactamente la asignación directa `Administrador global`; el botón `Agregar asignaciones` de su vista de roles apareció deshabilitado.
- **[Verificado online en My Browser]** En Power Platform admin center existe el entorno `marianmadrid (default)`, estado `Preparado`, Dataverse habilitado, región Europa, entorno administrado y sin grupo de seguridad. El usuario `marian@marianmadrid.onmicrosoft.com` aparece habilitado en ese entorno con los roles de seguridad directos `Environment Maker` y `Basic User`.
- **[Verificado online en My Browser]** Al abrir el formulario Dynamics 365 del usuario marian@ desde Power Platform, la sesión administrativa mostró el aviso `Read-only: You don't have access to edit this record`; no se pudo modificar el usuario ni sus roles de seguridad desde esa ruta.
- **[Pendiente]** `Environment Admin` o el rol de seguridad Dataverse equivalente todavía no tiene evidencia de asignación. No se retiró `Global Administrator` ni se modificó ningún permiso existente.
- **Completado y verificado:** acceso de lectura al repositorio; estado inicial limpio; revisión de la documentación activa; registro de límites de la sesión.
- **Diseñado, pendiente de implementación:** solución `MM_RawSource_Integration`, flujos PA-01..PA-05, gateway/capturador raw y pruebas T01–T15, según la documentación existente.
- **Bloqueado en esta sesión:** auditoría administrativa real de Entra ID, licencias, MFA, roles efectivos, Power Platform, entornos, DLP, Graph app-only, `Sites.Selected`, ACL efectiva, retención, conexiones y ejecuciones Power Automate.
- **Pendiente de autorización/evidencia:** cualquier elevación de privilegios, asignación de licencia de pago, creación de entorno o solución, concesión de permisos, habilitación de entrega sintética y activación de producción.
- **Estado de liberación:** **NO-GO** para automatización, escrituras y producción.

## Decisiones de seguridad

1. No se inventan resultados administrativos a partir de la existencia de documentación o de una autenticación de GitHub.
2. No se leen, imprimen, copian ni incorporan secretos al repositorio.
3. No se cambia la arquitectura: Wix sigue siendo SSOT; SharePoint es custodia; Power Automate es orquestador; la comunicación es unidireccional.
4. No se habilita `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` ni se relaja el modo read-only.
5. La siguiente acción segura requiere un conector administrativo autorizado para Microsoft 365/Power Platform o una evidencia externa verificable, seguida de revisión y autorización específica para cualquier cambio sensible.

## Resultado de documentación

Esta auditoría se enlaza desde el estado rector, el checklist de despliegue, el índice documental, la arquitectura SharePoint y el diseño de flujos. Las actualizaciones son documentales; no equivalen a configuración operativa en el tenant.
