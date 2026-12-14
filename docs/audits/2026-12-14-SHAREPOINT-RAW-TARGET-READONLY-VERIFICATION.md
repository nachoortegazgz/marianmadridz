# Verificación SharePoint del destino RAW — solo lectura

Fecha: 2026-12-14  
Identidades de lectura: Microsoft SharePoint Primary y ADMIN  
Sitio canónico: `MarianMadridCumplimiento`  
Biblioteca canónica: `MarianMadrid_RegistroFiscal`

## Coincidencia con la configuración del repositorio

La lectura de SharePoint confirmó el sitio y la biblioteca configurados en `src/backend/exports/sharePointGraph.js`:

- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- Nombre de biblioteca: `MarianMadrid_RegistroFiscal`.
- URL: https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento/MarianMadrid_RegistroFiscal

Los IDs devueltos por la enumeración real coinciden exactamente con las constantes canónicas del código. No se modificó ninguna configuración.

## Ocho raíces y visibilidad por identidad

La identidad ADMIN enumera exactamente las ocho raíces físicas aprobadas:

1. `01_Facturacion_Emitida`
2. `02_Facturacion_Recibida_Proveedores`
3. `03_Cierres_Z_Diarios`
4. `04_Libros_Registro_AEAT`
5. `05_Paquetes_Gestoria_Trimestral`
6. `06_Inventario_y_Stock`
7. `07_Laboral_RD8_2019`
8. `08_Auditoria_y_Trazabilidad`

La identidad Primary enumera seis raíces (01, 02, 03, 04, 06 y 08) y recibe 404 al consultar 05 y 07. ADMIN puede enumerar las ocho. Esto coincide con el aislamiento ACL documentado; no significa que 05/07 no existan.

## Rutas RAW y QA observadas

- `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` existe y contiene ocho carpetas de dominio (01_Reservas a 08_Documentos). Las ocho devuelven `childCount=0`.
- `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente` existe y está vacía.
- `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw` existe y está vacía; la estructura `2026/Registros_Horarios_Mensuales` existe pero no contiene archivos.
- `05_Paquetes_Gestoria_Trimestral/2026-T4` existe con tres subcarpetas derivadas (Acuse_Envio_AEAT, Mayor_Contable, Resumen_IVA_IRPF); no se detecta `_QA_SINTETICO` allí.
- Se comprobó `_QA_SINTETICO` bajo cada una de las raíces funcionales 05, 06, 07 y 08: las cuatro rutas devuelven 404.
- La ruta esperada por el writer RAW para un pedido sintético —`08_Auditoria_y_Trazabilidad/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/02_Pedidos/2026/12`— no existe. Tampoco está provisionada la ruta year/month dentro del subárbol QA.

El transporte Graph actual resuelve carpetas existentes y falla de forma cerrada cuando falta una ruta; por tanto, el preflight de entrega RAW no puede completarse hasta provisionamiento autorizado de los subárboles QA y sus segmentos temporales. No se crean carpetas automáticamente.

## ACL observada

Consultas de permisos con identidad ADMIN:

- En `05_Paquetes_Gestoria_Trimestral` y `07_Laboral_RD8_2019`: el grupo `Propietarios Marian Madrid - Archivo de Cumplimiento` tiene rol `owner`; la identidad de servicio `MarianMadridCumplimiento@marianmadrid.onmicrosoft.com` aparece como owner. No se devuelve el grupo de integrantes en esas dos raíces.
- En `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`: `Propietarios` tiene `owner`, `Integrantes` tiene `read` y la identidad de servicio aparece como `owner`.

La diferencia de visibilidad Primary (seis raíces) frente a ADMIN (ocho raíces) es coherente con la segmentación de 05/07. La lectura no prueba los permisos de aplicación Microsoft Graph `Sites.Selected` ni los app roles concedidos al principal de servicio. Los permisos de elementos compartidos no sustituyen esa comprobación administrativa.

## Decisión

- **Confirmado:** destino site/drive exacto coincide con el código; las ocho raíces oficiales existen y la visibilidad restringida Primary/Admin coincide con ACL diferenciadas.
- **Confirmado:** las carpetas RAW de 06/07/08 están creadas, pero vacías; las ocho carpetas de dominio bajo RAW 08 también están vacías.
- **Bloqueo físico:** no existe `_QA_SINTETICO` bajo las raíces 05/06/07/08 ni la ruta year/month esperada por RAW. El preflight Graph falla cerrado hasta provisionamiento autorizado.
- **ACL parcial:** permisos de grupos y service identity visibles; app permission `Sites.Selected` y acceso de aplicación no comprobados.
- **No realizado:** creación de carpetas, upload, update, delete, cambios ACL o escrituras Graph. `EXTERNAL_INTEGRATION_READ_ONLY=true` sigue vigente.
- **Release:** NO-GO hasta provisionamiento autorizado, comprobación de app ACL y round-trip sintético con create-only + read-back SHA-256.

## Fuentes

- Microsoft Graph Drive list: https://learn.microsoft.com/en-us/graph/api/drive-list?view=graph-rest-1.0
- Microsoft Graph DriveItem list permissions: https://learn.microsoft.com/en-us/graph/api/driveitem-list-permissions?view=graph-rest-1.0
