# P1-01 — Lectura física de separación RAW / derivados en SharePoint

**Fecha:** 2026-12-13  
**Resultado:** MAPA FÍSICO VERIFICADO; aprovisionamiento QA pendiente de ACL.  
**Producción:** NO-GO. No se movió ni modificó ningún dato histórico.

## Alcance y método

Lectura de metadatos de la ubicación canónica:

- Site: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`
- Biblioteca: `MarianMadrid_RegistroFiscal`
- Site ID y Drive ID verificados con `get_site` y `list_site_drives`.
- Enumeración de carpetas con los dos perfiles conectados: operativo `marian@marianmadrid.onmicrosoft.com` y administrador `admin@marianmadrid.es`.
- Lectura de ACL con `list_item_permissions`; no se descargó contenido documental.
- No se ejecutó ninguna operación de creación, actualización, movimiento o borrado.

## Raíces físicas

El perfil administrador enumera las ocho raíces. El perfil operativo enumera seis; no puede enumerar 05 ni 07. Esas dos raíces existen, no están ausentes.

| Raíz | Estado observado |
|---|---|
| `01_Clientes_y_Datos_Maestros` | Existe |
| `02_Ventas_y_Facturacion` | Existe |
| `03_Compras_y_Gastos` | Existe |
| `04_Bancos_y_Conciliaciones` | Existe |
| `05_Paquetes_Gestoria_Trimestral` | Existe; contiene `2026-T4` y tres subcarpetas |
| `06_Inventario_y_Stock` | Existe |
| `07_Laboral_RD8_2019` | Existe; contiene `01_Fuentes_Atomicas_Raw` y `2026` |
| `08_Auditoria_y_Trazabilidad` | Existe |

La diferencia de enumeración entre perfiles es de permisos, no de existencia física.

## Subárboles de origen verificados

- `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`: existen ocho carpetas de dominio: reservas, pedidos, pagos/transacciones, TPV, caja, devoluciones/reembolsos, facturas y documentos. Las ocho estaban vacías en la lectura.
- `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente`: existe y estaba vacío.
- `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw`: existe y estaba vacío.
- El árbol histórico separado `07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales` existe y estaba vacío en la lectura. No se movió ni renombró.

## Separación de derivados

- `05_Paquetes_Gestoria_Trimestral/2026-T4` existe con tres subcarpetas, todas vacías en la lectura.
- El área 05 está separada de las rutas RAW 06/07/08.
- No se movieron documentos históricos ni se generaron documentos derivados.

## Bloqueo de rutas QA sintéticas

El código de transporte utiliza `SYNTHETIC_QA_ROOT = "_QA_SINTETICO"` y antepone esa carpeta al primer segmento de las rutas autorizadas. `resolveExistingFolder()` exige que la ruta exista; no crea carpetas automáticamente.

La lectura con el perfil administrador no encontró `_QA_SINTETICO` bajo ninguna de estas raíces:

- `05_Paquetes_Gestoria_Trimestral/_QA_SINTETICO`
- `06_Inventario_y_Stock/_QA_SINTETICO`
- `07_Laboral_RD8_2019/_QA_SINTETICO`
- `08_Auditoria_y_Trazabilidad/_QA_SINTETICO`

Tampoco están creados los segmentos dinámicos año/mes dentro de los subárboles RAW. Por tanto, aunque las raíces de producción existan, las rutas sintéticas actuales no se pueden resolver y el transporte debe fallar cerrado.

Rutas esperadas por el código:

- `08/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/<dominio>/<YYYY>/<MM>`
- `06/_QA_SINTETICO/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/<YYYY>/<MM>`
- `07/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/<YYYY>/Registros_Horarios_Mensuales/<MM>`
- `05/_QA_SINTETICO` para el paquete C3 sintético.

## ACL como prerrequisito de aprovisionamiento

Lectura preliminar de permisos:

- Raíces 05 y 07: grupo Owners con rol de propietario; el perfil operativo no puede enumerarlas.
- RAW 08: Owners propietario y Members lectura.
- RAW 06: Owners propietario, Visitors lectura y Members escritura.
- No se acreditó una entrada directa para la persona de gestoría.
- No se cambió ninguna ACL.

Las ACL actuales de 06/08 son demasiado amplias para tratar los subárboles como repositorios RAW restringidos. No se debe crear `_QA_SINTETICO` heredando esos permisos sin definir primero ACL específicas. Las raíces 05/07 requieren incorporar las identidades autorizadas antes de entregar acceso al gestor.

## Herramientas de aprovisionamiento

- `scripts/m365/Provision-MarianaMadridFiscalFolders.ps1` apunta al site/drive canónicos y provisiona las ocho raíces; no provisiona los subárboles QA. Las ocho raíces ya existen, por lo que no se ejecutó.
- `scripts/m365/Provision-MarianaMadridRawQaTree.ps1` apunta a un site QA revocado; **no usar**.
- Las acciones de creación de carpetas del conector SharePoint disponibles en esta sesión no aceptan un Drive ID explícito. No se usaron para evitar que una ruta relativa terminase en la biblioteca `Documents`.

## Decisión P1-01

**Parcial / NO-GO para pruebas sintéticas.** La separación física de raíces RAW, laboral y derivados está presente y se ha verificado; no se ha movido histórico. El subárbol QA y los segmentos año/mes no están provisionados. La creación queda diferida hasta cerrar P1-02 (ACL, identidad del gestor, aplicación y permisos laborales) y usar aprovisionamiento exacto por Drive ID.

## Siguiente paso

Completar P1-02 en lectura: confirmar la identidad exacta del gestor, revisar permisos efectivos de los perfiles operativo/admin y de la aplicación, y determinar qué herramienta/rol permite verificar retención, auditoría y protección contra borrado. Después preparar el script de aprovisionamiento QA con ACL explícitas y sin mover histórico.
