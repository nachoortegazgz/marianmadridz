# Plan de ejecución — Capa externa Microsoft 365 para Wix

**Fecha de corte:** 2026-12-11  
**Proyecto:** Marian Madrid  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama de trabajo:** `aeat-mainline-integration-20261209`  
**PR relacionada:** [#1052](https://github.com/nachoortegazgz/marianmadridz/pull/1052)  
**Licencia de referencia:** Microsoft 365 Business Standard

## 1. Objetivo y límites

Completar una capa externa de custodia y trazabilidad para los registros que genera Wix, con automatización de recepción y avisos en Microsoft 365, utilizando primero los derechos incluidos en Business Standard.

- Wix es el sistema de referencia (SSOT) de las operaciones, documentos y registros fiscales.
- Wix ejecuta la lógica de negocio, la clasificación, la construcción del paquete, la idempotencia, la autenticación app-only de Graph y la verificación criptográfica.
- SharePoint Online conserva paquetes y evidencias recibidos. No es una segunda base transaccional ni una cola de trabajo.
- Power Automate coordina tareas documentales y avisos mediante conectores estándar; no firma, recalcula ni certifica registros AEAT.
- Microsoft Graph es el transporte directo Wix → SharePoint. No se debe depender del conector HTTP Premium de Power Automate.
- Los errores de Microsoft 365 nunca bloquean ventas, reservas, pagos, TPV, caja, cierres ni emisión en Wix.
- Los artefactos oficiales AEAT/VERI*FACTU/SIF/QR conservan su integridad. El código del proyecto solo actúa como adaptador.

Este plan no declara cumplimiento fiscal por el hecho de almacenar archivos. La conformidad depende del sistema de facturación, modalidad fiscal, contenido, firma cuando proceda, registros, QR, conservación y pruebas exigidas por la normativa.

## 2. Estado comprobado al corte

| Componente | Evidencia actual | Estado |
|---|---|---|
| SharePoint | El conector delegado accede a `MarianMadridCumplimiento` y a la biblioteca `MarianMadrid_RegistroFiscal`. | Acceso delegado confirmado |
| Bibliotecas | Existen `MarianMadrid_RegistroFiscal` y `Documentos`; la primera es el destino de Capa 3. | Destino identificado |
| Carpetas | Ocho carpetas funcionales en la raíz fiscal. | Estructura existente |
| Identidad Wix | App registration `wix-marianmadrid-capa3-sync`. | Identificada |
| Graph | `Sites.Selected` Application con consentimiento; el grant puntual `write` está documentado como verificado en la comprobación administrativa anterior. | No revalidado en esta ejecución |
| Secretos Wix | Los cinco nombres requeridos aparecen en la auditoría: Tenant ID, Client ID, Client Secret, Site ID y Drive ID. | Presencia histórica; valores no leídos ni validados |
| Código Graph | Cliente app-only, validación de site/drive/biblioteca, allowlist de rutas, carga sin sobrescritura y read-back SHA-256. | En rama Git; no acreditado en Runtime |
| Diagnóstico app-only | Existe función de diagnóstico de solo lectura que no devuelve secretos ni tokens. | No desplegada/ejecutada acreditadamente |
| Outbox Wix | `RegistroIntegracion`, eventos PREPARED/VERIFIED, idempotencia y diseño append-only. | Código; Runtime no probado |
| Exportación | El contrato actual genera QA sintético y no demuestra un productor productivo. | Solo QA preparado |
| Power Automate | No se han verificado flujos ni conexiones en el tenant. No hay herramienta de administración de flujos disponible en esta sesión. | Pendiente |
| Purview | La consulta de etiquetas devolvió lista vacía; no prueba ausencia de licencias. No hay evidencia de retención avanzada, DLP o bloqueo regulatorio. | Pendiente de comprobación |
| GitHub | PR #1052 abierta, Draft, sin merge; el último HEAD consultado es `3b50b501a79d41d5b6cba303ee7247a588680d3a`. Los checks consultados de Backend quality gates y Gitleaks están en SUCCESS. | Revisión pendiente |
| Producción | Wix está en desarrollo/Draft según el estado de proyecto previamente confirmado. No hay prueba real de extremo a extremo. | NO-GO |

### Destino SharePoint confirmado

- Sitio: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`
- Biblioteca: `MarianMadrid_RegistroFiscal`
- Drive ID registrado en arquitectura: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`
- No utilizar la biblioteca `Documentos` como destino alternativo.
- Carpetas existentes: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019`, `08_Auditoria_y_Trazabilidad`.
- `_QA_SINTETICO` no existe todavía; el adaptador contempla crearla durante una primera entrega sintética.

La revisión de permisos del root y de `07_Laboral_RD8_2019` devolvió los grupos Propietarios (owner), Integrantes (write) y Visitantes (read). En la carpeta laboral se observaron permisos equivalentes. Antes de depositar datos laborales reales debe revisarse la pertenencia de esos grupos y aislar el acceso laboral. No se han modificado permisos.

## 3. Diseño óptimo con Business Standard

### 3.1 Wix → Microsoft Graph → SharePoint

Mantener el transporte directo desde el backend Wix:

1. Wix crea el registro y su snapshot fiscal conforme a sus procesos nativos.
2. Wix escribe un evento append-only en `RegistroIntegracion`.
3. Un proceso backend prepara el paquete determinista y su manifiesto.
4. Wix obtiene token OAuth2 client-credentials con la app de Entra.
5. Graph accede únicamente al sitio seleccionado y a la biblioteca fiscal validada por ID/nombre.
6. Wix carga con conflicto `fail` (sin sobrescritura), lee el archivo de vuelta y compara SHA-256.
7. Wix registra `C3_PACKAGE_VERIFIED` en su Outbox.
8. Power Automate reacciona a la creación del archivo para avisar y comprobar metadatos documentales, sin alterar el contenido.

No duplicar el Outbox, los reintentos ni el estado de entrega en una lista de SharePoint. SharePoint almacena el paquete; Wix conserva el estado autoritativo.

### 3.2 Uso de Power Automate incluido

Business Standard incluye derechos limitados de Power Automate para flujos cloud automatizados, programados y manuales con conectores estándar. SharePoint, Teams y Outlook son la base de este diseño.

No se presuponen:
- Conector HTTP Premium.
- Conectores personalizados para Wix o Graph.
- AI Builder, RPA desatendida, Dataverse completo ni capacidades Premium.
- Que Copilot sustituya a un flujo determinista o a un servicio backend.

Flujos propuestos:

**PA-C3-01 — Recepción y aviso**
- Trigger: SharePoint, cuando se crea un archivo (propiedades únicamente) en `MarianMadrid_RegistroFiscal`.
- Condiciones: ruta dentro de las carpetas autorizadas; excluir temporalmente `_QA_SINTETICO` de avisos de producción; comprobar extensión, nombre y metadatos mínimos definidos en el contrato.
- Acciones: notificación a Teams y correo Outlook con nombre, ruta, fecha, identificador de correlación disponible y enlace al archivo.
- No modificar ni renombrar el documento, no escribir estados de entrega, no crear una cola paralela.
- Si la validación documental falla, notificar incidencia; el estado técnico de transporte se consulta en Wix.

**PA-C3-02 — Resumen diario de custodia**
- Trigger: recurrencia diaria.
- Acciones: consultar archivos creados en la biblioteca durante la ventana anterior y enviar un resumen de recepciones por carpeta a Teams/Outlook.
- Presentar cero recepciones como “sin paquetes recibidos en la ventana”, nunca como fallo fiscal demostrado.
- No intentar consultar Wix mediante HTTP ni declarar conciliación con el Outbox.
- El resumen es una ayuda operativa, no evidencia de integridad criptográfica.

Los nombres definitivos, conexiones, destinatarios y zona horaria se fijarán al crear los flujos en el entorno Power Automate del tenant.

### 3.3 Gobierno documental con Business Standard

- Usar versionado estándar de SharePoint, permisos de biblioteca/carpeta y Audit Standard como controles básicos, después de comprobar su configuración efectiva.
- Revisar grupos y accesos efectivos; separar el área laboral de la biblioteca fiscal general si no se puede garantizar el principio de mínimo privilegio.
- No declarar SharePoint WORM, archivo inmutable, retención fiscal reglamentaria o backup independiente sin comprobar licencias, configuración y pruebas de restauración.
- Business Standard no equivale a Purview avanzado. Audit Standard está incluido, pero retención de auditoría ampliada, políticas avanzadas y declaración de registros regulatorios pueden exigir E5/Purview u otros complementos.
- No aplicar etiquetas de retención ni plazos fiscales sin matriz aprobada por gestoría/asesoría y validación de licencia.

## 4. Plan de ejecución por fases

### Fase 0 — Congelar y revisar el cambio de código

- Revisar PR #1052 completa: 73 archivos, alcance, diferencias respecto de `main`, compatibilidad Wix/Velo y preservación de `/official/`.
- Comprobar que los artefactos AEAT oficiales no han sido modificados.
- Confirmar que no se incorporan rutas productivas habilitadas accidentalmente ni bypass QA.
- Mantener la PR Draft hasta superar revisión. No fusionar ni publicar Wix sin la autorización expresa requerida por las reglas del proyecto.

**Salida:** diff revisado y conjunto mínimo apto para despliegue controlado.

### Fase 1 — Validar Entra y secretos sin exponerlos

- Confirmar que el secreto activo de Entra corresponde al valor almacenado en Wix; no leer, imprimir ni transmitir el valor.
- Comprobar presencia de los cinco secretos y coherencia de tenant, client, site y drive mediante diagnóstico backend.
- Revalidar el grant de la app sobre el sitio exacto y el rol `write`. No ampliar a `Sites.ReadWrite.All` ni `Sites.FullControl.All`.
- Mantener el acceso delegado del conector separado de la identidad app-only de Wix.
- Evaluar `Lists.SelectedOperations.Selected` como endurecimiento posterior, únicamente si las operaciones Graph usadas están cubiertas y existe un procedimiento de transición probado. No cambiar el permiso actual durante la puesta en marcha.

**Salida:** token app-only y lectura del drive exacto confirmados desde Wix Runtime, sin revelar credenciales.

### Fase 2 — Prueba sintética de transporte

- Desplegar el código aprobado en Wix Draft/entorno de prueba.
- Ejecutar diagnóstico de solo lectura.
- Preparar un paquete homogéneo `SYNTHETIC_TEST`.
- Enviar únicamente a `_QA_SINTETICO` dentro de la biblioteca fiscal.
- Confirmar creación de carpeta, upload sin sobrescritura, read-back, hash idéntico y evento `C3_PACKAGE_VERIFIED`.
- Repetir el mismo envío para probar idempotencia/conflicto; simular error de Graph y verificar que Wix no bloquea la operación de origen.
- No usar datos personales ni documentos reales.

**Salida:** evidencia E2E reproducible, correlacionada por artifactId/traceId y sin duplicados ni mutación del origen.

### Fase 3 — Configurar Power Automate estándar

- Crear PA-C3-01 con conexión SharePoint y destino Teams/Outlook.
- Crear PA-C3-02 con recurrencia y resumen de recepciones.
- Revisar propietario de los flujos, conexión utilizada, permisos, zona horaria y política de continuidad si el creador deja la organización.
- Probar con paquete sintético y confirmar ejecución correcta e historial.
- No utilizar conectores HTTP Premium ni claves/API de Wix dentro de los flujos.

**Salida:** recepción notificada y resumen diario, ambos con conectores estándar.

### Fase 4 — Endurecimiento de SharePoint

- Revisar miembros reales de Propietarios, Integrantes y Visitantes.
- Restringir el área laboral y validar el acceso de gestoría/administración.
- Comprobar versionado, papelera/restauración, auditoría y configuración de uso compartido.
- Revisar etiquetas, retención, DLP y eDiscovery disponibles en el tenant y documentar explícitamente qué requiere licencia adicional.
- No cambiar permisos masivamente hasta disponer de matriz de roles y aprobación de acceso.

**Salida:** matriz de acceso aprobada y controles documentales probados.

### Fase 5 — Activación gradual y monitorización

- Primero activar solo la exportación sintética.
- Después habilitar paquetes internos de prueba con datos no productivos.
- Antes de cualquier dato real: validar contrato fiscal, modalidad VERI*FACTU/NO VERI*FACTU, contenido del snapshot, clasificación, metadatos y reglas de conservación.
- Activar trabajos programados únicamente tras verificar frecuencia, idempotencia, reintentos, límites y alerta de errores.
- Activar producción solo tras revisión fiscal/contable y aceptación de las pruebas.

**Salida:** operación monitorizada con procedimiento de recuperación y sin dependencia de Power Automate para el ciclo fiscal.

## 5. Criterios GO / NO-GO

GO de prueba sintética requiere todos los puntos:
- Token app-only obtenido desde Wix Runtime.
- Site y drive coinciden con el destino autorizado.
- Archivo sintético creado en la ruta QA.
- No se sobrescribe ningún archivo existente.
- Read-back SHA-256 coincide.
- Outbox Wix refleja PREPARED y VERIFIED.
- Power Automate notifica una sola recepción esperada.
- La repetición es idempotente y un fallo de Microsoft no bloquea Wix.
- El historial de ejecución y las evidencias son recuperables.

NO-GO para producción mientras falte cualquiera:
- Ejecución Runtime real.
- Configuración fiscal canónica y modalidad confirmada.
- Aprobación del contenido y clasificación de los paquetes productivos.
- Permisos efectivos, incluidos datos laborales.
- Retención/conservación adecuada y revisión profesional.
- Revisión final del código y autorización de despliegue.

## 6. Bloqueos externos concretos

1. **Despliegue Wix:** la función de diagnóstico está en una rama PR no fusionada ni acreditada en Runtime. No puede ejecutarse desde el sitio hasta que el código llegue al entorno autorizado.
2. **Power Automate:** no hay herramienta de administración de flujos disponible en la sesión. La configuración requiere abrir el portal del tenant y crear/conectar los flujos; no se debe fingir que están creados.
3. **Entra:** el grant puntual está documentado como concedido, pero hay que revalidarlo antes de la prueba de escritura.
4. **Purview:** la disponibilidad efectiva de controles avanzados y licencias no está verificada.
5. **Gobierno de acceso:** Visitantes e Integrantes aparecen en el ámbito fiscal y también en la carpeta laboral; la pertenencia de esos grupos debe revisarse antes de custodiar datos reales.

## 7. Referencias oficiales

- Power Automate con licencia Office 365/Business Standard: https://learn.microsoft.com/en-us/power-platform/admin/power-automate-licensing/faqs
- Matriz de licencias y conectores: https://learn.microsoft.com/en-us/power-platform/admin/power-automate-licensing/deep-dive-on-specific-license
- Preguntas de licenciamiento Microsoft: https://www.microsoft.com/licensing/faqs/8
- Purview service description y derechos de retención: https://learn.microsoft.com/en-us/office365/servicedescriptions/microsoft-365-service-descriptions/microsoft-365-tenantlevel-services-licensing-guidance/microsoft-purview-service-description
- Auditoría Standard/Premium: https://learn.microsoft.com/en-us/purview/audit-solutions-overview
- Permisos seleccionados de Graph: https://learn.microsoft.com/en-us/graph/permissions-selected-overview
- Arquitectura específica: [SHAREPOINT-REAL-ARCHITECTURE.md](../architecture/SHAREPOINT-REAL-ARCHITECTURE.md)

## 8. Registro de cambios de este plan

Este documento es un plan de ejecución y una fotografía del estado comprobado al 2026-12-11. No certifica que las fases pendientes se hayan ejecutado. Cada avance deberá actualizar [STATE-NOW.md](../STATE-NOW.md) con fecha, SHA, evidencia y resultado real.


## Addendum de verificación operativa — 2026-12-11 03:23 CET

### Lecturas realizadas en esta sesión
- SharePoint `get_profile` confirma sesión delegada `admin@marianmadrid.es`.
- `get_site` confirma `MarianMadridCumplimiento` en el host `marianmadrid.sharepoint.com`.
- `list_site_drives` devuelve exactamente las bibliotecas `Documentos` y `MarianMadrid_RegistroFiscal`. El drive fiscal coincide con el ID fijado en este plan.
- La raíz de `MarianMadrid_RegistroFiscal` devuelve las ocho carpetas funcionales previstas. En `08_Auditoria_y_Trazabilidad` se confirman `ADRs_Decisiones_Arquitectura`, `Alertas_Sistema` y `Logs_Integridad_HashChain`; las dos últimas tienen `childCount=0`.
- La lectura de permisos del root de la biblioteca fiscal confirma grupos Propietarios=`owner`, Integrantes=`write` y Visitantes=`read`. No se inspeccionó la pertenencia individual de los grupos ni se modificó ningún permiso.
- No se ha ejecutado carga, creación de carpeta, modificación de metadatos ni escritura en SharePoint durante esta sesión.

### Estado actualizado de código y pruebas
- PR #1052: abierta, Draft, sin merge; HEAD consultado `a0b94c27dfb063f6c3139f3e4de30981a81aed94`.
- Workflows para ese HEAD: Backend offline quality gates SUCCESS (Layer 1, Layer 2, suite completa, verificaciones SDK Wix y ESLint); AEAT XML/XSD SUCCESS; Secret scanning SUCCESS.
- `npm audit` y carga del informe de auditoría aparecen como SKIPPED en el workflow backend; no deben contabilizarse como pruebas superadas.
- Los tests actuales de `sharePointGraph.js` son principalmente contractuales/estáticos. No prueban el token app-only real, la carga, el read-back ni el SHA-256 contra SharePoint desde Wix Runtime.

### Decisión de ejecución
- No se ha encontrado una herramienta conectada para crear/editar flujos Power Automate en este entorno. Por tanto PA-C3-01 y PA-C3-02 siguen pendientes; no se afirma que estén creados.
- La conexión SharePoint disponible es delegada. No equivale al client-credentials app-only que debe usar Wix.
- No crear una lista SharePoint adicional para el Outbox. El estado PREPARED/VERIFIED y los reintentos permanecen en Wix `RegistroIntegracion`.
- No desplegar ni fusionar PR para desbloquear la prueba: antes se requiere revisión final del diff y decisión de despliegue. La prueba app-only se ejecutará desde Wix Draft cuando el diagnóstico esté desplegado de forma autorizada.
- No utilizar el área laboral para documentos reales hasta comprobar miembros efectivos y aislamiento. No aplicar retenciones ni declarar WORM con la evidencia actual.

### Siguiente secuencia de trabajo
1. Revisar la PR y aislar un conjunto mínimo de cambios Capa 3 que no dependa de la integración AEAT aún no aprobada.
2. Revalidar desde Entra el grant `Sites.Selected` al sitio exacto y verificar de forma segura la coherencia de los cinco secretos de Wix sin revelar sus valores.
3. Desplegar únicamente el diagnóstico de lectura en Wix Draft mediante el proceso autorizado; ejecutar `verifyExternalSharePointConnection` y registrar resultado sanitizado.
4. Solo con `READ_ACCESS_VERIFIED`, ejecutar una prueba sintética controlada en `_QA_SINTETICO`: crear, cargar sin sobrescritura, leer, comparar SHA-256 y registrar PREPARED/VERIFIED en Wix.
5. Configurar manualmente PA-C3-01 y PA-C3-02 en Power Automate con conectores estándar SharePoint/Teams/Outlook, sin HTTP Premium; probar historial y destinatarios antes de activar.
6. Revisar versionado, Audit Standard, papelera/restauración, uso compartido y grupos efectivos. Separar laboral antes de cualquier dato real.

El resultado de esta sesión es **acceso delegado confirmado y CI offline confirmado; integración app-only, flujos y custodia E2E todavía NO demostrados**. La decisión productiva sigue siendo NO-GO.


## Addendum de endurecimiento C3 — 2026-12-11

### Cambio aplicado en la rama de integración
- `src/backend/exports/sharePointGraph.js`: la entrega a SharePoint ahora falla cerrada antes de leer secretos o llamar a Graph si el manifiesto no declara simultáneamente `dataClassification=SYNTHETIC_TEST`, `artifactPurpose=ACCOUNTING_REVIEW_DRAFT` y `legalUseStatus=INTERNAL_DRAFT_ONLY`.
- Se elimina la ruta de escritura `PRODUCTION_CANDIDATE` hacia `05_Paquetes_Gestoria_Trimestral`. El transporte C3 solo puede crear/usar `_QA_SINTETICO` hasta que exista aprobación fiscal, pruebas Runtime completas y autorización formal de producción.
- El diagnóstico app-only conserva en su resultado sanitizado los hitos `tokenAcquired` y `siteAccessible` incluso si falla una fase posterior; evita informar falsamente que el token no se obtuvo cuando el rechazo sucede al consultar el sitio.
- `src/backend/tests/sharePointGraph.contract.test.mjs` incorpora contratos para la restricción sintética, la prohibición de los marcadores de borrador y la fidelidad de los hitos de diagnóstico.
- Commits de cambio: `69bf7fe3704c0fd9ecf9d94a5489952db3db73f4` (código) y `48274e8dd0a86fd9fc141e0ec4a871d50a95a692` (test). HEAD PR: `48274e8dd0a86fd9fc141e0ec4a871d50a95a692`.

### Validación y límites
- Se verificó por lectura posterior que ambos archivos contienen los cambios y que PR #1052 sigue Draft, abierta y sin merge.
- No se recibió todavía ningún workflow de CI asociado al nuevo HEAD; por tanto este cambio **no se declara probado por CI**. Los workflows SUCCESS del HEAD anterior no validan estos commits nuevos.
- No se ejecutó Node/Velo Runtime en Wix ni llamada Graph app-only; no se escribió en SharePoint.
- El endurecimiento reduce el riesgo de una futura entrega accidental a la ruta de gestoría, pero no sustituye revisión completa de PR ni E2E.


## Addendum — cierre de deuda offline C3 — 2026-12-11

- Se corrige el fixture de integración Graph para incluir artifactPurpose=ACCOUNTING_REVIEW_DRAFT y legalUseStatus=INTERNAL_DRAFT_ONLY, requeridos por el bloqueo fail-closed. No se relaja la política sintética.
- sharePointGraph.js limita cada paquete C3 a 4 MiB antes de recuperar secretos o invocar Graph.
- Las lecturas Graph idempotentes (GET) reintentan hasta dos veces ante 429/500/502/503/504 y respetan Retry-After hasta 1 segundo. No se reintentan automáticamente operaciones POST o PUT, para evitar duplicados cuando el resultado remoto sea incierto.
- Se añaden pruebas offline para token obtenido + 403 de sitio, retry 429, seguimiento de @odata.nextLink, upload 413, respuesta 201 sin item.id y límite de tamaño.
- Se añade prueba de Outbox que acredita eventos append-only PENDING y VERIFIED para el mismo artefacto sin actualizar el evento inicial.
- Pendiente: ejecutar Actions sobre el commit resultante y corregir cualquier fallo observado. Ningún test offline sustituye la prueba Wix Runtime → Graph real.


## Revalidación operativa M365 — 2026-12-11 (sesión posterior)

- Identidad delegada del conector SharePoint confirmada: `admin@marianmadrid.es`. Esta sesión acredita acceso delegado, no la identidad app-only de Wix.
- Sitio `MarianMadridCumplimiento` y biblioteca `MarianMadrid_RegistroFiscal` resueltos de nuevo. El ID de biblioteca coincide con el configurado en la arquitectura; `Documentos` es un drive distinto y no debe usarse como destino alternativo.
- La raíz de la biblioteca vuelve a mostrar las ocho carpetas funcionales. No existe `_QA_SINTETICO`; no se ha creado porque la acción de creación disponible no permite fijar inequívocamente el drive fiscal y podría resolver contra la biblioteca predeterminada del sitio.
- Lectura de permisos efectivos en `05_Paquetes_Gestoria_Trimestral`, `07_Laboral_RD8_2019` y `08_Auditoria_y_Trazabilidad`: Propietarios = owner, Integrantes = write, Visitantes = read. No se expandió la membresía de grupos. Mantener bloqueada la ingesta de información laboral y evitar datos reales en 05 hasta aislar permisos y revisar miembros.
- En `05_Paquetes_Gestoria_Trimestral` solo se observó la subcarpeta `2026-T4`; en `07_Laboral_RD8_2019`, `2026`. En `08_Auditoria_y_Trazabilidad` existen las carpetas ADRs, Alertas y Logs; Alertas y Logs están vacías. La carpeta ADRs contiene un archivo Markdown con historial 1.0 y 2.0; esto acredita historial de versiones de ese archivo, no la política de versionado/retención de toda la biblioteca.
- El catálogo Graph de etiquetas de sensibilidad devolvió cero etiquetas. Es resultado del catálogo accesible al conector, no prueba de ausencia de licencia o de configuración completa de Purview.
- Búsqueda del complemento Power Automate no encontró una integración instalable/operable desde esta sesión. No hay herramienta conectada para crear o administrar cloud flows; PA-C3-01/02 siguen pendientes de creación manual en el portal Power Automate.
- GitHub PR #1052: abierta, Draft, sin merge; HEAD `8e1eba8b548235f357bf62ffdb100839f0220cfc`; 244 commits y 76 archivos cambiados. GitHub devuelve `mergeable=false`, por lo que requiere diagnóstico del estado de merge antes de cualquier revisión final. Los cuatro workflows del HEAD consultado figuran SUCCESS.
- Sin escritura de archivos en SharePoint, cambios de ACL, cambios de secretos/Entra, configuración Purview, creación de flujos, despliegue Wix ni envío AEAT. Estado operativo: NO-GO para datos reales.
