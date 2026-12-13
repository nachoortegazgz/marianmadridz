# Ejecución M365 — provisión de carpetas SharePoint (2026-12-13)

> **AVISO DE SUPERSESIÓN (2026-12-13):** Este procedimiento es histórico y no debe ejecutarse. El script `Provision-MarianaMadridFiscalFolders.ps1` apunta al sitio histórico `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal`; no aprovisiona el sitio QA RAW. El árbol QA separado está documentado en [SHAREPOINT-RAW-QA-PROVISIONING](../operations/SHAREPOINT-RAW-QA-PROVISIONING.md) y consta como creado/read-back. El transporte RAW actual usa el sitio QA dedicado, biblioteca `Documents` y grant `Sites.Selected: write`; el transporte C3 histórico es independiente. No crear `_QA_SINTETICO` ni nuevas raíces en la biblioteca histórica. Completar inventario recursivo, mapa raw/derivados y ACL antes de cualquier cambio. Ver [auditoría de ejecución M365 2026-12-13](../audits/2026-12-13-M365-CURRENT-SESSION-EXECUTION.md).

## Estado real

**Vía seleccionada: PowerShell 7 + Microsoft Graph.** El script está preparado para provisionar y verificar las ocho raíces canónicas en la biblioteca exacta. Esta sesión no ha escrito en SharePoint: no se afirma que las carpetas estén creadas.

Script: `scripts/m365/Provision-MarianaMadridFiscalFolders.ps1`.

El script usa `Connect-MgGraph` con `Sites.ReadWrite.All`, verifica tenant y cuenta, confirma que el drive ID pertenece al site ID canónico y que su nombre es `MarianMadrid_RegistroFiscal`, crea las raíces ausentes y vuelve a leer cada elemento por su ID para verificar nombre, tipo folder, ID y webUrl.

## Destino exacto

- Sitio: https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`
- Biblioteca: `MarianMadrid_RegistroFiscal`
- Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`
- Cuenta prevista: `marian@marianmadrid.onmicrosoft.com`

Se utiliza el site y drive exactos ya identificados para evitar escribir en la biblioteca predeterminada `Documentos`.

## Canon: exactamente ocho raíces

El script crea las ocho raíces de negocio directamente en la raíz de la biblioteca, en este orden:

1. `01_Facturacion_Emitida`
2. `02_Facturacion_Recibida_Proveedores`
3. `03_Cierres_Z_Diarios`
4. `04_Libros_Registro_AEAT`
5. `05_Paquetes_Gestoria_Trimestral`
6. `06_Inventario_y_Stock`
7. `07_Laboral_RD8_2019`
8. `08_Auditoria_y_Trazabilidad`

Este listado coincide con `docs/architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md` y `docs/STATE-NOW.md`. No se crean raíces alternativas como `02_Transacciones_TPV_Raw`, `03_Reservas_Online_eCom` o `04_Fiscal_VeriFactu`: los eventos raw se enrutan bajo `08_Auditoria_y_Trazabilidad`, inventario bajo `06_Inventario_y_Stock` y laboral bajo `07_Laboral_RD8_2019`. `05_Paquetes_Gestoria_Trimestral` queda reservada exclusivamente a derivados de gestoría.

### Contenedor técnico QA sintético

`_QA_SINTETICO` es una carpeta auxiliar técnica de sandbox, no una novena raíz de negocio ni parte del mapa SSOT. Se crea también en la raíz de la biblioteca porque `sharePointGraph.js` utiliza esa ruta para aislar las pruebas sintéticas. Su prefijo `_` y su función técnica la distinguen de las ocho raíces canónicas.

## Ejecución

Desde PowerShell 7, en la raíz del repositorio:

~~~powershell
Install-Module Microsoft.Graph.Authentication -Scope CurrentUser
.\scripts\m365\Provision-MarianaMadridFiscalFolders.ps1
~~~

Iniciar sesión como `marian@marianmadrid.onmicrosoft.com` cuando Microsoft Graph lo solicite. El script detiene la ejecución si el tenant no coincide o si la cuenta devuelta por Graph es distinta de la esperada.

## Criterio de aceptación y límites

- La salida debe mostrar nueve filas (ocho raíces de negocio y el contenedor técnico `_QA_SINTETICO`) con estado `Creada` o `Ya existía`, `IdGraph` y `WebUrl`.
- Cada carpeta se vuelve a consultar mediante `GET /drives/{driveId}/items/{itemId}` antes de mostrarse como verificada.
- Reejecutar el script no duplica carpetas.
- No se ejecutan cargas, lecturas de archivos, SHA-256, Wix ni flujos Power Automate.
- La creación de las ocho carpetas no certifica QA sintética, upload/read-back, checksum ni integración Wix→SharePoint.
- No se modifican ACL, retención, históricos ni datos de producción.

## Resultado de esta actualización

Script y procedimiento alineados con las ocho raíces SSOT y el contenedor técnico auxiliar `_QA_SINTETICO`. La creación física y las pruebas de integración siguen pendientes de ejecución por la cuenta M365 indicada; no se inventan IDs de carpetas ni webUrl.
