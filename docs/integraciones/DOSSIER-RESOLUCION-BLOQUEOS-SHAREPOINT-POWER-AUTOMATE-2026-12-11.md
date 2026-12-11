# Dossier de estado y resolución — SharePoint, Power Automate y Wix

**Verificación:** 2026-12-11, cuenta observada `Admin Marian Madrid`.
**Entorno Power Automate:** `marianmadrid (default)`.
**SharePoint:** `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`, lista `e5041520-5d71-46fa-9553-cb2c74faaf01`.
**Repositorio:** `nachoortegazgz/marianmadridz`, rama `feat/capa3-sharepoint-auto-sync`.

## Resultado operativo

Se aplicaron los tres ACL exactos autorizados y se verificaron por lectura REST posterior. Las carpetas ahora tienen permisos únicos. Owners conserva control total; en 05 y 07 no hay asignaciones para Members ni Visitors; en 08 Members tiene lectura y Visitors no tiene asignación.

Power Automate muestra cero flujos incluso en el filtro **All flows** y cero conexiones en el entorno `marianmadrid (default)`. No se creó ni activó ningún flujo. Sin conexión SharePoint, sin carpeta QA listada previamente y sin destinos Teams/correo confirmados, no hay una automatización funcional que activar con seguridad. La integración Wix→SharePoint continúa sin prueba Wix Runtime/E2E.

## ACL SharePoint aplicados y comprobados

| Carpeta | ACL final verificado | Comprobación |
|---|---|---|
| `05_Paquetes_Gestoria_Trimestral` (elemento 5) | Propietarios — Full Control. Sin asignaciones Members y Visitors. | `HasUniqueRoleAssignments=true`; asignaciones REST: solo Propietarios — Full Control. Aplicado antes de esta continuación y vuelto a leer. |
| `07_Laboral_RD8_2019` (elemento 7) | Propietarios — Full Control. Sin asignaciones Members y Visitors. | Herencia rota; eliminación de principal 5 y 4 respondió HTTP 200; read-back: solo Propietarios — Full Control. |
| `08_Auditoria_y_Trazabilidad` (elemento 8) | Propietarios — Full Control; Integrantes/Members — Read. Sin asignación Visitors. | Herencia rota; eliminación de principales 5 y 4 respondió HTTP 200; adición de Read a principal 5 respondió HTTP 200; read-back: Propietarios — Full Control e Integrantes — Read. |

La lectura REST confirmó `HasUniqueRoleAssignments=true` para los tres elementos. No se añadieron grupos ni usuarios. El procedimiento de romper herencia y gestionar asignaciones usa la interfaz REST de SharePoint documentada por Microsoft [1]. La pertenencia interna de los grupos no se alteró.

## Inspección Power Automate

En `My flows` y después en **All flows**, el portal mostró el texto “You don't have any flows” y “Searching for {0} found 0 flows”. En **Connections** mostró “No connections” y “You don't have any connections yet”. Estas pantallas describen los flujos disponibles para esta cuenta en el entorno seleccionado; no constituyen inventario administrativo de otros entornos o cuentas.

El listado raíz de `MarianMadrid_RegistroFiscal` no incluía `_QA_SINTETICO` en la inspección previa. En cambio, el código Wix actual permite crear esa carpeta si falta. El nombre y comportamiento se encuentran en `src/backend/exports/sharePointGraph.js`, constantes `SYNTHETIC_QA_ROOT` y funciones `ensureTargetFolder`/`ensureChildFolder`.

El 2026-12-11 a las 06:36 CET, REST autenticado confirmó que `08_Auditoria_y_Trazabilidad` existe y devolvió cero archivos y cero subcarpetas antes de guardar el acta de sesión. Esa carpeta se seleccionó como destino de la copia documental.

Microsoft documenta **When a file is created (properties only)** como el trigger aplicable para vigilar archivos de SharePoint; el trigger anterior por carpeta figura como obsoleto [2]. Sin una conexión SharePoint de Power Automate no se puede guardar ni ejecutar ese trigger. No hay conector Wix ni flujo observado que lea colecciones CMS directamente. La vía documentada en código es Wix backend → Microsoft Graph → carpeta de SharePoint; Power Automate sería una etapa posterior a la creación del archivo, no el origen de esa transferencia.

No se validaron conexiones de Outlook o Teams. El equipo/canal y los destinatarios de correo no están identificados. Por ello no se crearon acciones de notificación ni se enviaron mensajes. Tampoco se configuró un resumen programado.

## Alcance del transporte Wix existente

[Verificado en código] `sharePointGraph.js` restringe la clasificación a `SYNTHETIC_TEST`, valida el checksum declarado, solicita token app-only de Graph con los secretos Wix, exige que el drive sea `MarianMadrid_RegistroFiscal`, escribe en `_QA_SINTETICO` sin sobrescribir (`conflictBehavior=fail`) y calcula SHA-256 de una lectura posterior para compararlo con el esperado.

[No comprobado] Adquisición válida del token desde Wix Runtime, carga real de un archivo, read-back de SHA-256 desde Wix Runtime, conexión a colecciones en el entorno Wix, PATCH/read-back de metadatos, señal `C3_PACKAGE_VERIFIED` o ejecución E2E. No se modificaron colecciones CMS ni ledgers.

## Límite fiscal y laboral

El Reglamento aprobado por el RD 1007/2023 exige que el sistema informático que soporta la facturación garantice integridad, conservación, accesibilidad, legibilidad, trazabilidad e inalterabilidad de los registros; contempla además la remisión a la Administración tributaria. La modalidad VERI*FACTU requiere envío efectivo y continuado de registros con las condiciones reglamentarias [3]. Un flujo de archivo SharePoint, una copia SHA-256 o un estado de Power Automate no acredita por sí mismo esos requisitos ni convierte SharePoint en SIF.

El RDL 43/2026, publicado el 25-11-2026, modificó los plazos de adaptación del RD 1007/2023 vinculándolos al último plazo de implantación de la factura electrónica obligatoria [4]. Este dossier no calcula el plazo individual de Marian Madrid ni declara cumplimiento fiscal. No se conectó el flujo con AEAT y no se envió ningún registro fiscal.

El ACL de `07_Laboral_RD8_2019` limita el acceso del grupo Members y Visitors conforme a la autorización recibida. Esta actuación no verifica la integridad del registro horario, su retención ni el cumplimiento laboral completo.

## Decisiones y pendientes concretos

- ACL de 05, 07 y 08 aplicados con los niveles autorizados y comprobados; no tocar el ACL de la biblioteca o de otros documentos.
- No se creó ni activó Power Automate. El entorno seleccionado carece de conexiones y flujos visibles.
- El próximo paso de automatización es establecer una conexión SharePoint de Power Automate con identidad y permisos definidos, verificar acceso únicamente al sitio objetivo, luego configurar un flujo QA restringido a `_QA_SINTETICO` con trigger vigente y acciones verificables. No asumir aún que Power Automate puede replicar el cálculo SHA-256 del backend.
- Mantener como alternativa de notificación solo el destinatario QA autorizado por `QA-TESTING-POLICY.md`; Teams/Outlook quedan sin destino validado.
- La llamada Wix Runtime y la prueba sintética de extremo a extremo siguen pendientes. La conexión directa existente en código no equivale a una conexión operativa.
- Mantener `Sites.Selected` y grant Wix `write` limitado al sitio objetivo. No elevar permisos ni exponer secretos.
- La rama autorizada tenía 451 commits exclusivos de `main` y 22 exclusivos de la rama según lectura Git del 2026-12-11; no integrar historiales sin reconciliarlos.
- Resumen de sesión y secuencia priorizada: [plan de cierre Capa externa 2026-12-11](RESUMEN-SESION-PLAN-CIERRE-CAPA-EXTERNA-2026-12-11.md).

## Referencias oficiales

[1]: https://learn.microsoft.com/en-us/sharepoint/dev/sp-add-ins/set-custom-permissions-on-a-list-by-using-the-rest-interface "Set custom permissions on a list by using the REST interface".
[2]: https://learn.microsoft.com/en-us/sharepoint/dev/business-apps/power-automate/sharepoint-connector-actions-triggers "SharePoint connector actions and triggers".
[3]: https://www.boe.es/buscar/act.php?id=BOE-A-2023-24840 "Real Decreto 1007/2023, texto consolidado; artículos 8 y siguientes".
[4]: https://www.boe.es/buscar/doc.php?id=BOE-A-2026-24701 "Real Decreto-ley 43/2026, disposición final primera".
[5]: https://learn.microsoft.com/en-us/power-automate/teams/send-a-message-in-teams "Enviar mensajes a Teams desde Power Automate".
