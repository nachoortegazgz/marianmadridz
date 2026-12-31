# MVP TPV — criterio de liberación y aceptación

**Corte:** 2026-12-24  
**Base auditada:** `main@673b118e7ac855ed45a61a91df3a873060a7358b`  
**Rama documental:** `docs/tpv-mvp-release-gate-mainline-20261224`  
**Decisión:** **NO-GO para despliegue operativo**. El código TPV v3 y sus gates offline están implementados, pero no existe aceptación autenticada de Wix Runtime, read-back operativo ni confirmación de la revisión sincronizada en Wix Editor.

Este documento sustituye la fotografía anterior de este archivo. La fuente del estado global sigue siendo [STATE-NOW](../STATE-NOW.md); el contrato funcional es [TPV-UNIFIED-FLOW](../TPV-UNIFIED-FLOW.md).

## 1. Alcance MVP — comercial, separado de AEAT

Incluido en el MVP TPV:
- Apertura/cierre de sesión de caja, saldo inicial de referencia de 300 EUR, estado y movimientos.
- Venta desde catálogo Wix validado en backend; importes e impuestos se recalculan desde fuentes Wix.
- Cobros parciales secuenciales con un medio por operación: efectivo, tarjeta externa o Bizum externo.
- Devolución exclusivamente en efectivo, con confirmación explícita de devolución física.
- Ticket X y Cierre Z, desglose por medio, segundo recuento completo ante discrepancia y motivo obligatorio si persiste.
- Ledger físico append-only, idempotencia, locks, auditoría, read-back y recuperación.

Fuera del MVP:
- Veri*Factu/SIF productivo, firma/QR fiscal productivo, remisión AEAT y cualquier writer fiscal productivo.
- Captura/autorización bancaria desde el TPV: tarjeta y Bizum se realizan fuera de Wix; el TPV registra la confirmación y referencia del operador.
- Reembolsos de tarjeta/Bizum, bonos, tarjetas regalo y medios no soportados por el contrato V1.
- Fichajes, SharePoint writers, Power Automate writers, notificaciones nuevas y automatizaciones/jobs no autorizados.

No se debe eliminar ni alterar el código oficial AEAT/SIF como parte de este alcance. El aislamiento consiste en mantener sus writers deshabilitados y no hacerlos condición para completar la operación comercial del TPV.

## 2. Aislamiento AEAT — verificado en código

- `AEAT_TPV_FISCAL_WRITES_ENABLED = false`.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`; entorno fiscal `TEST_EXTERNAL`.
- `appendAeatFiscalRecordForTpvSale()` devuelve `DEFERRED / AEAT_TPV_FISCAL_WRITES_DISABLED` antes de leer configuración fiscal, consumir secuencia o escribir ledger/outbox.
- El resultado comercial de la venta no depende de que se emita o remita un registro AEAT.
- No se permite cambiar estos valores, activar el gateway, firmar, generar QR productivo ni remitir registros durante el despliegue de este MVP.

Prueba contractual existente: `src/backend/tests/aeatTpvEmission.contract.test.mjs`. Esta prueba es estática/contractual; no acredita una prueba Runtime del proveedor AEAT.

## 3. Arquitectura y seguridad actuales

- Página Velo: `src/pages/TPV.yl5th.js`.
- Widget: `#htmlTPV.txt`.
- Controlador: `src/public/tpvPageController.js`.
- Caja/sesiones: `src/backend/tpv/tpvCaja.web.js`.
- Ventas/pagos: `src/backend/tpv/tpvVentas.web.js`.
- Devoluciones: `src/backend/tpv/tpvRefunds.web.js`.
- Ticket X/Cierre Z: `src/backend/tpv/tpvCierres.web.js`.
- Persistencia, locks y auditoría: `src/backend/tpv/tpvRepository.js`.
- Contexto y autorización: `src/backend/tpv/tpvContext.js` y `src/backend/security.js`.

Los WebMethods TPV usan `Permissions.Anyone` como frontera de transporte para contextos Wix USER/MEMBER; eso no concede autorización de negocio. El backend exige identidad Wix activa y rol autorizado consultado en servidor. STAFF puede operar caja ordinaria; solo PROPIETARIO/Admin puede ejecutar Cierre Z y operaciones manager-only. No confiar en flags, email, roles ni IDs enviados por el navegador. La visibilidad de página Wix es un control separado.

El widget valida protocolo, nonce, bridgeId y correlación. Wix `HtmlComponent.onMessage` no proporciona un `event.origin` autenticable en el wrapper usado; no declarar validación estricta de origen en esa dirección del transporte.

## 4. Pagos: límites que deben mostrarse al operador

- Efectivo: el operador confirma recepción física; el exceso se devuelve como cambio y solo el importe aplicado se registra.
- Tarjeta/Bizum: pago en datáfono/proveedor externo. Se exige referencia y confirmación explícita antes de registrar el parcial en Wix.
- Wix `orderTransactions.addPayments` registra el pago offline en el pedido; no captura fondos ni valida por sí mismo el datáfono/Bizum.
- Los parciales sucesivos se registran secuencialmente sobre la misma venta/pedido. No enviar varios medios en un único array.
- Devoluciones de tarjeta/Bizum no están habilitadas en este MVP; no presentar una anotación manual como reembolso externo confirmado.

## 5. Pago fraccionado secuencial y presentación del widget

La interfaz permite continuar una venta parcialmente pagada desde el justificante: **«Añadir otro medio»** abre el flujo existente de cobro pendiente, conserva el mismo `saleId`/`orderId` y calcula el saldo restante desde la lectura de la venta. Cada parcial se envía en una operación independiente; no se envía un array de medios múltiples a `SALE_REGISTER` ni se crea un segundo pedido.

Medios disponibles en el contrato V1:
- Efectivo: confirmación física obligatoria; el backend aplica el importe hasta el saldo pendiente y calcula/proyecta el cambio conforme al contrato.
- Tarjeta: cobro en datáfono externo ya aprobado, referencia obligatoria y confirmación explícita.
- Bizum: cobro externo ya completado, referencia obligatoria y confirmación explícita.

Tras cada parcial confirmado, el justificante ofrece continuar mientras exista saldo y la venta esté conciliada. Si el intento queda incierto, requiere conciliación o no existe read-back fiable, no se ofrece un nuevo cobro automático: se conserva la protección contra duplicados y se debe resolver primero la operación pendiente.

La composición visual iguala las dos columnas principales en escritorio, estira los paneles con alturas coherentes, unifica cabeceras/divisores y ordena los medios y el resumen de pagos en una retícula adaptable. En tablet/móvil las columnas pasan a una sola; los controles conservan su cableado y sus IDs.

**Límite:** la función no captura tarjeta/Bizum ni habilita bonos, tarjetas regalo u otros medios. El registro Wix offline no sustituye la autorización del proveedor externo.

## 6. Ajuste responsive de escritorio y alineación de capas

El widget usa el viewport real del HTML Component como referencia. En escritorio ancho y con alto disponible (breakpoint `min-width: 1100px`, `min-height: 720px`), la página se compone en cuatro filas —cabecera, sesión, área principal y barra inferior— con el área principal limitada al espacio restante. Las dos columnas se distribuyen en catálogo/reservas/operaciones y ticket/pago. Las listas de catálogo, reservas, líneas y pagos tienen scroll interno acotado; el documento no desplaza la página completa. En resoluciones menores se recupera el flujo vertical y el scroll natural, sin ocultar contenido. Se compactan controles y espacios para escritorio de poca altura.

**Condición Wix:** el CSS no puede ampliar el rectángulo del iframe. Para que el modo sin scroll global se active, `#htmlTPV` debe tener en Wix Editor una altura útil de al menos 720 px (idealmente ajustada al alto visible de la página). Si Wix lo incrusta en un componente más bajo, el widget usa el modo de altura reducida con desplazamiento; no se recorta contenido para aparentar que cabe.

### Alineación estática de extremo a extremo

| Capa | Contrato comprobado en el repositorio | Resultado |
|---|---|---|
| Frontend `#htmlTPV` | Envía `SALE_COLLECT_PAYMENT` con `sessionId`, `saleId`, `paymentIntentId`, método, importe y confirmación/referencia externa cuando corresponde. | Alineado |
| Bridge | `src/public/tpvPageController.js` declara `SALE_COLLECT_PAYMENT` en `REQUEST_TYPES`; el router valida campos y llama al WebMethod. | Alineado |
| Backend | `registrarCobroVentaPendiente` exige colaborador autorizado, sesión abierta, venta/pedido correlacionados, saldo, idempotencia y confirmación externa; comprueba el read-back del pedido Wix. | Alineado |
| Pedido Wix | `addTpvNativeOfflinePayment` registra un pago offline en el mismo `orderId`; no captura fondos del datáfono/Bizum. | Alineado por código |
| Colecciones TPV | La venta se actualiza en `TransaccionesTPV`; cada pago genera evento lógico `TPV_LOGICAL_PAGOS` persistido físicamente en `MovimientosCaja` con secuencia/hash y proyección; la auditoría se escribe en `ControlOperativo` mediante `appendTpvAudit`. | Alineado por código |

La secuencia admite un único medio por operación. La suma confirmada y conciliada determina `pendingBalanceMinor`, `paymentStatus` y `medioPago=MIXTO` cuando hay más de un medio. El backend no acepta un array con varios medios en `SALE_REGISTER`; los parciales se agregan en llamadas sucesivas con claves de intención distintas.

**Alcance de esta comprobación:** inspección estática de contratos y cableado en los archivos versionados. No equivale a ejecución de cobros, read-back de CMS en el tenant, Wix Preview/Runtime ni prueba de la altura real del HTML Component publicado.

## 7. Evidencia disponible en el corte

### Código y CI

- Base inspeccionada: `main@7dcc8f4eca81d903a45d1791ada15caee1860bd3`.
- Backend offline quality gates: SUCCESS en la base auditada, run [51551500831](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51551500831). El merge de la corrección dual `673b118e7ac855ed45a61a91df3a873060a7358b` tiene backend quality gates en ejecución (run [51560502180](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51560502180)); no se declara PASS hasta que termine.
- Documentation quality: SUCCESS en la base auditada, run [51551500891](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51551500891); el commit actual tiene validación documental SUCCESS (run [51560502143](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51560502143)).
- La ejecución de backend incluye Layer 1, Layer 2, suite offline completa, tests P0 modificados, contratos SDK Wix y ESLint.
- Estos runs acreditan únicamente las validaciones ejecutadas sobre el SHA indicado. No son Wix Runtime ni publicación.

### Wix / tenant

- GetSiteContext directo del 2026-12-24 devuelve **Draft**, Premium, Editor clásico y Velo activo. No confirma que el código de este SHA esté sincronizado en el Editor ni que el dominio resuelva públicamente.
- `#htmlTPV.txt` requiere sincronización manual en Wix Editor; read-back de la versión instalada: NOT RUN.
- Test Site `?rc=test-site` comparte CMS LIVE con el sitio Published; no es un entorno aislado para escrituras de negocio.
- Último inventario read-only documentado: `CajaActual=0`; `MovimientosCaja=1` sintético no proyectado; `TransaccionesTPV=8` simuladas; `ControlOperativo=63`, con alertas y claims pendientes de conciliación. No abrir caja ni procesar ventas sobre esa fotografía sin nueva lectura y conciliación.
- Runtime autenticado TPV, perfiles reales, permisos efectivos, concurrencia, read-back de venta/pago/ledger, Ticket X y Cierre Z: NOT RUN.

## 6. Bloqueos de aceptación

| Gate | Estado | Evidencia necesaria para PASS |
|---|---|---|
| Sincronización Wix Editor | NOT RUN | Confirmar que página, Velo y `#htmlTPV` corresponden al SHA aprobado. |
| Dominio y navegación | NO VERIFICADO | Resolver dominio y abrir la ruta TPV desde el dominio público; no inferir accesibilidad ni publicación desde Site Context. |
| Autorización USER/MEMBER | NOT RUN | Runtime con STAFF, PROPIETARIO/Admin, miembro sin rol y anónimo; denegación también en llamada directa. Issue [#1616](https://github.com/nachoortegazgz/marianmadridz/issues/1616). |
| Estado y apertura de caja | BLOCKED | Nueva lectura tenant, resolver discrepancias/alertas y abrir solo por WebMethod canónico en entorno aislado autorizado. |
| Concurrencia CajaActual | NOT RUN | Dos escritores concurrentes, fencing, recuperación y read-back sin pérdida ni duplicado. Issue [#525](https://github.com/nachoortegazgz/marianmadridz/issues/525). |
| Venta y pago | NOT RUN | Venta sintética con marcador QA, confirmación externa simulada, pedido Wix, ledger y auditoría conciliados por IDs. |
| Devolución | NOT RUN | Solo efectivo, confirmación física, idempotencia, pedido/refund y movimiento inverso leídos de vuelta. |
| Ticket X / Cierre Z | NOT RUN | Perfil manager, conteo por método, segundo recuento completo, motivo, cierre único e histórico/read-back. |
| Automatizaciones/efectos | BLOCKED | Inventario actual de automatizaciones y notificaciones; demostrar contención antes de cualquier trigger. |
| Aislamiento AEAT | PASS limitado a código | Mantener gates cerrados y comprobar que la venta comercial no falla por writer fiscal diferido. No equivale a aceptación fiscal. |

## 7. Secuencia mínima de aceptación previa al GO

1. Revalidar la configuración Wix, dominio, página TPV, roles nativos y automatizaciones activas.
2. Sincronizar los archivos Velo/HTML aprobados en Wix Editor y registrar versión/fecha/read-back.
3. Ejecutar el workflow autenticado read-only; guardar identidad técnica, SHA, informe y trazas.
4. Disponer de un entorno no productivo verdaderamente aislado para escrituras TPV. No usar el Test Site compartido como sandbox ni escribir en CMS LIVE para simular QA.
5. En ese entorno, ejecutar una sola batería secuencial: abrir caja con 300 EUR; venta sintética de 1 EUR en efectivo; lectura del pedido, transacción, movimiento, CajaActual y auditoría; Ticket X; Cierre Z con doble recuento y read-back.
6. Ejecutar perfiles negativos, replay/idempotencia, timeout incierto y concurrencia; conciliar todos los IDs.
7. Confirmar que AEAT permanece diferida/deshabilitada, que no se emitieron comunicaciones, que no se capturaron fondos reales y que no se activaron jobs/writers externos.
8. Obtener aceptación humana del resultado operativo y de cualquier efecto que requiera autorización.

**No ejecutar** cobros reales, cargos/capturas, notificaciones, automatizaciones, escrituras CMS LIVE, remisiones AEAT ni publicación/despliegue como parte de esta aceptación sin su autorización específica.

## 8. Veredicto

**Código TPV v3:** implementado; CI offline PASS en el SHA indicado.  
**Aislamiento AEAT:** implementado y cerrado por defecto; no equivale a conformidad fiscal.  
**Wix Runtime / tenant / E2E:** NOT RUN o BLOCKED según la matriz.  
**Despliegue operativo MVP:** **NO-GO** hasta superar los gates anteriores y confirmar el SHA sincronizado.

El siguiente trabajo técnico autónomo es resolver únicamente defectos reproducibles de código/contrato en una rama y PR. Los gates que requieren Wix, un tenant aislado, identidad real o autorización humana no se pueden sustituir por mocks ni por CI.
