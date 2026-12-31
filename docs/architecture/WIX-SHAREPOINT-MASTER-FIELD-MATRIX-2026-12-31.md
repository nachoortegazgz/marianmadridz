# Matriz maestra de campos Wix → SharePoint

**Versión:** 1.0.0  
**Fecha de generación:** 2026-12-31  
**Baseline:** `ac389cb15e7cc0a46cbe0c64b2b02e9000f364eb`  
**Inventario Wix:** `docs/audits/WIX-CMS-FULL-SCHEMA-INVENTORY-2026-12-17.json` (2026-12-17)  
**Registro de origen:** `docs/architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json`  
**Filas de campos:** 1230  
**Colecciones inventariadas:** 45 (NATIVE 16; WIX_APP 29)

## Propósito y alcance

Esta matriz normaliza una fila por campo inventariado para el diseño de custodia documental. No es una autorización de exportación ni acredita que SharePoint esté recibiendo datos. Se preserva el estado de disposición del registro original y se añaden clasificación preliminar, finalidad orientativa, regla de minimización y evidencia disponible.

## Archivos

- `WIX-SHAREPOINT-MASTER-FIELD-MATRIX-2026-12-31.csv`: matriz completa con las 11 columnas solicitadas y 1230 filas de datos.
- `WIX-SHAREPOINT-MASTER-FIELD-MATRIX-2026-12-31.md`: este contrato, reglas de lectura y límites.

## Convenciones

- **Carpeta SharePoint:** usa una de las ocho raíces aprobadas como diseño. `SIN DESTINO` significa que el campo no debe exportarse por defecto; no crear una novena raíz.
- **Subcarpeta:** clasificación lógica de diseño. No implica que la carpeta exista físicamente ni autoriza su aprovisionamiento.
- **Colección/API Wix:** distingue colecciones CMS NATIVE y WIX_APP; la API indicada es el origen lógico esperado. La existencia de una colección CMS no prueba que sea la autoridad funcional del dominio.
- **Campo original/tipo:** nombres y tipos literales del inventario de esquema Wix.
- **Finalidad:** clasificación por disposición del inventario, no una nueva finalidad jurídica aprobada.
- **Sensibilidad:** clasificación heurística preliminar por nombre de campo y colección. Requiere revisión humana campo a campo.
- **Minimización:** regla conservadora; los objetos/arrays requieren allowlist de subcampos antes de exportar.
- **Estado de aprobación:** refleja los gates/disposiciones originales y mantiene todos los campos como no aprobados hasta validación específica.
- **Evidencia de exportación:** referencias estáticas y estado de aceptación del inventario. La exportación, lectura posterior de Graph y verificación SHA-256 están marcadas NO VERIFICADO salvo evidencia independiente adjunta.

## Reglas críticas por dominio

1. **Reservas:** Bookings API v2 es la fuente autoritativa; `CitasF2` es proyección, no sustituye al registro nativo.
2. **Pedidos y pagos:** Orders, Order Transactions, Cashier y TPV son hechos diferentes. No inferir cobro a partir de pedido o intención TPV.
3. **Caja:** `MovimientosCaja` conserva movimientos individuales; `CajaActual` es proyección; `HistoricoCierresZ` queda marcado legacy hasta validar la fuente canónica de cierres Z.
4. **AEAT:** `AeatFiscalLedger` y `AeatFiscalOutbox` son estructuras internas sujetas a gate fiscal; no acreditan presentación ni aceptación AEAT.
5. **Contabilidad:** `LibroAsientosContablesDetalle` es derivado de trabajo, sin writer PGC activo ni contabilización automática.
6. **Laboral:** `RegistrosHorariosStaff` exige validación de captura runtime, finalidad legal, retención y ACL laboral. IP, dispositivo y firma no se exportan por defecto.
7. **Inventario:** snapshots de stock no se presentan como movimientos de inventario.
8. **Colección retirada:** `RawSourceOutbox` queda expresamente excluida.
9. **Datos personales/marketing/configuración:** excluidos por defecto; se requiere base jurídica, finalidad, minimización y ACL aprobadas.

## Raíces de referencia

`01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019`, `08_Auditoria_y_Trazabilidad`.

La matriz de campos CMS no inventa campos de facturas emitidas ni recibidas cuando el inventario no contiene un esquema fuente acreditado. Esos dos dominios requieren anexos separados basados en el esquema de Wix Invoices y en documentos externos originales de proveedores, respectivamente; los datos no se deben completar por inferencia.

## Criterios de aceptación para cambiar un campo a APROBADO

- API/colección y productor real inspeccionados; autoridad de dato confirmada.
- Campo y subcampos tipados; payload minimizado y sin secretos.
- Finalidad, base jurídica, sensibilidad y retención aprobadas por responsable.
- Permisos Graph/SharePoint y ACL de carpeta verificados con identidad efectiva.
- Exportación no destructiva, idempotente y correlacionable probada.
- Read-back de Graph, bytes y SHA-256 comparados con origen; resultado y timestamp archivados.
- Conciliación de conteos/IDs y revisión funcional firmada.

## No equivalencias

CI estática satisfactoria no equivale a Wix Runtime, Graph app-only, ACL efectiva, upload/read-back, integridad de bytes, aceptación contable, presentación AEAT ni autorización de producción. No ejecutar exportaciones basándose únicamente en esta matriz.
