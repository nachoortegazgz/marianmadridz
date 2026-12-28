> **Addendum canónico vigente — 2026-12-28:** la colección propia `RawSourceOutbox` fue retirada por decisión del propietario el 2026-12-22. No forma parte del modelo operativo vigente y no debe recrearse ni reactivarse. Los documentos RAW/Outbox previos se conservan únicamente como historial; la prueba de regresión propuesta en PR #1892 aún no está integrada.
>
> **TPV / saldo Bookings:** el código integrado por PR #1891 consulta saldos pendientes y registra la liquidación presencial contra el pedido Wix Bookings original, sin crear pedido POS independiente. La operación exige caja abierta, confirmación explícita, `paymentIntentId` idempotente y resultado verificable. Una intención sin resultado confirmado bloquea el cierre Z conforme a PR #1885. La proyección de depósito parcial de PR #1883 conserva el pedido original y marca F2 como exenta; no equivale a aceptación del ciclo nativo F2.
>
> La autoridad de estado y aceptación es [STATE-NOW](STATE-NOW.md). El contrato de flujo TPV se detalla en [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md). Ningún merge o CI offline sustituye verificación Wix Runtime.

# Canon de arquitectura

> **Addendum operativo vigente 2026-12-24:** no utilizar Wix CLI Preview ni fallback automatizado. El smoke público es anónimo y read-only. El workflow TPV autenticado se ejecuta manualmente contra Test Site `?rc=test-site` y queda fijado a read-only por PR #1655; no ofrece modo de escritura. CMS propio está exclusivamente LIVE y comparte datos con Published; Wix Apps también pueden producir efectos externos. El workflow de escritura de Bookings está deshabilitado fail-closed por PR #1663; no se reactiva hasta demostrar aislamiento/contención y Payments TEST efectivo. Runtime y read-back siguen siendo evidencia obligatoria.

**Vigencia:** 2026-12-06 (arquitectura e invariantes). Las reglas operativas y de QA se centralizan en [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) y [QA-TESTING-POLICY](QA-TESTING-POLICY.md).  
**Estado:** ACTIVE.  

## Directriz de oro — sitio del proyecto

`https://www.marianmadrid.es` (Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`) es el único sitio del proyecto y el destino de operación profesional previsto; el estado efectivo del tenant se registra en STATE-NOW. En la consulta Wix del 2026-12-24 figura `Draft`; el último smoke público anónimo/read-only documentado (2026-12-11, run `48867793483`) devolvió HTTP 404 en `/` sin contenedores Wix. La causa exacta del 404 y la asignación efectiva del dominio al sitio no están verificadas. No afirmar que la URL pública responde hasta disponer de un smoke satisfactorio. El estado `Draft` no demuestra si el sitio fue publicado alguna vez. Wix exige publicar al menos una vez antes de crear un Test Site; `?rc=test-site` queda condicionado a esa precondición. No confundir Test Site con Editor Preview normal. La revisión publicada y Test Site comparten una única base CMS: las escrituras de ambas versiones afectan a los mismos datos. Solo se ejecutan los Scheduled Jobs de la revisión publicada. Antes de la primera publicación hay que aislar los efectos de los crons y eventos backend. La política operativa vigente prohíbe Wix CLI Preview; el workflow TPV Test Site es manual y read-only. El workflow Bookings write está deshabilitado fail-closed. No se habilita E2E write en el Test Site compartido. Cualquier futura escritura requiere un entorno no productivo aislado o contención demostrada de los datos LIVE y efectos Wix App, Payments TEST efectivo, guards de notificaciones/automatizaciones y autorización específica del propietario. El objetivo de negocio es actividad profesional real. Que la última lectura tenant indique Draft no convierte el sitio en un sandbox aislado ni acredita que esté publicado. Las pruebas deben usar la misma lógica de dominio que la operación y aislar únicamente los efectos externos irreversibles o no autorizados; los controles de autenticación, integridad, idempotencia, seguridad y trazabilidad permanecen vigentes.

El estado operativo se consulta en [STATE-NOW](STATE-NOW.md); los gates en [RELEASE-READINESS](RELEASE-READINESS.md); el contrato TPV en [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md). La guía consultiva IA está en [AI-ENTRYPOINT](AI-ENTRYPOINT.md).

## Fuentes de verdad y autoridad

- El propietario define objetivos, requisitos funcionales, prioridades, criterios de aceptación y autorizaciones. Sus instrucciones explícitas posteriores prevalecen sobre decisiones anteriores del proyecto.
- La documentación oficial vigente de Wix gobierna los contratos y límites de Wix APIs, SDK, Velo, permisos, eventos y Runtime. La documentación oficial de cada proveedor gobierna sus propias integraciones.
- Wix Apps es autoridad de sus dominios nativos: Bookings, catálogo/inventario, eCommerce, Payments e Invoices según aplicaciones y contratos instalados.
- Wix CMS es SSOT transaccional de las entidades propias del proyecto y sus proyecciones; no sustituye a Wix Apps nativas.
- Git es SSOT del código versionado; no demuestra qué revisión está instalada en Wix.
- SharePoint es custodia documental/evidencia; no gobierna transacciones ni modifica capas operativas.

Ante contradicciones, separar autoridad de negocio, contrato técnico, implementación y comportamiento observado. Registrar evidencia y resolver antes de cambiar código/datos.


## Directriz clave — cero bloqueos silenciosos

**Regla obligatoria para todas las capas y todos los flujos:** ningún writer, webhook, WebMethod, job, proceso de recuperación ni validación puede detener, omitir, descartar o dejar una operación sin persistir de forma silenciosa.

1. Todo rechazo o salida anticipada debe producir un resultado explícito, estructurado y observable. Como mínimo: `code` estable, operación/flujo, condición que falló, campo o dependencia afectada, causa técnica disponible, severidad, `traceId` y corrección/requisito para continuar. Incluir `transactionId` y claves de correlación cuando existan; nunca inventarlos.
2. Cuando el dato recibido sea válido pero esté en una representación admitida no canónica, aplicar una función de normalización determinista, pura y documentada antes de validar/persistir. La normalización debe preservar el significado y no descartar información relevante.
3. Cuando falten datos obligatorios, haya ambigüedad, contradicción o un valor inválido, no inventar defaults ni convertirlo silenciosamente a `0`, `null`, `false`, cadena vacía, estado alternativo o éxito. Devolver error accionable y generar log estructurado con contexto seguro.
4. Si el flujo puede continuar de forma segura sin el paso secundario, persistir el resultado principal y marcar explícitamente `PARTIAL` / `PENDING_RECOVERY`, con claim/outbox o mecanismo de recuperación trazable. Nunca devolver `SUCCESS` si la persistencia o proyección esperada no se completó.
5. Los logs deben usar el generador canónico de errores/eventos, con redacción de secretos y PII. No duplicar mensajes ad hoc ni registrar payloads sensibles. El log no sustituye al error devuelto al consumidor ni al registro transaccional requerido.
6. Los errores de proveedor, Wix Data, permisos, configuración, esquema, concurrencia, idempotencia y timeout incierto se distinguen; no convertir un fallo de lectura en ausencia, un fallo de insert en éxito, ni una respuesta inválida en colección vacía.
7. Cada condición de bloqueo/early return debe tener prueba positiva y negativa que demuestre: código estable, log emitido, datos no perdidos, ausencia de mutación indebida y posibilidad de recuperación cuando corresponda.
8. La observabilidad debe permitir calcular por flujo: datos recibidos, datos esperados aplicables, datos normalizados, datos rechazados con causa, datos persistidos, datos conciliados y pendientes de recuperación. Los rechazos no se excluyen del denominador para maquillar el 100 %.

**Norma de oro de ejecución:** ante un obstáculo concreto, el asistente pausa una sola vez, comunica causa/efecto/alcance y alternativa; tras confirmación del propietario, continúa por una vía compatible. No repite el bloqueo ni abandona la tarea. Los efectos prohibidos se sustituyen por simulación/adaptador/aislamiento.\n\n**Distinción esencial:** normalizar no significa reparar silenciosamente datos incorrectos. Normalizar es convertir representaciones equivalentes permitidas por el contrato; si el significado o la validez no puede demostrarse, se rechaza con error detallado. Los bloqueos justificados pueden existir, pero nunca ser silenciosos ni genéricos.

**Criterio de aceptación:** cero bloqueos silenciosos; 100 % de salidas bloqueantes/anticipadas con error accionable y log correlacionado; 100 % de datos aplicables contabilizados como persistidos, rechazados con causa o pendientes explícitos, sin pérdidas ni ocultación.

## Datos sensibles y pruebas

- No almacenar datos personales de contacto en texto plano en este repositorio público, documentación, fixtures versionados, capturas, logs o artefactos.
- La identidad autorizada de cliente QA y el procedimiento de custodia se definen en [QA-TESTING-POLICY](QA-TESTING-POLICY.md). Los valores de email y teléfono se guardan únicamente en secretos de entorno; este canon no reproduce sus valores.
- Para flujos que requieren cliente identificado, no sustituir la identidad autorizada por contactos de clientas, terceros o clientes ficticios alternativos.
- Minimizar PII en logs y evidencias: utilizar IDs de fixture, `testRunId`, `traceId` y referencias correlacionadas; no volcar payloads completos.
- Los registros de prueba deben identificarse como tales y conservar la trazabilidad estructurada definida por la política QA.


## Capas y responsabilidades

- **Capa 0 — fundación transversal:** configuración, seguridad, validación, normalización, errores, acceso a datos, logging, utilidades compartidas y primitivas de persistencia.
- **Capa 1 — reservas:** Wix Bookings V2 gobierna servicios, disponibilidad, reservas, profesionales/recursos y estado nativo. CMS propio conserva correlaciones, datos complementarios y proyecciones reconciliables.
- **Capa 2 — operación económica y laboral:** TPV, checkout, pagos, movimientos de caja, cierres, contabilidad, fiscalidad y jornada laboral.
- **Capa 3 — auditoría y trazabilidad observacional:** auditoría, reconciliación visible, preparación y entrega controlada de evidencias. No gobierna, modifica ni reescribe las capas 1 y 2.

## Invariantes

1. Un único código y contrato de dominio para desarrollo, pruebas y producción. Fixtures y adaptadores simulados sustituyen dependencias externas, no la lógica de negocio.
2. No usar interruptores globales que bloqueen writers por entorno. Cada operación valida precondiciones concretas. Se permiten gates estrechos por dominio para efectos externos explícitamente autorizados (p. ej. anotaciones QA), sin habilitar el writer general ni bloquear otras operaciones.
3. Una condición incumplida devuelve error explícito y estable; no se omite validación ni se convierte en éxito parcial silencioso.
4. Wix CMS se escribe mediante DAL, hooks y writers canónicos. Prohibido saltárselos con REST/CMS directo.
5. No se borran registros ni se purga evidencia física. Los controles efímeros solo se retiran lógicamente bajo su contrato y autorización.
6. Los datos operativos/comerciales editables admiten actualización validada. Los ledgers fiscales, contables, laborales, movimientos contabilizados y cierres finalizados conservan evidencia append-only; correcciones mediante nuevos registros/eventos rectificativos trazables.
7. Webhooks, jobs, writers y reintentos son idempotentes y trazables. No asumir transacciones multi-documento de Wix Data; definir recuperación ante fallos parciales.
8. La visibilidad de página TPV es configuración nativa Wix y no sustituye autorización server-side. Los WebMethods TPV v3 usan `Permissions.Anyone` solo como transporte y exigen `requireTpvStaffCollaboratorAccess()` directamente o mediante `resolveTpvContext()`. Para MEMBER, backend compara la identidad Wix activa con el miembro actual y consulta `currentMember.getRoles()`; STAFF se autoriza exclusivamente por el ID configurado en código `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc` (el título visible `STAFF MIEMBROS ROL` es descriptivo; UUID confirmado expresamente por el propietario el 2026-12-24; lectura independiente del tenant pendiente), y PROPIETARIO por el rol existente `ROL MIEMBROS PROPIETARIO`; el rol sistema `Admin` conserva autoridad manager. Para USER, `auth.getTokenInfo()` identifica al usuario Wix, pero no concede autorización por sí solo. `currentMember.getRoles()` debe devolver STAFF (ID exacto), PROPIETARIO o Admin; fallo de consulta o ausencia de rol permitido deniega acceso. Bookings Staff es atribución opcional, no autorización. USER sin Admin no obtiene operaciones manager-only. Cierre Z y migraciones administrativas añaden `requireTpvMarianManager()` (PROPIETARIO/Admin). `getTpvIdentityContext()` solo resuelve identidad/atribución; no autoriza. Wix no propaga roles de página a WebMethods y no se confía en datos del navegador. `wix-members-backend.currentMember.getRoles()` es la API backend Velo que Wix sigue documentando para roles personalizados; la propia documentación indica que hay una versión nueva pero que el uso existente continúa funcionando. No existe equivalente backend de roles en `@wix/members`; el uso queda limitado a lectura de roles y no habilita otros módulos legacy. Runtime MEMBER/USER sigue pendiente.
9. El objetivo del sitio es actividad profesional real; únicamente los registros creados para pruebas son sintéticos y deben identificarse con marcador QA explícito. Cada registro de prueba nuevo debe llevar exclusivamente el marcador `QA-AAAAMMDD-XXXXXXX`, generado/validado por `qaRecordMarker.js` y propagado a conceptos y referencias correlacionadas. Los marcadores históricos `PRUEBA-` siguen siendo reconocibles para lectura; no se usan en nuevas escrituras. La fecha, el entorno y los flags de cliente no clasifican registros.
10. No habilitar cargos/capturas bancarias reales, remisiones AEAT, firma fiscal productiva ni efectos externos no autorizados en pruebas. Las notificaciones Wix solo pueden dirigirse al cliente QA autorizado y después de verificar cada automatización/destinatario; cuando ese control no esté acreditado, neutralizar el efecto o no ejecutar el caso.
11. `transactionId` es obligatorio y estable en los writers de transacciones económicas que lo requieren; usarlo para deduplicación y recuperación. No sustituirlo por secuencia, traceId o sessionId.
12. No modificar, reclasificar ni recalcular históricos para cuadrar resultados. Los registros append-only se corrigen mediante eventos rectificativos trazables; su clasificación depende exclusivamente del marcador explícito `PRUEBA-` o `QA-`.

## TPV y fiscalidad

- `TransaccionesTPV`: intención comercial; no acredita cobro ni movimiento físico.
- Pago verificado: evidencia independiente de Wix Payments/proveedor.
- `MovimientosCaja`: ledger físico canónico.
- `ControlOperativo`: locks, idempotencia técnica y auditoría.
- `CajaActual`: proyección de sesión, no ledger.
- `HistoricoCierresZ` y `LibroAsientosContablesDetalle`: evidencias append-only conforme a su contrato.
- `transactionId` obligatorio en `registrarEventoEconomico()` desde PR #667 y en el writer fiscal manual desde PR #650. La aplicabilidad a cada writer restante se determina mediante la matriz de writers; no imponer una regla ciega a eventos no económicos.
- El hash interno no se denomina hash AEAT. El mapping fiscal requiere contraste con especificación oficial y revisión profesional; no recalcular históricos ni inferir campos normativos.

## Reservas y Capa 3

- Bookings V2 gobierna el estado nativo; `CitasF2` es proyección reconciliable por backend, con trazabilidad e idempotencia.
- Para cada servicio, la duración calculada por Bookings V2 (`schedule.availabilityConstraints.durations`) debe exponer un único valor y coincidir con `ServiciosCatalogo.phase1Duration`; la ausencia, multiplicidad o discrepancia rechaza la resolución del servicio.
- En reserva dual F1 + exposición + F2, `phase2Duration` debe coincidir con la duración del servicio F2 enlazado; se utiliza el mismo profesional/recurso en ambas fases y F2 empieza exactamente en `F1.end + exposiciónDuracion`.
- F1 y F2 son una unidad lógica indivisible: `pairToken` debe resolver exactamente una F1 y una F2. La reprogramación individual rechaza cualquier fase dual; la reprogramación custom valida y opera ambas fases con Bookings Writer V2, locks y journal. La cancelación nativa de una fase cancela la pareja.
- Configuración Wix verificada 2026-12-23: política `bac104b4-3723-4217-a2ef-e6a9d3fe500e` asignada a 24 F1 + 24 F2; reprogramación nativa deshabilitada, cancelación preservada con ventana de 24h. Los 24 F2 están `hidden=true` y `onlineBooking.enabled=false`; los 24 F1 siguen `onlineBooking.enabled=true`. Read-back 48/48 PASS.
- El flujo custom usa `ignoreReschedulePolicy:true` solo después de comprobar en backend la ventana 24h y revalidar disponibilidad exacta; nunca usa `skipAvailabilityValidation`. Wix Editor no ofrece Bookings Validation service plugin (N/A), por lo que la política nativa es la barrera contra acciones individuales del cliente. Runtime de la creación F2 con `onlineBooking.enabled=false`, reschedule dual y cancelación de pareja aún pendiente.
- Capa 3 prepara paquetes minimizados y verificables. El transporte real exige tenant, permisos y aceptación específicos.

## Custodia documental SharePoint

- La biblioteca documental de cumplimiento es `MarianMadrid_RegistroFiscal` en el sitio `Marian Madrid - Archivo de Cumplimiento`; conservar el histórico y no crear bibliotecas paralelas.
- El significado del repositorio, integridad, responsabilidades y separación fuente/derivados lo gobierna [ADR-2026-12-11-RAW-SOURCE-REPOSITORY](architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md); el plan operativo está en [RAW-SOURCE-REPOSITORY-ACTION-PLAN](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md).
- La referencia física de estructura, metadatos condicionales y capacidades es [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- El ADR `ADR-2026-10-04-001-Metadatos-Condicionales.md` es antecedente limitado a columnas opcionales/metadatos por tipo; no define la naturaleza del dato ni autoriza transformaciones.
- La integración documental es unidireccional Wix SSOT → Graph → SharePoint; nunca hay write-back a Wix. Los dominios de negocio no exportan payloads hasta aprobar DTOs específicos; el worker actual emite solo metadatos opacos. QA exporta manualmente únicamente anotaciones sintéticas allowlisted desde `QAE2ESimulaciones`.
- Ingesta, validadores, creación de carpetas, Purview y DLP no se consideran implementados hasta evidencia de ejecución.
- SharePoint es custodia documental; no certifica Veri*Factu, no acredita remisión AEAT ni sustituye los sistemas fuente.

## Evidencia

Separar validación estática, unitaria, integración simulada, Wix Preview, Wix Runtime y producción. No extrapolar PASS entre niveles. Cada evidencia identifica commit, entorno, alcance y resultado. Ver [STATE-NOW](STATE-NOW.md) y [RELEASE-READINESS](RELEASE-READINESS.md).


## Decisión vigente — registro fuente atómico (2026-12-11)

- La biblioteca `MarianMadrid_RegistroFiscal` conserva eventos fuente atómicos y documentos originales, sin interpretación contable/fiscal por la aplicación.
- El gestor/contable trabaja directamente sobre las fuentes; los libros, asientos, clasificaciones, conciliaciones e informes se guardan como derivados separados.
- Wix Apps/CMS sigue siendo SSOT de sus dominios. SharePoint es custodia externa, no sistema transaccional ni canal de retorno a Wix.
- Las correcciones son nuevos eventos/documentos relacionados; nunca se modifica o sustituye el original. Power Automate solo puede validar recepción, avisar y mantener estados auxiliares.
- Aplicar minimización, lectura de gestor sobre fuentes, escritura solo en derivados y permisos mínimos de la aplicación. SharePoint no se presume inmutable: versionado, retención, auditoría y protección contra borrado requieren verificación tenant.
- Contrato y gates: [ADR raw-source](architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md) y [Plan de acción](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md).
