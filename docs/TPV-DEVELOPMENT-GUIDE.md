# TPV personalizada — guía de desarrollo, depuración y despliegue

**Tipo:** guía técnica canónica de implementación y aceptación TPV.  
**Revisión:** 2026-12-31.  
**Ámbito:** Wix Classic Editor + Velo, HTML Component `#htmlTPV`, TPV v3 y procesos Wix asociados.  
**Autoridad:** [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) → [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) → esta guía → [README TPV v3](../src/backend/tpv/README.md) → código/tests del SHA → evidencia Runtime. [STATE-NOW](STATE-NOW.md) es la única fuente del estado actual.  
**Fuente absorbida:** [ESPECIFICACIONES TPV 2.md](../ESPECIFICACIONES%20TPV%202.md), documento de requisitos de entrada, no contrato ejecutable ni prueba del estado actual.

## 1. Propósito y criterio de diseño

La TPV personalizada es una interfaz y un orquestador de procesos de peluquería. No debe convertirse en una segunda plataforma de catálogo, pedidos, pagos, clientes, reservas o facturación que compita con Wix Apps.

- **Frontend HTML:** presenta estado, captura intención del usuario y renderiza respuestas confirmadas. No autoriza, no fija precios/impuestos definitivos, no decide estados financieros y no escribe directamente CMS.
- **Controlador Velo de página:** valida y enruta mensajes del widget hacia operaciones backend; no sustituye los guards del backend.
- **Backend TPV v3:** autentica/autoriza, valida entradas, recalcula importes, aplica idempotencia/concurrencia, coordina procesos nativos, registra hechos propios y devuelve resultados estructurados.
- **Wix Apps:** SSOT de los dominios nativos que gobiernan (Bookings, catálogo/inventario, Orders, Payments, Contacts, Gift Cards e Invoices cuando se utilicen).
- **CMS propio:** conserva ledger físico de caja, sesión/proyección, intención/correlaciones, auditoría y demás hechos propios según el contrato vigente. No duplica el estado nativo de Wix.

No asumir atomicidad entre CMS y Wix Apps. Cada flujo distribuido necesita idempotencia, recuperación/compensación y reconciliación con lectura posterior.

## 2. Árbol funcional objetivo

1. Identidad y operador: usuario autenticado, operador seleccionado y profesional que presta el servicio son identidades distintas.
2. Caja: consultar estado, abrir sesión, registrar entradas/salidas, resumen, Ticket X y Cierre Z.
3. Venta: seleccionar catálogo, cantidades, cliente opcional, validar ticket, registrar venta/pedido y pagos admitidos.
4. Operaciones posteriores: consultar venta/historial, justificar, cancelar venta pendiente y tramitar devolución autorizada.
5. Informes: resumen por medio, efectivo esperado, diferencias, movimientos y auditoría; exportaciones solo mediante backend y permiso.
6. Documentos: imprimir únicamente recibos/informes confirmados; factura/recibo y QR fiscal solo cuando el proceso nativo/fiscal correspondiente haya confirmado su resultado.

El árbol es objetivo funcional, no afirma que todas las acciones estén integradas o habilitadas hoy. Consultar STATE-NOW y las suites Runtime antes de afirmar disponibilidad.

## 3. Arquitectura y flujo de llamadas

Flujo de referencia verificado en el mapa técnico del módulo:

```text
#htmlTPV.txt
  ⇄ public/widgetBridge.js
  ⇄ public/tpvPageController.js
  ⇄ backend/tpv/*.web.js
  ⇄ core/repositorios TPV
  ⇄ Wix CMS + Wix eCommerce / Wix Apps
```

Responsabilidades identificadas:
- `#htmlTPV.txt`: UI TPV, ticket y captura de operaciones.
- `#htmlAdmin.txt`: interfaz administrativa/estado de caja y Cierre Z, según el mapa TPV.
- `src/public/widgetBridge.js`: handshake, protocolo, correlación, nonce, allowlist y límites del transporte.
- `src/public/tpvPageController.js`: normalización de mensajes y despacho a WebMethods.
- `src/backend/tpv/*.web.js`: fronteras de operación por dominio: ventas, caja, movimientos, cierres, catálogo, devoluciones, auditoría y exportación.
- `tpvRepository.js`: persistencia, ledger, locks, idempotencia, proyección y read-back.
- `tpvNativeCommerce.js`: coordinación con Wix eCommerce Orders, Order Transactions, Orders Settings y devoluciones.
- `tpvSalePreparation.js` / `tpvNativeOrderPayload.js`: preparación de líneas, catálogo, impuestos y payload de pedido nativo.

Antes de modificar una ruta, confirmar que sigue existiendo en el SHA de trabajo y rastrear productores, consumidores, imports, tests y workflows. El mapa no sustituye la lectura del código.

## 4. Contrato del puente HTML

El widget solo envía mensajes permitidos por el protocolo implementado. En el controlador inspeccionado, la allowlist de solicitudes incluye:

`CASHIER_STATE`, `SESSION_RECONCILE`, `SESSION_OPEN`, `CATALOG_SERVICES`, `CATALOG_PRODUCTS`, `CATALOG_VARIANTS`, `CUSTOMERS_SEARCH`, `SALE_VALIDATE`, `SALE_REGISTER`, `SALE_READBACK`, `SALE_COLLECT_PAYMENT`, `SALE_CANCEL_PENDING`, `CASH_MOVEMENT`, `REFUND`, `REFUND_OPTIONS`, `REFUND_CALCULATE`, `TICKET_X`, `TICKET_Z`, `SESSION_SUMMARY`, `AUDIT_LIST`, `CASH_MOVEMENTS_EXPORT`, `AUDIT_EXPORT`.

No copiar ni implementar automáticamente los nombres propuestos en el documento de entrada (`STAFF_LIST`, `SESSION_GET`, `RECEIPT_PRINT`, etc.): no forman parte de la allowlist observada en ese controlador y requerirían contrato, handler, backend y pruebas explícitas.

Requisitos:
- Versión de protocolo, tipo permitido, ID de correlación único, nonce/handshake, límites de tamaño/profundidad, timeout y respuesta correlacionada.
- Validar esquema y payload en cada frontera. Rechazar mensajes desconocidos, campos no permitidos y payloads sobredimensionados.
- No confiar en `actorId`, rol, `operatorId`, `sessionId`, precio, impuestos, total, medio, confirmación de pago ni estado enviados por HTML. Son datos solicitados, no autoridad.
- No enviar secretos, credenciales, tokens ni datos de tarjeta por el puente.
- Mantener la política de origen compatible con el transporte HTML Component real de Wix: el wrapper `onMessage` de Wix documenta `event.data`, y el código del bridge explica que no siempre existe un `event.origin` autenticable (Preview puede presentar origen opaco). No inventar validación de origen en un campo que Wix no garantiza. Conservar la delimitación del elemento widget, allowlist de mensajes, nonce, protocolo y límites. Para otros transportes, aplicar allowlist de origen cuando la API realmente proporcione origen verificable.
- No introducir `postMessage("*")` como solución genérica ni degradar controles existentes.

## 5. Identidad y autorización

Distinguir siempre:
- `actorId`: identidad real autenticada por Wix, resuelta en backend.
- `operatorId`: operador seleccionado y atribuido a la operación.
- `profesionalId`: profesional que presta el servicio, cuando la venta/servicio lo requiera.

Contrato documentado del TPV v3:
- Los WebMethods TPV declaran `Permissions.Anyone` como transporte para USER y MEMBER; el guard de negocio siempre se ejecuta en backend antes de la lectura o escritura.
- `MEMBER`: `auth.getTokenInfo()` debe resolver identidad activa; el subject debe coincidir con `members.getCurrentMember()`. `wix-members-backend.currentMember.getRoles()` autoriza STAFF por el ID Wix inmutable `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc`, propietario por título exacto `ROL MIEMBROS PROPIETARIO` y Admin de sistema como manager. El título visible del rol STAFF no sustituye al ID.
- `USER`: solo se admite el desarrollador de la allowlist del Site ID exacto o un USER conectado a Bookings Staff mediante `associatedWixIdentity.connection.status=CONNECTED`, `wixUserId` exacto y `resourceId` con rol website explícito en `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID`. No se usa `currentMember.getRoles()` para USER; el lookup de roles de miembros no se vincula de forma segura al subject USER. Un USER sin mapping o con mapping ambiguo falla cerrado.
- `requireTpvStaffCollaboratorAccess()` es la frontera común. Los WebMethods la ejecutan directamente o mediante `resolveTpvContext()`/core. Cierre Z, devoluciones, auditoría y exportaciones añaden `requireTpvMarianManager()`; STAFF no puede ejecutar esas acciones.
- `#htmlTPV` no consume flags de roles/capacidades y no oculta ni deshabilita controles por identidad. La única ACL de acceso a la página es la nativa de Wix Members. El HTML puede deshabilitar acciones por precondiciones operativas (sesión, quote, busy, datos y confirmación). Los guards de WebMethods permanecen en backend para proteger operaciones y no constituyen una política visual duplicada. `getTpvIdentityContext()` resuelve identidad/atribución.
- La ACL de visibilidad de la página se configura en Wix Members y no protege WebMethods. Su configuración efectiva en Editor y el comportamiento por identidad requieren Runtime autenticado; no se acreditan con CI offline.

**Estado:** guard y capacidades implementados con pruebas offline; falta Runtime autenticado con MEMBER STAFF (ID configurado), MEMBER PROPIETARIO/Admin, MEMBER sin rol, USER desarrollador en Site ID correcto/incorrecto, USER Bookings Staff conectado con recurso ADMIN/ESTILISTA, USER desconectado, USER con recurso no allowlisted y USER sin mapping. Falta además verificar ACL nativa de la página en Wix Editor y el prompt/login de visitante. No declarar permisos Runtime PASS hasta ejecutar esos casos.

La matriz de 33 botones, capacidades, ACL CMS live y anotaciones de colección está en [auditoría de acceso/roles/botones TPV (2026-12-31)](audits/2026-12-31-tpv-access-roles-buttons-cms.md). Contratos offline añadidos: `tpv.member-role-auth.integration.test.mjs`, `tpv.ui-role-button-matrix.contract.test.mjs` y `tpv.ui-operability.contract.test.mjs` (wiring de botones, cobertura del bridge, adaptadores Wix y bootstrap de CajaActual). `CitasF2.dateYmd` es físicamente DATETIME; los nuevos writes se normalizan a Date UTC-midnight y el lookup de slot usa `slotStart/slotEnd` para no perder registros históricos con representación mixta. Las filas históricas no se migran automáticamente.

## 6. Datos, SSOT y persistencia

### 6.1 Entidades existentes documentadas

El mapa TPV v3 identifica como piezas canónicas:
- `TransaccionesTPV`: intención/registro comercial TPV; no acredita por sí sola el cobro ni el movimiento físico.
- `MovimientosCaja`: ledger físico canónico de caja; también persiste Ticket Z v3 según el contrato.
- `ControlOperativo`: locks, idempotencia técnica, control y auditoría.
- `CajaActual`: proyección/estado de sesión; el singleton heredado no debe confundirse con una sesión v3.
- `HistoricoCierresZ`: colección/contrato legacy; no es el writer de Ticket Z v3.

Estas referencias provienen del README técnico y deben revalidarse contra código, esquema y CMS live antes de cualquier migración o escritura. No son una autorización para crear, renombrar o migrar colecciones.

### 6.2 No crear colecciones paralelas

El archivo de entrada proponía `TpvCashSessions`, `TpvSales`, `TpvCashMovements`, `TpvAuditEvents` y `TpvReports`. **No implementarlas ni aprovisionarlas por defecto.** Son nombres propuestos, no evidencia de colecciones existentes ni una decisión arquitectónica aprobada. Reutilizar entidades y writers canónicos actuales; solo proponer una entidad nueva con ADR/justificación, revisión de esquema, permisos, migración y aceptación del propietario.

### 6.3 Invariantes de persistencia

- No asumir transacciones multi-documento Wix Data.
- Cada operación crítica tiene idempotencia, correlación, lock recuperable y estrategia ante timeout/resultado incierto.
- Liberar locks en error y disponer de recuperación/fencing según el contrato real.
- Ledger físico, movimientos contabilizados, auditoría y cierres finalizados son append-only. Rectificar mediante nuevos eventos correlacionados, no editar/borrar historia.
- Las proyecciones pueden actualizarse solo mediante writer canónico y reconstrucción/reconciliación demostrable.
- No reutilizar singleton/caja heredada ni reconstruir históricos por inferencia.
- La respuesta de escritura no basta: realizar read-back desde el sistema propietario cuando el criterio de aceptación lo requiera.

## 7. Venta, pagos y medios admitidos

### 7.1 Separar hechos

Venta/intención, pedido nativo, intento de pago, pago confirmado por proveedor, movimiento físico, devolución, documento fiscal y asiento son hechos diferentes. No inferir uno a partir de otro ni marcar una venta pagada por un clic del operador.

### 7.2 Contrato de pagos vigente documentado

- La versión V1 del flujo descrito en README habilita `EFECTIVO`, `TARJETA` y `BIZUM`.
- El controlador inspeccionado rechaza métodos distintos de esos tres y exige referencia externa y confirmación explícita del operador para tarjeta/Bizum. Esa confirmación de operador **no equivale a confirmación técnica del PSP** ni a liquidación bancaria. Mantener el estado como pago manual/externo declarado mientras no exista confirmación del proveedor.
- El controlador inspeccionado rechaza más de un elemento de pago en una misma petición (`TPV_PAYMENT_BATCH_UNSUPPORTED`). El README describe pagos parciales **secuenciales**: una venta/pedido, un parcial y un medio por petición, sucesivos parciales correlacionados. No implementar un array de múltiples medios en una sola llamada basándose en el documento de entrada.
- No habilitar `BONO`, `TARJETA_REGALO`, Apple Pay, Google Pay ni otros medios solo por añadir botones/UI. Exigir contrato backend, integración nativa, validación de saldo/estado, idempotencia, read-back y tests. Los seis medios del arqueo Z no significan que todos sean medios de cobro habilitados en V1.
- Un pedido Wix/Order Transaction, Payments transaction y movimiento de caja deben conciliarse con sus IDs reales y estados del sistema propietario. No usar un ID de transacción como ID de Order si el contrato de Wix no lo define así.
- No usar datos de tarjeta en la TPV. La tarjeta debe procesarse por proveedor/terminal autorizado; guardar únicamente referencias y estado necesarios.

### 7.3 Reglas de importes

- Moneda funcional: EUR; almacenar/calcultar en céntimos enteros o unidades menores enteras conforme a los helpers existentes.
- El backend recalcula desde catálogo/servicio y reglas autorizadas. Nunca aceptar como definitivos subtotal, impuestos, total, precio o cambio enviados por HTML.
- Pagos positivos y validados; la suma aplicada no puede superar el total, salvo cambio de efectivo calculado por backend.
- El cambio solo afecta al efectivo físico y debe representarse sin duplicar entrada/salida.
- Método desconocido no se convierte en efectivo: conservar como no clasificado/OTROS según el contrato admitido, o rechazar si el writer no lo soporta.
- No fijar un 21 % universal. El 21 % es un tipo general, no una regla suficiente para todos los artículos, servicios, descuentos, rectificaciones o supuestos fiscales. Leer taxCode/taxRate/price configuration nativos y la normativa aplicable; calcular en backend con reglas/versiones trazables. Los precios pueden ser IVA incluido solo cuando la configuración del catálogo/documento lo confirme.

## 8. Sesión de caja, movimientos y efectivo esperado

- Toda operación de caja se asocia a sesión válida, actor, operador, terminal si existe, timestamp servidor, correlación e idempotency key.
- Una sola sesión activa por caja/terminal debe garantizarse con mecanismo concurrente real, no con estado de UI o consulta no protegida.
- Apertura: validar permiso, estado actual, importe inicial y ausencia de sesión activa; crear una sola sesión idempotente y hacer read-back.
- Entradas/salidas: validar permiso, motivo, importe, medio, sesión y límites; registrar movimiento inmutable. El saldo físico se afecta solo cuando el medio es efectivo.
- Efectivo esperado:
  `efectivo cobrado + entradas efectivo - salidas efectivo - devoluciones efectivo - cambio entregado`.
  Validar el signo y representación del cambio para no descontarlo dos veces: el modelo debe decidir si registra importe entregado y cambio o solo efectivo neto ingresado. No sumar simultáneamente ambas representaciones.
- Resumen por medio y efectivo esperado se derivan de hechos confirmados del ledger, no de acumuladores del navegador.
- El fondo de apertura/heredado y los movimientos legacy deben reconciliarse con su fuente antes de incluirse. No inferir el saldo desde `CajaActual` únicamente.

## 9. Ticket X, Cierre Z y arqueo

### Ticket X
- Informe de consulta parcial; no cierra ni muta la sesión.
- Calcula acumulados actuales desde fuentes canónicas, desglosa medios, efectivo esperado, ventas, devoluciones y movimientos.
- La consulta/impresión sensible se audita si el contrato lo exige.
- No presentarlo como cierre ni como documento fiscal.

### Cierre Z
- Operación final e idempotente por sesión/cierre.
- Requiere guard de gerencia específico según el contrato backend.
- Bloquea nuevas operaciones concurrentes de esa sesión antes de calcular/cerrar.
- Calcula totales en backend, conserva desglose, primer/segundo conteo y motivo de diferencia según contrato actual.
- Registra cierre persistente en el writer canónico TPV v3; el mapa actual señala `MovimientosCaja`, no `HistoricoCierresZ`.
- Una vez finalizado, no reabrir ni sobrescribir. Rectificaciones mediante eventos vinculados.
- Cualquier afirmación de atomicidad entre bloqueo, ledger y cierre necesita prueba de concurrencia Runtime; offline no la acredita.

## 10. Devoluciones, pedidos e inventario

- Devolución requiere venta/pedido/pago origen verificable, permiso, motivo, importe permitido y medio compatible. No exceder el saldo reembolsable ni repetir una refund nativa tras timeout incierto.
- Distinguir solicitud/cálculo, refund iniciado, refund confirmado por Wix/proveedor y movimiento físico de caja.
- Conciliar refundId, orderId, paymentId, saleId, sesión y ledger cuando existan.
- Wix eCommerce/Stores gobierna Orders, Order Transactions, inventario y reglas nativas. No duplicar stock/pedido ni reponer por inferencia. Cancelación/reposición depende de política nativa leída y estado real.
- Los flujos de Booking Payment/servicios y TPV presencial tienen contratos distintos; no simular sesión de caja humana para conciliaciones de pago online.
- Reconciliación de CitasF2/Bookings no equivale a cobro ni a movimiento de caja.

## 11. Catálogo, clientes y profesionales

- Catálogo y variantes se consultan mediante las integraciones nativas aprobadas; IDs, precio, variante, impuestos y disponibilidad deben validarse en backend al confirmar.
- Contactos se asocian mediante identificador Wix real; no confiar en nombre/email enviados por widget ni copiar datos fiscales sin necesidad.
- Distinguir cliente, miembro autenticado, colaborador/actor, operador TPV y profesional que presta el servicio.
- Bookings gobierna servicios/reservas/profesionales nativos; no crear un catálogo paralelo en CMS.
- Tarjetas regalo y bonos solo se admiten cuando la integración nativa y su saldo/validez estén realmente conectados.

## 12. Auditoría, historial y exportación

Auditar según contrato de dominio: operaciones de caja/venta/pago/devolución/cierre, accesos denegados, cambios sensibles, consultas de historial/informes, impresiones y exportaciones. Minimizar datos personales y nunca incluir secretos, tokens ni datos de tarjeta.

- Los eventos de auditoría deben ser append-only, con actor backend, operador atribuido, acción, entidad/correlación, resultado, fecha servidor y traceId.
- No crear una colección de auditoría paralela: reutilizar el writer/ledger actual.
- Exportar desde backend con autorización, filtros validados, límites de volumen, snapshot reproducible y evento de auditoría. CSV/XLSX son formatos de salida, no contratos de persistencia.
- El archivo de entrada propone exportación CSV obligatoria/XLSX opcional; tratarlo como requisito funcional pendiente de aceptación, no como función disponible ni como obligación legal.
- No afirmar que consultas sensibles se auditan hasta verificar todos los call sites y read-back.

## 13. Recibos, facturas y Veri*Factu

- La emisión fiscal es independiente del flujo comercial y del movimiento físico.
- No inventar API Wix Receipts ni asumir que Wix Invoices V1 satisface todos los requisitos fiscales españoles.
- El QR/URL Veri*Factu debe proceder del proceso fiscal autorizado y del registro oficial correspondiente; nunca generarlo en HTML ni simularlo como real.
- Mantener los gates fiscales existentes y su separación del TPV operativo. No crear un interruptor genérico que secuestre ventas/caja.
- Antes de activar emisión, series, encadenamiento, huella, QR o remisión: contrastar normativa vigente BOE/AEAT, versión de software, configuración, evidencias y revisión fiscal competente.
- Un recibo comercial, justificante de pago, factura y registro SIF son documentos/hechos diferentes.

## 14. Pruebas y depuración por capas

Seguir el [contrato operativo IA](AI-OPERATING-CONTRACT.md) y [política QA](QA-TESTING-POLICY.md). Secuencia TPV:

1. **Static/code review:** confirmar rutas, firmas, imports, guards, esquemas, mensajes y scripts existentes. No marcar PASS por leer código.
2. **Tests focalizados:** bridge/protocolo, controller, normalización, venta, pago, caja, movimiento, refund, X/Z, auditoría y export.
3. **Contratos:** WebMethods/Permissions, esquema de entradas/salidas, idempotencia, errores, Wix SDK y compatibilidad de datos.
4. **Integración offline:** CMS/Wix/eCommerce/PSP reemplazados solo en sus adaptadores; mantener lógica real de dominio y asserts de persistencia.
5. **CI:** Layer 1/2, suite completa, SDK checks, ESLint y workflows aplicables. Registrar SHA final.
6. **Wix Preview/Runtime autenticado:** entorno real identificado, identidad USER/MEMBER/staff/manager, guards, bridge, UI y llamadas backend.
7. **Read-back:** volver a consultar CMS, Orders, Order Transactions/Payments, refunds, movimientos, sesión, cierre y auditoría desde sus sistemas propietarios.
8. **Concurrencia y recuperación:** doble apertura, doble cobro, replay, timeout incierto, lock vencido, liberación en error, cierre concurrente, reintento de refund y fallo parcial.
9. **E2E y aceptación:** venta producto/servicio, pagos secuenciales, cancelación, devolución, arqueo X/Z, apertura siguiente y conciliación exacta.
10. **Despliegue:** solo después de todos los gates aplicables, revisión del diff, autorización y verificación de versión activa.

No ejecutar escrituras en Test Site sin confirmar el plano de datos: la política QA advierte que Test Site puede compartir CMS con Published. Editor Preview, Test Site y Live no son equivalentes. No asumir que Sandbox aplica a Wix App collections. El runbook actual es manual/read-only por defecto; no habilitar modo de escritura ni pagos reales por inferencia.

### Matriz mínima de regresión

| Flujo | Casos mínimos |
|---|---|
| Bridge | handshake válido/inválido, nonce, replay, mensaje no permitido, payload grande, timeout, widget destruido |
| Identidad | USER autorizado/no autorizado, MEMBER autorizado/no autorizado, staff desconectado, asociación ausente/ambigua, rol insuficiente |
| Catálogo/venta | producto inexistente, variante inválida, precio alterado desde HTML, impuesto, cantidad inválida, cliente inexistente |
| Pagos | efectivo exacto, efectivo con cambio, tarjeta/Bizum sin referencia, sin confirmación, parcial secuencial, duplicado, timeout incierto, batch rechazado |
| Caja | doble apertura concurrente, caja inexistente, sesión cerrada, movimiento no efectivo, motivo ausente, importe inválido |
| Refund | importe superior, origen inexistente, refund repetido, proveedor pendiente/fallido, conciliación ledger |
| X/Z | X no muta; Z manager-only, doble clic/replay, dos cierres concurrentes, segundo conteo, diferencia/motivo, read-back append-only |
| Auditoría/export | acceso denegado auditado, filtros/volumen, export reproducible, no PII/secretos |
| Fiscal | fiscal deshabilitado no bloquea dominio; no QR ficticio; writer/outbox solo con gates aprobados |

## 15. Desarrollo, refactorización y limpieza

- Trazar cada cambio a un criterio de esta guía y una issue/PR activa.
- Corregir causa raíz; no añadir botones, medios, colecciones, mensajes o endpoints aislados sin cerrar el recorrido E2E.
- No mantener dos writers de caja/venta ni migrar contratos legacy sin reconciliación de datos y plan de compatibilidad.
- Eliminar código muerto solo después de búsqueda de referencias, consumers, imports dinámicos, workflows y datos históricos.
- No convertir snippets del documento de entrada en código productivo: contenían APIs/mensajes/campos no verificados, modelo de pagos mixtos incompatible con el controlador inspeccionado y cálculos monetarios con decimales flotantes. Reimplementar solo desde contratos vigentes y pruebas.
- No debilitar tests, guards, permisos ni idempotencia para obtener PASS.
- Actualizar este documento solo cuando cambie el contrato; el estado y los resultados de ejecución viven en STATE-NOW y PR/issues.

## 16. Despliegue y criterio de GO

Release TPV permanece **NO-GO** mientras falte cualquier gate exigido por [RELEASE-READINESS](RELEASE-READINESS.md) o [STATE-NOW](STATE-NOW.md). Como mínimo, antes de declarar GO deben existir:
- CI completo sobre el SHA exacto candidato.
- Wix Runtime autenticado con identidades y roles reales.
- Read-back CMS/Orders/payments/refunds/ledger/auditoría.
- Pruebas de concurrencia e idempotencia en el entorno objetivo.
- Conciliación de caja y Cierre Z.
- Validación fiscal aplicable y controles de efectos externos.
- Rollback/compensación y aceptación del propietario.
- Confirmación de versión activa tras despliegue autorizado.

No fusionar, publicar ni activar pagos, automatizaciones, notificaciones o remisiones fiscales solo porque esta guía o un workflow diga que el proceso está preparado.

## 17. Discrepancias relevantes encontradas en la especificación de entrada

| Propuesta en ESPECIFICACIONES TPV 2.md | Tratamiento consolidado |
|---|---|
| Crear `TpvCashSessions`, `TpvSales`, `TpvCashMovements`, `TpvAuditEvents`, `TpvReports` | No crear; el sistema ya documenta entidades/writers canónicos distintos. Requiere ADR si se propone cambio. |
| Aceptar múltiples medios en un único array de pago | Incompatible con el controlador inspeccionado, que rechaza arrays con más de un medio; usar parciales secuenciales existentes o diseñar nueva versión con contrato y migración. |
| Habilitar bonos/tarjetas regalo/otros con botones | No habilitar sin soporte backend e integración nativa. V1 documenta EFECTIVO/TARJETA/BIZUM. |
| Tarjeta/Bizum como confirmación manual | No equivale a PSP confirmado; etiquetar el estado correctamente y no afirmar liquidación. |
| 21 % como IVA general fijo | No codificar tasa universal; resolver taxCode/configuración y normativa por línea/documento. |
| Roles cajero/encargado/supervisor/admin propuestos | No sustituir guards existentes ni inventar roles; aplicar guards backend reales y matriz autorizada. |
| Nuevos mensajes de bridge sugeridos | No añadir si no están en allowlist/handlers; versionar contrato y pruebas. |
| QR fiscal mediante `fiscalEnabled` genérico | No reemplaza los gates fiscales actuales ni acredita emisión/QR AEAT. |
| Código HTML/JS sugerido al final del archivo | No copiar: snippets no verificados, potencialmente incompatibles y usan importes decimales. |
| “Ya presente” / “pendiente” del widget | No tomar como estado actual: verificar UI, controller, backend, CMS y Runtime del SHA vigente. |

## 18. Fuente absorbida y conservación

[ESPECIFICACIONES TPV 2.md](../ESPECIFICACIONES%20TPV%202.md) se conserva como fuente de entrada histórica para trazabilidad, pero no es SSOT ni guía ejecutable. Sus requisitos útiles quedan incorporados aquí; las propuestas incompatibles o no demostradas quedan identificadas en §17. No borrar el archivo original sin autorización y política de archivo.

**Regla de mantenimiento:** esta guía define el cómo y los contratos TPV. [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) mantiene la decisión canónica de flujo/errores y el backlog ordena trabajo; [src/backend/tpv/README.md](../src/backend/tpv/README.md) mantiene el mapa del código; [STATE-NOW](STATE-NOW.md) mantiene estados y evidencias. No duplicar estado operativo en este documento.


## 19. Interfaz táctil, teclado numérico y conciliación nativa — 2026-12-31

La planificación, matriz de requisitos, escenarios E2E, registro de datos, DoD y gates de release se centralizan en [Matriz maestra de desarrollo TPV](TPV-DEVELOPMENT-MATRIX.md). Este documento define arquitectura y contratos; la matriz define el backlog de aceptación y evidencia por requisito.

La UI de `#htmlTPV.txt` sigue el principio del wireframe de [Domestika — Interfaz de usuario para terminal de punto de venta](https://www.domestika.org/es/projects/98659-interfaz-de-usuario-para-terminal-de-punto-de-venta-tpv): retícula modular, botones grandes aptos para tacto y módulos reubicables según resolución. El tema actual usa cabecera grafito, superficies gris claro, botones de acción primaria verdes, catálogo en mosaico y totales con jerarquía reforzada. Es una adaptación de los principios, no una copia de recursos gráficos.

El teclado numérico de pago:
- Escribe únicamente en `#paymentAmount`; no crea operaciones, pagos ni escrituras CMS.
- Ofrece dígitos, coma decimal, retroceso y limpiar; limita a dos decimales y mantiene entrada física.
- Se habilita/oculta con el mismo predicado `canPreparePayment` que gobierna el importe y `addPayment`.
- Conserva la ruta existente `renderPaymentSummary` → `addPayment` → `SALE_REGISTER`; no elude cotización fiscal, sesión abierta, permisos, confirmación externa o idempotencia.
- Tiene etiquetas accesibles, controles táctiles de 48–64 px, foco visible y reduced-motion.

La conciliación de código y tenant del 2026-12-31 se documenta en [auditoría de UI, wiring y Wix](audits/2026-12-31-tpv-ui-native-wix-reconciliation.md). Puntos clave:
- Servicios vendibles se leen de Wix Bookings Services V2; productos/variantes de Stores Catalog V3; precios e impuestos se vuelven a verificar en backend.
- Clientes se consultan en Wix CRM Contacts V5; pedidos y anotaciones de pago usan Wix eCommerce Orders/Order Transactions; impuestos usan `taxCalculation.calculateTax`.
- `ServiciosCatalogo` y `ComplementosCatalogo` son espejos/auxiliares propios, no autoridad de catálogo vendible. La lectura actual encontró 70 servicios visibles Bookings con 70/70 IDs presentes en CMS, más 24 IDs CMS fuera del catálogo visible, todos marcados `clientHidden=true`; 34 add-ons nativos coincidentes y 37 IDs CMS adicionales.
- Los 8 registros actuales de `TransaccionesTPV` son QA simulados; el registro actual de `MovimientosCaja` también está marcado QA. Los recuentos no demuestran una venta real ni conciliación E2E.
- No se habilitan BONO, TARJETA_REGALO ni OTROS; tarjeta/Bizum requieren confirmación del proveedor externo y el TPV no realiza captura PSP.

La aceptación estática del wiring y del teclado se cubre en `src/backend/tests/tpv-widget.contract.test.mjs`. Continúan pendientes Runtime Wix autenticado, accesibilidad con lector real y conciliación E2E de una operación autorizada. El estado release permanece NO-GO hasta esas pruebas.
