# SharePoint — arquitectura física y destino canónico verificado

**Corte documental:** 2026-12-22  
**Sitio:** https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento  
**Biblioteca:** `MarianMadrid_RegistroFiscal`  
**Estado:** inventario físico parcial verificado; integración Wix/Graph no acreditada E2E; RELEASE NO-GO.

> **Precedencia:** para el diseño lógico y transporte prevalece [WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22](WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md). Esta página describe únicamente lo que está verificado físicamente y la estructura objetivo. El snapshot anterior se conserva en [SHAREPOINT-REAL-ARCHITECTURE-HISTORICAL-2026-12-22](../archive/2026-12/SHAREPOINT-REAL-ARCHITECTURE-HISTORICAL-2026-12-22.md); no seguir sus rutas RAW/QA como instrucciones vigentes.

## 1. Autoridad y roles

- Wix CMS, Wix Bookings V2, Wix eCommerce Orders/Payments y los servicios Velo son la autoridad de los hechos operativos en sus dominios.
- Backend Wix + Microsoft Graph v1.0 es el único writer previsto para documentos, manifiestos y libros derivados en esta biblioteca, después de gates de autorización y mapping.
- SharePoint conserva documentos/evidencias y derivados aprobados; no corrige ni reconstruye transacciones de Wix.
- Power Automate se limita a observación de artefactos/manifiestos ya exportados, alertas y conciliación de metadatos. No consulta RawSourceOutbox para transportar negocio, no escribe libros ni documentos fuente, no actualiza Wix y no reintenta el writer.
- No hay evidencia en esta auditoría de escritura Wix/Graph, read-back de un archivo exportado ni E2E.

## 2. Raíces físicas verificadas

La lectura Graph delegada GET-only del 17-12-2026 confirmó las ocho raíces de la biblioteca canónica. No se recreará un árbol QA ni una biblioteca paralela.

| Raíz | Uso documental previsto |
|---|---|
| `01_Facturacion_Emitida` | Documentos originales de ventas/facturas emitidas y expedientes individuales, según régimen y documento realmente generado. |
| `02_Facturacion_Recibida_Proveedores` | Facturas originales de proveedores y justificantes de gasto recibidos. |
| `03_Cierres_Z_Diarios` | Evidencias de caja, arqueos, tickets X/Z y conciliación diaria. |
| `04_Libros_Registro_AEAT` | Libros fiscales exigibles y exportaciones oficiales aprobadas; no inventar libros por colección. |
| `05_Paquetes_Gestoria_Trimestral` | Paquetes de documentación para gestoría, derivados y versionados. |
| `06_Inventario_y_Stock` | Evidencia de catálogo, stock y movimientos cuando exista ledger fuente completo. |
| `07_Laboral_RD8_2019` | Registros y documentación laboral con acceso restringido. |
| `08_Auditoria_y_Trazabilidad` | Manifiestos, versiones de mapping, logs de entrega/lectura, conciliaciones y evidencias de control. |

La confirmación de las raíces no demuestra que estén completos los subárboles por año/mes, que los libros Excel existan o que la identidad de aplicación tenga acceso efectivo.

## 3. Evidencia física concreta disponible

- La carpeta `01_Facturacion_Emitida/2026/12/Tickets_TPV_Individuales` fue creada el 22-12 mediante conexión delegada `marian@` y verificada por listado posterior. En el momento de la verificación estaba vacía.
- Existe una carpeta homónima bajo `01_Facturacion_Emitida/2026/10/Tickets_TPV_Individuales`, creada durante la inspección histórica; estaba vacía y no se define como ruta corriente.
- Una búsqueda previa de archivos XLSX no devolvió resultados. La búsqueda y las subcarpetas inspeccionadas no constituyen una prueba de ausencia absoluta de todos los libros en toda la biblioteca.
- La lectura GET-only del 17-12 confirmó las ocho raíces y la retirada del árbol `_QA_SINTETICO`.
- El árbol heredado `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` fue observado en la lectura del 17-12, pero pertenece al diseño RAW supersedido. No se deben añadir nuevas escrituras.
- No se ha probado upload, createUploadSession, actualización de permisos, ACL app-only, read-back desde Wix ni conciliación con datos CMS.

## 4. Estructura lógica objetivo (no equivale a aprovisionamiento físico)

### 4.1 Facturación emitida y tickets TPV

Ruta candidata:
`01_Facturacion_Emitida/AAAA/MM/Tickets_TPV_Individuales/AAAA-MM-DD_SERIE_NUMERO_IDVENTA/`

El expediente podrá contener:
- Original PDF/XML/representación que realmente emita Wix/TPV, sin reconstrucción.
- Copia fiel de los campos que existan en el registro Wix `TransaccionesTPV`.
- Referencias separadas a Wix Orders, Order Transactions, pagos, reembolsos y movimientos relacionados.
- Manifiesto con IDs de origen, versión de mapping, hashes, traceId/writerRunId, Graph request ID y read-back.

**Limitación comprobada:** el inventario actual de `TransaccionesTPV` tiene 27 campos, incluyendo 23 de negocio, con `lineas` como ARRAY y totales/impuestos a nivel de transacción. No se ha acreditado el subesquema completo de cada línea ni la existencia de un PDF original emitido. No inventar serie/número de factura, bases/cuotas por línea ni split tender. Cada pago debe verificarse en su fuente Wix nativa.

### 4.2 Caja y cierres Z

Ruta candidata:
`03_Cierres_Z_Diarios/AAAA/MM/DD/`

- Ticket Z v3: la implementación actual lo registra como evento lógico `TPV_LOGICAL_TICKET_Z` y movimiento `CIERRE` en `MovimientosCaja`; la sesión se proyecta en `CajaActual`.
- `HistoricoCierresZ` es una colección histórica heredada. El código inspeccionado no contiene un productor activo de insert; `verifyNightlyZClosing` la consulta por ID `Z_<fecha>` y alerta si no existe.
- El cierre requiere el proceso autorizado de recuento y la lógica canónica de `tpvCierres.web.js`. SharePoint no ejecuta ni recalcula Z.
- La carpeta no se considera prueba de cierre si no existe el registro fuente y su read-back.

### 4.3 Libros fiscales y gestoría

- `04_Libros_Registro_AEAT`: solo libros que correspondan a la situación censal/fiscal confirmada y a las plantillas oficiales vigentes.
- `05_Paquetes_Gestoria_Trimestral`: paquetes de evidencia/documentos derivados, con periodo, versión y hash.
- `LibroAsientosContablesDetalle` dispone de un primitive writer, pero no se localizó caller de negocio ni reglas PGC aprobadas. No generar asientos automáticos.
- No se ha acreditado el original de facturas recibidas ni un libro completo de movimientos de inventario.

### 4.4 Laboral

- `07_Laboral_RD8_2019` tendrá ACL laboral restrictiva y acceso mínimo.
- El writer de `RegistrosHorariosStaff` está deshabilitado (`WRITES_ENABLED=false`, `ADJUSTMENTS_ENABLED=false`). No hay registro de jornada completo ni exportación acreditada; no habilitar la carpeta como destino productivo hasta validar pares diarios, ajustes, retención y read-back.

### 4.5 Auditoría

- `08_Auditoria_y_Trazabilidad` contendrá manifiestos y evidencias técnicas mínimas, no perfiles completos, secretos ni payloads personales sin finalidad.
- Cada entrega debe registrar sourceCollection/sourceRecordId, versión de mapping, traceId, hash, identidad escritora, respuesta Graph y resultado de lectura posterior.

## 5. Contrato de conexión Wix → SharePoint

1. Leer desde la API/colección autoritativa Wix mediante backend Velo con permisos mínimos.
2. Obtener registro persistido y versión/ID estable; no exportar un evento antes de confirmar persistencia en su fuente.
3. Aplicar allowlist campo a campo, minimización y mapping aprobado.
4. Serializar documento/hoja sin perder tipo ni precisión; conservar original y declarar transformaciones.
5. Escribir mediante Graph con idempotencia por origen+versión y nombre determinista; gestionar concurrencia, retry acotado y dead-letter.
6. Leer de nuevo el archivo/manifest desde SharePoint; comparar IDs, longitud, hashes y campos esenciales.
7. Actualizar estado de exportación en Wix solo después del read-back verificado y de forma idempotente.
8. Power Automate observa el manifiesto/estado ya exportado y alerta/conciliación; no hace de writer ni de motor de retry.

El wiring RAW existente no satisface este contrato: los callsites invocan dispatch best-effort sin el adaptador atómico requerido y el writer core falla por falta de `adapters.outbox`. No usarlo como mecanismo de entrega ni afirmar que el cron de recuperación cada dos horas resuelve la captura.

## 6. Permisos y seguridad

- La lectura de raíces con identidad delegada no demuestra permisos de la identidad de aplicación que usará Wix/Graph.
- ACL por raíz, app registration, grant Graph, scopes efectivos, propiedad de la conexión, conditional access y permisos del writer deben verificarse por endpoint antes de cualquier escritura.
- No se han modificado ACL ni se afirma que admin@/marian@ equivalgan a la identidad app-only.
- No almacenar secretos, PAN/CVV, tokens ni perfiles Members completos en la biblioteca.
- Los permisos de laboral y fiscal deben separarse por rol/función y aplicarse con mínimo privilegio.

## 7. Gates de aceptación

| Gate | PASS requerido | Estado |
|---|---|---|
| Estructura física | Ocho raíces y subárboles requeridos verificados por Graph | Raíces verificadas; subárboles parciales |
| Mapping | Cada campo aprobado con productor, consumidor, finalidad, base legal, retención y columna destino | NO-GO |
| Writer Wix/Graph | App identity, scopes mínimos, idempotencia y manejo de errores demostrados | No probado |
| Read-back | Archivo/manifest releído y comparado con origen | No probado |
| Conciliación | Conteos, importes, IDs y hashes conciliados por periodo | No probado |
| Power Automate | Flujos solo observacionales, owners/conexiones y run history verificados | No probado |
| Runtime/E2E | Recorrido autorizado de origen a destino, sin efectos comerciales/fiscales reales | No probado |

## 8. Documentos rectores

- [Contrato Wix–SharePoint](WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md).
- [Plan unificado](UNIFIED-IMPLEMENTATION-AND-COMPLIANCE-PLAN.md).
- [Playbook de implementación](WIX-SHAREPOINT-IMPLEMENTATION-PLAYBOOK-2026-12-22.md).
- [Catálogo de colecciones CMS](WIX-CMS-COLLECTION-DOMAIN-CATALOG-2026-12-22.md).
- [Linaje estático de productores/consumidores](WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22.md).
- [Mapa de cumplimiento CMS → SharePoint](WIX-CMS-SHAREPOINT-COMPLIANCE-MAP-2026-12-22.md).
- [Snapshot histórico anterior](../archive/2026-12/SHAREPOINT-REAL-ARCHITECTURE-HISTORICAL-2026-12-22.md), solo evidencia; no implementar.
