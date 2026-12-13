# Revalidación de acceso M365, Wix y Power Automate — 2026-12-13

## Resultado ejecutivo

Se confirmó el perfil delegado de SharePoint como Marian Madrid (`marian@marianmadrid.onmicrosoft.com`) y se identificó sin ambigüedad la biblioteca fiscal correcta. El contexto Wix del espacio Partner permite resolver el sitio Marian Madrid Peluquería y Estética y confirma Velo y las aplicaciones necesarias. En esta sesión no hay acciones administrativas invocables de Power Automate ni operaciones SharePoint de creación de carpetas que acepten el driveId exacto. No se realizaron escrituras externas.

## SharePoint — identidad y destino exacto

- Perfil devuelto por el conector SharePoint: Marian Madrid, `marian@marianmadrid.onmicrosoft.com`.
- Sitio: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Biblioteca destino: `MarianMadrid_RegistroFiscal`.
- Drive ID exacto: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- List ID: `e5041520-5d71-46fa-9553-cb2c74faaf01`.
- En el mismo sitio hay otra biblioteca, `Documentos`, con drive ID distinto: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S`.

La enumeración del drive exacto `MarianMadrid_RegistroFiscal` devuelve seis raíces físicas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `06_Inventario_y_Stock` y `08_Auditoria_y_Trazabilidad`. Las raíces `05_Paquetes_Gestoria_Trimestral` y `07_Laboral_RD8_2019` no aparecen físicamente en esta lectura. Se mantiene el esquema lógico aprobado de exactamente ocho raíces y la prohibición de `09_Eventos_Operativos_Raw`.

### Límite de escritura

Las acciones de creación de carpetas disponibles aceptan hostname, site path y ruta relativa, pero no `driveId` ni `driveItemId`. Como el sitio contiene dos bibliotecas, no se puede demostrar que la operación path-based escriba en `MarianMadrid_RegistroFiscal`; podría usar `Documentos`. Por seguridad no se invocó. No se crearon carpetas, listas, columnas, índices ni vistas. Las acciones de lectura exacta por drive ID sí están disponibles.

No hay en el catálogo de herramientas de esta sesión operaciones de administración de columnas/listas, versionado, retención, Records Management, DLP o ACL completas. No se infiere su estado ni se han modificado.

## Wix — contexto accesible

El contexto Wix devuelve el espacio Partner `Nacho Ortega WORKSPACE` (`nachoortegazgz@gmail.com`) y el sitio gestionado `Marian Madrid Peluquería y Estética`:
- Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- Velo: habilitado.
- Editor: clásico.
- Zona horaria: `Europe/Madrid`; moneda: `EUR`; idioma: `es-ES`.
- Aplicaciones: Wix Bookings, Wix Stores Catalog V3, Wix Payments, Wix Invoices V1, Wix Forms & Payments, Members Area, Blog y Gift Cards.

El perfil Wix del espacio Partner no es el perfil M365 de Marian; sin embargo, el contexto autenticado sí resuelve el sitio exacto de Marian bajo administración Partner. Esta comprobación fue de lectura; no se modificó Wix ni se ejecutaron eventos, automatizaciones o pagos.

## Power Automate — capacidad de esta sesión

Se buscó una integración/acción de Power Automate y se inspeccionó el catálogo de herramientas. No hay acciones disponibles aquí para listar, crear, editar, importar, exportar, activar o ejecutar flujos, ni para administrar soluciones o connection references. Por tanto, PA-01..PA-05 permanecen como diseño documentado; no se afirma que existan en el tenant.

El diseño vigente está en [POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN](../architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md). No se creó ningún flujo ni se cambió una conexión.

## Estado de seguridad

- `EXTERNAL_INTEGRATION_READ_ONLY=true` se conserva.
- No se modificaron Wix, SharePoint, Power Automate, Entra, ACL, secretos, automatizaciones, datos ni históricos.
- No se escribieron payloads sintéticos ni reales.
- No se habilitó el writer raw ni el E2E.
- Producción permanece **NO-GO**.

## Siguiente habilitación necesaria

1. Proporcionar una acción Graph/SharePoint de creación de carpeta por `driveId` exacto y administración de columnas/índices, o acceso administrativo equivalente desde el perfil de Marian.
2. Habilitar acceso administrativo al entorno Power Platform correcto con herramientas de gestión de soluciones y cloud flows; verificar identidad, licencias, DLP y connection references antes de crear.
3. Mantener el sitio Wix accesible a través del Partner workspace, pero capturar fixtures auténticos de eventos en QA antes de conectar productores.
4. Implementar y probar el writer raw append-only, SHA-256/read-back e idempotencia en QA aislado antes de cualquier activación productiva.