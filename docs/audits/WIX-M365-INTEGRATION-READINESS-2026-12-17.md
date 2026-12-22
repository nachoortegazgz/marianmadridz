> **EVIDENCIA HISTÓRICA — 2026-12-17.** Este informe acredita solo su fecha, SHA, rutas y pruebas observadas entonces. La arquitectura RAW/PA-01..PA-05 descrita en su cuerpo está supersedida por el contrato Wix–SharePoint 2026-12-22. No usarlo para activar flujos ni afirmar estado actual de tenant.

# Wix → Power Automate → SharePoint: auditoría de preparación

> **Addendum vinculante 2026-12-17:** la carpeta _QA_SINTETICO fue eliminada según confirmación del usuario y lectura GET-only posterior. La sección 5 antigua que decía que no se había borrado queda supersedida. El diseño de flujo de la sección 4 que asignaba a Power Automate la creación de archivos está retirado; la especificación vigente es PA v1.2: Wix backend/Graph es el único writer RAW y PA solo observa/valida/conciliación técnica. El router usa la ruta laboral 07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM. El inventario/definición real de flujos PA no está disponible en esta sesión; no declarar conciliación de tenant certificada.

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

## 4. Diseño de flujos — sustituido por PA v1.2

El diseño de esta auditoría que proponía que Power Automate validara el envelope y creara archivos en SharePoint queda retirado. No debe implementarse ni utilizarse como referencia operativa.

La especificación normativa actual está en [POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md v1.2](../architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md) y el resumen en [POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md](../architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md). Wix backend/Graph es el único writer de archivos RAW. PA-01 observa propiedades de archivos creados en la biblioteca canónica; PA-02 concilia solo si existe endpoint Wix GET-only; PA-03/04/05 realizan verificación documental, dead-letter y health sin modificar archivos ni Wix.

## 5. Estado de eliminación QA — supersede la inspección anterior

La sección histórica de esta auditoría describía un bloqueo de borrado por las limitaciones de las herramientas disponibles entonces. Ese estado ya no es vigente: el usuario confirmó que las carpetas QA fueron eliminadas y la lectura Graph GET-only posterior no devolvió _QA_SINTETICO en la raíz ni en el contenido consultado de 08_Auditoria_y_Trazabilidad.

No recrear el árbol, no repetir operaciones DELETE y no ejecutar el antiguo aprovisionador. La ruta RAW usa directamente la biblioteca canónica; las particiones año/mes se verifican por GET y no se crean automáticamente.

## 6. Próximas acciones cerradas

1. Obtener inventario y export real de PA-01..PA-05 y flujos históricos del entorno Default-f1524d4e-8509-4e25-b280-dc69d338c1f5; comparar triggers, rutas, acciones, conexiones, propietarios, retries, concurrencia, idempotencia y run history.
2. Desplegar y certificar un endpoint Wix autenticado GET-only para RawSourceOutbox/recibos si se requiere conciliación real Wix↔SharePoint.
3. Verificar listas técnicas PA y permisos efectivos antes de permitir escrituras auxiliares.
4. Ejecutar pruebas de observación y conciliación con mocks/lecturas, sin escrituras de archivos ni creación de carpetas.
5. Read-back de este informe, manifiesto, matriz y CI; no promover release mientras sigan los gates de producción cerrados.

**Release:** NO-GO. RAW_SOURCE_CAPTURE_MODE=disabled; EXTERNAL_INTEGRATION_READ_ONLY=true; escrituras fiscales/comerciales/laborales desactivadas.
