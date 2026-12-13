# Enrutamiento raw mensual por calendario fuente

**Estado:** resolvedor de rutas implementado; corrección de cobertura de facturas propuesta en PR, pendiente de CI/revisión; no desplegado ni conectado a un writer.
**Autoridad:** ADR-2026-12-11-RAW-SOURCE-REPOSITORY y RAW-SOURCE-EVENT-CONTRACTS.
**Biblioteca:** MarianMadrid_RegistroFiscal (única).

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

## Creación automática e idempotente

El transporte raw debe recibir la ruta resuelta y recorrer sus segmentos desde la raíz de la biblioteca con ensureChildFolder: consultar hijos, reutilizar la carpeta existente, crear solo el segmento ausente y, ante conflicto 409/412, volver a leer. Nunca sobrescribir archivos ni aceptar rutas libres. El primer evento del mes provoca la creación; los siguientes reutilizan la carpeta. Eventos atrasados pueden crear el mes histórico correspondiente.

## Límites

La corrección del resolvedor y sus pruebas se limita a lógica pura. No modifica sharePointGraph.js, no crea carpetas online, no escribe archivos, no altera ACL, no activa secretos ni automatizaciones y no habilita producción. La integración con el capturador raw F00/F12 queda pendiente porque aún no existe un writer raw operativo acreditado. La zona laboral requiere carpeta y ACL separadas antes de habilitar entregas.
