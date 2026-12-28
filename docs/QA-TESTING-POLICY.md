> **Addendum de evidencia — 2026-12-28 09:36 Europe/Madrid:** `main` @ `7bff2569b67f4470b8bd91ecbd80ce39807d0bfc` tiene Backend offline quality gates SUCCESS y Documentation quality SUCCESS. No se encontró Wix platform guards ejecutado sobre ese SHA exacto. La PR abierta #1892 tiene sus propios checks SUCCESS en el head de la PR; no trasladar sus resultados a main. Wix Runtime autenticado/E2E no se ejecutó en esta revisión.
>
> La última lectura Wix registrada en la documentación del repositorio (05:29 del 2026-12-28) indica Published, pero no se releyó el tenant ahora ni se verificó la revisión de código cargada. Test Site comparte CMS LIVE; la declaración Payments TEST no acredita el modo efectivo actual. No realizar escrituras de QA en CMS compartido ni inferir aislamiento por `?rc=test-site`.
>
> **Decisión de propietario:** `RawSourceOutbox` fue retirada el 2026-12-22. No recrear ni activar la colección/writers. PR #1892 propone una prueba de regresión, aún no integrada.
>
# Política de pruebas y persistencia QA — Marian Madrid

**Vigencia:** 2026-12-16 · **Autoridad:** instrucciones vigentes del propietario.  
**Estado único:** [STATE-NOW](STATE-NOW.md) · **Runbook Test Site TPV read-only:** [TPV-TEST-SITE-AUTHENTICATED-READONLY](PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).


> **Addendum vigente 2026-12-24 — Test Site / CMS LIVE / Payments TEST:** el propietario confirma CMS propio únicamente LIVE (Sandbox eliminado), destino https://www.marianmadrid.es/?rc=test-site y Payments simulado en TEST. Las colecciones LIVE son compartidas con Published; `rc=test-site` no aísla datos. PR #1655 alinea el workflow TPV a read-only manual y elimina su modo de escritura. PR #1663 deshabilita fail-closed el workflow Bookings de escritura; no accede a secretos ni invoca el runner. No se permiten cargos/capturas reales ni notificaciones externas. La declaración del propietario no acredita modo efectivo del proveedor, contención de automatizaciones ni disponibilidad Runtime del Test Site. GetSiteContext muestra Draft; la precondición Wix de publicación previa para backend events del Test Site no está verificada. Ningún workflow autenticado se ha despachado. Ver [auditoría de entorno 2026-12-24](audits/2026-12-24-wix-test-site-live-safe-mode.md).

> **Rectificación vigente 2026-12-24 — CMS:** queda retirada la excepción de mantenimiento CMS Draft. Todas las operaciones propias siguen el DAL ordinario, las validaciones/hooks y los permisos nativos Wix; no hay CRUD administrativo paralelo, scopes de mantenimiento ni bypass. Los marcadores QA identifican únicamente datos sintéticos creados expresamente; no son requisito retroactivo para registros heredados y tampoco autorizan su modificación o borrado.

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

### Wix Test Site — TPV autenticado read-only
- Workflow: `.github/workflows/wix-preview-sandbox-tpv.yml`, manual mediante `workflow_dispatch`; integrado por PR #1655.
- Destino fijo: `https://www.marianmadrid.es/?rc=test-site`. No usar Editor Preview ni una URL `external_preview` para esta batería.
- **CMS propio:** exclusivamente LIVE según confirmación del propietario. Test Site y Published comparten las mismas colecciones; toda escritura afectaría datos compartidos. El workflow TPV queda limitado a `WIX_TPV_E2E_MODE=read-only`; no expone modo `e2e`, inputs de autorización de escritura ni secretos de cliente QA.
- **Wix Apps:** Bookings, Orders, Payments y automatizaciones no quedan aislados por el Test Site. La batería solo lee estado TPV, catálogo y contexto; no crea ventas, movimientos, reservas, pagos ni notificaciones.
- **Identidad:** utiliza storage state privado STAFF/MEMBER y un storage state no-STAFF dedicado para QA-001. El backend debe denegar al no-STAFF; no se infiere autorización desde visibilidad de UI.
- **Evidencia:** el artefacto es anonimizado; los storage state temporales se crean con permisos restringidos y se eliminan al terminar. No versionar ni imprimir secretos.
- **Estado:** CI PASS en PR #1655; el workflow no se ha despachado. GetSiteContext muestra Draft y no se ha verificado si el sitio se publicó al menos una vez, requisito Wix para ejecutar backend events en Test Site.

### Escrituras E2E
El workflow TPV de GitHub no ofrece modo de escritura. El runner conserva guardas de escritura que exigen Editor Preview y bloquean Test Site (`TPV_TEST_SITE_SHARED_CMS_IS_READ_ONLY_ONLY`); no retirar ni eludir esa protección. El workflow Bookings de escritura está deshabilitado fail-closed por PR #1663; el workflow TPV no ofrece modo de escritura. Mantener ambas fronteras cerradas hasta demostrar un entorno no productivo aislado o contención aprobada de datos LIVE compartidos, Payments TEST efectivo, automatizaciones/notificaciones, idempotencia y read-back/conciliación; cualquier futura habilitación requiere autorización específica del propietario.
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


> **Addendum de autoridad del propietario — 2026-12-28 — simulacros manuales TPV en LIVE.** El propietario autoriza una campaña manual acotada de simulación TPV sobre las colecciones LIVE existentes, usando exclusivamente los WebMethods y la lógica de negocio del despliegue real. Esta autorización supersede el modo read-only del Test Site únicamente para esta campaña TPV; no convierte `?rc=test-site` en aislamiento y no autoriza escrituras desde el runner E2E ni CRUD directo por REST.
>
> - Cada operación sintética debe llevar el marcador explícito `QA-AAAAMMDD-XXXXXXX`. El marcador es metadato de trazabilidad, no autorización ni una rama de negocio alternativa. `QA_RECORD_MARKERS_ENABLED=false` se mantiene: las operaciones reales sin marcador no se etiquetan como QA; solo se conservan marcadores válidos suministrados expresamente.
> - Usar las colecciones LIVE operativas existentes (`TransaccionesTPV`, `MovimientosCaja`, `CajaActual`, `ControlOperativo`) y el escritor canónico TPV. No crear `QAE2ESimulaciones`, colecciones QA, bibliotecas paralelas ni rutas de mantenimiento. No editar ni borrar registros históricos.
> - Pagos exclusivamente simulados/offline en Wix. No llamar datáfono, Bizum, PSP, checkout ni pasarela; no mover fondos. Las órdenes sintéticas pueden aparecer como pagadas en Wix Orders, pero deben estar inequívocamente marcadas y no asociadas a clientes reales. No liquidar saldos de reservas reales.
> - Veri*Factu, SIF, ledger fiscal/outbox, comunicaciones y remisiones AEAT permanecen bloqueados. No activar automatizaciones, jobs, notificaciones, correos, writers externos ni flujos Power Automate.
> - Reembolso de efectivo excluido de la campaña mientras el WebMethod exija confirmar entrega física de efectivo y emita el reembolso nativo Wix. No simular esa confirmación ni afirmar que se entregó efectivo. Reanudar solo con un contrato de simulación que no falsifique ese hecho.
> - Evidencia en la biblioteca real `MarianMadrid_RegistroFiscal`, carpeta `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones/{año}/{mes}`. No usar `QA_Annotations` ni crear una biblioteca nueva.
> - Esta autorización no autoriza sincronizar código con Wix Editor ni publicar el sitio. El código de la campaña debe pasar PR/CI y ser sincronizado/publicado mediante autorización separada. No declarar PASS sin Runtime Wix, lectura posterior, conciliación de ledger y cierre verificado.
