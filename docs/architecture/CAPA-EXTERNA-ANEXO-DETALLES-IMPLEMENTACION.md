> **AVISO DE LEGADO — 2026-12-17:** este anexo contiene decisiones antiguas de separación QA y procesos previos. No es una especificación de Power Automate vigente. Las instrucciones de usar _QA_SINTETICO como destino, crear carpetas QA o asignar a PA acciones de escritura de archivos quedan supersedidas. Para el diseño normativo de PA-01..PA-05 y la implementación sobre la biblioteca real, usar [POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md, sección 12](POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md). Conservar este archivo solo como contexto histórico; no ejecutar sus pasos de despliegue.

---

> [!CAUTION]
> **BORRADOR TEÓRICO NO NORMATIVO — NO EJECUTAR DIRECTAMENTE (corte 2026-12-14).**
>
> Este anexo contiene propuestas que no coinciden íntegramente con el contrato del repositorio y no acredita que el diseño esté desplegado ni autorizado. Antes de implementar cualquier punto, prevalecen los esquemas versionados, el código actual, STATE-NOW y las directivas de seguridad.
>
> Reconciliaciones obligatorias:
> - `src/backend/exports/rawSharePointRouting.js` acepta exactamente los dominios lógicos `bookings`, `orders`, `payments`, `tpv`, `cash`, `invoices`, `refunds`, `inventory`, `labor` y `documents`. No acepta `RESERVAS`, `CIERRES_Z` ni los demás alias en mayúsculas propuestos abajo.
> - El contrato de envelope y los esquemas de dominio determinan `sourceSystem`, `sourceCollection`, `eventType` y whitelist. No inventar campos ni tratar el anexo como fixture contractual.
> - `src/backend/jobs.config` declara 17 jobs en el HEAD revisado, no 16.
> - La lectura física SharePoint del 2026-12-14 encontró ausentes las raíces 05 y 07 y rutas QA consultadas con 404. No asumir que las ocho raíces o el árbol QA ya existen.
> - `EXTERNAL_INTEGRATION_READ_ONLY=true`, `RAW_SOURCE_CAPTURE_MODE="disabled"`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false` y `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` permanecen vigentes.
> - Está prohibido ejecutar la propuesta de vaciar colecciones, borrar datos de prueba sin inventario/autoridad, habilitar flags, publicar Live o activar cron/Graph delivery como parte de este anexo.
> - No existe señal backend confiable Preview/Live. La etiqueta `synthetic-qa` solo puede proceder del resolver backend: `RAW_SOURCE_CAPTURE_MODE="qa_synthetic_local"`, `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED !== true`, secreto `MM_RAW_SYNTHETIC_CAPTURE_WINDOW` y registro `SYSTEM_FLAG` `RAW_SYNTHETIC_CAPTURE_WINDOW` activo con TTL máximo de 15 minutos. El cliente no puede enviar `environment`, `viewMode` ni `isPreview` para influir en la decisión. El valor vigente sigue siendo `RAW_SOURCE_CAPTURE_MODE="disabled"`; sin ventana autorizada, `NOT_QUEUED / RAW_ENVIRONMENT_UNVERIFIED`.
>
> **Estado:** propuesta para revisión y reconciliación técnica; no sustituye al [runbook de operador Fase 1](../OPERATOR-RUNBOOK-PHASE1-WIX-M365.md). RELEASE continúa **NO-GO**.

---

Este es el **Diseño Teórico Completo del Enlace Wix ↔ Microsoft 365 SharePoint (y Cierre hacia Producción)**, ejecutando el plan en sus 3 bloques para cerrar los 16 huecos pendientes (`PLAN-01` a `PLAN-16`) sobre la arquitectura real verificada en el repositorio.

---

## Parte 1 · Diseño de Captura Atómica, Minimización PII y Correlación en Wix (`PLAN-01` a `PLAN-05`)

### 1.1 Alcance cerrado por dominio en MVP v1 vs. v2 (`PLAN-03`)

Respetando las 8 raíces físicas ya existentes en `MarianMadrid_RegistroFiscal` ``:

| Dominio (`RAW_DOMAIN_PATHS`) | Origen en Wix (Productor) | Destino SharePoint canónico | Estado en MVP v1 |
| :--- | :--- | :--- | :--- |
| **`RESERVAS`** | `bookingCore.js` / `citasManager.web.js` / `events.js` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/AAAA/MM` | **Activo en MVP v1** |
| **`orders`** | `events.js` (`@wix/ecom` Orders) | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/AAAA/MM` | **Pendiente de cableado** |
| **`tpv`** | `tpvVentas.web.js` (`registrarVenta`) | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV/AAAA/MM` | **Pendiente de cableado** |
| **`payments`** | `tpvVentas.web.js` / `events.js` (`OrderTransactions`) | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/AAAA/MM` | **Pendiente de cableado** |
| **`cash`** | `tpvCaja.web.js` / `tpvMovimientos.web.js` / `tpvCierres.web.js` (`generarCierreZ`) | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/AAAA/MM` | **Pendiente de cableado** |

| **`invoices`** | Fuentes periféricas no fiscales | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/AAAA/MM` | **Diferido; núcleo AEAT excluido** |
| **`refunds`** | `tpvRefunds.web.js` / `events.js` (`Refunds`) | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/AAAA/MM` | **Pendiente de cableado** |
| **`labor`** | `horario.web.js` (`registrarFichaje`) | `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/AAAA/Registros_Horarios_Mensuales/MM` | **Pendiente; sujeto a `WRITES_ENABLED`** |
| **`AUDITORIA_SISTEMA`** | `crons.js` / `rawSourceRecovery.js` *(cuarentena y alertas)* | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/...` | **Activo en MVP v1** |
| **`INVENTARIO`** | Catálogo `@wix/stores` (sin ledger propio en MVP) | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM` | **Diferido a v2** *(salvo ajuste manual)* |
| **`DOCUMENTOS_ADJUNTOS`** | Subida binaria `uploadAndVerifyRawSourceBinaryArtifact` `` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/...` | **Diferido a v2** *(PDFs/facturas proveedor en carpeta `02` directo en SharePoint en v1)* |

> **Regla de aislamiento QA (`_QA_SINTETICO`):** En modo pruebas (`environment === "synthetic-qa"`), `sharePointGraph.js` inserta `_QA_SINTETICO` dentro de la raíz funcional (`08/_QA_SINTETICO/...`, `07/_QA_SINTETICO/...`, `05/_QA_SINTETICO/...`), **nunca** como novena raíz ni sobre `01`–`04` ``, ``.

---

### 1.2 Puntos propuestos de captura previa a normalización (`PLAN-02`)

La captura RAW se dispara **únicamente tras persistir con éxito el hecho primario** y siempre mediante `dispatchRawSourceBestEffort(...)` (un fallo en `RawSourceOutbox` jamás aborta negocio):

1. **Reservas (`bookings`):**
   * `BOOKING_CREATED` / `BOOKING_DUAL_CREATED`: en `bookingCore.js` al confirmar F1 (simple) o F1+F2 (dual).
   * `BOOKING_CANCELLED` / `BOOKING_RESCHEDULED`: en `citasManager.web.js` / `bookingCore.js` tras aplicar el cambio en Wix Bookings V2.
   * `BOOKING_ADVANCE` / `BOOKING_SETTLEMENT` / `FORMAL_CANCELLATION`: capturados desde `events.js` / confirmación de pago en el punto económico real.
2. **eCommerce separado (`Orders` vs `Transactions/Refunds`):**
   * `ORDER_CREATED` / `ORDER_UPDATED`: en `events.js` (`onOrderCreated` / `onOrderUpdated`).
   * `PAYMENT_RECORDED` / `REFUND_COMPLETED`: en `events.js` (`onOrderPaymentStatusUpdated` / `resolveCompletedRefunds`), separados del evento de pedido.
3. **TPV y Caja (`tpv` / `cash`):**
   * `TPV_SALE_COMPLETED`: en `tpvVentas.web.js` al concluir `registrarVenta` (una vez confirmado pedido y pago offline).
   * `TPV_REFUND_COMPLETED`: en `tpvRefunds.web.js` al alcanzar `CONFIRMADO`.
   * `CASH_SESSION_OPENED` / `CASH_MOVEMENT_RECORDED`: en `tpvCaja.web.js` y `tpvMovimientos.web.js`.
   * `CIERRE_Z_COMPLETED`: en `tpvCierres.web.js` al sellar `HistoricoCierresZ`.
4. **AEAT y Laboral:**
   * `AEAT_RECORD_EMITTED`: lectura periférica al confirmarse inserción en `AeatFiscalLedger` (**sin tocar** la lógica de `aeat*.js`).
   * `STAFF_CLOCK_EVENT`: en `horario.web.js::registrarFichaje` tras persistir en `RegistrosHorariosStaff`.

---

### 1.3 Whitelist de campos y minimización PII (`PLAN-01`)

**Regla estricta:** Se prohíbe guardar `email`, `phone`, `fullName`, `address` o `dni` de clientes en `RawSourceOutbox` o en archivos RAW (excepción única: `NIF` del emisor o datos fiscales legales de factura nominativa `F1` dentro del dominio `FACTURAS_AEAT`).

* **Sobre común obligatorio (`rawEnvelope.js`):** `schemaVersion: "1.0"`, `eventId`, `eventType`, `sourceSystem`, `sourceDomain`, `sourceCollection`, `sourceRecordId`, `occurredAt` *(ISO-8601 con offset `Europe/Madrid`)*, `recordedAt`, `traceId`, `correlationId`, `idempotencyKey`, `environment`, `payloadHash` *(SHA-256 del `rawPayload` canónico)* y `contentChecksum` *(SHA-256 del `serialized`)*.
* **Whitelist mínima por dominio (`rawPayload`):**
  * **`RESERVAS`:** `{ bookingId, f1BookingId, f2BookingId, serviceId, staffResourceId, slotStartIso, slotEndIso, bookingMode, status, originChannel }`.
  * **`PEDIDOS`:** `{ nativeOrderId, orderNumber, currency, subtotalMinor, taxMinor, totalMinor, lineCount, lines: [{ catalogType, itemId, qty, unitPriceMinor, taxRateBp }], paymentStatus }`.
  * **`TPV` / `PAGOS` / `DEVOLUCIONES`:** `{ transaccionId, nativeOrderId, cajaSessionId, movementNature, paymentMethod, subtotalMinor, taxMinor, totalMinor, refundId, reasonCode, status }`.
  * **`CAJA` / `CIERRES_Z`:** `{ cajaSessionId, movementId, movementType, amountMinor, cierreId, fechaCierre, expectedCashMinor, countedCashMinor, countedCashConfirmMinor, varianceMinor, salesCount, totalSalesMinor, varianceReason }`.
  * **`FACTURAS_AEAT`:** `{ ledgerRecordId, invoiceSeries, invoiceNumber, invoiceType, issuerNif, netMinor, taxMinor, totalMinor, aeatHash, previousAeatHash, environment }`.
  * **`LABORAL`:** `{ registroId, staffMemberId, tipoEvento, jornadaYmd, timestampIso, sourceMethod }`.

---

### 1.4 Correlador global y secuenciador (`PLAN-04`)

* **Correlación global (`correlationId`):**
  * Toda operación genera en origen un `correlationId` único con formato `CORR-<DOMINIO>-<YYYYMMDD>-<UUIDv4_8>` (por ejemplo `CORR-RES-20261214-a9f1c208` o `CORR-TPV-20261214-44b8e110`) que se propaga sin mutarse a: `Reserva → Pago → Pedido @wix/ecom → AeatFiscalLedger → RawSourceOutbox`.
* **Idempotencia sin cuello de botella (`idempotencyKey`):**
  * En lugar de un contador global bloqueante (que crearía contención entre caja, web y crons), cada evento RAW usa clave determinista `buildRawSourceEventKey(sourceDomain, eventType, sourceRecordId, discriminator)` + marca `occurredAt` exacta. La secuenciación numérica estricta y encadenada queda reservada únicamente a **`AeatFiscalLedger` / `HistoricoCierresZ`**.

---

### 1.5 Cuarentena temprana y contrato de *replay* inmutable (`PLAN-05`)

* **Fallo previo a serialización:** Si `dispatchRawSourceBestEffort` falla antes de poder construir el sobre v1 (ej. falta `sourceRecordId`), genera una alerta deduplicada en `ControlOperativo` con `{ alertType: "RAW_SERIALIZATION_FAILED", sourceDomain, traceId, correlationId, safeDiagnostics }` (**sin datos personales**) para que el operador inspeccione.
* **Reproceso desde cuarentena (`append-only`):** Un registro en cuarentena (`QUARANTINE` bajo `08_Auditoria_y_Trazabilidad`) **nunca se modifica ni se borra** ``. El reproceso manual crea un **nuevo registro** en `RawSourceOutbox` con:
  * `parentEventId` / `supersedesEventKey` apuntando al original,
  * `replayAttempt: N` y nuevo `idempotencyKey = "<originalKey>:replay:<N>"`,
  * `eventType` preservado + metadato `replayReason`.

---

## Parte 2 · Transporte Único, Automatización y Reconciliación (`PLAN-06` a `PLAN-08`)

### 2.1 Transporte único cerrado: Graph directo desde Wix (`PLAN-06`)
* **Decisión arquitectónica cerrada:** **Wix Backend (`sharePointGraph.js` + `rawSourceRecovery.js` + `crons.js`) es el ÚNICO escritor autorizado hacia `MarianMadrid_RegistroFiscal`.**
* **Papel de Power Automate (`PA-01..PA-05`):** Queda **prohibido** como segundo escritor de archivos RAW. Tras inventariarlos en `marianmadrid (default)`, solo se conservará —si aporta valor— un flujo ligero de **notificación/alerta** hacia Teams o `marian@marianmadrid.es` (supliendo que `admin@` no tiene buzón Exchange), disparado sin datos sensibles.

### 2.2 Aislamiento de los 17 Crons entre QA y Producción (`PLAN-07`)
* En Wix los Scheduled Jobs solo se ejecutan en versión publicada y comparten CMS con Test Site:
  1. Ningún cron escribe en SharePoint mientras `EXTERNAL_INTEGRATION_READ_ONLY = true` ni mientras el secreto `MM_GRAPH_QA_DELIVERY_ENABLED` no sea `"true"` ``.
  2. Durante las pruebas QA controladas, `recoverRawSourceOutboxJob` solo procesa registros con `environment === "synthetic-qa"` (rechazando cualquier ruta fuera de `_QA_SINTETICO` ``).
  3. Los crons financieros/reservas mantienen sus bloqueos (`AEAT_TPV_FISCAL_WRITES_ENABLED = false`, `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED = false`) hasta el día de corte.

### 2.3 Conciliación bidireccional semanal Wix ↔ SharePoint (`PLAN-08`)
* **Diseño del control `verifySharePointRawParity` (solo lectura):**
  * Consulta en `RawSourceOutbox` todos los recibos `DELIVERED` de los últimos 7 días (`itemId`, `relativePath`, `fileName`, `contentChecksum`).
  * Consulta vía Graph `GET /drives/{driveId}/items/{itemId}` (y opcionalmente descarga `/content` por muestra o completo) comprobando existencia y coincidencia de SHA-256.
  * Emite alerta en `ControlOperativo` si detecta discrepancia (`SHAREPOINT_PARITY_MISSING_ITEM` o `SHAREPOINT_PARITY_HASH_MISMATCH`) sin borrar ni alterar nada en SharePoint.

---

## Parte 3 · Ordenación, Metadatos e Inmutabilidad dentro de M365 SharePoint (`PLAN-09` a `PLAN-12`)

### 3.1 Licenciamiento M365 vs. Inmutabilidad real (`PLAN-09`)
* **Hecho verificado:** `Microsoft 365 Empresa Estándar` **no** incluye políticas de retención ni *Records Management* de Microsoft Purview.
* **Estrategia en dos escalones:**
  1. **Mínimo técnico obligatorio en MVP con licencia actual:**
     * Activar **Versionado principal** en `MarianMadrid_RegistroFiscal` (≥ 500 versiones).
     * Crear un nivel de permisos personalizado en SharePoint llamado **`Wix_AppendOnly_SinBorrado`** (clonando *Colaborar* pero **desmarcando**: *Eliminar elementos*, *Eliminar versiones*, *Editar elementos*).
     * Mantener Papelera de Reciclaje (93 días) + auditoría semanal SHA-256 (`PLAN-08`), **dejando documentado por escrito en el acta legal que sin Purview no existe bloqueo WORM de administrador global**.
  2. **Recomendación de cumplimiento pleno:** actualizar **1 licencia** (`marian@` o cuenta de cumplimiento) a **Microsoft 365 Business Premium** (o add-on Purview Data Lifecycle) para activar **Retention Policy con Lock** sobre `MarianMadrid_RegistroFiscal` + **Entra ID P1** (Conditional Access).

### 3.2 Columnas e índice único en `MarianMadrid_RegistroFiscal` (`PLAN-10`)
* **Protección de colisión en subida (`sharePointGraph.js`):** ya usa `?@microsoft.graph.conflictBehavior=fail` ``, impidiendo sobrescribir un nombre de archivo existente; si recibe `409/412`, lee el existente y compara SHA-256 ``.
* **Metadatos físicos en biblioteca (sin tocar nombres de carpetas ni histórico ``):**
  * `MM_EventKey` *(Texto corto, Indexada, **Exigir valores únicos = Sí**)*
  * `MM_CorrelationId` *(Texto corto, Indexada)*
  * `MM_SourceDomain` *(Elección)*
  * `MM_PayloadSha256` *(Texto corto 64 hex)*
  * `MM_Environment` *(Elección: `synthetic-qa` / `production`)*
  * `MM_OccurredAt` *(Fecha y hora)*
  * `MM_SchemaVersion` *(Texto corto)*
* *(Nota de implementación: el contenido de `serialized` permanece intocable en el JSON; los metadatos de biblioteca permiten filtrar/deduplicar en SharePoint sin abrir cada archivo).*

### 3.3 Matriz de Permisos (ACL) por carpeta en SharePoint (`PLAN-11`)

Partiendo del estado físico verificado ``:

| Raíz / Subárbol | `Propietarios` | App `7f2fe5bf-...` (`Sites.Selected`) | Cuenta servicio `MarianMadridCumplimiento@...` | Grupo `Integrantes` (Staff) | Cuenta QA Sintética |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`01_Facturacion_Emitida` .. `04_Libros_AEAT`** | Control Total | `write` *(solo en producción aprobada, idealmente con rol sin Delete)* | Propietario | Lectura / Sin acceso a borrado | **Sin acceso** |
| **`05_Paquetes_Gestoria_Trimestral`** *(ACL rota ``)* | Control Total | `write` *(solo C3; en QA solo bajo `_QA_SINTETICO`)* | Propietario | **Sin acceso** *(restringido)* | Solo `_QA_SINTETICO` |
| **`06_Inventario_y_Stock`** | Control Total | `write` en `03_Fuentes_Atomicas_Raw` | Propietario | Lectura operativa | Solo `_QA_SINTETICO` |
| **`07_Laboral_RD8_2019`** *(ACL rota ``)* | Control Total | `write` en `01_Fuentes_Atomicas_Raw` | Propietario | **Sin acceso** *(RD 8/2019)* | Solo `_QA_SINTETICO` |
| **`08_Auditoria_y_Trazabilidad`** | Control Total | `write` en `01_Fuentes_Atomicas_Raw` | Propietario | Sin acceso o solo lectura técnica | Solo `_QA_SINTETICO` |

* **Acción previa obligatoria de provisión (`resolveExistingFolder` no crea carpetas ``, ``):** antes de probar en Runtime, aprovisionar explícitamente `_QA_SINTETICO` + `AAAA/MM` bajo `05/06/07/08` y aclarar en el grupo `Integrantes` por qué devolvió `roles: []` en la lectura Graph.

### 3.4 Hardening Entra ID y ciclo de credenciales (`PLAN-12`)
1. Activar **MFA obligatorio** en `admin@marianmadrid.es` y `marian@marianmadrid.es`.
2. Crear **1 cuenta Break Glass** (`breakglass@...onmicrosoft.com`) con contraseña larga en custodia física offline y sin uso diario, más un segundo Administrador Global de respaldo.
3. Verificar `New-MgSitePermission` (`Sites.Selected: write`) exclusivamente para `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef` sobre `MarianMadridCumplimiento` (eliminando cualquier permiso sobrante `Sites.ReadWrite.All`).
4. Planificar rotación de *client secret* (cada 6–12 meses) o migración a **certificado X.509** antes de producción.

---

## Parte 4 · Cierre Transversal hacia Salida a Producción (`PLAN-13` a `PLAN-16`)

### 4.1 Retiro definitivo del writer legacy (`PLAN-13`)
* Antes del lanzamiento, `cajas.web.js` deja de emitir registros fiscales paralelos sobre `MovimientosCaja` para operaciones nuevas; todo cobro/reembolso presencial y online converge en TPV v3 / `@wix/ecom` + `AeatFiscalLedger` oficial (`TEST_EXTERNAL` → `PRODUCTION`).

### 4.2 Contrato productivo de paquetes trimestrales (`PLAN-14`)
* Crear en `exportContract.js` una versión productiva (`2.0.0`, separada de la `1.1.0` actual que exige `PRUEBA-` ``) habilitada únicamente cuando `PRODUCTION_APPROVED === true` y `AEAT_ENVIRONMENT === "PRODUCTION"`, emitiendo `dataClassification: "PRODUCTION_FISCAL"` hacia `05_Paquetes_Gestoria_Trimestral/{YYYY}-T{Q}/` (sin `_QA_SINTETICO`).

### 4.3 Datos maestros AEAT / SIF y contingencia de salón (`PLAN-15`)
* Cargar en `MapaStaff` (`CONFIG_SISTEMA`): NIF real del emisor, razón social, domicilio fiscal, tipos de IVA por categoría de servicio/producto, series `F1`/`F2` y metadatos del Software SIF.
* Protocolo de contingencia en salón ante caída de internet o fallo de impresora/datáfono: emisión de ticket/recibo manual numerado en talonario de contingencia y regularización diferida en TPV con trazabilidad de incidencia al restablecerse la red.

### 4.4 Secuencia de Cutover (`Draft → QA → Live`, `PLAN-16`)
1. **Sincronizar y validar en QA/Preview:** código `main` + 5 `#html*.txt` + 5 secretos `MM_GRAPH_*` + E2E Reservas/TPV + Round-trip sintético `_QA_SINTETICO` + validación fiscal `TEST_EXTERNAL`.
2. **Limpieza pre-producción:** vaciar únicamente colecciones operativas de prueba (`RawSourceOutbox`, `MovimientosCaja`, `TransaccionesTPV`, `CitasF2`, `CajaActual`, `ControlOperativo`, `AeatFiscalLedger`, `RegistroIntegracion`) y carpeta `_QA_SINTETICO`; **conservar** `ServiciosCatalogo`, `MapaStaff` y `CONFIG_SISTEMA`.
3. **Encendido escalonado de flags (`internalConfig.js`) bajo aprobación del propietario:**
   * Paso 1: `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED = true` + `STAFF_CLOCKING_CONFIG.WRITES_ENABLED = true` + `TPV_RUNTIME_POLICY.HARDWARE_ENABLED = true`.
   * Paso 2: `AEAT_TPV_FISCAL_WRITES_ENABLED = true` + `PRODUCTION_APPROVED = true` (tras validación fiscal en `TEST_EXTERNAL`).
   * Paso 3: `RAW_SOURCE_CAPTURE_MODE` productivo + `EXTERNAL_INTEGRATION_READ_ONLY = false` (una vez acreditada ACL sin borrado / Purview en SharePoint).
4. **Publicar Wix Live** y validar smoke HTTPS `200`, los 16 crons activos, la primera reserva real y el primer ticket/Cierre Z.

---

### Qué te habilita inmediatamente este diseño
Este anexo es una propuesta reconciliada, no una autorización de captura ni prueba de cableado. Estado actual:
1. El **Lote E** debe utilizar únicamente `bookings`, `orders`, `payments`, `tpv`, `cash`, `refunds` y `labor` según `rawSharePointRouting.js`. El Cierre Z pertenece a `cash`; no existe dominio `CIERRES_Z`. Productores aún pendientes de integración y autorización QA.
2. Las decisiones de Microsoft 365 siguen sujetas a verificación y aprobación operativa; este anexo no acredita permisos ni aprovisionamiento.
