# Estado actual — Marian Madrid

**Corte:** 2026-12-09.  
**Repositorio:** `nachoortegazgz/marianmadridz`.  
**Main:** `07334b51afaaed6939841dea4c102b101423526f`.  
**Rama de integración:** `chore/runtime-qa-closeout-20261209`.  
**PR:** [#1053](https://github.com/nachoortegazgz/marianmadridz/pull/1053), Draft, sin fusionar.  
**HEAD actual de la rama:** `52d2fc97b7976b9ce510e4bc0dc4de201db24238`. **Último commit con CI completo SUCCESS:** `813fc33ef6e31fded405fb8ffca808f7efe2398c`. Los commits `96e0271` y `52d2fc9` posteriores solo actualizan documentación de estado/cierre; no alteran código ni tests ejecutables. El código de producto de la intervención está en `c1fe105f073635d6e9fd7d38900feb068b229623`.  
**Wix Site Context:** `Draft` (consulta 2026-12-09).  
**Veredicto comercial:** **NO-GO**.

El snapshot histórico anterior se conserva en [STATE-NOW-SNAPSHOT-THROUGH-2026-12-08](archive/2026-12/STATE-NOW-SNAPSHOT-THROUGH-2026-12-08.md). No trasladar métricas históricas a la rama actual.

## 1. GitHub y cambios

- [Verificado en GitHub] `main` permanece en `07334b51afaaed6939841dea4c102b101423526f`; no se ha modificado.
- [Verificado en GitHub] PR #1053 está abierta, Draft y mergeable. No se ha fusionado.
- [Verificado en GitHub] La rama de PR parte del baseline indicado y contiene 20 archivos modificados.
- El runner ahora distingue `PREVIEW_SANDBOX` (`/tpv?rc=test-site`) y `PUBLISHED_SITE` (`/tpv`).
- El runner de fallo E2E ya no ejecuta Cierre Z automático: solo consulta el estado de su sesión propia y deja la recuperación al arqueo manual.
- La documentación QA, matriz y runbook distinguen Sandbox/Online, bloqueos de notificación y el estado Draft de Wix.
- Se añadió [WIX-NOTIFICATION-AUDIT-2026-12-09](WIX-NOTIFICATION-AUDIT-2026-12-09.md).
- Se han eliminado del runner la rutina de cierre automático de fallo y el helper de cálculo que solo servía a esa rutina; no se han borrado módulos de negocio sin evidencia de obsolescencia.
- PR fiscales/AEAT ajenas a este alcance permanecen intactas.

## 2. Wix Runtime y entornos

- [Verificado en Wix] El contexto del sitio devuelve estado `Draft`. No afirmar que el código de GitHub está publicado ni que Online contiene el SHA actual.
- Preview del Editor proporcionado por el propietario: `https://www.marianmadrid.es/tpv?rc=test-site`; el runner lo admite como perfil `PREVIEW_SANDBOX`.
- El sitio publicado usa Online y el perfil `PUBLISHED_SITE`; no ejecutar hasta confirmar que Wix está Published y que el SHA sincronizado corresponde al commit probado.
- [No comprobado] SHA realmente guardado/publicado en Wix.
- [No ejecutado] Playwright Runtime autenticado, navegación Preview, persistencia CMS o read-back.
- [No ejecutado] Escrituras en Wix, CMS, caja, ventas, reservas, pagos o automatizaciones.

## 3. Identidad QA y control de efectos externos

- El propietario confirmó el registro Wix Members de Nacho Ortega seleccionado por su último acceso del 2026-12-01. No incluir memberId/contactId/email/teléfono en el repositorio ni en informes.
- Operador TPV y cliente QA son identidades distintas: storageState privado autentica al operador; Contact ID secreto selecciona el cliente.
- El runner exige coincidencia exacta del Contact ID privado, sin email ni teléfono.
- Los flags de escritura son guardas humanas; no desactivan automatizaciones, notificaciones ni efectos externos.
- No se ha enviado ninguna notificación ni se ha modificado ninguna configuración de Wix.

## 4. Auditoría read-only de automatizaciones

Consulta paginada de Wix Automations, sin mutaciones:

| Evidencia | Resultado |
|---|---:|
| Automatizaciones publicadas | 161 |
| Automatizaciones activas | 9 |
| Filas con drafts | 168 |
| Mapeos de draft de automatizaciones existentes | 1 |

Hallazgos:
- Una automatización activa de Bookings envía SMS ante cambios de sesiones de cursos (`wix_bookings-course_sessions_updated`). No es el trigger de cita individual, pero impide declarar silencio global.
- Las automatizaciones publicadas encontradas para creación/confirmación/cancelación/reprogramación de citas individuales y confirmación de pedidos estaban inactivas.
- Existe un draft vinculado a la automatización inactiva `Send clients an email confirmation when they book`; el contenido del draft no se inspeccionó y requiere revisión manual.
- La API de Automations no acredita la configuración de notificaciones nativas de Bookings/Orders/CRM.

**Conclusión:** no hay evidencia suficiente de silencio total. Mantener bloqueadas todas las escrituras TPV y las reservas Runtime hasta revisar el draft y las notificaciones nativas.

## 5. Bookings V2 — cambios de código

- [Verificado en código] `createBooking` fuerza `participantNotification.notifyParticipants=false` y `sendSmsReminder=false`.
- [Verificado en código] La compensación `cancelBooking` fuerza `participantNotification.notifyParticipants=false`.
- [Verificado en código] `rescheduleBooking` fuerza `participantNotification.notifyParticipants=false`.
- [Verificado en schema SDK Wix] `confirmOrDeclineBooking` expone `paymentStatus` como opción, no un override de notificación. No se ha sustituido por `confirmBooking`, porque no es semánticamente equivalente en la validación de disponibilidad.
- Las pruebas de reservas siguen bloqueadas hasta resolver la ruta de confirmación y verificar las notificaciones nativas/automatizaciones.

Fuentes oficiales:
- [Create Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking?apiView=SDK)
- [Confirm or Decline Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/confirm-or-decline-booking?apiView=SDK)
- [Cancel Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/cancel-booking?apiView=SDK)
- [Reschedule Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/reschedule-booking?apiView=SDK)

## 6. Reglas operativas TPV

- Una sola batería escritora secuencial; sin paralelismo entre sesiones de caja.
- No adoptar ni cerrar sesiones preexistentes.
- El importe de apertura debe ser explícito; no asumir 300 € ni reutilizar saldos.
- No invocar PSP, no hacer cargos/capturas/refunds bancarios reales.
- Cierre Z manual; si una batería falla tras abrir su propia sesión, el runner solo consulta su estado y exige arqueo manual. No genera un cierre automático ni un arqueo ficticio.
- No borrar movimientos, ledgers ni cierres append-only.

## 7. CI y verificación

- [Ejecutado en CI/offline, HEAD verificado] Backend offline quality gates [run 48215359037](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48215359037): SUCCESS sobre `813fc33ef6e31fded405fb8ffca808f7efe2398c`.
- [Ejecutado en CI/offline] Layer 1: 41 suites / 555 PASS / 0 FAIL. Layer 2: 23 suites / 277 PASS / 0 FAIL. Suite offline completa: 129 suites / 1139 PASS / 0 FAIL.
- [Ejecutado en CI/offline] Verificadores SDK Cart V2, Order Transactions y TPV: SUCCESS; ESLint: SUCCESS.
- [Ejecutado en CI/offline, HEAD verificado] Gitleaks [run 48215359122](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48215359122): SUCCESS.
- Una ejecución previa falló porque el test dual todavía esperaba `options: undefined`; se corrigió el contrato y la ejecución completa sobre `813fc33` terminó SUCCESS. Los dos commits documentales posteriores no activaron un workflow nuevo.
- El diff desde el último commit de producto `c1fe105` hasta `bbf0a01` contiene solo README/documentación y el test contractual del runner; no cambia código de producto.
- `npm audit` se omite en eventos `pull_request`; no se declara ejecutado.

## 8. Fiscalidad y límites

No se ha intervenido en código ni configuración de SIF/Veri*Factu, QR tributario, AEAT o `CONFIG_SISTEMA_FISCAL`. No se ha cambiado Wix, CMS, secretos, automatizaciones, permisos ni publicación.

## 9. Estado de release y siguiente paso

**NO-GO comercial.** La fase de integración operativa está preparada para una primera prueba Wix Runtime segura read-only en Preview/Sandbox, pero todavía no está verificada.

1. CI offline y secret scanning ya están verificados en el último commit de la rama; revisar el diff completo y la PR.
2. Revisar el diff final de PR #1053; mantener Draft hasta revisión y decisión del propietario.
3. Revisar manualmente el draft de automatización y las notificaciones nativas.
4. Confirmar storageState privado del operador y ejecutar primero `PREVIEW_SANDBOX` en `read-only`.
5. No habilitar escrituras ni reservas hasta que todos los gates de silencio y efectos externos estén acreditados.
