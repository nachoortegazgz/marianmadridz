# Auditoría Wix Automations — revalidación P0

**Fecha:** 2026-12-30  
**Sitio:** Marian Madrid Peluquería y Estética  
**Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Issue:** [#520](https://github.com/nachoortegazgz/marianmadridz/issues/520)  
**Modo:** consultas autenticadas de solo lectura.

## Inventario

Automations V2 devuelve **166 automatizaciones**: 121 `PREINSTALLED`, 38 `APPLICATION`, 6 `USER` y 1 `RECIPE`. De ellas, **14 están ACTIVE**: 10 `PREINSTALLED` y 4 `APPLICATION`. Se consultó el estado de cada una mediante Get Automation.

Las 10 PREINSTALLED activas son:
- Notify customer when you save their card details.
- Notify me when a new visitor arrives on my site.
- Send an email to proceed with a task.
- Aria Assistant send wix notification.
- Send email confirmation to site members.
- Send subscription confirmation email.
- AI needs you to reply notification.
- cms items limit warning email.
- Notify me when someone submits a contact form.
- Send site members a reset password email.

Las 4 APPLICATION activas:
- New submission received for Contact Form 1.
- New submission received for Contact Form.
- Configuración de servicios y productos de tienda.
- Auditoría y corrección de TPV personalizada.

Las dos automatizaciones de formularios usan trigger `wix_form_app-form_submitted`; las dos tareas Agent Maker usan trigger `wix_automations-scheduled_trigger`. No se cambió estado ni configuración.

## Tareas LLM programadas

| Automatización | Automation ID | Revision | Task ID | Acción |
|---|---|---:|---|---|
| Configuración de servicios y productos de tienda | `6b25a524-3d7e-4d73-b23d-2a779b77802d` | 4 | `b941912b-b70a-4a56-9ee1-3bd946245680` | `agent_maker-delegate_to_llm` |
| Auditoría y corrección de TPV personalizada | `d52ce79b-b26f-46db-8708-383a986c3815` | 3 | `b188a04d-3641-436e-bd38-3a326c5b8616` | `agent_maker-delegate_to_llm` |

Proveedor/action app ID: `c5abc3eb-299c-4e3e-8aff-3c674d2ede83`. El schema de la acción expone entradas `taskId`, `testMode`, `instructions` e `integrations`, pero el mapeo de cada Automation solo expone `taskId`. No se recuperó ni se expuso contenido de instrucciones.

## Límites de API

- Wix App Tools `List Tools Providers` devolvió una lista vacía.
- La API pública Automations V2 permite consultar Automation y estado, pero no se encontró un método de lectura de historial de ejecuciones.
- La documentación Wix indica que los `activationId` de ejecuciones previas se localizan en el run log del panel Automations. Rerun/Test/Run no son consultas y pueden producir efectos; no se invocaron.
- No se puede inferir el comportamiento de las tareas ni ausencia de ejecuciones a partir del estado Draft del sitio.

## Revisión manual requerida

Abrir en sesión administradora, sin pulsar Test, Run, Rerun, Save, Activate ni Deactivate:

- [Configuración de servicios y productos de tienda](https://manage.wix.com/dashboard/188bed94-177c-4bc9-a9f0-35080d874f3e/triggers/edit/6b25a524-3d7e-4d73-b23d-2a779b77802d)
- [Auditoría y corrección de TPV personalizada](https://manage.wix.com/dashboard/188bed94-177c-4bc9-a9f0-35080d874f3e/triggers/edit/d52ce79b-b26f-46db-8708-383a986c3815)

Revisar instrucciones, integraciones conectadas, permisos, schedule, historial y resultados. Registrar evidencia sin modificar ni ejecutar.

## Decisión

Subtarea de identificación y frontera de API completada. Issue #520 sigue OPEN/P0 porque no se han inspeccionado definiciones completas ni run logs, y las 14 automatizaciones siguen ACTIVE. Mantener RELEASE NO-GO y evitar E2E que pueda activar triggers. No se modificaron automatizaciones, tareas, CMS, pagos, contactos, permisos ni publicación.
