# Enrutamiento raw mensual por calendario fuente

**Estado:** resolvedor lógico puro implementado (incluye `invoices`, integrado en main por PR #1194); rutas lógicas puras; ocho dominios y stock provisionados como carpetas vacías para `2026/11` en `Documentos`; ACL, writer y despliegue Runtime no aprobados.
**Autoridad:** ADR-2026-12-11-RAW-SOURCE-REPOSITORY y RAW-SOURCE-EVENT-CONTRACTS.
**Biblioteca destino:** `Documentos` (nombre visible `Documentos compartidos`), drive `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S`. `MarianMadrid_RegistroFiscal` es una biblioteca distinta y no es destino de este enrutador.

## Regla de calendario

Cada evento se archiva según occurredAt, la fecha/hora del hecho declarada por el sistema fuente. Nunca se usa la fecha del worker, recordedAt ni exportedAt como sustituto. El año y mes se calculan en timeZone si la fuente lo proporciona; si no existe, se conserva el año/mes expresado por el propio timestamp ISO con offset, sin inventar una zona horaria. Se rechazan fechas ambiguas, imposibles o sin offset. Se aceptan segundos fraccionarios ISO con hasta nueve dígitos.

Un evento recibido en diciembre con occurredAt de noviembre vuelve a noviembre; un evento próximo al cambio de mes usa el mes del calendario fuente. El mes se escribe con dos dígitos.

## Rutas allowlist

| Dominio | Ruta base mensual |
|---|---|
| bookings | 09_Eventos_Operativos_Raw/01_Reservas/AAAA/MM |
| orders | 09_Eventos_Operativos_Raw/02_Pedidos/AAAA/MM |
| payments | 09_Eventos_Operativos_Raw/03_Pagos_Transacciones/AAAA/MM |
| tpv | 09_Eventos_Operativos_Raw/04_TPV/AAAA/MM |
| cash | 09_Eventos_Operativos_Raw/05_Caja_Movimientos/AAAA/MM |
| invoices | 09_Eventos_Operativos_Raw/07_Facturas/AAAA/MM |
| refunds | 09_Eventos_Operativos_Raw/06_Devoluciones_Reembolsos/AAAA/MM |
| inventory | 06_Inventario_y_Stock/Movimientos_Fuente/AAAA/MM |
| labor | 07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM |
| documents | 09_Eventos_Operativos_Raw/08_Documentos/AAAA/MM |

La ruta de facturas es una propuesta lógica dentro del área raw, pendiente de comprobar colisiones y aprobar ACL/estructura antes de crear carpetas. Facturas emitidas y recibidas conservan sus tipos y referencias originales; no se fusionan ni se clasifican por el enrutador. Las rutas son relativas a la biblioteca fiscal existente. Los nombres nuevos son propuesta de estructura: no se crearán hasta aprobar ACL diferenciadas, especialmente para datos laborales, y verificar colisiones con el histórico.

## Puerta de aprobación física (bloqueante)

Las rutas de esta tabla son un **mapa lógico propuesto**, no un inventario de carpetas existentes ni una autorización de escritura. La inspección GET-only del 2026-12-13 confirmó en la raíz únicamente `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `06_Inventario_y_Stock` y `08_Auditoria_y_Trazabilidad`. No aparecieron `09_Eventos_Operativos_Raw`, `07_Laboral_RD8_2019` ni `06_Inventario_y_Stock/Movimientos_Fuente`.

Por tanto:
- El resolvedor solo calcula una ruta candidata; no prueba que exista ni que sea autorizada.
- No se permite que el primer evento cree carpetas automáticamente.
- Antes de habilitar un writer, completar inventario recursivo de contenido/metadatos, colisiones y documentos históricos; aprobar mapa físico raw/derivados; verificar ACL de aplicación, gestoría y zona laboral; y validar que QA esté aislado.
- Solo después de ese gate, un provisionador controlado podrá crear explícitamente la estructura aprobada, con conflicto `fail`, relectura tras 409/412 y verificación de tipo carpeta. La creación no se dispara por la llegada de un evento.
- El writer posterior solo podrá crear archivos nuevos con semántica create-only; nunca sobrescribir originales ni aceptar rutas libres.

La jerarquía histórica de facturación y libros no se reutiliza automáticamente como raw por similitud de nombre. Los derivados de gestoría permanecen separados.

## Límites

La corrección del resolvedor y sus pruebas se limita a lógica pura. No modifica sharePointGraph.js, no crea carpetas online, no escribe archivos, no altera ACL, no activa secretos ni automatizaciones y no habilita producción. La integración con el capturador raw F00/F12 queda pendiente porque aún no existe un writer raw operativo acreditado. La zona laboral requiere carpeta y ACL separadas antes de habilitar entregas.


## Estado físico provisionado — 2026-12-13

La ubicación correcta se corrigió a la biblioteca `Documentos` / `Documentos compartidos`. Se crearon en su raíz `09_Eventos_Operativos_Raw` y las ocho carpetas de dominio definidas en la tabla, con `2026/11` bajo cada una. También se creó `06_Inventario_y_Stock/Movimientos_Fuente/2026/11`.

No se creó `07_Laboral_RD8_2019`: permanece bloqueado hasta verificar y separar ACL laboral. Tampoco se creó la zona de derivados de gestoría: falta aprobar su ruta física y ACL diferenciada. Todas las carpetas nuevas están vacías. La estructura histórica `2026/2026-11` no se modificó y no debe confundirse con las rutas raw `.../2026/11`.

El resolvedor sigue siendo puro y no escribe ni crea carpetas automáticamente. No habilitar writers hasta verificar ACL de aplicación/gestoría, aislamiento laboral, destino del secreto `MM_GRAPH_DRIVE_ID`, contrato raw y prueba E2E.
