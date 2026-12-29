> **DISEÑO HISTÓRICO / PAUSADO — FUERA DEL MVP FASE 1 (2026-12-29):** no implementar ni activar el runner/cron, Graph writer, ACL, bibliotecas, uploads o sincronización descritos aquí. El estado del 28-12 está supersedido por el gate SharePoint default-off del 29-12. Consultar [Integraciones — alcance y vigencia](../integraciones/README.md), [STATE-NOW](../STATE-NOW.md) y [auditoría writer default-off](../audits/2026-12-29-sharepoint-writer-default-off.md).

> **Snapshot histórico 2026-12-28 — supersedido:** writer contable retirado en PR #2098 fue retirado en PR #2098 por ausencia de callers; `LibroAsientosContablesDetalle` permanece como colección/hooks CMS, sin writer PGC activo. El gate global C3 se retiró en PR #2100: SharePoint acepta únicamente `BUSINESS_ARCHIVE` de movimientos `INTERNAL` con integridad verificada, siempre como `INTERNAL_DRAFT_ONLY`. AEAT mantiene aislamiento independiente. Graph Runtime/ACL/upload-readback sigue pendiente.

> **Reconciliación de negocio — 2026-12-28:** el plan de dos bóvedas y la biblioteca objetivo `02_Documentacion_Gestoria` quedan descritos en [Dossier consolidado de Capa Externa](CAPA-EXTERNA-DOSSIER-CONSOLIDADO-2026-12-28.md). Esta decisión de diseño no acredita la creación de la segunda biblioteca ni sustituye el destino actual `MarianMadrid_RegistroFiscal`. El Drive ID completo conocido corresponde únicamente a esa biblioteca existente. La bandera global `SHAREPOINT_SYNC_CONFIG.ENABLED` fue retirada por PR #2074; el runner incremental y su cron están habilitados en código. Mantener sin RawSourceOutbox, sin writer Power Automate y sin cambios de ACL hasta completar la reconciliación y autorización de cada cambio de permisos. La aceptación Runtime app-only sigue pendiente.

# Arquitectura técnica rectora — registro externo Wix → Microsoft 365

**Versión:** 1.0.0 · **Fecha:** 2026-12-22  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Baseline inicial:** `main` · `ac389cb15e7cc0a46cbe0c64b2b02e9000f364eb`  
**Retirada RAW integrada:** PR #1584 · `main` · `27d3caf68f48d573fcf0e44f3162aeb931566ea4`  
**Sitio Wix:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Plataforma:** Wix Editor clásico + Velo + JavaScript SDK V2  
**Destino externo:** SharePoint `MarianMadrid_RegistroFiscal`  
**Estado:** DISEÑO TÉCNICO V1 · IMPLEMENTACIÓN EXTERNA NO CERTIFICADA · RELEASE NO-GO

> Este documento sustituye como referencia operativa a los diseños anteriores de RAW/Outbox y Power Automate writer. Los documentos históricos se conservan como evidencia, pero no autorizan implementación. La decisión actual es Wix como SSOT, SharePoint como custodia/registro documental derivado, un único writer operativo Wix backend + Microsoft Graph y Power Automate limitado a observación, alertas y conciliación auxiliar.

## 0. Cómo leer esta especificación

Etiquetas de evidencia:
- **[TENANT]** lectura real de Wix/SharePoint/Entra.
- **[CÓDIGO]** símbolo localizado en el SHA de baseline.
- **[ESQUEMA]** inventario CMS versionado.
- **[DISEÑO]** decisión o contrato objetivo aún no desplegado.
- **[PENDIENTE]** requiere inspección, implementación o aceptación.

No confundir inventario de esquema con persistencia de datos; referencia literal de código con flujo de datos; prueba offline con Runtime; SharePoint accesible por cuenta delegada con writer app-only; Excel derivado con libro fiscal legal.

## 1. Decisiones de arquitectura (normativas dentro del proyecto)

1. **Wix es el sistema de registro (SSOT) de toda operación generada en el sitio.** Las entidades nativas de Wix Apps permanecen bajo autoridad de su aplicación; las entidades propias permanecen en CMS propio.
2. **La persistencia de negocio ocurre primero en Wix.** Una exportación externa nunca confirma, completa ni revierte una venta, pago, reserva, devolución, cierre o fichaje.
3. **No existe ni se recrea RawSourceOutbox.** Las colecciones Wix originales son la única fuente de payloads. RegistroIntegracion mantiene su contrato técnico C3 actual; no se convierte en una copia de datos fuente ni en un Outbox genérico sin revisión y aprobación independientes.
4. **SharePoint es una copia externa/documental y una zona de derivados aprobados.** No es sistema transaccional, libro fiscal por defecto, ni mecanismo de write-back a Wix.
5. **Único writer operativo externo:** backend Wix → Microsoft Graph v1.0 → biblioteca canónica. No hay un segundo writer de Power Automate, Excel, usuario o script.
6. **Power Automate no extrae registros de Wix, no actualiza libros Excel, no crea ni modifica documentos fuente, no reintenta el writer Graph y no escribe en CMS.** Se limita a observación de metadatos, alertas y conciliación de manifiestos ya exportados.
7. **Excel es un artefacto derivado y reproducible.** Se genera desde datos Wix con mapeo aprobado; no se usa como ledger ni se toma como origen para reconstruir operaciones.
8. **No hay interpretación contable/fiscal automática sin aprobación profesional.** La aplicación puede transportar campos y ejecutar transformaciones técnicas aprobadas; no decide deducibilidad, cuentas PGC, devengo, régimen, tipo impositivo ni naturaleza fiscal.
9. **No se crea biblioteca ni árbol QA paralelo.** La biblioteca canónica existente es la única ubicación. Las pruebas que escriban en Wix Apps o SharePoint real quedan bloqueadas hasta tener aislamiento, datos PRUEBA, ACL y autorización explícita.
10. **Cero efectos productivos por defecto:** pagos reales, notificaciones, escritores fiscales, remisiones AEAT, jobs nuevos, cambios ACL y publicación permanecen cerrados hasta gates y autorización.

### 1.1 Retirada del circuito RAW/Outbox

El propietario ha confirmado que RawSourceOutbox y sus flujos de captura/recovery/parity se eliminan; no se deben conectar ni reconstruir. En la baseline main 69706c32bcef8b8767fcd817d296b1b82101835a todavía estaban presentes el writer, los productores, el cron y los controles administrativos. La rama remove-rawsource-outbox-pipeline-20261222 retira esos módulos y callsites, manteniendo intactas las escrituras de negocio.

La lectura live previa al borrado confirmó NATIVE, revisión 19, 35 campos y 0 registros. Después, DELETE devolvió HTTP 200 y el GET posterior HTTP 404 WDE0025; la ausencia CMS queda verificada. La retirada de código se integró en main mediante PR #1584 (SHA 27d3caf68f48d573fcf0e44f3162aeb931566ea4); falta sincronizar y validar Wix Classic Runtime antes de permitir cualquier ejecución.

El transporte Graph C3 (exportCore.js, integrationOutbox.js, sharePointGraph.js) es un flujo separado y no equivale al RAW Outbox; se conserva mientras permanezca bajo su contrato independiente.


## 2. Stack tecnológico comprobado

### 2.1 Wix — aplicación y runtime

| Capa | Tecnología/código | Función y regla |
|---|---|---|
| Editor | Wix Editor clásico (no Studio) | Construcción visual y publicación gobernada por Wix |
| Runtime | Velo | Páginas, backend, eventos, hooks CMS y jobs |
| SDK | JavaScript SDK V2 | APIs de negocio Wix desde backend/frontend según contexto |
| CMS propio | Wix Data mediante `@wix/data` | Persistencia de entidades propias y proyecciones |
| DAL | `src/backend/dataAccess.js` | Acceso CMS centralizado; no introducir `wixData`, `suppressAuth` ni elevación genérica |
| WebMethods | `wix-web-module` | Frontera frontend→backend; autorización de negocio server-side |
| Identidad/elevación | `@wix/essentials` | `auth.elevate` únicamente en operaciones concretas y revisadas |
| Reservas | `@wix/bookings` | Bookings V2 nativo; reserva es autoridad de agenda |
| Comercio | `@wix/ecom` | Orders y Order Transactions nativos; no equiparar pedido con pago |
| Catálogo/inventario | `@wix/stores` | Stores Catalog V3 e inventario |
| Miembros | `@wix/members` + Wix Members App | Identidad; no exportar perfiles completos |
| CRM | `@wix/crm` | Contactos; solo datos mínimos justificados |
| Secretos | `@wix/secrets` y `backend/secretAccess` | Secretos solo en backend |
| Transporte externo | `wix-fetch` | HTTPS desde backend a Microsoft Graph |
| Eventos | `src/backend/events.js` | Handlers gestionados por Wix; deduplicación y reconciliación |
| Jobs | `src/backend/crons.js` + `src/backend/jobs.config` | Mantenimiento/reconciliación; no activar jobs nuevos sin gate |

**Versiones declaradas en `package.json` de la baseline** (deben fijarse y auditarse por lockfile/CI): `@wix/bookings 1.0.1704`, `@wix/crm 1.0.1686`, `@wix/data 1.0.527`, `@wix/ecom 1.0.2539`, `@wix/essentials 1.0.15`, `@wix/members 1.0.519`, `@wix/sdk 1.21.17`, `@wix/secrets 1.0.75`, `@wix/stores 1.0.997`, además de `@wix/site-location`, `@wix/site-pricing-plans` y `@wix/site-window`.

La guía oficial de Wix indica que para extender sitios Wix se debe priorizar JavaScript SDK y Velo; las REST APIs no son el camino general de extensión de un sitio y la migración de Velo al SDK es gradual. Usar Velo donde la capacidad aún no esté cubierta por SDK. [Wix — About Extending Wix Sites](https://dev.wix.com/docs/api-reference/articles/platform-overview/about-wix-site-development) · [Develop with the SDK](https://dev.wix.com/docs/api-reference/articles/sdk-setup-and-usage/develop-with-the-sdk).

#### 2.1.1 Backend Events: entrega y restricciones de identidad

La documentación oficial Wix vigente establece:
- La entrega de backend events es asíncrona y **at least once**.
- Puede haber duplicados y eventos fuera de orden; el handler debe ser idempotente y deduplicar por event ID.
- El payload entregado refleja el estado de la entidad en el momento del evento, incluso si se redelivera.
- El handler se ejecuta sin identidad del caller; no existe un usuario/member autenticado implícito. Las llamadas Wix API que requieren permisos deben usar elevación concreta.
- Los backend events de sitios que se extienden con Velo se disparan solo en sitios publicados; **no funcionan en Preview**.

Fuentes: [Wix Backend Events — Event delivery](https://dev.wix.com/docs/overview/backend-services/events) · [Velo — About Backend Events](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/events/about-backend-events).

**Impacto en este proyecto:** el sitio está Draft. No es posible certificar en Preview el disparo real de `events.js`. Las pruebas offline verifican lógica/idempotencia; Preview puede verificar WebMethods y lectura controlada, pero no la entrega real de backend events. El E2E de eventos exige una revisión publicada y test controlado con autorización explícita, aislamiento de efectos y rollback; no publicar para probar sin autorización. El evento no sustituye al registro de negocio ya persistido.


#### 2.1.2 Restricciones de paquetes npm en Velo que condicionan el writer

- Velo admite paquetes npm públicos instalados en Wix Editor, pero la compatibilidad debe verificarse por paquete y dependencias. Wix documenta como no compatibles paquetes privados, paquetes que requieren hardware específico o presentan riesgo de seguridad; también limita módulos nativos y paquetes con ES modules y exige compatibilidad con la versión Node.js de Runtime.
- Por tanto, `ExcelJS`, `xlsx` u otra librería OOXML no se considera aprobada por el mero hecho de instalarse en `package.json`. El spike debe verificar import, generación XLSX, tamaño/memoria, lectura de vuelta, licencia, SCA, dependencias transitivas y ejecución en Wix Runtime del Editor clásico.
- Wix Velo soporta JavaScript hasta ECMAScript 2020 según su guía vigente. No asumir Node APIs, streams, filesystem, native addons o APIs del runtime Node completo.

Fuentes: [Velo — About npm Packages](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/packages/about-npm-packages) · [Velo — JavaScript Support](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/java-script-velo/java-script-support) · [Wix SDK webMethod](https://dev.wix.com/docs/sdk/core-modules/web-methods/web-method).


### 2.2 Frontend

| Elemento | Responsabilidad |
|---|---|
| Páginas Velo `src/pages/*` | Presentación, formularios, navegación y llamada a WebMethods |
| `#htmlTPV.txt` | Interfaz TPV |
| `#htmlAdmin.txt` | Panel de caja/cierre |
| `#html1.txt`, `#html2.txt`, `#htmlWidgetCustomService.txt` | Componentes HTML adicionales |
| `src/public/widgetBridge.js` | Protocolo de mensajes, origin/nonce/correlación/allowlist |
| `src/public/tpvPageController.js` | Normalización y enrutamiento de acciones TPV |

El frontend no es autoridad de identidad, permisos, precios, impuestos, disponibilidad, cobros ni estado persistido. Cada HTML Component se valida por separado: `origin`, `source`, nonce, versión, correlación, replay, tamaño de payload, timeout y DOM/XSS.


## 2.3 Microsoft 365

| Capa | Tecnología | Responsabilidad |
|---|---|---|
| Custodia | SharePoint Online | Archivos fuente derivados, documentos originales, manifests y libros |
| API | Microsoft Graph v1.0 | Único transporte de backend Wix hacia SharePoint |
| Identidad técnica | Entra ID app-only | Identidad de aplicación; no cuenta delegada de Marian/Admin |
| Secretos | Wix Secrets Manager | Tenant/client/secret/IDs de destino, nunca frontend |
| Automatización auxiliar | Power Automate estándar | Observación de metadatos, alertas y conciliación auxiliar |
| Libros | XLSX OOXML generado en backend | Artefacto reproducible; Graph Drive API lo sube como archivo |

**Decisión Excel/Graph:** no usar Excel Workbook REST API como writer app-only. Los métodos oficiales de workbook, por ejemplo `createSession` y `workbookApplication`, declaran Application permissions como *Not supported*. El backend debe generar un archivo `.xlsx` completo con una librería compatible con Velo y subirlo como archivo binario mediante Drive API. La librería de generación no está instalada/seleccionada aún: requiere spike de compatibilidad Velo, revisión de seguridad/dependencias y PR propia. [Excel createSession permissions](https://learn.microsoft.com/graph/api/workbook-createsession?view=graph-rest-1.0) · [workbookApplication permissions](https://learn.microsoft.com/graph/api/workbookapplication-get?view=graph-rest-1.0) · [Upload small files](https://learn.microsoft.com/graph/api/driveitem-put-content?view=graph-rest-1.0).

La carga simple de Graph admite archivos hasta 250 MB; para mayores se requiere upload session. La tabla de permisos de cada método debe revisarse por endpoint. No asumir que una concesión global `Sites.ReadWrite.All` es necesaria ni aceptable: probar `Sites.Selected` y el grant del sitio para los endpoints concretos, y elegir el permiso de aplicación menos privilegiado documentado. [Graph permissions overview](https://learn.microsoft.com/graph/permissions-overview?tabs=http).

## 3. Autoridad de datos y arquitectura de colecciones CMS

### 3.1 Modelo de autoridad

| Dato/entidad | Fuente autoritativa | Colección propia / proyección | Regla |
|---|---|---|---|
| Reserva/slot/estado | Wix Bookings V2 | `CitasF2` | Proyección reconciliable; nunca sustituye Bookings |
| Pedido ecommerce | Wix eCommerce Orders API | `TransaccionesTPV.orderId` como referencia TPV | Pedido no equivale a pago ni factura |
| Transacción de pago | Wix Order Transactions/proveedor real | Referencias en TPV y movimientos | Un estado de pedido no acredita liquidación |
| Venta presencial TPV | Backend TPV | `TransaccionesTPV` | Intento/venta comercial; referencia a Order |
| Movimiento físico de caja | TPV repository | `MovimientosCaja` | Ledger físico append-only; pagos, movimientos y eventos X/Z según discriminador |
| Sesión/saldo actual | TPV repository | `CajaActual` | Singleton/proyección reconstruible, nunca ledger |
| Cierre Z v3 | `tpvCierres.web.js` + `tpvRepository.insertTpvEvent` | `MovimientosCaja` con evento `TPV_LOGICAL_TICKET_Z` y movimiento `CIERRE` | `HistoricoCierresZ` no es writer Z v3 |
| Asientos | writer contable retirado en PR #2098 (sin caller de negocio) | `LibroAsientosContablesDetalle` | Primitive writer; no se encontró caller de negocio |
| Jornada | `horario.web.js` | `RegistrosHorariosStaff` | Writer bloqueado; campos de jornada completa no demostrados |
| Configuración de jornada | Configuración Wix | `ConfigRegistroJornada` | Configuración, no registro de jornada |
| Catálogo servicios | Bookings + configuración propia | `ServiciosCatalogo` | Reconciliar; no inferir precio fiscal desde catálogo |
| Complementos | Configuración propia + Stores cuando proceda | `ComplementosCatalogo` | Maestro, no transacción |
| Personal | Wix Bookings Staff/Members | `MapaStaff` | Maestro/mapeo; restringir PII |
| Control técnico | backend jobs/locks/events | `ControlOperativo` | Locks, claims, alertas y estado; no ledger |
| Entrega externa | backend exporter | `RegistroIntegracion` | Manifest/estado técnico; no duplica el hecho de negocio |
| Ledger fiscal | writer AEAT bloqueado | `AeatFiscalLedger` | No habilitar ni exportar como fiscal productivo |
| Entrega AEAT | writer fiscal bloqueado | `AeatFiscalOutbox` | No activar remisión |
| RAW Outbox heredado | retirado del diseño y del código | `RawSourceOutbox` | No reintroducir; CMS eliminado, GET 404 WDE0025; PR #1584 integrada en main |

### 3.2 Inventario y límites

El inventario de esquema del 2026-12-17 registra 45 colecciones, 16 NATIVE y 29 WIX_APP, con 1.230 campos. El documento [WIX-CMS-RUNTIME-INVENTORY-2026-12-17](../audits/WIX-CMS-RUNTIME-INVENTORY-2026-12-17.md) y JSON [WIX-CMS-FULL-SCHEMA-INVENTORY](../audits/WIX-CMS-FULL-SCHEMA-INVENTORY-2026-12-17.json) son el corte de esquema, no un read-back de hoy.

- Colecciones WIX_APP: propiedad de Bookings, eCommerce, Stores, Members, Blog, Forms/Payments y otras apps. No cambiar sus esquemas desde el proyecto.
- Colecciones NATIVE: acceso solo mediante DAL/políticas y hooks.
- Los objetos `lineas`, `paymentSelection`, `desgloseDetallado`, `payloadFiscal`, `contactDetails`, `sequenceCounters` y `meta` necesitan subesquemas/versiones y mapeo de subcampos.
- El inventario JSON campo→destino está en [WIX-M365-FIELD-TO-EXCEL-REGISTER](WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json). **Los 1.230 campos están inventariados; 0 tienen columna legal Excel aprobada.** Los destinos son candidatos por colección, no mapping autorizado por campo.

### 3.3 Conservación de origen y registro externo sin intermediarios

1. La operación de negocio escribe exclusivamente en su colección Wix autoritativa (o en la aplicación Wix propietaria del dominio). El resultado de la operación no depende de SharePoint ni del proceso de exportación.
2. El exportador futuro lee directamente esa colección, en modo read-only, mediante DAL/SDK V2 y un contrato por dominio. No se crea una colección RAW/Outbox ni se captura una segunda copia del payload en el momento de la transacción.
3. El artefacto de custodia canónico conserva los valores, nombres de campo, tipos, arrays y estructura originales del registro fuente. No recalcula importes, impuestos, saldos, fechas, estados, cantidades ni reglas de negocio. La serialización JSON es solo una representación de transporte; no altera el registro CMS.
4. Cada exportación se identifica por colección, itemId, fecha de actualización/revisión disponible y checksum del contenido. Una revisión nueva produce un artefacto nuevo; nunca sobrescribe silenciosamente una evidencia ya entregada.
5. El mapping de campos debe ser explícito y versionado. La copia JSON fiel es el registro técnico primario; una hoja Excel, si se aprueba, es una vista derivada y nunca sustituye ni reescribe el contenido fuente. Ninguna columna o transformación legal se considera aprobada por existir en el inventario.
6. RegistroIntegracion, cuando se use para el flujo C3/técnico aprobado, guarda únicamente metadatos de entrega (referencia a colección/item, versión, destino, checksum, estado, intento, traceId y timestamps). No almacena una segunda copia indiscriminada del payload ni actúa como ledger.
7. La entrega a SharePoint se realiza desde backend Wix mediante Graph. El transporte lee el origen, crea un artefacto versionado/create-only y verifica read-back/hash. Los errores de transporte no modifican ni revierten el registro Wix.
8. Power Automate no extrae colecciones Wix ni escribe archivos fuente, libros o CMS. Se limita a alertas y conciliación de manifiestos/estados de entrega.
9. Para colecciones de Wix Apps se respeta la autoridad y el modelo de permisos de cada aplicación. Solo se exportan campos aprobados para la finalidad; no se copian perfiles completos, secretos, PAN/CVV ni PII no necesaria.

**Rutas:** `rawSharePointRouting.js` conserva el mapeo determinista de doce dominios lógicos sobre ocho raíces físicas. La correspondencia exacta de ocho rutas RAW, cierres, trazas, inventario y laboral está en [RAW-SOURCE-EIGHT-ROOT-MAP](RAW-SOURCE-EIGHT-ROOT-MAP.md). El resolver no realiza I/O. El aprovisionador PowerShell contiene once prefijos estáticos y añade laboral por cada año solicitado. El exportador general colección→SharePoint, su cursor incremental y mapping campo a campo todavía no están implementados ni certificados en Wix Runtime. No afirmar captura sin pérdida hasta probarla por colección y revisión.

**Límite de historial:** una lectura actual de una colección mutable no reconstruye estados anteriores que ya hayan sido sobrescritos en Wix. Si el requisito exige cada transición histórica, debe identificarse una fuente histórica autoritativa ya existente en el dominio; no se recreará mediante snapshots laterales ni mediante un Outbox paralelo.


## 4. Flujos operativos y contratos de integración

### 4.1 Reserva simple y dual

`Frontend/Checkout → WebMethod → bookingSaga.js → Wix Bookings V2 → CitasF2 (proyección) → events.js/reconciliation`

- F1 es visible, reservable y pagada.
- F2 es interna y no reservable por cliente, mismo recurso, inicio `F1.end + exposiciónDuracion`.
- F2 no envía notificaciones ni se presenta como servicio reservable.
- Bookings V2 es autoridad; CitasF2 se repara desde Bookings.
- Se registran IDs nativos, event ID/sequence, resource, slot, estado y relación F1/F2; PII del cliente se minimiza.
- Fallos/timeout en creación dejan estado incierto y se reconcilian; no crear duplicados por reintento.

**PASS:** E2E simple y dual, cancelación/reprogramación, DST, mismo recurso, F2 no notificable, read-back nativo y proyección conciliada.

### 4.2 Venta y pago TPV

`#htmlTPV → widgetBridge.js → tpvPageController.js → tpvVentas.web.js → catálogo/precios Wix → TransaccionesTPV → Wix eCommerce Order/Order Transaction → MovimientosCaja → CajaActual (proyección)`

- El servidor valida staff/propietaria, precios, líneas, moneda, impuestos aprobados, total y método.
- Dinero en unidades menores enteras; una venta/pedido y parciales secuenciales; cada parcial tiene ID, referencia y movimiento propio.
- Efectivo: el ledger registra importe recibido/cambio y movimiento.
- Tarjeta/Bizum: se registran como pago externo confirmado por la persona operadora o por el proveedor integrado real; no afirmar captura/settlement cuando no existe.
- El pedido Wix no se equipara a Order Transaction ni a abono bancario.
- El ticket original se conserva como documento emitido por el sistema fiscal/SIF aprobado; no reconstruirlo a partir de un movimiento.
- Las devoluciones son eventos compensatorios relacionados con venta/pago original; no sobrescriben la venta.

**PASS:** read-back de venta, pedido, cada transacción, movimiento y devolución; sumas exactas en minor units; sin doble cobro ni éxito parcial silencioso.

### 4.3 Caja, X y Z

`tpvCierres.web.js → tpvRepository.insertTpvEvent → MovimientosCaja (Z v3) → CajaActual (snapshot)`

- Único responsable del cierre Z: `tpvCierres.web.js`.
- Z v3 se guarda en `MovimientosCaja`; `CajaActual` proyecta estado.
- `HistoricoCierresZ` es legado y no writer del Z v3.
- Cierre bloqueado ante ventas/devoluciones/pagos pendientes o conciliación inconsistente.
- Primer recuento y segundo recuento según contrato; el segundo prevalece y las diferencias requieren motivo.
- El cron actual `verifyNightlyZClosing` figura en `jobs.config` a las 01:20 Europe/Madrid y es observacional. No existe evidencia de cierre automático a las 23:30.
- La ventana operativa solicitada [D-1 23:30, D 23:30) debe implementarse con calendario `Europe/Madrid`, UTC persistido y DST correcto. Hasta aprobación, la tarea de las 23:30 solo puede preparar/alertar; no cerrar sin recuento autorizado.

**PASS:** ledger completo, un Z por sesión, reintento idempotente, conciliación con siguiente apertura y prueba de incidencias tardías.

### 4.4 Contabilidad

`MovimientosCaja/TransaccionesTPV/Wix Orders → mapeo PGC aprobado por gestoría → (sin writer activo) → LibroAsientosContablesDetalle`

- No existe writer contable activo: `accountingLedger.js` se retiró en PR #2098 por ausencia de callers.
- `LibroAsientosContablesDetalle` y sus hooks CMS se conservan; no hay posting PGC automático ni catálogo de cuentas aprobado.
- No conectar ventas/pagos/devoluciones a asientos hasta aprobar plan de cuentas, reglas de contrapartida, periodificación y un consumidor de negocio real.
- Diferenciar libros fiscales IRPF/IVA de contabilidad por partida doble/PGC; no asumir que toda persona física requiere un diario PGC generado por el proyecto.

**PASS:** caller identificado, plan aprobado, asientos balanceados, read-back y conciliación; si no aplica, documentar que la gestoría genera el derivado fuera del MVP.

### 4.5 Jornada laboral

`Frontend autenticado → horario.web.js → RegistrosHorariosStaff → consulta/export restringida → SharePoint 07`

- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `ADJUSTMENTS_ENABLED=false` en la baseline.
- El writer actual no acredita una jornada diaria completa: el inventario de campos incluye `clockInAt`, `clockOutAt`, pausas y minutos, pero la auditoría estática detecta campos sin asignación en el core.
- No habilitar hasta implementar entrada/salida, pausas aplicables, correcciones auditables, firma/hash, consulta del trabajador y export/read-back.
- Acceso laboral segregado; no dar lectura general a staff o gestoría sin finalidad y autorización.

**PASS:** registro diario completo, correcciones trazables, retención mínima de cuatro años conforme art. 34.9 ET y disponibilidad para sujetos legitimados.

### 4.6 Wix → SharePoint — copia fiel desde colecciones originales

Wix source collection (read-only) → exporter Wix → mapping explícito/versionado → snapshot JSON fiel → Graph v1.0 → SharePoint → read-back/hash.

**Contrato por registro y versión disponible:**
- Origen: colección, itemId, _updatedDate/revisión disponible, esquema y versión del mapping.
- Integridad: checksum SHA-256 del snapshot, bytes/tamaño, itemId/eTag Graph, fecha de read-back y checksum leído.
- Destino: biblioteca/drive canónico, ruta relativa y nombre determinista que identifique colección, itemId y versión.
- Idempotencia: colección + itemId + _updatedDate/revisión + mappingVersion. Una versión nueva crea un artefacto nuevo; nunca sobrescribe silenciosamente una evidencia previa.
- Ausencias de revisión, timestamp o referencias se conservan como ausencias; no se inventan.
- El contenido JSON de custodia conserva los campos y valores originales. Excel solo podrá ser una vista derivada con mapping aprobado; no recalcula importes, impuestos, saldos, cierres ni estados.
- RegistroIntegracion no se usa como Outbox ni como depósito de payloads para este flujo. El contrato de checkpoint/reconciliación debe reutilizar un mecanismo existente solo después de comprobar su semántica y permisos.

**Writer Graph objetivo:**
- Ejecuta solo en backend Wix y lee las colecciones fuente en modo read-only.
- Resuelve credenciales desde Wix Secrets; token no llega a frontend ni logs.
- Comprueba Site ID y Drive ID canónicos antes de escribir.
- Solo rutas/nombres allowlist. El transporte Graph crea bajo demanda los segmentos de carpeta que falten únicamente dentro de la ruta allowlisted y después de validar la identidad canónica del sitio/Drive; no crea árboles de calendario completos. El aprovisionador PowerShell separado admite `Audit | Apply` para periodos explícitos y usa el Drive ID canónico.
- Artefactos versionados/create-only; nunca sobrescribir el original emitido.
- Read-back del contenido binario y comparación SHA-256 antes de considerar entregado el artefacto.
- `sharePointGraph.js` delega reintentos en `sharePointGraphRetry.js`: hasta cuatro intentos en el caller, respeta `Retry-After` para HTTP 429 y aplica backoff acotado ante 5xx; tras timeout incierto consulta el destino antes de repetir. No requiere una colección Outbox paralela.
- El writer no escribe datos de vuelta a Wix ni recalcula impuestos/cuentas.

**Generación Excel:**
- Los workbooks se generan completos como archivos XLSX desde el backend y se cargan como binario con Drive API. No usar Excel Workbook API app-only para las operaciones revisadas.
- La librería XLSX debe superar un spike Velo, revisión SCA, límites de memoria/tamaño y tests round-trip antes de elegirse.
- Cada fila incluye clave de origen e IDs; no se añaden fórmulas que recalculen importes legales sin aprobación.
- Versiones de archivo y manifest se conservan; el último workbook no sustituye al registro Wix.
- Si no se puede generar XLSX con una librería compatible, se bloquea el Excel nativo; no se delega la escritura de libros a Power Automate como workaround.

**Recuperación y completitud:**
- El lector incremental recorre colecciones por _updatedDate + _id con ventana de solapamiento y checkpoint explícito; la implementación debe probar paginación, actualizaciones tardías, concurrencia y replay.
- Se compara la población elegible de cada colección contra los artefactos SharePoint verificados.
- Duplicado idéntico → no crear segundo archivo; mismo ID/versión con checksum distinto → conflicto y revisión.
- Timeout después de Graph PUT → consultar destino/read-back antes de reintentar.
- La lectura actual de una colección mutable no reconstruye estados anteriores que Wix ya haya sobrescrito. No declarar cobertura histórica completa sin fuente histórica nativa.

**Estado:** diseño objetivo; el exportador general, cursor, mapping y read-back no están implementados ni certificados en Wix Runtime.

### 4.7 Power Automate — límites estrictos

Power Automate no forma parte del camino de extracción ni de escritura de archivos. No recrear PA-02 Raw Reconcile ni flujos equivalentes conectados a RawSourceOutbox.

Solo se permiten, mediante diseño y aprobación separados:
- alertas internas sobre incidencias de entrega;
- conciliación auxiliar de manifiestos/estados ya exportados a SharePoint;
- observación de metadatos sin mutar archivos ni colecciones.

No se ha verificado el inventario live de flujos del tenant en este cambio. La retirada de definiciones/código del repositorio no acredita por sí sola el estado de cada cloud flow.


## 5. Biblioteca SharePoint y estructura de destino

**Recurso canónico verificado históricamente:** sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`. La última inspección documentada confirmó ocho raíces; no se debe crear un sitio/biblioteca alternativos. La identidad y ACL se revalidan antes de escribir.

| Raíz | Contenido permitido | Excel/documento candidato | Exclusiones |
|---|---|---|---|
| `01_Facturacion_Emitida` | Originales emitidos: factura completa/simplificada, rectificativas y justificantes originales | PDF/XML/JSON originales; libro fiscal se genera en 04 | No fabricar factura desde pedido/pago |
| `02_Facturacion_Recibida_Proveedores` | Facturas, albaranes y documentos originales de proveedores | Original + manifest de recepción | No inferir factura desde pago |
| `03_Cierres_Z_Diarios` | Tickets X/Z, arqueos, diferencias y evidencias del cierre | `Registro_Caja_y_Cierres.xlsx` (candidato) | No sustituir ledger con CajaActual |
| `04_Libros_Registro_AEAT` | Libros fiscales aplicables, una vez determinado el régimen y aprobado el mapping | `Libro_Facturas_Expedidas.xlsx`, `Libro_Facturas_Recibidas.xlsx`, `Libro_Bienes_Inversion.xlsx` (candidatos) | No declarar libro legal antes de aprobación |
| `05_Paquetes_Gestoria_Trimestral` | Paquetes de trabajo/entregables derivados y conciliaciones profesionales | XLSX/CSV/manifest versionado | No poner originales fuente como derivados |
| `06_Inventario_y_Stock` | Movimientos de inventario, recuentos, ajustes y snapshots | `Registro_Inventario.xlsx` (candidato) | No tratar catálogo como movimiento |
| `07_Laboral_RD8_2019` | Registro diario de jornada y correcciones | `Registro_Jornada.xlsx` (candidato; ACL restringida) | No compartir con grupos generales |
| `08_Auditoria_y_Trazabilidad` | Manifests, eventos técnicos mínimos, hashes, entregas, errores y snapshots operativos permitidos | `Registro_Integridad.xlsx`, `Registro_Operativo_TPV.xlsx` (candidatos) | No duplicar PII ni crear RAW Outbox |

### 5.1 Estructura física y rutas

- Mantener la jerarquía física existente `AAAA/MM` donde ya esté creada y `AAAA-Tn` para entregas trimestrales.
- No cambiar a formato `AAAAMM` sin ADR y migración.
- No asumir que todas las particiones mensuales futuras existen. El inventario debe distinguir rutas presentes y ausentes. El script PowerShell permite auditar o aplicar solo los periodos explícitos sobre el Drive canónico; el writer Graph puede crear bajo demanda los segmentos de una ruta allowlisted cuando procesa un artefacto autorizado. No crear árboles mensuales vacíos por calendario.
- No usar `_QA_SINTETICO`, bibliotecas `Documents`/auxiliares ni sitios QA.
- Los IDs de sitio/drive se leen de Wix Secrets y se comparan con el destino canónico esperado; no hardcodear tokens ni exponer IDs/secretos al frontend.

### 5.2 ACL objetivo (no es estado actual certificado)

| Identidad | Fuentes de negocio | Libros/derivados | Laboral |
|---|---|---|---|
| Aplicación Wix Graph | Crear/read-back, sin sobrescribir/borrar originales | Crear nuevas versiones/artefactos | Solo si writer laboral está aprobado |
| Marian propietaria | Control/lectura/escritura administrativa | Control total de revisión | Acceso autorizado |
| Admin técnico | Acceso operativo mínimo, separado de titularidad | Según función y autorización | No implícito |
| Gestoría | Lectura fuentes necesarias | Escritura de derivados propios | Solo si contrato y finalidad lo justifican |
| Staff | No acceso general a datos fiscales/PII | No | Consulta de sus propios registros según ley |
| Power Automate | Lectura de metadatos/manifests y alertas | Sin escritura de libros | Sin lectura de datos de jornada completos |

ACL real, herencia, grupos, retención, versionado, DLP, auditoría y grant app-only deben probarse por ruta/identidad. SharePoint versioning no es WORM; hash no prueba autoría ni validez jurídica.

## 6. Matriz de enlace dominio → colección → productor → consumidor → destino

| Dominio | Fuente Wix | Productor/lector de código observado | Consumidores | Destino candidato | Estado |
|---|---|---|---|---|---|
| Reservas | Bookings V2; `Bookings/Services`, `Bookings/Staff`; proyección `CitasF2` | `bookingSaga.js`, `bookingCore.js`, `events.js` | agenda, checkout, reconciliadores/crons | 08 + eventos mínimos | Parcial; runtime E2E pendiente |
| TPV ventas | `TransaccionesTPV` + Orders API | `tpvVentas.web.js`, `tpvRepository.js` | pedidos, pagos, cierres, exportadores | 08/Registro_Operativo_TPV | Parcial; pagos/Orders E2E pendiente |
| Pagos | Wix Order Transactions/PSP + movimientos | `events.js`, `tpvVentas.web.js`, `tpvRefunds.web.js` | ledger, conciliación, devoluciones | 08/Pagos | No equiparar con pedido |
| Caja | `MovimientosCaja`; `CajaActual` snapshot | `tpvRepository.js`, `eventLog.js` | Z, informes, conciliación | 03 y 08 | Dos contratos semánticos sobre una colección; revisar por discriminador |
| Cierre Z | `MovimientosCaja` evento `TPV_LOGICAL_TICKET_Z` | `tpvCierres.web.js` | `CajaActual`, verificación nocturna | 03 | Z v3 no usa HistoricoCierresZ |
| Contabilidad | `LibroAsientosContablesDetalle` | writer contable retirado en PR #2098 (sin caller de negocio) | validación/lectura ledger | 05; 04 solo si libro fiscal aplica | Primitive writer sin caller negocio demostrado |
| Laboral | `RegistrosHorariosStaff` | `horario.web.js` | historial, resumen, export futuro | 07 | Writes false; campos de jornada incompletos |
| Facturación | Wix Invoices V1 + origen fiscal/SIF real | API/documento emitido por app/proveedor; no asumir colección CMS | libro expedidas, rectificativas, gestoría | 01 original + 04 libro | App instalada; conformidad SIF no acreditada |
| Inventario | Stores Catalog V3 / Inventory API | `@wix/stores` y lectores backend | TPV, recuento, compras/ventas | 06 | Mapping de movimientos pendiente |
| Documentos recibidos | Documento externo/recepción | carga controlada por propietario/staff autorizado | gestoría, libro recibidas | 02 original + 04 libro | No existe fuente Wix NATIVE acreditada |
| Integración | `RegistroIntegracion` | `integrationOutbox.js` (hoy C3 quarterly) | export/read-back/paridad | 08 | Extensión para eventos por diseñar |

## 7. Matriz de enlace colección → Excel destino

El registro JSON contiene las 1.230 filas de campo y una propuesta de raíz/hoja por colección. La siguiente matriz fija solo candidatos; no aprueba columna legal.

| Colección | Destino candidato | Hoja/tabla candidata | Decisión |
|---|---|---|---|
| `TransaccionesTPV` | 08 / `Registro_Operativo_TPV.xlsx` | `VentasTPV` | Exportar después de aprobar campo a columna |
| `MovimientosCaja` | 03 / `Registro_Caja_y_Cierres.xlsx` | `MovimientosCaja` | Separar TPV v3 y evento económico por discriminador |
| `CajaActual` | Ninguno | Ninguna | No exportar como ledger |
| `HistoricoCierresZ` | Ninguno | Ninguna | Legado; no es Z v3 |
| `CitasF2` | 08 (solo referencia mínima) | Ninguna | Proyección; Bookings nativo autoridad |
| `LibroAsientosContablesDetalle` | 05 / paquete gestoría | `AsientosPropuestos` | Derivado, requiere aprobación de gestoría |
| `RegistrosHorariosStaff` | 07 / `Registro_Jornada.xlsx` | `Jornada` | Bloqueado hasta writer completo |
| `RegistroIntegracion` | 08 / `Registro_Integridad.xlsx` | `Entregas` | Manifest técnico, sin PII |
| `ControlOperativo` | 08 / `Registro_Integridad.xlsx` | `Controles` | Solo metadatos técnicos minimizados |
| `AeatFiscalLedger/Outbox` | Ninguno ahora | Ninguna | Gate fiscal cerrado |
| `Bookings/*` | 08 | Eventos de reserva mínimos | Sin duplicar datos de contacto |
| `eCommerce/Orders`, `Stores/Orders` | 08 | `Pedidos` | Elegir API fuente y evitar duplicación |
| `Stores/InventoryItems`, `StoreCatalog/Inventory` | 06 / `Registro_Inventario.xlsx` | `Movimientos` | Solo movimientos probados; snapshot no es movimiento |
| `Members/*`, `Forms/*`, `CampaignManager/*`, `Marketing/*` | Ninguno por defecto | Ninguna | PII/marketing fuera del alcance fiscal |

## 8. Normativa y decisiones profesionales pendientes

### 8.1 Facturación y SIF

Fuentes normativas rectoras:
- [RD 1007/2023 (RRSIF)](https://www.boe.es/eli/es/rd/2023/12/05/1007/con).
- [Orden HAC/1177/2024](https://www.boe.es/eli/es/o/2024/10/17/hac1177).
- [RDL 43/2026, BOE-A-2026-24701](https://www.boe.es/eli/es/rdl/2026/11/24/43).
- [RD 1619/2012, Reglamento de facturación](https://www.boe.es/eli/es/rd/2012/11/30/1619/con).
- [RD 238/2026, factura electrónica B2B](https://www.boe.es/eli/es/rd/2026/03/25/238/con).

El RDL 43/2026 vincula el plazo de adaptación de los usuarios del RRSIF al plazo previsto en RD 238/2026 desde la orden ministerial de desarrollo; no codificar una fecha fija anterior sin revisar BOE/AEAT. El régimen anual de IVA para pequeños empresarios desde 2027 tiene requisitos y opción censal; el límite de volumen de operaciones del año anterior es 85.000 EUR y hay exclusiones. No asumir elegibilidad de Marian.

**Pendiente antes de mapping fiscal:** modelo 036/037, epígrafe, modalidad IRPF, régimen IVA, SII, tipo por servicio/producto, facturación simplificada/completa, SIF emisor, declaración responsable, series, rectificativas y conservación. Wix Invoices V1 está instalado, pero no se ha demostrado que sea el SIF conforme que emite los tickets actuales.

### 8.2 Libros fiscales y contabilidad

- La selección de hojas depende de régimen IRPF/IVA real y de la calificación profesional/empresarial de la actividad.
- Libros de IVA y libros IRPF no son equivalentes a un diario PGC.
- No inventar columnas de debe/haber ni cuentas PGC; el writer técnico no aprueba el plan contable.
- Gestoría debe aprobar por escrito cada libro, hoja, columna, fuente, transformación, regla de inclusión y retención.

### 8.3 Jornada y privacidad

- [Estatuto de los Trabajadores, art. 34.9](https://www.boe.es/eli/es/rdlg/2015/10/23/2/con): registro diario de inicio y finalización, conservación 4 años y disponibilidad para sujetos legitimados.
- [RGPD (UE) 2016/679](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32016R0679) y [LO 3/2018](https://www.boe.es/eli/es/lo/2018/12/05/3/con): finalidad, minimización, exactitud, seguridad, retención y derechos.

No se exporta Members/PrivateMembersData, perfiles completos, datos de tarjeta, tokens, contraseñas ni información innecesaria. Los datos de jornada tienen ACL separada.

## 9. Seguridad, integridad, fallos y observabilidad

### 9.1 Invariantes de datos
- Dinero en minor units enteras; moneda explícita.
- IDs originales, source revision/event sequence, fechas fuente y zona horaria.
- No confundir absent/null/zero; no completar por inferencia.
- Ledger y documentos originales no se sobrescriben; correcciones como nuevos registros relacionados.
- Hash SHA-256 comprueba igualdad de bytes, no autoría, validez fiscal ni WORM.
- SharePoint no es WORM por defecto: revisar versionado, retención, records management, auditoría, DLP, MFA, ACL e invitados.
- Wix Data no se trata como transacción multi-documento; los procesos usan locks, idempotencia, recuperación y conciliación.

### 9.2 Estados de entrega

`PENDING → CLAIMED → DELIVERED`  
`PENDING/CLAIMED → RETRYABLE_FAILURE → PENDING`  
`RETRYABLE_FAILURE → DEAD_LETTER`  
`DELIVERED + read-back mismatch → RECONCILIATION_REQUIRED`

Un timeout de Graph es resultado incierto: primero consultar por clave/nombre/hash y read-back; no repetir una carga ciega. Una entrega marcada DELIVERED exige itemId y hash verificado. Un mismo event key con checksum distinto es conflicto, no actualización.

### 9.3 Pruebas mínimas
- Unitarias de normalización/mapping, serialización, XLSX y rutas.
- Contract tests de cada dominio, incluyendo campos nulos/ausentes, arrays/objects, precisión monetaria y timestamps.
- Integration offline con fallos antes/después de persistencia, timeout Graph, 409/conflict, 429/Retry-After, 5xx, respuesta incompleta y caída tras upload antes del recibo.
- Wix Runtime de identidad, permisos, hooks y read-back.
- SharePoint app-only de ruta, ACL, upload, read-back y hash.
- E2E por dominio: source → manifest → Graph → documento/XLSX → read-back → conciliación.
- La cobertura de eventos nativos se compara con el origen; ningún test condicional/skip o mock débil puede declarar PASS.

## 10. Implementación por fases y micro-PRs

| Fase | Micro-PR/tarea | Resultado verificable | Bloqueo/aceptación |
|---|---|---|---|
| A0 | A0-01 baseline y documentos canónicos | SHA, inventario de documentos y estado | Solo lectura |
| A1 | A1-01 retirar referencias activas a RAW/PA writer | un contrato rector y enlaces corregidos | preservar evidencias históricas |
| A1 | A1-02 revisión legal de régimen y libros | matriz fiscal aprobada | propietaria/gestoría |
| A2 | A2-01 completar field lineage 1.230 | productor/consumidor por campo y subcampo | estático no basta; runtime separado |
| A2 | A2-02 schema contract de RegistroIntegracion | event/manifest con idempotencia y privacy allowlist | validar esquema físico sin mutar tenant |
| A2 | A2-03 normalizadores por dominio | DTO de exportación versionado | no modificar fuente |
| A3 | A3-01 retirar callsites RAW TPV | TPV sin dispatch best-effort RAW | test TPV y referencias |
| A3 | A3-02 retirar callsites RAW Z | Z conserva ledger/guard sin writer RAW | test Z |
| A3 | A3-03 retirar callsites RAW reservas | Bookings/CitasF2 intactos | test saga/events |
| A3 | A3-04 retirar callsites RAW laboral | no activar fichajes | test gate |
| A3 | A3-05 retirar RAW eCommerce/events | handlers idempotentes intactos | test eventos |
| A3 | A3-06 retirar cron/recovery/outbox legado | cero import/call/job huérfano | mantener C3 Graph |
| A4 | A4-01 writer Wix→Graph único | OAuth app-only, allowlist, create-only | secret/app grant no productivo |
| A4 | A4-02 registro de entrega y checkpoint | retry, dead-letter, cursor, read-back | sin segundo outbox |
| A4 | A4-03 spike XLSX Velo | librería compatible y SCA PASS | no asumir Graph Excel app-only |
| A4 | A4-04 generador XLSX versionado | workbook determinista por dominio/periodo | mapping aprobado |
| A5 | A5-01 matrices legales por campo | 1.230 source→sheet→columnas aprobadas | gestoría y privacidad |
| A5 | A5-02 Power Automate observador | PA-01..PA-05 sin writer | licencia y conexiones |
| A6 | A6-01 pruebas offline y CI | tests por dominio en SHA final | sin skips |
| A6 | A6-02 Runtime Wix/SharePoint controlado | read-back y permisos reales | autorización separada |
| A6 | A6-03 E2E conciliación | cobertura 100% de población elegible y excepciones | aceptación propietaria/asesoría |
| A7 | A7-01 release/cutover | versión Wix publicada y smoke post-deploy | autorización explícita; actualmente NO-GO |

Cada micro-PR debe incluir: objetivo, causa raíz, archivos, productores/consumidores, criterios PASS/FAIL, tests reales, SHA, riesgo, rollback y siguiente lote. No mezclar cambios de código y tenant en una PR. No modificar main, mergear, publicar ni activar permisos/jobs/writers sin autorización.

## 11. Criterios de aceptación global

El diseño técnico puede considerarse implementado cuando:
1. cada evento de negocio elegible se persiste en Wix con ID y trazabilidad;
2. cada evento exportable tiene manifest idempotente y se concilia con la fuente;
3. no hay duplicidad ni pérdida en los estados de fallo/reintento;
4. cada campo exportado tiene productor, consumidor, finalidad, base jurídica, destino, columna, transformación y retención aprobados;
5. cada artefacto XLSX/JSON/documento tiene versión, hash, origen y read-back;
6. el writer app-only tiene identidad, scopes y ACL mínimos comprobados;
7. Power Automate no tiene permisos/caminos para modificar fuentes o libros;
8. los ledgers, reservas, pagos, Z y jornada superan E2E Runtime y aceptación profesional;
9. los gates fiscales, laborales y de privacidad están aprobados;
10. la propietaria acepta el alcance y autoriza el cutover.

**No prometer “100 % legal” por una prueba técnica.** La salida requiere cumplimiento de obligaciones aplicables, evidencia verificable y aceptación de asesoría fiscal/laboral/privacidad. El sistema debe fallar cerrado cuando el régimen o el mapping no esté aprobado.

## 12. Fuentes técnicas oficiales

- Wix: [About Extending Wix Sites](https://dev.wix.com/docs/api-reference/articles/platform-overview/about-wix-site-development)
- Wix: [Develop with the SDK](https://dev.wix.com/docs/api-reference/articles/sdk-setup-and-usage/develop-with-the-sdk)
- Wix: [Bookings V2 Create Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking)
- Wix: [Wix Data Collections](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-collections/introduction)
- Wix: [Data Permissions](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/introduction)
- Wix: [Backend Events — at-least-once delivery, no caller identity, published-site only](https://dev.wix.com/docs/overview/backend-services/events)
- Wix: [Velo About Backend Events — published site requirement](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/events/about-backend-events)
- Wix: [Velo npm package compatibility](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/packages/about-npm-packages)
- Wix: [Velo JavaScript support](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/java-script-velo/java-script-support)
- Microsoft: [Graph upload small files](https://learn.microsoft.com/graph/api/driveitem-put-content?view=graph-rest-1.0)
- Microsoft: [Excel createSession permissions](https://learn.microsoft.com/graph/api/workbook-createsession?view=graph-rest-1.0)
- Microsoft: [Excel workbookApplication permissions](https://learn.microsoft.com/graph/api/workbookapplication-get?view=graph-rest-1.0)
- Microsoft: [Graph permissions overview](https://learn.microsoft.com/graph/permissions-overview?tabs=http)
- Microsoft: [Excel workbook overview](https://learn.microsoft.com/graph/excel-concept-overview)
- Microsoft: [Power Automate licensing](https://learn.microsoft.com/power-platform/admin/power-automate-licensing/types)

---

## Addendum de ejecución — reconciliación de rutas Fase 1 (2026-12-28)

**Evidencia de repositorio:** PR [#2002](https://github.com/nachoortegazgz/marianmadridz/pull/2002), squash commit `4bd285f7f623475aecac5da92915a8781e68489c`, integrado en `main`.

- Se fijó la correspondencia exacta entre ocho raíces físicas, doce dominios del resolver y once prefijos estáticos del aprovisionador más el prefijo laboral dinámico por año.
- `executionTraces` se ubica bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones`.
- El script `Provision-SharePointMonthlyPartitions.ps1` valida que existan exactamente once prefijos estáticos, sin duplicados; conserva `Audit | Apply`, Site ID, biblioteca y Drive ID canónicos.
- CI de PR #2002: PowerShell syntax, documentation quality y backend offline quality gates — SUCCESS.
- El inventario físico más reciente mantiene pendiente `03_Cierres_Z_Diarios/2027/01`. No se ejecutó `Apply` ni se hicieron escrituras SharePoint en esta fase.

### Reconciliación de las fases propuestas en la directiva adjunta

La secuencia de cuatro micro-PRs se adopta como pauta de entrega, no como autorización para reconstruir el antiguo circuito RAW:

1. **Fase 1 — COMPLETADA:** rutas y aprovisionamiento/documentación, PR #2002.
2. **Fase 2 — PENDIENTE DE DISEÑO:** ampliar/ajustar el resolver existente `rawSharePointRouting.js` y sus tests. No sustituir su API vigente ni introducir nombres/rutas incompatibles.
3. **Fase 3 — NO IMPLEMENTAR EN LOS TÉRMINOS PROPUESTOS:** no crear `rawSourceDispatch.js` ni una cola/outbox paralela. `RegistroIntegracion` conserva su contrato C3 metadata-only; cualquier cursor/puntero incremental requiere primero inspección de su esquema real, índices, política append-only e idempotencia. No asumir que `getItem`/`insertItem` ni IDs `INT_PTR_*` son compatibles.
4. **Fase 4 — PARCIALMENTE IMPLEMENTADA:** la política Graph de reintentos ya existe en `sharePointGraphRetry.js`, incluida gestión de 429/Retry-After y 5xx. Antes de cambiarla, añadir/contrastar pruebas de contrato y evitar duplicar interceptores. El preflight App-Only valida Client ID canónico, `appid/azp`, `roles: ["Sites.Selected"]`, scopes vacíos y GET del root; la aceptación Wix Runtime continúa pendiente.

**Límites inalterados:** `RawSourceOutbox` permanece eliminada; Wix CMS original sigue siendo SSOT; SharePoint solo recibe copias; Power Automate no es writer; no se habilitan cron, sync, AEAT ni producción. **RELEASE: NO-GO** hasta completar aceptación Runtime/E2E y gates restantes.
