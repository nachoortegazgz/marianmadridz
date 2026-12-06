# Wix Editor / Velo — plan de ejecución y aceptación TPV

> **Política QA prioritaria:** aplicar [docs/QA-TESTING-POLICY.md](../../docs/QA-TESTING-POLICY.md). Esta política sustituye cualquier paso de este runbook que exija Sandbox obligatorio, identidades cliente sintéticas alternativas, bloqueo general de escrituras QA o prohibición absoluta de notificaciones. El runbook describe pruebas técnicas; la política QA decide las condiciones operativas.

**Propósito:** ejecutar y acreditar el TPV completo en el Runtime real de Wix Editor clásico, sin confundir CI offline, Preview y producción.

**Jerarquía:** objetivos funcionales finales del proyecto → normativa vigente → documentación oficial vigente de Wix/proveedores → implementación y evidencias. Este documento es un runbook subordinado; no puede crear prohibiciones contrarias a esa jerarquía.

## 1. Contexto del sitio

Última consulta histórica documentada: 2026-11-28 (Draft). Esa fotografía está supersedida para la clasificación del entorno por la confirmación expresa del propietario del 2026-12-03: sitio QA único `https://www.marianmadrid.es`, Published y sin actividad comercial real.

- Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- Estado funcional QA: Published, según confirmación del propietario el 2026-12-03. No inferir el estado actual por la fotografía histórica de noviembre.
- Editor: Wix Editor clásico.
- Velo: habilitado.
- Moneda: EUR.
- Zona horaria: Europe/Madrid.
- La clasificación funcional del sitio como QA Published deriva de la confirmación expresa del propietario del 2026-12-03; esta clasificación no sustituye la verificación de la URL/Site ID al iniciar cada sesión.
- La disponibilidad de Git Integration y el SHA realmente cargado en el Editor deben verificarse al abrir Local Editor/Preview; la existencia de `wix.config.json` no demuestra sincronización.

## 2. Qué acredita cada entorno

| Entorno | Qué acredita | Límite |
|---|---|---|
| CI offline | Contratos, lógica, validaciones, lint y suites con mocks/fixtures | No ejecuta WebMethods Velo ni CMS real |
| Wix Editor Preview | Código guardado ejecutado por Wix Runtime, bridge, permisos de Preview, WebMethods y operaciones CMS | Preview asigna rol Admin; no valida la visibilidad nativa de la página TPV para miembros con/sin rol |
| Local Editor (`wix dev`) | Código local sincronizado con Wix Editor sin publicar | Requiere Git Integration y vínculo de sitio/repo comprobados |
| Wix CLI `wix preview` | Preview remoto compartible del proyecto CLI | No confundir con Preview del Editor clásico; la documentación de CLI for Sites condiciona el flujo remoto a que el sitio haya sido publicado |
| Test Site / Release Manager | Validación de funciones que requieren una versión publicada | Requiere publicación previa y exposición configurada |
| Producción | Permisos, integraciones y efectos reales | Solo tras aceptación completa y aprobación productiva |

Documentación oficial:
- Preview mode: https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/testing-troubleshooting/about-testing-code-in-preview-mode
- Git Integration + CLI for Sites: https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/setting-up-git-integration-wix-cli-for-sites
- Wix CLI for Sites: https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/wix-cli-for-sites-commands
- Local Editor: https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/test-your-code-in-the-local-editor
- Create Order (incluye estrategia de aprobación e inventario): https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/orders/create-order
- Add Payments (registra pagos offline; no realiza el cargo): https://dev.wix.com/docs/api-reference/business-solutions/e-commerce/orders/order-transactions/add-payments
- Sandbox y Live (ES): https://support.wix.com/es/article/cms-accessing-and-syncing-your-sandbox-and-live-collections

## 3. Preview, Sandbox y efectos de datos

> **Regla operativa vigente:** este apartado explica el comportamiento técnico de Preview y de los almacenes CMS; no impone aislamiento Sandbox. Las escrituras persistentes están autorizadas en el sitio QA designado mediante los writers canónicos. La clasificación QA del sitio no cambia por ser Published ni por usar un data plane LIVE. No confundir pagos offline registrados con cobros Wix Payments.


No se debe afirmar que Preview aísla los datos sin verificar la configuración CMS. La clasificación funcional QA del sitio designado no depende de que el data plane sea LIVE o SANDBOX. Las escrituras persistentes en el sitio QA están autorizadas por el propietario mediante writers canónicos; se debe registrar el data plane cuando sea verificable, pero no exigir Sandbox como condición general.

Según documentación oficial de Wix:
- Preview está disponible en Wix Editor y permite probar la mayoría del código antes de publicar.
- El usuario de Preview recibe rol Admin. Esto no sustituye la comprobación de visibilidad de la página TPV con un miembro que tenga cualquier rol asignado y otro sin rol. No ejecutar una matriz de autorización backend por rol: los WebMethods TPV v3 usan `Permissions.SiteMember`.
- Si Sandbox está habilitado, las colecciones propias consultadas desde Preview usan su versión Sandbox. Si está deshabilitado, Preview usa la versión Live.
- Sandbox está deshabilitado por defecto en sitios nuevos; debe comprobarse en CMS → Manage collections → More Actions → Advanced Settings.
- Las colecciones de aplicaciones Wix solo tienen versión Live; sus cambios desde Preview afectan al sitio publicado.
- Los cambios de datos en Sandbox persisten al salir de Preview. No se debe sincronizar Sandbox → Live como parte de una prueba.
- Las colecciones propias del TPV incluyen `CajaActual`, `MovimientosCaja`, `TransaccionesTPV` y `ControlOperativo`. El catálogo/Bookings puede consultar colecciones de aplicaciones Wix.

Los registros sintéticos deben llevar el marcador canónico `PRUEBA-AAAAMMDD-0000XXX`, reconocido por el helper compartido, y metadatos estructurados (`testRunId`, `traceId`, SHA, entorno, identidad/rol e IDs relacionados). La fecha no clasifica registros. No se introduce una ruta de negocio diferente ni validaciones más laxas. Los efectos externos se sustituyen por adaptadores/fixtures; nunca se simula un cobro real confirmado.

Los eventos append-only se conservan. Una batería no borra cierres, auditorías ni movimientos históricos para “limpiar” el entorno.

## 4. Preflight de cada ejecución Runtime

1. Confirmar Site ID, Editor clásico, página `/tpv`, Preview abierto y versión de código guardada/sincronizada.
2. Confirmar identidad de Preview y que el bridge muestra `Operaciones autorizadas`.
3. Leer `CASHIER_STATE`; la lectura es estrictamente read-only.
4. Si existe una sesión abierta, el runner se detiene sin cerrarla ni modificarla.
5. Si la caja no está inicializada, el bootstrap ocurre como parte del comando explícito `SESSION_OPEN`, no como efecto secundario de `CASHIER_STATE`.
6. Registrar el contexto Sandbox/Live cuando pueda comprobarse. LIVE no bloquea la prueba en el sitio QA designado. No habilitar ni sincronizar Sandbox como requisito general.
7. No ejecutar dos baterías simultáneas. El workflow usa concurrencia sin cancelación porque interrumpir una sesión abierta dejaría el cierre pendiente.

## 5. Batería E2E TPV

El runner `scripts/wix-preview-tpv-e2e.mjs` debe recorrer el widget real mediante `postMessage`, el controlador Velo, los WebMethods, Wix Orders, Order Transactions, el ledger y CMS. La batería detallada de este documento es una base técnica: ampliar/corregir sus casos para cubrir el ciclo completo descrito en QA-TESTING-POLICY, incluida reserva simple/dual F1-gap-F2, cancelación/reprogramación, devoluciones, notificaciones controladas y conciliación. No dar por cubiertos esos escenarios solo porque el runner actual no los implemente.

Antes de la primera escritura de cada sesión: crear `testRunId`, registrar SHA/identidad/rol, ejecutar el bloque read-only y comprobar el estado de caja, reservas, pedidos y automatizaciones relevantes. Cada registro sintético debe llevar `PRUEBA-AAAAMMDD-0000XXX` y correlación estructurada.

Tras cada transacción que afecte a caja, ejecutar Ticket X y verificar los importes antes de continuar. Al final, resolver pendientes, ejecutar Ticket Z y hacer read-back de `CajaActual`, ledger, movimientos, auditoría y cierre. Una discrepancia detiene la sesión.

La identidad de cliente no se toma de fixtures alternativos: los casos que requieren cliente identificado usan exclusivamente los secretos `WIX_QA_CUSTOMER_EMAIL` y `WIX_QA_CUSTOMER_PHONE` según QA-TESTING-POLICY. No imprimir ni adjuntar sus valores.

1. Handshake `MM_READY → MM_CONTEXT(PENDING)` como acuse de transporte, seguido del contexto final `SUCCESS` o `ERROR` con el mismo nonce/correlación. El acuse `PENDING` no concede permisos ni habilita operaciones; verificar que la interfaz permanece bloqueada hasta el contexto final.
2. Lectura inicial `CASHIER_STATE`; debe ser read-only.
3. Apertura con fondo inicial de 300 €.
4. Entrada de efectivo de 1 €.
5. Arqueo parcial con efectivo contado de 301 €.
6. Venta A sin cobro: pedido Wix APPROVED/NOT_PAID, `TransaccionesTPV` PENDING_PAYMENT, `orderId` y `externalOrderId` correlacionados.
7. `SALE_READBACK` verifica la fila TPV y vuelve a leer el pedido Wix: mismo `orderId`, total exacto en céntimos, estado APPROVED y paymentStatus NOT_PAID.
8. Venta B con efectivo: Add Payments offline, pago Wix APPROVED, pedido PAID, ledger `TPV_PAYMENT/COBRO` y auditoría `PAGO_TPV_CONFIRMADO`.
9. Segundo `SALE_READBACK`: confirma `paymentId`, `ledgerMovementId`, importe entregado, cambio, importe aplicado, pedido PAID y `requiresReconciliation=false`.
10. `CASHIER_STATE` verifica la proyección `CajaActual.salesCount=1` y `cashAmount=300 € + 1 € + venta B`. La venta A pendiente no incrementa caja ni ventas cobradas.
11. Ticket X.
12. Consulta del ledger; todos los movimientos deben estar presentes, con secuencia/hash y suma de efectivo exactas.
13. Ticket Z con contado igual al efectivo esperado (301 € + venta B), diferencia cero y cierre de sesión.
14. Read-back final de `CASHIER_STATE`, ledger y auditoría; verificación de IDs, hashes y eventos de venta, pedido, pago, X y Z.

El runner no usa `SESSION_CLOSE` para sustituir Ticket Z y nunca cierra una sesión que ya existía antes de la ejecución.

**Datos de prueba:** la batería crea dos pedidos Wix en Orders (colección de aplicación Live incluso desde Preview): uno pendiente sin pago y otro con pago offline aprobado. Ambos usan un servicio fijo, sin stock físico, y se correlacionan por `externalOrderId`. El segundo pago es una anotación offline de caja de prueba: Add Payments no recauda efectivo. Ejecutar como batería QA del sitio designado; marcar cada registro como `PRUEBA` y adjuntar `testRunId`, `traceId`, SHA y entorno. El pago es simulado/offline y no recauda fondos reales. Las notificaciones solo pueden dirigirse al cliente QA autorizado. Antes de ejecutar, auditar las automatizaciones que el caso puede disparar, incluidas las ocho `PREINSTALLED` activas asociadas a #520; si no se confirma destinatario efectivo, no ejecutar el caso.

La vista de reservas del cliente debe verificar `CUSTOMER_BOOKINGS` con paginación completa, datos de `extendedBookings.queryExtendedBookings`, estados y paymentStatus de Wix Bookings. Esta consulta es de solo lectura; aún no confirma ni modifica reservas.

La sesión usa actualmente el identificador diario `TPV-SESSION-YYYYMMDD`; por diseño actual solo puede abrirse una sesión de caja por fecha operativa. Una vez ejecutado Ticket Z, no se puede repetir la batería ese mismo día. Un fallo después de abrir la sesión exige terminarla conscientemente desde el flujo de caja/Ticket Z antes de volver a ejecutar; no se debe forzar una segunda apertura ni borrar registros.

## 6. Integración nativa Wix actualmente incorporada

- Pedidos: `orders.createOrder`, `orders.getOrder`, `orders.searchOrders`, `orders.cancelOrder`.
- Cobros: `orderTransactions.addPayments` y `listTransactionsForSingleOrder`. AddPayments registra un pago offline; no recauda efectivo ni procesa tarjeta. El cajero debe haber recibido físicamente el efectivo antes de confirmar el pago en la TPV. El estado aprobado se concilia con el pedido y con el ledger de caja.
- CRM: el contacto seleccionado se asocia a `buyerInfo.contactId` del pedido.
- Bookings: `extendedBookings.queryExtendedBookings` mediante el adaptador `tpvNativeDirectory.js`; lectura paginada y acciones permitidas.
- El pedido nativo Wix usa `settings.orderApprovalStrategy: DEFAULT`; la documentación oficial indica que el inventario se reduce automáticamente según la estrategia de aprobación configurada. El TPV no mantiene un stock paralelo ni decrementa manualmente una segunda vez.
- La integración productiva del TPV con Wix Payments sigue pendiente. El simulador de tarjeta/Bizum solo sustituye la respuesta del proveedor en pruebas offline; no está conectado al writer Runtime ni acredita un pago. `Add Payments` registra un pago offline ya recibido y no realiza el cargo. La batería Runtime actual que usa Add Payments valida el registro offline/caja, no el cobro con tarjeta ni el contrato Wix Payments. Efectivo y anotación offline son los medios implementados en este alcance.
- Las devoluciones aún requieren integración nativa con Payments/Order Billing y su ledger inverso; no se deben simular como reembolso confirmado.

**Importante sobre datos:** las colecciones propias del TPV pueden usar Sandbox si está activado. Las colecciones de aplicaciones Wix (incluidos Orders y Bookings) usan Live también desde Preview. La batería heredada crea un pedido Wix real en Orders sin notificación y usa una línea de servicio para no tocar stock; este comportamiento describe ese escenario concreto, no una prohibición general de notificaciones. Los casos nuevos siguen QA-TESTING-POLICY. Se identifica mediante el marcador sintético y `externalOrderId`; la fecha no determina su clasificación. El pedido debe permanecer claramente marcado como test o cancelarse después de la verificación si el protocolo de pruebas lo exige.

## 7. Workflow y secretos

Workflow: `.github/workflows/wix-tpv-preview.yml`. Procedimiento operativo: [WIX-RUNTIME-E2E-RUNBOOK](../../docs/WIX-RUNTIME-E2E-RUNBOOK.md). Diseño y contrato: [WIX-PREVIEW-AUTHENTICATED-RUNNER](../../docs/WIX-PREVIEW-AUTHENTICATED-RUNNER.md).

- En PR, el workflow usa `Local code` del checkout exacto. En push a `main`, valida que `HEAD`, `GITHUB_SHA` y `origin/main` coinciden y selecciona `Remote - default branch`. Después crea Preview con Wix CLI y ejecuta Playwright autenticado en modo `read-only`.
- En PR de forks no se exponen secretos y no se ejecuta el job Wix.
- `workflow_dispatch` crea también el Preview automáticamente. Permite `bridge-smoke`, `read-only`, `session-open` y `e2e`; los dos últimos requieren apertura autorizada y los tres gates YES.
- Secretos: `CLI_API_KEY` (permiso Wix CLI for Sites - Git Integration), `STORAGE_STATE_B64` (Playwright storageState), `WIX_QA_CUSTOMER_EMAIL` y `WIX_QA_CUSTOMER_PHONE` (solo modo `e2e`). El storage state se decodifica en `RUNNER_TEMP` y nunca se publica ni se adjunta.
- Estado del último run [47689709687](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47689709687): CLI login y whoami SUCCESS; Preview FAILURE por `PUBLISH_PIPELINE_TASK_NOT_FOUND`/timeout; Playwright y Runtime E2E SKIPPED. Consultar [runbook](../../docs/WIX-RUNTIME-E2E-RUNBOOK.md).
- El modo automático read-only consulta bridge, contexto, permisos/capacidades, `CASHIER_STATE` y ledger/auditoría cuando procede; no abre caja, registra ventas/pagos, genera Ticket X/Z ni escribe.
- Los modos escritores usan el runner existente y sus writers canónicos. No se programan automáticamente por commit: abren y cierran una sesión de caja diaria, escriben pedidos/movimientos/auditoría y requieren autorización explícita.
- El workflow crea Preview, nunca publica. Usa concurrencia sin cancelación automática para no interrumpir una sesión escritora.
- La ausencia de secretos, rechazo de Preview, falta de autenticación o fallo de handshake debe producir un workflow fallido, no un PASS estático.
- No se ejecuta una URL de Preview suministrada manualmente: el enlace se genera desde el commit comprobado y el helper exige selección explícita de Local code.
- El informe JSON anonimizado y el localizador de Preview se conservan como artefacto durante 7 días; storageState y logs de credenciales nunca se adjuntan.

## 8. Criterios de aceptación

**PASS CI offline:** suite y gates del SHA concreto terminan en SUCCESS.

**PASS Runtime E2E:** el runner termina PASS en Wix Preview y verifica bridge, WebMethods, escritura, read-back, idempotencia aplicable, arqueo, Ticket X, Ticket Z, cierre y auditoría.

**GO TPV:** CI offline PASS + Runtime E2E PASS + revisión de los efectos de datos + verificación de capacidades y permisos relevantes. El rol Admin automático de Preview no basta para certificar la visibilidad nativa de la página TPV para miembros con/sin rol.

**GO producción:** requiere además implementar y verificar el adaptador productivo Wix Payments y su confirmación nativa antes de cerrar ventas; validar devoluciones reales, configuración fiscal vigente, facturación, permisos, conciliación y obligaciones aplicables. No activar remisión AEAT, firma fiscal productiva ni efectos irreversibles durante QA. Estas exclusiones no bloquean las pruebas funcionales de caja, ventas simuladas, devoluciones internas de prueba o cierres X/Z.

## 9. Evidencia mínima

Por ejecución guardar:
- SHA/branch de GitHub y versión de controlador observada.
- Site ID, tipo de Editor, URL de Preview y hora Europe/Madrid.
- Contexto de datos: Sandbox o Live (no inferido); informativo, no gate de autorización para el sitio QA designado.
- Identidad/rol efectivo de Preview.
- IDs de sesión, movimientos, venta pendiente, Ticket X/Z.
- Read-back CMS/ledger, secuencias, hashes, auditoría y resultado.
- Logs de consola y errores explícitos.

No registrar cookies, tokens, datos de tarjeta ni datos personales innecesarios. Un test estático, mock, HTTP 200 o CI offline nunca se etiqueta como Runtime PASS.
