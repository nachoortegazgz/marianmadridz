# Wix → Power Automate → SharePoint: auditoría de preparación

**Fecha:** 2026-12-17  
**Sitio Wix SSOT:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**SharePoint:** `/sites/MarianMadridCumplimiento`  
**Modo de la revisión:** solo lectura; no se ejecutaron automatizaciones ni escrituras fiscales/comerciales.

## Resultado ejecutivo

| Operación | Resultado | Evidencia / limitación |
|---|---|---|
| 1. Esquemas de CMS | COMPLETADA | 45/45 definiciones GET; 16 NATIVE y 29 WIX_APP. Manifiesto en `WIX-CMS-FULL-SCHEMA-INVENTORY-2026-12-17.json`. |
| 2. Contraste de contratos | COMPLETADO como auditoría estática + esquema live | `RegistroIntegracion`, `RawSourceOutbox`, `AeatFiscalLedger`, `AeatFiscalOutbox` contrastados con `data.js`, `dataAccessPolicy.js`, `rawSourceOutbox.js` y pruebas. |
| 3. Catálogo de automatizaciones | COMPLETADO | 92 triggers distintos (92/92) y 45 acciones (45/45), resueltos desde el catálogo del sitio. |
| 4. Diseño de integración | DISEÑO PREPARADO; no desplegado | Propuesta fail-closed con outbox/idempotencia y SharePoint como archivo. El disparador HTTP de Power Automate requiere confirmar licencia premium; no se habilitó flujo. |
| 5. Borrado `_QA_SINTETICO` | BLOQUEADO POR CAPACIDAD DE HERRAMIENTA | Carpeta e hijos inspeccionados por drive/item ID. El conector disponible solo expone borrado por ruta, no DELETE dirigido por drive_id/item_id. No se usó una ruta ambigua. |
| 6. Read-back y evidencia | PARCIALMENTE COMPLETADA | Manifiesto y matriz re-leídos; PR #1438 fusionada y sus archivos re-leídos. CI de la actualización documental aún en ejecución en la última comprobación. |

## 1. Esquema físico de las 45 colecciones Wix

Se listaron las colecciones y se recuperó cada definición con GET. Resultado: 45/45, sin fallos.

- 16 `NATIVE`.
- 29 `WIX_APP`.
- El manifiesto registra identificador, tipo, propietario de app cuando existe, nombre, revisión, claves y tipos de campo, campos de sistema, required, encrypted, readOnly, permisos de colección y permisos de datos.
- No se leyeron registros de CMS ni datos personales.

Artefacto: [WIX-CMS-FULL-SCHEMA-INVENTORY-2026-12-17.json](WIX-CMS-FULL-SCHEMA-INVENTORY-2026-12-17.json).

## 2. Contraste de colecciones y contratos backend

### RegistroIntegracion

Es un registro técnico de integración, no un ledger transaccional ni el outbox RAW canónico.

Campos físicos live (21): `eventId`, `eventType`, `sourceModule`, `sourceCollection`, `sourceItemId`, `occurredAt`, `traceId`, `correlationId`, `idempotencyKey`, `schemaVersion`, `payload`, `payloadHash`, `deliveryStatus`, `deliveryAttempts`, `nextAttemptAt`, `deliveredAt`, `lastDeliveryError` y cuatro campos de sistema.

Hallazgo: `RegistroIntegracion_beforeInsert/Update/Remove` en `src/backend/data.js` delega en `_draftOwnerMutation`; ese hook no valida el envelope ni su transición de estados. `RegistroIntegracion` figura en `APPEND_ONLY_COLLECTIONS` en `dataAccessPolicy.js`, por lo que la política DAL y el hook CMS deben considerarse controles distintos. No adoptar esta colección como outbox RAW ni eliminarla sin inventariar consumidores.

### RawSourceOutbox

Es la colección física alineada con el transporte RAW. Tiene 35 campos: metadatos de evento, fuente/dominio, timestamps, `idempotencyKey`, `schemaVersion`, `payload`, `payloadHash`, `contentChecksum`, `serialized`, `relativePath`, estado y recuperación.

Hallazgo de seguridad: su hook Wix actual también es `_draftOwnerMutation`, no una validación de esquema runtime. La lógica de reserva determinista y verificación reside en `src/backend/exports/rawSourceOutbox.js` y el writer; el wrapper de captura permanece bloqueado por `RAW_SOURCE_CAPTURE_MODE=disabled` y `EXTERNAL_INTEGRATION_READ_ONLY=true`. No afirmar que el hook por sí solo certifique el contrato. Antes de activar captura, debe añadirse/validarse un contrato runtime específico y probarse en Sandbox aislado.

### AeatFiscalLedger

Tiene 20 campos físicos. `AeatFiscalLedger_beforeInsert` normaliza fechas y llama a `assertAeatFiscalLedgerRecord`. El contrato exige `environment=TEST_EXTERNAL`, tipo `ALTA|ANULACION`, secuencia positiva, IDs, hashes SHA-256, snapshot, campos AEAT, XML y fecha válida. Update/remove se bloquean como append-only.

### AeatFiscalOutbox

Tiene 29 campos físicos. El hook exige estado inicial `PENDING`, referencias y hash válidos, contadores iniciales cero y estado de consulta permitido. El update consulta el registro previo con consistencia fuerte, conserva IDs/hash/entorno, aplica transiciones de entrega y consulta, protege el CSV y bloquea remove.

### Brechas comunes

- Los esquemas Wix no marcan como `required` los campos que el backend exige; el hook/contrato es la validación real. No debe inferirse que CMS impone esos requisitos por sí solo.
- Las definiciones de permisos de datos muestran `PRIVILEGED` para varias colecciones técnicas. Eso no demuestra aislamiento exclusivo a backend.
- La ruta de mantenimiento CMS Draft puede permitir el retorno temprano del hook antes de la validación runtime. Debe mantenerse acotada al propietario/entorno draft y desactivarse/revisarse antes de Live.
- Ledger y Outbox AEAT son estructuras fiscales separadas. No deben reutilizarse como registro RAW ni poblarse durante esta integración.

## 3. Catálogo de automatizaciones Wix instalado

La consulta se ejecutó en el contexto del sitio, no contra el catálogo global.

- Triggers: 92 distintos de 92 declarados; 4 páginas de 25; deduplicación por `appId + triggerKey`.
- Actions: 45 distintas de 45 declaradas; una página de 100; deduplicación por `appId + actionKey`.

Triggers relevantes observados:

| Dominio | Nombre | appId | triggerKey |
|---|---|---|---|
| eCommerce | Order placed | `1380b703-ce81-ff05-f115-39571d94dfcd` | `wix_e_commerce-order_placed` |
| eCommerce | Order paid | `1380b703-ce81-ff05-f115-39571d94dfcd` | `domain_events_wix.ecom.v1.automation_trigger-order_paid_issued` |
| Bookings | Session booked | `13d21c63-b5ec-5912-8397-c3a5ddb27a97` | `wix_bookings-sessions_booked` |
| Bookings | Booking canceled | `13d21c63-b5ec-5912-8397-c3a5ddb27a97` | `wix_bookings-booking_canceled` |
| Invoices | Invoice issued | `13ee94c1-b635-8505-3391-97919052c16f` | `wix_invoices-invoice_issued` |
| Invoices | Invoice paid | `13ee94c1-b635-8505-3391-97919052c16f` | `wix_invoices-invoice_paid` |
| CMS | Item added | `e593b0bd-b783-45b8-97c2-873d42aacaf4` | `domain_events_wix.data.v2.data_item-created` |
| CMS | Item updated | `e593b0bd-b783-45b8-97c2-873d42aacaf4` | `domain_events_wix.data.v2.data_item-updated` |
| CMS | Item deleted | `e593b0bd-b783-45b8-97c2-873d42aacaf4` | `domain_events_wix.data.v2.data_item-deleted` |
| Integración | Webhook received | `139ef4fa-c108-8f9a-c7be-d5f492a2c939` | `wix_automations-webhook_trigger` |
| Integración | Velo code trigger | `139ef4fa-c108-8f9a-c7be-d5f492a2c939` | `wix_automations-custom_trigger` |

Actions relevantes observadas:

- `webhooks-action` — “Send HTTP request”; inputs requeridos `url`, `method`, opcional `wrapParamsWithDataObject`.
- `wix_automations-velo_action` — “Run Velo code”.
- `wix_automations-wix_api_integration` — “Wix custom action”.
- `run-whenever-workflow` — “Run Whenever by Wix”, requiere `webhookUrl`; no es Power Automate.
- Acciones CMS Add/Find/Patch/Query/Update/Delete item están presentes, pero no se deben usar para el archivo RAW de eventos comerciales.
- También aparecen acciones con efectos financieros o comerciales (crear/enviar factura, cargo diferido); quedan excluidas de esta integración de archivo.

Los triggers se listaron con `basicFieldsOnly=true` y después se hidrataron 10 payload schemas seleccionados; las diez lecturas terminaron correctamente. Se verificó también el runtime schema de `webhooks-action`.

Campos relevantes observados:
- eCommerce `Order placed`: requiere `id`, `status`, `paymentStatus`, `orderNumber`, `createdDate`, `lineItems`, `payments`, `refunds`, `invoices`, `currency` y otros. El payload incluye además datos opcionales de comprador, direcciones y pagos; excluirlos por allowlist.
- eCommerce `Order paid`: payload resumido con `orderSummary` y `additionalSummary`; no tratar los campos de resumen como libro fiscal.
- Bookings `Session booked`: requiere `booking_id`, `service_id`, `start_date`, `service_name`, `service_type`, `number_of_participants`, `contact_id`, etc. El esquema también ofrece emails, teléfonos, nombres y links privados; excluir PII y links de gestión.
- Bookings `Booking canceled`: requiere `booking_id`, `service_id`, `service_name`, `start_date`, `service_type`, `number_of_participants`; contiene además campos opcionales de contacto que deben excluirse.
- Invoices `Invoice issued` / `Invoice paid`: exponen `invoice_id`, `invoice_number`, `status`, `total`, `issue_date`, `due_date`, `currency` y campos `item_1…item_10`, además de nombre, email, dirección, preview link/password. Para archivo técnico usar IDs, fechas, estado, importe y hash del documento; no copiar PII ni `preview_password`/preview link al envelope.
- CMS `Item added` / `Item updated`: solo `dataCollectionId` y `id`; `Item deleted`: `id` y `deletedEntity.id/dataCollectionId`. Estos triggers son útiles para identificar un cambio, pero requieren volver a leer el registro original desde Wix con permisos adecuados; no contienen el registro completo.
- `Webhook received`: requiere `webhookId`.

Runtime action `Send HTTP request` (`139ef4fa-c108-8f9a-c7be-d5f492a2c939 / webhooks-action`) es SYNC y su esquema solo expone `url`, `method` y `wrapParamsWithDataObject`. No ofrece campos configurables de cabecera OAuth/HMAC ni un body mapping explícito. Por tanto, no es suficiente por sí sola para probar autenticación fuerte, firma ni minimización del payload. El diseño debe normalizar y firmar en backend Velo/gateway antes de entrar en Power Automate.

Antes de crear una automatización productiva se deben resolver el endpoint seguro y licencia, y validar la automatización con la API Validate; Create no valida y cualquier creación debe quedar INACTIVE hasta aprobación expresa.

## 4. Diseño propuesto: Wix → Power Automate → SharePoint

### Flujo lógico

1. **Wix SSOT:** evento de negocio nativo; no reconstruir el evento desde proyecciones fiscales/contables.
2. **Envelope:** `sourceCollection`, `sourceRecordId`, `eventId`, `eventType`, `occurredAt` original, `recordedAt`, `exportedAt`, `idempotencyKey`, `schemaVersion`, `payloadHash`, `contentChecksum`, `serialized`, `relativePath`, `deliveryStatus`.
3. **Outbox Wix:** reserva determinista por `idempotencyKey`; si ya existe, leer y comparar hash antes de reintentar. No sustituir timestamps originales; fecha ausente o inválida = rechazo fail-closed.
4. **Entrega:** endpoint autenticado, TLS, firma/verificación de origen, tamaño máximo, allowlist de dominios y validación de esquema. No incluir secretos ni datos personales innecesarios en logs.
5. **Power Automate:** validar envelope, verificar idempotencia/hash, clasificar por dominio y fecha de llegada, crear archivo en la raíz SharePoint allowlisted, leer de nuevo y confirmar hash/metadata.
6. **Ack:** actualizar estado técnico del outbox solo tras read-back coincidente. Fallos recuperables permanecen pendientes; conflictos de mismo idempotencyKey con distinto hash pasan a error terminal/alerta.
7. **SharePoint:** archivo de cumplimiento, no SSOT. No devolver ni sobrescribir datos de Wix desde SharePoint.

### Seguridad y límites

- No usar `RegistroIntegracion` ni las colecciones AEAT como atajo de transporte.
- No activar escrituras fiscales, emisión AEAT, facturas, TPV, caja, reservas ni stock.
- No enviar adjuntos/documentos binarios por el envelope JSON; usar una ruta de documento separada con hash del byte original.
- El catálogo Wix ofrece “Send HTTP request”, pero su resolución no demuestra autenticación fuerte, firma HMAC ni cabeceras OAuth configurables. Para seguridad real se necesita Velo/backend o un endpoint intermedio que valide el emisor.
- El disparador “When an HTTP request is received” de Power Automate debe validarse con la licencia real: la documentación de Microsoft clasifica el conector HTTP entre los premium en sus referencias de licencia. Con el contexto de Power Automate Free/standard connectors indicado anteriormente, no asumir que se puede usar sin licencia adicional. Ver [Microsoft: licensing types](https://learn.microsoft.com/en-us/power-platform/admin/power-automate-licensing/types) y [troubleshooting premium triggers](https://learn.microsoft.com/en-us/troubleshoot/power-platform/power-automate/flow-run-issues/triggers-troubleshoot).
- Alternativa sin HTTP premium: usar un gateway de integración con autenticación y almacenamiento durable, y disparar Power Automate desde un conector estándar de SharePoint sobre el registro/archivo de entrada. Esta variante requiere revisar quién escribe el staging y cómo se evita que SharePoint se convierta en SSOT.

## 5. Limpieza de `_QA_SINTETICO` — inspección exacta

Biblioteca canónica: `MarianMadrid_RegistroFiscal`.  
Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.  
Carpeta `_QA_SINTETICO`: item ID `01KPIOMP5LTIMH7ORKN5EIMXIJYMRNUYHC`.

Read-back por `drive_id + folder_id` confirma una carpeta `01_Fuentes_Atomicas_Raw` con 10 subcarpetas de dominio. Cada una tiene `2026/12` y `2027/01`; las 20 carpetas mensuales están vacías (childCount 0, size 0).

**No se ha borrado nada.** La herramienta SharePoint disponible para delete solo admite `hostname`, `site_path`, `item_path`, `link_id`; no acepta drive_id/item_id. El borrado por ruta ya había dado 429/404 y no es una operación segura para repetir. No se ha tocado la carpeta hermana `01_Fuentes_Atomicas_Raw` que existe fuera de `_QA_SINTETICO`, ni ADRs, alertas o hash-chain logs.

Para completar esta operación se necesita una acción Graph DELETE dirigida a:
`DELETE /drives/{drive-id}/items/{item-id}`
con el drive e item IDs anteriores y read-back posterior. Esa acción no está expuesta en las herramientas conectadas de esta sesión; no simularla con un path delete ambiguo.

## 6. Próximas acciones cerradas

1. Hidratar los payload schemas de los triggers seleccionados y el runtime schema de `webhooks-action`; documentar qué datos puede entregar realmente cada evento.
2. Resolver el endpoint seguro y la licencia/identidad de Power Automate antes de crear cualquier flujo.
3. Añadir contrato runtime específico para `RawSourceOutbox` antes de abrir captura.
4. Ejecutar DELETE Graph por drive/item ID cuando la herramienta Graph exacta esté disponible; conservar todas las carpetas funcionales.
5. Read-back de este informe, manifiesto, matriz y CI; no promover release mientras sigan los gates de producción cerrados.

**Release:** NO-GO. `RAW_SOURCE_CAPTURE_MODE=disabled`; `EXTERNAL_INTEGRATION_READ_ONLY=true`; escrituras fiscales/comerciales desactivadas.
