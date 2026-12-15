**Plan de ejecución MVP:** [MVP-DEPLOYMENT-MASTER-PLAN](MVP-DEPLOYMENT-MASTER-PLAN.md). La cola atómica, estados y dependencias vigentes están centralizados allí; esta página conserva los gates de aceptación.

# Release readiness — Marian Madrid

**Estado vivo y evidencia:** [STATE-NOW](STATE-NOW.md).  
**Veredicto vigente:** **NO-GO comercial y fiscal**.

Este documento define gates de aceptación; los SHA, runs, inventarios y evidencias fechadas se mantienen en STATE-NOW y en las auditorías enlazadas.

## Matriz de aceptación

| Dominio | Estado comprobado | Gate para aceptación |
|---|---|---|
| Código / CI | PR #1361, #1362, #1363 y #1364 integradas. CI de sus HEAD exactos SUCCESS; último corte de main y evidencia detallada en [STATE-NOW](STATE-NOW.md). No se confunde CI offline con despliegue Runtime. | Repetir CI en cada cambio y revisar el SHA exacto. No equiparar CI offline con Runtime. |
| Barrera Capa 3 | Dispatcher best-effort y worker fail-closed integrados; captura deshabilitada y transporte externo bloqueado. Productores de dominio aún sin cablear; estructura/permisos SharePoint y Runtime pendientes. | Mantener bloqueada hasta entorno sintético aislado, permisos efectivos verificados y aprobación específica de pruebas de escritura. |
| Wix / publicación | Sitio en estado `Draft`; SHA de GitHub no acredita sincronización Velo. Smoke público previo devolvió HTTP 404, causa no determinada. | Confirmar publicación/dominio en Wix Dashboard, identificar SHA Velo y ejecutar Preview/Runtime controlado. |
| CMS / permisos | RawSourceOutbox existe en Wix CMS (revisión 19; cero registros en la última lectura documentada). No se acredita escritura Runtime ni despliegue del HEAD actual. El inventario de 42 colecciones y 11 esquemas es un snapshot histórico, no una métrica vigente. | Verificar identidad, permisos, escritura sintética autorizada y read-back; no inferirlo desde el esquema o CI. |
| Bookings | Corrección de duración nativa F1/F2 integrada y verificada por lecturas/slots; persistencia E2E no acreditada. | E2E simple/dual, gap, cancelación, reprogramación, notificaciones aisladas y read-back. |
| TPV / caja | En PR #1397: los 26 WebMethods de los diez módulos TPV usan `Permissions.Anyone` solo como transporte; backend valida USER por `wixUserId` Bookings y MEMBER por `memberId` + `contactId`, con guard Staff y guard de dirección en cierre Z/migraciones. [CI SUCCESS] Layer 1 719/0 y Layer 2 514/0; Documentation quality y Gitleaks SUCCESS en SHA `b364cace569ea77f723c91ddccc33bb5eeb2e5e9`. [Runtime pendiente] Ciclo comercial Runtime no acreditado. Pagos legacy de reservas y TPV v3 mantienen contratos distintos sobre MovimientosCaja. | Prueba autenticada aislada de sesión, ventas, pagos, devoluciones, arqueo y Cierre Z manual; conciliar ledger/proyección. |
| SharePoint / Graph | Bibliotecas y grupos inspeccionados; pertenencia efectiva y permisos del principal Graph no acreditados. | Verificar ACL y principal site-specific; upload sintético, metadatos, read-back y checksum en biblioteca aislada. |
| Fiscal / AEAT / Veri*Factu | Writer TPV v3 local fail-closed (`AEAT_TPV_FISCAL_WRITES_ENABLED=false`); estructuras AEAT ausentes del CMS consultado. El writer legacy de pagos de reservas en `cajas.web.registerBookingPayment` sigue activo para recuperaciones y puede firmar/generar QR TEST_EXTERNAL; no equivale a remisión AEAT. | Auditar y migrar el writer legacy sin romper compensaciones; validar esquemas, firma, hash, QR y correspondencia legal con especificaciones oficiales en TEST_EXTERNAL aislado. No reactivar TPV v3 ni remitir a producción. |
| Automatizaciones | 17 entradas en `src/backend/jobs.config` en el HEAD revisado; incluye recuperación RAW fail-closed. El anexo teórico externo recién añadido no prevalece sobre los esquemas y rutas de código. Varios jobs escriben datos operativos/comerciales. No hay certificación read-only global ni ejecución Runtime acreditada. | Inventariar triggers, webhooks y escritores; acordar ventana de pruebas y continuidad antes de aislar/desactivar procesos. |
| Aceptación | Pendiente. | Aprobación explícita del propietario y responsables aplicables tras cerrar los gates. |

## Reglas de decisión

- CI PASS acredita únicamente los checks ejecutados en el SHA indicado.
- Lecturas de esquemas no demuestran integridad de registros, captura legal ni correspondencia fiscal completa.
- Smoke público anónimo no acredita identidad, backend autenticado, CMS ni persistencia.
- Preview no es sandbox por defecto; verificar datos, automatizaciones y notificaciones.
- No borrar ni sobrescribir ledgers, movimientos contabilizados o cierres finalizados. Cualquier corrección económica debe ser trazable y autorizada.
- No habilitar cargos reales, firma fiscal productiva, entrega Graph ni remisiones AEAT por el mero hecho de completar código.

**GO comercial/fiscal** solo tras evidencia de los gates aplicables y aprobación expresa del propietario.
