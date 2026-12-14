# Verificación SharePoint del destino RAW — solo lectura

Fecha: 2026-12-14  
Identidad de lectura: integración Microsoft SharePoint ADMIN  
Sitio canónico: `MarianMadridCumplimiento`  
Biblioteca canónica: `MarianMadrid_RegistroFiscal`

## Coincidencia con la configuración del repositorio

La lectura de SharePoint confirmó el sitio y la biblioteca configurados en `src/backend/exports/sharePointGraph.js`:

- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- Nombre de biblioteca: `MarianMadrid_RegistroFiscal`.
- URL: https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento/MarianMadrid_RegistroFiscal

Los IDs devueltos por la enumeración real coinciden exactamente con las constantes canónicas del código. No se modificó ninguna configuración.

## Estructura observada

La raíz de la biblioteca devuelve seis carpetas de primer nivel en esta consulta. Dentro de `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` existen exactamente ocho carpetas de dominio:

1. `01_Reservas`
2. `02_Pedidos`
3. `03_Pagos_Transacciones`
4. `04_TPV`
5. `05_Caja_Movimientos`
6. `06_Devoluciones_Reembolsos`
7. `07_Facturas`
8. `08_Documentos`

Las ocho carpetas devuelven `childCount=0` en la lectura. No se han encontrado archivos RAW de entrega en ellas.

La carpeta `02_Pedidos` está presente pero vacía. La raíz `01_Fuentes_Atomicas_Raw` no muestra la subcarpeta `_QA_SINTETICO`. El transporte Graph actual resuelve carpetas existentes y falla de forma cerrada cuando falta una ruta; por tanto, el path sintético anual/mensual no está provisionado y no puede completar un upload sin una operación de creación de carpetas.

## ACL observada

La consulta de permisos sobre `08_Auditoria_y_Trazabilidad` y `01_Fuentes_Atomicas_Raw`, con la identidad ADMIN, devolvió:

- Grupo `Propietarios Marian Madrid - Archivo de Cumplimiento`: rol `owner`.
- Grupo `Integrantes de la Marian Madrid - Archivo de Cumplimiento`: rol `read`.
- Identidad de servicio `MarianMadridCumplimiento@marianmadrid.onmicrosoft.com`: rol `owner`.

La lectura no prueba los permisos de aplicación Microsoft Graph `Sites.Selected` ni los app roles concedidos al principal de servicio. Los permisos de elementos compartidos no sustituyen esa comprobación administrativa.

## Decisión

- **Confirmado:** destino site/drive exacto coincide con el código; biblioteca y ocho carpetas de dominio RAW existen.
- **Confirmado:** no hay ficheros en las ocho carpetas de dominio en el momento de la consulta; `02_Pedidos` está vacía.
- **Bloqueo físico:** `_QA_SINTETICO` y la ruta year/month no están provisionados; el transporte no puede pasar el preflight de carpetas.
- **ACL parcial:** permisos de grupos y service identity visibles; app permission `Sites.Selected` y acceso de aplicación no comprobados.
- **No realizado:** creación de carpetas, upload, update, delete, cambios ACL o escrituras Graph. `EXTERNAL_INTEGRATION_READ_ONLY=true` sigue vigente.
- **Release:** NO-GO hasta provisionamiento autorizado, comprobación de app ACL y round-trip sintético con create-only + read-back SHA-256.

## Fuentes

- Microsoft Graph Drive list: https://learn.microsoft.com/en-us/graph/api/drive-list?view=graph-rest-1.0
- Microsoft Graph DriveItem list permissions: https://learn.microsoft.com/en-us/graph/api/driveitem-list-permissions?view=graph-rest-1.0
