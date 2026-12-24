# Política de pruebas y persistencia QA — Marian Madrid

**Vigencia:** 2026-12-16 · **Autoridad:** instrucciones vigentes del propietario.  
**Estado único:** [STATE-NOW](STATE-NOW.md) · **Runbook Preview:** [PREVIEW-SANDBOX-AUTHENTICATED-TPV](PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).


> **Addendum vigente 2026-12-24 — Test Site / CMS LIVE / Payments TEST:** el propietario confirma que CMS Sandbox ha sido eliminado, que las colecciones propias existen únicamente en LIVE y que la URL de prueba es https://www.marianmadrid.es/?rc=test-site con Payments simulado en modo TEST. Esta directiva sustituye cualquier requisito previo de habilitar/atestiguar CMS Sandbox o ejecutar en Editor Preview para este flujo. Las escrituras CMS se consideran LIVE y compartidas con Published; se limitan a datos QA inequívocos, con idempotencia, read-back y conciliación. No se permite cargo/captura real ni notificación externa. La confirmación del propietario no demuestra por sí sola el estado efectivo del proveedor, las automatizaciones ni los guards Runtime. Los workflows actuales aún contienen gates/nombres Sandbox/Preview incompatibles y deben corregirse antes de despachar E2E write. Ver [auditoría de entorno 2026-12-24](audits/2026-12-24-wix-test-site-live-safe-mode.md).

> **Addendum vigente 2026-12-16 — CMS Draft:** el marcador `QA-AAAAMMDD-XXXXXXX` y `testRunId` se exigen para clasificar/correlacionar registros nuevos; no son requisitos retroactivos para registros existentes que deban editarse o borrarse durante mantenimiento Draft autorizado. En Draft no se exige backup persistente ni snapshot CMS recuperable. La excepción se limita a colecciones propias allowlisted y guards backend; no se extiende a Wix Apps ni producción. En `PRODUCTION_LOCKED` prevalecen los bloqueos e inmutabilidad aplicables. Ver [auditoría CMS Draft](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md).

## 1. Clasificación y lógica única

- Los datos creados para pruebas son sintéticos y se identifican con el marcador QA explícito. Los registros de actividad profesional real no se clasifican como QA por defecto; la fecha, dominio, importe, entorno o estado nunca bastan para clasificarlos.
- La fecha nunca clasifica datos. No usar año, fecha de operación, timestamp, dominio, Published, entorno ni flags del cliente para decidir si un registro es QA o real.
- Los nuevos registros sintéticos usan exclusivamente `QA-AAAAMMDD-XXXXXXX`, generado/validado por `qaRecordMarker.js`. Los marcadores históricos `PRUEBA-` siguen siendo reconocibles para lectura; no se usan en nuevas escrituras. La fecha aporta trazabilidad, nunca clasifica.
- Pruebas y operativa comparten la misma lógica de dominio. No crear ramas que alteren validaciones, permisos, estados, persistencia, idempotencia o auditoría.
- Fixtures/adaptadores sustituyen dependencias externas no disponibles o efectos irreversibles, nunca el resultado de la lógica que se prueba.
- No usar datos de clientas reales ni identidades alternativas para suplir la identidad QA autorizada.

## 2. Capas de prueba

### CI/offline
Unitarias, contratos, integración simulada, lint y análisis estático. Cubrir errores, reintentos, concurrencia, idempotencia, recuperación y ausencia de escrituras indebidas. La falta de PSP, hardware, SharePoint write o credenciales AEAT no debe bloquear la lógica offline; sustituir solo la dependencia externa.

### Smoke público LIVE
Solo navegación HTTPS anónima/read-only. No login, cookies, storage state, formularios, reservas, pagos, ventas, cancelaciones, escrituras CMS, notificaciones ni acciones destructivas. Verifica disponibilidad pública, no identidad, backend autenticado, persistencia ni conciliación.

### Wix Editor Preview — TPV autenticado QA
- Workflow: `.github/workflows/wix-preview-sandbox-tpv.yml`, manual mediante `workflow_dispatch`.
- Destino: Wix Editor Preview autenticado, mediante la URL `external_preview` del mismo Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`. No es un Wix Test Site independiente ni una revisión Release Manager.
- **CMS propio:** Site Data Usage (`consistentRead=true`, 2026-12-22) distingue 16 colecciones NATIVE: LIVE 140 items / 215.687 bytes; SANDBOX 148 items / 222.294 bytes. La API no expone el estado actual del interruptor Sandbox; Wix conserva los datos sandbox hasta 7 días tras desactivarlo. Por tanto, la habilitación actual debe confirmarse visualmente en CMS > Your Collections > Manage > More Actions > Advanced Settings > Sandbox antes de cualquier escritura. Ver [auditoría Sandbox/Live](audits/2026-12-22-wix-editor-preview-sandbox-live-isolation.md).
- **Wix App collections:** permanecen en LIVE; Wix documenta que Preview no crea una versión Sandbox de esas colecciones y que los cambios en ellas se reflejan en el sitio publicado. No confundir aislamiento de CMS propio con aislamiento de Orders, Bookings, Payments u otras Apps.
- URL exacta del workflow: `https://nachoortegazgz-marianmadrid.editor.wix.com/html/editor/web/renderer/external_preview/document/7007f035-995e-442f-8608-6a917b2b7e53?metaSiteId=188bed94-177c-4bc9-a9f0-35080d874f3e&dsOrigin=externalPreview&configName=externalPreview`.
- Autenticación: secreto privado `WIX_TPV_STORAGE_STATE_JSON`; nunca versionar ni imprimir el storage state.
- Modo por defecto: `WIX_TPV_E2E_MODE=read-only`. `e2e` requiere confirmaciones independientes para ventana QA, estado activo del Sandbox en CMS Advanced Settings (`confirm_cms_sandbox_enabled=true`), efectos externos, automatizaciones, notificaciones, registros ficticios y cliente QA; además exige `confirm_wix_app_live_writes=true`, que reconoce expresamente que las escrituras sobre Wix App collections siguen siendo LIVE y pueden afectar al sitio publicado. Esas confirmaciones no configuran ni verifican Runtime, no aíslan datos ni desactivan notificaciones.
- El workflow elimina el archivo temporal de sesión y conserva un informe anonimizado de retención limitada.
- El workflow no se ejecuta en eventos `pull_request`; requiere lanzamiento manual.

### Escrituras E2E
Los modos de escritura E2E del workflow operan sobre Editor Preview: las colecciones CMS nativas usan Sandbox, pero las Wix App collections permanecen LIVE y pueden afectar al sitio publicado. Solo pueden ejecutarse tras autorización expresa, confirmación de datos sintéticos, reconocimiento explícito de ese plano LIVE, guardas reales de automatizaciones/notificaciones/AEAT y ausencia de PSP real. Los flags son atestaciones; no prueban por sí mismos que esas condiciones se hayan cumplido. A fecha 2026-12-22 hay siete automatizaciones preinstaladas ACTIVE y no se ha demostrado contención completa de sus efectos; tampoco está confirmada visualmente la activación del interruptor Sandbox: E2E con escrituras de Apps permanece BLOCKED.

## 3. Persistencia y seguridad

- Toda escritura pasa por DAL, hooks y writers canónicos; no saltarse contratos mediante REST/CMS directo.
- No asumir transacciones multi-documento de Wix Data. Usar idempotencia, locks con liberación en error, outbox/compensación y read-back.
- Los ledgers, movimientos contabilizados y cierres finalizados son append-only. Rectificar mediante nuevos eventos; no borrar ni reescribir históricos.
- No imprimir secretos, tokens, PII ni payloads sensibles en logs, fixtures, documentación, capturas o artefactos.
- No reutilizar sesiones, singleton o fixtures de otro `testRunId` sin reconciliación.

## 4. Evidencia y etiquetado

- `[Verificado en código]`: SHA y archivos inspeccionados.
- `[Ejecutado en CI/offline]`: run, SHA, pruebas y salida.
- `[Ejecutado en web pública]`: navegación HTTPS read-only.
- `[Ejecutado en Wix Runtime]`: ejecución real autenticada, request/response y read-back.
- `[No comprobado]`: evidencia insuficiente.

Un test offline no acredita Runtime. El smoke público no acredita persistencia. El workflow configurado no se considera ejecutado por existir. Ninguna de estas capas acredita conformidad fiscal ni GO comercial.


## Addendum de evidencia — 2026-12-21

- El workflow dedicado de Gitleaks/secret scanning fue eliminado mediante PR #1497, fusionada el 2026-12-19. Por tanto, este repositorio ya no dispone de ese control CI en el circuito actual. No describir ejecuciones históricas de Gitleaks como control vigente ni marcar secret scanning PASS para HEAD posteriores a su retirada.
- El workflow de TPV Test Site es manual y read-only por defecto. El run observado 50434428940 terminó FAILURE; la descripción de PR #1495 registra que el sitio estaba Draft y la URL Test Site devolvía HTTP 404. El diagnóstico de navegación #1496 se integró, pero su descripción deja pendiente la ejecución manual autenticada para obtener el origen real del frame.
- Los tests de contrato/offline de esos cambios no sustituyen el resultado autenticado de Wix Runtime. No habilitar modo write, pagos, reservas ni automatizaciones por el mero hecho de que CI offline pase.


## Addendum — Test Site con CMS LIVE y pagos TEST (2026-12-24)

Los runners manuales TPV y reservas se adaptan al Test Site https://www.marianmadrid.es/?rc=test-site; el CMS nativo permanece LIVE y las colecciones Wix Apps siguen compartidas con Published. El workflow TPV está fijado a read-only y el runner rechaza escrituras sobre Test Site. El workflow de reservas es el único runner de escritura de este lote y requiere confirmaciones independientes y registros QA-/PRUEBA. El runner de reservas bloquea tráfico de checkout/proveedor de pagos, falla ante cualquier intento, bloquea reruns de GitHub Actions y exige conciliación/no-existencia de una ejecución QA previa. No implementa idempotencia transaccional backend; una nueva dispatch sigue requiriendo preflight humano. Solo intenta reservas presenciales no pagadas.

Las confirmaciones humanas no prueban el estado de Wix Automations, notificaciones, proveedor de pagos ni configuración efectiva del tenant. No despachar escrituras hasta verificar esos controles en Runtime. No ejecutar E2E write por el mero hecho de que los nuevos contratos estáticos compilen. En esta rama la CI y las pruebas offline están NOT RUN; no hay Runtime PASS ni read-back.
