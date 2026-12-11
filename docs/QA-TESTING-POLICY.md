# Política de pruebas y persistencia QA — Marian Madrid

**Vigencia:** 2026-12-08 · **Autoridad:** instrucción más reciente del propietario.  
**Sitio QA:** `https://www.marianmadrid.es` · la clasificación QA solo cambia por orden expresa del propietario.  
**Entrada IA:** [AI-CONTEXT](AI-CONTEXT.md) · **Estado vivo:** [STATE-NOW](STATE-NOW.md).

## 1. Clasificación y lógica única

- Todo dato operativo del proyecto es QA/sintético conforme a la designación del propietario.
- **La fecha nunca clasifica datos.** No usar año, fecha de operación, fecha de creación, fecha de emisión, timestamp, dominio, estado Published, entorno ni flags del cliente para decidir si un registro es QA o real.
- Los registros de prueba se identifican mediante un prefijo explícito en sus conceptos y códigos de referencia: `PRUEBA-` o `QA-`. El marcador canónico completo generado por el helper es `PRUEBA-AAAAMMDD-XXXXXXX` o `QA-AAAAMMDD-XXXXXXX`; la fecha incluida en ese identificador es solo parte de su unicidad/trazabilidad, nunca una frontera temporal.
- El helper compartido `src/backend/qaRecordMarker.js` es la única autoridad de reconocimiento y aplicación del marcador. Los lectores deben reconocer ambos prefijos en conceptos, descripciones y referencias; los escritores de operaciones de prueba deben propagar el mismo marcador a todos los conceptos y referencias correlacionados.
- Los identificadores QA derivados deben conservar el prefijo, por ejemplo `QA-...-REF-...`, `PRUEBA-...-PAY-...`; no crear referencias de prueba indistinguibles de las reales.
- Un registro sin marcador no se convierte automáticamente en QA por su fecha. Un registro real no debe llevar los prefijos reservados. Ante clasificación ambigua o conflicto de marcadores, fallar de forma estructurada y trazable; no inferir ni reescribir históricos.
- Pruebas y operativa ejecutan la misma lógica de dominio. Prohibidas ramas paralelas que cambien reglas, validaciones, estados, persistencia, permisos, idempotencia o auditoría.
- Fixtures/adaptadores sustituyen únicamente dependencias externas no disponibles o efectos externos irreversibles; no simulan el resultado de la lógica que se está probando.
- No usar datos de clientas reales ni identidades alternativas para suplir la identidad QA autorizada.

## 2. Pruebas permitidas en esta fase

### CI/offline
- Ejecutar unitarias, contratos, integración simulada, lint y análisis estático.
- Probar writers y persistencia con fixtures/adaptadores sin alterar el contrato de dominio.
- Cubrir errores, reintentos, concurrencia, idempotencia, recuperación y ausencia de escrituras indebidas.
- No bloquear pruebas por ausencia de PSP, hardware, SharePoint write, configuración fiscal productiva o credenciales AEAT; sustituir únicamente la dependencia externa.

### Smoke web pública
- El dominio publicado se usa exclusivamente para navegación pública HTTPS read-only.
- Permitir únicamente apex y `www` mediante allowlist.
- Sin login, credenciales, storage state, cookies de sesión, formularios, reservas, pagos, ventas, cancelaciones, escrituras CMS, notificaciones ni acciones destructivas.
- Excluir rutas y parámetros sensibles; limitar profundidad, páginas, tiempo y redirecciones.
- El smoke público verifica disponibilidad y navegación; no acredita identidad, backend autenticado, persistencia ni conciliación.

### TPV E2E autenticado en sitio publicado

- El runner `scripts/wix-published-site-tpv-e2e.mjs` permite validar el TPV autenticado en el sitio publicado. Su modo predeterminado es `read-only`; requiere storage state QA privado y no invoca métodos de negocio mutadores en ese modo.
- Los modos `session-open` y `e2e` escriben datos sintéticos. Solo pueden ejecutarse con autorización expresa, secretos privados y comprobación real de las guardas de cargos, notificaciones, automatizaciones y AEAT. Los flags no sustituyen la comprobación: quien los establece debe haberla realizado.
- La identidad de la clienta QA (nombre, email y teléfono) se almacena exclusivamente en secretos privados; nunca en código, informes o documentación pública.
- El runner no se ejecuta en eventos `pull_request`; PRs permanecen offline-only.

### Wix Runtime autenticado
- Es una categoría de evidencia separada; no confundirla con CI/offline o smoke público.
- **Preview QA:** usar la URL de prueba exacta `https://www.marianmadrid.es/tpv?rc=test-site`. En este proyecto, el propietario confirma que el Editor Preview usa automáticamente CMS Sandbox y que el sitio LIVE publicado continúa funcionando en paralelo. No sustituir esta URL por el dominio publicado sin el parámetro `rc=test-site`.
- **LIVE:** el sitio publicado permanece separado y no se usa para escrituras E2E. El smoke público sigue siendo anónimo y read-only.
- La selección del destino es explícita (`WIX_TPV_TARGET=preview|published`); el runner rechaza URLs de Preview en el modo published y rechaza URLs LIVE/ambiguas en el modo Preview.
- Cualquier ejecución Runtime debe documentarse con SHA de código disponible en Preview, entorno, identidad técnica, caso, request/response, `traceId` y read-back. CI offline no acredita que el código de la rama esté cargado en Preview.
- No ejecutar efectos externos irreversibles no autorizados.

## 3. Efectos externos y datos

- No ejecutar cargos/capturas bancarias reales ni remisiones AEAT no autorizadas.
- Wix `Add Payments` registra un pago offline ya recibido/confirmado; no realiza autorización ni cobro bancario.
- Las notificaciones solo pueden dirigirse a la identidad QA autorizada y después de verificar la automatización y el destinatario. Si no se acredita, interceptar/neutralizar el efecto externo sin cambiar la lógica de negocio.
- No imprimir secretos, tokens, PII ni payloads sensibles en logs, fixtures, documentación, capturas o artefactos.
- Usar IDs sintéticos, `testRunId`, `traceId` y correlaciones; redactar datos personales.

## 4. Persistencia, recuperación y auditoría

- Toda escritura pasa por el DAL, hooks y writers canónicos. No usar REST/CMS directo para saltarse contratos.
- No asumir transacciones multi-documento de Wix Data. Diseñar idempotencia, locks con liberación en error, outbox/compensación y read-back.
- Todo error o salida anticipada debe ser estructurado, accionable y trazable; no convertir errores de lectura en ausencia ni fallos de escritura en éxito.
- Los ledgers, movimientos contabilizados y cierres finalizados son append-only. Corregir mediante nuevos eventos rectificativos; nunca borrar ni reescribir históricos.
- No reutilizar sesiones, singleton o fixtures de otro `testRunId` sin reconciliación explícita.

## 5. Cierre y etiquetado de evidencia

- `[Verificado en código]`: SHA y archivos inspeccionados.
- `[Ejecutado en CI/offline]`: run, SHA, tests y salida.
- `[Ejecutado en web pública]`: navegación HTTPS read-only.
- `[Ejecutado en Wix Runtime]`: ejecución real autenticada, request/response y read-back.
- `[No comprobado]`: sin evidencia suficiente.

Un test offline no acredita Runtime. El smoke público no acredita persistencia. Ninguno acredita conformidad fiscal ni GO comercial.
