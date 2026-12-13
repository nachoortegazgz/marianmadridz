# Corrección de biblioteca y provisión física SharePoint — 2026-12-13

## Decisión del propietario

La ubicación correcta para el trabajo documental y el canal raw-source es la biblioteca **Documentos**, cuyo nombre visible es **Documentos compartidos**, en el sitio:

- Sitio: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`
- Drive ID de Documentos: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S`
- List ID: `61bcaeac-71b4-41fb-9ece-6dcacce05d12`
- URL de la carpeta mensual indicada por el propietario: [Documentos/2026/2026-11](https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento/Documentos%20compartidos/2026/2026-11).

La biblioteca independiente `MarianMadrid_RegistroFiscal` existe en el mismo sitio, pero **no es el destino operativo indicado por el propietario**. No se eliminó ni modificó esa biblioteca.

## Inspección GET-only previa a los cambios

La raíz de Documentos contenía:
- `2026`
- `Documentacion_Empresa`
- `MarianMadrid_RegistroFiscal` (carpeta anidada creada el 2026-12-11, no biblioteca)
- `PLAN_CONTINUACION_SHAREPOINT_MARIAN.md`

La carpeta `2026/2026-11` ya existía y contenía:
- `01_Cierres_Z_y_Tickets` (vacía)
- `02_Banco_y_Pasarelas/Justificantes_Banco` (carpeta vacía)
- `03_Facturas_Proveedores_PDF` (vacía)
- `04_Laboral/Nominas_202611` (vacía)
- `04_Laboral/RLC_RNT_202611` (vacía)

La carpeta mensual y sus descendientes se conservaron. No se movió, renombró ni borró ningún documento histórico. Las carpetas laborales se conservaron; no se alteraron sus permisos.

## Eliminación de estructura errónea

Se inspeccionó recursivamente la carpeta anidada `Documentos/MarianMadrid_RegistroFiscal`. Solo contenía:
- `08_Auditoria_y_Trazabilidad`
- `08_Auditoria_y_Trazabilidad/ADRs_Decisiones_Arquitectura`

Ambas carpetas descendientes estaban vacías; no había archivos. Se eliminaron, en orden de hoja a raíz:
1. `Documentos/MarianMadrid_RegistroFiscal/08_Auditoria_y_Trazabilidad/ADRs_Decisiones_Arquitectura`
2. `Documentos/MarianMadrid_RegistroFiscal/08_Auditoria_y_Trazabilidad`
3. `Documentos/MarianMadrid_RegistroFiscal`

La lectura posterior de la raíz de Documentos confirmó que la carpeta anidada ya no aparece. La biblioteca independiente `MarianMadrid_RegistroFiscal` sigue intacta.

## Carpetas raw provisionadas en Documentos

Se crearon 27 carpetas vacías: dos raíces, nueve subcarpetas funcionales, nueve carpetas `2026` y nueve carpetas mensuales `11`.

```text
Documentos/
├── 09_Eventos_Operativos_Raw/
│   ├── 01_Reservas/2026/11/
│   ├── 02_Pedidos/2026/11/
│   ├── 03_Pagos_Transacciones/2026/11/
│   ├── 04_TPV/2026/11/
│   ├── 05_Caja_Movimientos/2026/11/
│   ├── 06_Devoluciones_Reembolsos/2026/11/
│   ├── 07_Facturas/2026/11/
│   └── 08_Documentos/2026/11/
└── 06_Inventario_y_Stock/
    └── Movimientos_Fuente/2026/11/
```

La ruta `2026/11` bajo cada dominio sigue el contrato del resolvedor `rawSharePointRouting.js` (`AAAA/MM`). No es la misma ruta que la carpeta histórica `2026/2026-11` seleccionada en el enlace del propietario.

## Elementos que permanecen sin crear

- `07_Laboral_RD8_2019`: no creado. Requiere ACL laboral aislada y verificación efectiva antes de almacenar registros horarios.
- Zona de derivados de gestoría: no creada. Falta aprobar ruta física y demostrar que el gestor puede escribir solo en derivados y leer fuentes sin modificarlas.
- `_QA_SINTETICO`: no creado. Requiere ACL exclusiva y aislamiento QA.
- No se cargó ningún archivo, no se creó ningún registro ni se cambió ninguna ACL.

## Reconciliación con el código

El resolvedor `rawSharePointRouting.js` contiene rutas lógicas relativas a la raíz de la biblioteca. El adaptador heredado `sharePointGraph.js` se actualizó para validar el nombre de biblioteca `Documentos`; sigue siendo un exportador C3 agregado/normalizado, no un capturador raw. Se mantiene bloqueado por `EXTERNAL_INTEGRATION_READ_ONLY=true`, falta la bandera sintética y no existe `_QA_SINTETICO`.

El secreto Wix `MM_GRAPH_DRIVE_ID` no se leyó ni modificó. Debe comprobarse de forma segura que apunta al drive Documentos antes de cualquier prueba del adaptador. La presencia del nombre del secreto no acredita su valor.

## Estado de seguridad y aceptación

- Carpetas nuevas: vacías y verificadas por lectura posterior.
- ACL efectiva de gestoría, cuentas nominadas y aplicación: pendiente.
- Aislamiento laboral y QA: pendiente.
- Writer raw independiente: no implementado.
- E2E Wix → SharePoint → read-back SHA-256: no ejecutado.
- Power Automate: no se modificó ni activó.
- No se movió ni reclasificó histórico.
- `EXTERNAL_INTEGRATION_READ_ONLY=true`; producción **NO-GO**.

## Reglas siguientes

1. Revalidar permisos heredados/únicos y ACL efectiva en la biblioteca Documentos.
2. Resolver el acceso de gestoría y el aislamiento de la zona laboral.
3. Aprobar y provisionar zona de derivados con ACL distinta.
4. Verificar/actualizar el secreto `MM_GRAPH_DRIVE_ID` con control de cambios y read-back sin exponer valores.
5. Implementar un writer raw independiente y probar con datos sintéticos aislados antes de activar cualquier entrega.
