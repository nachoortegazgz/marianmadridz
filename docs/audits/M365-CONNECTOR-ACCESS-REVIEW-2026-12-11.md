# Auditoría M365 — conectores, SharePoint y límites de configuración

**Fecha de revisión:** 2026-12-11  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD de `main` al inicio de la revisión:** `3394928af5f4ae2615daeb3a90c5d547987ee490`  
**Sitio:** [Marian Madrid - Archivo de Cumplimiento](https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento)

## Resumen ejecutivo

Las conexiones delegadas de SharePoint, Teams y Outlook están operativas para lectura y determinadas operaciones de escritura, pero no equivalen a administración del tenant Microsoft 365. Se ha podido inspeccionar el sitio y sus bibliotecas; no se ha podido demostrar ni cambiar la configuración de Entra ID, Purview, permisos globales de SharePoint, ni Power Automate. No se han alterado datos, ACL, bibliotecas, flujos ni políticas del tenant.

## Identidad y permisos de ChatGPT

- SharePoint, Teams y Outlook devuelven el perfil `Admin Marian Madrid`, `admin@marianmadrid.es`.
- En los tres conectores, el permiso específico de ChatGPT está en **Allow read actions**: lectura permitida y confirmación requerida antes de escrituras.
- Permiso global observado: **Allow low-risk actions**.
- Se mantienen estos controles; no se elevan a acceso completo ni se relajan confirmaciones.
- Las conexiones OAuth muestran scopes de lectura/escritura de archivos, correo, Teams y tareas, pero **SharePoint no muestra `Sites.ReadWrite.All`**. El scope `Files.ReadWrite.All` no acredita por sí solo administración de permisos del sitio ni escritura de listas.
- Los perfiles y scopes corresponden a las conexiones actuales; no prueban roles de administrador global, SharePoint, Purview o Entra.

## SharePoint — inventario comprobado

Sitio resuelto: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.

Bibliotecas encontradas:
1. `MarianMadrid_RegistroFiscal` — biblioteca independiente, con carpetas fiscales como facturación emitida/recibida, cierres Z, libros AEAT, paquetes de gestoría, inventario, laboral y auditoría.
2. `Documentos` — biblioteca general. En su raíz existe una carpeta `MarianMadrid_RegistroFiscal`, además de `Documentacion_Empresa` y `2026`.

### Riesgos y correcciones pendientes

- Hay una duplicidad de nombre entre una biblioteca fiscal y una carpeta fiscal bajo Documentos. No mover, renombrar ni borrar hasta definir el destino canónico y revisar referencias existentes.
- La lectura de permisos de ambas bibliotecas devolvió una entrada del grupo de miembros con roles vacíos; no proporciona una matriz ACL efectiva interpretable. Se requiere comprobación desde SharePoint Admin Center y pruebas con identidades reales.
- El catálogo consultado de etiquetas de sensibilidad devolvió cero entradas. Esto no demuestra que Purview no tenga etiquetas o políticas en el tenant; requiere revisión administrativa.
- No se ha verificado versionado, auditoría, retención, Records Management, DLP, acceso externo ni protección contra modificación/eliminación.
- No crear una carpeta QA bajo la biblioteca fiscal actual como si estuviera aislada: heredaría potencialmente permisos. La separación QA debe acreditarse con ACL independientes o biblioteca/sitio dedicado.

## Disponibilidad de administración M365

- No se encontró una conexión administrativa utilizable para Microsoft Entra ID ni Microsoft Purview.
- La búsqueda de aplicaciones no encontró un conector Power Automate instalado/conectado. No se han inspeccionado ni modificado flujos.
- No se ha cambiado el registro de aplicación, permisos API, consentimientos de administrador, secretos, certificados, políticas de acceso condicional ni configuración de tenant.
- La identidad conectada no debe confundirse con un rol administrativo.

## Acciones ejecutadas en esta revisión

- Verificación de perfiles de Outlook y Teams.
- Inspección de permisos y scopes de los conectores SharePoint, Teams y Outlook.
- Resolución del sitio, inventario de bibliotecas y listas visibles.
- Inspección de las entradas de permisos disponibles en las dos bibliotecas.
- Consulta del catálogo de etiquetas de sensibilidad.
- No se ha escrito ni eliminado ningún elemento en SharePoint; no se han modificado ACL ni políticas.
- No se ha activado Power Automate, automatización de entrega, ni producción.

## Plan correctivo priorizado

### P0 — Administración y acceso
1. Un administrador autorizado del tenant debe revisar el registro de aplicación usado por la integración y confirmar el modelo de permisos delegado/app-only.
2. Conceder únicamente el permiso mínimo requerido para el transporte previsto; validar consentimiento administrativo y permisos efectivos sobre el sitio. No asumir que `Sites.ReadWrite.All` debe concederse de forma global si puede usarse un alcance site-specific.
3. Confirmar roles de SharePoint Admin, Global Reader/Administrator y Purview de la identidad operadora; no compartir contraseñas ni secretos.
4. Confirmar si el tenant dispone de Purview, licencias y etiquetas publicadas.

### P1 — Gobierno SharePoint
1. Designar por escrito la biblioteca canónica de fuentes originales; mantener intacto el histórico.
2. Inventariar ACL de sitio, bibliotecas y carpetas, incluidos enlaces de uso compartido y grupos.
3. Separar fuentes originales, derivados de gestoría y datos laborales mediante bibliotecas/sitios y permisos comprobables.
4. Activar y probar versionado, auditoría, retención y protección de registros según licencias y requisitos aplicables.
5. Crear QA aislado solo después de comprobar ACL independientes.

### P1 — Aplicaciones y automatización
1. Mantener SharePoint, Teams y Outlook en lectura con confirmación antes de escritura mientras no haya un plan de cambios aprobado.
2. Conectar Power Automate únicamente cuando esté disponible la integración autorizada y revisar todos los flujos existentes antes de crear o activar otros.
3. Limitar cualquier futuro flujo a recepción/validación técnica, alertas y tareas; no modificar Wix, fuentes originales ni datos fiscales.
4. Probar entrega sintética, idempotencia, hash SHA-256, read-back y recuperación antes de habilitar cualquier automatización.

## Estado

**NO-GO para automatización de producción y cambios de permisos del tenant.** Las conexiones delegadas permiten inspección y algunas operaciones acotadas, pero no se ha demostrado administración M365 suficiente para aplicar con seguridad las correcciones de ACL, Purview o Entra. El sitio Wix sigue siendo SSOT; SharePoint es la capa externa de custodia, no el generador de registros fiscales.


## Addendum de verificación operativa Wix ↔ SharePoint — 2026-12-11 10:36 CET

### Decisión del propietario: una única biblioteca para QA y producción

La biblioteca canónica para desarrollo, QA y futura producción es **MarianMadrid_RegistroFiscal**, en el sitio MarianMadridCumplimiento. No se creará una segunda biblioteca ni se trasladará el destino a Documentos. QA y producción se separarán mediante rutas y permisos dentro de esta misma biblioteca. La carpeta de QA propuesta por el código es **_QA_SINTETICO**; debe tener permisos únicos y restringidos antes de habilitar cargas.

### Inventario real de la biblioteca

- La raíz devuelve seis carpetas: 01_Facturacion_Emitida, 02_Facturacion_Recibida_Proveedores, 03_Cierres_Z_Diarios, 04_Libros_Registro_AEAT, 06_Inventario_y_Stock y 08_Auditoria_y_Trazabilidad.
- En las rutas inspeccionadas de facturación emitida/recibida, cierres Z, libros e inventario no se encontraron archivos fiscales.
- 08_Auditoria_y_Trazabilidad/ADRs_Decisiones_Arquitectura contiene un único documento: ADR-2026-10-04-001-Metadatos-Condicionales.md (1.713 bytes).
- La búsqueda exacta de _QA_SINTETICO no devolvió resultados.
- Por tanto, en el contenido visible de esta biblioteca no se identificó un lote QA previo que reiniciar. El ADR es evidencia de arquitectura, no un artefacto de prueba; se conserva. No se borran registros Wix ni se resetea CMS.

### ACL observada — bloqueo P0

La lectura de permisos del elemento raíz de la biblioteca y de 01_Facturacion_Emitida devuelve estos grupos:

| Grupo SharePoint | Rol observado |
|---|---|
| Propietarios Marian Madrid - Archivo de Cumplimiento | owner |
| Visitantes de la Marian Madrid - Archivo de Cumplimiento | read |
| Integrantes de la Marian Madrid - Archivo de Cumplimiento | write |

El grupo general Integrantes conserva escritura. No se ha acreditado aislamiento de _QA_SINTETICO, ni permisos únicos en la biblioteca, ni una matriz de acceso por identidad. No habilitar carga sintética mientras este permiso siga sin revisar. El conector disponible permite leer permisos, pero no ofrece una operación para romper herencia, retirar grupos o administrar ACL; la corrección requiere SharePoint Admin/Owner en el centro de administración o una conexión administrativa autorizada.

### Wix — CMS, automatizaciones y secretos (lectura)

- Sitio: MetaSite 188bed94-177c-4bc9-a9f0-35080d874f3e; estado devuelto por el contexto Wix: Draft; Velo activo.
- CMS: 42 colecciones, 13 NATIVE y 29 WIX_APP. La consulta de las 13 colecciones nativas devuelve estos recuentos: CajaActual 1; CitasF2 17; ComplementosCatalogo 36; ConfigRegistroJornada 1; ControlOperativo 128; HistoricoCierresZ 1; LibroAsientosContablesDetalle 3; MapaStaff 7; MovimientosCaja 1; RegistroIntegracion 2; RegistrosHorariosStaff 0; ServiciosCatalogo 95; TransaccionesTPV 1. Estos recuentos no clasifican por sí solos todos los registros como reales o sintéticos.
- Los dos elementos de RegistroIntegracion observados proceden de TPV_CUSTOM_QA, tienen deliveryStatus=NOT_SENT y cero intentos. CajaActual contiene un registro PRUEBA; TransaccionesTPV contiene un registro SANDBOX/PRUEBA/SIMULATED; HistoricoCierresZ está marcado SIMULATED y NOT_SENT; los tres elementos de LibroAsientosContablesDetalle están marcados SIMULATED_ONLY y NOT_SENT. Se conservan.
- La consulta devuelve 161 automatizaciones; las automatizaciones propias de origen USER o APPLICATION se encuentran inactivas. No se creó, editó ni activó ninguna automatización.
- Secrets Manager se consultó solo por metadatos: están presentes los nombres MM_GRAPH_TENANT_ID, MM_GRAPH_CLIENT_ID, MM_GRAPH_CLIENT_SECRET, MM_GRAPH_SITE_ID y MM_GRAPH_DRIVE_ID. Falta MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY; también existe el nombre adicional MM_GRAPH_FOLDER_PATH. No se leyó ningún valor secreto.
- La ausencia de la bandera QA mantiene bloqueada la ruta de carga sintética. No crearla ni establecerla en true hasta restringir y verificar las ACL de la biblioteca/ruta QA.

### Código de integración y alcance

- src/backend/exports/sharePointGraph.js usa autenticación app-only de Microsoft Graph, valida que el drive sea MarianMadrid_RegistroFiscal, restringe la ruta actual a _QA_SINTETICO, exige SYNTHETIC_TEST y la bandera MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY=true, y realiza read-back con SHA-256.
- El exportador heredado (exportContract.js) prepara un paquete trimestral normalizado/agregado; no es el canal raw-source aprobado por el ADR. No habilitarlo como captura de eventos atómicos.
- No hay evidencia de sincronización del código a Wix Runtime, de un grant Graph app-only Sites.Selected con rol efectivo write sobre el sitio, ni de upload/read-back real.
- Los conectores ChatGPT SharePoint, Teams y Outlook Email permanecen en Allow read actions: lectura sin preguntar y confirmación antes de cambios. Las conexiones registran Files.ReadWrite.All y Sites.Read.All, pero no Sites.ReadWrite.All; esto no acredita administración de permisos del sitio.
- No se encontró una conexión administrativa utilizable para Entra ID, Purview o Power Automate. No se modificaron flujos, ACL, app registrations, consentimientos, secretos, Wix CMS ni archivos SharePoint.

### Estado y gate de salida

**NO-GO para carga QA y producción.** Antes de cualquier prueba de escritura: (1) SharePoint Admin/Owner debe restringir la biblioteca y configurar permisos únicos para _QA_SINTETICO; (2) verificar que el principal app-only de Wix tiene solo el permiso site-specific necesario y que el drive ID apunta a esta biblioteca; (3) crear la bandera QA únicamente en el entorno de desarrollo; (4) ejecutar una carga sintética no destructiva, comprobar ausencia de sobrescritura, read-back y SHA-256; (5) probar idempotencia y recuperación. Producción seguirá bloqueada hasta que exista un canal raw-source por dominio, ACL y controles de retención/auditoría verificados, y aceptación operativa.

La decisión de usar una única biblioteca no autoriza a compartir sus permisos de QA con toda la membresía del sitio. El acceso de ChatGPT en producción debe permanecer de solo lectura; el servicio Wix debe limitarse a la operación de archivo estrictamente necesaria, sin modificar ni borrar las fuentes originales.
