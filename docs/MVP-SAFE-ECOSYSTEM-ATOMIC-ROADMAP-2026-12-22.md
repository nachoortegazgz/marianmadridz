# Plan maestro de cierre del ecosistema Marian Madrid — MVP seguro

> **Estado y orden de ejecución supersedidos:** este documento conserva el detalle y las decisiones del corte original, pero sus estados de tareas, SHA, PR y prioridades no son actuales. No ejecutar su secuencia sin reconciliarla con [STATE-NOW](STATE-NOW.md) y [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md). La documentación histórica se conserva para no perder el razonamiento ni la evidencia.


**Corte de inspección:** 2026-12-22  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Base inspeccionada:** `main` · `ac389cb15e7cc0a46cbe0c64b2b02e9000f364eb`  
**Plataforma:** Wix Editor clásico + Velo + JavaScript SDK V2  
**Sitio:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Estado:** **NO-GO**. Documento de planificación; no habilita publicación, cobros, notificaciones, escritores fiscales, jobs nuevos ni escrituras en tenants.

> Este plan separa hechos observados, trabajo pendiente y decisiones que debe validar la propietaria/asesoría. “100 % legal” no es una propiedad que pueda certificar una auditoría de código: la salida exige cumplimiento demostrable del alcance aplicable, revisión fiscal/laboral/privacidad y aceptación de la propietaria. Ninguna suite offline o capa SharePoint sustituye esas validaciones.

## 1. Dictamen ejecutivo

El ecosistema tiene una base funcional amplia: frontend Wix, cinco HTML Components relevantes, WebMethods backend, SDK V2 para Bookings/eCommerce/CRM/Stores, 45 colecciones CMS inventariadas, un TPV propio con ledger físico y proyección de caja, sagas de reservas, políticas CMS, pruebas offline y varios jobs de reconciliación.

No está en estado de despliegue MVP seguro. Los bloqueos principales son:

1. **Wix sigue en Draft** en la última lectura tenant documentada. El SHA GitHub no demuestra qué versión Velo está en Preview o Published.
2. **Wix Apps y sus colecciones no quedan aisladas por el Sandbox CMS nativo.** El aislamiento de las 16 colecciones NATIVE no cubre los 29 conjuntos WIX_APP del inventario de esquema ni operaciones Bookings/Orders/Payments. Hay siete automatizaciones PREINSTALLED ACTIVE documentadas; no se ha certificado su efecto ni su contención.
3. **TPV tiene arquitectura y pruebas offline sustanciales, pero no E2E Runtime completo** de venta, pago secuencial, devolución, conciliación, cierre y siguiente apertura. Tarjeta/Bizum son medios externos; la TPV no acredita captura de tarjeta presente.
4. **Cierre Z v3 se guarda como evento lógico dentro de `MovimientosCaja` y actualiza `CajaActual`.** `HistoricoCierresZ` es legado. No hay evidencia de cierre diario automático a las 23:30. El cierre depende de recuento humano y segundo recuento cuando procede.
5. **Contabilidad:** no existe writer activo de asientos. `accountingLedger.js` se retiró en PR #2098 al no tener caller; no se ha aprobado mapeo PGC ni conciliación completa venta→pago→movimiento→asiento→libro fiscal.
6. **Laboral:** `RegistrosHorariosStaff` tiene writer, pero `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false` y `ADJUSTMENTS_ENABLED=false`; el contrato de registro diario completo y la prueba Runtime faltan.
7. **Fiscalidad:** los escritores AEAT/TPV fiscal y comunicación externa están cerrados; el entorno permite solo `TEST_EXTERNAL`. No existe evidencia de declaración responsable/certificación del software fiscal ni de aceptación del régimen tributario real.
8. **Capa externa:** `sharePointSync.js` implementa el writer incremental Wix→Graph y `exportCore.js` el paquete C3. El código usa biblioteca/rutas canónicas, create-only y read-back SHA-256; la aceptación de permisos app-only por ruta, upload real y Runtime E2E siguen pendientes. `RawSourceOutbox` y el dispatcher duplicado están retirados; Wix CMS continúa como SSOT.
9. **Documentación:** `STATE-NOW.md`, `RELEASE-READINESS.md`, `DEPLOYMENT-PENDING-CHECKLIST.md` y varios dossiers fechados contienen snapshots de fechas/SHA diferentes. Deben reconciliarse con la lectura actual, no copiar sus checks como estado presente.

## 2. Mapa del ecosistema y autoridad de datos

### 2.1 Plataforma Wix y Wix Apps

| Dominio | Sistema autoritativo | Uso del código propio | Riesgo/gate |
|---|---|---|---|
| Sitio, páginas y CMS propio | Wix Editor/Velo + CMS | páginas, WebMethods, hooks, colecciones propias | Draft/Published, permisos por colección, Sandbox |
| Reservas | Wix Bookings V2 | saga F1/F2, validación de huecos/recursos, locks, compensación y proyección | no duplicar Bookings; verificar estados, checkout, notificaciones y reconciliación Runtime |
| Pedidos y pagos | Wix eCommerce Orders/Order Transactions; proveedor de pagos cuando aplica | TPV crea/consulta pedidos y registra pagos offline por transacciones | pedido, autorización, captura, liquidación y ledger son hechos diferentes |
| Catálogo e inventario | Wix Stores/Catalog V3 e Inventory | TPV consulta catálogo/precios y relaciona ventas | validar decremento/reserva/reposición y devoluciones con inventario |
| Contactos | Wix CRM Contacts V5 | resolver contacto y vincular reserva/pedido | minimización, ownership, deduplicación y derechos RGPD |
| Miembros y staff | Wix Members + Bookings Staff/roles | autenticación y guards server-side | no confiar en ocultar botones ni en `Permissions.Anyone` |
| Planes/suscripciones | Wix Pricing Plans/Apps instaladas si están en uso | páginas de cuenta y conectores | revisar dependencias y automatizaciones antes de publicar |
| Wix Automations | Automatizaciones de sitio y preinstaladas | efectos secundarios potenciales | inventario y matriz de efectos; no disparar QA con efectos externos sin contención |

El manifiesto npm confirma dependencias `@wix/bookings`, `@wix/crm`, `@wix/data`, `@wix/ecom`, `@wix/essentials`, `@wix/members`, `@wix/sdk`, `@wix/secrets`, `@wix/site-location`, `@wix/site-pricing-plans`, `@wix/site-window` y `@wix/stores`. Esto prueba dependencias de código, no que cada aplicación esté instalada/configurada/activa en el tenant. El inventario tenant de 109 instancias de Apps documentado el 06-12 es histórico y debe repetirse.

### 2.2 CMS propio

El inventario live/documental más reciente disponible registra **45 colecciones y 1.230 campos**: 16 NATIVE/756 campos y 29 WIX_APP/474 campos. La auditoría Sandbox/Live del 22-12 observó 16 colecciones propias NATIVE con 140 items LIVE y 148 SANDBOX en el momento de la lectura; no inspeccionó valores completos y no acredita que el interruptor Sandbox esté actualmente activo.

Colecciones propias de mayor impacto:

| Colección | Papel correcto | Fuente/consumidor |
|---|---|---|
| `ServiciosCatalogo`, `ComplementosCatalogo`, `MapaStaff` | configuración de oferta, complementos y relación de personal | backend de disponibilidad/reservas y TPV; reconciliar con servicios/recursos Bookings |
| `CitasF2` | proyección operativa reconciliable de reservas nativas | producida por saga/eventos; nunca reemplaza Bookings V2 |
| `TransaccionesTPV` | intención/registro comercial de venta y relación con pedido | TPV; actualizaciones limitadas a estados pendientes |
| `MovimientosCaja` | ledger físico append-only de pagos, movimientos, devoluciones, tickets X/Z y auditoría económica según discriminador lógico | repositorio TPV; cadena/hash/idempotencia |
| `CajaActual` | snapshot/singleton de sesión y saldos proyectados | se deriva de eventos; no es ledger ni fuente contable |
| `HistoricoCierresZ` | estructura histórica/legada | no usar como writer del Z v3 |
| `LibroAsientosContablesDetalle` | destino append-only de líneas contables | primitive writer; caller y reglas contables no acreditados |
| `RegistrosHorariosStaff` | registro laboral | writer deshabilitado; esquema y registro diario deben completarse |
| `ConfigRegistroJornada` | configuración laboral | no es el registro horario |
| `ControlOperativo` | locks, claims, idempotencia, alertas y recuperación | coordinación de procesos; no convertirlo en ledger |
| `RegistroIntegracion` | registro técnico de integración legado | revisar propósito frente a arquitectura externa vigente |
| `RawSourceOutbox` | colección existente del diseño RAW anterior | no crear ni alimentar como segundo ledger; retirada requiere PR con consumidores y datos auditados |
| `AeatFiscalLedger`, `AeatFiscalOutbox` | estructuras fiscales separadas existentes | escritores cerrados; no reemplazar ni habilitar sin gate fiscal |

**Regla de persistencia:** pedido, reserva, venta, pago, movimiento de caja, devolución, factura, asiento y cierre son hechos diferentes. No inferir uno de otro ni sobrescribir el original para corregirlo. Usar IDs, timestamps, correlación, idempotencia, versión de esquema y eventos rectificativos.

### 2.3 Backend

Módulos de dominio presentes:
- Reservas: `booking/bookingSaga.js`, `bookingCore.js`, `events.js`, `reservas.web.js`, `citasManager.web.js`, `crons.js`.
- TPV/caja: `tpv/*.web.js`, `tpvRepository.js`, `tpvCierresCore.js`, `tpvSalePreparationCore.js`, `tpvRefundCore.js`.
- Acceso/datos: `security.js`, `security.web.js`, `dataAccess.js`, `dataAccessPolicy.js`, hooks y mantenimiento CMS.
- Fiscal: `aeat*.js`, `fiscal*.js`, gateway/validator externos y colecciones AEAT.
- Laboral: `horario.web.js`, `ConfigRegistroJornada`, `RegistrosHorariosStaff`.
- Contabilidad: sin writer activo; `accountingLedger.js` se retiró en PR #2098 por cero callers de negocio. `LibroAsientosContablesDetalle` y sus hooks CMS permanecen; no hay posting PGC automático.
- Externo: `exports/sharePointGraph.js`, export service, RAW writer/outbox/recovery y routing.

El DAL usa `@wix/data` Items elevados mediante `auth.elevate` y políticas por colección; no se debe introducir `wixData`, `suppressAuth` ni elevación genérica. Los guards TPV se ejecutan en servidor: los WebMethods pueden declarar `Permissions.Anyone` como permiso de transporte, pero exigen `requireTpvStaffCollaboratorAccess()`; operaciones manager-only añaden `requireTpvMarianManager()`. La prueba Runtime Member/no-Staff sigue pendiente.

### 2.4 Frontend

Hay páginas Velo para catálogo, servicio, reservas, checkout/confirmación, área de miembro, TPV y Zona Marian, además de cinco HTML Components (`#html1.txt`, `#html2.txt`, `#htmlAdmin.txt`, `#htmlTPV.txt`, `#htmlWidgetCustomService.txt`) y puentes públicos `widgetBridge.js`/`tpvPageController.js`.

Los componentes HTML tienen protocolo de mensajes con origin, nonce, bridgeId, version y correlación; no asumir que todos comparten la misma política ni que una validación de frontend protege el backend. La auditoría debe verificar los cinco archivos, origen exacto en Preview/Published, source del iframe, tamaños/tipos de mensaje, expiración/replay, timeout y DOM seguro. El estado de la interfaz nunca es autoridad de precio, permisos, disponibilidad, impuestos o pago.

### 2.5 M365 / SharePoint / Microsoft Graph / Power Automate

Biblioteca canónica: `MarianMadrid_RegistroFiscal`, sitio `/sites/MarianMadridCumplimiento`, ocho raíces funcionales documentadas (01–08). La existencia física de carpetas no acredita por sí sola ACL, retención, versionado ni acceso app-only efectivo.

**Arquitectura vinculante:** Wix es SSOT; las operaciones se persisten primero en sus colecciones autoritativas. El único writer operativo de archivos hacia SharePoint es **backend Wix → Microsoft Graph v1.0**, autenticado con Entra ID app-only y secretos en Wix Secrets Manager. Graph es el transporte real de enlace Wix–SharePoint; Power Automate no sustituye ni intermedia ese writer. SharePoint conserva copias documentales y derivados aprobados, sin write-back transaccional a Wix.

**Estado real del código y brechas pendientes (revisión main @ `d2b9a592d82fa395d77ddf4fd005fb9e35108ba3`):**
- El writer Graph C3 (`sharePointGraph.js`, `exportCore.js`, `integrationOutbox.js`) está habilitado en código. `BUSINESS_ARCHIVE` exige procedencia `INTERNAL` e integridad verificable; excluye marcadores QA y falla cerrado ante filas ambiguas. El manifest mantiene `ACCOUNTING_REVIEW_DRAFT` / `INTERNAL_DRAFT_ONLY`; AEAT conserva sus flags independientes. Runtime Graph/ACL/upload/read-back sigue pendiente.
- **El exportador general ya existe en código:** `sharePointSync.js::runSharePointSync`, con diez dominios (bookings, orders, payments, refunds, tpv, cash, closures, invoices, labor, inventory), lectura Wix paginada, ventana incremental con overlap/safety lag, lock `ControlOperativo`, cursor CAS, presupuesto temporal y writer Graph create-only/read-back mediante `uploadAndVerifyCanonicalArtifact`.
- **La ruta de ejecución general está habilitada en código:** PR #2074 retiró la bandera global y `syncSharePointRegistryJob` invoca el runner incremental cada hora. `runSharePointSyncDryRun` sigue siendo Admin-only y read-only. La ejecución Wix Runtime, el grant Graph app-only `write`, upload/read-back SHA-256 y conciliación E2E siguen NOT RUN; las proyecciones con campos restringidos continúan fallando cerradas.
- **Privacidad del writer Graph — corregida en código:** `buildArtifact` ya no incluye `rawPayload`; los dominios de negocio emiten solo metadatos técnicos con referencia SHA-256 opaca, sin campos de cliente ni payloads. El dominio `qaAnnotations` proyecta únicamente campos sintéticos allowlisted desde `QAE2ESimulaciones`. C3 permite archivo de negocio verificado en SharePoint como borrador interno; no habilita remisión AEAT ni posting PGC.
- Las pruebas offline de `sharePointSync.test.mjs` cubren paginación, idempotencia, CAS, dry-run, límites y fallos con adaptadores. No prueban el tenant ni el Graph upload/read-back desde Wix Runtime. El preflight app-only documentado el 22-12 acredita OAuth `Sites.Selected` y GET de raíz/drive con cero escrituras, no permisos efectivos completos por ruta ni E2E.
- Excel sigue pendiente: no hay XLSX legal aprobado ni mapping campo→columna aceptado. Debe generarse como artefacto backend reproducible y subirse como binario Graph; no delegar escritura a Power Automate.
- Power Automate queda limitado a observación de metadatos, alertas y conciliación auxiliar de manifests ya exportados. No extrae datos Wix, no es writer de archivos, no reintenta Graph ni escribe CMS.

La especificación rectora es [WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md). Los diseños `POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md` y `POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md` están retirados/supersedidos para captura RAW y escritura de archivos; conservarlos solo como evidencia histórica.

## 3. Estado objetivo del MVP

El MVP no es “todas las funciones del repositorio activadas”. Es un subconjunto aprobado, seguro y observable:
1. Web pública: catálogo y reservas con servicios/precios/disponibilidad consistentes con Bookings.
2. Reservas simples y duales correctas, con F1 visible/comercializable y F2 interna no reservable por cliente, mismo recurso y comienzo `F1.end + exposiciónDuracion`.
3. TPV staff: venta de producto/servicio, efectivo, pagos externos de tarjeta/Bizum registrados como externos, pagos mixtos secuenciales, devolución en efectivo, movimientos, arqueo X, cierre Z e histórico. No simular captura externa.
4. Seguridad: staff/propietaria autenticados, autorización en backend, no exposición de CMS/secretos/PII, logs seguros.
5. Fiscal: facturación y SIF resueltos mediante software/proveedor cuya conformidad y declaración responsable se acrediten; código AEAT propio permanece TEST_EXTERNAL hasta aceptación separada. Si no hay solución fiscal aprobada, no vender/emitir documentos desde el circuito no validado.
6. Laboral: registro diario de inicio y finalización de cada persona trabajadora, correcciones auditables y conservación/acceso conforme a ley; no abrir fichaje hasta que el flujo sea completo.
7. Operación: conciliación, recuperación, backup/export y soporte con evidencias.
8. Capa SharePoint: puede avanzar en tren independiente; no sustituye los anteriores ni es condición para activar ventas si no se ha aprobado formalmente como alcance de release.

## 4. Fases y tareas atómicas

Cada tarea debe convertirse en una micro-PR de 1–3 archivos funcionales (o una unidad documental), una causa raíz, una suite focalizada y criterios PASS/FAIL. PRs independientes cuando no compartan contratos; nunca agrupar dominios solo para reducir número de PRs.

### F0 — Baseline verificable y gobierno

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F0-01 | P0 | Registrar SHA main, PR/issues abiertas, checks, workflows habilitados y cambios desde último estado | STATE-NOW apunta al HEAD real y cada PASS identifica SHA exacto |
| F0-02 | P0 | Reconciliar `AGENTE.md`, `AI-CONTEXT`, `INDEX`, `STATE-NOW`, `RELEASE-READINESS`, checklist y plan maestro | una fuente vigente por estado; snapshots antiguos etiquetados |
| F0-03 | P0 | Inventariar workflows CI y comprobar que existe secret scanning/SCA activo | controles activos documentados; SKIPPED no se llama PASS |
| F0-04 | P1 | Crear matriz de evidencia por dominio código→test→CI→Runtime→tenant→E2E→despliegue | cada afirmación tiene nivel, SHA/entorno y propietario de aceptación |

### F1 — Requisitos empresariales, fiscales y legales

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F1-01 | P0 | Obtener 036/037 vigente, epígrafe IAE, domicilio fiscal y obligaciones censales | modalidad/obligaciones firmadas por asesoría; no usar hipótesis |
| F1-02 | P0 | Determinar IRPF: estimación directa normal/simplificada o módulos, exclusiones y libros | matriz fiscal aprobada y versionada |
| F1-03 | P0 | Determinar IVA: régimen, tipo aplicable por servicio/producto, prorrata/recargo/criterio de caja y periodicidad | reglas parametrizadas con aprobación de gestoría |
| F1-04 | P0 | Decidir elegibilidad/opción para régimen anual IVA creado por RDL 43/2026 | verificar volumen y exclusiones; opción censal documentada si procede |
| F1-05 | P0 | Determinar SII, factura electrónica B2B, obligaciones de expedición y facturas simplificadas | árbol de decisión fiscal aprobado |
| F1-06 | P0 | Identificar SIF real que expide cada factura/ticket y obtener declaración responsable/versiones | fabricante, producto, versión, modalidad y cobertura documentados |
| F1-07 | P0 | Definir series, numeración, rectificativas, anulaciones, abonos y conservación | matriz de documentos aprobada |
| F1-08 | P0 | Identificar convenio colectivo de peluquería aplicable en Zaragoza, contratos, calendarios y descansos | asesoría laboral valida reglas y calendario |
| F1-09 | P0 | Actualizar registro de actividades de tratamiento, base jurídica, avisos, encargados, retención y derechos | expediente RGPD/LOPDGDD revisado; no usar consentimiento genérico como base universal |
| F1-10 | P1 | Definir política de retención por clase documental/dato y bloqueo legal | calendario de conservación y borrado aprobado |

**Nota legal importante:** el RDL 43/2026 (BOE-A-2026-24701) modificó la fecha de adaptación de usuarios al RRSIF vinculándola al plazo de 24 meses del RD 238/2026 desde la entrada en vigor de la orden ministerial de desarrollo de la solución pública B2B; no debe mantenerse sin revisión una fecha fija anterior como 06-10-2028. El nuevo régimen anual de IVA de 2027 no es automático: exige persona física/entidad elegible, volumen no superior a 85.000 EUR y opción censal, y excluye supuestos legales, entre ellos régimen simplificado. No asumir que Marian cumple requisitos. La Ley 18/2022/RD 238/2026 de factura electrónica B2B es distinta del RRSIF/Veri*Factu.

### F2 — Wix tenant, Apps, entornos y automatizaciones

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F2-01 | P0 | Leer GetSiteContext y confirmar Draft/Published, editor, Velo y versión desplegada | evidencia tenant actual, no deducida de GitHub |
| F2-02 | P0 | Inventariar Apps instaladas con IDs, estado, versión, permisos y colecciones | inventario tenant actual completo; separar histórico 109 apps |
| F2-03 | P0 | Inventariar automatizaciones, triggers, acciones, destinatarios y estado | matriz de efectos; identificar siete ACTIVE PREINSTALLED documentadas |
| F2-04 | P0 | Determinar Sandbox toggle en Advanced Settings y probar lectura Preview | estado del interruptor atestiguado; lectura comparativa por colección |
| F2-05 | P0 | Clasificar cada prueba por colección NATIVE vs WIX_APP | plan de QA evita escribir en Wix App collections compartidas con LIVE |
| F2-06 | P0 | Validar routing/checkout/URLs de retorno reales y páginas publicadas | navegación completa en Preview/Published con evidencia |
| F2-07 | P1 | Revisar permisos/licencias de Wix Automations, jobs y webhooks | no activar tareas cuyo efecto no se haya clasificado |

### F3 — CMS, esquema, contratos y seguridad de datos

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F3-01 | P0 | Releer 45 colecciones y 1.230 campos desde tenant; detectar drift frente a JSON | diff de IDs/revisión/tipos/permisos completo |
| F3-02 | P0 | Completar mapping de productores/consumidores para cada campo NATIVE usado | ruta de lectura/escritura probada, no solo coincidencia textual |
| F3-03 | P0 | Revisar subesquemas arrays/objects (líneas TPV, pagos, contacto, desglose, jornada) | contrato versionado y tests de validación |
| F3-04 | P0 | Crear matriz colección×operación×identidad×entorno | READ/INSERT/UPDATE/REMOVE con privilegios mínimos |
| F3-05 | P0 | Validar hooks y policies append-only/rectificación en cada colección ledger | mutación/borrado denegado en pruebas y Runtime |
| F3-06 | P0 | Verificar índices únicos/compuestos requeridos por IDs e idempotencia | lectura de índices tenant; colisiones/replay probados |
| F3-07 | P0 | Revisar PII y minimizar datos en CMS/logs/export | no exportar perfiles completos ni datos innecesarios |
| F3-08 | P1 | Documentar esquema canónico y migraciones reversibles | migración probada en Sandbox y plan de rollback |

### F4 — Identidad, autorización y ciberseguridad

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F4-01 | P0 | Matriz de roles: visitante, miembro, staff, propietaria, soporte y app identity | cada acción mapea a una capacidad concreta |
| F4-02 | P0 | Probar WebMethods públicos con no autenticado, miembro no staff y staff | denegación server-side correcta; sin filtrado de datos |
| F4-03 | P0 | Probar staff vs manager en operaciones TPV, cierre Z y migraciones | acceso mínimo; no duplicar controles contradictorios |
| F4-04 | P0 | Revisar todos los usos de `auth.elevate` y operaciones DAL | elevación por función concreta, colección y finalidad |
| F4-05 | P0 | Revisar secretos, rotación, scopes Graph y ausencia de tokens en logs | permisos mínimos; escaneo activo y PASS |
| F4-06 | P0 | Probar HTML postMessage: origin exacto, source, nonce, bridgeId, version, replay y tamaño | mensajes inválidos/repetidos rechazados |
| F4-07 | P0 | Revisar XSS/DOM, inputs, DTO allowlist, rate limits y errores | no interpolar HTML no confiable; errores no revelan PII |
| F4-08 | P1 | Establecer backup/restore, break-glass y respuesta a incidentes | restore probado y acceso de emergencia controlado |

### F5 — Reservas Bookings V2 y saga dual

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F5-01 | P0 | Reconciliar servicios, duraciones, exposición, recursos y reglas entre Bookings y `ServiciosCatalogo` | no hay diferencias de disponibilidad/precio sin resolución |
| F5-02 | P0 | Verificar flujo SIMPLE: disponibilidad→checkout→Bookings→confirmación→lectura posterior | reserva nativa correcta y ownership validado |
| F5-03 | P0 | Verificar F1 dual visible/pagada y F2 oculta/no reservable por cliente | solo F1 comercializable; F2 interna OFFLINE/no notifica |
| F5-04 | P0 | Verificar regla de F2: mismo recurso, inicio exacto `F1.end + exposiciónDuracion` | pruebas de límites, DST, duración y recursos |
| F5-05 | P0 | Probar locks, heartbeat, timeout, resultado incierto y compensación | ninguna doble reserva; incertidumbre recuperable |
| F5-06 | P0 | Probar cancelación y reprogramación simple/dual | ambas reservas nativas y proyección coherentes; sin cancelar sibling prematuramente |
| F5-07 | P0 | Conciliar estados nativos con `CitasF2` y estados de pago | proyección reparable, nunca autoridad financiera |
| F5-08 | P0 | Validar Cart V2 online, offline y retorno de pago real de prueba | order/booking/pago correlacionados; no activar pagos reales |
| F5-09 | P0 | Contener notificaciones/recordatorios y revisar automatizaciones | solo F1 notifica tras autorización; F2 nunca |
| F5-10 | P1 | Prueba de carga de disponibilidad, límites y rate limiting | tiempos/error bajo carga aceptados |

### F6 — TPV, pedidos, pagos, inventario y devoluciones

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F6-01 | P0 | Cerrar contrato de venta: líneas, cantidades, precios, impuestos, descuentos, moneda y redondeos | payload canónico completo y versionado |
| F6-02 | P0 | Probar preparación de venta contra catálogo/precios vigentes | servidor recalcula; no acepta total del navegador |
| F6-03 | P0 | Probar creación/lectura de un pedido Wix por venta | una venta→un pedido; idempotencia y read-back |
| F6-04 | P0 | Probar efectivo: cobro, cambio, movimiento, pedido y ledger | suma exacta en minor units y sin doble contabilización |
| F6-05 | P0 | Probar tarjeta externa y Bizum externo como confirmación manual/documentada | no fingir captura/settlement de proveedor |
| F6-06 | P0 | Probar pagos mixtos secuenciales en el mismo pedido | cada parcial tiene intent, payment, movement e idempotencia |
| F6-07 | P0 | Resolver fallos entre Order Transaction, movimiento y proyección | saga/recovery sin “éxito” parcial silencioso |
| F6-08 | P0 | Probar stock: reserva/decremento, cancelación y devolución | cantidad no negativa y reconciliación Inventory API |
| F6-09 | P0 | Probar devolución efectivo y rectificación de pago | original intacto, nuevo evento relacionado y autorización |
| F6-10 | P0 | Probar tickets, numeración, copia, reimpresión y vínculo a venta | original recuperable, no se reescribe |
| F6-11 | P1 | Probar descuentos y servicios con precio variable solo si se aprueban reglas | cálculo backend con roles y base/IVA recalculados |
| F6-12 | P1 | Probar offline/reanudación y recuperación de operación incierta | no duplicar pedido/cobro al reconectar |

### F7 — Caja, arqueo X y cierre Z

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F7-01 | P0 | Validar apertura con fondo de referencia 300 EUR y sesión única | no abrir segunda sesión ni duplicar saldo |
| F7-02 | P0 | Validar ledger físico en `MovimientosCaja` y proyección `CajaActual` | cada evento se aplica una sola vez; CajaActual reconstruible |
| F7-03 | P0 | Validar que `CajaActual` nunca se use como ledger/fuente contable | tests de reconciliación contra movimientos |
| F7-04 | P0 | Validar Ticket X como lectura no destructiva | no cambia estado ni saldos |
| F7-05 | P0 | Validar cierre Z: ventas/devoluciones/pagos pendientes bloquean | no cerrar si existen inconsistencias |
| F7-06 | P0 | Validar primer recuento y segundo recuento; segundo recuento prevalece | diferencia y motivo quedan auditados |
| F7-07 | P0 | Validar cierre append-only, idempotencia y reintento | un único Z por sesión; reintento no duplica |
| F7-08 | P0 | Verificar conciliación posterior de caja y siguiente apertura | saldos y fondo cuadran con ledger |
| F7-09 | P1 | Diseñar aviso 23:30 Europe/Madrid y ventana [D-1 23:30, D 23:30) | DST correcto; no ejecutar cierre sin recuento/autorización |
| F7-10 | P1 | Probar incidencias tardías tras Z cerrado | corrección trazable/reapertura controlada, nunca reescritura silenciosa |

**Invariante:** `tpvCierres.web.js` es el único responsable del cierre Z. `HistoricoCierresZ` no se convierte en un segundo writer. El job 23:30 no existe como evidencia actual; solo podrá preparar/avisar hasta que el recuento autorizado se haya completado.

### F8 — Fiscalidad, facturación y SIF/Veri*Factu

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F8-01 | P0 | Identificar emisor real del ticket/factura y producto/version SIF | declaración responsable válida y alcance exacto |
| F8-02 | P0 | Determinar ámbito subjetivo/objetivo del RRSIF y modalidad VERI*FACTU o NO VERI*FACTU | dictamen fiscal escrito; no inferir por el QR |
| F8-03 | P0 | Verificar versión vigente de RD 1007/2023, Orden HAC/1177/2024 y modificaciones | especificación AEAT actual y tests oficiales |
| F8-04 | P0 | Completar secuencia, hash, registros alta/anulación, firma/eventos y conservación según modalidad | integridad y trazabilidad comprobadas |
| F8-05 | P0 | Validar QR oficial y leyendas solo para documentos sujetos | test vector contra especificación vigente; no copiar algoritmos obsoletos |
| F8-06 | P0 | Validar rectificativas, anulaciones y eventos posteriores | originales inmutables y trazabilidad legal |
| F8-07 | P0 | Validar remisión AEAT en TEST_EXTERNAL y respuesta/consulta/reintento | no usar producción; sin pérdida ni duplicado |
| F8-08 | P0 | Acreditar software/versión y responsable de la declaración responsable | expediente completo por versión |
| F8-09 | P0 | Aprobar gate separado para producción fiscal | autorización de propietaria + gestoría + pruebas completas |
| F8-10 | P1 | Integrar factura electrónica B2B según RD 238/2026 y orden de desarrollo cuando sea exigible | compatibilidad de formatos/interoperabilidad y calendario vigente |

No habilitar `AEAT_TPV_FISCAL_WRITES_ENABLED`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED` ni `PRODUCTION_APPROVED` en esta fase. El plazo RRSIF fue modificado por RDL 43/2026 y depende de la orden ministerial B2B; mantener el calendario legal como requisito versionado que se revisa, no como una fecha fija inventada.

### F9 — Contabilidad y libros fiscales

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F9-01 | P0 | Determinar obligación contable real de persona física y alcance de libros fiscales | dictamen de gestoría; distinguir libros fiscales de contabilidad mercantil |
| F9-02 | P0 | Diseñar matriz de hechos→libros: ventas/ingresos, compras/gastos, inversión, IVA y rectificaciones | cada campo/columna aprobado |
| F9-03 | P0 | Aprobar catálogo de cuentas y política de asientos si se necesita contabilidad por partida doble | gestoría valida cuentas, debe/haber y periodificación |
| F9-04 | Cerrado por retirada | No hay writer ni caller de negocio; `accountingLedger.js` se eliminó en PR #2098. Reabrir solo con mapeo PGC aprobado y consumidor real |
| F9-05 | P0 | Conectar un dominio cada vez con claves idempotentes y read-back | no duplicidad, asiento balanceado y conciliación |
| F9-06 | P0 | Conciliar ventas/pagos/devoluciones/caja/facturas con libros | diferencias explicadas y trazables |
| F9-07 | P1 | Generar exportaciones de gestoría y cierres mensuales/trimestrales | fichero reproducible y aprobado |

### F10 — Registro horario y laboral

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F10-01 | P0 | Aprobar política laboral, convenio, calendario y personas trabajadoras | matriz laboral validada |
| F10-02 | P0 | Definir registro diario de inicio y finalización por trabajador | campos, zona horaria, origen, actor y dispositivo |
| F10-03 | P0 | Implementar transición fichar entrada/salida con idempotencia por persona/día | no duplicar ni aceptar secuencias inválidas |
| F10-04 | P0 | Implementar pausa/ausencia si convenio/política lo exige | cómputo y justificación correctos |
| F10-05 | P0 | Implementar rectificación con motivo, autor, fecha y registro original | original preservado; pista de auditoría |
| F10-06 | P0 | Habilitar writer solo tras autorización y prueba Runtime | no abrir flag antes de aceptación |
| F10-07 | P0 | Implementar export/consulta de registros por trabajador y autoridad | acceso limitado y disponibilidad |
| F10-08 | P0 | Retención de cuatro años y proceso de bloqueo legal | no borrado prematuro; minimización posterior |
| F10-09 | P1 | Conciliar horas, turnos y nómina con asesoría | informe de discrepancias |

### F11 — Frontend, accesibilidad y experiencia operativa

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F11-01 | P1 | Inventariar páginas Velo, HTML Components, datasets, dynamic pages y owners | cada UI tiene backend/capacidad responsable |
| F11-02 | P0 | Revisar los cinco HTML Components y sus protocolos por separado | origen/source/nonce/correlation/version validados |
| F11-03 | P0 | Revisar confirmación, checkout, errores inciertos y prevención de doble submit | usuario ve estado real y puede recuperar |
| F11-04 | P1 | Validar móvil, teclado, lectores de pantalla, foco y contraste | pruebas WCAG aplicables y checklist |
| F11-05 | P1 | Eliminar mensajes que prometan cobro/reserva/factura no confirmados | UI coincide con estado persistido |
| F11-06 | P1 | Smoke público read-only en Published | navegación/recursos sin escrituras ni efectos externos |

### F12 — Integración Wix → Microsoft Graph → SharePoint (tren separado)

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F12-01 | P0 | Mantener un contrato único Wix→Graph→SharePoint y marcar PA/RAW writer heredado como supersedido | contrato rector enlazado; sin segundo writer |
| F12-02 | P0 | Verificar retirada de RawSourceOutbox sin eliminar el worker incremental Graph ni el routing puro | cero consumidores del Outbox retirado; C3 y sync conservados por contratos separados |
| F12-03 | DONE-CODE | Eliminar `rawPayload` y proyectar solo metadatos opacos + anotaciones sintéticas allowlisted | offline tests PASS; sin PII/payloads en artefactos; Graph Runtime pendiente |
| F12-04 | OUT-OF-SCOPE | No exportar datos de negocio hasta aprobar un mapping específico; las anotaciones QA no contienen PII y se resetean antes de apertura | ningún campo de negocio exportado; retención/reset de QA pendiente de verificar |
| F12-05 | P0 | Verificar Graph app-only, `Sites.Selected`, grant y ACL por ruta | identidad Wix app-only y mínimo privilegio probados |
| F12-06 | P0 | Auditar y endurecer el worker incremental existente; no crear un segundo exportador | ocho dominios, lectura paginada y read-only dry-run con límites/errores demostrados |
| F12-07 | P0 | Validar create-only, idempotencia, lock, cursor CAS, late-arrival, replay y recuperación | offline + Runtime sin huecos, pérdida, sobrescritura ni duplicados |
| F12-08 | P0 | Verificar upload Graph y read-back SHA-256 desde Wix Runtime | itemId/eTag/tamaño/hash coincidentes en ruta canónica |
| F12-09 | P1 | Spike XLSX compatible con Velo y libros derivados reproducibles | SCA/compatibilidad PASS; mapping aprobado; no Excel Workbook API app-only |
| F12-10 | P1 | Limitar Power Automate a observación de metadatos, alertas y conciliación auxiliar | sin extracción Wix, writer de archivos, retry Graph ni write-back |
| F12-11 | P1 | Verificar ACL, herencia, versionado, retención, DLP y acceso separado a laboral/PII | mínimo privilegio probado por identidad y ruta |
| F12-12 | P1 | Probar completitud, recuperación, conciliación y restore documental | población elegible conciliada; excepciones y hashes explicados |

### F13 — Pruebas integradas y aceptación

| ID | Prioridad | Tarea atómica | Criterio PASS |
|---|---|---|---|
| F13-01 | P0 | Unit/contract Layer 1 para cada dominio | suites ejecutadas, no skips/mocks débiles |
| F13-02 | P0 | Integration offline Layer 2 con contratos reales y fallos/reintentos | no pérdida, duplicado ni éxito silencioso |
| F13-03 | P0 | CI completa en SHA final: backend, documentación, lint, SDK, SCA y secret scan | PASS de todos los controles obligatorios sobre el mismo SHA |
| F13-04 | P0 | Wix Preview Runtime read-only con identidad real | entorno, rol y versión registrados |
| F13-05 | P0 | QA sintético de CMS NATIVE con read-back | Sandbox verificado y Live sin cambios |
| F13-06 | P0 | Wix Apps Runtime: reservas/pedidos/pagos/automatizaciones con test account y contención | no se dispara efecto real; Wix App data no afecta clientes |
| F13-07 | P0 | E2E de reservas simples/duales | Bookings nativo + proyección y reconciliación |
| F13-08 | P0 | E2E TPV de venta, parciales, devolución, X/Z y siguiente apertura | conciliación completa por IDs |
| F13-09 | P0 | E2E fiscal TEST_EXTERNAL con evidencias oficiales | sin comunicación/producción no autorizada |
| F13-10 | P0 | E2E laboral de jornada completa | read-back, corrección, acceso y retención |
| F13-11 | P0 | E2E SharePoint Graph con app-only/read-back | archivo, checksum, permisos y manifest |
| F13-12 | P0 | Pruebas de recuperación ante timeout, caída, duplicado y concurrencia | recuperación determinista y auditada |
| F13-13 | P0 | Aceptación independiente de propietaria, gestoría y asesoría laboral/privacidad | acta de aceptación por dominio |
| F13-14 | P0 | Publicación/cutover con checklist y rollback, solo tras autorización | SHA publicado coincide con release aprobado y smoke post-deploy PASS |

## 5. Orden de ejecución recomendado

1. **Primero F0–F4:** fijar baseline, obligaciones reales, estado tenant, automatizaciones y seguridad. No empezar integraciones mientras el entorno de pruebas no sea seguro.
2. **Después F5–F7:** reservas, TPV y caja. Prioridad P0 por integridad económica y de agenda.
3. **En paralelo controlado F8–F10:** fiscal, contabilidad y laboral; los tres requieren decisiones de asesoría y no pueden cerrarse solo con código.
4. **F11:** frontend después de estabilizar contratos backend.
5. **F12:** capa externa en tren separado; limpiar legado antes de implementar el nuevo writer.
6. **F13:** integración E2E por dominios, aceptación y release.

### Micro-PR policy

- Una PR debe resolver una causa raíz o contrato, con objetivo observable.
- Tamaño preferido: 1–3 archivos funcionales o 1 documento; hasta 5 si el contrato exige cambios acoplados.
- Separar docs, tests, implementación y migración cuando puedan revisarse independientemente.
- PR Draft hasta que test focalizado, diff, enlaces y seguridad estén revisados.
- No usar un merge de docs como prueba de funcionalidad.
- Checks PASS solo si pertenecen al HEAD exacto; SKIPPED queda como pendiente.
- No merge, publicar ni activar sin aprobación del propietario y gates.
- Nunca borrar una colección, outbox, ledger, historial o automatización sin inventario de productores/consumidores, datos y valor probatorio.

## 6. Criterios globales de GO

El MVP solo puede pasar a GO cuando:
- todas las tareas P0 del alcance aprobado estén PASS;
- el estado real de Wix, Apps, Sandbox/Live, automatizaciones, roles, CMS y versión publicada esté leído;
- reserva, venta, pago, devolución, caja y Z hayan completado E2E con read-back y conciliación;
- el SIF/facturación aplicable esté identificado y aprobado documentalmente por asesoría/proveedor; los escritores propios sigan bloqueados si no existe esa aprobación;
- el registro laboral cumpla el artículo 34.9 ET y la política aplicable;
- privacidad, contratos de encargado, accesos, retención y minimización estén aprobados;
- no haya secretos expuestos ni controles de seguridad omitidos;
- rollback, backup, recuperación y observabilidad estén probados;
- la propietaria acepte el alcance y autorice explícitamente el cutover.

**NO-GO automático** si existe una venta o pago sin correlación, saldo que no reconcilia, cierre sin recuento válido, reserva dual inconsistente, Writer no idempotente, notificación no controlada, obligación fiscal sin SIF aprobado, fichaje incompleto o exposición indebida de datos.

## 7. Fuentes legales y técnicas rectoras

- [Real Decreto 1007/2023 — RRSIF](https://www.boe.es/eli/es/rd/2023/12/05/1007/con).
- [Orden HAC/1177/2024 — especificaciones SIF](https://www.boe.es/eli/es/o/2024/10/17/hac1177).
- [RDL 43/2026 — modificación de plazos RRSIF y régimen IVA anual](https://www.boe.es/eli/es/rdl/2026/11/24/43).
- [RD 238/2026 — factura electrónica B2B y calendario diferido a orden ministerial](https://www.boe.es/eli/es/rd/2026/03/25/238/con).
- [RD 1619/2012 — obligaciones de facturación](https://www.boe.es/eli/es/rd/2012/11/30/1619/con/20260331).
- [RD 1065/2007 — libros registro fiscales](https://www.boe.es/eli/es/rd/2007/07/27/1065/con).
- [Estatuto de los Trabajadores, artículo 34.9](https://www.boe.es/eli/es/rdlg/2015/10/23/2/con).
- [RGPD — Reglamento (UE) 2016/679](https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX%3A32016R0679).
- [LO 3/2018 — LOPDGDD](https://www.boe.es/eli/es/lo/2018/12/05/3/con).
- [Wix Velo / SDK documentation](https://dev.wix.com/docs).
- [Microsoft Graph v1.0 documentation](https://learn.microsoft.com/graph/overview).

Las fuentes se deben volver a consultar antes de cada implementación fiscal, laboral, de permisos o API. El calendario de factura electrónica B2B y el calendario RRSIF son obligaciones distintas. La documentación no acredita que Marian esté en estimación directa simplificada, IVA general, SII/no SII, régimen anual IVA ni que el software TPV actual sea un SIF conforme.


## Addendum de integración — 2026-12-22

La base documental de este plan fue inspeccionada antes de las integraciones #1520, #1521 y #1542. El estado operativo actual, commits, checks y bloqueos se mantiene en `docs/STATE-NOW.md`; este roadmap conserva su corte de inspección y no sustituye al estado vivo. Release sigue NO-GO y no habilita efectos externos.


## Addendum de reconciliación Wix–Graph–SharePoint — 2026-12-23

Este addendum corrige la sección 2.5 y F12 contra la arquitectura rectora `docs/architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md`. El estado del plan anterior sobre RAW/Outbox y PA como escritor queda supersedido.

- Baseline previa: `main` @ `d2b9a592d82fa395d77ddf4fd005fb9e35108ba3`, con PR #1633 fusionada. La revalidación de checks post-merge se registra en STATE-NOW.
- El worker general `sharePointSync.js` y el WebMethod Admin-only `runSharePointSyncDryRun` existen en código. Ocho dominios, lectura incremental, paginación, lock/CAS, dry-run, upload Graph y verificación de checksum están implementados en código; las suites offline usan adaptadores y no acreditan Runtime.
- El cron horario invoca el runner sin bandera global; el writer Graph sigue sujeto a las proyecciones allowlisted y a la verificación de artefactos. No se ha acreditado la ejecución desde Wix Runtime.
- Hallazgo crítico de privacidad: el artefacto actual conserva el registro completo en `rawPayload`, sin allowlist DTO por dominio. F12-03/F12-04 son P0 y bloquean la activación; no transmitir PII/ledger/laboral sin mapping y finalidad aprobados.
- Graph app-only preflight del 22-12: OAuth `Sites.Selected` y GET raíz/drive PASS, `writesPerformed=0`. Upload/read-back real desde Wix Runtime, ACL efectiva por ruta y E2E: NOT RUN.
- C3 SharePoint está habilitado en código para paquetes `BUSINESS_ARCHIVE` con procedencia `INTERNAL` e integridad verificada; los paquetes mantienen `INTERNAL_DRAFT_ONLY` y no habilitan remisión AEAT. No se han realizado escrituras Wix/SharePoint ni cambios de permisos/secretos. RELEASE permanece NO-GO.


### Reconciliación de seguridad Graph — 2026-12-23

- La bandera global fue retirada en PR #2074; el cron general está habilitado en código. La aceptación Runtime de Graph app-only permanece pendiente.
- `QA_ANNOTATIONS_SYNC_ENABLED=false` mantiene bloqueado `syncQaE2eAnnotationsToSharePoint`; solo queda disponible el preflight read-only owner-only.
- Ruta QA aislada: `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/{año}/{mes}`. No se crean carpetas automáticamente.
- Las pruebas offline cubren proyección, omisión de filas heredadas, no exposición de payload y cursor. La carpeta física, ACL efectiva, upload/read-back y Runtime siguen sin ejecutarse.


## Reconciliación F12 — 2026-12-23 (PR #1637 en curso)

- F12-03: DTO/allowlist implementado para worker general (metadata-only) y para anotaciones QA; CI pendiente.
- F12-04: minimización por diseño aplicada; los ocho dominios no exportan payload/PII. La anotación QA tiene esquema cerrado, evidencia escalar y naturaleza `SYNTHETIC_TEST`; finalidad y retención limitadas a pruebas, con biblioteca reset antes de apertura comercial.
- F12-05/F12-08: Graph app-only, ACL efectiva por carpeta y upload/read-back desde Wix Runtime siguen pendientes. No se habilita writer general.
- F12-06/F12-07: worker existente auditado; se conserva paginación, lock TTL, cursor CAS, overlap, safety lag, idempotencia y checksum read-back. No crear un segundo exporter.
- F12-09/F12-10/F12-11/F12-12 permanecen pendientes según sus criterios originales.
- QA annotation sync: manual owner-only, gate `QA_ANNOTATIONS_SYNC_ENABLED=false`, ruta `QA_Annotations`; no incluido en cron. No ejecutar hasta que preflight Wix Runtime confirme folder y ACL.
