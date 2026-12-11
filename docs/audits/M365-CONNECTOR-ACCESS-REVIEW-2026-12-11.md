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
