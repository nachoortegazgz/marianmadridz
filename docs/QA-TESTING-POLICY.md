# Política de pruebas y persistencia QA — Marian Madrid

**Vigencia:** 2026-12-16 · **Autoridad:** instrucciones vigentes del propietario.  
**Estado único:** [STATE-NOW](STATE-NOW.md) · **Runbook Test Site TPV read-only:** [TPV-TEST-SITE-AUTHENTICATED-READONLY](PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).


> **Addendum vigente 2026-12-24 — Test Site / CMS LIVE / Payments TEST:** el propietario confirma CMS propio únicamente LIVE (Sandbox eliminado), destino https://www.marianmadrid.es/?rc=test-site y Payments simulado en TEST. Las colecciones LIVE son compartidas con Published; `rc=test-site` no aísla datos. PR #1655 alinea el workflow TPV a read-only manual y elimina su modo de escritura. PR #1663 deshabilita fail-closed el workflow Bookings de escritura; no accede a secretos ni invoca el runner. No se permiten cargos/capturas reales ni notificaciones externas. La declaración del propietario no acredita modo efectivo del proveedor, contención de automatizaciones ni disponibilidad Runtime del Test Site. GetSiteContext muestra Draft; la precondición Wix de publicación previa para backend events del Test Site no está verificada. Ningún workflow autenticado se ha despachado. Ver [auditoría de entorno 2026-12-24](audits/2026-12-24-wix-test-site-live-safe-mode.md).

> **Rectificación vigente 2026-12-24 — CMS:** queda retirada la excepción de mantenimiento CMS Draft. Todas las operaciones propias siguen el DAL ordinario, las validaciones/hooks y los permisos nativos Wix; no hay CRUD administrativo paralelo, scopes de mantenimiento ni bypass. Los marcadores QA identifican únicamente datos sintéticos creados expresamente; no son requisito retroactivo para registros heredados y tampoco autorizan su modificación o borrado.

## 1. Clasificación y lógica única

- La identificación de una operación como prueba corresponde al operador humano. La anotación es opcional, manual y no altera permisos, validaciones ni lógica comercial. El sistema no genera ni exige marcadores QA. Los marcadores explícitos históricos se reconocen solo para lectura/conciliación; nunca se infiere la naturaleza de un registro por fecha, dominio, importe, entorno o estado.
- La fecha nunca clasifica datos. No usar año, fecha de operación, timestamp, dominio, Published, entorno ni flags del cliente para decidir si un registro es QA o real.
- No existe generador automático ni campo obligatorio de marcador. El operador puede incluir una anotación humana en el campo descriptivo ordinario cuando lo considere necesario. `legacySyntheticClassification.js` conserva reconocimiento de prefijos `PRUEBA-`/`QA-` exclusivamente para clasificación histórica de solo lectura; la fachada `qaRecordMarker.js` se mantiene únicamente por compatibilidad del lector AEAT y no genera, valida ni prefija nuevas escrituras.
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


> **Rectificación de alcance — 2026-12-28 — preparación de simulacros TPV.** El propietario ordenó preparar anotaciones en colecciones LIVE y en la biblioteca real, eliminar lógica paralela creada para QA y usar el código operativo para simulacros realistas, manteniendo AEAT bloqueado y pagos simulados. Esa instrucción no especifica qué escrituras operativas concretas quedan autorizadas (apertura/cierre de caja, ventas, pagos, movimientos, Ticket X/Z o devoluciones); por tanto, no se presume autorización para ejecutar ese lote. La orden sí autoriza generar anotaciones en colecciones LIVE y en la biblioteca real, pero no identifica el registro/campo concreto ni habilita el flujo transaccional de caja/ventas/pagos/cierres. Se ha preparado el contrato y el marcador; no se ha escrito una nueva anotación TPV porque el writer Graph está bloqueado por la ACL P0 y el destino CMS no está definido sin alterar estado operativo. No crear un writer ni una colección paralelos.
>
> - Regla histórica del corte 2026-12-28, **supersedida por la rectificación vigente 2026-12-31**: se proponía un marcador canónico `PRUEBA-AAAAMMDD-XXXXXXX` con generación determinista. El generador se ha retirado; no se generan ni exigen marcadores nuevos. La lectura histórica de `PRUEBA-`/`QA-` se conserva.
> - No crear `QAE2ESimulaciones`, colecciones QA, bibliotecas paralelas ni rutas de mantenimiento. No editar ni borrar registros históricos.
> - Los pagos de cualquier prueba autorizada serán exclusivamente simulados/offline; no llamar datáfono, Bizum, PSP, checkout ni pasarela, y no mover fondos.
> - Veri*Factu, SIF, ledger fiscal/outbox, comunicaciones y remisiones AEAT permanecen bloqueados. No activar automatizaciones, jobs, notificaciones, correos, writers externos ni flujos Power Automate.
> - La biblioteca real `MarianMadrid_RegistroFiscal` presenta un bloqueo ACL P0: Visitantes=read e Integrantes=write en la raíz y en el subárbol 06. No subir nuevas evidencias ni habilitar writers hasta corregir ACL con autorización y verificar read-back. No modificar ACL sin autorización expresa.
> - La petición de anotaciones no autoriza sincronizar código con Wix Editor ni publicar el sitio. No declarar PASS sin Runtime Wix, lectura posterior, conciliación y cierre verificado.



> **Rectificación vigente — 2026-12-31 — clasificación humana:** queda retirada la exigencia de marcar automáticamente o mediante un campo obligatorio las operaciones de prueba. La clasificación de una operación nueva corresponde al humano; la anotación puede ser libre y opcional. Se elimina el generador de marcadores y el prefijado automático de conceptos. Los prefijos históricos `PRUEBA-` y `QA-` se conservan únicamente como señales de lectura/conciliación histórica. No se modifican ni reclasifican registros existentes.
> **Addendum vigente — 2026-12-29 — anotaciones SharePoint delegadas.** El propietario autoriza el conector SharePoint delegado de la cuenta Marian Madrid como escritor exclusivo de anotaciones sintéticas en la biblioteca canónica `MarianMadrid_RegistroFiscal`, carpeta `08_Auditoria_y_Trazabilidad`. La ACL efectiva consultada en esa carpeta permite `write` a Marian y `read` a gestoría e Integrantes; el bloqueo ACL P0 descrito arriba no aplica a esta cuenta/carpeta y queda rectificado para este alcance. La primera anotación `PRUEBA-20261229-7MARIAN-DELEGATED-WRITER.json` se creó y su contenido se leyó de vuelta. Esta autorización no habilita el writer app-only de Wix, escrituras CMS, transacciones TPV, pagos, movimientos, cierres, notificaciones ni sincronizaciones automáticas. No recrear `QAE2ESimulaciones`, no crear writer CMS paralelo y mantener AEAT aislado.
