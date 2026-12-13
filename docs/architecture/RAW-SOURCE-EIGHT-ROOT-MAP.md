# Mapa físico de ocho raíces para custodia raw — 2026-12-13

Estado: mapa canónico aprobado y ocho raíces funcionales presentes en la biblioteca según inventario reconciliado 2026-12-13; el subárbol QA y sus ACL siguen pendientes de provisión/verificación.
Sitio: https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento.
Biblioteca: MarianMadrid_RegistroFiscal.
Regla cardinal: exactamente ocho carpetas de primer nivel. No crear ni utilizar 09_Eventos_Operativos_Raw. No crear `_QA_SINTETICO` como raíz novena.

## Ocho carpetas de primer nivel

1. 01_Facturacion_Emitida
2. 02_Facturacion_Recibida_Proveedores
3. 03_Cierres_Z_Diarios
4. 04_Libros_Registro_AEAT
5. 05_Paquetes_Gestoria_Trimestral — exclusivamente derivados profesionales.
6. 06_Inventario_y_Stock — histórico y fuentes raw de inventario.
7. 07_Laboral_RD8_2019 — fuentes laborales con ACL separada.
8. 08_Auditoria_y_Trazabilidad — auditoría técnica y subárbol de fuentes operativas raw.

## Ubicación de las fuentes

- Los eventos de reservas, pedidos, pagos, TPV, caja, facturas, devoluciones y documentos se conservan en 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/{dominio}/AAAA/MM.
- Inventario se conserva en 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM.
- Jornada se conserva en 07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/AAAA/Registros_Horarios_Mensuales/MM.
- Los derivados de gestoría se guardan únicamente en 05_Paquetes_Gestoria_Trimestral y, según formato/aceptación profesional, bajo 04_Libros_Registro_AEAT. No se escriben en el subárbol raw.
- Las carpetas históricas existentes no se mueven, renombran ni reclasifican.

## Aislamiento sintético

`_QA_SINTETICO` es una subcarpeta dentro de la raíz funcional correspondiente, nunca una novena raíz. El código `syntheticQaPath()` la inserta inmediatamente después de la primera raíz. Las cuatro raíces canónicas son: `05_Paquetes_Gestoria_Trimestral/_QA_SINTETICO` para C3; `06_Inventario_y_Stock/_QA_SINTETICO`; `07_Laboral_RD8_2019/_QA_SINTETICO`; y `08_Auditoria_y_Trazabilidad/_QA_SINTETICO` para RAW. El provisionador crea once destinos terminales del periodo: C3 en la raíz 05; inventario en `06/_QA_SINTETICO/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM`; jornada en `07/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/AAAA/Registros_Horarios_Mensuales/MM`; y ocho dominios operativos en `08/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/{dominio}/AAAA/MM`. Los escritores resuelven carpetas preexistentes; el provisionador controlado crea/verifica esas rutas con el Drive ID explícito. Su existencia física y ACL separada deben comprobarse antes de cualquier habilitación de escritura.

## Contrato de preservación

Cada evento se almacena individualmente. El rawPayload se conserva sin transformación semántica. Los documentos se copian byte a byte. No se calculan importes, impuestos, totales, cuentas, categorías fiscales ni resúmenes. IDs originales y timestamps de origen se conservan; occurredAt, recordedAt y exportedAt permanecen distintos.

SHA-256 se calcula sobre los bytes originales antes del envío y se verifica tras lectura posterior. Una corrección es un nuevo evento/documento enlazado al anterior; no se edita ni reemplaza la fuente. El estado técnico y los IDs Graph se guardan en un ledger/manifiesto independiente, nunca dentro del payload original.

## IDs técnicos

- Biblioteca: tenantId, siteId, driveId, listId.
- Carpetas: driveItemId y ruta relativa canónica para cada raíz/subcarpeta.
- Archivo: eventId, sourceRecordId, driveId, itemId, webUrl, eTag/versionId, payloadSha256, documentSha256, readBackStatus.
- El router no contiene IDs Graph hardcodeados. El manifiesto versionado registra IDs devueltos por Graph y el entorno.
- Los nombres no sustituyen IDs. Reintento de creación: consultar destino; si existe, validar que sea carpeta y asociar su ID. Nunca sobrescribir.

## Estado de provisión y límites

La última reconciliación de inventario confirmó las ocho raíces funcionales en la biblioteca canónica. La lectura directa de los cuatro padres 05–08 realizada el 2026-12-13 confirma que `_QA_SINTETICO` todavía no existe en ninguno de ellos. El provisionador `scripts/m365/Provision-MarianaMadridRawQaTree.ps1` ya opera por `/drives/{DriveId}` y valida Site ID, Drive ID, nombre de biblioteca y padre; su ejecución real en tenant y el read-back de los once destinos terminales siguen pendientes. No usar acciones path-based que puedan resolver la biblioteca predeterminada `Documentos`.

No se ha escrito ningún evento de negocio, no se ha movido histórico, no se han modificado ACL ni secretos, y no se ha activado Wix/Power Automate. EXTERNAL_INTEGRATION_READ_ONLY=true; producción NO-GO hasta ACL, retención, writer raw, QA sintético y E2E con read-back/hash.
