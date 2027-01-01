> **Snapshot histórico 2026-12-31:** BUG-03 describe el estado previo a la decisión del propietario del 2027-01-01. El latch global fue retirado y la sincronización general está autorizada; no mantener este bug como bloqueo actual. La aceptación Runtime/Graph sigue pendiente.

# Checklist consolidada de bugs y bloqueos — corte 2026-12-31

**Base funcional verificada:** `main` @ `91c199e07ec04331a8c47c0fa699a2551ee4b661` (PR #2351 fue documental y se fusionó después en `3bb1e4c602715e966c6f12269ef83ed304b2b8ef`).
**Alcance:** 16 BUG + 7 WIX. Revisión de código, CI y lecturas Wix REST/CMS read-only del tenant.
**Estado de salida:** **RELEASE NO-GO**. No se han ejecutado cobros, reservas, refunds, escrituras CMS, remisiones AEAT ni uploads SharePoint.

## Criterio de estado
- **CORREGIDO EN MAIN**: cambio fusionado y CI verificado.
- **VERIFICADO / SIN REPRODUCCIÓN**: el código/dato actual no reproduce el hallazgo.
- **PARCIAL**: mitigación implementada, falta aceptación Runtime o reconciliación de datos.
- **BLOQUEADO**: requiere dato/acción del tenant, Runtime o evidencia económica externa.
- **NO RESOLUBLE POR INFERENCIA**: no se crean datos ni se alteran estados sin fuente probatoria.

## A. Bugs de código y Runtime

| ID | Sev. | Estado | Hallazgo y evidencia actual | Resolución / criterio restante |
|---|---:|---|---|---|
| BUG-01 | P0 | BLOQUEADO | CI offline no acredita E2E real de Wix Bookings ni persistencia/read-back en Preview. | Requiere Runtime Wix con entorno y efectos externos controlados. |
| BUG-02 | P0 | BLOQUEADO | No existe evidencia Runtime completa de handshake TPV, RBAC y respuestas 403 por perfil. | Probar miembro autorizado/no autorizado y anónimo en Wix Runtime. |
| BUG-03 | P0 | CORREGIDO EN MAIN | PR #2337: `runSharePointSync()` aplica gate global `SHAREPOINT_SYNC_CONFIG.ENABLED=false` antes de lock, CMS, Graph, cursor o alertas. Devuelve `SKIPPED/SHAREPOINT_SYNC_DISABLED`; dryRun es lectura. | Mantener gate cerrado hasta autorización externa específica. |
| BUG-04 | P0 | VERIFICADO / FAIL-CLOSED | Wix live: 24/24 productos resuelven al 21%: 23 heredan `Productos` y 1 (`TAZA PERSONALIZABLE`) tiene el grupo explícito `Productos`. Los 70 servicios visibles heredan `Servicios`, 21%. El grupo `Tarifa personalizada de POS sin impuestos` existe al 0%, pero no está asignado a ningún producto. `wixTaxSettingsCore.taxRate()` rechaza tasa <=0 y el test verifica rechazo del grupo cero. | No cambiar catálogo ni permitir 0% sin una exención aprobada y explícita. Servicios Bookings V2 no exponen `taxGroupId` por ítem; se verifica su grupo predeterminado de app. |
| BUG-05 | P0 | BLOQUEADO POR API DE TENANT | STAFF conserva GUID inmutable. El propietario se identifica por el título exacto `ROL MIEMBROS PROPIETARIO`. GetRoles Info expone el rol de colaborador `Owner` (ID numérico 6601492336091027458) y tres custom roles de colaboradores, pero no el rol Members Area; Query Members tampoco expone role ID. No confundir IDs de colaborador con `_id` del rol de miembro. | No inventar GUID. Para sustituir el título se necesita lectura autenticada de `currentMember.getRoles()` en Wix Runtime. |
| BUG-06 | P0 | PARCIAL | La página de confirmación usa `bookingId` + `displayToken`; no se acredita compra ONLINE E2E con F1/F2 y retorno real. | Requiere prueba autorizada de compra/confirmación en entorno Bookings aislado. |
| BUG-07 | P1 | CORREGIDO EN MAIN | PR #2339: la ruta dinámica canónica `/service-page/<slug>` prevalece sobre un `?serviceId=<GUID>` residual/incoherente. Tests de precedencia y CI PR/post-merge SUCCESS. | Sin cambios adicionales. |
| BUG-08 | P1 | PARCIAL | La saga conserva `BOOKING_STATUS_UNCERTAIN`, reconciliación CRON-11 y `REPAIR_REQUIRED`; no cancela reservas de resultado desconocido. La auditoría live revela además 19 reservas canceladas/pagadas sin proyección, separadas como BUG-16. | Mantener reconciliación por fuente y no fabricar cancelaciones, pagos ni ledger. |
| BUG-09 | P1 | CORREGIDO EN MAIN | PR #2343 invalida cachés ante `onBookingCreated/Updated/Canceled`. PR #2350 hace que fallos parciales de retirada DAYS_CACHE/DUAL_CACHE devuelvan `ok:false`, provocando retry del webhook en vez de marcar éxito con disponibilidad obsoleta. CI PR y post-merge SUCCESS. | Sin cambios adicionales de código; Runtime Wix aún no acreditado. |
| BUG-10 | P1 | BLOQUEO SEGURO | TPV V1 solo reembolsa exactamente un pago EFECTIVO. TARJETA, BIZUM y ONLINE quedan bloqueados; no se sustituyen por efectivo. | Mantener bloqueo. V1.1 requiere refund PSP y conciliación externa. |
| BUG-11 | P1 | CORREGIDO EN MAIN | PR #2348: ambos exportadores Z CSV conservan `requireTpvMarianManager` y añaden `requireAdminPortalAccess`, alineados con el gate de entrada ZONA MARIAN. Tests y CI PR/post-merge SUCCESS. | Runtime ACL aún requiere prueba por perfil. |
| BUG-12 | P1 | CORREGIDO EN MAIN | PR #2341 añadió purga legacy controlada; PR #2349 corrige el doble periodo: ALERT con `expiresAt=created+90d` se purga al vencer; legacy sin `expiresAt` usa antigüedad de creación de 90d y solo estados terminales. CI PR/post-merge SUCCESS. | En vivo hay 21 ALERT sin expiry (20 OPEN, 1 RESOLVED), dentro de la ventana temporal actual; no se purgan. Dos claims FAILED_RETRYABLE requieren reconciliación segura. |
| BUG-13 | P1 | PARCIAL | Mutex 5 min con CAS/fencing, renovación y liberación condicional en saga. No hay medición Runtime que demuestre lock vivo >TTL. | Medir duración real y probar desconexión/renovación/doble reserva antes de cambiar TTL. |
| BUG-14 | P2 | VERIFICADO / HALLAZGO ANTIGUO OBSOLETO | `cajas.web.js` enruta BIZUM a `CAJA_KEYS.BIZUM`. `readExecutionTraces` pagina con `hasNext`, 100 filas por página y hasta 100 páginas: admite >100 registros (hasta 10.000); no corta tras la primera página. | Sin parche necesario para el umbral de 100 registros. El límite de 100 páginas es una salvaguarda explícita. |
| BUG-15 | P2 | DEUDA NO FUNCIONAL | `bookingSaga.js` es grande; no se ha demostrado defecto funcional atribuible al tamaño. | Posponer refactor hasta cerrar integridad/Runtime; preservar contratos y tests. |
| BUG-16 | P0 | BLOQUEO LIVE CONFIRMADO · ISSUE #523 REABIERTA | 19/19 reservas nativas Bookings Reader V2 están `CANCELED/PAID` y 0/19 tienen fila `CitasF2`. Cinco tienen pedidos eCommerce PAID (#10034/#10032/#10030/#10018/#10017), pago APPROVED y cero refunds. Catorce no tienen pedido eCommerce PAID coincidente. No hay coincidencias por booking/order/transaction ID en MovimientosCaja ni TransaccionesTPV. | No crear proyecciones, movimientos, refunds, facturas ni asientos por inferencia. Conciliar evidencia de proveedor/fondos y registrar rectificación append-only solo con fuente. |

## B. Wix / operación / publicación

| ID | Sev. | Estado | Hallazgo y evidencia actual | Resolución / criterio restante |
|---|---:|---|---|---|
| WIX-01 | P0 | BLOQUEADO | No se acredita SHA/branch sincronizado de Wix Editor ni cotejo byte a byte de los cinco HTML. | Comparar Editor con main y revisar/publicar los cinco HTML con aprobación. |
| WIX-02 | P0 | BLOQUEADO · INTEGRACIÓN PENDIENTE | `CajaActual/SINGLE_ITEM_ID` está OPEN, environment OPERATIVO, apertura/cash/expected/counted=300 EUR y difference=0; `posIntegrationStatus=PENDING_RECONCILIATION`, salesCount=0, ticketSequence=0. El único movimiento es QA sintético y las 14 transacciones son simuladas. | Verificar conexión/read-after-write TPV y conciliación real de movimientos antes de declarar caja sincronizada o cerrar sesión. |
| WIX-03 | P0 | RIESGO DE PRIVACIDAD · RUNTIME SIN VERIFICAR · ISSUE #2254 | `custom_alergias-med` está en `Members/FullData` (13 filas, read=ANYONE), pero Custom Fields API informa `defaultPrivacy=PRIVATE`; email custom es `PUBLIC`. `publicMemberVisibility=VISIBLE_TO_MEMBERS_ONLY`, `publicMemberCandidates=ANYONE`; 9 perfiles PUBLIC y 4 PRIVATE. No se leyeron valores ni se probó acceso anónimo. | No cambiar ACL de colecciones system vía API. Verificar en Runtime que campos PRIVATE no se devuelven; revisar en Dashboard si el email debe dejar de ser público y mantener alergias/medicación privadas. |
| WIX-04 | P0 | PARCIAL | No se ha inspeccionado visualmente Home, Twipla, Chaty, BestChat ni textos de notificación en Editor/Dashboard. | Revisar sitio publicado y automatizaciones sin disparar comunicaciones. |
| WIX-05 | P0 | BLOQUEADO | La protección real de `main` no está acreditada; CI SUCCESS no demuestra checks obligatorios. | Consultar branch protection y exigir PR/checks, sin force-push. |
| WIX-06 | P1 | BLOQUEADO | ACL de `/tpv`, `/zona-marian` y visibilidad F2 en `/my-bookings` requieren Runtime. | Pruebas separadas de STAFF/OWNER/miembro/no autenticado. |
| WIX-07 | P1 | PARCIAL · DATOS LIVE | `Terapia de Alisado Espejo Premium` está configurada a 45 minutos. `CitasF2` tiene una fila QA identificada: `9fa2c638-2ee2-47fa-ad9e-788cd544661f`, CONFIRMED/NOT_PAID. | Agent Maker y evidencias SharePoint externas requieren inspección separada. |

## C. Snapshot Wix read-only — 2026-12-31

- **Catálogos:** Stores V3 = 24 productos; Bookings V2 = 94 servicios (70 visibles, 24 ocultos). Grupo predeterminado español `Productos` = 21%; `Servicios` = 21%. No hay productos asignados al grupo 0% `Tarifa personalizada de POS sin impuestos`.
- **ControlOperativo:** 199 filas; 5 COMPENSATION, todas COMPLETED/CANCEL_BOOKING; 0 filas PENDING_RECOVERY; 2 WEBHOOK_CLAIM FAILED_RETRYABLE (attempts=1, HANDLER_FAILED, BOOKING_CREATED y BOOKING_CANCELED); 21 ALERT sin expiresAt (20 OPEN, 1 RESOLVED), creadas entre 2026-12-24 y 2026-12-28.
- **CitasF2:** 25 filas; una QA evidence identificada arriba. Ninguna de las 19 reservas nativas canceladas/pagadas tiene bookingId proyectado.
- **CajaActual:** 1 singleton OPEN, apertura/cash/expected/counted=300 EUR, difference=0, pero `posIntegrationStatus=PENDING_RECONCILIATION`, salesCount=0 y ticketSequence=0. No se infiere conexión TPV conciliada. AeatFiscalLedger=0, AeatFiscalOutbox=0 y LibroAsientosContablesDetalle=0.
- **Cancelaciones pagadas:** detalle de los 19 IDs, 5 pedidos y límites de conciliación en [issue #523](https://github.com/nachoortegazgz/marianmadridz/issues/523), reabierta como P0. No se hicieron escrituras.
- **Rol propietario:** Wix connector no expone el GUID del rol de Members Area; no se sustituye el identificador de título por uno supuesto.
- **Privacidad Members:** `Members/FullData`=13 y `Members/PublicData`=9, ambas read ANYONE; FullData incluye `custom_alergias-med` y campos de contacto/salud. Issue #2254 elevada a P0. No se consultaron valores ni se cambiaron permisos.
- **Servicios:** duración de Terapia de Alisado Espejo Premium = 45 minutos.

## D. Cambios fusionados y CI

| PR | Cambio | Merge SHA | CI PR / post-merge |
|---:|---|---|---|
| #2337 | Gate SharePoint default-off | `72def854da235e5dc9e2b939b40823eeda05d049` | CI PR SUCCESS; main guard/backend SUCCESS |
| #2338 | Checklist consolidado | `60861f519742403c469c4493b8235a46fc483dec` | Fusionada |
| #2339 | Precedencia slug canónico | `2783294c8cff5bc1fe4158bc035e12e0e5d54d00` | PR Backend/Wix guards y main Backend/Wix guards SUCCESS |
| #2341 | Purga legacy ALERT controlada | `69b4b087290f003e85833bfa22e8647641d07723` | Fusionada |
| #2342 | Bridge idempotente | `f76e5962d0ad105140735ebf91d087a8a229027c` | Fusionada |
| #2343 | Invalidación caché por webhooks Wix | `2a230e4e981d2976a918346b223315f506014afd` | PR Backend/Wix guards y main Backend/Wix guards SUCCESS |
| #2344 | Auditoría Render AEAT TEST_EXTERNAL | `91c199e07ec04331a8c47c0fa699a2551ee4b661` | PR Backend/Docs SUCCESS; post-merge en ejecución en el último polling |
| #2348 | Gate estricto exportadores Z CSV | `4e08d299c7bd8ddc2dc3d914fa9eb34257d8c1e7` | PR Backend/Wix guards y main Backend/Wix guards SUCCESS |
| #2349 | Retención ALERT expiresAt 90d | `9a881b43f0b9935f5c9531ab03128d845a183d2e` | PR Backend/Wix guards y main Backend/Wix guards SUCCESS |
| #2350 | Fallo parcial de invalidación caché | `b5b2eeb6528465df9d5b29e980cc9be4050e7a0a` | PR Backend/Wix guards y main Backend/Wix guards SUCCESS |
| #2351 | Actualización documental de auditoría live | `3bb1e4c602715e966c6f12269ef83ed304b2b8ef` | PR Backend/Documentation SUCCESS (52985174585/52985174565); post-merge Backend/Documentation SUCCESS (52985417711/52985417686) |

PR #2340 y #2345–#2347 quedaron cerradas sin merge por duplicación/sustitución; no forman parte de main.

## E. Invariantes de TPV y fiscalidad

- AEAT sellado: `DEFAULT_ENVIRONMENT=TEST_EXTERNAL`, `ALLOWED_ENVIRONMENTS=[TEST_EXTERNAL]`, `PRODUCTION_APPROVED=false`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`.
- Render: Blueprint `exs-dcr6ng3l550s73ead2rg` creado en Nacho's workspace con `autoSync=false` y `existingResources=create_new`; plan falló `need_payment_info` en DB/API/worker, `resources=[]`. No se desplegó nada, no se cargaron certificados y no se llamó a AEAT.
- SharePoint: `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; runner retorna SKIPPED antes de efectos. `EXECUTION_TRACES_SYNC_ENABLED=false` independiente. DryRun sigue siendo lectura.
- Bridge: `PROTOCOL_VERSION=1`.
- Pagos TPV V1: solo `EFECTIVO`, `TARJETA`, `BIZUM`. Invoices V1, Gift Cards y Pricing Plans no están activos como flujos TPV V1.
- **Brecha funcional adicional:** `tpvValidation.normalizePayments()` rechaza `pagos.length>1` con `TPV_PAYMENT_BATCH_UNSUPPORTED`; por tanto el pago fraccionado con varios medios EFECTIVO/TARJETA/BIZUM solicitado en el proyecto no está implementado en main. No confundir whitelist de tres medios con soporte multi-tender. Requiere contrato/ledger/caja/Cierre Z/UI y pruebas atómicas antes de habilitar.
- Acceso CMS centralizado mediante `@wix/data` y `auth.elevate`; los workflows Wix platform guards pasan. No se han habilitado escrituras directas ni `suppressAuth` como bypass.
- No se ejecutaron cobros, reservas, devoluciones, escrituras CMS, sincronización externa, remisiones fiscales ni cambios de ACL.

## F. Decisión de liberación

**RELEASE: NO-GO.** Bloqueos P0 restantes: Runtime Bookings/TPV y RBAC, sincronización/publicación Wix Editor, protección de main, privacidad Members, conciliación de 19 reservas canceladas/pagadas y evidencia económica externa. No despejar los 19 alerts ni los dos claims FAILED_RETRYABLE mediante borrado/replay manual. No activar Invoices V1, Gift Cards, Pricing Plans ni writers AEAT/SharePoint.
