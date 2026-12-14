**Plan de ejecución MVP:** [MVP-DEPLOYMENT-MASTER-PLAN](MVP-DEPLOYMENT-MASTER-PLAN.md). La cola atómica, estados y dependencias vigentes están centralizados allí; esta página conserva los gates de aceptación.

# Release readiness — Marian Madrid

**Estado vivo y evidencia:** [STATE-NOW](STATE-NOW.md).  
**Veredicto vigente:** **NO-GO comercial y fiscal**.

Este documento define gates de aceptación; los SHA, runs, inventarios y evidencias fechadas se mantienen en STATE-NOW y en las auditorías enlazadas.

## Matriz de aceptación

| Dominio | Estado comprobado | Gate para aceptación |
|---|---|---|
| Código / CI | En el HEAD actual de main, Backend offline quality gates, Documentation quality y Secret scanning SUCCESS (evidencia y SHA en [STATE-NOW](STATE-NOW.md)). PR #1359 y #1349 permanecen abiertas y no se consideran integradas. | Repetir CI en cada cambio y revisar el SHA exacto. No equiparar CI offline con Runtime. |
| Barrera Capa 3 | Dispatcher best-effort y worker fail-closed integrados; captura deshabilitada y transporte externo bloqueado. Productores de dominio aún sin cablear; estructura/permisos SharePoint y Runtime pendientes. | Mantener bloqueada hasta entorno sintético aislado, permisos efectivos verificados y aprobación específica de pruebas de escritura. |
| Wix / publicación | `EXTERNAL_INTEGRATION_READ_ONLY=true`; preparación de paquete y entrega Graph/SharePoint bloqueadas antes de efectos laterales. | Mantener bloqueada hasta entorno sintético aislado, permisos efectivos verificados y aprobación específica de pruebas de escritura. |
| Wix / publicación | Sitio en estado `Draft`; SHA de GitHub no acredita sincronización Velo. Smoke público previo devolvió HTTP 404, causa no determinada. | Confirmar publicación/dominio en Wix Dashboard, identificar SHA Velo y ejecutar Preview/Runtime controlado. |
| CMS / permisos | 42 colecciones; 11 esquemas críticos revisados. Vocabularios de permisos CMS y Data Permissions API requieren reconciliación. | Matriz efectiva por colección, identidad y operación; no ampliar permisos por inferencia. |
| Bookings | Corrección de duración nativa F1/F2 integrada y verificada por lecturas/slots; persistencia E2E no acreditada. | E2E simple/dual, gap, cancelación, reprogramación, notificaciones aisladas y read-back. |
| TPV / caja | Contratos y validadores offline; ciclo comercial Runtime no acreditado. Pagos legacy de reservas y TPV v3 mantienen contratos distintos sobre MovimientosCaja. | Prueba autenticada aislada de sesión, ventas, pagos, devoluciones, arqueo y Cierre Z manual; conciliar ledger/proyección. |
| SharePoint / Graph | Bibliotecas y grupos inspeccionados; pertenencia efectiva y permisos del principal Graph no acreditados. | Verificar ACL y principal site-specific; upload sintético, metadatos, read-back y checksum en biblioteca aislada. |
| Fiscal / AEAT / Veri*Factu | Writer TPV v3 local fail-closed (`AEAT_TPV_FISCAL_WRITES_ENABLED=false`); estructuras AEAT ausentes del CMS consultado. El writer legacy de pagos de reservas en `cajas.web.registerBookingPayment` sigue activo para recuperaciones y puede firmar/generar QR TEST_EXTERNAL; no equivale a remisión AEAT. | Auditar y migrar el writer legacy sin romper compensaciones; validar esquemas, firma, hash, QR y correspondencia legal con especificaciones oficiales en TEST_EXTERNAL aislado. No reactivar TPV v3 ni remitir a producción. |
| Automatizaciones | 15 cron jobs configurados; varios escriben datos operativos/comerciales. No hay certificación read-only global. | Inventariar triggers, webhooks y escritores; acordar ventana de pruebas y continuidad antes de aislar/desactivar procesos. |
| Aceptación | Pendiente. | Aprobación explícita del propietario y responsables aplicables tras cerrar los gates. |

## Reglas de decisión

- CI PASS acredita únicamente los checks ejecutados en el SHA indicado.
- Lecturas de esquemas no demuestran integridad de registros, captura legal ni correspondencia fiscal completa.
- Smoke público anónimo no acredita identidad, backend autenticado, CMS ni persistencia.
- Preview no es sandbox por defecto; verificar datos, automatizaciones y notificaciones.
- No borrar ni sobrescribir ledgers, movimientos contabilizados o cierres finalizados. Cualquier corrección económica debe ser trazable y autorizada.
- No habilitar cargos reales, firma fiscal productiva, entrega Graph ni remisiones AEAT por el mero hecho de completar código.

**GO comercial/fiscal** solo tras evidencia de los gates aplicables y aprobación expresa del propietario.
