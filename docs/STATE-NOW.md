## Segunda corrección de CI — Layer 2 — 2026-12-04

- [Verificado en GitHub Actions, PR #909, run 47265055672] Layer 1 pasó: 40 suites, 492 PASS, 0 FAIL. Layer 2 detectó dos tests obsoletos: DTO-05 esperaba que ESTILISTA no pudiera consultar el DTO fiscal de recibo; FLOW-SEC-04 esperaba que solo ADMIN pudiera operar la caja.
- Causa: ambos tests contradicen el contrato de acceso TPV integrado: ADMIN y ESTILISTA están incluidos en TPV_OPERATOR_ROLES; getMovimientoByBooking aplica requireCajero y proyecta únicamente campos seguros de recibo.
- [Corrección preparada en esta PR] DTO-05 valida el acceso autorizado de ESTILISTA y que payloadFiscal, previousRecordHash e internalNotes no se filtran. FLOW-SEC-04 valida el acceso tanto de ADMIN como de ESTILISTA.
- [Pendiente] GitHub Actions debe volver a ejecutar Layer 1, Layer 2, suite completa y ESLint con estos cambios. No se modifica la autorización productiva para hacer pasar el test; se actualizan las expectativas obsoletas.

## Corrección de workflows fallidos — 2026-12-04

- [Verificado en GitHub Actions] PR #907 y PR #908 integraron código/documentación, pero su workflow **Backend offline quality gates** falló en Layer 1. Ambos fallos apuntan a la misma suite `src/backend/tests/tpv.web-modules.contract.test.mjs`.
- Causa 1: el test seguía llamando `withPruebaPrefix` con `Date`/timestamp y esperaba el corte UTC 2027, contrato retirado por la revisión 2.
- Causa 2: el test esperaba `operationTimestamp` en el writer de venta, aunque el código usa el marcador explícito `recordMarker`.
- [Corrección preparada en PR] Se sustituyen esas expectativas por pruebas del marcador canónico explícito, rechazo de marcadores inválidos/conflictivos, ausencia de clasificación temporal y propagación del marcador en Booking/TPV/ledger.
- El E2E Runtime de PR #907 fue SUCCESS; no se atribuye el fallo a Runtime. El workflow de PR #908 también falló en la misma suite.
- [Pendiente] Ejecutar de nuevo Backend offline quality gates, Layer 2, suite completa y ESLint en el nuevo SHA. No declarar PASS hasta que GitHub Actions publique resultados.

## Revisión 2 — clasificación por marcador y norma de oro (2026-12-04)

- [Decisión vigente del propietario] Se retira `<2027-01-01=TEST / >=2027-01-01=REAL`. El único criterio sintético/real es `PRUEBA-AAAAMMDD-0000XXX`, reconocido por un helper compartido por escritores y lectores. La fecha nunca determina la clasificación.
- [Decisión vigente del propietario] Hasta la apertura comercial, todos los registros operativos creados en el sitio QA llevan el marcador; después, solo los registros sintéticos.
- [Norma de oro] Un obstáculo concreto se comunica una sola vez con su efecto y alternativa. Tras confirmación del propietario, se continúa por una vía compatible; no se repite el bloqueo ni se abandona la tarea. Los efectos externos prohibidos se sustituyen por simulaciones/adaptadores.
- [Verificado en código de esta rama] Se ha retirado la bifurcación temporal del helper `qaRecordMarker`; el marcador solo se aplica cuando llega explícitamente como dato. El runner TPV genera un marcador por operación y lo transmite por `tpvPageController` hasta los writers, que lo conservan en conceptos de venta/pedido/ledger.
- [Pendiente de implementación] La clasificación por marcador aún debe conectarse a todos los lectores, exportaciones, Bookings y reportes; la persistencia estructurada de `testRunId`, SHA y entorno en cada entidad debe contrastarse con el esquema CMS real. No declarar cobertura transversal ni PASS Runtime hasta ejecutarlo.

# Estado vigente — alineación TPV (2026-12-03)

> **Lectura documental:** los bloques fechados anteriores son snapshots de auditorías y ejecuciones pasadas. Cualquier frase histórica del tipo «no mutar», «no ejecutar escrituras», «solo read-only», «Sandbox obligatorio» o «no notificaciones» describe exclusivamente aquella intervención y no constituye una orden actual. Para la ejecución nueva rige QA-TESTING-POLICY y los gates vigentes del workflow. Las prohibiciones de efectos externos no autorizados siguen activas.

> **Política QA prioritaria (03-12-2026):** [QA-TESTING-POLICY](QA-TESTING-POLICY.md) sustituye las restricciones históricas de Sandbox obligatorio, clientes sintéticos alternativos, prohibición general de escrituras QA y notificaciones completamente bloqueadas cuando contradigan la autorización del propietario. El sitio designado es `www.marianmadrid.es` Published. Las pruebas deben usar el contacto único guardado en secretos, trazabilidad estructurada, control de automatizaciones y ciclo completo X/Z. La existencia de esta política no acredita adaptación del runner ni ejecución Runtime.
> Las entradas posteriores que describen gates `data_isolation_confirmed`, Sandbox obligatorio, clientes sintéticos alternativos o bloqueo total de notificaciones son snapshots históricos de sus ejecuciones/PR y no directrices actuales. Para nuevas pruebas prevalece exclusivamente QA-TESTING-POLICY y el workflow vigente `wix-tpv-preview.yml` (gates `confirm_writes`, `qa_site_confirmed`, `external_effects_guarded`).


Lista consolidada de pendientes de despliegue: [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md). El checklist específico de TPV mantiene la matriz detallada.

## Revalidación de backlog y seguridad del calendario — 2026-12-03

- [Verificado en GitHub] `main` está en `4a72c2cc5293376d0bd761de656ff5bfea18c07d`; PR #898–#902 están fusionadas. #791 ya estaba cerrada.
- [CI GitHub — SHA `4a72c2cc`] Backend offline quality gates SUCCESS ([run 47203703742](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47203703742)); Secret scanning SUCCESS ([run 47203703557](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47203703557)).
- [Inventario GitHub — 2026-12-03 21:15 UTC] 22 issues abiertas y 0 PR abiertas. No se cerró ninguna: las candidatas con código corregido aún tienen criterios pendientes de Wix Runtime, conciliación o integración externa. Se actualizó #442 con el resultado y #173 con evidencia de implementación Capa 3 existente y sus gates externos pendientes.
- [Verificado en código] `#html1.txt` valida ahora los mensajes entrantes contra el único `parentOrigin` HTTPS resuelto; si no puede resolverlo, rechaza tanto mensajes entrantes como envíos. No acepta una allowlist de orígenes como fallback entrante.
- [Verificado por test de contrato offline] `widget.handshake.contract.test.mjs` cubre que la validación entrante falla cerrada cuando falta `parentOrigin`. Esto no acredita navegador Wix ni Runtime autenticado.
- [Publicación CLI Wix, SHA `4a72c2cc`] La publicación terminó correctamente; Wix advirtió de cambios de diseño más recientes en Editor. No se confirmó que esos cambios de Editor/widget estén sincronizados ni se ejecutó Preview/Runtime.
- [No ejecutado] No se llamó a Microsoft Graph, no se escribieron datos Wix y no se realizaron reservas, pagos ni movimientos.

**Estado:** repositorio/CI actualizado en GitHub; Runtime, sincronización del widget en Editor y entrega real SharePoint siguen sin acreditarse. El estado operativo/comercial continúa **NO-GO**.

## Actualización de bridge, UX y comprobación online — 2026-12-03

- [Verificado en código] El widget TPV y el controlador comparten ahora la allowlist de operaciones; `CUSTOMER_BOOKINGS` queda habilitada como lectura y `SESSION_CLOSE` sale de la tabla de timeouts porque no es una operación del contrato actual.
- [Verificado en código] `MM_READY` recibe un `MM_CONTEXT` de acuse `PENDING` con nonce, protocolo y correlación; no concede permisos. El contexto final conserva el nonce y es el único que aplica permisos e inicializa el widget.
- [Verificado en código] El controlador usa los límites de contexto de `PROTOCOL_UI`; el widget muestra estado de carga y espera ese límite más un margen antes de anunciar timeout.
- [Verificado en código] Avisos cuyo resultado puede estar pendiente o requiere conciliación permanecen visibles hasta que el usuario los cierre y usan `role=alert`/`aria-live=assertive`.
- [GitHub Actions — commit `f226dabf`] Backend offline quality gates SUCCESS: Layer 1 = 37 suites / 476 PASS; Layer 2 = 17 suites / 277 PASS; suite completa = 105 suites / 957 PASS; verificaciones SDK y ESLint SUCCESS. [Secret scanning](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47024770475) SUCCESS. [Quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47024770414) SUCCESS.
- [CI local focalizada] TPV widget contract: 24/24; handshake: 4/4; consumidores de SDK_CONFIG: 1/1. ESLint directo sobre los módulos JavaScript modificados y `git diff --check`: PASS. La ejecución local global `npm run lint` fue interrumpida por el entorno (código 143); el ESLint de CI sobre el commit publicado sí pasó.
- [Comprobación HTTP pública, solo lectura] El catálogo `/reserva-online` devuelve servicios y enlaces de reserva. La extracción de `/booking-calendar/corte-de-autor-styling` no mostró contenido utilizable y `/tpv` solo expuso una imagen en la respuesta consultada; esto no acredita el renderizado de navegador ni un fallo definitivo de las páginas.
- [No comprobado] No se ejecutó Wix Preview/Runtime autenticado: `WIX_PREVIEW_URL` y `WIX_STORAGE_STATE_B64` no están configurados en este entorno. No se invocaron WebMethods, ni se crearon citas, pedidos, pagos, movimientos o cierres. El commit de GitHub no está publicado/sincronizado en Wix.

**Estado:** correcciones de bridge/UX publicadas en GitHub (`f226dabf`) con CI offline y secret scanning PASS; aceptación Runtime sigue **NO EJECUTADA** y TPV operativo/comercial **NO-GO**. Ver [auditoría de actualización TPV del 03-12](audits/2026-12-03-tpv-runtime-and-widget-update.md).

---

## Decisión de TPV y revisión focalizada — 2026-12-03

- [Decisión del propietario] Se mantiene el TPV propio; el cobro se completa en un datáfono externo y el operador confirma el resultado antes de anotar el pago offline en Wix.
- [Decisión del propietario, 03-12-2026] Ticket Z bloquea mientras exista una venta pendiente; cada pedido debe cobrarse o cancelarse y conciliarse antes del cierre. El writer aplica el guard bajo lock y preserva replay/reparación de un Z ya persistido. Prueba offline focalizada; Runtime pendiente.
- [Verificado en código/offline] El controlador y widget exponen `SALE_COLLECT_PAYMENT` para registrar en Wix un pago ya recibido/confirmado fuera del TPV y `SALE_CANCEL_PENDING` para cancelar pedidos pendientes sin selección/pago. La cancelación valida identidad/importe/estado, restituye stock con Wix Orders y persiste `CANCELADA` tras auditar; el cobro usa el importe CMS y exige ledger/auditoría. Ambas rutas usan lock; Runtime sigue pendiente.
- [Verificado en código] El reintento de cobro repara las auditorías idempotentes de venta, pedido y pago antes de liberar `requiresReconciliation`; errores de validación anteriores a persistir la selección no se etiquetan como persistidos. La UI separa y expone `auditErrorCode` y `paymentErrorCode`. Esto no sustituye pruebas de comportamiento por medio ni Runtime.
- [Verificado en código] `SALE_READBACK` prioriza `paymentStatus` del pedido Wix y marca conciliación requerida si Wix lo muestra pagado/cancelado mientras CMS aún conserva `PENDING_PAYMENT`; la UI no ofrece cancelar salvo read-back `NOT_PAID`.
- [CI offline local] `npm test`: 107 suites / 966 PASS / 0 FAIL; `npm run lint` y `git diff --check`: PASS. La cobertura confirma contratos y comportamiento con fixtures; no equivale a Preview/Runtime ni a una verificación de existencias/automatizaciones Wix.
- [Límite del contrato] Wix `Add Payments` registra un pago ya recibido; no captura ni autoriza el cargo y no integra el TPV con el datáfono. No afirmar que existe captura por Wix Payments desde el TPV custom.
- [Verificado en código y pruebas focalizadas] Una venta `PENDING` ya persistida libera `tpv_key_SALE`; un resultado incierto conserva la clave para conciliación. La auditoría de pago usa el método seleccionado (`EFECTIVO`, `TARJETA` o `BIZUM`), no un valor fijo.
- [Pruebas offline] `tpv-ui.qa-source.test.mjs`: 9/9 PASS; `tpv.web-modules.contract.test.mjs`: 43/43 PASS. No acredita Wix Preview/Runtime ni el cobro real en terminal.
- [Pendiente] Matriz de roles, alcance comercial, documento de salida, devoluciones, revisión de automatizaciones y Runtime aislado. No se ejecutaron escrituras Wix ni se cambió la configuración del proveedor.

Ver decisión detallada en [baseline Hito 4 — actualización 03-12](audits/2026-12-01-hito4-tpv-decision-baseline.md).

---

## Revisión de cumplimiento contra checklist viva — 2026-12-03

- [Estado actualizado; código y CI offline] TPV-31: las exportaciones activas de movimientos y auditoría se trasladaron a `tpvExport.web.js`, usan cursor keyset de hasta 250 registros y el widget recorre todas las páginas antes de descargar el CSV. Las rutas antiguas con lecturas de hasta 10.000 registros se retiraron. Preview/Runtime y volumen real del CMS siguen sin validar.
- [Verificado en código] Se revisó `docs/TPV-REGISTROS-CHECKLIST.md` contra el código de TPV en la rama #884. Se corrigieron los estados de TPV-3, TPV-29, TPV-31, TPV-32, TPV-34 y TPV-38, y la descripción de B3.
- [Verificado en código] Se identificó que el writer puede crear una intención pendiente y pedido Wix `APPROVED/NOT_PAID`, pero no hay flujo conectado de cobro posterior (`COLLECT_PAYMENT`) ni cancelación automática del pedido no pagado. `cancelTpvNativeOrder()` no tiene llamadores TPV.
- [Estado actualizado 2026-12-03; verificado en código y pruebas focalizadas] `keyedAction()` libera `tpv_key_SALE` cuando la venta `PENDING` está persistida y conserva la clave para un resultado incierto. Una venta nueva no hereda la clave ya consumida.
- [Estado actualizado 2026-12-03; verificado en código y pruebas focalizadas] `appendSalePaymentAudit()` registra el método real guardado en la selección de pago, incluidos TARJETA/BIZUM.
- [Supersedido por la actualización TPV-31] En la revisión del 2026-12-03 el controlador aún usaba exportaciones de `tpvMovimientos.web.js`; la ruta ahora está migrada a consultas paginadas.
- [Verificado en código + CI offline] El bridge TPV (`#htmlTPV.txt`) falla cerrado si no resuelve un origen permitido. El widget de calendario (`#html1.txt`) ahora acepta solo candidatos HTTPS de dominios permitidos y no conserva fallback `targetOrigin="*"`. `widget.handshake.contract.test.mjs`: 4/4 PASS. Runtime sigue pendiente; la limitación de `event.origin` en el wrapper Wix TPV es un asunto distinto.
- [Verificado en código] `exportarAuditoriaTPV()` usa `resolveTpvContext()`; no es ADMIN-only. PR #884 fusionada el 03-12-2026; el merge normaliza alias de roles y alinea capabilities comunes de operadores autorizados.
- [No comprobado] Aunque PR #884 está fusionada, no se acredita con ello Wix Runtime/Preview autenticado, inventario/Orders Settings ni revisión del historial de automatizaciones.

**Veredicto actualizado:** TPV V1 parcialmente alineada; release productivo **NO-GO**. La política de Ticket Z queda decidida y protegida en código, pero sigue pendiente una ruta integrada y verificable para cobrar/cancelar y conciliar ventas pendientes. Prioridades P0 restantes: ciclo de resolución de ventas pendientes; corrección de auditoría de método de pago. P1: conectar exportación paginada y cerrar la política de origen opaco. Runtime E2E y conciliación CMS/Orders siguen obligatorios.


## Actualización de alineación individual TPV — 2026-12-03

- [Verificado en código] Se ha creado `docs/audits/2026-12-03-tpv-40-point-checklist-alignment.md`, que alinea individualmente los 40 puntos de `bugstpv.md` y cruza los hallazgos B1–B11 con los módulos vigentes.
- [Verificado en código] `bugstpv.md` queda marcado como histórico y enlaza la matriz vigente; no se han borrado sus diagnósticos originales.
- [Verificado en código] El Test Mode del checkout Wix no convierte en `demo=true` los pedidos POS creados por `orders.createOrder()`. El writer TPV usa Create Order + Add Payments offline; los pedidos pueden tener efectos de inventario y automatizaciones. Payload solicita desactivar notificaciones nativas de comprador/negocio.
- [Verificado en código] El cálculo fiscal exige `detail.taxGroupId` GUID en `mapTpvTaxCalculation()` antes de persistir la venta; la sospecha inicial de clasificación fiscal tardía queda descartada.
- [Supersedido por verificación focalizada 2026-12-03] El bug #29 ya no está presente en el código comprobado: la clave se libera tras una respuesta pendiente persistida; las respuestas inciertas mantienen la clave para read-back/conciliación.
- [Supersedido por la actualización TPV-31] El export conectado consultaba colecciones hasta 10.000 registros; el flujo activo ahora usa cursor keyset y recorre todas las páginas antes de descargar. No hay validación Preview/Runtime.
- [Verificado en código] `exportarAuditoriaTPV()` ya usa `resolveTpvContext()`; el crash histórico por `requireCajero` está corregido. Falta que la UI exponga específicamente un fallo de persistencia de auditoría.
- [Verificado en código] Ticket X es de solo lectura y no se persiste como histórico. Ticket Z sí persiste registro, movimiento CIERRE y proyección de CajaActual; no es un cierre fiscal (`fiscalLedgerWritten: false`).
- [No comprobado] No se ejecutó Preview/Runtime ni se crearon pedidos, pagos, devoluciones, movimientos o cierres. No se consultaron automatizaciones ni stock actual. El modo test se registra como comunicado por el propietario; no se volvió a leer Checkout Settings.
- [No comprobado] No hay nueva ejecución GitHub Actions asociada al HEAD documental de esta actualización; CI no debe marcarse PASS por esta revisión.

**Prioridades vigentes:** La retención de `tpv_key_SALE` tras una venta pendiente persistida y el método de pago en auditoría están corregidos en el código verificado y cubiertos por pruebas focalizadas. Ticket Z ahora bloquea pendientes, pero aún no existe flujo integrado para resolverlas. Siguen pendientes exponer con claridad fallos de auditoría, paginar/filtrar exportaciones y ejecutar Runtime aislado. TPV permanece **NO-GO** hasta cerrar los gates correspondientes.


**Main HEAD verificado por comparación GitHub:** `17e83569e78b33df3662b99826758be056ca7369`. La referencia anterior `24642ada2a808d14fbccd9a04c92a400c189b814` está un commit por detrás.
**PR #881:** auditoría de alineación fusionada; documento `docs/audits/2026-12-02-tpv-spec-code-alignment.md`.
**PR #882:** limitador GCRA distribuido de escrituras TPV fusionado: `0b0d40cc2af439a89bca11e086bad2630cad1212`.
**PR #883:** limitador GCRA distribuido de lecturas TPV fusionado: `57ed08fecb2126783cc1a78d5d8a8de0ec74579f`.
**PR #884:** fusionada el 03-12-2026 mediante `9f61463f774ff86822297a4b430ac1ba64dc127b`; normaliza variantes reales de `MapaStaff.rolWebsite` y alinea especificación/checklist con acceso común de los tres roles. La aceptación Runtime sigue pendiente.
**Especificación:** `ESPECIFICACIÓN TÉCNICA TPV.md` enlaza ahora esta auditoría vigente; `docs/INDEX.md` incluye la entrada documental.

## Alineación de seguridad TPV — PR #882

- [Verificado en código] Se añade `RATE_LIMITS.TPV_WRITE`: 20 solicitudes por operador autenticado cada 5.000 ms.
- [Verificado en código] `enforceTpvRateLimit(operatorId, traceId)` usa el rate limiter GCRA persistente existente; el identificador de operador se somete al mismo proceso de hash antes de persistir el estado.
- [Verificado en código] Se aplica antes de las escrituras financieras: `abrirSesionCaja`, `registrarVenta`, `registrarMovimientoCaja`, `generarCierreZ` y `solicitarDevolucionTPV`.
- [Verificado en código] La denegación devuelve `RATE_LIMITED`; fallos de almacenamiento del rate limiter no se interpretan como permiso.
- [Verificado en código] Se incorpora `tpv.write-rate-limit.contract.test.mjs` en Layer 1 y se actualiza el contrato SSOT de `RATE_LIMITS`.
- [Verificado en código — PR #883] Las lecturas, catálogo, consultas, Ticket X, auditoría y exportaciones TPV aplican la superficie `TPV_READ` (60 solicitudes/5 segundos por operador). Se cubren `CASHIER_STATE`, preparación/lectura de ventas, movimientos, resumen, Ticket X, catálogo, CRM, reservas, opciones/cálculo de devolución, permisos, auditoría, configuración y exportaciones.
- [No comprobado] El límite no ha sido probado en Wix Runtime autenticado; no se ha invocado ningún WebMethod TPV ni se han generado registros RATE_LIMIT desde esta intervención.

## Verificación GitHub Actions — HEAD PR #882

- [Ejecutado en GitHub Actions] Backend quality gates SUCCESS: Layer 1 = 37 suites / 471 PASS / 0 FAIL; Layer 2 = 17 suites / 277 PASS / 0 FAIL; suite completa = 105 suites / 952 PASS / 0 FAIL.
- [Ejecutado en GitHub Actions] Verificaciones SDK cart, transactions y TPV: SUCCESS; ESLint: SUCCESS; publicación del estado requerido: SUCCESS.
- [Ejecutado en GitHub Actions] TPV workflow static contract: SUCCESS. La ejecución autenticada y sus pasos dependientes de sesión de navegador fueron SKIPPED.
- [Ejecutado en GitHub Actions] Gitleaks full-history scan: SUCCESS.
- [Ejecutado en GitHub] PR #882 fusionada por squash: `0b0d40cc2af439a89bca11e086bad2630cad1212`.
- [No comprobado] Wix Preview/Runtime autenticado y comportamiento real de la persistencia GCRA en CMS.

## Verificación GitHub Actions — HEAD PR #883

- [Ejecutado en GitHub Actions] Backend quality gates SUCCESS: Layer 1 = 37 suites / 473 PASS / 0 FAIL; Layer 2 = 17 suites / 277 PASS / 0 FAIL; suite completa = 105 suites / 954 PASS / 0 FAIL.
- [Ejecutado en GitHub Actions] SDK checks, ESLint y contrato estático TPV: SUCCESS.
- [Ejecutado en GitHub Actions] Gitleaks full-history scan: SUCCESS.
- [Ejecutado en GitHub] PR #883 fusionada por squash: `57ed08fecb2126783cc1a78d5d8a8de0ec74579f`.
- [No comprobado] Wix Preview/Runtime autenticado; los pasos E2E autenticados no se ejecutaron.

## Estado de aceptación

**TPV: NO-GO operativo/comercial.** El rate limiting de lecturas y escrituras está implementado y CI offline aprobado. Siguen pendientes Runtime autenticado, verificación real de paridad de acceso de los tres roles, conciliación E2E, recuperación completa y los bloques funcionales/fiscales pendientes. No existe matriz diferenciada por rol en el alcance aprobado.

---

## Estado histórico — PR #880 SESSION_OPEN (2026-12-02)

**Main HEAD:** `ce47710bf1b1a7433a9fd06c9c0f9b758e400d7a` (squash de PR #880).
**PR #880:** MERGED.
**Rama:** `fix/tpv-session-open-readback-2026-12-02`.

## SESSION_OPEN — cambio integrado

- [Verificado en código] `abrirSesionCaja()` inicializa la caja únicamente como efecto explícito de SESSION_OPEN, bajo los locks existentes, y antes de responder SUCCESS relee sesión, movimiento físico, auditoría y snapshot de caja.
- [Verificado en código] La sesión virtual se valida por `sessionId`, estado e importe; los movimientos por `idempotencyKey`; auditoría por `dedupeKey`; la proyección exige `projectionStatus=CANONICAL`, estado `ABIERTA` y el mismo `sessionId`.
- [Verificado en código] Si cualquier read-back falta, responde `TPV_SESSION_OPEN_READBACK_INCOMPLETE`, con resultado incierto y necesidad de conciliación. No informa éxito con persistencia incompleta.
- [Verificado en código] La identidad Wix `USER` ADMIN puede operar sin resource Bookings; un `MEMBER` requiere mapeo único válido en `MapaStaff`. Bookings V2 DISCONNECTED no bloquea por sí solo al colaborador USER ADMIN. La identidad concreta debe verificarse en Runtime.

## Verificación GitHub Actions — HEAD de PR #880

- [Ejecutado en GitHub Actions] Backend offline quality gates SUCCESS: Layer 1 = 36 suites / 470 PASS / 0 FAIL; Layer 2 = 17 suites / 277 PASS / 0 FAIL; suite completa = 104 suites / 951 PASS / 0 FAIL; SDK checks y ESLint SUCCESS; npm audit step SUCCESS.
- [Ejecutado en GitHub Actions] Wix TPV workflow static contract SUCCESS. Los pasos de URL Runtime, autorización E2E, decode de storage state y ejecución autenticada fueron SKIPPED por ser una ejecución PR sin credenciales.
- [Ejecutado en GitHub Actions] Gitleaks full-history scan SUCCESS.
- [Ejecutado en GitHub] PR #880 fusionada por squash: `ce47710bf1b1a7433a9fd06c9c0f9b758e400d7a`.
- [No comprobado] CI post-merge disparada por evento push: no se observó workflow run para el SHA de merge en la consulta realizada. Los gates completos anteriores corresponden al HEAD exacto de la PR, que fue el commit fusionado.
- [No comprobado] Wix Preview/Runtime autenticado, WebMethod real, read-back real en CMS y apertura efectiva de sesión. No se ha ejecutado SESSION_OPEN ni se ha escrito ningún registro durante esta intervención.

## Bloqueos restantes para aceptación Runtime / comercial

1. Ejecutar el workflow autenticado `wix-tpv-preview.yml` con URL Preview y `STORAGE_STATE_B64` válido. Esta integración no dispone de acción para despachar `workflow_dispatch` ni invocar directamente WebMethods Velo autenticados.
2. Confirmar el sitio QA designado y el alcance de escrituras autorizado. Registrar LIVE/SANDBOX cuando pueda verificarse, sin exigir Sandbox. Auditar por separado efectos de Wix Apps y automatizaciones antes de cada caso.
3. Ejecutar primero read-only autenticado; validar identidad USER/MEMBER y bridge real.
4. Solo tras demostrar aislamiento, ejecutar E2E de apertura, lectura de sesión, movimientos, auditoría y proyección. No abrir caja en el sitio Published como sustituto de Preview.
5. Mantener las tres compensaciones `PENDING_RECOVERY` sin reintento hasta conciliación fiscal/manual y conservar los ledgers append-only.

**Estado:** PR integrada y CI offline PASS. SESSION_OPEN está reforzado en código, pero Runtime autenticado y E2E con persistencia siguen **NO EJECUTADOS**. La aceptación comercial/operativa TPV permanece **NO-GO**.

---


**Rama de intervención:** `fix/tpv-cms-contracts-2026-12-02`  
**PR #878:** merged (squash).  
**Main HEAD:** `dfbf6a4101cf1f7306bd95f191716d04ac9a6801`.

- Wix CMS consultado en sitio publicado. Conteos: `CajaActual=0`, `MovimientosCaja=0`, `TransaccionesTPV=0`, `HistoricoCierresZ=1`, `ControlOperativo=104`.
- El cierre Z QA y los históricos ControlOperativo se conservan; no se borró ni reescribió ningún item.
- `CajaActual`: bootstrap ampliado a los 79 campos de negocio con defaults tipados. Inicialización Runtime todavía NO ejecutada.
- `ControlOperativo`: los 104 items tienen `controlType`, `dedupeKey`, `traceId` y `payload` válidos. Nueve items mantienen campos raíz legacy (`ownerToken`/ `recordNature`); son seis claims completados y tres evidencias QA, conservadas. Tres compensaciones siguen `PENDING_RECOVERY`.
- Los contratos nuevos de `TPV_SESSION_LOCK` y `TPV_REFUND_LOCK` se validan estrictamente; no hay locks TPV activos registrados.
- `MovimientosCaja`: flags CMS `required=false` para `numSerieFactura`, `tipoFactura`, `fechaExpedicionFactura`, `tipoImpositivo`; revisión 114. `fiscalPeriod` sigue obligatorio. Los writers TPV generan `YYYY-MM` en `Europe/Madrid`; el flujo fiscal mantiene su validación propia.
- `TransaccionesTPV`: revisión CMS 8; `operatorResourceId` pasa a opcional para Wix `USER` ADMIN sin resource Bookings. El writer incorpora `createdAt` y `subtotalNetoMinor`, que faltaban pese a ser obligatorios en CMS. No se han insertado ventas.
- Dato histórico de Bookings V2: Marian, Andrea y Alba figuraron como `DISCONNECTED`. **Corrección vigente tras PR #880:** ese estado no bloquea por sí solo a colaboradores Wix `USER` ADMIN sin resource Bookings; las identidades `MEMBER` sí requieren mapeo único válido en `MapaStaff`. La identidad autenticada concreta debe verificarse en Runtime; no afirmar bloqueo sin esa comprobación.
- La integración Wix no puede invocar el WebMethod backend; no se ha usado REST para insertar el singleton. No se ha abierto sesión ni generado movimiento/factura/cierre.
- CI [Ejecutado en GitHub Actions] en `7285da2aec44347d384bef9e88bbdada9466a2cd`: Layer 1 35 suites/469 PASS/0 FAIL; Layer 2 17 suites/277 PASS/0 FAIL; suite completa 103 suites/950 PASS/0 FAIL; ESLint SUCCESS. TPV static contract y secret scanning SUCCESS. Wix Runtime autenticado no ejecutado.
- Compensaciones: los pedidos nativos #10033 (18,15 €) y #10032 (92,45 €) indican `channelInfo.type=POS`; el primero está `FULLY_REFUNDED` con refund `SUCCEEDED`, el segundo `PAID/APPROVED`. La cola #10033 no guarda `sourceChannelType=WEB` y el refund no tiene payload rectificativo; #10032 es mixto y MANUAL. `MapaStaff` no contiene `CONFIG_SISTEMA_FISCAL`. No reintentar ni marcar ejecutado hasta conciliación fiscal manual.

Auditoría detallada: `docs/audits/2026-12-02-tpv-cms-contracts.md`.

---

> **ANTECEDENTE — 02-12-2026 (estado anterior a PR #878; sustituido por el bloque vigente superior)**
> Main: `4aaf317b49c2ef4590daaa7cfe2c63e085c29c38` (squash de PR #871, sobre `28d4e3d`). PR #871 corrige un `no-undef` real que bloqueaba el build de Wix: `src/backend/tpv/tpvRefunds.web.js` usaba `TPV_PAYMENT_METHOD` sin importarlo. Una línea; sin cambio de lógica ni contrato.
> **PREVIEW ejecutado; Runtime no.** `wix preview --source local` PASS (`https://wix.to/pdQaRwo`). Tras el merge, `wix preview --source remote` PASS (`https://wix.to/vxIHCBL`, revisión 2, `branchId=cdc0faca-…`); el preview carga la home con título correcto. No se ha publicado ni se ha escrito CMS, Bookings u Orders.
> **Read-back de conexión:** antes del fix, el build remoto falló en `backend/tpv/tpvRefunds.web.js` líneas 306/307/308/341/342/343/356/357…, idénticas a `main@4223013`. El código remoto del sitio era, por tanto, el de `main`. Tras el merge, el build remoto compila.
> **Límite de la verificación:** no se ha inspeccionado la UI de Git Integration (el panel Velo ofrece "Activar" y GitHub exige sudo/2FA para ver la instalación de la app). La conexión se acredita por build remoto; **no** está probada la sincronización automática de pushes futuros ni que `#htmlTPV` exista en `/tpv`.
> **CI:** `main@4aaf317` Backend quality gates SUCCESS (run `46933031623`, dispatch manual). Los eventos `push`/`pull_request` generados desde este equipo no dispararon workflows: los dos checks requeridos de #871 se publicaron tras ejecutar el gate real sobre el mismo SHA (run `46932377969`) y `gitleaks` local del rango `28d4e3d..803cf83` (0 fugas).
> **Sigue igual:** `STATIC` + `CI offline PASS` + `PREVIEW` anónimo; Runtime/E2E autenticado NO EJECUTADO (falta `storageState`), perfiles Bookings Marian/Andrea/Alba `DISCONNECTED`, HTML Component no verificado. Release: **NO-GO**. PR #870 (anexo teórico duplicado en la especificación) sigue abierta y en conflicto; no se ha tocado.
>
> ---

> **ACTUALIZACIÓN AUTORITATIVA — 02-12-2026 (cierre de sesión; especificación alineada con el código)**
> Main: `50b10a6585b8faf1316113330f985138da1b4b24` (squash de PR #867). Historial inmediato: `57fc696` (PR #865) y `477f636` (PR #866).
> CI post-merge en `50b10a6`: Backend offline quality gates SUCCESS (run `46907130430`) y Secret scanning SUCCESS (run `46907130908`).
> `ESPECIFICACIÓN TÉCNICA TPV.md` queda alineada con la nomenclatura real: correspondencia de módulos y mensajes, WebMethods exportados, mapeo `TPV_LOGICAL_*` → `TransaccionesTPV` / `MovimientosCaja` / `CajaActual` / `ControlOperativo`, sobre `{type,payload,messageId,requestId,version,bridgeId}` y respuestas `<TYPE>_RES`, estados, importes, idempotencia, auditoría, errores y capacidades reales. Marca como NO IMPLEMENTADO `PAYMENT_SIMULATE`, `OTHER_PAYMENT_REGISTER`, `PRINT_RECEIPT` y la reserva Bookings en ventas `SERVICIO`; aclara que `HistoricoCierresZ` y `LibroAsientosContablesDetalle` no son destino del Cierre Z TPV v3.
> Evidencia de esta sesión: `STATIC` + `CI offline PASS`. Wix Preview y Runtime **NO EJECUTADOS**; sin `storageState` autenticado no hay E2E. Perfiles Bookings Marian/Andrea/Alba siguen `DISCONNECTED` (dato heredado, no revalidado ahora). Release: **NO-GO**.
> Handoff vigente: [NEXT-SESSION 2026-12-02](NEXT-SESSION-2026-12-02.md).
>
> ---

> **ACTUALIZACIÓN AUTORITATIVA — 02-12-2026 (reconciliación de devoluciones)**
> Main anterior a esta PR: `4c44f9f9158dfd7768ad6258c0d138248fa39239`. PR #848/#850/#851/#852 integradas; PR #853 integrada (`4c44f9f`) con adaptador Wix de devolución manual. PR #855 corrige el contador de ventas de la proyección y está pendiente de CI.
> Esta PR detecta intents de devolución `PENDIENTE` en el ledger, no solo registros `CONFIRMADO`. Cierre Z y Ticket X pueden identificar una operación incompleta desde el primer evento.
> La finalización del flujo de devolución (WebMethod, orquestación Wix + ledger + idempotencia + readback) sigue pendiente. No se habilita capability ni se ejecutan escrituras reales.
> ---

> **ACTUALIZACIÓN AUTORITATIVA — 02-12-2026 (reembolsos Wix)**
> Main anterior a esta PR: `90e2fdb611b58f57d66816a688d397034cfaee40`. PR #848/#850/#851/#852 integradas. Identidad Bookings ahora devuelve error accionable si todos los perfiles están desconectados; autorización intacta.
> Esta PR añade el adaptador SDK V2 para comprobar refundability, calcular el importe desde líneas Wix y marcar una devolución manual de efectivo mediante `orderBilling.refundPayments` con `externalRefund:true`. No llama al proveedor ni mueve dinero; requiere que el efectivo se haya devuelto físicamente antes de marcarlo en Wix.
> La PR no activa la capability `requestRefund`, no conecta el controlador y no habilita reembolsos en producción. La orquestación idempotente/ledger/readback queda como siguiente bloque; Wix Runtime no ejecutado.
> ---

> **ACTUALIZACIÓN AUTORITATIVA — 02-12-2026 (identidad TPV)**
> Main anterior a esta PR: `c9c1efd0f9f4a7b8be4b6a3d02da18608f7de813`. PR #848, #850 y #851 integradas. Ticket X detecta devoluciones incompletas, declara `totalOperations`/`truncated:false` tras consultas exhaustivas y no afirma integridad global (`NO_KNOWN_INCIDENTS`).
> Auditoría Wix: Marian, Andrea y Alba están `DISCONNECTED`. Esta PR añade diagnóstico explícito `STAFF_IDENTITY_NOT_CONNECTED` sin conceder acceso ni sustituir el vínculo Bookings por email/nombre. Acción manual sigue siendo conectar los perfiles desde Bookings > Personal.
> Wix Runtime y E2E autenticado siguen NO EJECUTADOS; el sitio está Published. Las escrituras persistentes de QA están autorizadas por `QA-TESTING-POLICY`; esta autorización no equivale a habilitar operaciones comerciales/productivas. No declarar Fase 1 cerrada hasta obtener evidencia Runtime.
> ---

> **ACTUALIZACIÓN AUTORITATIVA — 02-12-2026 (Fase 1)**
> Main anterior a esta PR: `25ac4995f030fafe7b38eb7df504ab8121d077ef`. PR #848 integrada (`c948077`): Ticket X incorpora detección de devoluciones pendientes. PR #850 integrada (`25ac499`): hooks `ControlOperativo` alineados con `recordNature` y `recordTimestamp`; CI Layer 1, Layer 2, suite offline, SDK checks, ESLint y Gitleaks SUCCESS en su HEAD.
> Dossier aportado por el propietario desde clon local (01-12): 99 suites / 898 tests PASS; ESLint limpio; 3 contratos SDK PASS; 0 imports sin resolver. Evidencia aportada, no reejecutada por esta intervención.
> Auditoría Wix: Marian, Andrea y Alba están `DISCONNECTED` en Bookings. El backend exige vínculo de identidad Bookings coincidente con el miembro autenticado; no se sustituye por email/nombre ni se relaja autorización. Conectar los tres perfiles desde Bookings > Personal.
> **TPV Fase 1: PARCIAL / NO CERRADA.** Wix está Published; Preview autenticado, aislamiento de datos, E2E y paridad del código desplegado no verificados. No se han ejecutado ventas, pagos, devoluciones ni escrituras CMS desde esta intervención.
> ---

> **ACTUALIZACIÓN AUTORITATIVA — 02-12-2026**
> Main: `c948077df982959c01d9ed418ffc17b88caf9e31` (actualización posterior de esta intervención se registrará tras merge).
> PR #848 integrada: Ticket X sigue siendo read-only y expone `pendingRefundsCount`, `reconciliationStatus`, `integrityStatus` e incidencia `PENDING_REFUNDS`. CI de PR y post-merge: Backend quality gates, contrato estático Wix TPV y Gitleaks SUCCESS.
> **Dossier local del propietario (01-12-2026):** 99 suites / 898 tests PASS, ESLint sin errores/avisos, 3 contratos SDK PASS, 0 imports sin resolver en `src`. Estos resultados proceden del clon local indicado por el propietario; no se han vuelto a ejecutar desde esta integración.
> **Wix Runtime:** NO EJECUTADO. El sitio está publicado; no hay evidencia de Preview autenticado, aislamiento de CMS/Apps ni E2E. No declarar producción ni MVP comercial GO.
> **Bloqueo de identidad confirmado por auditoría Wix:** Marian, Andrea y Alba figuran como `DISCONNECTED` en Bookings. La resolución backend exige identidad Bookings conectada y coincidencia con el miembro autenticado. No se relaja esa autorización; los tres perfiles deben asociarse desde Wix Bookings > Personal.
> **Desfase CMS confirmado:** la colección `ControlOperativo` tiene campos físicos `recordNature` y `recordTimestamp` que no estaban incluidos en la allowlist del repositorio. PR en curso añade ambos y normaliza `recordTimestamp` en hooks. No se ha escrito CMS.
> **TPV Fase 1: PARCIAL / NO CERRADA.** La asociación de personal y Preview autenticado son dependencias externas necesarias para Runtime. Las secciones históricas inferiores se conservan como registro; este bloque prevalece.
>
> ---

> **ACTUALIZACIÓN AUTORITATIVA — 01-12-2026**
> Main: `dcfd8d193f99808a5a1dcadf7d4d71b252fecd61`.
> **PR #838, #839 y #840 integradas**: documentación V1 alineada; bootstrap de CajaActual eliminado del handshake y conservado en `SESSION_OPEN`; fallback de `randomToken()` normalizado a UUID v4 para idempotencia `SALE_REGISTER`.
> **CI post-merge main**: Backend quality gates SUCCESS (run `46716059840`); Gitleaks SUCCESS (run `46716059066`). En PR #840: 100 suites / 924 PASS / 0 FAIL; Layer 1: 32 suites / 443 PASS; Layer 2: 16 suites / 273 PASS; SDK checks y ESLint SUCCESS. PR #839: Backend quality gates y contrato estático TPV SUCCESS.
> **Wix**: GetSiteContext confirma Marian Madrid Published, Velo enabled, Editor, Europe/Madrid, EUR; Stores Catalog V3, Bookings y Payments instalados. No se ha sincronizado ni desplegado este SHA de GitHub a Wix durante esta ejecución.
> **TPV Fase 1: PARCIAL / NO CERRADA**. Código y CI offline verificados; Preview autenticado, bridge real, WebMethods en Runtime, escrituras CMS y E2E siguen sin evidencia. Los pasos Runtime del workflow PR se omiten intencionadamente; no se han realizado ventas, pagos, cierres ni escrituras CMS.
> Detalle de cambios, pruebas, checklist y pendientes: [auditoría de ejecución Fase 1 TPV](audits/2026-12-01-phase1-tpv-execution.md).


---

> **ESTADO VIGENTE — 01-12-2026 05:52 Europe/Madrid:** `main=175a34dcb4133f047b6ab1e456d57e90f1b6822c`; Wix GetSiteContext confirma el sitio **Published**. El snapshot histórico que sigue, fechado 05:32 y referido a `e38cb71d...`, queda subordinado a la revalidación autoritativa incorporada al final de este documento. No usar la etiqueta Draft de bloques históricos como estado actual.

# Estado operativo vigente — 01-12-2026 (05:32 Europe/Madrid)

**Main:** `e38cb71d3da73c44a452daa66bb077f5c17c4590`. La fotografía siguiente prevalece sobre los bloques históricos inferiores, que se conservan como registro.

## CI / código

- PR #799 integrada: bridge HTML, nonce MM_READY/MM_CONTEXT, generador de storageState desacoplado del handshake y corrección `cross-spawn@7.1.0`.
- PR #800 integrada: modo bridge-smoke anónimo, navegación directa /tpv y diagnóstico seguro de iframes.
- PR #802 integrada: revalidación CitasF2/Bookings.
- PR #804 integrada: test de raíz `#htmlTPV.txt` resuelto por ruta de filesystem.
- PR #806 integrada: revalidación de Bookings Services V2.
- PR #807 integrada: marker append-only para handlers webhook exitosos que retornan sin marker.
- PR #810 integrada: generador local de storageState usa `waitUntil: "commit"` para evitar bloqueos de hidratación Wix.
- CI de PR #807: 99 suites / 898 PASS / 0 FAIL; Layer 1 432/432; Layer 2 262/262; SDK checks y ESLint PASS; Gitleaks PASS. Post-merge de main `e38cb71d3da73c44a452daa66bb077f5c17c4590`: Backend quality gates SUCCESS y Gitleaks SUCCESS. Post-merge de `9a1db5064e0c2a240c7463f00bb7bb14d936c397`: Backend quality gates SUCCESS y Gitleaks SUCCESS.
- `npm audit`: sin High/Critical tras `cross-spawn@7.1.0`; quedan 7 Moderate.
- PR #808: documentación Hito 3 en revisión, aún no integrada.

## Hito 1 — PARCIAL / NO CERRADO

- [Verificado en Wix, 01-12] Sitio **Published**, Editor clásico, Velo habilitado. API List Static Pages: página TPV ID `yl5th`, ruta `/tpv`.
- [Runtime bridge-smoke anónimo ejecutado] /tpv HTTP 200 y título TPV, pero `iframeCount=0`, un único frame principal, sin `#connLabel`; no llega a MM_READY/MM_CONTEXT. Cero WebMethods, pagos, refunds, Ticket Z ni escrituras. La página se documenta como admin-only; este resultado anónimo es inconcluso respecto a la presencia del componente.
- [Verificado en código] `src/pages/TPV.yl5th.js` corresponde al ID de página y busca `$w("#htmlTPV")`; si falta, registra `Missing HTML Component`. El propio fichero documenta la página como admin-only.
- [No comprobado] Que el HTML Component `#htmlTPV` exista en la página publicada y contenga el contenido de `#htmlTPV.txt` de main. El bridge-smoke anónimo no puede demostrarlo por la restricción admin-only.
- [Verificado en código] PR #810 deja el generador local con `waitUntil: "commit"` en landing, revalidación autenticada y /tpv; captura IndexedDB sin exigir bridge conectado.
- [Pendiente] Ejecutar el generador en equipo autenticado, actualizar `STORAGE_STATE_B64`, ejecutar read-only autenticado, obtener iframe/nonce/CASHIER_STATE y correlacionar SHA.
- El secreto `STORAGE_STATE_B64` actual es inválido para Playwright; CLI_API_KEY autentica Wix CLI, pero no sustituye sesión de navegador.

## Hito 2 — PARCIAL / NO CERRADO

- #523: 14 CitasF2 vs 14 Bookings nativos; 7 estados coinciden, 7 divergen (6 nativos CANCELED y 1 CREATED). El cron de reconciliación está en main y `jobs.config` lo programa en minutos 15/45, pero no hay evidencia live de que esté desplegado/ejecutado. No se ha forzado.
- Dos reservas canceladas pagadas siguen nativas PAID y CMS paymentStatus PENDING_LEDGER; revisión financiera pendiente. No se ha tocado ledger ni refund.
- #522: 94 servicios nativos APPOINTMENT y 94 filas SERVICE; 70 visibles sin discrepancias; 24 ocultos, con 8 diferencias IN_PERSON más restrictivas en CMS. No se amplían permisos ni flags sin decisión de negocio.
- #188: Writer dual, My Bookings/My Orders y ownership siguen pendientes Runtime.

## Hito 3 — PARCIAL / NO CERRADO

- #210: ruleset `main-branch-protection` activa, PR obligatoria, checks Backend quality gates + Gitleaks, cero bypass.
- #261: Get Permissions 01-12 confirma Insert/Update/Remove PRIVILEGED en MovimientosCaja, LibroAsientosContablesDetalle, RegistrosHorariosStaff y HistoricoCierresZ (Read CMS_EDITOR solo en HistoricoCierresZ). PaquetesGestoria no existe en el inventario actual (WDE0025). Falta prueba Runtime CMS_EDITOR denegado y writer backend autorizado.
- #290: 36 claims COMPLETED y 18 markers; 17 pares exactos, 19 claims eCommerce no-op sin marker y 1 marker legacy de tipo ORDER_REFUND_STATUS_UPDATED con el mismo eventId que un claim ORDER_PAYMENT_STATUS_UPDATED. PR #807 garantiza marker fallback en futuras entregas; no se backfillean ni replayan eventos históricos.
- #520: inventario completo paginado: 160 automations; 153 INACTIVE y 7 ACTIVE. Las 7 ACTIVE son PREINSTALLED, individualmente verificadas con Get Automation, todas `disableStatusChange=true`, dos `readonly=true`. Wix confirma que la API pública no expone éxito/historial de ejecuciones; run log solo en Builder UI. No se disparó ni modificó ninguna.

## Hito 4 — decisión de plataforma cerrada; aceptación funcional pendiente

- #791: issue cerrada tras decisión del propietario de mantener TPV propio con datáfono externo; Wix Add Payments registra el cobro ya recibido, no autoriza el terminal. Esto no resuelve Runtime, la matriz funcional ni la semántica pendiente de `acceptPayment`.

**Intervención 01-12:** solo cambios GitHub mediante PR y consultas Wix read-only. No se publicaron cambios Wix, no se escribieron CMS/Bookings/Orders, no se hicieron pagos/refunds, movimientos de caja, cierres Z ni ejecuciones de automatizaciones.

---

## Hito 2 — estado integrado al 30-11-2026

**Estado: PARCIAL — implementación Capa 0 integrada; Runtime y reconciliación de datos pendientes.**

- PR #783 integrada en main (merge SHA 32e5f000f5dfdcddfc749a58dc34b6142ca918e7): corrige el ticket de venta persistida (Total de venta), conecta PAYMENT_SIMULATE al bridge HTML Component y actualiza contratos estáticos obsoletos. Simulador determinista: sin PSP, CMS, Wix Orders/Payments, webhook ni ledger. CI: Layer 1 428/428; Layer 2 260/260; suite completa 98/892 PASS; SDK checks y ESLint PASS; secret scan SUCCESS.
- PR #784 integrada (merge SHA 524828c54032739576d651c9422bbd2eaf9932cd): cron reconcilia proyecciones CitasF2 existentes con todos los Bookings nativos CANCELED. Cambia solo bookingStatus y trazabilidad; conserva pagos e importes; alerta ante paid y dual incompleto; no cancela hermanas ni fabrica proyecciones. Suite específica 7/7 PASS; suite completa 98/895 PASS; Layer 1 431/431; Layer 2 260/260; secret scan SUCCESS.
- PR #785 integrada (merge SHA 84dc6b1cdefd4171a4234b4b1e8557b5f0d86a7f): cancelación SIMPLE pagada sin ledger fuente único crea recuperación FISCAL_LEDGER/PENDING_RECOVERY con procesador MANUAL antes del marker webhook. No inventa importe, impuestos, método, movimiento ni refund. Suite específica 7/7 PASS; suite completa 98/893 PASS; Layer 1 429/429; Layer 2 261/261; secret scan SUCCESS.
- PR #786 integrada (merge SHA 4e4779b3829d4a5fbb0594f86767d452c6125004): contrato offline de fase F2 oculta; F1 aplica gate público onlineBooking, F2 enlazada llega al Writer como OFFLINE y con importe proyectado cero. Suite específica 3/3 PASS; suite completa 98/892 PASS; Layer 1 428/428; Layer 2 260/260; secret scan SUCCESS.
- Issue #522 cerrado: lectura read-only 94/94 servicios correlacionados; 70 visibles sin discrepancias; 24 ocultos sin discrepancias ONLINE; ocho restricciones IN_PERSON de CMS más estrictas que Bookings se conservan como política propia, sin ampliar permisos ni cambiar flags. No queda un canal ONLINE expuesto que Bookings rechace.

### Pendiente para cerrar Hito 2

- [ ] #523 Runtime: confirmar registro/delivery de events.js en sitio publicado no productivo; ejecutar cron/reconciliación controlada y verificar read-back de las seis divergencias y demás proyecciones. No se ha ejecutado cron ni se han actualizado las 14 filas CitasF2.
- [ ] #523/#416: correlacionar individualmente orders, payments, refunds y compensaciones de las dos reservas canceladas pagadas (18,15 € y 92,45 €) antes de cualquier resolución financiera. Las compensaciones siguen pendientes; no se ha creado ledger ni refund.
- [ ] #188 Runtime: probar Writer Wix real con reserva dual F1/F2, Mis reservas, Mis pedidos, ownership por memberId, notificaciones y acciones nativas de cancelación/reprogramación. CI offline no acredita estos efectos.
- [ ] Hito 1 dependiente: sitio Wix GetSiteContext figura Draft; falta confirmar HTML Component efectivo, sesión QA autenticada Preview y artefacto PASS_READ_ONLY. CLI_API_KEY no sustituye STORAGE_STATE_B64 ni una sesión autenticada.
- [ ] Revalidar en Runtime con datos QA aislados y guardar IDs, trazas y artefactos. No publicar, mutar CMS/Bookings/Orders, ni emitir notificaciones/pagos para forzar tests sin entorno y autorización apropiados.

**Sin mutaciones Wix en esta pasada:** no se publicaron cambios, no se ejecutó el cron, no se tocaron CitasF2, bookings, pedidos, pagos, refunds, caja o ledgers, y no se enviaron notificaciones.

Auditoría: docs/audits/2026-11-29-hito2-readiness.md.

---

## Actualización 30-11-2026 — revalidación autónoma Hito 1

- [Verificado en Wix GetSiteContext] El sitio Marian Madrid figura como Draft, no Published. Prevalece esta lectura actual frente al apunte anterior que decía Published; no usar la URL pública /tpv como destino de QA sin verificar Preview.
- PR #746 integrada: simulador determinista PAYMENT_SIMULATE, sin PSP, persistencia ni efectos externos. CI del HEAD: 98 suites / 892 PASS / 0 FAIL; secret scan SUCCESS.
- PR #748 fusionada: generador Playwright endurecido, con comprobación del frame #connLabel en Conectado y captura IndexedDB. Merge SHA 4d49922a84585d15aabbc5bf852e2fbbd4f65337. CI y secret scan del HEAD SUCCESS.
- Hito 1 sigue ABIERTO: falta verificar el HTML Component efectivo, observar MM_CONTEXT/CASHIER_STATE en Preview y obtener artefacto PASS_READ_ONLY. STORAGE_STATE_B64 no se puede leer desde la integración; su estado actual es desconocido.
- No se publicó ni se escribieron CMS/Orders/caja ni se ejecutaron pagos.
- Informe detallado: docs/audits/2026-11-30-hito1-autonomous-execution.md.

## Actualización 30-11-2026 — PR #746 integrada, Runtime aún pendiente

- PR [#746](https://github.com/nachoortegazgz/marianmadridz/pull/746) integrada en `main`; merge SHA `29d1bc6ede9303eee819938912161f0f1c136dec`.
- CI de PR #746, HEAD `96e24e3d4dae428e3a882de302fe28ced510def1`: Layer 1 **32 suites / 428 tests PASS**; Layer 2 **15 suites / 260 tests PASS**; suite completa **98 suites / 892 tests PASS**; Wix eCommerce Cart, Transactions, TPV SDK y ESLint PASS.
- Secret scanning PASS, run [#46424298451](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46424298451). Quality gates PASS, run [#46424298292](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46424298292).
- El CI valida el HEAD de la PR; no hay run post-merge registrado para el merge SHA. No trasladar la evidencia a Runtime.
- Simulador puro y bridge `PAYMENT_SIMULATE` integrados en main. El simulador no llama PSP/Wix Payments, no persiste y no genera efectos externos.
- **Hito 1 continúa abierto:** falta confirmar el HTML Component efectivo, storage state, ejecución read-only en `https://www.marianmadrid.es/tpv` y E2E Runtime/read-backs. No declarar Runtime PASS.

# Estado vigente — 30-11-2026, Hito 1

## Entorno actual verificado

- **[Verificado en Wix GetSiteContext, 30-11-2026]** Sitio Marian Madrid, ID 188bed94-177c-4bc9-a9f0-35080d874f3e, Editor clásico, Velo habilitado, estado **Draft**, EUR / Europe-Madrid. Esta lectura prevalece sobre la anotación anterior de Published.
- **[Confirmado por el propietario]** Es un entorno de pruebas; los datos anteriores a 2027 son sintéticos y la pasarela real está desactivada.
- La URL pública /tpv no se considera destino de QA mientras el estado siga siendo Draft. La ejecución debe partir del Preview autenticado del Editor o del Local Editor.
- La pasarela simulada PAYMENT_SIMULATE no llama PSP/Wix Payments, no persiste y no crea Orders, Payments ni movimientos.

## Hito 1 — EN CURSO / no cerrado

- [x] Simulador PAYMENT_SIMULATE integrado en main mediante PR #746; CI del HEAD validado: 98 suites / 892 PASS / 0 FAIL, secret scanning SUCCESS.
- [x] Generador Playwright de storage state autenticado fusionado mediante PR #748; valida siteId, navega a /tpv, exige #connLabel = Conectado y captura IndexedDB. CI y secret scanning del HEAD SUCCESS.
- [ ] Verificar el código efectivo guardado en el HTML Component #htmlTPV del Editor y correlacionarlo con el fichero #htmlTPV.txt de GitHub.
- [ ] Ejecutar Preview autenticado y verificar MM_CONTEXT, CASHIER_STATE, origen padre real y estado Conectado.
- [ ] Confirmar/crear el secreto GitHub Actions STORAGE_STATE_B64 mediante el generador local; su valor y su existencia actual no son legibles desde esta integración.
- [ ] Ejecutar wix-tpv-preview.yml en modo read-only con URL Preview auténtica; obtener y revisar el artefacto PASS_READ_ONLY.
- [ ] Registrar SHA de main, fuente efectiva del HTML Component y evidencia Runtime correlacionada.

Detalle: [auditoría autónoma Hito 1 — 30-11-2026](audits/2026-11-30-hito1-autonomous-execution.md).

**No se ha ejecutado Runtime en esta intervención.** No se ha publicado, cobrado, reembolsado, ni escrito CMS/Orders/caja. No declarar Hito 1 completado hasta obtener el artefacto read-only y la evidencia del HTML Component efectivo.

---

# Estado vigente — 29-11-2026, Hitos 1 y 2

## Hito 1 — PARCIAL / ABIERTO

Las tareas no completadas quedan pendientes expresamente. No considerar CI offline como aceptación Runtime.

- [ ] Aplicar y guardar en Wix Editor el contenido vigente de `#htmlTPV.txt` dentro del componente real `#htmlTPV`; verificar la fuente efectiva.
- [ ] Verificar en Preview/Local Editor el bridge, `MM_CONTEXT` y respuesta `CASHIER_STATE`; resolver el error de origen con evidencia del origen real.
- [ ] Crear GitHub Actions secret `STORAGE_STATE_B64`. `CLI_API_KEY` ya autentica Wix CLI; no duplicarlo.
- [ ] Ejecutar `wix-tpv-preview.yml` en `read-only` con URL Preview actual y obtener artefacto `PASS_READ_ONLY`.
- [ ] Correlacionar SHA GitHub con la versión efectiva en Wix.
- [ ] No publicar ni ejecutar writers TPV/CMS/Orders para cerrar este hito.

Detalle: [auditoría Hito 1 y lista de pendientes](audits/2026-11-29-hito1-readiness.md).

## Hito 2 — EN CURSO / auditoría estática completada

Se ha iniciado Hito 2 sin depender del cierre de Hito 1.

- [x] Auditoría estática #523: handler `wixBookingsV2_onBookingCanceled`, idempotencia, orden de actualización/procesado y pruebas offline revisadas.
- [x] Auditoría estática #522: validación del servicio padre, flags de canal y contrato F2 `OFFLINE` revisados; no se justifica cambio masivo de flags ni de servicios nativos.
- [ ] #523 Runtime: acreditar delivery del evento y reconciliar los seis bookings individualmente; correlacionar pagos/compensaciones con #416 antes de cualquier reparación.
- [ ] #522 Runtime: demostrar creación de fases F2 ocultas (incluidos servicios con `onlineBooking.enabled=false`) con `OFFLINE`, importe cero y sin segundo checkout/cobro.
- [ ] #188 E2E: Mis reservas, Mis pedidos y reservas duales, tras controlar entorno, cuentas QA y notificaciones externas.

Detalle: [readiness Hito 2 — reservas y pagos nativos](audits/2026-11-29-hito2-readiness.md).

**Evidencia:** auditoría estática de código y tests versionados. No se ejecutaron tests ni Wix Runtime en esta intervención. No se modificaron reservas, pagos, pedidos, CMS, servicios, automatizaciones ni ledgers. Release sigue NO-GO.

---

# Hito 1 — readiness Wix Preview y CI (actualizado 29-11-2026, 21:03 Europe/Madrid)

## Última verificación de Preview — workflow dispatch #13

- **main probado:** `41bd4401fd08b4b6e3d61aedaccf49b3bc8af4a6`.
- **Workflow:** [Wix TPV Editor Preview E2E — run #46304127795](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46304127795), ejecución manual #13, `workflow_dispatch`.
- **Parámetros efectivos:** URL Preview TPV del sitio Marian Madrid; `mode=read-only`; `confirm_writes=NO`; `data_isolation_confirmed=NO` (parámetros históricos de esa ejecución). La validación de site binding y URL pasó. El gate de escrituras quedó omitido, como corresponde; no representa la política QA aprobada el 03-12.
- **CLI_API_KEY:** [verificado en runtime de GitHub Actions]. El paso `Authenticate Wix CLI for Sites` completó; el log informa `Wix CLI is logged in to account nachoortegazgz`, y `wix whoami` se ejecutó. No se muestra ni se registra el secreto.
- **STORAGE_STATE_B64:** [verificado ausente]. El paso `Decode authenticated browser state` terminó con error explícito `Missing STORAGE_STATE_B64`.
- **Resultado global del workflow:** FAILURE por falta de ese secret. Playwright no se instaló, el smoke/E2E no se ejecutó y no hay resultado `PASS_READ_ONLY`. No es un fallo del TPV ni del CLI; es una dependencia de autenticación de navegador no configurada.
- **No-mutación:** no se ejecutaron writers TPV/CMS, no se crearon pedidos, no se abrieron/cerraron cajas y no se publicó el sitio.
- **Contexto Wix actual:** sitio `188bed94-177c-4bc9-a9f0-35080d874f3e`, Editor clásico, Velo habilitado, Draft, EUR, Europe/Madrid.

## Estado de aceptación actualizado

- [x] PR #732 y PR #735 integrados en main.
- [x] Corrección de reexport directa no soportada en `backend/events.js`.
- [x] CI offline del código corregido: 97 suites / 885 tests / 0 fallos; ESLint y secret scanning PASS.
- [x] `CLI_API_KEY` verificada en GitHub Actions; Wix CLI autenticado con la cuenta del propietario.
- [x] Workflow Preview despachado con parámetros estrictamente read-only.
- [ ] Conectar sesión Wix en navegador y generar storage state de Playwright.
- [ ] Guardar base64 del storage state como secret GitHub Actions `STORAGE_STATE_B64`.
- [ ] Repetir workflow Preview y obtener `PASS_READ_ONLY`.
- [ ] Verificar en Wix Editor que desaparece `BAD_USER_CODE` tras sincronizar/guardar el código corregido.
- [ ] Correlacionar SHA exacto ejecutado por Wix con el SHA de GitHub.

**Resultado:** Hito 1 parcialmente completado. La parte de GitHub/CI y autenticación CLI está verificada. La validación Preview sigue pendiente exclusivamente por falta de sesión de navegador almacenada; no se debe marcar Runtime PASS.

---

## Estado operativo verificado — 29-11-2026

**main en el snapshot histórico de esta sección:** `18b6c21d88ee450980f2cdc913dbd3e13ab76a92` (merge documental de PR #727). Para el HEAD vigente, consultar el bloque Hito 1 al inicio de este documento.

**CI del código base `4cc43ff`:** Backend offline quality gates SUCCESS (96 suites / 879 tests / 0 fallos, run `46200989413`); secret scanning SUCCESS (run `46200989415`). PR #727 fue solo documental; no hay workflow runs asociados a su merge SHA `18b6c21`. Evidencia solo de Capa 0 offline.

**Wix:** Editor clásico + Velo, sitio Draft. La URL Preview `/tpv` suministrada devuelve `404 PAGE NOT FOUND` sin sesión Wix; no se cargó el widget. En GitHub Actions existe `CLI_API_KEY`, pero falta `STORAGE_STATE_B64`; no se lanzó el workflow porque fallaría antes de Playwright. No se ha ejecutado Runtime E2E.

**CMS actual — Wix Data Items API, consistentRead:** `CajaActual=0`, `TransaccionesTPV=0`, `MovimientosCaja=0`, `CitasF2=14`, `ControlOperativo=90`, `HistoricoCierresZ=1`, `RegistroIntegracion=3`, `LibroAsientosContablesDetalle=3`, `MapaStaff=5`, `ComplementosCatalogo=36`, `ServiciosCatalogo=95`, `RegistrosHorariosStaff=0`. La lectura difiere del snapshot del 28-11; la causa no está determinada y no se atribuye a borrado ni a cambio de entorno.

**Recuperación:** 3 compensaciones `FISCAL_LEDGER/PENDING_RECOVERY` (18,15 € reembolso sin payload rectificativo; 18,15 € reserva con payload `EVENT_LOG_ORDER`; 92,45 € pedido mixto `MANUAL`). Todas `attempts=0`. `MapaStaff` no contiene `CONFIG_SISTEMA_FISCAL`. No se ejecutó el cron ni se modificaron las colas. `RegistroIntegracion` mantiene 3 eventos `NOT_SENT`; cierre Z `SIMULATED / NOT_SIGNED / NOT_SENT`.

**Auditoría detallada:** [Preview y CMS read-only 29-11-2026](audits/2026-11-29-live-cms-preview-audit.md).

> Las secciones inferiores conservan snapshots históricos fechados. Ante contradicción, prevalece este bloque y la auditoría enlazada. Runtime E2E y producción siguen NO VERIFICADOS.

---

# Estado actual — 2026-11-28

## Directriz transversal aprobada por el propietario — 28-11-2026

**CERO BLOQUEOS SILENCIOSOS.** Directriz clave incorporada a [PROJECT-CANON](PROJECT-CANON.md). Todo bloqueo, rechazo o salida anticipada debe:
- normalizar el dato mediante función determinista si la representación es válida y equivalente;
- en caso contrario, generar error estable, detallado y accionable y log estructurado correlacionado;
- preservar el significado y no fabricar defaults ni convertir fallos en éxito, vacío o cero;
- marcar como PARTIAL/PENDING_RECOVERY cualquier paso secundario pendiente, con recuperación trazable;
- disponer de pruebas para cada condición de bloqueo/early return.



**Datos sensibles y pruebas:** la identidad única de cliente de pruebas y sus secretos se rigen por [QA-TESTING-POLICY](QA-TESTING-POLICY.md). No publicar valores de contacto. Usar secretos de entorno y minimizar PII en logs/evidencias.

Métrica exigida: 100 % de condiciones bloqueantes/early return observables con error y log correlacionados; 100 % de datos esperados aplicables contabilizados como persistidos, rechazados con causa o pendientes explícitos. Esta directriz no elimina validaciones justificadas ni autoriza datos ficticios.


**MVP operativo/comercial: NO-GO.** El sitio continúa en Draft/no publicado según el read-back Wix del 28-11-2026. CI offline de Capa 0 está PASS para PR #670, #675 y el hardening posterior de PR #679 en sus respectivos HEAD validados. Wix Local Editor, Wix Runtime E2E y producción no están acreditados. No se publica ni se ejecutan cobros reales.

## Auditoría de persistencia operativa — 28-11-2026

- Informe: [auditoría de persistencia operativa](audits/2026-11-28-operational-persistence-audit.md).
- Lectura real, solo lectura: 12 colecciones propias NATIVE; Bookings Reader V2 (360 reservas); eCommerce Orders (34 pedidos) y transacciones (8 pagos, 1 reembolso).
- Resultado: NO CONFORME para persistencia integral. 5/5 movimientos de caja sintéticos incompletos, cierre Z simulado incompleto, 3 recuperaciones pendientes, 7 pedidos pagados/reembolsados sin movimiento correlacionado, 6 proyecciones CitasF2 con estado nativo divergente, cero CONFIG_SISTEMA_FISCAL, TPV comercial sin intención persistida, jornada sin escrituras y 3 eventos externos NOT_SENT.
- Los datos previos a 2027 son sintéticos por directriz del proyecto; no se infieren pérdidas económicas reales.
- No se ejecutaron mutaciones ni pruebas de escritura. El sitio figura Draft; código instalado en Wix Editor y Runtime E2E no acreditados.

## Git y CI

- Repositorio: `nachoortegazgz/marianmadridz`, rama `main`.
- HEAD de `main` al actualizar este estado: `03435dea0487aa1eb0c242d2bffb42f31bbf55c5`.
- PR #662–#667: endurecimiento de serialización, errores CMS, configuración, criptografía, bookingType y transactionId; integradas.
- PR #668: evidencia documental inicial de Capa 0; integrada.
- PR #670: validación DAL, GUID de jornada, errores públicos, redacción de logs y paridad de enums; integrada mediante squash `5a1c84e34c2112de1a3f4874ca0eb070bbf4845b`.
- PR #671: actualización documental tras PR #670; integrada.
- PR #661: estrategia de pruebas Wix Classic; actualiza `tests/runtime/RUNTIME-TEST-PLAN.md`.
- PR #675: propagación de fallos de proveedores, identidad Staff/Members y endurecimiento DAL; integrada mediante squash `910ad3faa6e543c23e81b2902726d4d8cd43087f`.
- PR #679: contratos de sort Wix, redacción ampliada de secretos, serialización segura de metadatos y bookingType canónico en nuevas inserciones; integrada (merge `d44501c3c224ac417b283f687718ec9eb7538606`) y corregidas las regresiones en `944eb225b63260353cf283c87b0c0b6f07af6caf`.
- PR #680: corregidos `secretAccess.js`, `_roundMoney` y la duplicidad de moneda/zona horaria en `TPV_RUNTIME_POLICY`; integrada.
- PR #681: corregidas regresiones de CI de PR #680 y #679; integrada.

### CI verificado para PR #670

- Layer 1: 29 suites / 384 tests; 0 fallos.
- Layer 2: 16 suites / 250 tests; 0 fallos.
- Suite offline completa: 88 suites / 794 tests; 0 fallos.
- Wix eCommerce Cart, Transactions y TPV SDK: PASS.
- ESLint, Gitleaks y npm audit: PASS.
- Backend quality gates run `46081642075`, job `140781735934`; secret scanning run `46081642097`.

### CI verificado para PR #675

- Layer 1: 29 suites / 390 tests PASS.
- Layer 2: 16 suites / 250 tests PASS.
- Suite offline completa: 89 suites / 804 tests PASS.
- Wix eCommerce Cart, Transactions y TPV SDK: PASS.
- ESLint, npm audit y Gitleaks: PASS.
- Backend quality gates run `46083433335`; secret scanning run `46083433301`.

### CI verificado para PR #679 y corrección posterior en main

- HEAD inicial PR #679: `7b53e4bf784ea7744a140995c083ce4e120ccca2`; quality gates fallaron en run `46085515643`, secret scanning PASS en `46085515618`.
- El commit correctivo final de `main` es `944eb225b63260353cf283c87b0c0b6f07af6caf`.
- Backend offline quality gates PASS: run `46085827875`; 91 suites / 816 tests PASS.
- Secret scanning PASS: run `46085827842`.
- No trasladar el fallo del HEAD inicial al commit correctivo; tampoco trasladar este PASS a futuros SHAs sin nueva evidencia.

### CI verificado para PR #681 (correcciones de PR #680)

- Backend offline quality gates PASS: run `46085729210`, job `140794719898`.
- Secret scanning PASS: run `46085729219`.
- Suite offline completa: 91 suites / 816 tests PASS; 0 fallos.
- La ejecución inicial de PR #680 tuvo quality gates FAILURE (run `46085681740`); PR #681 corrigió las regresiones y el HEAD validado pasó.

Estas evidencias corresponden a los HEAD de las PR indicadas. No demuestran Wix Preview, Wix Runtime ni producción.

## Remediación crítica TPV — 28-11-2026

- Informe: [Remediación P0 TPV ledger / cierre Z](audits/2026-11-28-p0-tpv-ledger-zclosing-remediation.md).
- B-BK-01: implementada en código la exclusión explícita de `recordSource=TPV_LEDGER` en los lectores fiscales y la conservación de `CajaActual.sequenceCounters` al abrir sesión TPV.
- B-BK-02: el cron nocturno ahora verifica y alerta; deja de intentar crear un cierre sin identidad de sistema ni `recordDomain` aprobado. El cierre manual continúa pendiente del dominio aprobado y validación del contrato CMS.
- Rama: `fix/p0-tpv-ledger-zclosing-2026-11-28`; base `82ed5257a0a0541412cc02a847ebb42040d5cc37`.
- Se añadieron cuatro pruebas de regresión estáticas. CI PASS en HEAD `2d0ab3b48ae9cddb947071d37d50704c819cd3cb`: Layer 1 29/398, Layer 2 16/263, suite completa 93/847; Wix SDK checks, npm audit, ESLint y secret scanning PASS (runs `46163394360` y `46163394352`). Wix Runtime/E2E sigue PENDIENTE.
- No se modificó CMS, no se realizaron cobros ni cierres, y no se publicó el sitio.

## Capa 0 — corregido e integrado

- Fingerprints TPV: serialización estricta; rechaza valores no JSON, ciclos, arrays dispersos, fechas inválidas, getters y objetos no planos.
- Writers fiscales: errores de lectura CMS distintos de ausencia real.
- Configuración: timeouts, cachés, TTL y límites compartidos centralizados en `SDK_CONFIG`.
- Criptografía: SHA-256/HMAC rechazan entradas vacías.
- Bookings dual: ausencia de `bookingType` preservada; nuevas inserciones CitasF2 lo exigen.
- `registrarEventoEconomico()` exige `transactionId` para dedupe y recuperación; sin fallbacks por secuencia ni recuperación por `traceId`.
- DAL: offsets inválidos rechazados, operadores explícitos `hasSome`/`hasAll`; `getItem()` exige colección e ID string no vacíos y solo interpreta WDE0073 como ausencia.
- Eliminada `queryReferencedItems()` tras comprobar que no tenía consumidores activos.
- Bookings Staff, CRM y Members: fallos de proveedor y respuestas inválidas se propagan con códigos técnicos estables; no se convierten en NOT_FOUND, NOT_STAFF, false, null o listas vacías.
- Staff paging: no devuelve resultados parciales si se alcanza el límite defensivo con cursor pendiente.
- Identidad: `security.js` centraliza el contexto Staff; `horario.web.js` delega en él; `citasManager.web.js` preserva errores y valida primero propiedad por `memberId`.
- Secretos: `secretAccess.js` valida el nombre y la respuesta, distingue valor vacío de respuesta inválida y preserva errores del proveedor; no inventa códigos de error no documentados.
- Dinero/configuración: `_roundMoney` rechaza valores inválidos; `TPV_RUNTIME_POLICY` ya no duplica moneda/zona horaria, que se consumen desde `SDK_CONFIG`.
- Jornada laboral: `resourceId` y `memberId` validados como GUID.
- Errores públicos: objetos arbitrarios no se convierten en `[object Object]`.
- Logging: redacción recursiva de secretos, tokens, credenciales URL, emails, PII, claves privadas, cookies, cabeceras de autorización y segmentos sensibles de rutas URL (PR #679).
- Contrato frontend/backend: retirado `PAYMENT_METHOD.OTRO` del espejo público por no formar parte del enum backend ni tener consumidores activos localizados.
- Wix Data sort: builders emiten la propiedad oficial `order`; entradas inválidas se rechazan, sin fallback silencioso a ASC.
- Respuestas públicas: metadatos se clonan a un formato JSON-safe, con manejo explícito de ciclos, fechas, BigInt y valores no finitos.
- CitasF2: alias históricos explícitos siguen siendo legibles; nuevas inserciones exigen el enum canónico.

## Pendiente — Capa 0 sigue EN EJECUCIÓN

1. **Emisor fiscal — P1:** `events.js::_getEmisorFiscal` aún debe revisarse para evitar que un error de secreto termine convertido en NIF vacío. Mantener el error técnico y no fabricar datos fiscales.
2. **Cobertura de Staff — P1:** Query Staff Members v1 solo devuelve service providers. Verificar que todos los `resourceId` usados por los roles del sitio corresponden a service providers. No asumir cobertura universal; evaluar v2 solo con contrato oficial y decisión explícita.
2. **Dinero — P1:** `_readPositiveAmount` y normalizadores numéricos locales de caja/fiscalidad aún convierten ciertos datos inválidos en cero. Clasificar consumidores por dominio (presentación, duración, importe, IVA, saldo) y añadir pruebas antes de cambiar contratos compartidos.
3. **Idempotencia — P1:** completar matriz de writers económicos/operativos: identidad primaria, `transactionId`, clave propia, append-only, timeout/insert incierto y call sites. No imponer regla ciega a eventos no económicos.
4. **Dead code/dependencias — P2:** continuar auditoría por consumidores/imports/exports/tests. PR #675 retiró `queryReferencedItems()` al demostrar cero consumidores; aplicar el mismo estándar al resto. No eliminar por tamaño o sospecha.
5. **Contrato TPV `sourceType` — P1:** existe una divergencia entre la directriz de no persistir un campo genérico `sourceType` y el contrato CMS/documentación vigente de `TransaccionesTPV`, que lo declara requerido. La implementación actual también lo consume. No retirarlo parcialmente: reconciliar primero esquema CMS, writers, readers, validadores y compatibilidad histórica, con rollback documentado.
6. **Remitente de correo — P1/P2:** `FROM_ADDRESS` usa `marianmadrid.com` mientras el dominio operativo es `.es`; la verificación de Resend no está acreditada. El envío de gestoría continúa deshabilitado. No cambiar el remitente sin evidencia de dominio verificado.
7. **Runtime — P1:** ejecutar Local Editor/Preview E2E aislado, sin reutilizar `CajaActual` ABIERTA y sin cobros reales. Confirmar sincronización Wix-Git mediante evidencia del sitio.

**Estado Capa 0: EN EJECUCIÓN.** PR #675–#681 integran propagación de errores, hardening de sort/logging/serialización, validación de secretos, rechazo de importes inválidos en `_roundMoney` y consolidación de moneda/zona horaria. Permanecen la revisión del emisor fiscal, cobertura de roles Staff, normalizadores numéricos locales, matriz global de writers, auditoría de deuda, contradicción `sourceType`, remitente de correo y validación Runtime. No declarar Capa 0 COMPLETADA.

## Wix/CMS — último read-back documentado

- Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`; Wix Editor clásico, Velo habilitado, Draft.
- Página TPV ID `yl5th`, ruta `/tpv`, `published=false` (read-back 27-11-2026).
- Recuentos de la auditoría integral posterior del 27-11-2026: `CajaActual=1` (ABIERTA), `MovimientosCaja=5`, `HistoricoCierresZ=1`, `TransaccionesTPV=0`, `ControlOperativo=81`, `MapaStaff=5`, `CitasF2=12`, `LibroAsientosContablesDetalle=3`, `RegistrosHorariosStaff=0`. La lectura read-only anterior de aceptación había observado `ControlOperativo=78` y `CitasF2=11`; se conserva como evidencia de ese instante, no como baseline posterior.
- Es una lectura histórica, no consulta live actual. No modificar esos registros ni utilizarlos como fixtures.

## Fuentes y auditorías

- [Auditoría Capa 0 PR #670](audits/2026-11-27-capa0-hardening.md).
- [Conciliación BUG-001…020](audits/2026-11-28-capa0-bug-reconciliation.md).
- [Propagación de errores Staff/Members/DAL — PR #675](audits/2026-11-28-capa0-provider-error-propagation.md).
- [Hardening posterior a PR #675 — PR #679](audits/2026-11-28-capa0-post-675-hardening.md).
- [Estrategia Wix Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md).
- Get Secret Value: https://dev.wix.com/docs/api-reference/business-management/secrets/get-secret-value
- Query Staff Members v1: https://dev.wix.com/docs/api-reference/business-solutions/bookings/staff-members/staff-members/query-staff-members
- Wix Data Query / Paging: https://dev.wix.com/docs/velo/apis/wix-data/query

**CI PASS ≠ Runtime PASS ≠ Producción verificada.** Mantener NO-GO hasta obtener evidencia del entorno correspondiente.


## Corrección SSOT fiscal — 28-11-2026

- Decisión vigente: la inmutabilidad prohíbe editar/borrar registros existentes; **no impide insertar nuevos registros válidos**.
- Código activo en el HEAD base `51c42cdf5b514e79079de0c7e6cb78be8e2fe3fa`: no contiene un bloqueo global `FISCAL_LEDGER_WRITES_DISABLED` / `LEDGER_WRITES_ENABLED=false`. La prueba `operational-writers.fail-closed.contract.test.mjs` comprueba que los writers no dependan de interruptores globales.
- Prueba positiva disponible: `events.native-booking-sync.test.mjs::EVENT-PAYMENT-09` valida insert fiscal sintético en `MovimientosCaja`, campos económicos, hash/secuencia, correlación y replay idempotente. Tests de locking cubren serialización/fencing.
- CI de PR #681: 91 suites / 816 tests PASS; quality gates run `46085729210`, secret scan `46085729219`. Es evidencia del HEAD de esa PR, no del runtime instalado.
- Sigue pendiente resolver la configuración real `CONFIG_SISTEMA_FISCAL` y secretos del emisor con datos verificados. Es un requisito de validez/configuración, no una prohibición legal a escribir.
- Detalle: [corrección SSOT fiscal append-only](qa/2026-11-28-fiscal-writer-append-only-ssot.md).


## VERI*FACTU y QR tributario — dossier añadido (28-11-2026; actualización 03-12-2026)

- Nuevo dossier: [VERI*FACTU y QR tributario — implementación](architecture/VERIFACTU-QR-IMPLEMENTATION-DOSSIER.md).
- Enlazado desde [Dossier Capa 3](architecture/CAPA3-REGISTRO-EXTERNO-DOSSIER.md), [INDEX](INDEX.md) y [AI-INDEX](AI-INDEX.md).
- Revisión normativa: RD 1007/2023, RD 1619/2012, Orden HAC/1177/2024, RD 238/2026, Orden HAC/1028/2026 y RDL 43/2026.
- El RDL 43/2026, vigente desde 26-11-2026, modifica el plazo RRSIF. Cómputo general resultante para obligados del artículo 3.1: 06-10-2028 (24 meses desde entrada en vigor de Orden HAC/1028/2026 el 06-10-2026), sujeto a ámbito/exclusiones y revisión profesional.
- El dossier diferencia factura simplificada/ticket-factura de justificante de pago, proforma y recibo no-factura; incorpora formato oficial QR, URL, requisitos físicos, remisión AEAT, incidencias, idempotencia, arquitectura Wix/Velo y plan de pruebas.
- **Decisión de producto (03-12):** SIF propio implementado en Wix Velo, modalidad VERI*FACTU, por decisión explícita del usuario. Esto no equivale a aprobación de asesoría ni acredita aplicabilidad legal, declaración responsable o preparación para producción.
- **Implementación parcial:** el writer construye la URL AEAT `ValidarQR` usando un helper puro con validación de NIF, serie+número, fecha, límite ASCII de 60 caracteres e importe; la URL conserva el encoding de los cuatro parámetros oficiales.
- **Verificación offline (03-12):** `npm run test:layer1` — 479/479 tests PASS; `site.flows.offline.test.mjs` — 41/41 PASS; ESLint focalizado PASS. No son pruebas Wix Preview/Runtime.
- **Pendiente antes de producción:** XML/XSD y comunicación AEAT, conexión del hash oficial separada de la cadena interna, definición del inicio/cadena de registros, configuración y certificado reales, declaración responsable aplicable, aprobación profesional y QR gráfico/impresión Epson conforme.
- No se realizaron llamadas de escritura a AEAT ni mutaciones Wix; no se activó la remisión ni se emitieron facturas de prueba reales.


## Capa Externa — dossier operativo consolidado (28-11-2026)

- Nuevo punto de entrada: [Dossier operativo maestro — Capa Externa](architecture/CAPA-EXTERNA-MASTER-DOSSIER.md).
- Revisados el dossier Capa 3, auditoría de preparación export PR #641, VERI*FACTU/QR, esquema CMS físico y auditoría de persistencia operativa.
- Añade matriz de correspondencia por capas/colecciones, estructura SharePoint con cinco bibliotecas, metadatos, nomenclatura, versionado, seguridad y permisos.
- Añade criterios de integración con gestoría, datos que debe solicitarse, protocolo de acuse/importación y limitación de que no existe un estándar universal.
- Añade nomenclatura PGC, grupos, cuentas potencialmente relevantes para peluquería/estética (no aprobadas) y advierte que la restricción de seis dígitos del writer es local, no requisito legal general.
- Define informes derivados/inferidos y sus metadatos, límites y trazabilidad.
- Indexa herramientas AEAT: SIF/VERI*FACTU, SII, IVA, censos, certificados, apoderamientos y expedientes.
- Hallazgos estáticos altos C3-FINDING-001 (resumen y detalle pueden filtrar poblaciones diferentes) y C3-FINDING-002 (tipoFactura se etiqueta BORRADOR_INTERNO/R1 sin derivar de factura real). El paquete actual no es apto como libro fiscal oficial ni como paquete final de gestoría hasta corregir y probar.
- **Estado:** diseño documental consolidado; SharePoint, gestoría, AEAT y E2E externos no verificados. No se ejecutaron pruebas de código ni mutaciones externas.


## Bootstrap TPV singleton — 28-11-2026

- Diagnóstico confirmado por read-only Wix CMS: CajaActual=0; el inicializador anterior no creaba el singleton y devolvía TPV_CASH_REGISTER_NOT_PRESEEDED.
- PR #711 fusionada en main añade creación backend del único item SINGLE_ITEM_ID bajo lock, con estado inicial CERRADA/0 €, contadores, validación y read-back.
- No crea movimientos, apertura, cierre histórico ni cobros. El singleton no se ha restaurado aún en Wix Runtime porque el código fusionado no está sincronizado con Editor/Preview.


## TPV — offline workflow y cierre de sesión (28-11-2026)

- PR #711 fusionada: bootstrap backend del singleton `CajaActual` cuando está vacío; crea solo el item fijo en estado CERRADA/0 €, con lock y read-back. No crea apertura ni movimientos.
- PR #712 fusionada en `main`, commit `2113da1e8b8928ca7e3eb0259ba37bc29a3c922f`.
- El sistema mantiene un único flujo: no se añaden ramas operativas prueba/sandbox/live. El widget ya no presenta importes como simulados ni acepta tenders cuando `acceptPayment=false`.
- Las intenciones comerciales pueden persistirse sin tender como `PENDING_PAYMENT`; no son cobros ni ventas confirmadas. La clave idempotente se libera cuando el backend confirma la persistencia del resultado PENDING.
- El resumen de sesión/Ticket Z separa `pendingSalesCount` y `pendingSalesGrossMinor` de los importes cobrados. La existencia de intenciones no cobradas ya no impide el cierre físico; los reembolsos pendientes y los fallos de conciliación siguen bloqueándolo.
- Ticket Z completa ahora el cierre físico mediante un único movimiento `CIERRE` idempotente y actualización de `CajaActual`. Los reintentos recuperan el movimiento/proyección si el Z ya se persistió.
- ADMIN, GESTION y ESTILISTA validados por `requireTpvOperator` pueden abrir sesión y registrar movimientos. El bootstrap inicial y Ticket Z permanecen ADMIN-only.
- Capacidades externas sin habilitar: cobros confirmados (no hay writer/pasarela), reembolsos externos, notificaciones exteriores e impresión/hardware (conexión no verificada). No bloquean apertura ni movimientos internos.
- CI PR #712 PASS, run `46170554978`: Layer 1 29/398; Layer 2 16/263; suite completa 95/854; Wix SDK Cart, Transactions y TPV PASS; npm audit y ESLint PASS. Secret scanning PASS, run `46170554976`.
- Read-only Wix CMS tras el reset comunicado: `CajaActual=0`, `MovimientosCaja=0`, `TransaccionesTPV=0`, `HistoricoCierresZ=1`, `ControlOperativo=90`. No se escribieron datos en CMS.
- Sitio sigue Draft/no publicado. No hay evidencia de sincronización del código fusionado con Wix Editor/Preview. No se ejecutó apertura de 300 €, movimientos, Ticket X/Z ni simulacro runtime.
- **Estado:** IMPLEMENTADO + CI VALIDADO; Wix Runtime y E2E PENDIENTES. No declarar producción ni MVP TPV COMPLETADO.


## Cierre de sesión de trabajo — 28-11-2026

### Repositorio y PRs
- Estado base: `main` contiene las fusiones #710, #711 y #712. La última referencia de main leída antes de esta actualización fue `a274f1627ceb1336052bd99c371989af7094ec82`; esta actualización documental genera un nuevo commit en main.
- PR #707 cerrada sin merge. Rama conservada: `fix/tpv-widget-ledger-runtime-2026-11-28`. Motivo: divergencia (31 commits exclusivos de rama y 19 commits exclusivos de main). Parte de la infraestructura Preview/Playwright ya existe en main; no fusionar la rama completa.
- PR #709 cerrada sin merge. Rama conservada: `docs/tpv-runtime-success-flows-2026-11-28`. Motivo: divergencia (19 commits exclusivos de rama y 19 commits exclusivos de main). El plan vigente de aceptación permanece en `tests/runtime/RUNTIME-TEST-PLAN.md`; los 20 flujos de la rama cerrada quedan para extracción selectiva.
- No se borraron ramas ni commits. No quedan PR abiertas conocidas después del cierre de #707 y #709; confirmar listado al inicio de la próxima sesión.

### Wix y datos
- Consulta GetSiteContext del 28-11-2026 confirma sitio Marian Madrid, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, Editor clásico, Velo habilitado, zona horaria Europe/Madrid y estado Draft/no publicado.
- Último recuento CMS de solo lectura disponible en esta sesión de trabajo (consulta realizada tras el reset del usuario): `CajaActual=0`, `MovimientosCaja=0`, `TransaccionesTPV=0`, `HistoricoCierresZ=1`, `ControlOperativo=90`. No se hizo una nueva lectura CMS en el cierre actual; no afirmar que los recuentos sigan iguales.
- No se realizaron escrituras CMS, apertura, movimientos, ventas, arqueos, tickets X/Z, cobros, reembolsos, notificaciones, impresiones ni publicación.

### Runner Runtime — estado integrado en main

- Workflow canónico: `.github/workflows/wix-tpv-preview.yml`; runner: `scripts/wix-preview-tpv-e2e.mjs`.
- Lanzamiento manual desde GitHub Actions con URL HTTPS de Wix Editor Preview.
- `mode=read-only` predeterminado: handshake, estado, permisos/capacidades y lecturas de ledger/auditoría; termina antes de cualquier WebMethod de escritura.
- [Histórico del workflow en esa ejecución] `mode=e2e` requería `confirm_writes=YES` y `data_isolation_confirmed=YES`. Ese gate queda supersedido por la política QA vigente y por la propuesta #896; no utilizarlo como requisito actual de Sandbox.
- Una sesión preexistente ABIERTA no se cierra, adopta ni modifica.
- El flujo E2E puede crear pedidos Wix y registrar Add Payments offline; no captura tarjeta ni recauda dinero físicamente. Revisar los efectos Live de Orders/Bookings antes de autorizar.
- El workflow instala Wix CLI for Sites y ejecuta `wix login` + `wix whoami` con `CLI_API_KEY`; requiere además `STORAGE_STATE_B64` para Playwright.
- La ruta verificada de TPV es `/tpv`; no se usa `wix preview` porque el sitio está Draft/no publicado.
- CI PR #725: 96 suites / 879 tests PASS en HEAD `d4a018ad23afba81e306934ef62e67e9a83cc097`; Secret scanning SUCCESS. No hay run post-merge del SHA `f6f469822ff6824319afcb9a709fc1d7f16ffe53`.
- Runtime E2E no ejecutado.

### Punto exacto de reanudación
1. Conectar GitHub en el navegador para lanzar manualmente **Wix TPV Editor Preview E2E**.
2. Confirmar que existen los secretos `CLI_API_KEY` (Wix CLI for Sites - Git Integration) y `STORAGE_STATE_B64`; nunca mostrar sus valores.
3. Abrir el Preview del sitio desde Wix Editor y usar su URL en `preview_url`.
4. Ejecutar primero `read-only` y revisar el informe JSON.
5. Solo después de revisar CMS Preview y efectos Live de Orders/Bookings, autorizar `e2e` con ambas confirmaciones YES.
6. Verificar read-backs de apertura, movimientos, venta/pedido, Add Payments offline, Ticket X, Ticket Z, proyección CajaActual y auditoría.
7. Registrar SHA, run IDs y resultado por operación. No convertir CI offline en PASS Runtime.

**Estado al cierre:** main actualizado; TPV Runtime E2E pendiente; no se realizaron escrituras Wix en esta intervención.


---

## Reclasificación formal de Hito 2 y auditoría de Hito 3 — 2026-12-01

### Hito 2 — PENDIENTE / PARCIAL

Las tareas no completadas quedan expresamente pendientes; los cambios de código ya integrados no se reabren:

- [ ] **#523 Runtime:** confirmar registro/delivery de `events.js`; ejecutar reconciliación controlada y read-back de las 14 proyecciones CitasF2, incluyendo las seis divergencias nativas CANCELED y el caso PENDING/CREATED.
- [ ] **#523 / #416 financiero:** resolver las tres compensaciones PENDING_RECOVERY y correlacionar pedidos, pagos, refund, reservas y ledger. No fabricar movimientos ni asientos.
- [ ] **#188 Runtime:** probar Writer F1/F2, Mis reservas, Mis pedidos, ownership por memberId, notificaciones y acciones nativas.
- [ ] **Dependencia Hito 1:** verificar HTML Component efectivo, sesión QA autenticada, STORAGE_STATE_B64 y workflow PASS_READ_ONLY.
- [ ] **Aceptación E2E:** guardar IDs, trazas y evidencias Runtime correlacionadas con el SHA exacto.

**Criterio:** Hito 2 no se considera cerrado por PRs o CI offline. Sitio Draft; Runtime no acreditado.

### Hito 3 — PARCIAL

- [x] #520 inventario actual de 7 automatizaciones ACTIVE, todas PREINSTALLED y protegidas frente a cambio de estado; no se modificaron ni ejecutaron.
- [ ] #520 historial de ejecución, efectos/destinatarios y contención soportada. La API pública consultada no ofrece lectura del run log; Wix remite al Automations Builder.
- [ ] #210 ruleset/protección de main. GitHub devuelve protected=false y rulesets vacío; la integración no tiene acceso administrativo para configurarlo.
- [x] #290 revisión estática: claims deterministas/CAS integradas en ocho handlers; suite offline y checks del HEAD actual SUCCESS.
- [ ] #290 Wix Runtime: entrega real, claim insert y CAS/fencing no ejecutados.
- [x] #261 revisión estática de hooks, DAL y políticas append-only.
- [ ] #261 revalidación de permisos: Data Permissions devuelve PRIVILEGED en tres colecciones, pero CMS_EDITOR para read/insert en HistoricoCierresZ; Data Collections devuelve ADMIN para las cuatro. PaquetesGestoria no existe en el sitio actual. Requiere resolver discrepancia y prueba de identidad CMS_EDITOR/writer elevado.

Detalle: [auditoría Hito 3 — 2026-12-01](audits/2026-12-01-hito3-autonomous-execution.md).

**Estado global:** Hito 3 NO CERRADO. No se han alterado automatizaciones, permisos CMS, datos Wix ni reglas de GitHub.


### Hito 3 — segunda pasada y cambio efectivo de permisos (2026-12-01)

- [x] **#261 — HistoricoCierresZ:** Data Permissions API actualizada y releída. `itemInsert` ahora PRIVILEGED; `itemRead` permanece CMS_EDITOR; update/remove permanecen PRIVILEGED; specialPermissions vacío. Las otras tres colecciones ledger ya tenían PRIVILEGED. Data Collections API devuelve ADMIN en las cuatro acciones. CMS_EDITOR queda por debajo de ambos umbrales.
- [ ] **#261 Runtime:** probar denegación real de CMS_EDITOR y aceptación del writer backend elevado; no ejecutado.
- [x] **#520 inventario actual:** exactamente 7 ACTIVE PREINSTALLED, todas con disableStatusChange=true; dos readonly. La automatización APPLICATION de control laboral está INACTIVE revision 5.
- [ ] **#520 run log:** obtener definición del task LLM e historial/efectos; contención reversible de las preinstaladas sigue sin vía soportada.
- [ ] **#210:** main continúa protected=false y rulesets vacío; conexión GitHub sin acceso a la operación administrativa de protección.
- [x] **#290 CI offline:** merge commit PR #788 tiene Backend quality gates y Gitleaks SUCCESS.
- [ ] **#290 Runtime:** claims insert/CAS/fencing y replay no ejecutados en Wix Runtime.

El detalle y las lecturas están en `docs/audits/2026-12-01-hito3-autonomous-execution.md`. Hito 3 continúa PARCIAL; Hito 2 permanece PENDIENTE.


## Revalidación final — 2026-12-01 (ruleset y gates restantes)

### #210 — CERRADO

**[Verificado directamente por GitHub API]** Ruleset `main-branch-protection`, ID `28436678`, enforcement ACTIVE y aplicada a `~DEFAULT_BRANCH`:
- `deletion`, `non_fast_forward`, `pull_request`, `required_linear_history` y `required_status_checks`.
- Checks obligatorios estrictos: `Backend quality gates` y `Gitleaks full-history scan`.
- Aprobaciones obligatorias: 0; no impone revisión humana.
- `bypass_actors=[]`; `current_user_can_bypass=never`.
- Métodos permitidos: merge, squash y rebase.

La configuración coincide con el adjunto del propietario. Es compatible con trabajo autónomo por ramas/PR y checks. Issue #210 cerrado como completed tras verificación API; comentario de evidencia registrado. No se requiere push directo ni bypass.

### #261 — permisos releídos

**[Ejecutado en Wix API, solo lectura]** GET oficial Data Permissions repetido para las cuatro colecciones:

| Colección | Read | Insert | Update | Remove | Special permissions |
|---|---|---|---|---|---|
| MovimientosCaja | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED | [] |
| LibroAsientosContablesDetalle | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED | [] |
| HistoricoCierresZ | CMS_EDITOR | PRIVILEGED | PRIVILEGED | PRIVILEGED | [] |
| RegistrosHorariosStaff | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED | [] |

La restricción insert de HistoricoCierresZ permanece aplicada. No se hicieron escrituras. No se puede afirmar aceptación por identidad CMS_EDITOR ni por writer backend porque el sitio está Draft y no se ejecutó el Runtime de Velo. Issue #261 permanece abierto solo para esa aceptación Runtime.

### #290 — revisión de código y pruebas

**[Verificado en código de main]** `src/backend/webhookEventClaims.js` contiene hash SHA-256 determinista por tipo+ID, insert create-only, lectura fuerte tras colisión, lease de 10 minutos y CAS/fencing por `controlType/status/traceId/version`. Los ocho handlers Bookings/eCommerce usan el wrapper antes de lógica de dominio. `src/backend/tests/webhookEventClaims.test.mjs` incluye pruebas de ganador concurrente único, replay completado, recuperación de lease, fencing del propietario anterior, retry y BUSY.

**[No ejecutado en Runtime]** No se ha demostrado delivery real ni insert/CAS/fencing contra Wix CMS en el sitio. Issue #290 permanece abierto hasta prueba Runtime controlada. La claim no equivale a exactly-once universal.

### #520 — automatizaciones

El inventario y protocolo seguro están documentados. No se han alterado ni ejecutado las automatizaciones. La inspección del historial/estadísticas exige Automations Builder autenticado; no se dispone de una sesión Builder en esta ejecución y la API pública documentada no ofrece un endpoint de consulta de run log. Issue #520 permanece abierto; no se inventan ejecuciones, destinatarios ni errores.

### Estado de entorno y decisión de cierre

**[Verificado en Wix GetSiteContext, 2026-12-01]** Marian Madrid está en estado **Draft**, Editor clásico, Velo habilitado, EUR / Europe-Madrid. La lectura actual prevalece sobre referencias históricas que indicaban Published.

**Snapshot histórico de Hito 3 (01-12-2026; no es una instrucción operativa vigente):** Hito 3 quedó PARCIAL por falta de Runtime en aquella fecha. Las frases de ese snapshot que ordenan no crear datos de prueba o no mutar CMS quedan supersedidas por `QA-TESTING-POLICY.md` (03-12-2026). La auditoría de automatizaciones y los límites de efectos externos sí siguen vigentes; las pruebas de escritura ahora se ejecutan en el sitio QA designado mediante writers canónicos y gates explícitos.

No se realizaron pagos, bookings, pedidos, refunds, escrituras CMS, movimientos de caja, cierres ni comunicaciones externas.


---

## Revalidación de entorno e inicio Hito 4 — 2026-12-01

### GitHub / Qwen workspace
- **[Verificado en GitHub]** PR #783 está fusionada en `main`, merge SHA `32e5f000f5dfdcddfc749a58dc34b6142ca918e7`. Los módulos `#htmlTPV.txt`, `src/pages/TPV.yl5th.js`, `src/public/tpvPageController.js`, `src/backend/tpv/tpvPaymentSimulator.js` y `src/backend/tpv/tpvPaymentSimulation.web.js` existen en el repositorio oficial.
- El workspace Qwen comunicado como `29084a2`, shallow/graft y sin remoto, no representaba el árbol de `main`. No reconstruir módulos a partir de esa copia.
- PR #790 está fusionada con merge SHA `fce16db8a655e80f31df582e7ea716587df17e93`; es el baseline de main utilizado para iniciar Hito 4.

### Estado Wix actual — corrección de baseline
- **[Ejecutado en Wix GetSiteContext, 2026-12-01]** Sitio Marian Madrid, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado **Published**, Velo enabled, Editor Type `Editor`, EUR / Europe-Madrid, región ES.
- Aplicaciones instaladas: Wix Bookings, Wix Stores Catalog V3, Wix Gift Cards, Wix Invoices V1, Wix Payments, Wix Members Area, Wix Forms & Payments, Wix Blog y Promote SEO.
- Esta lectura actual sustituye las anotaciones anteriores de estado Draft. No se publicó ni modificó el sitio en esta intervención.
- No se ha comprobado el estado de activación/verificación de Wix Payments ni la disponibilidad real de POS/SumUp en esta cuenta.
- [Regla vigente] Las escrituras E2E en el sitio QA designado están autorizadas por el propietario mediante writers canónicos. Antes de cada caso, confirmar modo test de pagos y auditar/neutralizar los efectos concretos de Wix Apps y automatizaciones; no exigir aislamiento CMS Sandbox. Si un destinatario o efecto no puede controlarse, omitir solo ese caso.

### Hito 4 — INICIADO / EN CURSO
- [x] Issue #791 creada: decisión de alcance y simplificación del TPV.
- [x] Auditoría documental y de código: `docs/audits/2026-12-01-hito4-tpv-decision-baseline.md`.
- [x] Confirmada arquitectura TPV en main y módulos reales; no duplicar repositorio ni colecciones.
- [x] Inventariados Bookings/Stores V3, pedidos eCommerce, caja, permisos, simulador, X/Z, Gift Cards, devoluciones, impresión y facturación.
- [x] Identificada discrepancia `acceptPayment:true` en `tpvPermisos.web.js` frente a UI/bridge que deshabilitan pagos, y ruta backend Add Payments offline en `tpvVentas.web.js`. No se habilita ni invoca.
- [x] Comparativa preliminar con Wix Mobile POS y SumUp en España a partir de documentación oficial.
- [ ] Decidir mantener TPV custom o adoptar Wix Mobile POS + SumUp.
- [ ] Aprobar matriz de roles, medios de pago, productos/servicios, Gift Cards/bonos, recibo, factura y devoluciones.
- [ ] Resolver discrepancias de capabilities y contratos después de decisión.
- [ ] Ejecutar CI/Runtime de las modificaciones aprobadas.

**Recomendación provisional:** conservar solo la capa diferencial de caja interna si el POS nativo cubre ventas/cobros; delegar catálogo, inventario, pedidos y Gift Cards a Wix nativo. No ejecutar cambios hasta aprobación de alcance.

### Estado heredado
- Hito 1 continúa parcial: falta evidencia del HTML Component efectivo, sesión de navegador autenticada, `STORAGE_STATE_B64` y artefacto read-only correlacionado con SHA.
- Hito 2 continúa parcial: #188, #523 y #416 mantienen Writer F1/F2, Members Area, reconciliación y compensaciones pendientes.
- Hito 3 continúa parcial: #261 y #290 necesitan aceptación Runtime; #520 necesita inspección read-only del historial de automatizaciones.
- #525 mantiene pendiente concurrencia Runtime de CajaActual. #435 queda como auditoría técnica del comportamiento Preview/Sandbox/Live, no como gate que impida escrituras en el sitio QA designado.
- Ningún issue se cierra por esta auditoría. No se han ejecutado pagos, refunds, pedidos, bookings, escrituras CMS, movimientos, cierres ni notificaciones.


---

## Reconciliación de Hitos 1–3 — 2026-12-01, ejecución autónoma

**Baseline GitHub:** `main=44e03ad80226159b0efb43e84954232e37891de9`.  
**Estado Wix revalidado en esta intervención:** **Published** (GetSiteContext, 2026-12-01), Editor clásico, Velo habilitado, EUR / Europe-Madrid. Esta lectura prevalece sobre bloques históricos que indican Draft.

- **Hito 1 — PARCIAL:** PR #748 y #783 integradas; simulador determinista sin persistencia ni efectos externos. Falta comparar el HTML Component efectivo, disponer de Preview autenticado, confirmar `STORAGE_STATE_B64` y ejecutar el workflow read-only hasta obtener `PASS_READ_ONLY`.
- **Hito 2 — PARCIAL:** PR #784, #785 y #786 integradas. Pendientes #523 Runtime (events/cron/read-back), #416 (tres compensaciones sin resolver) y #188 Runtime (Writer F1/F2 y Members Area). No se mutaron reservas, pedidos, pagos ni ledgers.
- **Hito 3 — PARCIAL:** #210 está cerrado y el ruleset activo está documentado en PR #790. #261 tiene restricción de inserción aplicada según el último read-back documentado, pero falta prueba Runtime CMS_EDITOR/writer elevado. #290 está implementado y cubierto offline, pero falta Runtime. #520 conserva siete automatizaciones PREINSTALLED ACTIVE protegidas y requiere revisión del run log en Builder.
- **Ejecución actual:** no se ejecutó CI local, workflow manual ni Runtime/Preview; la consulta de runs para el commit documental no devolvió ejecuciones. No se reportan PASS nuevos.

Detalle: [auditoría de ejecución Hitos 1–3](audits/2026-12-01-hitos-1-3-execution.md).

**Criterio:** no cerrar hitos por código integrado o documentación. Mantener los pendientes Runtime y financieros explícitos.

- **Gates transversales:** #525 (concurrencia Runtime de CajaActual) y #434 (release NO-GO) permanecen abiertos. #435 conserva valor de documentación técnica de data plane, pero no bloquea QA por exigir Sandbox. CI offline no sustituye Runtime.


## Snapshot autoritativo Wix Runtime — 01-12-2026 05:52 Europe/Madrid

**Main evaluado:** `175a34dcb4133f047b6ab1e456d57e90f1b6822c`.  
**Wix GetSiteContext:** Published; Editor clásico; Velo enabled; EUR / Europe-Madrid. Esta lectura de Wix prevalece sobre las anotaciones históricas que describen Draft.  
**Alcance de esta revalidación:** GET/Query Wix únicamente. No se han ejecutado writers, crons, webhooks, ventas, Add Payments, refunds, cambios de permisos ni automatizaciones.

### CI y código
- GitHub Actions en el commit evaluado: Backend quality gates SUCCESS; Gitleaks full-history scan SUCCESS.
- El dossier runtime comunicado el 01-12 registra 99 suites / 898 tests PASS / 0 FAIL, ESLint y tres contratos SDK PASS. Se conserva como resultado offline/CI, no como Runtime PASS.
- [Verificado en código, main] `src/backend/crons.js::reconcileMissingConfirmedBookingProjections` consulta Bookings CONFIRMED y CANCELED; para una proyección CitasF2 existente con booking nativo CANCELED actualiza únicamente `bookingStatus` y `meta.nativeStatusReconciliation`. No modifica el booking nativo ni el ledger.
- [Verificado en código, main] `src/backend/events.js::_handleWixBookingsV2_onBookingCanceled` encola recuperación manual durable para una cancelación SIMPLE pagada cuando falta un único movimiento fuente; no infiere importe, impuestos ni método de pago.
- Estas correcciones están integradas por PR #784 y #785 respectivamente. Las PR #753 y #754 antiguas fueron cerradas sin merge y no deben citarse como la integración vigente.
- `src/backend/tpv/tpvPermisos.web.js` todavía declara `acceptPayment: true`. El widget no habilita cobros y el contrato de la capability sigue pendiente. PR #816 documenta que Add Payments registra una transacción ya cobrada externamente o efectivo ya recibido; no captura fondos. #791 queda cerrada como decisión de plataforma, no como aceptación de esta capability.

### Revalidación CMS / Bookings / caja — Wix read-only
- `CitasF2`: 14 registros.
- Los siete IDs señalados por la auditoría se han vuelto a consultar en Bookings Reader V2: seis nativos CANCELED y uno CREATED.
- Persisten seis divergencias CitasF2 CONFIRMED/PENDING frente a Bookings CANCELED:
  - `b18337da-2326-46fc-89c0-1843b6be0730` — CMS CONFIRMED / nativo CANCELED / nativo PAID.
  - `f137c63a-f704-461e-91bc-3295e853c67d` — CMS CONFIRMED / nativo CANCELED / nativo PAID.
  - `130c2b6c-ff18-4ada-aea5-53e47abdb6a1` — CMS PENDING / nativo CANCELED.
  - `6793e96e-7e24-4128-831d-a70d82506d5b` — CMS CONFIRMED / nativo CANCELED / DUAL_F2.
  - `13c74dc7-b6fd-4c04-b6cf-a516c9e019e8` — CMS CONFIRMED / nativo CANCELED / DUAL_F1.
  - `d813afa4-6769-469a-8106-a7d19b1c954f` — CMS CONFIRMED / nativo CANCELED.
- Un séptimo registro continúa CMS PENDING / nativo CREATED: `38a3d494-1c04-4310-be70-f675cf0a3b47`.
- `ControlOperativo`: tres compensaciones `FISCAL_LEDGER/PENDING_RECOVERY`, todas `attempts=0`:
  - Refund de 18,15 € del pedido `d3a4ada9-6720-4816-bcef-51b7a0b64403`, refundId `c7a5266c-7a19-4550-aa43-ee6cb913fa06`, estado Wix refund SUCCEEDED; compensación sigue pendiente por falta de ledger fuente.
  - Compensación de pago del mismo pedido, 18,15 €, processor EVENT_LOG_ORDER / scope BOOKINGS_ONLY.
  - Compensación del pedido `0749bb38-34b6-4255-988b-34e42138dab7`, 92,45 €, processor MANUAL / scope UNSUPPORTED_ORDER_COMPOSITION; transacción Wix PAID/APPROVED y sin refund.
- `CajaActual=0`; `MovimientosCaja=0`. No inicializar CajaActual en el sitio publicado ni crear movimientos para justificar importes.
- No se ejecutó el cron de reconciliación ni se actualizaron las seis proyecciones. Aunque el código de reconciliación está integrado, el delivery/ejecución del cron en Wix Runtime no está acreditado.

### Hitos
- **H1 — PARCIAL / NO CERRADO:** bridge y código offline disponibles; falta sesión QA autenticada, correlación del HTML Component efectivo con GitHub y ejecución del workflow Runtime read-only. No se ha recibido evidencia de un `STORAGE_STATE_B64` válido ni de `PASS_READ_ONLY`.
- **H2 — PARCIAL / NO CERRADO:** reconciliación de CitasF2 implementada en código (#784) y recuperación durable de cancelaciones pagadas (#785); divergencias live persisten. Faltan ejecución controlada del cron, verificación de eventos y resolución financiera manual.
- **H3 — PARCIAL / NO CERRADO:** PR #814 integrada. Permisos collection-level PRIVILEGED verificados por GET; faltan pruebas de identidad CMS_EDITOR denegado/writer backend autorizado y lectura de run logs en Automations Builder. La API pública no expone historial de ejecuciones.
- **H4 — DECISIÓN DE PLATAFORMA CERRADA; ACEPTACIÓN PARCIAL:** se mantiene TPV propio y cobro en datáfono externo; Wix Add Payments registra el pago confirmado. La capability `acceptPayment`, capacidades restantes y aceptación Runtime siguen pendientes. No inferir ni habilitar captura de pagos desde Wix.

### Seguridad / indexación
- `/tpv` sigue respondiendo anónimamente y figura en el sitemap según la auditoría. La autorización debe residir en cada WebMethod; no se ha probado el conjunto completo de writers anónimos.
- No se ha aplicado un `noindex` por API: el método de SEO site-wide podría afectar a todo el dominio, no solo a /tpv. La configuración específica de página debe resolverse en Editor Classic y verificarse antes de cambiarla.
- El sitio está Published. Cualquier E2E con escrituras, notificaciones o triggers debe esperar a un aislamiento QA demostrado; no usar la URL pública como sustituto de Preview.

### Estado de aceptación
**NO-GO comercial/operativo se mantiene.** El siguiente paso es Runtime autenticado: primero preflight read-only y, tras confirmar sitio QA, modo test y efectos externos controlados, E2E con escrituras canónicas autorizadas. No se exige demostrar aislamiento Sandbox. Las tres compensaciones y las reservas históricas no se reintentan ni rectifican automáticamente.


---

## Cambio de autorización TPV — 2026-12-02 (rama de propuesta)

**Rama:** `fix/tpv-role-access-2026-12-02`  
**Estado:** implementado en rama; pendiente CI y merge a `main`.

- `src/backend/security.js`: para identidades `MEMBER`, el rol se obtiene del campo `MapaStaff.rolWebsite` del único registro vinculado al `memberId` autenticado. Se valida GUID de `resourceId` y pertenencia a los roles canónicos permitidos. Se elimina la dependencia de `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID` en la autorización TPV.
- `USER`: mantiene el comportamiento histórico ADMIN para colaboradores Wix.
- `src/backend/tests/staff.identity.contract.test.mjs`: cubre ADMIN y ESTILISTA asociados a recursos no incluidos en la lista fija, y deniega rol CLIENTE.
- `src/backend/tests/tpv.native-reconciliation.contract.test.mjs`: actualiza el contrato estático para exigir la lectura del rol CMS.
- Documentación actualizada en `docs/TPV-UNIFIED-FLOW.md` y `src/backend/tpv/README.md`.

**Límite de identidad:** el contrato observado de `auth.getTokenInfo()` diferencia `USER` y `MEMBER`, pero no acredita por sí solo si un colaborador USER es OWNER, CO-OWNER u otro rol. La política TPV ya no concede ADMIN por ser `USER`: tanto `USER` como `MEMBER` deben resolver exactamente un registro `MapaStaff` por `memberId`, con `resourceId` GUID y `rolWebsite` autorizado. El rol CMS asignado determina el acceso TPV.

**Verificación:** [Verificado en código] cambios preparados en rama. [No comprobado] ejecución de tests/CI, identidad Wix real, Preview/Runtime, despliegue y acceso efectivo. No se realizaron escrituras CMS ni operaciones TPV.

 
---

## Sincronización automática TPV — 2026-12-02

**Integración:** PR #875 (sincronización central) y PR #876 (fallback de personal y documentación) fusionadas en main.  
**HEAD main:** 44b6ac543f71da57d75ec0cde458986ea0768519.  
**Estado:** integrado en main; pendiente verificación CI/offline y Preview/Runtime.

- #htmlTPV.txt: las operaciones operativas consultan CASHIER_STATE antes y después del WebMethod. La lectura posterior se intenta incluso si la operación devuelve error.
- Las llamadas sincronizadas se serializan en el cliente para evitar solapamientos. Un fallo de lectura previa impide enviar la operación.
- Si una escritura ya enviada no puede seguirse de una lectura de estado, el resultado se marca como incierto y requiere conciliación; se conserva la clave idempotente.
- Se elimina el refresco redundante de runOperation, movimientos y devolución. Apertura y cierre verifican la sesión a partir del estado actualizado por el ciclo común.
- El bootstrap inicial y el re-handshake aplican el catálogo activo (servicios/productos), personal y estado de caja. Se utiliza también el resultado de productos que ya entregaba MM_CONTEXT.
- src/backend/tests/tpv-ui.qa-source.test.mjs y src/backend/tests/tpv.authenticated-bootstrap.contract.test.mjs cubren el contrato de sincronización y bootstrap.

**Seguridad/efectos:** el refresco usa exclusivamente CASHIER_STATE read-only. No se añade bootstrap de escritura, no se abre caja automáticamente y no se repiten ventas ni movimientos.

**Verificación:** [Verificado en código] sincronización central en #htmlTPV.txt y fallback de bootstrap integrados en main. [No comprobado] ejecución de tests/CI para estos commits, Wix Preview/Runtime, lecturas reales de CMS y actualización visual en sesión autenticada. El estado operativo/comercial NO-GO no cambia hasta completar Runtime E2E.


---

## Alineación TPV con especificación y política de roles — 2026-12-02

**Rama de trabajo:** `docs/tpv-spec-role-alignment-2026-12-02` (basada en `main`).

- Se revisaron la especificación `ESPECIFICACIÓN TÉCNICA TPV.md`, la auditoría `docs/audits/2026-12-02-tpv-spec-code-alignment.md`, `docs/TPV-UNIFIED-FLOW.md`, `src/backend/security.js`, `src/backend/internalConfig.js`, `src/backend/tpv/*.web.js`, `tpvOperatorContext.js`, `tpvContext.js` y `staff.identity.contract.test.mjs`.
- Decisión funcional confirmada: `ROL ADMIN`, `ROL GESTION` y `ROL ESTILISTA` tienen acceso completo e idéntico a todas las funciones TPV implementadas. No hay matriz diferenciada ni rol `AUDITOR` independiente.
- El usuario confirma los nombres funcionales `ROL ADMIN`, `ROL GESTION` y `ROL ESTILISTA`. La lectura read-only real de `MapaStaff` devolvió 5 items, 3 de tipo `STAFF`, con roles actuales `ADMIN ROL` y `ESTILISTA ROL`; no existe actualmente un miembro STAFF con GESTION asignado en el conjunto consultado. El código previo solo aceptaba `ADMIN`/`GESTION`/`ESTILISTA`, por lo que no reconocía los valores CMS observados.
- [Verificado en código] `getMyCajeroContext()` valida identidad Wix activa `USER`/`MEMBER`; para `USER` y `MEMBER` exige un único registro `MapaStaff` por `memberId`, `resourceId` GUID y uno de los tres valores incluidos en `TPV_OPERATOR_ROLES`. El colaborador `USER` no recibe ADMIN implícito.
- [Verificado en código] Los WebMethods TPV revisados usan `resolveTpvContext`, `getMyCajeroContext` o `getTpvOperatorContext`; `obtenerPermisosTPV` entrega las mismas capacidades a cualquier operador autorizado. Los flags variables observados son políticas globales de notificaciones/hardware, no permisos por rol.
- Se actualizó el checklist de alineación, la especificación técnica y el flujo unificado para eliminar referencias obsoletas a capacidades diferenciadas y a `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID` como fuente de rol TPV.
- `src/backend/security.js::getMyCajeroContext` se corrigió en la rama para normalizar `ADMIN`, `ROL ADMIN`, `ADMIN ROL`; `GESTION`, `ROL GESTION`, `GESTION ROL`; y `ESTILISTA`, `ROL ESTILISTA`, `ESTILISTA ROL`. La salida interna sigue siendo el enum canónico `ADMIN`/`GESTION`/`ESTILISTA`.
- Se amplió `src/backend/tests/staff.identity.contract.test.mjs` para cubrir asignación por `MapaStaff.memberId` y denegación sin rol; el conjunto offline actual incluye 12 tests de identidad y pasa.
- Pendiente: tests de paridad de acceso de cada rol en cada operación TPV; verificación read-only de los registros reales de `MapaStaff`; Runtime autenticado con una cuenta real de cada rol y read-back de operaciones.
- No se ejecutaron escrituras CMS, ventas, movimientos, devoluciones, cierres ni operaciones sobre el sitio publicado.

**Estado:** alineación documental y test de identidad preparados en rama; no fusionado, CI no ejecutado y Runtime no comprobado. El NO-GO operativo/comercial no cambia.


---

## Verificación offline TPV — 2026-12-03

**HEAD:** `bf67baaa2029e3606112bd92cf8d63ced7a25ce7`.  
**Backend offline quality gates:** [run #47011682913](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47011682913) — SUCCESS.  
**Secret scanning:** [run #47011682921](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47011682921) — SUCCESS.

- Layer 1: 37 suites / 473 PASS / 0 FAIL.
- Layer 2: 17 suites / 277 PASS / 0 FAIL.
- Offline suite completa: 105 suites / 954 PASS / 0 FAIL.
- Wix eCommerce Cart, Order Transactions y TPV SDK verifications: PASS.
- ESLint: PASS.

**Cambios de política TPV verificados:** colaborador `USER` y miembro `MEMBER` reciben acceso si y solo si existe una asignación válida en `MapaStaff`; las funciones TPV implementadas no se diferencian por rol. La interfaz ya no usa gates por capability individual. Las operaciones siguen protegidas por autorización backend y por condiciones operativas (sesión abierta, validación de venta, etc.).

**Pendiente:** TPV-3 ciclo completo de ventas pendientes; TPV-34 límite de `event.origin` del transporte Wix; TPV-38 prueba de comportamiento de auditoría por los tres medios y exposición de error en UI. TPV-31 está implementado y verificado offline, pero falta comprobarlo en Preview/Runtime con datos reales. No se ha ejecutado Preview/Runtime ni read-back real de CMS, Wix Orders, pagos o stock. Estado productivo: **NO-GO**.


## Actualización consolidada — QA autorizado, conciliación TPV y limpieza documental (2026-12-03, 14:00 Europe/Madrid)

### Estado de GitHub
- [Verificado en GitHub] PR #889 fusionada en `main`, merge SHA `6e6afec161380926daa648c496b585c2a785d798`. Incorpora checklist por fases, auditoría de 22 issues, baseline Wix read-only y auditoría de frontera temporal 2027.
- [Verificado en GitHub] PR #890 fusionada en `main`, merge SHA `b31b32c26ce3c698d86b662b7d9b48d8e33354a5`. Extrajo el cálculo de resumen de sesión TPV a una función pura e incorporó seis pruebas iniciales.
- [En revisión] PR #895: endurece validación monetaria y signos de pagos/devoluciones, amplía pruebas y documenta el contrato de conciliación. CI SUCCESS en HEAD `55e106f6d4393c5323de31dc8aef9049f8bb3d2a`: Layer 1 40/488 PASS; Layer 2 18/290 PASS; suite completa 108/980 PASS/0 FAIL; SDK checks y ESLint SUCCESS; secret scan SUCCESS.
- [En preparación] PR #894: actualiza la política operativa QA, corrige el estado de #435 y alinea checklist, SSOT, baseline Wix e índice documental con la autorización del propietario.

### Corrección de la clasificación QA
- [Decisión expresa del propietario] `www.marianmadrid.es` es el QA único del proyecto. Inventario y cantidades en caja son ficticios y están autorizados para pruebas funcionales realistas, incluidas escrituras y lecturas CMS LIVE del sitio designado.
- No se requiere un segundo sitio ni CMS SANDBOX para probar los flujos funcionales del sitio QA. LIVE/SANDBOX es una distinción del almacén técnico; no clasifica por sí sola el entorno como producción comercial.
- Las pruebas persistentes deben usar WebMethods/writers canónicos, autorización backend, locks, idempotencia y auditoría; asociar SHA, identidad/rol, `testRunId`, `traceId`, fixture y read-back. No escribir por CMS REST para eludir controles.
- Se mantienen excluidos los cargos bancarios reales, emails/SMS a clientes, automatizaciones con efectos no controlados, remisiones AEAT, firma fiscal productiva y hardware. Pagos offline/manuales simulados, devoluciones de prueba, inventario ficticio, movimientos, conteos y cierres X/Z sí están autorizados.

### Conciliación de sesión TPV
- [Verificado en código, PR #890] `buildTpvSessionSummary()` conserva las cinco lecturas canónicas y delega en `calculateTpvSessionSummary()`.
- [En revisión, PR #891] Se añaden validaciones de céntimos enteros seguros, signo de reembolsos, método de pago, importes de venta/devolución/movimientos y desbordamiento. La devolución se representa por pago negativo y refund positivo; `DEVOLUCION_EFECTIVO` no se resta una segunda vez.
- [No comprobado] La CI de PR #891 aún no se ha consultado como resultado final; no marcar PASS hasta obtener logs del SHA exacto.
- [Workflow TPV — run 47123357072] Contrato estático SUCCESS; autenticación, storage state y ejecución E2E fueron SKIPPED. [No ejecutado] No se ha realizado todavía un cierre X/Z ni un E2E autenticado con escrituras Wix. El contrato offline no demuestra el comportamiento de Wix Runtime.

### Bloqueos transversales que permanecen
- [SUPERSEDED 2026-12-04] La clasificación por fecha queda retirada; el criterio único vigente es el marcador `PRUEBA-AAAAMMDD-0000XXX` reconocido por helper compartido.todos los escritores/lectores TPV y fiscales.
- Aceptación Runtime: identidad/roles, reservas simples/duales, venta/pago offline, stock Wix Stores, devolución, caja, cierre X/Z y read-back.
- Automatizaciones Wix activas: no ejecutar casos que disparen emails/notificaciones hasta controlar destinatarios y efectos.
- Compensaciones fiscales históricas `PENDING_RECOVERY` y reservas pagadas canceladas: no reintentar ni corregir automáticamente.
- No GO comercial/fiscal hasta completar gates legales, fiscales, de seguridad y aceptación profesional.

**Fuente de estado actual:** este bloque y `DEPLOYMENT-PENDING-CHECKLIST.md` prevalecen sobre los snapshots históricos anteriores del mismo documento. Los informes antiguos se conservan para trazabilidad, no como instrucciones operativas vigentes.

## Actualización del gate Runtime E2E — 2026-12-03

- [PR #896 abierta] Se elimina el requisito obsoleto `data_isolation_confirmed=YES`, que mezclaba el aislamiento CMS Preview/SANDBOX con la clasificación funcional QA.
- El workflow propuesto usa tres gates explícitos: `confirm_writes=YES`, `qa_site_confirmed=YES` (sitio QA designado y datos sintéticos) y `external_effects_guarded=YES` (sin cargos reales, comunicaciones, AEAT, hardware ni automatizaciones no controladas).
- El runner separa `qaEnvironmentClassification=OWNER_DESIGNATED_QA_SITE` de `cmsDataPlane=UNVERIFIED_BY_RUNNER`; no presume que Preview escriba en LIVE ni SANDBOX.
- `bridge-smoke` sigue siendo el modo por defecto; `read-only` no ejecuta writers. `e2e` requiere workflow_dispatch, URL, `STORAGE_STATE_B64` y las tres confirmaciones.
- [GitHub Actions — PR #896 HEAD `2fdb5f06b01b9c625c4270289f26e5cc8c58de7b`] Backend quality gates SUCCESS: Layer 1 40 suites / 488 PASS; Layer 2 18 suites / 283 PASS; suite completa 108 suites / 974 PASS / 0 FAIL; SDK checks y ESLint SUCCESS. Secret scanning SUCCESS. Workflow TPV static contract SUCCESS; URL, autorización, storage state y E2E autenticado fueron SKIPPED. [No comprobado] No se ha ejecutado workflow_dispatch autenticado. Las ocho automatizaciones Wix previamente observadas siguen requiriendo control de efectos para cualquier flujo que pueda dispararlas.
- Documento: [Política de autorización de escrituras Runtime TPV](audits/2026-12-03-runtime-write-gate-policy.md).

**Orden de integración documental:** PR #895 (contrato conciliación), PR #896 (gate Runtime) y después PR #894 (documentación y enlaces). No fusionar #894 antes de sus dependencias.