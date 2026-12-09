# Matriz de ejecución QA Runtime — Marian Madrid

**Revisión:** 2026-12-09.  
**Autoridad:** `docs/QA-TESTING-POLICY.md` y autorización expresa del propietario.  
**Destino Preview/Sandbox:** `https://www.marianmadrid.es/tpv?rc=test-site`.  
**Destino Published/Online:** `https://www.marianmadrid.es/tpv` (estado Wix consultado: Draft; no ejecutar Online hasta verificar Published).  
**Cliente QA:** registro Wix Members/CRM confirmado por propietario; identificador privado, no documentado en el repositorio.  
**Estado:** matriz de aceptación pendiente de ejecución Runtime. No es evidencia de PASS.

## 1. Gates de entrada

| Control | Evidencia exigida | Si no se cumple |
|---|---|---|
| Destino | Perfil explícito `PREVIEW_SANDBOX` con `/tpv?rc=test-site` o `PUBLISHED_SITE` con `/tpv`; host HTTPS y Site ID esperado | Detener |
| Data plane | Preview = Sandbox; Published = Online; no mezclar ni sincronizar entornos para la prueba | Detener si no se identifica inequívocamente |
| Código | SHA de GitHub y confirmación de sincronización/guardado en Wix | No atribuir el resultado al SHA |
| Operador | StorageState privado vigente; usuario autorizado por permisos nativos Wix | Detener |
| Cliente QA | Búsqueda CRM por nombre y coincidencia exacta con `WIX_QA_CUSTOMER_CONTACT_ID` privado | Detener; no elegir homónimo |
| Notificaciones | Auditoría individual de Wix Automations, notificaciones nativas Bookings/Orders/CRM y destinatarios; ver [WIX-NOTIFICATION-AUDIT](../../docs/WIX-NOTIFICATION-AUDIT-2026-12-09.md) | No ejecutar escrituras |
| Writers Bookings | Create/Cancel/Reschedule llevan supresión explícita donde el SDK lo admite; ConfirmOrDecline no expone ese override | Reservas Runtime bloqueadas |
| Silencio | `WIX_TPV_NO_CUSTOMER_NOTIFICATIONS=YES` solo después de verificar la configuración real | No ejecutar escrituras |
| Pagos | Confirmar que no se invoca PSP ni se realizan cargos/capturas/refunds externos | Omitir casos de pago |
| Caja | Read-only de sesión/caja; no adoptar una sesión abierta | Conciliar antes de iniciar |
| Trazabilidad | SHA, `testRunId`, `traceId`, hora Europe/Madrid y correlaciones | No iniciar escrituras |
| Exclusión fiscal | Ninguna llamada a firma, QR fiscal, transporte o AEAT en esta batería | Detener si aparece |

Los flags del runner son guardas de ejecución, no configuración de Wix. Ninguno desactiva automáticamente automatizaciones o notificaciones.

## 2. Matriz de casos

| ID | Área | Escenario | Comprobación | Estado |
|---|---|---|---|---|
| RT-001 | Acceso | Miembro autorizado por página TPV | Acceso real, bridge y contexto | Pendiente Runtime |
| RT-002 | Acceso | Colaborador USER y miembro MEMBER | Identidad técnica y operación permitida sin filtro extra de staff/rol | Pendiente Runtime |
| RT-010 | Caja | Estado y sesión actual | Read-only; no adoptar sesión | Pendiente |
| RT-011 | Caja | Apertura sintética | Importe explícito, sesión propia, ledger y read-back | Bloqueado por gates |
| RT-012 | Caja | Movimiento entrada/salida autorizado | Céntimos, idempotencia, auditoría y read-back | Bloqueado por gates |
| RT-020 | Venta | Efectivo | Pedido, pago manual, ledger y auditoría correlacionados | Bloqueado por gates |
| RT-021 | Venta | Tarjeta externa | Registrar solo tras confirmación externa; sin PSP ni captura | Bloqueado por gates |
| RT-022 | Venta | Bizum | Registrar solo tras confirmación externa; sin PSP ni captura | Bloqueado por gates |
| RT-023 | Venta | Mixto secuencial | Suma exacta, parciales, replay idempotente y read-back | Bloqueado por gates |
| RT-030 | Devolución | Efectivo | Importe inverso, referencia original, ledger y read-back | Bloqueado por gates |
| RT-040 | Ticket X | Consulta tras movimientos | Totales coincidentes con ledger de sesión | Bloqueado por gates |
| RT-041 | Cierre Z | Primer conteo y segundo conteo completo si discrepa | Desglose por medio, cierre manual, sesión propia y append-only | Bloqueado por gates |
| RT-050 | Auditoría | Paginación y exportación | IDs, filtros, orden, totales y ausencia de PII | Pendiente |
| RT-060 | Reserva simple | Crear/confirmar/consultar/cancelar | Wix Bookings + CitasF2 + read-back | Bloqueado: notificaciones |
| RT-061 | Reserva dual | F1 → gap → F2 | Dos reservas relacionadas, gap libre, locks, idempotencia y recuperación | Bloqueado: notificaciones |
| RT-062 | Reprogramación | Simple y dual | Revisión nativa, locks, journal y read-back | Bloqueado: notificaciones |
| RT-070 | Concurrencia | Dos operaciones sobre mismo slot/sesión | Una sola adquisición válida; sin duplicados ni locks huérfanos | Solo offline hasta habilitar Runtime |
| RT-080 | SharePoint | Paquete documental trimestral | Permiso Graph, upload, metadatos, checksum y read-back | No comprobado |
| RT-090 | Hardware | Impresora, cajón, datáfono | Prueba física en hardware real | No comprobado |

## 3. Protocolo TPV

1. Ejecutar preflight read-only y guardar el estado inicial.
2. Confirmar que no existe sesión abierta ajena al testRun.
3. Abrir una sesión sintética con `WIX_TPV_OPENING_CASH` explícito. No asumir 300 € ni reutilizar saldos.
4. Ejecutar en secuencia: efectivo, pago externo previamente confirmado y registrado manualmente, Bizum previamente confirmado y registrado manualmente, mixto secuencial.
5. Ejecutar devolución en efectivo solo sobre una venta creada por el mismo testRun.
6. Verificar Ticket X y ledger después de cada operación.
7. Si el primer arqueo discrepa, exigir un segundo conteo completo por medio de pago.
8. Completar Cierre Z manual solo sobre la sesión creada por el testRun.
9. Hacer read-back final de sesión, movimientos, pedido, pagos y auditoría.
10. Si hay timeout, discrepancia, estado pendiente o lock no liberado, detener y reconciliar; no repetir a ciegas.

## 4. Protocolo de reservas y notificaciones

No ejecutar RT-060, RT-061 ni RT-062 hasta que:
- Create Booking fuerza `participantNotification.notifyParticipants=false` y `sendSmsReminder=false`.
- Cancel Booking y Reschedule Booking fuerzan `participantNotification.notifyParticipants=false`.
- ConfirmOrDeclineBooking no expone un override de notificación en el schema SDK consultado; no sustituirlo por Confirm Booking porque altera la validación de disponibilidad. Resolver esta ruta antes de habilitar reservas Runtime.
- Las automatizaciones y notificaciones nativas de Wix se hayan auditado y neutralizado.
- La prueba use exclusivamente el contacto QA autorizado y no se comunique con terceros.

La documentación oficial Wix indica que el recordatorio SMS de Create Booking tiene default `true`; el runner backend lo desactiva expresamente. La auditoría read-only de Wix encontró una automatización activa de SMS para cambios de sesiones de cursos y un borrador asociado a una automatización de email de confirmación de reservas; ver el informe de auditoría. La configuración nativa de Bookings y el contenido del borrador requieren revisión manual.

## 5. Reglas de evidencia y parada

Cada caso debe registrar SHA, entorno, host, identidad técnica redactada, `testRunId`, `traceId`, IDs relacionados, respuesta y read-back. No publicar PII ni secretos.

Detener la batería afectada ante host/SHA incorrectos, posible notificación, cargo real, identidad ambigua, sesión ajena, timeout incierto, discrepancia de céntimos, duplicidad, hash/sequence inválidos o lock atascado. Si falla tras abrir su propia sesión, el runner solo consulta su estado; el Cierre Z de recuperación sigue siendo manual. Preservar evidencia; no borrar ledgers ni cierres.

## 6. Criterios de aceptación

- **PASS código:** revisión estática del SHA.
- **PASS CI/offline:** workflow completado y salida literal.
- **PASS Runtime:** caso ejecutado en el perfil exacto `PREVIEW_SANDBOX` o `PUBLISHED_SITE`, con writer canónico y read-back coincidente.
- **PASS E2E:** ciclo completo, conciliación y evidencia reproducible.
- **GO comercial:** todos los gates aplicables, hardware, integraciones y aceptación explícita del propietario.

CI, mocks, HTTP 200 o documentación no constituyen PASS Runtime ni GO comercial.
