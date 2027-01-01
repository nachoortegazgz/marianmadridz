# Cierre de sesión — preparación CMS QA — 2027-01-01

## Baseline GitHub
- Repositorio: `nachoortegazgz/marianmadridz`.
- Rama base comprobada: `main`.
- HEAD base al iniciar esta consolidación: `d472f1bbb55fc8f8fe7d243f4693efc042842bc3`.
- La PR #2402 se fusionó mediante squash tras los tres checks obligatorios en `completed/success`; commit de merge: `6eb7d58ef22b3c735a5ec14d39807140e91c1df7`.
- Los cambios CMS descritos abajo se realizaron directamente en el tenant Wix mediante Wix Data API V2; no equivalen a un despliegue de código.

## Mutaciones CMS ejecutadas y verificadas
Sitio Wix: `188bed94-177c-4bc9-a9f0-35080d874f3e`.

### Vaciado de registros
Se truncaron exactamente estas cuatro colecciones propias:
| Colección | Antes | Después |
|---|---:|---:|
| TransaccionesTPV | 14 | 0 |
| TrazabilidadEjecuciones | 19 | 0 |
| MovimientosCaja | 1 | 0 |
| RegistroIntegracion | 8 | 0 |

Cada truncate devolvió HTTP 200 y los recuentos posteriores fueron cero. No se truncaron catálogos ni colecciones nativas de Wix. Tampoco se modificaron `AeatFiscalLedger`, `AeatFiscalOutbox`, configuración AEAT ni SharePoint.

### CajaActual
Se actualizó el singleton `SINGLE_ITEM_ID` / `CAJA_PRINCIPAL` al Estado Cero y se leyó de nuevo desde Wix:
- `cashRegisterStatus=CERRADA`
- `openingCashAmount=0`, `cashAmount=0`
- Todos los campos monetarios y contadores verificados en cero.
- `posIntegrationStatus=NO_ENVIADO`, `snapshotSource=TPV_LEDGER`.
- Fecha de registro: `2027-01-01T21:39:25.189Z`.
- Trace: `CMS_FACTORY_ZERO_RESET_1798839565189`.
- Se guardó un resumen del estado sintético anterior bajo `conceptOperations.tpvRuntime.legacyProjection`.
- Read-back: PASS. No se registró movimiento económico ni se llamó a cobros.

**Nota de precedencia:** esta evidencia de mutación directa del tenant es posterior y supersede las descripciones anteriores de CajaActual OPEN/300 EUR contenidas en snapshots históricos. No reescribir los históricos; consultar este addendum para el estado posterior a las 21:39:25Z.

## Etiquetas públicas de campos
Se usó el endpoint oficial Wix Data API V2 `PATCH /wix-data/v2/collections/{dataCollectionId}/patch-field`, modificando solo `displayName` y manteniendo las claves técnicas y tipos.

Resultado: 611 etiquetas traducidas, 0 errores, en 14 colecciones propias:
- CajaActual: 83
- CitasF2: 25
- ComplementosCatalogo: 13
- ConfigRegistroJornada: 20
- ControlOperativo: 30
- HistoricoCierresZ: 62
- LibroAsientosContablesDetalle: 97
- MapaStaff: 46
- MovimientosCaja: 107
- RegistroIntegracion: 17
- RegistrosHorariosStaff: 43
- ServiciosCatalogo: 39
- TransaccionesTPV: 20
- TrazabilidadEjecuciones: 9

No se modificaron etiquetas de colecciones AEAT ni de colecciones gestionadas por apps Wix. Las etiquetas son metadata de CMS y no cambian nombres de campos consumidos por Velo.

## Índices — read-back final
La consulta oficial Wix Data API V2 `GET /wix-data/v2/indexes?dataCollectionId=...` devolvió estado `ACTIVE` para los tres índices de usuario. No se volvieron a crear ni modificar.

| Colección | Índice | Campos | ID | Estado |
|---|---|---|---|---|
| TrazabilidadEjecuciones | ix_trace_execution_id | executionId ASC | 0ed9a08a-59ad-4641-8fa1-9e4a958b0b84 | ACTIVE |
| TrazabilidadEjecuciones | ix_trace_trace_id | traceId ASC | 3bdc7560-8de4-45a7-90a9-2359bb22758e | ACTIVE |
| TransaccionesTPV | ix_tpv_session_order | sessionId ASC, orderId ASC | 7c09ed66-99a5-4f74-9a00-e4b40dfe9ba2 | ACTIVE |

Se conservaron los índices `SYSTEM` activos. Los tres índices de usuario están listos según el read-back del tenant realizado en esta sesión.

## Límites de alcance
- No se borraron registros de ControlOperativo, CitasF2, HistoricoCierresZ, LibroAsientosContablesDetalle, RegistrosHorariosStaff, MapaStaff ni catálogos. Aunque hubo autorización general para limpiar registros, no se realizó truncado masivo de esos dominios porque pueden contener controles, reservas, asientos o evidencia operativa no clasificados. Su limpieza requiere clasificación por contrato y dependencias, no inferencia por fecha/estado.
- No se alteraron configuraciones AEAT, SharePoint, writers externos, permisos, automatizaciones, notificaciones ni cobros.
- El CMS es el tenant compartido; el estado Draft del Editor no lo convierte en sandbox.
- Etiquetas CMS no sustituyen actualización del contrato versionado `docs/ESQUEMA_CMS.md`; las claves/tipos físicos permanecen sin cambios. Este addendum registra la evidencia de tenant.

## Validación y cierre
- Vaciados: 4/4 PASS con recuento posterior cero (evidencia de ejecución registrada en la sesión previa).
- Estado Cero: read-back PASS; campos monetarios/contadores cero (evidencia de ejecución registrada en la sesión previa).
- Etiquetas: 611 actualizadas, 0 fallos (evidencia de ejecución registrada en la sesión previa).
- Índices: 3/3 ACTIVE, read-back Wix en esta sesión.
- PR #2402: merged; commit `6eb7d58ef22b3c735a5ec14d39807140e91c1df7`.
- CI PR #2402: Backend offline quality gates run `53204397807` SUCCESS; Wix platform guards `53204397773` SUCCESS; Documentation quality `53204397794` SUCCESS.
- No se ejecutó E2E Runtime ni se realizaron cobros, notificaciones o remisiones AEAT.

## Siguiente paso
Continuar con una auditoría de consultas reales y contratos de las colecciones restantes antes de proponer índices o limpieza adicional. El sitio permanece en Draft; no se considera aprobado para producción ni E2E comercial.
