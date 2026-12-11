# Dossier de estado y resolución de bloqueos — SharePoint, Power Automate y Wix

**Fecha de verificación:** 2026-12-11
**Cuenta observada:** Admin Marian Madrid
**Entorno Power Automate:** `marianmadrid (default)`
**Sitio SharePoint:** `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`
**Biblioteca:** `MarianMadrid_RegistroFiscal`
**Repositorio:** `nachoortegazgz/marianmadridz`, rama `feat/capa3-sharepoint-auto-sync`

## Resultado

Se verificó que las carpetas `05_Paquetes_Gestoria_Trimestral` y `07_Laboral_RD8_2019` heredan los permisos de su elemento padre. Actualmente los grupos estándar del sitio les conceden control total a Owners, edición a Members y lectura a Visitors. La carpeta `08_Auditoria_y_Trazabilidad` muestra esos mismos cuatro grupos; la herencia específica de esta carpeta no se confirmó en la página avanzada.

Power Automate abrió con la cuenta administrativa y mostró el entorno predeterminado. La vista **My flows** no mostró flujos listados. No se creó ni activó ningún flujo en esta revisión. No se tocaron ACL, grupos, archivos, metadatos ni contenido Wix.

## Acciones y evidencias

| Área | Acción | Resultado comprobado |
|---|---|---|
| Repositorio | Se inspeccionó rama, HEAD y árbol; el remoto autorizado había avanzado y se actualizó el checkout mediante `git merge --ff-only`. | Baseline de trabajo sincronizado en `3f928c83d30dd4017311ff8c65e33a6d01ac9950`; árbol limpio antes de este dossier. No se usó `origin`, que apunta a otro repositorio. |
| SharePoint 05 | Se abrió Manage Access y luego la página Permissions avanzada. | Banner explícito: la carpeta hereda permisos del padre. La página lista Integrantes — Edit, Propietarios — Full Control y Visitantes — Read. La interfaz también muestra el grupo Owner de Microsoft 365. |
| SharePoint 07 | Se abrió Manage Access y la página Permissions avanzada. | Banner explícito: la carpeta hereda permisos del padre. Se listan los mismos permisos estándar: Integrantes — Edit, Propietarios — Full Control y Visitantes — Read. |
| SharePoint 08 | Se revisaron los elementos de la carpeta y los grupos en Manage Access. | Contiene `ADRs_Decisiones_Arquitectura`, `Alertas_Sistema` y `Logs_Integridad_HashChain`. La interfaz muestra los grupos Propietarios (Owner), Visitantes (Can view) e Integrantes (Can edit), además del grupo propietario moderno. No se modificaron permisos. |
| Power Automate | Se abrió el portal, el selector de entorno y **My flows**. | La cuenta admin aparece en el entorno `marianmadrid (default)`. La vista My flows mostró “Searching for {0} found 0 flows”. No se creó, cambió ni activó automatización. |
| Conectores de esta sesión | Se buscaron conectores SharePoint y Power Automate. | Ningún conector de esos nombres está habilitado en la sesión Manus. Esto no impidió abrir el portal de Power Automate en el navegador, pero tampoco acredita las conexiones de SharePoint, Teams u Outlook dentro del tenant. |
| Wix → SharePoint | Se conserva el estado técnico documentado a 2026-12-09. | El código de Capa 3 restringe la ruta de transporte a `_QA_SINTETICO`, crea sin sobrescritura y verifica el contenido mediante read-back SHA-256. No se ejecutó una llamada Wix Runtime o prueba E2E en esta sesión. |

## Configuración de permisos pendiente de aprobación específica

La propuesta recibida pide lo siguiente:

| Carpeta | Configuración propuesta | Operación que implica |
|---|---|---|
| `05_Paquetes_Gestoria_Trimestral` | Owners: control total. Members y Visitors: sin acceso. | Romper herencia y retirar a esos grupos del ACL propio de la carpeta. |
| `07_Laboral_RD8_2019` | Owners: control total. Members y Visitors: sin acceso. | Romper herencia y retirar a esos grupos del ACL propio de la carpeta. |
| `08_Auditoria_y_Trazabilidad` | Owners: control total. Members: lectura. Visitors: sin acceso. | Romper herencia; reducir Members de edición a lectura y retirar Visitors. |

Estas operaciones crearían permisos únicos en cada carpeta. El cambio puede eliminar acceso efectivo que hoy reciben usuarios por los grupos del sitio. SharePoint documenta que romper la herencia genera un ámbito ACL único y recomienda limitar dichos ámbitos; por eso no se aplicó ningún cambio durante esta revisión [1]. No se añadirán miembros ni grupos nuevos sin verificar su composición.

**Confirmación requerida para ejecutar ACL:** confirmar literalmente que se autoriza romper herencia y aplicar los tres ACL de la tabla, incluyendo la retirada de acceso de Members y Visitors en `05` y `07`, y la reducción de Members a lectura y retirada de Visitors en `08`.

## Automatizaciones pendientes de definición

El borrador propone un aviso al crear archivos y un resumen diario a las 18:00. La documentación oficial recomienda el trigger **When a file is created (properties only)**; el trigger **When a file is created in a folder** está marcado como deprecated [2]. La implementación debe restringir los eventos de Wix a la carpeta `_QA_SINTETICO`, sin reenviar documentos de otras áreas.

La carpeta `_QA_SINTETICO` no figura en el listado raíz de la biblioteca revisado en esta sesión. Debe existir antes de crear el trigger por carpeta. La política QA del proyecto limita las notificaciones externas al destinatario QA autorizado; no se activarán envíos a equipos, canales o direcciones sin identificar y validar.

No se pudo completar un flujo porque faltan dos destinos efectivos: el equipo/canal de Teams y el destinatario o lista de correo para Outlook. Tampoco se validaron en el portal las conexiones SharePoint, Teams y Outlook ni la licencia efectiva del usuario/flujo. Microsoft explica que los flujos automatizados y programados usan el contexto de licencia del propietario y que Microsoft 365 admite conectores estándar, mientras que las funciones premium requieren cobertura adicional [3]. El envío a Teams exige seleccionar equipo/canal o chat específico y una conexión válida [4].

**Datos necesarios para crear y activar los flujos:** nombre del equipo y canal para alertas y resumen, destinatario(s) de correo para cada notificación, y autorización para activarlos una vez guardados. Mientras falten estos valores, no se enviarán comunicaciones ni se dejarán automatizaciones activas con destinos supuestos.

## Decisiones y límites de esta revisión

- No se cambió la ACL de la biblioteca ni de ninguna carpeta.
- No se creó, editó, importó ni activó ningún flujo de Power Automate.
- No se compartieron enlaces de archivo o carpeta ni se enviaron correos o mensajes Teams.
- No se agregaron miembros o grupos y no se alteraron archivos, metadatos o colecciones Wix.
- Se mantiene `Sites.Selected` y el grant Wix limitado al sitio objetivo; no se intentó elevar permisos de la aplicación.
- El estado Wix → SharePoint sigue siendo implementación de código con pruebas offline históricas. La conexión Runtime y la prueba E2E permanecen sin comprobar.

## Referencias oficiales

[1]: https://learn.microsoft.com/sharepoint/manage-permission-scope "Manage permission scopes in SharePoint"
[2]: https://learn.microsoft.com/sharepoint/dev/business-apps/power-automate/sharepoint-connector-actions-triggers "SharePoint connector actions and triggers in Power Automate"
[3]: https://learn.microsoft.com/power-platform/admin/power-automate-licensing/faqs#office-365-license-questions "Power Automate licensing FAQ"
[4]: https://learn.microsoft.com/power-automate/teams/send-a-message-in-teams "Send a message in Teams using Power Automate"
