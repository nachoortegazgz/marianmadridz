# Auditoría de ACL y gates de captura RAW — 2026-12-17

**Alcance:** lectura de código en `main`, permisos Graph de elementos seleccionados de la biblioteca canónica y estado de seguridad del transporte.  
**Repositorio auditado:** `nachoortegazgz/marianmadridz`  
**HEAD auditado:** `eb0435b975d1f3c965000eb38ae1c6623d21b8c1`  
**Sitio:** `MarianMadridCumplimiento`  
**Biblioteca:** `MarianMadrid_RegistroFiscal`

## Dictamen

**NO-GO para activar captura o entrega RAW.** Se confirma una discrepancia de permisos en la carpeta de inventario y no se ha acreditado el grant app-only del principal Graph. El código mantiene correctamente los gates cerrados; no deben relajarse hasta cerrar los prerrequisitos.

## Evidencia de permisos Graph

La consulta `list_item_permissions` devolvió las siguientes asignaciones para los elementos consultados:

| Elemento | Asignación relevante observada | Lectura |
|---|---|---|
| `06_Inventario_y_Stock` | Grupo Integrantes: `write` | Debe quedar en `read` como grupo observador; no es el writer RAW |
| `07_Laboral_RD8_2019` | No apareció asignación de grupo Integrantes; sí propietarios y `existingAccess: read` | Objetivo: `NO_ACCESS` para Integrantes; el writer es un principal separado |
| `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` | Grupo Integrantes: `read` | No acredita permiso de escritura para el principal Graph |
| Raíz de biblioteca (lectura previa) | Grupo Integrantes: `write` | Permiso amplio heredable que debe reconciliarse con ACL únicas de carpetas |

**Límite de esta evidencia:** la salida de permisos es una instantánea de asignaciones devueltas por Graph para elementos concretos. No es una evaluación completa de permisos efectivos de cada usuario o aplicación, no demuestra el principal efectivo usado por Wix y no sustituye la inspección de herencia, grupos anidados, enlaces compartidos y permisos de aplicación.

## Contrato ACL vigente y script de endurecimiento

- El grupo Integrantes es observador, no writer RAW. El objetivo actual es Read en las raíces operativas aprobadas y ausencia de acceso en 05_Gestoria y 07_Laboral.
- La lectura actual confirma Integrantes=write heredado en 06_Inventario_y_Stock y Integrantes=read en 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw. 05_Paquetes_Gestoria_Trimestral y 07_Laboral_RD8_2019 no muestran asignación de Integrantes; ambos tienen permisos directos para propietarios y las dos cuentas administrativas, además de enlaces existingAccess read devueltos por Graph.
- La versión inicial del script no protegía correctamente la excepción laboral. En la rama de PR #1463 se corrigió: TargetRoots aplica Read solo a biblioteca/raíces operativas; RestrictedRoots incluye 05 y 07, exige HasUniqueRoleAssignments y elimina cualquier rol del grupo general en esas raíces. Si la carpeta restringida hereda permisos, -Apply falla sin romper la herencia.
- El script no modifica permisos directos de usuarios, propietarios, enlaces existingAccess ni permisos de aplicación. No se ha ejecutado -Apply; las ACL físicas siguen intactas.
- El writer Graph debe autorizarse separadamente mediante Sites.Selected y el contrato backend append-only. No conceder escritura a Integrantes ni Sites.FullControl.All a la app Wix.

**Acción:** mantener el script en plan-only hasta confirmar la matriz ACL completa, herencia y permisos de las listas; aplicar solo en una ventana autorizada y volver a leer todas las asignaciones.

## Código y gates comprobados

En `src/backend/internalConfig.js`:

- `RAW_SOURCE_CAPTURE_MODE = "disabled"`.
- `EXTERNAL_INTEGRATION_READ_ONLY = true`.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`.
- Escrituras fiscales TPV/caja y fichaje deshabilitadas.

En `src/backend/exports/rawSourceWriterCore.js`:

- El escritor rechaza entornos distintos de `synthetic-qa`.
- Calcula ruta mensual desde `occurredAt`.
- Reserva en el Outbox antes de transportar.
- Exige recibo de entrega y read-back verificado para declarar `DELIVERED`.

En `src/backend/exports/rawSourceOutbox.js`:

- `listPending`, `reserveEvent`, `appendRecoveryEvent` y `listRecentDeliveredReceipts` filtran o validan `environment === "synthetic-qa"`.
- El Outbox es append-only por eventos y recibos inmutables.
- El CMS no debe recibir payload RAW en el campo no cifrado `payload`; se conserva un puntero/checksum.

En `src/backend/exports/sharePointGraph.js`:

- El transporte exige `environment === "synthetic-qa"`.
- Exige `GRAPH_QA_DELIVERY_ENABLED=true`.
- Rechaza cuando `EXTERNAL_INTEGRATION_READ_ONLY` está activo.
- Comprueba destino canónico y ruta allowlisted.
- Resuelve carpetas existentes sin crearlas.
- Usa creación sin sobrescritura y read-back SHA-256.

Esto significa que no existe un camino de captura/entrega de datos reales habilitado. **No se debe eliminar el filtro sintético ni activar flags como solución aislada.**

## Bloqueos priorizados

### P0 — ACL / identidad Graph
1. Obtener la ACL completa de biblioteca, 06, 07, 08 y subcarpetas terminales.
2. Identificar herencia y permisos únicos.
3. Identificar el principal de aplicación Wix/Graph por client ID (sin revelar secretos).
4. Verificar consentimiento `Sites.Selected` y grant específico sobre el sitio.
5. Probar lectura Graph del principal y documentar el resultado; cualquier prueba de escritura debe esperar a una autorización y entorno de prueba aislado.

### P0 — contrato Wix de captura
**Hallazgo estático adicional:** la búsqueda de referencias a `writeRawSourceEventCore`, `writeRawSourceEvent` y `dispatchRawSourceBestEffort` no encuentra wiring desde handlers/eventos de negocio a productores de dominio. El core solo se invoca desde el wrapper público y desde tests; el dispatcher existe como frontera best-effort, pero no está conectado a productores. Por tanto, los diez dominios de routing no equivalen a diez capturadores operativos y no hay evidencia de captura RAW de reservas, pedidos, pagos, TPV, caja, facturas, devoluciones, documentos, inventario o laboral.

1. Diseñar y revisar los productores por dominio; no conectar un handler hasta definir evento fuente, identificador inmutable, revisión, `occurredAt`, clasificación, minimización y política de reintento.
2. Documentar para cada dominio origen, esquema, evento, timestamp, clasificación y política de minimización.
3. Separar explícitamente captura local, entrega sintética y eventual entrega real.
4. Definir aprobación legal/operativa y pruebas de no pérdida antes de soportar un entorno no sintético.
5. No aceptar un parámetro de navegador como prueba de entorno o autorización.
6. Mantener el despacho best-effort para que una incidencia RAW nunca revierta ni interrumpa una transacción comercial.

### P1 — conciliación de servicio
1. El método actual de lectura de recibos está filtrado a `synthetic-qa`.
2. No se ha acreditado un endpoint Wix autenticado de servicio a servicio GET-only para PA-02.
3. Diseñar identidad no interactiva, autenticación, paginación, límites, DTO minimizado, protección anti-replay y auditoría.
4. No exponer payload RAW, PII, tokens, secretos ni credenciales.
5. Hasta desplegar y probar ese endpoint, PA-02 solo puede declarar `SHAREPOINT_OBSERVATION_ONLY`.

### P1 — particiones y retención
1. Las carpetas terminales observadas no acreditan todas las particiones año/mes.
2. No crear carpetas desde eventos ni desde Power Automate.
3. Verificar versionado, retención, auditoría, DLP y protección contra eliminación antes de producción.
4. Tratar laboral como dominio segregado, con ACL propia.

## Hallazgo crítico: ausencia de productores conectados

La existencia de `rawSourceWriter.js`, `rawSourceDispatch.js`, diez rutas y suites offline demuestra componentes reutilizables, no captura real. El wrapper `writeRawSourceEvent()` depende de un contexto server-side autorizado; con el gate actual `disabled` no reserva nada. El dispatcher `dispatchRawSourceBestEffort()` es una utilidad genérica, no un hook de Wix conectado a los eventos nativos. No se debe declarar cobertura por dominio hasta que cada productor esté cableado, revisado y probado en runtime.

## Acciones ejecutadas en esta auditoría

- Lectura de repositorio y módulos de router, Outbox, writer, transporte, configuración y plan Power Automate.
- Lectura Graph de sitio/biblioteca y permisos de elementos seleccionados.
- Confirmación de que el script PnP define el rol append-only, pero la lectura actual no demuestra que esté aplicado a Inventario.
- No se modificaron permisos, secretos, carpetas, listas, flujos, colecciones ni datos Wix.
- No se habilitó ninguna escritura.

## Criterio de salida

No cambiar `RAW_SOURCE_CAPTURE_MODE`, `EXTERNAL_INTEGRATION_READ_ONLY`, el gate Graph ni los writers fiscales/laborales/comerciales hasta que:
- ACL y principal Graph estén certificados;
- el contrato de captura y la minimización estén aprobados;
- exista endpoint de conciliación de solo lectura cuando PA-02 lo requiera;
- las particiones necesarias existan y sus ACL estén verificadas;
- una prueba sintética aislada acredite create-only, idempotencia, recuperación, read-back y SHA-256;
- una aprobación independiente autorice cualquier cambio de modo.

**Estado final: RELEASE NO-GO.**


## Addendum — lectura CMS Wix en vivo (17-12-2026)

Se realizó una consulta REST **GET/POST de conteo, exclusivamente de lectura**, al sitio Wix `188bed94-177c-4bc9-a9f0-35080d874f3e`. La consulta devolvió 45 colecciones.

| Colección | Tipo | Recuento | Permisos declarados |
|---|---|---:|---|
| `RawSourceOutbox` | NATIVE | 0 | insert/update/remove/read = ADMIN |
| `AeatFiscalOutbox` | NATIVE | 0 | insert/update/remove/read = ADMIN |

### Esquema y protección del Outbox RAW

- `serialized`: campo TEXT con `encrypted=true`; contiene el envelope serializado según el contrato de código.
- `payload`: campo OBJECT con `encrypted=false`. El código actual `buildPhysicalFields()` escribe exclusivamente un puntero no sensible `{ storageField: "serialized", contentChecksum }`, nunca el payload de negocio. La suite `rawSourceOutbox.test.mjs` prueba que no se filtra `orderId` en ese objeto.
- El campo `payload` no debe recibir nunca el payload RAW completo. La protección real depende también de que ningún otro productor o proceso escriba datos en él.
- Los permisos de colección están declarados como ADMIN en las cuatro operaciones. Esto no sustituye la auditoría de permisos efectivos de identidad, de los roles CMS ni del acceso de la aplicación Graph.

### Resultado

El recuento en vivo confirma que no hay reservas ni recibos RAW registrados en el Outbox. El recuento cero coincide con los gates cerrados y con la ausencia de productores conectados identificada en la búsqueda estática.

La colección `AeatFiscalOutbox` también está vacía y restringida a ADMIN; no se ha intentado insertar ni modificar datos.

**No se escribieron datos ni se alteró ningún esquema Wix.** Esta lectura refuerza el dictamen NO-GO: el modelo de almacenamiento está preparado parcialmente, pero todavía no existe flujo operativo demostrado.


## Addendum — lectura ampliada ACL de las ocho raíces (17-12-2026)

Se volvió a leer con la conexión ADMIN la lista de permisos Graph de las ocho carpetas raíz y de los subárboles RAW, Inventario y Laboral. Resultado de asignaciones devueltas:

| Raíz | Grupo Integrantes | Propietarios | Visitantes |
|---|---|---|---|
| 01 Facturación emitida | write | owner | read |
| 02 Facturación recibida/proveedores | write | owner | read |
| 03 Cierres Z diarios | write | owner | read |
| 04 Libros registro AEAT | write | owner | read |
| 05 Paquetes gestoría trimestral | sin asignación visible | owner | sin asignación visible |
| 06 Inventario y stock | write | owner | read |
| 07 Laboral RD8/2019 | sin asignación visible | owner | sin asignación visible |
| 08 Auditoría y trazabilidad | read | owner | sin asignación visible |

Subárboles comprobados:
- `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw`, `Actas_Ajuste_Recuento` y `Cierres_Inventario_Anual`: Integrantes = `write`.
- Las ocho carpetas de dominio dentro de `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`: Integrantes = `read`.
- `07_Laboral_RD8_2019/2026/Registros_Horarios_Mensuales`: no aparece asignación del grupo Integrantes; propietarios = `owner`, además de un permiso `existingAccess` devuelto por Graph.

La lectura de `get_drive_item` confirma que las ocho raíces son carpetas en la biblioteca canónica. El catálogo de etiquetas de sensibilidad devuelto para el tenant está vacío (`value=[]`); esto no demuestra ausencia de políticas de retención o DLP, que no se han consultado.

### Interpretación y riesgo

1. No es solo una excepción en Inventario: las raíces 01–04 también devuelven `write` para Integrantes. Por tanto, la matriz ACL real es heterogénea y más amplia que la descrita por el script actual, que solo intenta endurecer 06 y 08.
2. El grupo Integrantes con `write` en 01–04 y 06 no cumple una política de custodia estricta de registros inmutables si ese rol permite modificar o borrar documentos.
3. No se debe ejecutar el script existente con `-Apply`: no cubre 01–04 ni 07 y no define una política aprobada para cada raíz. Tampoco se debe cambiar el rol general del grupo sin verificar usuarios, procesos y acceso de recuperación.
4. `existingAccess` es un permiso de enlace/compartición que Graph no atribuye a un principal concreto en esta salida; no debe interpretarse como una ACL explícita del grupo.
5. Estas son asignaciones visibles, no una resolución exhaustiva de herencia, grupos anidados, acceso app-only o permisos efectivos. Se requiere una exportación PnP/CSOM con `HasUniqueRoleAssignments`, `RoleAssignments` y grupos anidados para cerrar el análisis.

**Decisión:** riesgo P0 de gobernanza ACL; mantener los gates de captura/entrega cerrados hasta aprobar la matriz objetivo por dominio y ejecutar read-back completo.


## Corrección de alcance — wiring parcial de productores Wix (17-12-2026)

**Corrección expresa de una conclusión de la versión inicial:** la búsqueda estática ampliada en el repositorio encontró productores conectados. La afirmación anterior de que no existía ningún caller de dominio era demasiado amplia y queda sustituida por esta matriz.

| Área | Wiring encontrado | Límite |
|---|---|---|
| eCommerce Orders | `events.js` llama a `captureEcomOrderCore` para ORDER_CREATED y ORDER_UPDATED | ORDER_CANCELED no estaba incluido; captura después del handler |
| eCommerce payment status | `events.js` llama a `captureEcomPaymentCore` | Solo admitía PAID y etiquetaba el origen como OrderTransactions aunque el evento es de Orders |
| Refunds | `captureEcomRefundsCore` tras resolución de transacciones | Es una instantánea derivada de Order Transactions, no el webhook/registro raw original |
| Reservas | `bookingSaga.js` emite BOOKING_CREATED/BOOKING_DUAL_CREATED | Es un evento de la saga propia con timestamp de worker; no archiva el payload de los eventos nativos Booking Created/Confirmed/Rescheduled/Canceled |
| TPV | `tpvVentas.web.js` emite venta nueva confirmada | Evento propio de la transacción TPV; no sustituye al evento del proveedor de pagos |
| Caja | `tpvCierres.web.js` emite cierre Z persistido | No cubre todos los movimientos, aperturas, arqueos ni ajustes de caja |
| Laboral | `horario.web.js` emite fichaje persistido | No cubre correcciones/aprobaciones laborales ni acredita custodia segregada |
| Facturas, inventario, documentos | No se encontró un productor RAW equivalente en esta búsqueda | Pendientes de contrato, fuente y wiring |

### Corrección implementada e integrada en main (PR #1446, merge commit 41a51514ba5566e2ff133bc7acbc004446c731f1)

- Se adelanta la captura original de ORDER_CREATED, ORDER_UPDATED, ORDER_CANCELED y ORDER_PAYMENT_STATUS_UPDATED al interior del claim, antes del handler de negocio.
- El despacho sigue siendo best-effort: errores de captura no interrumpen la operación comercial.
- El evento de pago conserva el ID y tipo originales, usa Orders como colección fuente y captura todas las transiciones de estado; no se infiere que cada evento represente un pago liquidado.
- Los snapshots de refunds resueltos desde Order Transactions permanecen separados y posteriores al handler.
- Se añade cobertura offline para orden cancelada, timestamp eventTime, estados PENDING y orden de captura anterior al handler.

### Estado que no cambia

Los gates siguen cerrados (`RAW_SOURCE_CAPTURE_MODE=disabled`, `EXTERNAL_INTEGRATION_READ_ONLY=true`). No hay deploy Wix ni inserciones CMS; los recuentos en vivo de RawSourceOutbox y AeatFiscalOutbox siguen en cero en la última lectura. Esta corrección de código no demuestra entrega Runtime.

**Dictamen:** existe wiring parcial en varios dominios, pero no captura RAW integral ni E2E. RELEASE NO-GO se mantiene.


## Addendum — autorización de captura sintética local (17-12-2026)

Se consultó en Wix CMS, en modo solo lectura, ControlOperativo con los mismos criterios que usa el resolver de captura:
- controlType = SYSTEM_FLAG
- dedupeKey = RAW_SYNTHETIC_CAPTURE_WINDOW
- status = ACTIVE

**Resultado: 0 registros activos.** No existe una ventana temporal activa para autorizar captura sintética local. Además, el código mantiene RAW_SOURCE_CAPTURE_MODE=disabled y EXTERNAL_INTEGRATION_READ_ONLY=true.

El resolver requiere simultáneamente modo qa_synthetic_local, secreto RAW_SYNTHETIC_CAPTURE_WINDOW, hash SHA-256 coincidente, actor autorizado y expiración máxima de 15 minutos. No se consultó ni expuso ningún valor secreto; no hay herramienta disponible en esta conexión para verificar su existencia o contenido.

**Decisión:** no crear una ventana ni activar captura en esta intervención. La preparación de la PR #1446 no cambia los gates y no produce escrituras CMS.


## Addendum de corrección de wiring y bloqueo del writer — 2026-12-21

La afirmación anterior de que no existía ningún call site desde productores de dominio queda supersedida. En el código inspeccionado existen llamadas desde `events.js` (pedidos, estados de pago, lifecycle Bookings y snapshots de refunds), `booking/bookingSaga.js` y `tpvVentas.web.js`; los contratos Layer 2 incluyen `rawBookingLifecycle.capture.test.mjs`, `rawSourceTpvBooking.producers.contract.test.mjs`, `rawSourceCashLabor.producers.contract.test.mjs` y `rawSourceEcom.producers.contract.test.mjs`.

Esto **no** significa que la captura esté operativa. `dispatchRawSourceBestEffort` llama por defecto a `writeRawSourceEvent`; `rawSourceWriter.js` pasa `adapters={}` sin crear el adaptador Outbox; `rawSourceWriterCore.js` exige `adapters.outbox.reserveEvent` y `markDelivered` (salvo captureOnly). Por tanto, los productores están parcialmente cableados, pero la ruta predeterminada termina en `NOT_QUEUED / RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED` y no reserva en CMS.

El wrapper fuerza `environment: "synthetic-qa"`; no es un writer productivo. No conectar el adaptador ni el transporte Graph sin definir el gate de captura local, autorización del hook RawSourceOutbox, aislamiento Sandbox/Live, ACL Graph, modo capture-only y read-back Runtime. El detalle completo y las pruebas localizadas constan en [REQUIREMENT-TRACEABILITY](../REQUIREMENT-TRACEABILITY.md#6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia).
