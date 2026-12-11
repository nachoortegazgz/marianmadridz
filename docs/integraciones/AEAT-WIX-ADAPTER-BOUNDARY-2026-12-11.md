# Frontera de integración Wix ↔ AEAT / VERI*FACTU — 2026-12-11

**Autoridad:** BOE para obligaciones legales; especificación técnica vigente de AEAT para cada elemento.  
**Estado:** desarrollo/QA. No desplegado, no certificado y sin remisión real acreditada.

## 1. Precedencia e integridad

1. La normativa consolidada BOE prevalece para obligaciones legales.
2. La especificación oficial AEAT prevalece para su elemento: XSD/WSDL, XML, orden y contenido de campos, algoritmo de huella, firma cuando proceda, QR, endpoint, transporte, validaciones y respuestas.
3. Los artefactos oficiales fijados por SHA-256 en `docs/integraciones/aeat-artifacts/2026-12-08/official/` son inmutables. No se corrigen, reformatean ni adaptan para acomodar Wix. Una nueva publicación oficial se incorpora como nueva versión con origen, fecha, digest y pruebas; nunca se sobrescribe silenciosamente.
4. El código Marian Madrid es un adaptador subordinado. Si contradice AEAT, se modifica o retira el adaptador; nunca el artefacto oficial.
5. Wix CMS y Wix Apps conservan sus contratos nativos para sus objetos. La capa fiscal consume hechos aprobados mediante APIs/adaptadores; no reescribe colecciones internas de aplicaciones.
6. SharePoint custodia evidencias verificadas; no genera, firma ni remite registros AEAT.

## 2. Integridad por elemento

| Elemento | Autoridad técnica | Regla de integración |
|---|---|---|
| XML de facturación y eventos SIF | XSD AEAT correspondiente | Construir desde snapshot fiscal aprobado; validar sin alterar el esquema. |
| Huella fiscal | Algoritmo y orden de campos AEAT | Implementación aislada, vectores oficiales y cadena fiscal separada del hash TPV. |
| Firma | Reglas AEAT y modalidad aplicable | Solo donde corresponda; XAdES no se impone universalmente a VERI*FACTU. |
| QR | Especificación QR AEAT, modalidad y entorno | Respetar parámetros, formato y endpoint oficiales; no reutilizar QR interno. |
| Eventos SIF | EventosSIF.xsd y requisitos de modalidad | Aplicación condicionada a NO VERI*FACTU; no confundir con log/outbox técnico. |
| Remisión/respuesta | WSDL, XSD y documentación AEAT | Transporte aislado, validación de respuesta y estados trazables. |
| Identidad SIF | Especificación SIF y declaración responsable | Configuración versionada y aprobada; no inferirla de Wix. |

## 3. Conflictos Wix y código previo detectados

| Área | Conflicto/riesgo | Resolución |
|---|---|---|
| `MovimientosCaja` / `cajas.web.js` | Hash interno de caja no equivale a huella AEAT. | Mantener ambos dominios separados; el adaptador fiscal calcula la huella oficial desde snapshot. |
| TPV / `TransaccionesTPV` / Wix Stores-Payments | Ledger comercial/pago no equivale por sí solo a registro fiscal SIF. | Conciliar IDs y hechos de origen; emitir solo tras clasificación y aprobación fiscal. |
| Wix Bookings / `CitasF2` | Proyección de reserva no es factura ni registro fiscal. | Bookings conserva el ciclo nativo; proyección no aporta importes/impuestos sin snapshot aprobado. |
| Wix Invoices | La factura Wix no acredita por sí sola conformidad SIF ni remisión AEAT. | Adaptar solo campos demostrablemente equivalentes; mantener registro fiscal canónico separado. |
| QR TPV previo / `aeatQr.js` | No está demostrada equivalencia de URL, impresión y lectura física. | Un único adaptador fiscal AEAT por modalidad/entorno; no declarar operativo el QR anterior sin evidencia. |
| `RegistroIntegracion` | Outbox técnico no es RegistroEvento SIF. | Outbox solo transporte/idempotencia; generar evento SIF solo cuando modalidad y esquema lo exijan. |
| Velo / dependencias Node | CI offline no acredita compatibilidad del runtime Wix. | Aislar dependencias y validar runtime autenticado antes de desplegar. |
| Wix Apps | Escritura directa en colecciones internas puede romper invariantes nativas. | Usar APIs oficiales; nunca aplicarles borrado QA del CMS propio. |

### Conflictos concretos ya observados

- `cajas.web.js` conserva hash/cadena operativa; `aeatHash.js` implementa contrato fiscal. No deben compartir digest ni sustituirse.
- `aeatQr.js` existe, pero no está acreditada impresión/lectura física ni integración completa con writers canónicos.
- El Outbox TPV produce `AEAT_MOVEMENT_PENDING_CLASSIFICATION`, no un RegistroAlta ni una remisión AEAT.
- `aeatEventXml.js` construye RegistroEvento NO VERI*FACTU; no debe ejecutarse universalmente en VERI*FACTU.
- Wix Invoices V1 está instalado; Invoices V4 devolvió HTTP 428 en auditoría previa. No asumir equivalencia.
- El runtime Wix y los procesos Wix Apps no han superado E2E fiscal completo.

## 4. Interruptor transversal

La única fuente es `DATA_LIFECYCLE_MODE` en `src/backend/internalConfig.js`. Actualmente es una constante de backend revisada en Git, no un control editable desde el frontend ni un interruptor de administración Wix:

- `FASE_DESARROLLO`: nuevas escrituras propias clasificadas reciben `SYNTHETIC_TEST` en servidor. Se aplican validaciones estructurales y contratos de dominio; las dependencias externas irreversibles se sustituyen por adaptadores de prueba.
- `ACTIVIDAD_REAL`: nuevas escrituras reciben `OPERATIONAL`; los ledgers fiscales, de caja, cierre, contabilidad y jornada conservan append-only. El modo nunca desactiva estas garantías, ni siquiera para filas sintéticas.
- La marca no puede ser suministrada por navegador ni cambiar en update.
- `RegistroIntegracion`, objetos internos Wix Apps, reservas nativas y pagos no se vuelven borrables por estar en desarrollo. `CitasF2` sigue el flujo de cancelación nativo y no permite borrado directo.
- El borrado/reset seguro de fixtures persistidos requiere un servicio de limpieza separado, idempotente y con comprobación de referencias/cadena; todavía no está habilitado. Por tanto, las pruebas completas se hacen creando registros sintéticos nuevos y recorriendo los mismos writers, no eliminando registros del ledger.
- Las pruebas recorren los mismos contratos; solo se sustituyen dependencias externas no disponibles o efectos irreversibles. Un registro sintético no puede activar remisión AEAT, cobro ni notificación real.

Cambiar el modo no clasifica ni borra históricos. Las filas sin `recordNature` permanecen intactas y bloqueadas para mantenimiento destructivo hasta inventario, conciliación y aprobación. No se resetea `CajaActual` ni contadores al cambiar el interruptor.

## 5. Código que no debe alterarse para resolver conflictos

- `docs/integraciones/aeat-artifacts/2026-12-08/official/**` y sus manifiestos/digests.
- Orden de campos y algoritmos AEAT de `aeatHash.js`.
- Contrato QR oficial.
- Esquemas de eventos SIF y facturación.

Los cambios se realizan en adaptadores, mappings, writers propios y pruebas contractuales. Toda actualización oficial se versiona como nuevo bundle. CI comprueba digest, imports locales, validación XSD y regresiones.

## 6. Gates pendientes

- Confirmar modalidad y aplicabilidad con asesoría.
- Completar snapshot fiscal canónico y matriz IVA/series/documentos aprobada.
- Probar golden vectors oficiales de hash y QR, render/impresión y lectura.
- Validar XML real de alta/anulación y respuestas con XSD/WSDL fijados.
- Acreditar certificado, representación, firma cuando proceda y transporte.
- Conectar writers Wix/TPV y Wix Apps sin duplicar operaciones; probar idempotencia, concurrencia, reintentos y recuperación.
- Probar runtime Wix; acreditar remisión/respuesta AEAT de pruebas.
- Verificar retención, permisos, auditoría y custodia SharePoint.

**Conclusión:** el adaptador debe adaptarse a AEAT y Wix, no al revés. Integración parcial en desarrollo; sin GO productivo.
