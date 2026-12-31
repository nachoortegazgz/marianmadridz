# Auditoría de acceso, roles, botones y colecciones TPV

> **Corrección de alcance (2026-12-31, posterior a la auditoría):** la decisión de producto es que la única ACL de acceso/visibilidad de la TPV sea la nativa de Wix Members. Se ha eliminado de `#htmlTPV.txt` todo consumo de roles/capacidades y toda ocultación/deshabilitación por autorización; `src/public/tpvPageController.js` ya no consulta ni transporta `getTpvAccessContext()` al iframe. Los controles se muestran a cualquier visitante que Wix haya dejado entrar en la página; solo se deshabilitan por precondiciones operativas. Los guards backend se conservan como integridad/seguridad de WebMethods, no como filtro de UI/página. Las secciones 1–3 y 7 de abajo describen el estado previo a esta corrección y quedan supersedidas por esta nota y el test contractual actualizado.


**Fecha:** 2026-12-31  
**Base:** `main` en `e8a28011b465f99ff79c159aa774d9a905bfa2f1`  
**Rama:** `audit/tpv-access-role-button-cms-20261231`  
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

Inventario estático de `#htmlTPV.txt`: **56 elementos button, 33 IDs únicos y 23 botones sin ID** (controles de catálogo, métodos de pago, importes rápidos, teclado y elementos dinámicos). Los botones con ID tienen listener o wiring de creación/modal; `tabPersonalizada` es el único botón de catálogo deliberadamente deshabilitado. Los botones sin ID se identifican por atributos de datos/delegación, no por una ruta de negocio paralela.

| Botón / grupo | Política de UI | Backend / precondición |
|---|---|---|
| `openCash` | Solo identidad autorizada; disabled si no `canOpenCash`, ocupada o sesión ya abierta/no preparada. | `SESSION_OPEN` → `abrirSesionCaja`; guard staff y preview/idempotencia. |
| `tabServicios`, `tabProductos`, mosaicos catálogo | Visible para cualquier visitante que haya accedido a la página mediante ACL Wix. | Bookings Services V2 y Stores Catalog V3; catálogo validado en backend. |
| `tabPersonalizada` | Disabled explícitamente. | Sin ruta funcional ni precio personalizado autorizado. |
| `refreshBookingBalances`, búsqueda | Solo `canOperateTpv`; liquidar saldo además exige sesión abierta. | Bookings + Wix Orders; `CitasF2` es proyección, no autoridad de saldo. |
| `cashIn`, `cashOut` | Siempre visible; requiere sesión abierta. El backend valida identidad/permiso. | `registrarMovimientoCaja`; ledger físico append-only. |
| `refund` y controles de modal | Siempre visible; backend valida guard manager y precondiciones de reembolso. | Opciones, cálculo y solicitud revalidan guard manager, venta, motivo y confirmación de efectivo. |
| `cashSummary`, `ticketX`, `printLast` | Staff autorizado; los controles de sesión requieren caja abierta. | Resumen/Ticket X backend. |
| `audit`, `exportMovements`, `exportAudit`, `exportZCurrent`, `exportZMonthly` | Solo `canViewAudit` / `canExport` (manager). | WebMethods de auditoría/exportación revalidan guard manager. |
| `ticketZ`, `printTicketZ` | Siempre visible; backend valida guard manager, segundo conteo y reglas de cierre. | `generarCierreZ` con guard específico manager; writer único. |
| `selectClient`, búsqueda y limpieza cliente; `clearTicket` | Dentro del grid autorizado. | Búsqueda CRM V5; limpieza solo local. |
| `paymentMethods`, `paymentAmount`, 4 importes rápidos, `addPayment`, 13 teclas | `canPreparePayment` depende solo de sesión abierta, quote comercial/fiscal verificada, estado ocupado y ausencia de pagos ya aplicados. | Reutiliza el flujo existente; no escribe CMS hasta el registro autorizado. |
| `saveSale` | Siempre visible; operatividad sujeta a sesión abierta, ticket no vacío y quote listo. El backend autoriza el registro. | `SALE_REGISTER` → venta/pedido Wix y read-back/idempotencia. |
| Modal genérico, ticket de apertura, impresión X/Z y toast | Solo aparecen en el contexto de la acción que abre el modal; al perder acceso se cierra/limpia el modal. | No añade privilegios; la operación original ya fue validada. |

Corrección posterior: el teclado numérico, importes rápidos y `addPayment` no dependen de roles ni capacidades. Se habilitan según sesión abierta, quote verificada, estado ocupado y validaciones del importe/medio.

### Puente y funciones sin botón visible

`src/public/tpvPageController.js` acepta `FISCAL_BOOK_EXPORT` como tipo de mensaje de puente, pero no existe un botón HTML visible que lo invoque. El WebMethod fiscal CSV mantiene guards de staff y manager. La exposición del tipo en el bridge no elimina el guard del método.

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

No hay escritura directa CMS desde el HTML. Tarjeta/Bizum requieren confirmación externa; el registro de pago offline en Wix no equivale a captura PSP.

## 5. ACL live de colecciones — 2026-12-31

Reconsulta directa de Data Permissions API, solo lectura. Todas las filas devueltas tienen `specialPermissions=[]`.

| Colección | Read | Insert | Update | Remove |
|---|---|---|---|---|
| `CajaActual` | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED |
| `ControlOperativo` | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED |
| `TransaccionesTPV` | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED |
| `MovimientosCaja` | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED |
| `HistoricoCierresZ` | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED |
| `CitasF2` | PRIVILEGED | PRIVILEGED | PRIVILEGED | PRIVILEGED |
| `ServiciosCatalogo` | CMS_EDITOR | CMS_EDITOR | CMS_EDITOR | CMS_EDITOR |
| `ComplementosCatalogo` | CMS_EDITOR | CMS_EDITOR | CMS_EDITOR | CMS_EDITOR |

Interpretación:
- Un miembro STAFF no obtiene acceso CMS directo a las seis colecciones operativas por su rol TPV. Los permisos PRIVILEGED son independientes de la UI y de los WebMethods.
- CMS_EDITOR solo afecta a las dos colecciones auxiliares de catálogo. Un usuario STAFF necesitaría además el permiso CMS Editor para acceder directamente; no se observó ninguna concesión especial en esta consulta.
- `dataAccess.js` utiliza `auth.elevate` para operaciones Wix Data del backend. `dataAccessPolicy.js` restringe colecciones/campos y operaciones; `data.js` valida escrituras. La elevación no se expone al HTML.
- `MovimientosCaja` y `HistoricoCierresZ` son append-only. `TransaccionesTPV` admite solo cambios de estado permitidos; `ControlOperativo` protege locks y CAS; `CajaActual` es una proyección gobernada por el writer de caja.

## 6. Anotaciones y lectura actual de colecciones

Consulta CMS de solo lectura, con proyección de campos no personales:

| Colección | Total | Observación actual |
|---|---:|---|
| `CajaActual` | 0 | Sin proyección/sesión persistida devuelta. |
| `TransaccionesTPV` | 8 | Las 8 filas tienen `sourceType=qa`, `recordNature=qa-evidence`, `status=simulated`, `requiresReconciliation=false`; los `orderId` son claves QA `TPV-*`, no IDs nativos de Orders. |
| `MovimientosCaja` | 1 | La fila observada está marcada `recordNature=qa-evidence`. |
| `HistoricoCierresZ` | 0 | Sin cierres históricos devueltos. |
| `CitasF2` | 24 | 24 proyecciones; 1 lleva `recordNature=SYNTHETIC_TEST`; las 24 consultadas tienen `paymentStatus=NOT_PAID`. |
| `ControlOperativo` | 194 | 16 `IDEMPOTENCY`, 7 `RATE_LIMIT`, 72 `WEBHOOK_EVENT`, 29 `WEBHOOK_CLAIM`; el resto incluye locks/cache/alertas y otros controles. |
| `ControlOperativo` — `TPV_AUDIT_EVENT` | 0 | No hay anotaciones de auditoría TPV de operaciones reales en la consulta. |
| `ControlOperativo` — locks TPV | 0 | No hay `TPV_SESSION_LOCK`, `TPV_REFUND_LOCK` ni `TPV_PHYSICAL_LEDGER_LOCK` activos/registrados en la consulta. |

El writer de auditoría `appendTpvAudit()` anota `controlType=TPV_AUDIT_EVENT`, `actorId`, acción, `entityType`, `entityId`, `traceId`, source `TPV_WEB_METHOD` y fingerprint/idempotencia. Los movimientos/ventas correlacionan operador, sesión, pedido, payment intent, movimiento y traceId. El hecho de que hoy haya cero eventos TPV audit y solo filas QA demuestra que las lecturas actuales no acreditan una operación comercial TPV real ni una conciliación end-to-end. No se ha intentado generar esas anotaciones artificialmente.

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
