# Cierre técnico — Marian Madrid

**Fecha:** 2026-12-09.  
**Repositorio:** `nachoortegazgz/marianmadridz`.  
**Main baseline:** `07334b51afaaed6939841dea4c102b101423526f`.  
**Rama:** `chore/runtime-qa-closeout-20261209`.  
**PR:** [#1053](https://github.com/nachoortegazgz/marianmadridz/pull/1053), Draft, sin fusionar.  
**HEAD de la rama verificado antes de este cierre documental:** `813fc33ef6e31fded405fb8ffca808f7efe2398c`. **Último commit con CI completo SUCCESS:** el mismo `813fc33ef6e31fded405fb8ffca808f7efe2398c`. El código de producto de la intervención está en `c1fe105f073635d6e9fd7d38900feb068b229623`; los commits posteriores son pruebas contractuales y documentación.  
**Estado Wix:** `Draft` según contexto consultado el 2026-12-09.  
**Release:** **NO-GO comercial**.

## 1. Alcance ejecutado

Se ha completado una revisión del bloque Runtime/Playwright, writers Bookings V2, políticas QA, matriz de aceptación y configuración de notificaciones. Los cambios se guardan en la rama indicada; `main` no se ha modificado.

No se ha hecho merge, despliegue, publicación ni escritura en Wix. La intervención es de código, tests contractuales y documentación; las pruebas Runtime siguen pendientes.

## 2. Cambios de código

### Runner Playwright TPV

Archivo: `scripts/wix-published-site-tpv-e2e.mjs`.

- Mantiene `read-only` como modo predeterminado.
- Distingue `PREVIEW_SANDBOX` con la ruta exacta `/tpv?rc=test-site` y `PUBLISHED_SITE` con `/tpv`.
- El origen se valida por allowlist HTTPS de Marian Madrid.
- El informe identifica el perfil/data plane sin mezclar Sandbox y Online.
- La identidad del cliente QA se resuelve por nombre como localizador y exige coincidencia exacta con `WIX_QA_CUSTOMER_CONTACT_ID` privado; no requiere email ni teléfono.
- El informe conserva etiqueta QA y hash del Contact ID, nunca datos de contacto.
- Si una batería E2E falla después de abrir su propia sesión, el runner solo consulta `CASHIER_STATE`. Ya no intenta ejecutar `TICKET_Z` como limpieza automática.
- Se elimina el helper de cálculo por medio de pago que solo servía al cierre automático de fallo.
- El Cierre Z normal de la batería sigue pasando por la interfaz TPV y conserva el flujo de primer/segundo conteo.

### Wix Bookings V2

Archivos: `src/backend/booking/bookingSaga.js`, `src/backend/citasManager.web.js`.

- Create Booking fuerza `participantNotification.notifyParticipants=false` y `sendSmsReminder=false` en el helper elevado común a F1/F2.
- La compensación Cancel Booking fuerza `participantNotification.notifyParticipants=false`.
- Reschedule Booking fuerza `participantNotification.notifyParticipants=false`.
- ConfirmOrDeclineBooking no expone un override de notificación en el schema SDK consultado; sus opciones exponen `paymentStatus`. No se ha inyectado un campo no soportado ni se ha sustituido por Confirm Booking, porque la semántica de validación de disponibilidad no es equivalente.
- Se añadieron tests contractuales para fijar estas opciones y documentar la limitación de confirmación.

## 3. Auditoría Wix de automatizaciones

Documento: [WIX-NOTIFICATION-AUDIT-2026-12-09](WIX-NOTIFICATION-AUDIT-2026-12-09.md).

Consultas read-only, paginadas y sin mutaciones:

- 161 automatizaciones publicadas.
- 9 automatizaciones activas.
- 168 filas en Query With Drafts.
- 1 mapeo de borrador asociado a la automatización inactiva `Send clients an email confirmation when they book`; el contenido del borrador no se inspeccionó.
- Se encontró una automatización activa de SMS para cambios de sesiones de cursos (`wix_bookings-course_sessions_updated`). No es el trigger de cita individual, pero impide declarar silencio global.
- Las automatizaciones publicadas encontradas para creación/confirmación/cancelación/reprogramación de citas individuales y confirmación de pedidos estaban inactivas.
- La API de Automations no acredita la configuración de notificaciones nativas de Wix Bookings/Orders/CRM.

**Resultado:** las pruebas de reservas y todas las escrituras Runtime permanecen bloqueadas hasta revisar el borrador y las notificaciones nativas. No se desactivó ni editó ninguna automatización.

## 4. Entornos Runtime

- Preview del Editor proporcionado por el propietario: `https://www.marianmadrid.es/tpv?rc=test-site`; el runner lo admite como `PREVIEW_SANDBOX`.
- Preview utiliza Sandbox; Published utiliza Online. Son data planes independientes.
- Wix Site Context devuelve `Draft` en esta consulta. No se ha acreditado qué SHA está guardado/publicado en Wix.
- Por ello, el primer Runtime permitido es un preflight autenticado `read-only` en Preview/Sandbox.
- Published/Online no se debe ejecutar hasta verificar el estado Published y el SHA sincronizado.
- No se ha ejecutado Playwright Runtime, no se ha usado storageState, no se han realizado escrituras CMS y no se han enviado comunicaciones.

## 5. Documentación actualizada

- `docs/STATE-NOW.md`: estado vivo actualizado y métricas separadas por SHA.
- `docs/QA-TESTING-POLICY.md`: separación Editor Preview vs CLI Preview, notificaciones y gates.
- `docs/PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md`: perfiles Sandbox/Online, read-only y recuperación manual.
- `tests/runtime/RUNTIME-TEST-PLAN.md`: arquitectura y orden de ejecución.
- `tests/runtime/QA-EXECUTION-MATRIX.md`: entornos, writers, bloqueos y evidencia.
- `docs/WIX-NOTIFICATION-AUDIT-2026-12-09.md`: resultados Wix Automations.
- `docs/SESSION-CLOSEOUT-2026-12-09.md`: este cierre.
- El snapshot anterior se conserva en `docs/archive/2026-12/STATE-NOW-SNAPSHOT-THROUGH-2026-12-08.md`.

## 6. Verificación

- [Ejecutado en CI/offline] Backend offline quality gates [run 48215359037](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48215359037) SUCCESS sobre `813fc33ef6e31fded405fb8ffca808f7efe2398c`.
- [Ejecutado en CI/offline] Layer 1: 41 suites / 555 PASS / 0 FAIL; Layer 2: 23 suites / 277 PASS / 0 FAIL; suite completa: 129 suites / 1139 PASS / 0 FAIL.
- [Ejecutado en CI/offline] Wix SDK verifiers Cart V2, Order Transactions y TPV: SUCCESS; ESLint: SUCCESS.
- [Ejecutado en CI/offline] Gitleaks [run 48215359122](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48215359122) SUCCESS.
- Una ejecución previa falló por una aserción obsoleta del test dual que esperaba `options: undefined`; se corrigió el test y la ejecución completa sobre `813fc33` terminó SUCCESS.
- El diff desde el último commit de producto `c1fe105` hasta `bbf0a01` contiene solo README/documentación y el test contractual del runner; no cambia código de producto.
- No se ha ejecutado localmente `npm test` ni `npm run lint` en un checkout local.
- `npm audit` no se ejecuta en eventos `pull_request`; no se declara ejecutado.
- [No comprobado] Wix Runtime, smoke público, login Playwright, persistencia CMS, sincronización GitHub-Wix, Bookings, TPV, hardware y SharePoint.
- No se han ejecutado escrituras en Wix, CMS, Wix Members, CRM, pagos, reservas ni automatizaciones.
- No se han creado/actualizado secretos, storageState ni configuración Wix.

## 7. Pendientes que realmente requieren Wix Runtime o revisión manual

1. Revisar el borrador de automatización de email de confirmación de reservas.
2. Revisar notificaciones nativas de Wix Bookings, Orders y CRM; confirmar destinatarios y canales.
3. Resolver cómo mantener silencio en la ruta ConfirmOrDeclineBooking sin introducir un writer semánticamente distinto.
4. Confirmar storageState privado del operador y ejecutar preflight `PREVIEW_SANDBOX` en modo `read-only`.
5. Verificar el SHA guardado en Wix antes de atribuir resultados a GitHub.
6. Ejecutar escrituras TPV solo tras todos los gates y autorización específica.
7. Mantener reservas Runtime bloqueadas hasta que la política de notificaciones esté completa.
8. No modificar Wix ni ejecutar operaciones destructivas durante la revisión de PR.

## 8. Fuera de alcance

No se ha intervenido en SIF/Veri*Factu, QR tributario, AEAT, `CONFIG_SISTEMA_FISCAL`, PR fiscales, datos de caja, CMS, Wix Members, CRM, pagos, reservas, SharePoint, hardware, secretos ni publicación.

## 9. Criterio de continuidad

La integración operativa queda preparada para la fase de verificación Runtime segura, no aceptada como terminada. Mantener PR #1053 en Draft hasta revisar el diff completo; CI offline y secret scanning están verificados en `813fc33`; este commit de documentación posterior requiere que GitHub Actions complete su nueva ejecución antes de declarar verificado el HEAD actualizado. Mantener **NO-GO comercial** hasta Runtime, read-back, integraciones, hardware y aceptación del propietario.
