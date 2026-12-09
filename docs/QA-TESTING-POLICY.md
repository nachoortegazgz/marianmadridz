# Política de pruebas y persistencia QA — Marian Madrid

**Revisión:** 2026-12-09 · **Autoridad:** instrucción expresa más reciente del propietario.  
**Sitio QA designado:** `https://www.marianmadrid.es`.  
**Estado vivo:** [STATE-NOW](STATE-NOW.md) · **Cierre de sesión:** [SESSION-CLOSEOUT-2026-12-09](SESSION-CLOSEOUT-2026-12-09.md).

## 1. Identidad, datos y lógica única

- El propietario ha designado un único registro Wix de cliente QA. La identidad está confirmada en Wix Members; el runner TPV debe resolver el Contact ID exacto mediante secreto privado, no por nombre ambiguo ni por coincidencia de email/teléfono.
- No publicar nombre, email, teléfono, memberId, contactId, cookies, tokens ni storageState. Los informes solo conservan la etiqueta QA y el SHA-256 del Contact ID.
- No sustituir la identidad autorizada por otro miembro o cliente. Si el Contact ID privado no coincide exactamente con el resultado de Wix CRM, detener el caso.
- Los registros sintéticos usan `PRUEBA-AAAAMMDD-XXXXXXX`, `testRunId` y `traceId`. La fecha del marcador es trazabilidad, no regla de clasificación.
- Pruebas y operativa ejecutan la misma lógica de dominio. No introducir ramas de negocio paralelas para QA.
- Fixtures/adaptadores solo sustituyen dependencias externas no disponibles o efectos irreversibles; no falsean resultados de lógica ni persistencia.

## 2. Entornos y capas de evidencia

### CI/offline
- Ejecuta unitarias, contratos, verificadores SDK, lint y análisis estático.
- Prueba persistencia y recuperación con fixtures/adaptadores sin alterar el contrato de dominio.
- CI no acredita sincronización con Wix, Preview, Runtime, persistencia real ni aceptación comercial.

### Smoke web pública
- Navegación HTTPS anónima y read-only en apex/www.
- Sin login, storageState, cookies de sesión, formularios, reservas, pagos, ventas, cancelaciones, escrituras CMS, notificaciones ni acciones destructivas.
- Acredita disponibilidad/navegación, no identidad, backend autenticado ni persistencia.

### TPV publicado autenticado
- Runner: `scripts/wix-published-site-tpv-e2e.mjs`.
- Destino: sitio publicado `www.marianmadrid.es`; URL base solo HTTPS y host allowlist.
- Modo predeterminado `read-only`; requiere storageState Playwright privado y no invoca writers de negocio.
- Los modos `session-open` y `e2e` persisten registros sintéticos y exigen autorización separada, datos QA, sesión autenticada y guardas externas verificadas.
- Las pruebas de escritura no se ejecutan en `pull_request`.

### Wix Runtime y Playwright
- El runner autenticado `scripts/wix-published-site-tpv-e2e.mjs` admite dos perfiles separados: `PREVIEW_SANDBOX` con la ruta exacta del Editor `/tpv?rc=test-site`, y `PUBLISHED_SITE` con `/tpv` sobre Online.
- Wix CLI Preview/PTY y los harnesses históricos ligados a ese CLI permanecen retirados; la ruta Preview del Editor proporcionada por el propietario no es el CLI Preview y sí está soportada.
- El estado del sitio consultado en Wix el 2026-12-09 es `Draft`; no se debe ejecutar el perfil Published/Online hasta verificar que el sitio esté efectivamente Published y sincronizado con el SHA previsto.
- `tests/runtime/RUNTIME-TEST-PLAN.md` y `tests/runtime/QA-EXECUTION-MATRIX.md` son los planes activos.
- Registrar SHA sincronizado, URL/host, entorno de datos, identidad técnica, caso, request/response sanitizados, `testRunId`, `traceId` y read-back.

## 3. Prohibición de notificaciones a clientes en esta batería

- **Regla de esta ejecución:** no enviar emails, SMS, WhatsApp ni notificaciones de Bookings, Orders, CRM o automatizaciones a clientes.
- `WIX_TPV_NO_CUSTOMER_NOTIFICATIONS=YES` es una confirmación humana de que se han auditado y neutralizado los canales aplicables; no desactiva por sí mismo ninguna notificación.
- Antes de habilitar escrituras hay que revisar en Wix Dashboard cada automatización activa (trigger, acción y destinatario), las notificaciones nativas de Wix Bookings y los eventos de Wix Apps que puedan comunicar con el contacto.
- Si no puede demostrarse la ausencia de destinatarios externos, mantener bloqueados `session-open`, `e2e` y cualquier prueba de reserva/cancelación/reprogramación.
- No crear reservas reales para comprobar la supresión. La creación, confirmación, cancelación y reprogramación de Bookings son efectos de negocio y deben llevar opciones de notificación explícitamente desactivadas cuando se habilite esa prueba.
- La documentación oficial de Wix indica que `sendSmsReminder` tiene valor predeterminado `true` y que `participantNotification.notifyParticipants` controla el mensaje inmediato en los writers V2. La configuración de automatizaciones y notificaciones nativas debe verificarse por separado.

## 4. Pagos y efectos externos

- No ejecutar cargos/capturas bancarias reales ni reembolsos externos.
- Registrar tarjeta/Bizum solo después de confirmar el pago fuera del sistema; en pruebas se usa el writer manual/offline, sin invocar un PSP.
- Wix eCommerce Add Payments registra un pago offline ya recibido/confirmado; no autoriza ni cobra una tarjeta.
- No remitir información a AEAT ni activar certificados/firmas productivas en esta batería.
- No imprimir secretos, tokens, PII ni payloads sensibles en logs, fixtures, capturas, documentación o artefactos.

## 5. Persistencia, recuperación y auditoría

- Toda escritura pasa por DAL, hooks y writers canónicos; no usar REST/CMS directo para saltarse contratos.
- No asumir transacciones multi-documento de Wix Data. Exigir idempotencia, locks liberables, compensación/outbox y read-back.
- Los errores deben ser estructurados, accionables y trazables. No convertir errores de lectura en ausencia ni fallos de escritura en éxito.
- Ledgers, movimientos contabilizados y cierres finalizados son append-only. Corregir mediante nuevos eventos compensatorios; nunca borrar ni reescribir históricos.
- No adoptar ni cerrar sesiones de caja preexistentes. Una prueba solo puede cerrar la sesión que haya abierto y correlacionado con su propio `testRunId`.

## 6. Clasificación de evidencia

- `[Verificado en código]`: SHA y archivos inspeccionados.
- `[Ejecutado en CI/offline]`: run, SHA, suites y salida literal.
- `[Ejecutado en web pública]`: navegación HTTPS read-only.
- `[Ejecutado en Wix Runtime]`: operación real autenticada, respuesta y read-back.
- `[No comprobado]`: sin evidencia suficiente.

Un test offline no acredita Runtime. El smoke público no acredita persistencia. Ninguno acredita conformidad fiscal ni GO comercial.
