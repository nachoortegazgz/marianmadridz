# Plan de pruebas Runtime — Marian Madrid

**Estado:** documento operativo reconciliado el 2026-12-22 contra los workflows del SHA dd8991cc3b773d261da623c5aec02bf79e27cf2d. La batería Wix Preview Read-Only y los runners autenticados siguen NOT RUN en Runtime; consultar STATE-NOW y PR #1604 para el estado GitHub más reciente.  
**Política:** [QA-TESTING-POLICY](../../docs/QA-TESTING-POLICY.md).  
**Estado vivo:** [STATE-NOW](../../docs/STATE-NOW.md).

## 1. Entornos

| Capa | Uso | Límite |
|---|---|---|
| CI offline | Unitarias, contratos, SDK, lint y análisis estático | No acredita Wix Runtime |
| Smoke público LIVE | Navegación HTTPS anónima read-only | No usa login ni storage state |
| Wix Editor Preview TPV | Runner autenticado read-only; CMS propio LIVE según instrucción del propietario | Requiere storage state privado; no realiza escrituras |
| Local Editor | Pruebas interactivas de código con Wix Git Integration | Requiere Wix CLI y sesión IDE/browser |
| Escrituras QA E2E | Workflows manuales separados; no forman parte de la batería read-only | Solo Editor Preview, autorización expresa y guardas externas verificadas; Wix Apps puede escribir en LIVE |
| LIVE comercial | Operación publicada | No usar para E2E de negocio. Las anotaciones técnicas se limitan a `QAE2ESimulaciones`, con contrato aprobado, sin PII y limpieza selectiva. |

**Actualización del propietario (2026-12-22):** CMS Sandbox se ha eliminado; las colecciones propias se usan en LIVE. El propietario confirma que el sitio no tiene actividad comercial real y autoriza anotaciones sintéticas identificadas. Esta declaración no demuestra por sí sola el bloqueo de notificaciones ni convierte Wix Apps en un entorno aislado. Test Site `?rc=test-site` comparte CMS con Published; Bookings, Orders y Payments de Wix Apps permanecen LIVE. No clasificar ninguna de estas rutas como Sandbox.


### Anotaciones QA en CMS LIVE

La lectura conectada devolvió 44 colecciones y no encontró una colección QA genérica. No reutilizar `CitasF2` (proyección creada por la saga), `ControlOperativo` (locks, webhooks y auditoría TPV), `RegistroIntegracion` (eventos técnicos append-only con hook Draft-only), ni ledgers de caja/fiscalidad/jornada. Se ha definido el contrato de `QAE2ESimulaciones` en [QA-E2E-CMS-COLLECTION-CONTRACT](../../docs/architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md): colección NATIVE, permisos ADMIN/PRIVILEGED, sin PII, sin consumidores y limpieza por `testRunId`. Revisión del contrato, provisión en Wix y read-back de permisos siguen pendientes; no se ha creado ni escrito en ella.

## 2. Wix Git Integration y Local Editor

- [Verificado en código] `wix.config.json` contiene el `siteId` de Marian Madrid y `uiVersion=15941`; coincide con el contexto Wix consultado. No acredita qué SHA está cargado en el Editor.
- Wix documenta el flujo Local Editor para sitios Wix Editor/Classic: clonar el repo, Node.js `24.22.1+`, instalar `@wix/cli`, autenticar con una API key con permiso **Wix CLI - Git Integration** y ejecutar `wix dev`. En cloud IDE se usa `wix dev --tunnel`.
- El botón Preview del Local Editor ejecuta el código local. Los archivos de código se editan desde el IDE; no desde el Local Editor.
- No modificar campos de colecciones durante QA: Wix documenta que esos cambios pueden reflejarse en LIVE inmediatamente, antes de publicar.
- `wix preview` crea una vista compartible, no un Test Site, y usa HTTP Functions LIVE. No sustituye a Wix Editor Preview ni acredita el CMS LIVE.
- `wix publish` publica en producción. No usarlo para pruebas.

[No comprobado] No hay read-back del SHA Velo cargado en Wix ni ejecución de `wix dev` en esta intervención. No se ha leído ni modificado `WIX_CLI_API_KEY` ni `WIX_TPV_STORAGE_STATE_JSON`.

## 3. Workflows Runtime vigentes

Los workflows de Preview son manuales (workflow_dispatch). Ninguno equivale a despliegue Wix ni se ejecuta por el mero hecho de fusionar código.

### Batería combinada read-only — entrada recomendada

Archivo: .github/workflows/wix-preview-readonly-battery.yml.

- Ejecuta dos jobs independientes en paralelo: TPV autenticado read-only y Bookings disponibilidad read-only anónimo.
- El job TPV requiere el secreto WIX_TPV_STORAGE_STATE_JSON; el job Bookings no requiere sesión. El fallo del job TPV no debe impedir que el job Bookings produzca su propio artefacto.
- TPV usa la URL exacta external_preview del Site ID configurado; Bookings usa https://www.marianmadrid.es/?rc=test-site exclusivamente para lecturas.
- Ambos jobs bloquean escrituras de negocio. El job Bookings no envía formularios, no crea/cancela reservas ni inicia pagos.
- La validación de sintaxis/contratos dentro del workflow es intencionada: workflow_dispatch puede ejecutarse sobre una rama elegida y debe validar el SHA que realmente se está probando, aunque CI haya validado otro SHA.
- El guard del secreto TPV debe usar expansión Bash real. No escapar el signo $ porque convertiría la comprobación en una cadena literal.

### Bookings read-only anónimo — diagnóstico aislado

Archivo: .github/workflows/wix-booking-preview-readonly-runtime.yml.

- Ejecuta el mismo runner de disponibilidad Bookings que el job anónimo de la batería combinada.
- Se conserva como vía diagnóstica independiente: permite descubrir rutas Bookings sin depender del secreto de sesión TPV ni del resultado del job TPV.
- No es una segunda cobertura funcional. Elegirlo solo cuando se necesite aislar el diagnóstico Bookings; para la batería conjunta, usar el workflow combinado.
- Su informe indica explícitamente que la cobertura dual es parcial de disponibilidad y no acredita ciclo de vida F1/F2.

### Bookings read-only autenticado — identidad QA

Archivo: .github/workflows/wix-booking-preview-authenticated-readonly-runtime.yml.

- Ejecuta el mismo runner Bookings con WIX_BOOKING_STORAGE_STATE_JSON o WIX_BOOKING_MEMBER_STORAGE_STATE_JSON y materializa el storage state temporal con permisos restrictivos.
- No es redundante con la prueba anónima: valida acceso de una identidad Member QA y produce evidencia de autenticación.
- El informe incluye cobertura QA-011 de disponibilidad parcial y QA-012 como no ejecutado; no declarar ciclo de vida dual, concurrencia ni recuperación PASS.

### TPV autenticado — preflight y escritura explícita separada

Archivo: .github/workflows/wix-preview-sandbox-tpv.yml.

- Solo workflow_dispatch; el modo predeterminado es read-only.
- Utiliza la URL de Wix Editor external_preview, no ?rc=test-site. No confundir Editor Preview con Test Site.
- El preflight autenticado requiere WIX_TPV_STORAGE_STATE_JSON; QA-001 añade sesión Member no-Staff separada para probar rechazo de autorización.
- El modo e2e del workflow TPV escribe operaciones TPV sintéticas en CMS LIVE (sesión/caja, movimientos y cierre); no crea reservas Bookings. Conserva confirmaciones por ejecución, identidad QA, guardas de notificaciones/automatizaciones y efectos externos. No se ejecuta por la autorización de anotaciones CMS: son operaciones de negocio separadas.

### Reservas con escrituras sintéticas — workflow bloqueado por autorización

Archivo: .github/workflows/wix-booking-preview-runtime.yml.

- Solo workflow_dispatch; requiere ambas aprobaciones explícitas confirm_live_synthetic_writes y confirm_notifications_guarded.
- No forma parte de la batería read-only. El workflow no inspecciona ni cambia el enrutamiento de notificaciones.
- El workflow crea reservas reales a nivel de Wix Bookings LIVE, aunque los datos de prueba sean sintéticos. No lanzar hasta autorización específica para esa ejecución y evidencia de contención de notificaciones nativas.

### Smoke público LIVE

Archivo: .github/workflows/wix-published-site-runtime.yml.

- Navegación HTTPS anónima y read-only; no usa storage state ni ejecuta escrituras.
- No acredita que el SHA de GitHub esté sincronizado con Velo ni sustituye a los runners autenticados Preview.
- Los resultados históricos HTTP 404 de esta sección pertenecen a los SHA/run citados en cada evidencia y no se deben tratar como estado actual.

Secuencia eficiente sin perder cobertura:
1. Ejecutar wix-preview-readonly-battery.yml para TPV autenticado y Bookings anónimo en paralelo.
2. Si el diagnóstico Bookings anónimo falla o requiere aislar rutas, ejecutar wix-booking-preview-readonly-runtime.yml de forma independiente; no repetirlo si el artefacto de la batería ya contiene evidencia válida.
3. Ejecutar wix-booking-preview-authenticated-readonly-runtime.yml solo para cubrir identidad Member QA.
4. Mantener todos los workflows de escritura fuera de esta secuencia hasta que sus precondiciones de aislamiento y efectos externos estén demostradas y exista autorización específica.

## 4. Runbooks y auditorías

- [TPV autenticado en Wix Editor Preview](../../docs/PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md) (ruta histórica del runbook).
- [Smoke público read-only](../../docs/PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).
- [Preflight Wix Runtime QA](../../docs/audits/2026-12-11-wix-runtime-qa-preflight.md).
- [Read-back fixtures QA Bookings](../../docs/audits/2026-12-11-wix-runtime-qa-fixture-readback.md).
- [Auditoría TPV Caja y Cierre Z](../../docs/audits/2026-12-11-tpv-caja-runtime-readonly.md).
- [Revisión de seguridad del workflow propuesto](../../docs/audits/2026-12-11-wix-runtime-workflow-proposal-review.md).
- [Criterios de aceptación](../../docs/RELEASE-READINESS.md).

## 5. Evidencia obligatoria

Registrar SHA completo, workflow/run, entorno, caso, identidad técnica (sin PII), request/response, `traceId`, `testRunId`, informe y read-back. Distinguir:

- [Ejecutado en CI/offline]
- [Ejecutado en web pública]
- [Ejecutado en Wix Runtime]
- [No comprobado]

No ejecutar dos baterías de escritura simultáneamente. No adoptar ni cerrar una sesión preexistente. No hacer cargos bancarios reales ni remisiones AEAT no autorizadas. Si una batería E2E falla después de abrir su propia sesión, el runner solo consulta `CASHIER_STATE`: no ejecuta Cierre Z ni fabrica un arqueo. El Ticket Z de esa sesión requiere intervención manual y recuento real. Los modos de escritura también exigen `WIX_TPV_NO_CUSTOMER_NOTIFICATIONS=YES`, una confirmación humana posterior a auditar las notificaciones nativas y automatizaciones; el flag no desactiva ningún canal por sí mismo. Cierre Z permanece manual en el flujo de negocio.

## 6. Criterio

La existencia de workflows no es evidencia Runtime. Un resultado read-only acredita únicamente los casos, identidad, bridge, capabilities y lecturas que figuren en su informe. No acredita apertura/cierre de caja, ventas, cobros, reembolsos, exportación, conciliación ni conformidad fiscal. Consultar [STATE-NOW](../../docs/STATE-NOW.md) para el SHA y los resultados actuales.


## 7. Preflight E3.0 — Frontend ↔ Wix Editor / Preview

**Alcance de esta fase:** contrato estático y preparación de pruebas Preview. El preflight no sincroniza ni publica código, no abre caja, no crea reservas, no compra bonos, no reembolsa y no escribe en SharePoint. La ejecución offline no acredita que el SHA esté instalado en Wix Editor.

### 7.1 Contrato estático ejecutado por CI

Suite: `src/backend/tests/frontend.editor-preflight.contract.test.mjs`, registrada en `src/backend/tests/run-layer2.mjs`.

- IDs de elementos Wix: `#htmlWidgetCustomService`, `#errorBanner`, `#html1`, `#html2`, `#htmlTPV`, y los selectores de administración `#htmlAdministracion` / `#htmlAdmin`.
- Compra de bono: `checkout.startOnlinePurchase(pricingPlanId)` con `catalogEntryType="PRICING_PLAN"`.
- Reserva ONLINE: `requiresPayment=true` navega a `checkoutUrl`; reserva PRESENCIAL abre `ConfirmacionReserva` mediante lightbox. No intercambiar ambos canales.
- Query de Preview: `mergeLocationQuery` conserva `rc=test-site` y los parámetros funcionales `serviceId`, `slug` y `addOnIds` al pasar de página de servicio al calendario.
- Cinco widgets HTML: protocolo v1, bridgeId, nonce CSPRNG de 256 bits (64 hex), validación de origen HTTPS permitido y envío al origen padre exacto. Los controles de origen se verifican según el transporte real de cada iframe; no se degrada a wildcard.

### 7.2 Casos Preview — precondiciones y límites

| Caso | Preparación / ejecución permitida | Evidencia y límite |
|---|---|---|
| E3-PV-01 — compra de bono `PRICING_PLAN` | Verificar en Preview el catálogo/CTA y la ruta de compra sin confirmar un pedido ni completar checkout. Para ejecutar la compra funcional se requiere autorización QA independiente, proveedor/modo de pago de prueba confirmado y automatizaciones/notificaciones externas auditadas. | Guardar captura y traceId. No usar tarjetas reales ni activar compra en este preflight. |
| E3-PV-02 — reserva dual F1 + F2 | Verificar selección de dos fases, exposición de slots y DTO esperado sin enviar `MM_BOOK`. La creación de F1/F2 requiere autorización QA independiente, identidad QA y contención de efectos externos; escribe en Wix Bookings LIVE. | Contratos offline no demuestran creación F1/F2 en Runtime. No generar reservas durante E3.0 estático. |
| E3-PV-03 — query `?rc=test-site` | Abrir la URL Preview aprobada `https://www.marianmadrid.es/tpv?rc=test-site` y navegar por rutas de servicio/calendario en modo read-only. Comprobar `rc`, `serviceId`, `slug` y `addOnIds` en la URL/estado resultante. | No alterar catálogo ni CMS. Si Wix Editor Preview no conserva el parámetro, registrar URL y traceId; no corregirlo con una navegación que elimine query. |
| E3-PV-04 — devoluciones TPV | Solo inspección de disponibilidad de UI/guards y estado actual en modo read-only. No enviar `REFUND`, no invocar proveedor y no crear compensación. | QA-040 Runtime sigue pendiente; la devolución externa requiere una transacción QA identificada y autorización explícita separada. |
| E3-PV-05 — preflight incremental F1-T5 | Ejecutar `runSharePointSyncDryRun` con identidad Admin/Marian Manager y dominios acotados. Verificar resumen, SHA-256 y rutas Graph GET; confirmar cero escrituras CMS (incluido `ControlOperativo`), cero uploads, cero cursores y cero alertas. | El follow-up `3e54bcb7` y su test demuestran el contrato offline de cero escrituras CMS en dry-run. No activa el worker normal (`SHAREPOINT_SYNC_CONFIG.ENABLED=false`). Runtime Wix/Graph autenticado sigue NOT RUN; CI no lo sustituye. |

### 7.3 Puertas de entrada a Preview

1. Confirmar Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado Draft y destino Preview. El CMS propio opera en LIVE: solo se permiten anotaciones sintéticas en una colección QA dedicada, con esquema aprobado, marcador `QA-AAAAMMDD-XXXXXXX` y `recordNature=SYNTHETIC_TEST`, sin PII y limpieza por `testRunId`. No escribir en Wix App collections, agenda F1/F2 ni ledgers TPV/fiscales como parte de una anotación.
2. Confirmar el SHA exacto sincronizado en Wix Editor mediante read-back humano; GitHub `main` no acredita sincronización Velo.
3. Ejecutar el runner existente solo en `read-only`, con `WIX_TPV_TARGET=preview`, URL Preview exacta y storage state QA privado disponible. No mostrar ni copiar secretos.
4. Mantener `wix-published-site-runtime.yml` exclusivamente read-only; E3.0 no cambia sus permisos, comandos ni modo.
5. Cualquier prueba que cree pedidos, reservas, movimientos, devoluciones o ficheros SharePoint queda fuera de esta PR y requiere autorización específica para esa operación LIVE y guardas externas verificadas por separado.
