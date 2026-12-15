# Matriz de ejecución QA realista — Marian Madrid

**Versión:** 2026-12-15  
**Autoridad:** `docs/QA-TESTING-POLICY.md` y autorización expresa del propietario.  
**Destino funcional único:** Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`. Último estado auditado: `Draft`/despublicado; verificar el estado efectivo en Wix Dashboard antes de ejecutar. Este documento no autoriza publicación ni habilita el sitio público como destino de pruebas.  
**Objetivo:** validar integralmente los flujos funcionales en Wix Preview/Runtime únicamente cuando exista autorización de ejecución. El último estado auditado del sitio es `Draft`/despublicado; no asumir que el dominio público está disponible, no publicar y no ejecutar efectos externos sin autorización expresa.

> Esta matriz es un plan de ejecución y aceptación, no evidencia de que los casos ya se hayan ejecutado. El runner E2E actual no cubre toda la matriz. Cada resultado debe llevar SHA, `testRunId`, IDs, trazas y nivel de evidencia.

## 1. Condiciones de entrada por sesión

| Control | Condición de entrada | Si falla |
|---|---|---|
| Destino | Verificar Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, URL y página TPV. El último estado auditado es `Draft`/despublicado; no asumir que el dominio público es un destino QA accesible. | Detener únicamente si Site ID o destino no coinciden. |
| Versión | Identificar SHA de GitHub y confirmar qué código está sincronizado/guardado en Wix Editor clásico. | No atribuir el resultado al SHA si no puede correlacionarse. |
| Pago | Comprobar modo test de Wix Payments/pasarela. Verificar que no puede cursarse un cargo/captura real. | No ejecutar ningún caso de pago. |
| Cliente | Resolver `WIX_QA_CUSTOMER_EMAIL` y `WIX_QA_CUSTOMER_PHONE` desde secretos sin imprimirlos. Usar únicamente la identidad QA autorizada para operaciones que requieren cliente. | Omitir los casos que requieren cliente; no sustituir la identidad. |
| Automatizaciones | Consultar en Wix Dashboard la lista actual de automatizaciones activas y revisar trigger, acción y destinatario efectivo. El recuento de ocho `PREINSTALLED` de la auditoría #520 es histórico y no está revalidado. Controlar también efectos nativos de Wix Apps. | No ejecutar los casos que puedan disparar una automatización no controlada. |
| Caja y datos | Read-only inicial de caja, sesión, reservas, pedidos, inventario y registros relacionados. No adoptar sesiones anteriores. | Conciliar o aislar la incidencia antes de iniciar. |
| Trazabilidad | Crear `testRunId`, SHA completo, `traceId` inicial, identidad/rol, fixture y timestamp Europe/Madrid. | No iniciar escrituras si no puede atribuirse la ejecución. |
| Concurrencia | Una sola batería escritora a la vez; locks e idempotencia activos. | No paralelizar sesiones de caja. |

Los gates del workflow son `confirm_writes=YES`, `qa_site_confirmed=YES` y `external_effects_guarded=YES`. La Norma de oro impide repetir un bloqueo: tras confirmación humana, continuar por alternativa compatible. No existe un gate `data_isolation_confirmed`; CMS Sandbox no es requisito para usar el sitio QA designado. El data plane LIVE/SANDBOX se registra como dato técnico, no como clasificación comercial.

## 2. Matriz funcional

| ID | Área | Escenario realista | Verificación obligatoria | Límite/estado |
|---|---|---|---|---|
| QA-001 | Visibilidad TPV de página | `MEMBER` con rol nativo `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; comprobar también usuario no incluido. | Verificar solo visibilidad de página en el contexto de sitio; no inferir autorización de WebMethods desde la página. | Preview Admin no acredita visibilidad por rol; requiere identidad real y sesión Wix autorizada. |
| QA-002 | WebMethod TPV — USER | Colaborador Wix `USER` vinculado a Bookings Staff por `associatedWixIdentity.identificationData.wixUserId`. | Llamada directa a un método de lectura y otro de escritura QA; confirmar `auth.getTokenInfo().subjectType === USER`, match exacto de `subjectId`/`wixUserId`, conexión `CONNECTED`, rol funcional permitido y rechazo si se elimina/desconecta la asociación. | No usar email, `MapaStaff` ni campos HTML como identidad. No ejecutar escrituras económicas sin autorización de prueba específica. |
| QA-003 | WebMethod TPV — MEMBER | Miembro `MEMBER` vinculado a Bookings Staff por `memberId` + `contactId`. | Confirmar subjectId del token = miembro actual, conexión `CONNECTED`, rol permitido y rechazo si el token/memberId no coincide. | Una identidad MEMBER autenticada no es suficiente sin asociación Staff válida. |
| QA-004 | Rechazo de identidades | `VISITOR`, `USER` sin mapping, `MEMBER` no Staff, mapping desconectado y mapping USER duplicado. | Llamada directa a WebMethods: denegación backend antes de lectura/mutación de dominio; errores trazables; ningún lock, ledger, sesión, pedido o auditoría económica creado. | `Permissions.Anyone` es transporte, no permiso de negocio. Cualquier fallo de precondición debe ser fail-closed. |
| QA-005 | Operaciones de gerencia | USER/MEMBER con rol funcional `ADMIN`; USER/MEMBER Staff con rol `ESTILISTA` u otro rol no gerencial. | Cierre Z y migraciones permitidos solo a `ADMIN`; los demás reciben denegación server-side aunque superen el guard Staff general. | No confiar en controles de visibilidad del HTML para separar funciones. |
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
| QA-040 | Devolución | Inspección read-only de UI/guards y estado; devolución parcial/total solo en sandbox con transacción QA identificada y autorización explícita independiente. | Importe inverso, referencia al original, ledger/stock/auditoría, conciliación y read-back. | Devolución Runtime pendiente; no enviar REFUND ni declarar refund externo sin confirmación del proveedor. Round-trip Capa 3 SharePoint pendiente de evidencia física. |
| QA-050 | Ticket X | Ejecutar tras cada venta, cobro, devolución o movimiento que afecte a caja. | Importe mostrado frente al ledger y movimientos de la sesión. | Una discrepancia detiene la batería. |
| QA-051 | Ticket Z | Resolver pendientes y cerrar la sesión creada por el testRun. | `CajaActual`, ledger, movimiento `CIERRE`, secuencias, hashes, conteo y totales exactos del testRun. | Nunca cerrar/adoptar una sesión ajena ni editar el histórico. |
| QA-060 | Auditoría/exportación | Consultar movimientos y exportar evidencias de la ejecución. | Paginación, cursores, filtros, totales y correlación; no incluir PII/secrets. | Exportación no equivale a aprobación fiscal. |
| QA-070 | Fiscalidad | Validar cálculo y estructura local con emisor QA formalmente válido. | Identidad fiscal, IVA, series, importes y contrato de exportación. | No remitir a AEAT ni activar firma/QR fiscal productivo. Sin NIF QA válido, caso bloqueado explícitamente. |
| QA-080 | Notificaciones | Confirmación/recordatorio/cancelación al cliente QA autorizado. | Destinatario efectivo y contenido tras auditar automatización concreta. | Si destinatario no verificable, no disparar el caso. No marketing ni terceros. |
| QA-090 | Recuperación | Simular fallo parcial entre pedido, pago, CMS, ledger y proyección. | Estados PARTIAL/PENDING_RECOVERY, reintento idempotente, lock/fencing y conciliación. | No convertir error o timeout en éxito. |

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

