# Estado actual — Marian Madrid

**Corte de evidencia:** 2026-12-09.  
**Repositorio:** `nachoortegazgz/marianmadridz`.  
**Rama principal observada:** `main` · HEAD `07334b51afaaed6939841dea4c102b101423526f`.  
**Sitio:** `www.marianmadrid.es` · Wix Editor Clásico / Velo.  
**Veredicto:** **NO-GO comercial**.

Este documento es el estado vivo. El snapshot anterior se conserva en [STATE-NOW-SNAPSHOT-THROUGH-2026-12-08](archive/2026-12/STATE-NOW-SNAPSHOT-THROUGH-2026-12-08.md). No trasladar sus métricas históricas al HEAD actual.

## 1. GitHub

- [Verificado en GitHub] `main` apunta a `07334b51afaaed6939841dea4c102b101423526f`.
- [Verificado en GitHub] Repositorio público; permisos de push disponibles para la integración.
- [Verificado en GitHub] Se ha creado la rama `chore/runtime-qa-closeout-20261209` desde el HEAD anterior de `main`.
- Esta rama contiene la actualización del runner TPV, su test contractual y los documentos QA/Runtime. PR #1053 Draft, sin fusionar. Último commit de código probado: `f0c9b68ea6de2bbdf918574a14a76534028c7db6`.
- En la consulta de PR abiertas aparecieron #1052, #1050, #1048, #1047 y #1045, todas Draft y de ámbito fiscal/AEAT. No se han modificado ni fusionado en esta intervención.
- No se ha actualizado `main`, no se ha desplegado Wix y no se ha creado una publicación del sitio.

## 2. Cambios preparados en la rama de cierre

| Archivo | Cambio |
|---|---|
| `scripts/wix-published-site-tpv-e2e.mjs` | El modo de escritura exige la confirmación explícita de cero notificaciones. El cliente QA se resuelve por coincidencia exacta del Contact ID privado, no por email/teléfono. |
| `src/backend/tests/wix.published-site.tpv-runner.contract.test.mjs` | Contrato actualizado para comprobar Contact ID privado y gate de silencio. |
| `docs/QA-TESTING-POLICY.md` | Política única de identidad QA, silencio de comunicaciones y separación de evidencias. |
| `docs/PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md` | Runbook actualizado para TPV publicado autenticado, contacto QA por Contact ID y escrituras condicionadas. |
| `tests/runtime/RUNTIME-TEST-PLAN.md` | Plan Runtime consolidado; elimina contradicciones con Preview/PTY. |
| `tests/runtime/QA-EXECUTION-MATRIX.md` | Matriz funcional actualizada, con reservas bloqueadas hasta garantizar ausencia de notificaciones. |
| `docs/SESSION-CLOSEOUT-2026-12-09.md` | Cierre técnico y lista de reanudación. |

[Verificado en código] El runner no almacena ni publica el nombre, email, teléfono o Contact ID del cliente. El informe conserva una etiqueta de QA y el SHA-256 del Contact ID.

## 3. Entornos y Runtime

- El plan vigente utiliza el sitio publicado para Runtime: smoke anónimo read-only y TPV autenticado.
- Wix CLI Preview/PTY y los harnesses ligados a Preview ya fueron retirados en cambios anteriores. No se reintroducen.
- URL Preview comunicada anteriormente por el propietario: `https://www.marianmadrid.es/tpv?rc=test-site`. Se conserva como referencia histórica; no es destino del runner Runtime publicado.
- [No comprobado] Qué SHA de GitHub está sincronizado actualmente con Wix y qué código está guardado/publicado.
- [No comprobado] Ejecución del smoke público o del runner autenticado en esta sesión.
- [No comprobado] Persistencia/read-back Runtime de ventas, caja, devoluciones, Ticket X o Cierre Z.

## 4. Identidad QA y notificaciones

- El propietario confirmó un único registro Wix Members para usar como cliente QA. No publicar sus datos identificativos ni su ID.
- El runner ahora exige `WIX_QA_CUSTOMER_CONTACT_ID` como secreto privado y verifica igualdad exacta con el Contact ID devuelto por la búsqueda CRM. Email y teléfono dejan de ser requisitos.
- Operador TPV y cliente QA son identidades distintas: el primero usa una sesión Playwright privada; el segundo se asocia a la venta mediante Contact ID.
- **No enviar notificaciones a clientes en esta batería.**
- El runner exige `WIX_TPV_NO_CUSTOMER_NOTIFICATIONS=YES` en los modos de escritura. El flag es una confirmación humana, no un interruptor de Wix.
- [No comprobado] Auditoría completa de Wix Automations, notificaciones nativas de Bookings/Orders/CRM y destinatarios efectivos. Por tanto, las escrituras Runtime siguen bloqueadas hasta que esa auditoría se complete.

## 5. Reservas

- [Verificado en código] `bookingSaga.js` llama al writer de creación con opciones `undefined`; la compensación de cancelación pasa actualmente la revisión sin una opción explícita de supresión; confirmación pasa el estado de pago.
- [Verificado en código] `citasManager.web.js` llama a `rescheduleBookingElevated` con revisión, sin opciones explícitas de notificación.
- [Verificado en documentación oficial Wix] Create/confirm/reschedule exponen `participantNotification.notifyParticipants` y `sendSmsReminder`; el recordatorio SMS tiene default `true`. Cancelación expone `participantNotification.notifyParticipants`.
- No se ha modificado la lógica de negocio de reservas en esta rama. No ejecutar reservas, cancelaciones ni reprogramaciones Runtime mientras los writers no supriman explícitamente notificaciones y no se hayan auditado las automatizaciones nativas.

## 6. TPV — alcance Runtime preparado

El runbook actualizado define una sola batería secuencial:
1. Preflight read-only de host, SHA, operador, bridge, permisos y sesión.
2. Apertura sintética con importe explícito; no asumir 300 € ni reutilizar una sesión previa.
3. Movimientos y venta en efectivo.
4. Registro manual de tarjeta externa/Bizum solo después de confirmar el pago fuera del sistema; sin PSP ni captura.
5. Pago mixto secuencial y replays idempotentes.
6. Devolución en efectivo.
7. Ticket X y conciliación por medio de pago.
8. Cierre Z manual; segundo conteo completo si el primero discrepa.
9. Read-back de sesión, pedido, pagos, ledger y auditoría.

No ejecutar hasta demostrar ausencia de notificaciones, cargos externos y actividad comercial. No adoptar ni cerrar sesiones ajenas. No borrar ledgers ni cierres.

## 7. CI y verificación

- [Ejecutado en CI/offline] GitHub Actions sobre el commit `f0c9b68ea6de2bbdf918574a14a76534028c7db6`: Backend offline quality gates run `48211757810` SUCCESS; Gitleaks run `48211757816` SUCCESS.
- [Ejecutado en CI/offline] Layer 1: 41 suites, 555 PASS, 0 FAIL. Layer 2: 23 suites, 276 PASS, 0 FAIL. Suite offline completa: 129 suites, 1135 PASS, 0 FAIL. Verificadores SDK Wix y ESLint SUCCESS.
- [No ejecutado] `npm audit` se omite en eventos `pull_request` por condición del workflow.
- Dos ejecuciones previas fallaron por aserciones del test contractual del runner; ambas causas se corrigieron y la ejecución final sobre `f0c9b68` terminó SUCCESS.
- [No comprobado] Wix CLI, Wix Preview, Wix Runtime, CMS, publicación, SharePoint y hardware.
- Los resultados CI anteriores recogidos en el snapshot histórico no acreditan el HEAD actual.

## 8. Fiscalidad y límites de alcance

No se ha intervenido en código, configuración, documentación ni PRs de SIF/Veri*Factu, QR tributario, AEAT o `CONFIG_SISTEMA_FISCAL` durante esta intervención. Las PR fiscales abiertas permanecen separadas.

## 9. Estado de release

**NO-GO comercial.** Faltan, como mínimo, verificación Runtime autenticada, read-back de operaciones, silencio comprobado de notificaciones, aceptación de reservas, SharePoint real, hardware y aceptación operativa. No inferir GO por código o CI offline.

## 10. Inicio de la próxima sesión

1. Abrir la PR de `chore/runtime-qa-closeout-20261209` y revisar el diff completo.
2. Esperar CI real de GitHub Actions y corregir cualquier fallo.
3. Preparar en secreto local `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_CONTACT_ID`, storageState del operador y configuración de informe.
4. Auditar Wix Automations y notificaciones nativas; no activar escrituras si existe cualquier ruta de comunicación.
5. Confirmar el SHA sincronizado en Wix y ejecutar primero `read-only`.
6. Mantener bloqueadas las reservas Runtime hasta aplicar y verificar la supresión explícita de notificaciones en todos los writers.
