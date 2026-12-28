> **Retirada parcial — 2026-12-22:** RawSourceOutbox, producers, writers, recovery y dispatch están retirados; el módulo rawSharePointRouting.js se conserva intacto como resolver puro de rutas para el futuro exportador directo. No escribe, no crea carpetas y no autoriza escrituras. La matriz de rutas refleja el esquema físico observado; la entrega desde colecciones originales sigue pendiente.

# Enrutamiento raw mensual por calendario fuente

Estado: resolvedor lógico puro actualizado al mapa de ocho raíces; no es writer, no crea carpetas y no acredita despliegue Runtime.
Autoridad: ADR-2026-12-11-RAW-SOURCE-REPOSITORY y RAW-SOURCE-EVENT-CONTRACTS.
Biblioteca: MarianMadrid_RegistroFiscal (única).
Regla de estructura: exactamente ocho carpetas de primer nivel; queda prohibida la raíz 09_Eventos_Operativos_Raw.

## Regla de calendario

Cada evento se archiva según occurredAt, la fecha/hora del hecho declarada por el sistema fuente. Nunca se usa la fecha del worker, recordedAt ni exportedAt como sustituto. El año y mes se calculan en timeZone si la fuente lo proporciona; si no existe, se conserva el año/mes expresado por el timestamp ISO con offset, sin inventar una zona horaria. Se rechazan fechas ambiguas, imposibles o sin offset. Se aceptan segundos fraccionarios ISO con hasta nueve dígitos.

Un evento recibido en diciembre con occurredAt de noviembre vuelve a noviembre; el mes se expresa con dos dígitos (MM). Las carpetas anuales y mensuales se crearán de forma dinámica solo cuando el provisionador controlado esté autorizado; nunca como efecto implícito de un webhook.

## Esquema físico lógico aprobado: ocho raíces

MarianMadrid_RegistroFiscal/
├── 01_Facturacion_Emitida/                  # histórico/documentos fiscales existentes
├── 02_Facturacion_Recibida_Proveedores/     # histórico/documentos de proveedor existentes
├── 03_Cierres_Z_Diarios/                    # cierres y evidencias existentes
├── 04_Libros_Registro_AEAT/                 # zona de derivados profesionales/libros
├── 05_Paquetes_Gestoria_Trimestral/         # SOLO derivados creados por gestoría
├── 06_Inventario_y_Stock/
│   └── 03_Fuentes_Atomicas_Raw/
│       └── Movimientos_Fuente/AAAA/MM/
├── 07_Laboral_RD8_2019/                     # raíz separada para ACL laboral
│   └── AAAA/Registros_Horarios_Mensuales/MM/
└── 08_Auditoria_y_Trazabilidad/
    ├── ADRs_Decisiones_Arquitectura/        # existente
    ├── Alertas_Sistema/                     # existente
    ├── Logs_Integridad_HashChain/           # existente
    └── 01_Fuentes_Atomicas_Raw/
        ├── 01_Reservas/AAAA/MM/
        ├── 02_Pedidos/AAAA/MM/
        ├── 03_Pagos_Transacciones/AAAA/MM/
        ├── 04_TPV/AAAA/MM/
        ├── 05_Caja_Movimientos/AAAA/MM/
        ├── 06_Devoluciones_Reembolsos/AAAA/MM/
        ├── 07_Facturas/AAAA/MM/
        └── 08_Documentos/AAAA/MM/

La raíz 05_Paquetes_Gestoria_Trimestral se reserva a derivados; nunca recibe envelopes raw. Las raíces 01–04 y 06 conservan su contenido histórico sin migración ni reclasificación. Los eventos raw de inventario se guardan bajo 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw; la jornada laboral queda bajo la raíz 07 independiente para poder aplicar ACL específica. Los otros ocho dominios operativos se agrupan bajo el subárbol raw dedicado de 08, sin crear una novena raíz.

## Rutas allowlist por dominio

| Dominio | Ruta base mensual |
|---|---|
| bookings | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/AAAA/MM |
| orders | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/AAAA/MM |
| payments | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/AAAA/MM |
| tpv | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV/AAAA/MM |
| cash | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/AAAA/MM |
| refunds | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/AAAA/MM |
| invoices | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/AAAA/MM |
| documents | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/AAAA/MM |
| inventory | 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM |
| labor | 07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM |

## Verificación de paridad SharePoint (GET-only)

- `verifySharePointDriveItemParity` resuelve cada segmento de la ruta canónica mediante Graph GET. Un HTTP 404 en la raíz, en cualquier carpeta, en los metadatos del item o durante la descarga de contenido se devuelve como `{ ok: true, matched: false, reason: "MISSING_IN_SHAREPOINT" }`; los errores de autorización, autenticación y servicio no se disfrazan como ausencia.
- Si Graph no proporciona `file.hashes.sha256Hash`, el verificador descarga el contenido como bytes y calcula SHA-256 sobre esos bytes. El digest se compara con `contentChecksum` del recibo inmutable del outbox, que se calculó sobre la serialización UTF-8 entregada.
- Los contratos offline cubren MATCHED, ausencia, SHA256_MISMATCH y alertas estructuradas/deduplicadas en ControlOperativo. La suite está registrada en `run-layer2.mjs`.

## Paridad router → aprovisionador

`rawSharePointRouting.js` es la SSOT ejecutable. El transporte RAW valida exactamente sus diez rutas y no inserta prefijo QA. Las ocho rutas operativas residen bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`; inventario bajo `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente`; laboral bajo `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM`. El router no provisiona carpetas; las particiones año/mes deben existir y comprobarse mediante GET antes de una entrega autorizada.

## Política de entorno y autorización de escritura RAW

Mientras `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED === false`, el writer etiqueta los eventos RAW como `synthetic-qa`. La aprobación de producción cambia la clasificación de entorno; no se utiliza un selector manual de destino para bloquear el circuito RAW.

La captura y entrega RAW son best-effort respecto al flujo comercial. El transporte escribe únicamente en la biblioteca canónica `MarianMadrid_RegistroFiscal`, valida el siteId/driveId, aplica allowlist estricta de rutas y resuelve carpetas existentes sin aprovisionamiento implícito. La carga es create-only mediante `conflictBehavior=fail`; un conflicto 409/412 se trata como elemento existente y solo se acepta tras read-back y coincidencia SHA-256. No hay sobrescritura ni borrado de fuentes.

La retirada del opt-in manual de Graph no modifica el aislamiento AEAT: `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y las comunicaciones AEAT siguen cerradas mediante sus controles específicos. El gate global C3/SharePoint fue retirado; no existe flag de writer legacy de caja en el backend vigente. AEAT/SIF/QR y sus efectos externos permanecen fuera del circuito RAW.

## Custodia de los datos originales

- Un evento fuente por registro/evento original; conservar eventId, eventType, IDs de origen, revisión, valores, tipos, ausentes/null, arrays, precisión, timestamps y zona horaria tal como los proporciona el sistema.
- Conservar los bytes exactos de documentos originales; calcular SHA-256 sobre esos bytes antes de enviar y comprobar el mismo hash después de read-back.
- Los metadatos técnicos de transporte (Graph driveId, itemId, webUrl, estado de entrega, reintentos, hash remoto y traceId) van en un manifiesto/ledger técnico separado; no se insertan ni alteran el payload fuente.
- Correcciones y rectificaciones se añaden como nuevos eventos/documentos relacionados. Nunca sobrescribir ni borrar una fuente verificada.
- No calcular impuestos, totales, bases, cuotas, importes netos, cuentas PGC, deducibilidad, devengo, conciliaciones ni clasificaciones dentro de la zona raw.
- La minimización de datos se define por finalidad y versión antes de captura; no se alteran registros en Wix ni se exportan secretos, PAN/CVV, tokens o credenciales.
- La gestoría tiene lectura de fuentes y escritura únicamente en derivados. La raíz laboral necesita ACL separada; no habilitar allí escritura de la aplicación hasta probar permisos.

## IDs técnicos y manifiesto de rutas

El provisionador, una vez habilitado, debe resolver y persistir un manifiesto versionado por entorno/biblioteca con tenantId, siteId, driveId y listId de la biblioteca; driveItemId de cada carpeta raíz y subcarpeta; ruta relativa canónica, sourceDomain, schemaVersion, createdAt, versión del manifiesto y estado de validación.

Por archivo se registra eventId, sourceRecordId, driveId, itemId, webUrl, payloadSha256, documentSha256, eTag/versionId y estado de read-back. Los IDs Graph son opacos y no se derivan de nombres. No se hardcodean en el router. Resolver por ruta allowlist y almacenar los IDs devueltos tras creación/lectura. Crear con conflicto fail, tratar 409/412 con relectura y verificación de tipo, y nunca usar replace para fuentes. El manifiesto no contiene secretos ni payloads personales.

## Estado físico y gates

La relectura GET-only de esta sesión confirma el sitio Marian Madrid - Archivo de Cumplimiento, biblioteca MarianMadrid_RegistroFiscal, y seis raíces físicas existentes: 01, 02, 03, 04, 06, 08. Las raíces 05 y 07 todavía no aparecen en la enumeración actual. No se crean carpetas en esta intervención porque la acción disponible de creación es path-based y no permite fijar explícitamente el driveId; usarla podría volver a escribir en la biblioteca por defecto Documentos. No se utilizará.

Antes de provisionar: verificar ACL por persona/app, aislamiento laboral, versionado, auditoría, retención y protección de borrado; completar inventario de fuentes/productores; validar QA sintético separado; y disponer de una operación de creación dirigida al drive ID exacto. La creación mensual se habilita solo tras esos gates.

El router solo calcula rutas. Existe writer RAW y transporte Graph con reserva idempotente, creación sin sobrescritura y read-back SHA-256. Sigue pendiente acreditar E2E Wix Runtime → Graph app-only → SharePoint → read-back SHA-256 en Wix Test Site; producción NO-GO hasta completar esa verificación.
