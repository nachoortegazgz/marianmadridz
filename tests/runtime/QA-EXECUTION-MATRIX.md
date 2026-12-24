## Addendum propietario — simulacro TPV Published sin QAE2ESimulaciones (2026-12-24)

- El código específico QAE2ESimulaciones queda retirado; no usar la colección como evidencia activa. La colección física y sus filas históricas permanecen intactas.
- Destino de escritura: https://www.marianmadrid.es/tpv (Published LIVE). CMS y Wix Apps son compartidos; ?rc=test-site continúa read-only y no es aislamiento.
- Workflow manual: .github/workflows/wix-published-site-tpv-synthetic-e2e.yml. Solo se habilita tras integrarlo en la rama por defecto y exige una confirmación humana que cubre ventana reservada, cliente de prueba, escrituras sintéticas LIVE, automatizaciones/notificaciones contenidas y efectos externos aislados. Requiere secretos WIX_TPV_STORAGE_STATE_JSON y WIX_QA_CUSTOMER_NAME/EMAIL/PHONE; no se imprimen ni se exponen.
- Secuencia: abrir caja con referencia 300 EUR; ventas de efectivo, tarjeta y Bizum como pagos offline/manuales; pago parcial y replay idempotente; read-back de pedidos/pagos/ledger; devolución manual en efectivo registrada en Wix como refund externo de pago OFFLINE (Wix no mueve el efectivo ni llama a PSP); movimiento de caja; Ticket X; doble recuento Z; read-back final y conciliación.
- AEAT: cada venta pagada debe devolver aeatStatus=DEFERRED y aeatResult.code=AEAT_TPV_FISCAL_WRITES_DISABLED; se exige en cuatro ventas. AEAT_TPV_FISCAL_WRITES_ENABLED=false y AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false. Sin XML/remisión, PSP, capturas ni notificaciones.
- Evidencia JSON local/CI, sin PII. No borrar registros automáticamente ni cerrar sesiones que no haya creado el test.
- Estado de esta rama: código preparado, CI pendiente; Runtime E2E NOT RUN. El workflow no se ha despachado. No declarar PASS sin informe, read-back y conciliación.

---

## Refactor CMS — código ordinario sin modo Draft — 2026-12-24

- Retirados `CMS_DRAFT_MAINTENANCE_ENABLED`, `CMS_DRAFT_OWN_COLLECTIONS`, `cmsDraftMaintenancePolicy.js`, `cmsMaintenance.web.js`, los scopes durables y los métodos `adminDraft*`.
- `data.js` vuelve a ejecutar las validaciones normales en todos los hooks; eliminados los bypass de mantenimiento que saltaban validación/append-only. Las excepciones append-only, singleton CajaActual, histórico Z y aislamiento AEAT permanecen.
- `QAE2ESimulaciones` entra en la allowlist ordinaria de inserción; el writer usa `insertItem`. La limpieza usa una operación específica para anotaciones sintéticas con `testRunId`, marcador, naturaleza/entorno y read-back; no hay CRUD CMS genérico.
- Se mantiene el aislamiento AEAT: solo `TEST_EXTERNAL`, sin aprobación de producción, sin writers/remisiones externas y sin cambios a `aeat*.js` ni `services/aeat_validator/`.
- Estado de esta rama: cambios de código/documentación en PR; no desplegado ni sincronizado al Editor. CI y Runtime aún pendientes. No se ejecutaron escrituras CMS.

# Matriz de ejecución QA realista — Marian Madrid

## Addendum pre-E2E — 2026-12-24 · prevalece sobre snapshots anteriores

**HEAD main/funcional:** `32e247623b6b329c421432bc932efef7f2954dc3`. PR #1714 y #1717 añaden corrección de correlación MM_BOOK y corrección de diagnósticos de deployment; #1704/#1707/#1708/#1712/#1713/#1716 son merges documentales-only. Las PR funcionales previas #1691/#1692/#1699/#1703 también están integradas; sus CI exactos constan en `docs/STATE-NOW.md`.

- `RELEASE: NO-GO`; no publicar Wix ni ejecutar cobros reales.
- AEAT permanece sellada en `TEST_EXTERNAL`; no tocar `aeat*.js` ni `services/aeat_validator/`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`; cero `wix-data` directo, cero `suppressAuth`, cero secretos/PII en logs o commits.
- El CMS del Test Site es LIVE compartido con Published; `rc=test-site` no es aislamiento. No realizar escrituras E2E de negocio en este preflight. Una anotación sintética `QAE2ESimulaciones` fue insertada/read-back por Wix Data API (1 resultado exacto; colección total 11), pero esto no acredita el WebMethod Velo ni TPV Runtime. No repetir escrituras CMS hasta validar Runtime/permisos/aislamiento.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `QA_ANNOTATIONS_SYNC_ENABLED=false`. Cursores, uploads y notificaciones permanecen sin ejecutar.
- El propietario confirma `QA_Annotations/2026/12` y `QA_Annotations/2027/01` provisionadas; no se obtuvo read-back independiente en este corte.
- No crear `InvoiceOutbox` ni `tpvInvoiceV1Adapter`; F2 simplificada usa el ledger/ticket propio.
- El destino de paquetes `MarianMadrid_RegistroFiscal/05_Paquetes_Gestoria_Trimestral/2026/T4` no está provisionado en la biblioteca canónica según el preflight read-only; existe la ruta distinta `2026-T4`. No reutilizarla. Provisionar `2026/T4` antes de cualquier upload.
- Tras PR #1691, volver a pegar `#htmlTPV.txt` en Wix Editor. La validación está en GitHub; la versión del Editor no está acreditada.

### Secuencia de campaña Runtime

Destino exacto: https://www.marianmadrid.es/?rc=test-site

1. `bridge-smoke`.
2. Lecturas/auth con 5 perfiles y pruebas de aislamiento por `sessionId`.
3. Anotaciones `QAE2ESimulaciones` y operaciones sintéticas controladas, solo tras confirmar permisos, identidad y ausencia de efectos externos.
4. Concurrencia #525.
5. `runSharePointSyncDryRun` (read-only).

**Resultado actual:** CI offline PASS en los PR indicados; Wix Runtime E2E NOT RUN. El roundtrip Wix Data API de una anotación sintética es PASS limitado; no se deben etiquetar como PASS las pruebas del WebMethod Runtime, TPV, reservas, pagos ni SharePoint upload/read-back.

---

**Versión:** 2026-12-24  
**Autoridad:** `docs/QA-TESTING-POLICY.md` y autorización expresa del propietario.  
**Destino funcional único:** `https://www.marianmadrid.es/?rc=test-site` (Test Site del único sitio Marian Madrid).  
**Objetivo:** validar integralmente los flujos funcionales del único sitio QA accesible por dominio público, sin clientes reales ni actividad comercial, y sin construir una segunda lógica de negocio.

> Esta matriz es un plan de ejecución y aceptación, no evidencia de que los casos ya se hayan ejecutado. El runner E2E actual no cubre toda la matriz. Cada resultado debe llevar SHA, `testRunId`, IDs, trazas y nivel de evidencia.

## 1. Condiciones de entrada por sesión

| Control | Condición de entrada | Si falla |
|---|---|---|
| Destino | Verificar Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, URL y página TPV. El sitio es el QA oficial por directriz permanente del propietario. | Detener únicamente si Site ID o destino no coinciden. |
| Versión | Identificar SHA de GitHub y confirmar qué código está sincronizado/guardado en Wix Editor clásico. | No atribuir el resultado al SHA si no puede correlacionarse. |
| Pago | Comprobar modo test de Wix Payments/pasarela. Verificar que no puede cursarse un cargo/captura real. | No ejecutar ningún caso de pago. |
| Cliente | Resolver `WIX_QA_CUSTOMER_EMAIL` y `WIX_QA_CUSTOMER_PHONE` desde secretos sin imprimirlos. Usar únicamente la identidad QA autorizada para operaciones que requieren cliente. | Omitir los casos que requieren cliente; no sustituir la identidad. |
| Automatizaciones | Consultar en Wix Dashboard la lista actual de automatizaciones activas y revisar trigger, acción y destinatario efectivo. El recuento de ocho `PREINSTALLED` de la auditoría #520 es histórico y no está revalidado. Controlar también efectos nativos de Wix Apps. | No ejecutar los casos que puedan disparar una automatización no controlada. |
| Caja y datos | Read-only inicial de caja, sesión, reservas, pedidos, inventario y registros relacionados. No adoptar sesiones anteriores. | Conciliar o aislar la incidencia antes de iniciar. |
| Trazabilidad | Crear `testRunId`, SHA completo, `traceId` inicial, identidad/rol, fixture y timestamp Europe/Madrid. | No iniciar escrituras si no puede atribuirse la ejecución. |
| Concurrencia | Una sola batería escritora a la vez; locks e idempotencia activos. | No paralelizar sesiones de caja. |

Los gates `confirm_writes=YES`, `qa_site_confirmed=YES` y `external_effects_guarded=YES` son controles técnicos, no sustituyen autorización expresa. El propietario confirma que CMS Sandbox se ha eliminado, que las colecciones propias están en LIVE y que el sitio no tiene actividad comercial real; autoriza anotaciones sintéticas identificadas en CMS LIVE. Test Site comparte CMS con Published y Wix Apps (Bookings, Orders, Payments) permanecen en LIVE. No inferir aislamiento por URL. No existe colección QA genérica: no reutilizar `CitasF2` (proyección F1/F2), `ControlOperativo` (locks/webhooks/auditoría TPV), `RegistroIntegracion` (eventos técnicos append-only) ni ledgers operativos. El contrato `QAE2ESimulaciones` NATIVE/ADMIN/PRIVILEGED, con `qaMarker` canónico, sin PII y reset por `testRunId`, está definido en PR #1605; revisión/provisión/read-back pendientes. `QA_RECORD_MARKERS_ENABLED=false` permanece sin cambios.

## 2. Matriz funcional

| ID | Área | Escenario realista | Verificación obligatoria | Límite/estado |
|---|---|---|---|---|
| QA-001 | Acceso TPV nativo | Identidades `USER` y `MEMBER` autenticadas: colaborador Staff autorizado y usuario/miembro que no sea colaborador Staff. | Verificar por separado la visibilidad nativa de la página TPV y la autorización backend. Los WebMethods TPV declaran `Permissions.Anyone` como transporte y exigen `requireTpvStaffCollaboratorAccess()` directamente o mediante `resolveTpvContext()`; Cierre Z exige además `requireTpvMarianManager()`. | `USER`/`MEMBER` no Staff deben ser rechazados también en llamada directa al WebMethod. La visibilidad nativa de página no sustituye el guard backend. Preview Admin no acredita la prueba por identidad/rol. |
| QA-010 | Agenda simple | Consultar disponibilidad, reservar servicio/profesional, confirmar, consultar, reprogramar y cancelar. | Booking nativo + proyección `CitasF2`, mismo cliente, staff, servicio, estado, fechas y trazas; read-back. | Notificaciones solo tras auditar destinatario. |
| QA-011 | Agenda dual | Fase F1 → gap/exposición → F2 con el mismo profesional. | Dos fases relacionadas, duración/gap, slots liberados durante exposición, bloqueo de solapamientos, locks, idempotencia y atomicidad/recuperación. | No crear reserva F2 huérfana ni duplicar F1. Automatización Playwright dual end-to-end pendiente; los contratos offline no acreditan Runtime. |
| QA-012 | Agenda fallos | Doble envío, timeout incierto, cancelación/reprogramación concurrente y fallo entre Bookings/CMS. | Una única reserva lógica, recuperación trazable, sin liberar lock de resultado incierto y sin proyección falsa. | No resolver reservas pagadas históricas automáticamente. Automatización Playwright dual de concurrencia/timeout/replay pendiente. |
| QA-013 | Compra de bono `PRICING_PLAN` | Inspeccionar CTA, identidad del plan, `checkout.startOnlinePurchase` y navegación de checkout en Preview sin confirmar la compra. Compra funcional solo con autorización QA separada, sandbox de pagos y notificaciones/automatizaciones auditadas. | Catálogo/plan correcto, correlación y respuesta sin datos de cliente en logs. | No completar checkout ni crear pedido durante preflight estático/read-only. |
| QA-020 | Catálogo/stock | Seleccionar servicios y productos de inventario ficticio; venta con producto y sin producto. | Wix Stores/Orders como fuente nativa; stock antes/después, sin doble decremento ni inventario paralelo. | No usar artículos o cantidades comerciales reales. |
| QA-030 | TPV efectivo | Abrir caja con fondo inicial de 300 €, entrada/salida autorizada, venta en efectivo, cambio y arqueo. | Céntimos, ledger append-only, CajaActual, auditoría, idempotencia y read-back. | Todos los movimientos quedan identificados como QA y correlacionados con el testRun. |
| QA-031 | TPV tarjeta | Aprobada, autorizada sin captura, rechazada, requiere acción, pendiente y timeout. | Mismo writer y reglas de venta; estado simulado, importe, moneda, fingerprint, idempotencia y conciliación. | El simulador es offline; no invoca Wix Payments ni demuestra cobro Runtime. |
| QA-032 | TPV Bizum | Aprobada/rechazada/pendiente en simulador para validar selección y estados. | Referencia `PRUEBA-BIZUM-`, idempotencia y conciliación. | Bizum QA-only en el simulador; no presentarlo como método de Wix Payments. |
| QA-033 | Pago mixto | Efectivo + tarjeta simulada y combinaciones admitidas por contrato. | Suma exacta en céntimos, asignación por medio, redondeo, saldo pendiente y ledger sin duplicados. | No capturar dinero real. |
| QA-034 | Pago fallido | Rechazo, timeout, replay de la misma clave y reintento con clave distinta. | Venta no cobrada si no hay confirmación; error visible; no duplicar pedido/pago/ledger. | Un timeout no equivale a rechazo ni a cobro. |
| QA-035 | Pedido pendiente | Crear pedido sin pago, leerlo, completar pago simulado/offline o cancelar. | Wix Order + `TransaccionesTPV` + movimiento y auditoría correlacionados. | `Add Payments` registra un pago offline ya recibido; no recauda ni procesa tarjeta. |
| QA-040 | Devolución | Inspección read-only de UI/guards y estado; cualquier devolución sintética escribiría en TPV/Wix Apps LIVE y requiere autorización operativa independiente, además de bloqueo de PSP/notificaciones. | Importe inverso, referencia al original, ledger/stock/auditoría, conciliación y read-back. | Devolución Runtime pendiente; no enviar REFUND ni declarar refund externo sin confirmación del proveedor. Round-trip Capa 3 SharePoint pendiente de evidencia física. |
| QA-050 | Ticket X | Ejecutar tras cada venta, cobro, devolución o movimiento que afecte a caja. | Importe mostrado frente al ledger y movimientos de la sesión. | Una discrepancia detiene la batería. |
| QA-051 | Ticket Z | Resolver pendientes y cerrar la sesión creada por el testRun. | `CajaActual`, ledger, movimiento `CIERRE`, secuencias, hashes, conteo y totales exactos del testRun. | Nunca cerrar/adoptar una sesión ajena ni editar el histórico. |
| QA-060 | Auditoría/exportación | Consultar movimientos y exportar evidencias de la ejecución. | Paginación, cursores, filtros, totales y correlación; no incluir PII/secrets. | Exportación no equivale a aprobación fiscal. |
| QA-070 | Fiscalidad | Validar cálculo y estructura local con emisor QA formalmente válido. | Identidad fiscal, IVA, series, importes y contrato de exportación. | No remitir a AEAT ni activar firma/QR fiscal productivo. Sin NIF QA válido, caso bloqueado explícitamente. |
| QA-080 | Notificaciones | Confirmación/recordatorio/cancelación al cliente QA autorizado. | Destinatario efectivo y contenido tras auditar automatización concreta. | Si destinatario no verificable, no disparar el caso. No marketing ni terceros. |
| QA-090 | Recuperación | Simular fallo parcial entre pedido, pago, CMS, ledger y proyección. | Estados PARTIAL/PENDING_RECOVERY, reintento idempotente, lock/fencing y conciliación. | No convertir error o timeout en éxito. |
| QA-100 | M365 / SharePoint — preflight incremental F1-T5 | Ejecutar `runSharePointSyncDryRun` con dominios explícitos; validar lectura de fuentes Wix, paginación por `_updatedDate`, cálculo SHA-256 del payload y existencia de la carpeta mensual canónica mediante Graph GET. | Resumen por dominio coherente (`read`, `payloadsPreflighted`, `routesVerified`); cero escrituras Wix CMS/`ControlOperativo`, cero locks, uploads Graph, avance de cursores o alertas/notificaciones; ningún payload/PII en logs. | Runtime **NOT RUN**. El dry-run es read-only respecto a Wix y SharePoint tras PR #1599. No activar jobs/writers ni ejecutar el modo normal. No acredita SharePoint write/read-back, mapping aprobado ni aceptación fiscal. |
| QA-101 | Bookings Preview — descubrimiento de rutas read-only | Ejecutar `wix-preview-readonly-battery.yml` con raíz `https://www.marianmadrid.es/?rc=test-site` y storage state privado QA; comprobar navegación de rutas simples/duales, escaneo de todos los frames y prioridad `/catalogo`, `/service-page/`, `/booking-calendar/`. | Si Wix redirige a `users.wix.com` / `manage.wix.com`, HTTP 401/403 o presenta login/acceso denegado, debe terminar como `PREVIEW_AUTH_REQUIRED`, no como ruta no descubierta. Sin autenticación bloqueada: rutas y disponibilidad visibles; cero POST de creación, `bookingSubmissionAttempted=false` y `businessWritesInvoked=false`. Jobs TPV y Bookings independientes. | Test Site comparte CMS con Published: solo read-only. El workflow `live-synthetic-write` es separado, manual (`workflow_dispatch`) y no forma parte de esta batería. Runs históricos `51098283412`, `51098282080`, `51098283976` no recuperables (404); batería post-merge **NOT RUN**. CI offline no acredita Runtime. |

## 3. Orden recomendado de ejecución

1. **Preflight read-only:** destino, SHA, identidad, visibilidad nativa de página TPV por rol, caja, sesión, Bookings, Orders, inventario, automatizaciones y modo test de pagos.
2. **Agenda:** casos simples y duales, primero éxito y luego cancelación/reprogramación y fallos controlados.
3. **Catálogo e inventario:** artículos ficticios y efectos nativos Wix.
4. **TPV:** efectivo, tarjeta simulada, Bizum simulado, pago mixto, pendiente, rechazo, timeout y reintento.
5. **Devoluciones:** solo el flujo interno soportado; comprobar efecto de inventario y ledger.
6. **Control económico:** Ticket X después de cada operación; conciliar; resolver pendientes; Ticket Z al final.
7. **Auditoría y exportación:** read-back paginado y comparación de todos los IDs.
8. **Notificaciones:** solo después de comprobar destinatarios efectivos; nunca como paso implícito.
9. **Fiscalidad:** validación local con identidad fiscal QA válida; sin envío productivo.
10. **Cierre de sesión:** evidencia final, cero discrepancias y ninguna operación externa no autorizada.
11. **Preflight M365 F1-T5:** ejecutar en Wix Runtime con identidad Admin/Marian Manager y dominios acotados; verificar rutas, resumen y cero escrituras Wix/SharePoint, uploads o cursores avanzados.

## 4. Reglas de marcado y evidencia

Cada entidad persistida por la prueba debe recibir explícitamente el mismo marcador generado para esa operación, sin derivarlo de la fecha como criterio:

- Marcador `PRUEBA-AAAAMMDD-0000XXX` en concepto/descripción/identificador.
- `testRunId` único de batería y `traceId` por operación.
- SHA completo del código ejecutado y entorno `OWNER_DESIGNATED_QA_SITE`.
- Data plane técnico si se conoce, identidad/rol, timestamps y fixture.
- IDs de Booking/Order/payment/movement/session/cierre relacionados y resultado de read-back.

No añadir campos CMS por suposición. Si un writer o esquema no persiste metadatos, registrarlo como brecha y corregirlo contra el esquema real antes de certificar ese caso. Los registros append-only no se borran ni se modifican para limpiar pruebas; las correcciones se realizan con eventos compensatorios trazables.

## 5. Norma de oro y criterios de intervención

Una incidencia concreta se comunica una sola vez, indicando efecto y alternativa. Tras confirmación del propietario, se continúa por una alternativa compatible; no se repite el mismo bloqueo ni se abandona la batería. Los efectos externos prohibidos se sustituyen por simulación/adaptador. Las validaciones de identidad, permisos, integridad, idempotencia y auditoría permanecen activas en el flujo.

## 6. Criterios de parada inmediata

Detener la batería afectada cuando ocurra cualquiera de estos supuestos:

- El Site ID/URL o SHA no corresponde al destino/código autorizado.
- El modo test no puede demostrarse o existe posibilidad de cargo real.
- Una automatización puede notificar a un tercero o el destinatario efectivo no se conoce.
- Falta identidad QA/secretos para un caso que requiere cliente.
- No se puede registrar `testRunId`, SHA, `traceId` o read-back.
- Se detecta duplicidad, discrepancia de céntimos, secuencia/hash inválido, lock atascado o sesión ajena.
- Un pago está pendiente/timeout y no existe confirmación fiable.
- El Ticket X no cuadra o el Ticket Z no representa exactamente el testRun.
- Aparece una remisión fiscal, firma productiva, hardware o efecto externo no autorizado.

Preservar evidencia; no borrar ni corregir directamente ledgers. Reanudar solo después de una conciliación explícita.

## 7. Criterios de aceptación y despliegue

- **PASS código:** revisión estática concreta, sin afirmar ejecución.
- **PASS offline/CI:** suites, lint y workflows completados en el SHA indicado.
- **PASS Wix Runtime:** caso ejecutado en el sitio QA con identidad autorizada, writer canónico, read-back coincidente y efectos externos controlados.
- **PASS E2E:** ciclo completo de cada área aplicable, conciliación y evidencia reproducible.
- **GO despliegue real:** todos los casos bloqueantes aprobados, permisos reales comprobados fuera del rol Admin de Preview, Wix Payments productivo implementado y confirmado por estado/evento nativo, devoluciones externas verificadas, fiscalidad/legal revisada y autorización expresa del propietario.

**No son criterios de GO:** un workflow estático SUCCESS, un mock, una prueba unitaria, un pago offline anotado, un estado simulado `CAPTURED`, un HTTP 200 o un documento que describa el procedimiento.

## 8. Brechas conocidas al crear esta matriz

- El runner Runtime actual no cubre todavía toda la matriz de agenda dual, inventario, devoluciones, notificaciones y pagos.
- El simulador de tarjeta/Bizum no está conectado al writer Runtime.
- La integración productiva TPV con Wix Payments está pendiente.
- Debe confirmarse el alta efectiva de los secretos de cliente QA sin exponer sus valores.
- Las ocho automatizaciones PREINSTALLED activas de #520 requieren auditoría individual de trigger, acción y destinatario.
- Los writers deben demostrar persistencia de `testRunId`, SHA y entorno contra los esquemas CMS reales.
- Falta identidad fiscal QA canónica y válida; no inventar NIF/CIF.
- No hay evidencia Runtime de esta batería completa todavía.

## Addendum de revalidación — 2026-12-22 17:43 UTC+1

Esta evidencia complementa la matriz; no cambia sus condiciones de entrada ni autoriza escrituras.

| Comprobación | Resultado observado | Consecuencia |
|---|---|---|
| Sitio y aislamiento | Sitio Marian Madrid en Draft; no se encontró un segundo sitio QA aislado. Test Site comparte CMS con Published. | El sitio designado para QA no equivale a un tenant aislado. |
| Workflow Preview | wix-preview-readonly-battery.yml, manual workflow_dispatch, jobs TPV y Bookings read-only. No lanzado desde esta conexión: no expone dispatch. | Runtime UI sigue NOT RUN; no cambiar el workflow a trigger push. |
| Inventario CMS LIVE (2026-12-22) | 44 colecciones devueltas por Wix Data API; propietario confirma CMS Sandbox eliminado y colecciones propias LIVE. | Los contadores Site Data Usage LIVE/SANDBOX anteriores son históricos, no estado actual. No existe colección QA genérica. |
| Colecciones de control | CitasF2: 0; ControlOperativo: 1; RegistroIntegracion: 0. SYNTHETIC_TEST count: 0 en las tres. | No insertar anotaciones genéricas en estas colecciones; esperar colección QA dedicada con esquema aprobado. |
| Bookings | 0 bookings con inicio en 2026-12-22 a 2027-03-22 UTC. | No hay fixture de agenda que permita un read-back preexistente. |
| Automatizaciones | 162 inventariadas; 67 relevantes consultadas individualmente con GET; 7 activas en total. Entre las relevantes, solo están activas la confirmación email de miembros y la alerta de límite CMS; 0 triggers de reserva/pago/pedido activos. | No acredita ausencia de efectos nativos Wix ni destinatarios de APP_DEFINED; requiere inspección del Dashboard y de efectos nativos. |
| Escrituras | 0 escrituras Wix. El propietario autoriza anotaciones sintéticas CMS LIVE, pero no existe colección QA dedicada y no se ha escrito. F1/F2, TPV y pagos siguen sin autorización de escritura. | Contrato de `QAE2ESimulaciones` definido en PR #1605; esperar revisión/provisión/read-back. No escribir en colecciones de negocio. |
| Evidencia | MM-RUNTIME-SAFE-ANNOTATIONS-20261222-03.json, SharePoint canonical library, item 01KPIOMP5NXDI7EXUOXRAZZH2U7S6NU4GF; read-back PASS. | Evidencia documental verificable, no equivale a Runtime E2E. |

**Gate de escritura:** CMS propio y Wix Apps permanecen en LIVE según instrucción del propietario. El sitio no tiene actividad comercial real según declaración del propietario, pero siguen sin demostrarse la contención de notificaciones nativas ni los efectos de automatizaciones APP_DEFINED. Las anotaciones sintéticas solo se escribirán en una colección QA dedicada y reseteable; F1/F2, TPV, pedidos, devoluciones, pagos y cierres requieren autorización operativa independiente. Mantener comunicaciones exteriores, pagos, Power Automate y AEAT bloqueados.

**Resultado de esta revalidación:** PASS_READ_ONLY; RUNTIME_UI_NOT_RUN; AGENDA_WRITES_BLOCKED; CMS_QA_ANNOTATION_PENDING_DEDICATED_COLLECTION; RELEASE: NO-GO.


---

## Campaña Test Site y gates posteriores a PR #1691/#1692/#1699 — corte 2026-12-24

**Destino:** https://www.marianmadrid.es/?rc=test-site  
**Release:** NO-GO. Esta matriz no autoriza escrituras, publicación, pagos reales, notificaciones, automatizaciones, writers externos ni remisiones AEAT.

| Control | Estado | Evidencia/criterio de cierre |
|---|---|---|
| Código `#htmlTPV.txt` | Integrado en GitHub; Wix Editor no verificado | Comparar el contenido pegado con SHA-256 `ADEF267288687B92B568A1F7584C9D9CD0AA23E3D3320B20F9ECED9B23430E0C`; no declarar sincronizado sin lectura/confirmación del editor. |
| PR #1691 | MERGED | Cambio UI TPV integrado; Runtime pendiente. |
| PR #1692 | MERGED | Contrato SDK V2 y ruta C3 integrados; comprobar existencia real `2026/T4` y Graph ACL/upload/read-back por separado. |
| PR #1699 | MERGED | Recuperación EventLog/CajaActual integrada; Runtime, concurrencia y reconciliación de tenant pendientes. |
| PR #1686 | CLOSED, NOT MERGED | Sustituida por la implementación consolidada #1699; no contabilizar como integración. |
| PR #1700 | CLOSED, NOT MERGED | No reutilizar su unificación de hash histórico ni su reconciliación sin aislamiento de ledger TPV. |
| QA_Annotations 2026/12 y 2027/01 | Carpetas reportadas provisionadas | Los IDs de carpeta no prueban ACL, sync, upload, checksum/read-back ni E2E. |
| `CajaActual` | Runtime pendiente | Bootstrap singleton, apertura referencia 300 EUR, CAS/concurrencia, segundo recuento y recuperación con lectura fuerte. |
| Webhooks Wix | Runtime pendiente | Evento nativo → filtro → normalización → idempotencia → persistencia → proyección/read-back → conciliación. |
| F1/F2 | Runtime pendiente | F1 visible/reservable; F2 oculta/no reservable; mismo recurso y gap exacto; cancelación/reprogramación dual. |
| Roles TPV | Tenant/Runtime pendiente | Confirmar rol STAFF y PROPIETARIO efectivos; no duplicar autorización ni aceptar roles del navegador. |
| SharePoint Graph | Bloqueado por gates | Sync general y QA sync permanecen deshabilitados; no ejecutar upload hasta autorización específica y verificación de ACL/ruta. |
| Fiscal/AEAT | Fuera del MVP | Solo TEST_EXTERNAL; no tocar código oficial ni habilitar producción/remisiones. |

### Invariantes de ejecución

- CMS es LIVE compartido; `rc=test-site` no proporciona aislamiento de datos.
- Payments TEST declarado por el propietario no sustituye la verificación por flujo/proveedor; no capturar ni cobrar.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`, `QA_ANNOTATIONS_SYNC_ENABLED=false`, `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`, `QA_RECORD_MARKERS_ENABLED=false`.
- No crear `InvoiceOutbox` ni `tpvInvoiceV1Adapter`; no usar `wix-data` directo ni `suppressAuth`.
- Toda escritura QA debe ser identificada como `PRUEBA`, tener gate explícito, read-back y plan de reset; no crear bibliotecas paralelas.


### Distinción de referencias GitHub en el corte documental
- HEAD de `main` al preparar esta actualización: `331c9e8184da386336dfda7ebd6798c4a60598c5` (consolidación documental posterior).
- Último HEAD funcional de referencia antes de esa consolidación documental: `f92a3b8eae8949a3084bc8275b8374ff55871527`.
- No confundir un commit documental de `main` con un cambio funcional Wix. La revisión de runtime/tenant sigue dependiendo de evidencias independientes.


## Reconciliación posterior a PR #1703 — 2026-12-24

- **PR #1703 MERGED** en `f04d5e3597eb25296d323393814963c608e203fd`; decisión expresa del propietario frente a #1699. Cambia el contrato interno de hashes: elimina el serializador interno presencial legado y verifica todos los registros con `buildEventLogFiscalChainPayload`. No altera el builder oficial AEAT en `aeatHash.js` ni los módulos fiscales oficiales.
- La misma PR elimina el filtro `.ne("recordSource", TPV_LEDGER_SOURCE)` de `reconciliarProyecciones` para reintentar todos los registros `PENDIENTE` con secuencia válida. Esto es intencional y aprobado por el propietario; no revertirlo por analogía con #1699. `updateCajaActualFromMovement` conserva la salida explícita `TPV_LEDGER_OWNED_BY_TPV_REPOSITORY` para movimientos del ledger TPV. El reconciliador completa el estado pendiente conforme al contrato aprobado; la proyección TPV sigue siendo responsabilidad del repositorio TPV.
- **HEAD funcional de referencia:** `f04d5e3597eb25296d323393814963c608e203fd` (merge #1703). El HEAD actual de `main` incluye después commits documentales #1707/#1708; no confundirlos con código funcional.
- CI de #1703 según evidencia de PR: Backend offline SUCCESS run `51518518979`; Wix platform guards SUCCESS run `51518518942`. Esta evidencia corresponde al HEAD exacto de #1703, no a Runtime Wix.
- La PR #1700 fue cerrada sin merge y no es la fuente de la integración; #1703 es la corrección aprobada e integrada. No reaplicar parches de #1699 que contradigan la decisión explícita de #1703.

**Aceptación aún pendiente:** pruebas Runtime/tenant de recuperación, locks, CajaActual y conciliación. La intención aprobada del reconciliador no sustituye la verificación E2E ni autoriza escritores productivos.


## Revalidación Wix — publicación y automatizaciones — 2026-12-24 07:24

- GetSiteContext actual devuelve sitio **Published** (sustituye el snapshot histórico Draft). Test Site `?rc=test-site` sigue sin prueba de disponibilidad/ejecución de runner; no inferir que el runner E2E está listo.
- Query Automations V2 read-only: 163 automatizaciones, 7 ACTIVE (todas PREINSTALLED), 156 INACTIVE, 0 archived; 0 activas de origen USER/APPLICATION/RECIPE. Las activas incluyen acciones de email/notificación de Wix Members, Payments/guardado de tarjeta, agente/Aria y aviso de límite CMS. No se modificaron ni dispararon.
- Evitar en QA los eventos que puedan enviar email/notificación o activar acciones nativas; no se autoriza desactivar automatizaciones. Mantener el runner read-only hasta definir gates por escenario y probar disponibilidad Test Site.


## Reconciliación funcional posterior a PR #1714 y #1717 — 2026-12-24

- **HEAD actual:** `main` = `e6cf9e85222be9e4bb1c7fc391f4006530941010`.
- **PR #1714 MERGED** en `133044d9dd154d4a21e8e238412479f38cee8eb1`: `#htmlWidgetCustomService.txt` envía `messageId` y `requestId` con el mismo valor, conforme al contrato de `widgetBridge.js`; mantiene nonce, origen, bridgeId y allowlist. CI exacto Backend quality gates, platform-guards y Markdown local links SUCCESS. Runtime/Test Site no ejecutado.
- **PR #1717 MERGED** en `e6cf9e85222be9e4bb1c7fc391f4006530941010`: ESLint reconoce `BigInt`/`globalThis` como globals ES2021 readonly; `FIELD_TRACE_ID` deriva de `BOOKING_FIELDS.TRACE_ID`; `fiscalRecipient` queda disponible en catch para recuperación idempotente. CI exacto Backend quality gates, platform-guards y Markdown local links SUCCESS. Esto resuelve diagnósticos estáticos; no acredita compatibilidad Runtime Wix ni deployment real.
- PR #1715 se cerró por solapamiento documental con #1714; su trabajo fue trasladado a #1717. No reabrir #1715 ni duplicar los cambios.
- PRs abiertas: 0. Issues abiertas: 29. #435 y #471 cerradas como obsoletas por eliminación del modo Sandbox y CMS LIVE compartido; #209 reencuadrada fuera del MVP.
- No se ha sincronizado el código al Editor ni publicado/desplegado por estas PRs. Test Site Runtime y E2E continúan NOT RUN; Release NO-GO.


## Gate histórico CMS Draft — SUPERADO por el refactor del 24-12-2026

El flag, el scope durable y el writer genérico Draft se retiran en la rama `refactor/remove-cms-draft-maintenance-gates`. No usar este gate histórico como estado actual. Se mantienen los hooks normales, la integridad append-only y el aislamiento AEAT.


## Snapshot tenant LIVE — TPV y CajaActual — 2026-12-24 07:36

- Lectura Wix Data API `consistentRead=true`: `CajaActual=0`, `MovimientosCaja=1` (QA sintético, `projectionStatus=not-projected`, `estadoEnvioAEAT=aislado-no-enviado`), `TransaccionesTPV=8` (todos simulated/qa, `requiresReconciliation=false`), `HistoricoCierresZ=0`.
- `ControlOperativo=37`: 33 WEBHOOK_EVENT/COMPLETED, 3 RATE_LIMIT/ACTIVE, 1 ALERT/OPEN; 0 locks activos de los tipos TPV/SLOT/IDEMPOTENCY revisados.
- `QAE2ESimulaciones=11`: 2 anotaciones nuevas, 9 evidencias protegidas heredadas. No se modificó ni eliminó ninguna fila.
- Gate: no abrir caja ni crear movimientos manualmente. El singleton y la proyección deben resolverse por backend canónico; Runtime y read-back siguen pendientes.


## Reconciliación posterior a PR #1720 y #1721 — 2026-12-24

- **HEAD main/funcional:** `32e247623b6b329c421432bc932efef7f2954dc3`.
- PR #1720 MERGED: snapshot tenant LIVE actualizado con `CajaActual=0`, `MovimientosCaja=1` QA sintético `not-projected`, `TransaccionesTPV=8` simuladas, `HistoricoCierresZ=0`, `ControlOperativo=37` (33 webhook completados, 3 rate limit activos, 1 alerta abierta) y `QAE2ESimulaciones=11`.
- PR #1721 MERGED en `e98d4b9057a8b73201dda4e1c2cf27e667119b81`: primera apertura (`INITIAL_DECLARATION`) pre-rellena `300,00` editable; cierre Z heredado mantiene importe readonly y cierre legacy sin fondo sigue exigiendo declaración. Backend `initializeTpvCaja` solo crea singleton CERRADA a cero; no abre caja.
- **SHA-256 actual de `#htmlTPV.txt`:** `ADEF267288687B92B568A1F7584C9D9CD0AA23E3D3320B20F9ECED9B23430E0C`. El hash anterior E79D... queda obsoleto tras PR #1721.
- El archivo sigue sin sincronización/confirmación en Wix Editor; no se ha ejecutado `SESSION_OPEN`, no se ha inicializado `CajaActual` y no se ha escrito en LIVE.


## Permisos QA nativos Wix — 2026-12-24

- `createQaE2eAnnotation` y `readQaE2eAnnotations`: `Permissions.SiteMember`.
- `cleanupQaE2eAnnotations`: `Permissions.Admin`.
- Eliminados `requireTpvStaffCollaboratorAccess` y `requireTpvMarianManager` de este writer. La autorización de invocación depende de Wix; la lógica conserva solo validación del esquema, alcance de anotación sintética y protección de evidencias.


## Permisos QA nativos Wix — PR #1726 — 2026-12-24

- `createQaE2eAnnotation` y `readQaE2eAnnotations`: `Permissions.SiteMember`.
- `cleanupQaE2eAnnotations`: `Permissions.Admin`.
- PR #1726 integrada en `f42b5836652670f0e4204c33b852541d77ad6813`; Backend quality gates, platform-guards y Markdown local links SUCCESS sobre SHA `42de51a9a183025711300a7ba62331e2acab8546`.
- Eliminados los guards backend `requireTpvStaffCollaboratorAccess` y `requireTpvMarianManager` de este writer. Se conserva validación del esquema, alcance exacto de testRunId/qaMarker, protección de evidencias históricas y read-back de limpieza.
- La autorización de invocación usa permisos nativos Wix: Site Member limita a miembros autenticados; Admin limita a propietarios y colaboradores del sitio. No se han ejecutado pruebas Runtime ni se han modificado los permisos de la colección.
