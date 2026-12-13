# Provisión de SharePoint QA — destino canónico

**Estado:** procedimiento vigente para preparar estructura; la ejecución física y las ACL deben acreditarse por separado.  
**Autoridad:** [STATE-NOW](../STATE-NOW.md), [QA-TESTING-POLICY](../QA-TESTING-POLICY.md), [PROJECT-CANON](../PROJECT-CANON.md).

## Destino invariable

- Sitio: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Biblioteca: `MarianMadrid_RegistroFiscal`.
- Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- Identidad delegada prevista para provisión: `admin@marianmadrid.es`; el script comprueba la identidad de sesión antes de escribir.
- No usar la biblioteca `Documentos`, el sitio `marianmadrid-QA-Sintetico-Integraciones`, ni ningún ID/grant asociado a esos recursos.

## Rutas físicas compatibles con el código

El contrato vigente `src/backend/exports/sharePointGraph.js` inserta `_QA_SINTETICO` después de la raíz funcional. El provisionador crea/verifica cuatro raíces QA y once destinos terminales: un C3 y diez RAW para el periodo mensual seleccionado. No crea archivos ni registros de negocio. Por defecto usa 2026/12; se puede cambiar con `-Year` y `-Month`.

| Dominio | Ruta |
|---|---|
| C3 sintético derivado | `05_Paquetes_Gestoria_Trimestral/_QA_SINTETICO` |
| RAW inventario | `06_Inventario_y_Stock/_QA_SINTETICO/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/{AAAA}/{MM}` |
| RAW laboral | `07_Laboral_RD8_2019/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/{AAAA}/Registros_Horarios_Mensuales/{MM}` |
| RAW operativo | `08_Auditoria_y_Trazabilidad/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/{dominio}/{AAAA}/{MM}` (ocho dominios) |

La raíz 05 se reserva a derivados C3 y no debe recibir envelopes RAW. Los eventos RAW de inventario y laboral permanecen bajo 06 y 07; el resto de eventos RAW bajo 08. `_QA_SINTETICO` no es una novena raíz. No mover, renombrar ni reclasificar datos históricos.

## Ejecución controlada

Desde PowerShell 7 con el módulo `Microsoft.Graph.Authentication`:

```powershell
./scripts/m365/Provision-MarianaMadridRawQaTree.ps1 -Year 2026 -Month 12
```

El script:
1. inicia sesión en el tenant esperado y exige la cuenta administrativa prevista;
2. enumera las bibliotecas del Site ID canónico y compara el Drive ID exacto y el nombre;
3. opera únicamente mediante `/drives/{DriveId}/items/{ParentId}/children`;
4. crea solo carpetas ausentes para C3 y los diez dominios RAW del periodo, y lee de vuelta cada carpeta por ID;
5. aborta ante discrepancia de sitio, drive, biblioteca, padre o tipo de elemento.

No sustituirlo por acciones de creación por ruta que usen la biblioteca predeterminada del sitio. No ejecutar la provisión desde una operación que no acepte el Drive ID exacto.

## Gates posteriores obligatorios

La creación de carpetas **no configura ACL** ni acredita permisos. Antes de E2E:

- [ ] Enumerar permisos heredados y efectivos de cada ruta.
- [ ] Definir ACL únicas y retirar herencia solo tras inventariar todas las identidades que deben conservar acceso.
- [ ] Confirmar gestoría, administración, cuenta operativa y principal de aplicación.
- [ ] Confirmar grant app-only `Sites.Selected: write` para el sitio canónico, no para el sitio revocado.
- [ ] Probar lectura/read-back con las identidades previstas.
- [ ] Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` hasta que los gates estén acreditados y el propietario autorice el E2E sintético.

## Registro de resultado

No marcar este procedimiento como ejecutado por el mero hecho de que el script exista o compile. Adjuntar salida del script, once destinos terminales leídos de vuelta, identidad usada, periodo, fecha y evidencia de permisos. Nunca registrar tokens, secretos ni payloads personales.
