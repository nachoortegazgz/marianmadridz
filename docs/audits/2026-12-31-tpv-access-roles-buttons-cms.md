# Auditoría de acceso, roles, botones y colecciones TPV

> **Corrección de alcance (2026-12-31, posterior a la auditoría):** la decisión de producto es que la única ACL de acceso/visibilidad de la TPV sea la nativa de Wix Members. Se ha eliminado de `#htmlTPV.txt` todo consumo de roles/capacidades y toda ocultación/deshabilitación por autorización; `src/public/tpvPageController.js` ya no consulta ni transporta `getTpvAccessContext()` al iframe. Los controles se muestran a cualquier visitante que Wix haya dejado entrar en la página; solo se deshabilitan por precondiciones operativas. Los guards backend se conservan como integridad/seguridad de WebMethods, no como filtro de UI/página. Las reglas de identidad de las secciones 1–2 describen autorización backend y no controlan la visibilidad de la UI. La sección 3, los permisos y lecturas de colecciones de las secciones 5–6 se revalidaron contra el HEAD y tenant actuales. La ACL efectiva de la página no se pudo leer desde la integración Wix.


**Fecha:** 2026-12-31  
**Base:** `main` en `e8a28011b465f99ff79c159aa774d9a905bfa2f1`  
**Rama de revalidación:** `audit/tpv-operability-cms-wix-final-20261231`  
**Alcance:** inspección estática de Velo/HTML/backend/tests, revisión de impacto en callers y lecturas Wix de solo lectura. No se ejecutó una venta, pago, devolución, apertura/cierre, settlement de reserva ni escritura CMS.

## 1. Conclusión de acceso

La autorización de la TPV está separada en tres fronteras:

1. **ACL nativa de página Wix Members:** controla quién puede abrir la página.
2. **Presentación:** `#htmlTPV` no consulta roles ni capacidades para mostrar/deshabilitar controles; la página se presenta completa tras superar la ACL nativa Wix.
3. **Autorización de operación:** cada WebMethod ejecuta el guard de backend. `Permissions.Anyone` es transporte para identidades USER/MEMBER, no permiso de negocio.

El acceso a la página depende de Wix Members nativo. Los guards backend se conservan para rechazar invocaciones no autorizadas a WebMethods, aunque los controles permanezcan visibles.

### Identidades exactas

| Tipo de identidad | Regla de autorización | Gerencia |
|---|---|---|
| Wix MEMBER | Token activo; subject exacto = miembro actual; `currentMember.getRoles()` en backend. STAFF por ID Wix `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc`; propietario por título exacto `ROL MIEMBROS PROPIETARIO`. | Propietario y rol sistema `Admin` son manager. |
| Wix USER colaborador | Desarrollador en allowlist del Site ID exacto, o Bookings Staff `CONNECTED` con `wixUserId` exacto, `resourceId` presente y rol website allowlisted en `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID`. El mapa actual contiene tres recursos: uno `ADMIN` y dos `ESTILISTA`; nuevos colaboradores requieren alta explícita y prueba. | Solo mapping website `ADMIN` o allowlist de desarrollador. |
| Visitante / miembro sin rol / USER sin mapping | No autorizado. | Ninguna. |

**Corrección documental:** `currentMember.getRoles()` aplica a MEMBER, no a USER. Un token USER no se vincula de forma segura a un miembro mediante esa API. En la rama USER, Bookings Staff conectado es el vínculo de identidad y el rol website proviene del mapa de recursos permitido. Se alinearon los documentos canónicos para retirar la descripción anterior incorrecta.

### Página y login Wix

`src/pages/TPV.yl5th.js` solo conecta `#htmlTPV` con `initializeTpvPage()`; no implementa por sí mismo un redirect/login ni ACL. La restricción de página debe permanecer en Wix Members nativo con los roles acordados `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`.

La consulta actual de `GetSiteContext` devolvió **Draft**. La integración disponible no expone en este contexto una lectura autoritativa de la ACL de esa página y de las asignaciones efectivas de roles. Por ello no se afirma que la página esté publicada, que el login prompt se presente correctamente o que la ACL real coincida con los roles configurados en backend. La ACL de página debe seleccionar exactamente el mismo rol STAFF cuyo ID backend es `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc`; una etiqueta parecida con otro ID puede permitir entrar a la página y, correctamente, ser denegada por backend. Además, la rama backend USER colaborador no garantiza por sí sola que una ACL de página de tipo Member deje cargar a un colaborador Wix: hay que probar ambas identidades en Runtime. Si la página se expusiera accidentalmente, el guard backend sigue denegando operaciones y el HTML no habilita el cobro; esto no sustituye la corrección de la ACL.

## 2. Matriz de capacidades

Las capacidades proceden de `getTpvAccessCapabilities()`; no son datos que el navegador pueda elegir.

| Capacidad | STAFF autorizado | Propietario/Admin |
|---|:---:|:---:|
| Entrar/operar TPV, catálogo y clientes | Sí | Sí |
| Abrir caja | Sí | Sí |
| Registrar venta y preparar pago | Sí | Sí |
| Entrada/salida de efectivo | Sí | Sí |
| Consultar saldos de reservas y liquidar con sesión abierta | Sí | Sí |
| Resumen de caja y Ticket X | Sí | Sí |
| Devoluciones | No | Sí |
| Historial/auditoría TPV | No | Sí |
| Exportaciones de movimientos/auditoría/cierres Z | No | Sí |
| Cierre Z | No | Sí |
| Migraciones administrativas | No | Sí |

La ruta de cierre Z requiere el guard específico `requireTpvZCloseManagerAccess()`; devoluciones, auditoría y exportaciones requieren guard manager. STAFF no obtiene autoridad administrativa por ser Bookings Staff ni por disponer de una sesión abierta.

## 3. Botones, visibilidad y operatividad

Revalidación del HTML actual tras la fusión de PR #2310:
- 56 elementos `<button>`, 33 IDs únicos. Todos los botones con ID tienen wiring directo salvo `tabPersonalizada`, que es la única acción deliberadamente deshabilitada y no tiene listener.
- Los controles dinámicos se enlazan mediante `data-action`, `data-customer-index`, `data-settle-booking`, `data-payment-key`, `data-cash`, `data-method`, `data-remove-payment` y selectores equivalentes.
- No hay filtros de visibilidad ni uso por rol/capacidad dentro de `#htmlTPV`. Los controles se muestran; sus estados disabled responden a precondiciones operativas (sesión, cotización verificada, operación ocupada, importes y confirmaciones).
- `tabPersonalizada` permanece deshabilitada porque faltan clasificación fiscal y autorización/cálculo backend de descuentos.
- En V1 solo son elegibles `EFECTIVO`, `TARJETA` y `BIZUM`. Los botones BONO, TARJETA_REGALO y OTROS se muestran explícitamente como no verificados/no habilitados; no deben activarse por un cambio visual.
- El teclado numérico y los importes rápidos alimentan `paymentAmount` y `renderPaymentSummary`; no abren un writer alternativo ni escriben CMS.
- `openCash` se habilita mediante `canOpenSession` devuelto por backend. La lectura de caja no crea el singleton: cuando `CajaActual` no está inicializada, `CASHIER_STATE` devuelve `NOT_INITIALIZED` y permite que la acción explícita `SESSION_OPEN` lo inicialice.
- Los 26 tipos de solicitud permitidos por el controlador tienen caso de despacho; las operaciones de lectura/escritura declaradas por el HTML están dentro de esa allowlist.

| Área | Acción / ruta | Condición de operación |
|---|---|---|
| Conexión/caja | `retryCashState`, `openCash` | Reintento de lectura; apertura con preview, idempotencia y guard backend. |
| Catálogo | Servicios, productos, variantes | Bookings Services V2 y Stores Catalog V3; precios e impuestos se recalculan en backend. |
| Clientes | Buscar, seleccionar y limpiar | CRM Contacts V5; limpieza local, sin escritura CMS. |
| Venta/cobro | Teclado, importes rápidos, medio, añadir pago, confirmar venta | Sesión abierta, quote comercial/fiscal verificada, importe y confirmación de efectivo o referencia externa. |
| Reservas | Actualizar, buscar y liquidar saldo | Proyección CitasF2 como candidato; saldo y pedido verificados contra Bookings/Orders; sesión abierta para liquidar. |
| Caja | Entradas/salidas | Sesión abierta; ledger físico append-only. |
| Devoluciones | Opciones, cálculo y solicitud | Solo efectivo desde TPV V1; guard manager, venta, motivo, confirmación y reconciliación. Reembolsos tarjeta/Bizum se tramitan externamente. |
| Control | Resumen, Ticket X, Cierre Z e impresión | Lectura/impresión de datos confirmados; Cierre Z exige guard manager y segundo conteo. |
| Auditoría/exportación | Historial, movimientos, auditoría, cierres Z y libro fiscal | WebMethods backend con guard manager; no implica que exista un botón para cada mensaje de puente. |
| No habilitado | Tarifa personalizada, bono, tarjeta regalo y otros | Permanecen visibles y deshabilitados hasta implementar contrato de negocio, saldo, fiscalidad, autorización y read-back. |

La página Wix solo debe aplicar la ACL nativa de Members para entrar/mostrar la TPV. Los guards backend siguen siendo la frontera de autorización de cada WebMethod y no son un filtro de UI.

## 4. Wix y Wix Apps: autoridad de datos

| Dominio | Fuente de verdad nativa | Uso TPV |
|---|---|---|
| Servicios | Wix Bookings Services V2 | Catálogo de servicios. |
| Productos/variantes | Wix Stores Catalog V3 | Catálogo de productos e inventario nativo. |
| Clientes | Wix CRM Contacts V5 | Búsqueda/selección de contacto. |
| Impuestos | Wix eCommerce Tax Calculation | Revalidación server-side de la venta. |
| Pedidos y transacciones | Wix eCommerce Orders + Order Transactions | Pedido original, anotaciones de pago y read-back. |
| Reservas | Wix Bookings V2 / extended bookings | Verificación de reserva y saldo. |
| Devoluciones | Wix Order Billing | Cálculo y reembolso dentro de los límites soportados. |

No hay escritura directa CMS desde el HTML. El contexto actual de Wix confirma instalados Bookings, Stores V3, Members Area, Payments, Gift Cards, Invoices V1 y Forms & Payments (además de Blog y Promote SEO). El código TPV usa Bookings, Stores V3, CRM y eCommerce. Members Area es el contexto de la ACL nativa de página, pero la regla concreta de acceso no se ha podido leer desde esta integración. Wix Payments está instalado, pero el TPV no integra captura PSP/datáfono: tarjeta/Bizum requieren confirmación externa y la anotación offline en Orders no equivale a captura. Gift Cards está instalada, pero no hay adapter de saldo/validación en el TPV y por eso el botón permanece disabled. Invoices V1 está instalada, pero el TPV no tiene un writer nativo de Wix Invoices V1; los exports/ledger fiscales no deben presentarse como factura emitida.

## 5. Esquemas y permisos CMS live — revalidación 2026-12-31

Consulta directa de `GET /wix-data/v2/collections/{id}` en el sitio Draft. Los permisos devueltos en los esquemas actuales son `ADMIN` para las cuatro operaciones; esto sustituye la fotografía anterior que describía `PRIVILEGED` y `CMS_EDITOR`.

| Colección | Revisión | Read | Insert | Update | Remove |
|---|---:|---|---|---|---|
| `CajaActual` | 24 | ADMIN | ADMIN | ADMIN | ADMIN |
| `ControlOperativo` | 99 | ADMIN | ADMIN | ADMIN | ADMIN |
| `MovimientosCaja` | 119 | ADMIN | ADMIN | ADMIN | ADMIN |
| `TransaccionesTPV` | 8 | ADMIN | ADMIN | ADMIN | ADMIN |
| `HistoricoCierresZ` | 49 | ADMIN | ADMIN | ADMIN | ADMIN |
| `CitasF2` | 63 | ADMIN | ADMIN | ADMIN | ADMIN |
| `ServiciosCatalogo` | 206 | ADMIN | ADMIN | ADMIN | ADMIN |
| `ComplementosCatalogo` | 144 | ADMIN | ADMIN | ADMIN | ADMIN |
| `RegistroIntegracion` | 5 | ADMIN | ADMIN | ADMIN | ADMIN |

La capa backend usa `@wix/data` con `auth.elevate` centralizado en `dataAccess.js`; `dataAccessPolicy.js`, validadores y hooks limitan escrituras por colección/campos/estado. La elevación no se entrega al iframe. No se debe conceder CMS Editor a operadores para sortear los WebMethods. La ACL de la página TPV es una configuración nativa Wix independiente y no ha sido leída ni modificada en esta revalidación.

## 6. Lectura de datos y conciliación de colecciones — revalidación 2026-12-31

Se ejecutaron consultas de recuento y lecturas acotadas a IDs, naturaleza, estado y referencias técnicas. No se consultaron nombres, teléfonos, emails, direcciones ni payloads personales; no se escribió ni modificó ningún registro.

| Colección | Total | Observación de la lectura |
|---|---:|---|
| `CajaActual` | 0 | Sin singleton/proyección. El backend contempla el estado `NOT_INITIALIZED` y crea el singleton solo durante `SESSION_OPEN`, no durante la lectura de estado. |
| `ControlOperativo` | 194 | Mezcla de locks, idempotencia, webhooks y alertas de distintos dominios. No debe interpretarse el total como 194 eventos TPV. |
| `MovimientosCaja` | 1 | Registro `recordNature=qa-evidence`, `recordSource=qa`; sin `transactionId` ni `sessionId`. No es evidencia de una venta real. |
| `TransaccionesTPV` | 8 | Las 8 filas son `qa-evidence`, `sourceType=qa`, `status=simulated`; sus referencias `orderId` son claves `TPV-*`, no GUID de Wix Orders. No son ventas reales. |
| `HistoricoCierresZ` | 0 | Sin cierres Z persistidos. |
| `CitasF2` | 24 | Todas las filas leídas tienen `paymentStatus=NOT_PAID`; una está marcada `SYNTHETIC_TEST` y 23 tienen `recordNature=null`. `dateYmd` es físicamente DATETIME pero los 24 registros contienen valores mixtos: 10 strings `YYYY-MM-DD` y 14 objetos DateTime. No se clasifican como reales ni se modifican. |
| `ServiciosCatalogo` | 95 | Colección auxiliar; la fuente operativa de servicios sigue siendo Bookings Services V2. |
| `ComplementosCatalogo` | 71 | Colección auxiliar; no sustituye los add-ons nativos de Bookings ni el catálogo de Stores. |
| `RegistroIntegracion` | 1 | Único registro observado: `tpv.qa.completed`, `tpv-test-runner`, `not-sent-simulated`; no acredita entrega a un sistema externo. |
| `MapaStaff` | 7 | Recuento de maestro; no se leyeron datos personales ni fiscales. |

La TPV lee candidatos de saldo desde `CitasF2`, pero `tpvReservas.web.js` vuelve a consultar Bookings Extended Bookings y Orders/transactions, verifica el pedido original, el total y los pagos antes de presentar/liquidar el saldo. Por tanto, `CitasF2` es proyección/correlación, no autoridad de saldo. Las 23 filas sin `recordNature` siguen siendo deuda de clasificación y requieren conciliación read-only contra Bookings antes de cualquier migración o limpieza. Además, el filtro por `dateYmd` devolvió 6 items al comparar con la cadena `2026-12-31` y 5 al comparar con el DateTime `2026-12-30T23:00:00Z`, demostrando que el campo mixto produce resultados parciales. Se corrigió el writer de hooks para normalizar nuevos `dateYmd` a Date UTC-midnight y validar fecha calendario; `_findExistingCitasForSlot` ahora busca por `serviceId + slotStart + slotEnd` (campos DATETIME canónicos), no por el campo mixto. Las filas históricas no se han migrado ni reescrito. Se añadieron regresiones en `data.hooks.test.mjs` y `booking.core.concurrency.test.mjs`.

## 7. Impacto en archivos y alineación

Cambios de código:
- `#htmlTPV.txt`: eliminado el estado de roles/capacidades y todo gating visual por autorización; la UI completa depende solo de Wix ACL nativo y de precondiciones operativas.
- `src/backend/tests/tpv.member-role-auth.integration.test.mjs`: añade pruebas explícitas de capacidades STAFF (caja/ventas/movimientos sí; devolución/auditoría/export/Z no) y propietario (capacidades manager sí).
- `src/backend/tests/tpv.ui-role-button-matrix.contract.test.mjs`: contrato de UI sin filtro de rol, visibilidad completa, precondiciones operativas del teclado y guards backend manager.

Documentación alineada:
- `docs/TPV-UNIFIED-FLOW.md`
- `docs/TPV-DEVELOPMENT-GUIDE.md`
- `src/backend/tpv/README.md`
- `docs/PROJECT-CANON.md`
- `docs/PROJECT-DIRECTIVES.md`
- `docs/AI-PROJECT-CONTEXT.md`
- `docs/WIX-DEVELOPMENT-CONTRACT.md`
- `docs/REQUIREMENT-TRACEABILITY.md`

Los módulos nativos y WebMethods no requieren cambio de contrato: sus guards ya cubren las operaciones y el HTML sigue consumiendo el bridge existente. La conciliación con Bookings/Stores/CRM/Orders se mantiene en sus adaptadores nativos; las colecciones propias no sustituyen fuentes de verdad Wix.

## 8. Pendiente para aceptación

1. Confirmar en Wix Editor que la ACL de la página TPV selecciona el rol STAFF cuyo ID es `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc` y el rol propietario, y que un visitante recibe login/denegación.
2. Ejecutar Runtime autenticado con MEMBER STAFF, MEMBER propietario, MEMBER sin rol, USER Bookings Staff conectado (roles website permitidos/no permitidos), USER sin mapping y visitante.
3. Verificar en Runtime la visibilidad/operatividad de los 33 IDs, controles dinámicos, teclado, modales y pérdida de rol en sesión.
4. E2E autorizado y separado para venta/pago, movimientos, reserva/saldo, devolución, Ticket X, Cierre Z y anotaciones/read-back Wix Order/Order Transactions/CMS. No crear registros reales para suplir evidencia.
5. Confirmar publicación/sincronización Wix Editor. GitHub CI no demuestra que el HTML del sitio publicado corresponda al SHA.

**Estado:** código de autorización y matriz estática actualizados; tenant CMS ACL read-only confirmado; Runtime por identidad, ACL nativa de página y conciliación transaccional real siguen NOT RUN. TPV release permanece **NO-GO**.

## 9. Límites y siguientes verificaciones

- La revalidación de código, esquemas, recuentos y catálogos nativos es estática/contractual y de solo lectura. No se ejecutó venta, cobro, devolución, apertura/cierre, settlement, impresión ni escritura CMS.
- No se ejecutó Wix Preview/Runtime autenticado ni lector de pantalla real. La ACL de página y el comportamiento real para miembros/colaboradores siguen pendientes de comprobación en Wix Editor/Runtime.
- No se ha conciliado cada una de las 23 proyecciones CitasF2 sin `recordNature` con su reserva y pedido nativos. No liquidar ni limpiar esas filas por inferencia.
- La TPV no captura tarjeta/Bizum ni acredita hardware de datáfono; el pago externo debe completarse y confirmarse fuera de Wix antes de anotar el pago offline.
- Los registros de venta y movimiento actuales son QA simulados; no existe evidencia de una operación comercial real ni un cierre Z real.
- La publicación del sitio no se ha realizado.

**Criterio:** la visibilidad y el cableado de UI están cubiertos por contrato; la aceptación de acceso real, lector de pantalla, operaciones transaccionales y conciliación de cada reserva requiere Runtime/E2E autorizado.


## 10. Revalidación de inventario y conciliación CMS — 2026-12-31

Esta actualización complementa la inspección anterior y conserva su alcance de solo lectura. Se revisaron IDs, naturaleza de registro, estado y referencias técnicas; no se leyeron nombres, emails, teléfonos, direcciones ni payloads personales y no se modificaron registros de negocio.

| Colección | Total observado | Hallazgo |
|---|---:|---|
| `CajaActual` | 0 | Sin singleton/proyección; la lectura no debe inicializarlo. |
| `ControlOperativo` | 194 | Mezcla de locks, idempotencia, webhooks y alertas; el total no equivale a eventos TPV. |
| `MovimientosCaja` | 1 | Registro QA; sin `transactionId` ni `sessionId`, no acredita movimiento comercial real. |
| `TransaccionesTPV` | 8 | Todas QA/simuladas; `orderId` son claves `TPV-*`, no IDs nativos de Wix Orders. |
| `HistoricoCierresZ` | 0 | No hay cierres Z persistidos. |
| `CitasF2` | 24 | Todas las filas leídas con `paymentStatus=NOT_PAID`; 1 `SYNTHETIC_TEST`, 23 sin `recordNature`. |
| `ServiciosCatalogo` | 95 | Catálogo auxiliar; Bookings Services V2 sigue siendo autoridad. |
| `ComplementosCatalogo` | 71 | Auxiliar; no sustituye add-ons de Bookings ni Stores. |
| `RegistroIntegracion` | 1 | `tpv.qa.completed`, `not-sent-simulated`; no acredita entrega externa. |
| `MapaStaff` | 7 | Recuento solamente; no se leyeron atributos personales. |

La capa de datos confirma permisos `ADMIN` para Read/Insert/Update/Remove en las colecciones operativas inspeccionadas. Esto no sustituye la ACL nativa de la página TPV ni los guards backend. La elevación `auth.elevate` permanece en backend y no se debe conceder CMS Editor a operadores para sortear WebMethods.

### Deuda de clasificación de CitasF2

Las 23 filas sin `recordNature` permanecen sin clasificar. Antes de migrarlas, eliminarlas o exportarlas se deben conciliar en modo read-only contra Wix Bookings Extended Bookings y Wix Orders/transactions. `CitasF2` es proyección/correlación, no autoridad de reserva ni saldo. La TPV debe verificar la reserva, el pedido original, el total y los pagos contra las APIs nativas antes de liquidar.

### SharePoint — evidencia sintética relacionada

Se confirmó la existencia de `QA_Annotations/2026/12` en la biblioteca `MarianMadrid_RegistroFiscal` y se recuperó `PRUEBA-20261231-WIX-SP-ANNOT-001.json`. El contenido indica `recordNature=SYNTHETIC_TEST`, `testOnly=true`, `businessData=false` y `sourceCollection=TrazabilidadEjecuciones`. Tras detectar una discrepancia inicial de `scenarioId`, se alineó el campo en Wix con el valor del archivo y se guardó en Wix `status=PASS_DELEGATED_SHAREPOINT_READBACK` junto con SHA-256, versión y método delegado. El read-back de archivo es una comprobación delegada/Graph del artefacto existente; no prueba ejecución del writer Wix app-only. La colección de origen mantiene `EXECUTION_TRACES_SYNC_ENABLED=false`, por lo que tampoco demuestra exportación automática.

**Conclusión actualizada:** UI/bridge y contratos estáticos tienen cobertura; no se ha ejecutado Runtime autenticado ni una venta/cobro/devolución/cierre real. La TPV continúa **NO-GO** hasta completar pruebas de identidad/ACL en Preview, conciliación transaccional aislada y aceptación de negocio.
