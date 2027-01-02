# Canon de arquitectura

> **Vigencia:** arquitectura e invariantes estables. Las instrucciones operativas, el estado del tenant, la disponibilidad de workflows y la aceptación se consultan en [STATE-NOW](STATE-NOW.md), [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) y [QA-TESTING-POLICY](QA-TESTING-POLICY.md). No usar este documento para inferir estados actuales de Wix.

**Estado:** ACTIVE.  

## Directriz de oro — sitio y entornos

`https://www.marianmadrid.es` (Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`) es el sitio del proyecto sobre Wix Editor clásico + Velo. Su estado de publicación y configuración efectiva son datos volátiles: consultar [STATE-NOW](STATE-NOW.md) y obtener una lectura actual del tenant antes de operar. Este canon no declara si el sitio está Published/Draft ni si una revisión concreta de GitHub está sincronizada con Wix.

Wix Test Site `?rc=test-site` comparte la base CMS LIVE con Published; no constituye un sandbox de datos. No ejecutar escrituras o borrados de datos compartidos como si fueran aislados. En entornos realmente aislados de desarrollo/CI/fixtures se permiten mutaciones de código y datos sintéticos dentro del alcance autorizado. Las pruebas deben utilizar la misma lógica de dominio que la operación y aislar solo dependencias y efectos externos reales no autorizados.

La existencia de un workflow, una URL de Preview/Test Site o un modo TEST declarado no demuestra aislamiento efectivo, permisos, configuración de pagos, contención de automatizaciones ni comportamiento Runtime. Antes de cada operación externa, comprobar entorno, identidad, permisos, destino y efectos secundarios. GitHub no demuestra publicación ni sincronización en Wix.

El estado operativo se consulta en [STATE-NOW](STATE-NOW.md); los gates en [RELEASE-READINESS](RELEASE-READINESS.md); el contrato TPV en [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md); la política de pruebas en [QA-TESTING-POLICY](QA-TESTING-POLICY.md).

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
- La clasificación de una operación nueva como PRUEBA corresponde al operador humano. No se generan ni exigen marcadores, ni se prefijan automáticamente conceptos o referencias. La anotación descriptiva es libre y opcional; los prefijos históricos `PRUEBA-`/`QA-` solo se leen para conciliación histórica.


## Capas y responsabilidades

- **Capa 0 — fundación transversal:** configuración, seguridad, validación, normalización, errores, acceso a datos, logging, utilidades compartidas y primitivas de persistencia.
- **Capa 1 — reservas:** Wix Bookings V2 gobierna servicios, disponibilidad, reservas, profesionales/recursos y estado nativo. CMS propio conserva correlaciones, datos complementarios y proyecciones reconciliables.
- **Capa 2 — operación económica y laboral:** TPV, checkout, pagos, movimientos de caja, cierres, contabilidad, fiscalidad y jornada laboral.
- **Capa 3 — auditoría y trazabilidad observacional:** auditoría, reconciliación visible, preparación y entrega controlada de evidencias. No gobierna, modifica ni reescribe las capas 1 y 2.

## Invariantes

1. Un único código y contrato de dominio para desarrollo, pruebas y producción. Fixtures y adaptadores simulados sustituyen dependencias externas, no la lógica de negocio.
2. No usar gates globales para lógica interna ni para bloquear operaciones de negocio no relacionadas. Los writers externos (SharePoint/Graph, AEAT, notificaciones y automatizaciones) conservan gates explícitos fail-closed y solo se habilitan con autorización y preflight específico. No existe writer CMS de anotaciones QA: el generador de marcadores, la colección `QAE2ESimulaciones` y su writer están retirados.
3. Una condición incumplida devuelve error explícito y estable; no se omite validación ni se convierte en éxito parcial silencioso.
4. Wix CMS se escribe mediante DAL, hooks y writers canónicos. Prohibido saltárselos con REST/CMS directo.
5. No se borran registros ni se purga evidencia física. Los controles efímeros solo se retiran lógicamente bajo su contrato y autorización.
6. Los datos operativos/comerciales editables admiten actualización validada. Los ledgers fiscales, contables, laborales, movimientos contabilizados y cierres finalizados conservan evidencia append-only; correcciones mediante nuevos registros/eventos rectificativos trazables.
7. Webhooks, jobs, writers y reintentos son idempotentes y trazables. No asumir transacciones multi-documento de Wix Data; definir recuperación ante fallos parciales.
8. La visibilidad de página TPV es configuración nativa Wix y no sustituye autorización server-side. Los WebMethods TPV v3 usan `Permissions.Anyone` solo como transporte y exigen `requireTpvStaffCollaboratorAccess()` directamente o mediante `resolveTpvContext()`. MEMBER requiere coincidencia exacta entre subject del token y miembro actual, más rol Wix validado en backend mediante `currentMember.getRoles()`: STAFF por el ID inmutable `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc`; PROPIETARIO por el ID inmutable `3a929562-bc31-46ac-8799-6daec4be5db2`, que resuelve a `ADMIN`; y Admin de sistema para gerencia. Los títulos sin `_id` coincidente no autorizan. USER se identifica con `auth.getTokenInfo()` y se autoriza solo si es el desarrollador allowlisted para el Site ID exacto o si coincide exactamente con un Bookings Staff por `wixUserId`, recurso y rol website explícito del mapa `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID`, sin depender de `identityStatus`. No se aplica `currentMember.getRoles()` a tokens USER. El resolver aplica prioridad `ADMIN > PROPIETARIO > STAFF` para que un rol STAFF no oculte autoridad manager. Fallo de consulta o ausencia de rol permitido deniega acceso. Para MEMBER, Bookings Staff es atribución opcional; para USER, el mapping exacto descrito forma parte de la autorización. `getTpvIdentityContext()` solo resuelve identidad/atribución; no autoriza. Wix no propaga roles de página a WebMethods y no se confía en datos del navegador. Runtime MEMBER/USER sigue pendiente.
9. La identificación de operaciones de prueba nuevas corresponde al operador humano. No se generan ni exigen marcadores y no se prefijan automáticamente conceptos o referencias. La anotación humana es opcional y utiliza campos descriptivos ordinarios. Los prefijos `PRUEBA-` y `QA-` se reconocen solo para lectura/conciliación histórica; no se modifican ni reclasifican históricos.
10. No habilitar cargos/capturas bancarias reales, remisiones AEAT, firma fiscal productiva ni efectos externos no autorizados en pruebas. Las notificaciones Wix solo pueden dirigirse al cliente QA autorizado y después de verificar cada automatización/destinatario; cuando ese control no esté acreditado, neutralizar el efecto o no ejecutar el caso.
11. `transactionId` es obligatorio y estable en los writers de transacciones económicas que lo requieren; usarlo para deduplicación y recuperación. No sustituirlo por secuencia, traceId o sessionId.
12. No modificar, reclasificar ni recalcular históricos para cuadrar resultados. Los registros append-only se corrigen mediante eventos rectificativos trazables. La clasificación histórica puede reconocer anotaciones explícitas preexistentes; no se infiere ni se impone marcador a nuevas operaciones.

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
- Configuración Wix revalidada 2027-01-02: política `bac104b4-3723-4217-a2ef-e6a9d3fe500e` conservada según lectura previa; 24/24 F2 `hidden=true`, `payment.rateType=NO_FEE`, `payment.options.online=false` y CMS `clientHidden=true`; F1 visible. Wix devuelve `onlineBooking.enabled=true` también para F2, pero el campo `hidden` los oculta de páginas/widgets de Bookings y los métodos públicos backend rechazan `clientHidden`. No interpretar `onlineBooking.enabled` aislado como exposición. La creación F2, cancelación de pareja y reprogramación dual siguen pendientes de E2E Runtime.
- El flujo custom usa `ignoreReschedulePolicy:true` solo después de comprobar en backend la ventana 24h y revalidar disponibilidad exacta; nunca usa `skipAvailabilityValidation`. Wix Editor no ofrece Bookings Validation service plugin (N/A), por lo que la política nativa es la barrera contra acciones individuales del cliente. Runtime de creación F2 (con `hidden=true`, `NO_FEE` y pago online desactivado), reprogramación dual y cancelación de pareja aún pendiente.
- Capa 3 prepara paquetes minimizados y verificables. El transporte real exige tenant, permisos y aceptación específicos.

## Custodia documental SharePoint

- La biblioteca documental de cumplimiento es `MarianMadrid_RegistroFiscal` en el sitio `Marian Madrid - Archivo de Cumplimiento`; conservar el histórico y no crear bibliotecas paralelas.
- El significado del repositorio, integridad, responsabilidades y separación fuente/derivados lo gobierna [ADR-2026-12-11-RAW-SOURCE-REPOSITORY](architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md); el plan operativo está en [RAW-SOURCE-REPOSITORY-ACTION-PLAN](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md).
- La referencia física de estructura, metadatos condicionales y capacidades es [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- El ADR `ADR-2026-10-04-001-Metadatos-Condicionales.md` es antecedente limitado a columnas opcionales/metadatos por tipo; no define la naturaleza del dato ni autoriza transformaciones.
- La integración documental prevista es unidireccional Wix SSOT → Graph → SharePoint; nunca hay write-back a Wix. Los dominios de negocio no exportan payloads hasta aprobar DTOs específicos. Los writers app-only Wix y de trazabilidad permanecen deshabilitados; la anotación delegada manual del operador es un canal distinto. No existe exportación QA desde `QAE2ESimulaciones`, ni debe recrearse.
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
