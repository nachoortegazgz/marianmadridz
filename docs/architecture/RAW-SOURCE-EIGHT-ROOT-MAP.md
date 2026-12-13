# Mapa físico de ocho raíces para custodia raw — 2026-12-13

Estado: mapa lógico aprobado por el propietario para guiar el código; provisionamiento físico y writer raw todavía bloqueados por ACL/operación exacta de drive.
Biblioteca: MarianMadrid_RegistroFiscal, sitio Marian Madrid - Archivo de Cumplimiento.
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

`_QA_SINTETICO` es una subcarpeta dentro de la raíz funcional correspondiente, nunca una novena raíz: `05_Paquetes_Gestoria_Trimestral/_QA_SINTETICO` para C3 y bajo las raíces `06`, `07` y `08` para RAW. Los escritores deben resolver carpetas preexistentes; no crear automáticamente subcarpetas QA. Su existencia física y ACL separada se verifican antes de cualquier habilitación de escritura.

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

La raíz física actualmente leída contiene seis carpetas: 01, 02, 03, 04, 06, 08. Las carpetas 05 y 07 del mapa aprobado están pendientes de provisión. No se crean en esta intervención porque el conector disponible no expone creación de carpeta por driveId exacto; el método path-based puede seleccionar la biblioteca predeterminada Documentos, que está descartada como destino.

No se ha escrito ningún evento de negocio, no se ha movido histórico, no se han modificado ACL ni secretos, y no se ha activado Wix/Power Automate. EXTERNAL_INTEGRATION_READ_ONLY=true; producción NO-GO hasta ACL, retención, writer raw, QA sintético y E2E con read-back/hash.


## Rectificación de estado físico y rutas — Ronda 3 · 2026-12-13

**Estado físico actualizado mediante Graph read-only:** PROVISIONED las ocho raíces funcionales indicadas arriba. La lectura anterior que contaba seis raíces queda supersedida por esta comprobación posterior. No se han movido ni creado raíces.

**QA:** PLANNED / NOT PROVISIONED. No existen aún:
- `05_Paquetes_Gestoria_Trimestral/2026-T4/_QA_SINTETICO`
- `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/_QA_SINTETICO`
- `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/_QA_SINTETICO`
- `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/_QA_SINTETICO`

**ACL:** P0, no uniforme. 01–04 y 06 heredan grupos del sitio (Owners owner, Visitors read, Members write). 05 y 07 muestran permisos directos con Owner; 08 muestra permisos directos con Owner y Members read. La raíz 07 requiere segregación laboral. Ver auditoría Ronda 3.

**Ruta RAW corregida en rama:** insertar `_QA_SINTETICO` después del segundo segmento (carpeta RAW base), no inmediatamente después de la raíz funcional. Plantillas y tests en `sharePointGraph.js` y `sharePointGraph.offline.integration.test.mjs`. 05 C3 se resuelve de forma independiente. 01–04 no están en la allowlist RAW.
