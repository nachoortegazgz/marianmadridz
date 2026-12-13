# Ejecución M365 — provisión de carpetas SharePoint (2026-12-13)

## Estado real

**Vía seleccionada: Vía 2 (PowerShell + Microsoft Graph).** En esta sesión no hay una acción Graph genérica invocable para ejecutar el POST de creación de \`driveItem\` en SharePoint. No se ha escrito en SharePoint desde esta sesión y no se afirma que las carpetas estén creadas.

Script preparado: \`scripts/m365/Provision-MarianaMadridFiscalFolders.ps1\`.

El script usa \`Connect-MgGraph\` con \`Sites.ReadWrite.All\`, verifica tenant y cuenta, consulta el drive por su ID canónico (sin \`/me/drive\` ni drive predeterminado), crea las carpetas ausentes en la raíz y vuelve a leer cada elemento por su ID para verificar nombre, tipo folder, ID y \`webUrl\`.

## Destino exacto

- Sitio: \`https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento\`
- Site ID: \`marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba\`
- Biblioteca: \`MarianMadrid_RegistroFiscal\`
- Drive ID: \`b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B\`
- Cuenta prevista: \`marian@marianmadrid.onmicrosoft.com\`

La ruta \`/sites/MarianMadrid_RegistroFiscal\` indicada en la solicitud no es el site path canónico observado. El script usa el sitio y drive exactos ya identificados para evitar escribir en \`Documentos\` u otra biblioteca.

## Carpetas raíz requeridas

1. \`_QA_SINTETICO\`
2. \`01_Cierres_Diarios_Z\`
3. \`02_Transacciones_TPV_Raw\`
4. \`03_Reservas_Online_eCom\`
5. \`04_Fiscal_VeriFactu\`
6. \`05_Paquetes_Gestoria_Trimestral\`

Todas se crean directamente en la raíz del drive \`MarianMadrid_RegistroFiscal\`. La carpeta 05 queda reservada exclusivamente a derivados C3 de gestoría; no depositar eventos raw en ella.

## Ejecución

Desde PowerShell 7:

~~~powershell
Install-Module Microsoft.Graph.Authentication -Scope CurrentUser
.\scripts\m365\Provision-MarianaMadridFiscalFolders.ps1
~~~

Iniciar sesión como \`marian@marianmadrid.onmicrosoft.com\` cuando Microsoft Graph lo solicite. El script detiene la ejecución si el tenant no coincide o si la cuenta devuelta por Graph es distinta de la esperada.

## Criterio de aceptación y límites

- La salida debe mostrar seis filas con estado \`Creada\` o \`Ya existía\`, \`IdGraph\` y \`WebUrl\`.
- Cada carpeta se vuelve a consultar mediante \`GET /drives/{driveId}/items/{itemId}\` antes de mostrarse como verificada.
- Reejecutar el script no duplica carpetas.
- No se ejecutan cargas, lecturas de archivos, SHA-256, Wix ni flujos Power Automate.
- **\`_QA_SINTETICO\` NO está todavía certificada como lista para upload + read-back + checksum desde Wix.** Solo podrá marcarse lista tras ejecutar el script y completar una prueba sintética real de escritura, lectura y comparación SHA-256 en el mismo drive.
- No se modifican ACL, retención, históricos ni datos de producción.

## Resultado de esta actualización

Script y procedimiento documentados en el repositorio. La creación física y la prueba de integración siguen pendientes de ejecución por la cuenta M365 indicada; no se inventan IDs de carpetas ni \`webUrl\`.
