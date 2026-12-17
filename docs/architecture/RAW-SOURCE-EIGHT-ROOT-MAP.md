# Mapa físico de ocho raíces para custodia raw — 2026-12-13

> **Histórico — 2026-12-13; supersedido por la lectura y rectificación del 2026-12-17:** las ocho raíces 01–08 existen. El perfil administrador puede enumerarlas; el perfil operativo solo enumera 01/02/03/04/06/08 porque 05 y 07 están restringidas por ACL, no porque falten. Las rutas RAW de 08 y 06 y la raíz RAW de 07 están creadas. El árbol de derivados 05/2026-T4 también existe. No se movió histórico.
>
> **Rectificación vinculante 2026-12-17:** el árbol `_QA_SINTETICO` fue eliminado y no se recreará. El router y el transporte RAW usan rutas directas en la biblioteca canónica. La ruta laboral es `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM`; no incluye `01_Fuentes_Atomicas_Raw`. El aprovisionador/workflows QA están retirados. La existencia de carpetas año/mes no se presume; el transporte falla cerrado si falta alguna.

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
- Jornada se conserva en 07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM.
- Los derivados de gestoría se guardan únicamente en 05_Paquetes_Gestoria_Trimestral y, según formato/aceptación profesional, bajo 04_Libros_Registro_AEAT. No se escriben en el subárbol raw.
- Las carpetas históricas existentes no se mueven, renombran ni reclasifican.

## Correspondencia canónica con el router

El único mapa de destinos RAW ejecutable es `src/backend/exports/rawSharePointRouting.js`. Sus diez claves son `bookings`, `orders`, `payments`, `tpv`, `cash`, `invoices`, `refunds`, `inventory`, `labor` y `documents`. Las ocho carpetas terminales 01–08 se encuentran bajo el subárbol RAW de la raíz 08; `inventory` permanece en 06 y `labor` en 07 con aislamiento propio. El aprovisionador PowerShell y sus tests contractuales replican estas rutas, sin renombrar ni ampliar el router. La verificación de particiones usa por defecto `2026/12` y `2027/01`.

## Aislamiento sintético

El árbol `_QA_SINTETICO` está retirado y no es destino de ningún flujo RAW. El router solo calcula rutas directas bajo la biblioteca canónica; no crea carpetas. Los procesos C3 heredados son independientes y no deben confundirse con PA-01..PA-05.

## Contrato de preservación

Cada evento se almacena individualmente. El rawPayload se conserva sin transformación semántica. Los documentos se copian byte a byte. No se calculan importes, impuestos, totales, cuentas, categorías fiscales ni resúmenes. IDs originales y timestamps de origen se conservan; occurredAt, recordedAt y exportedAt permanecen distintos.

SHA-256 se calcula sobre los bytes originales antes del envío y se verifica tras lectura posterior. Una corrección es un nuevo evento/documento enlazado al anterior; no se edita ni reemplaza la fuente. El estado técnico y los IDs Graph se guardan en un ledger/manifiesto independiente, nunca dentro del payload original.

## IDs técnicos

- Biblioteca: tenantId, siteId, driveId, listId.
- Carpetas: driveItemId y ruta relativa canónica para cada raíz/subcarpeta.
- Archivo: eventId, sourceRecordId, driveId, itemId, webUrl, eTag/versionId, payloadSha256, documentSha256, readBackStatus.
- El router no contiene IDs Graph hardcodeados. El manifiesto versionado registra IDs devueltos por Graph y el entorno.
- Los nombres no sustituyen IDs. Reintento de creación: consultar destino; si existe, validar que sea carpeta y asociar su ID. Nunca sobrescribir.

## Estado de provisión y límites — revalidado 2026-12-14

La lectura Microsoft Graph con identidad ADMIN enumera las ocho carpetas de primer nivel aprobadas (01–08). La identidad Primary enumera seis (01, 02, 03, 04, 06, 08) y recibe 404 al consultar 05 y 07. Las consultas de ACL con ADMIN muestran Propietarios=owner y la service identity `MarianMadridCumplimiento@marianmadrid.onmicrosoft.com`=owner en 05/07; el grupo Integrantes no aparece en esas dos raíces. La diferencia de visibilidad es ACL, no ausencia física de las raíces.

Las rutas RAW de 06, 07 y 08 existen. En 08, `01_Fuentes_Atomicas_Raw` contiene las ocho carpetas de dominio (01–08), todas vacías en la lectura. `06/03_Fuentes_Atomicas_Raw/Movimientos_Fuente` y `07/01_Fuentes_Atomicas_Raw` también están vacías. La raíz 05 contiene `2026-T4` con tres subcarpetas derivadas.

**Lectura histórica, supersedida:** las pruebas físicas de esta sección describían un árbol QA que ya fue eliminado. La lectura posterior confirmó ocho raíces y rutas terminales canónicas. No extrapolar que todas las carpetas año/mes existan; verificar cada partición por lectura antes de una entrega autorizada.

No se ha escrito ningún evento de negocio, no se ha movido histórico, no se han modificado ACL ni secretos, y no se ha activado Wix/Power Automate. La lectura no prueba app roles Graph/Sites.Selected ni un round-trip del principal de aplicación. `EXTERNAL_INTEGRATION_READ_ONLY=true`; producción NO-GO hasta ACL de aplicación, retención, writer raw, QA sintético y E2E con read-back/hash.
