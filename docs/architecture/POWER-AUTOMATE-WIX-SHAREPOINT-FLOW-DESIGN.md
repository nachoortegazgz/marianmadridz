> **RECTIFICACIÓN VIGENTE 2026-12-13:** Wix backend/Graph es el único escritor de archivos y paquetes RAW. Power Automate no crea ni modifica archivos RAW, no invoca Wix/Graph por HTTP y queda limitado a lectura, validación de metadatos, conciliación de evidencias ya depositadas y alertas. Esta decisión sustituye cualquier párrafo, diagrama, tabla o paso posterior de este documento que asigne a Power Automate la creación de archivos, la reserva del EventKey de negocio o la escritura de metadatos sobre archivos RAW. La antigua alternativa de sitio QA externo/biblioteca `Documents` está revocada.  usar exclusivamente `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal`. Cualquier referencia posterior a sitio QA externo, biblioteca `Documents` o 403 de perfiles como bloqueo actual queda supersedida. El propietario confirmó conexiones autenticadas de Power Automate Management, Power Platform Admin V2 y SharePoint, y reconexión/aumento de permisos de ambos perfiles SharePoint. Los flujos siguen sin despliegue acreditado. No recrear conexiones ni activar flujos sin inventario. Ver [STATE-NOW](../STATE-NOW.md) y [auditoría documental](../audits/2026-12-13-DOCUMENTATION-RECONCILIATION.md).

---

# Diseño de flujos Power Automate — Wix → SharePoint raw-source

**Corte del diseño técnico:** 2026-12-12. **Revalidación de conexiones:** 2026-12-13.  
**Estado:** diseño técnico versionado; no desplegado ni configurado en el tenant.  
**Autoridad:** [ADR raw-source](ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md), [contratos de eventos](RAW-SOURCE-EVENT-CONTRACTS.md), [plan de acción](RAW-SOURCE-REPOSITORY-ACTION-PLAN.md).  
**Objetivo:** transportar automáticamente copias fieles de eventos y documentos de Wix a SharePoint, con evidencia de idempotencia e integridad, sin retorno ni escrituras operativas en Wix.

**Estado de conectores actualizado 2026-12-13:** el propietario confirma que Power Automate Management, Power Platform para administradores V2 y SharePoint aparecen conectados y autenticados en la interfaz Microsoft. Esta confirmación corrige cualquier inferencia de que las conexiones no existan. Sin embargo, las acciones administrativas no están expuestas en el catálogo invocable de esta conversación, por lo que no se ha podido ejecutar `List Flows as Admin (V2)` ni `Get Flow as Admin`. PA-01..PA-05 continúan como diseño hasta inspeccionar el entorno, las definiciones y las referencias de conexión; no se afirma creación, configuración, ejecución ni prueba de ningún flujo. Véase [confirmación de conexiones Power Automate](../audits/2026-12-13-POWER-AUTOMATE-CONNECTION-STATUS.md) y [preflight anterior](../audits/2026-12-12-SESSION-PREFLIGHT-M365-REPO.md).

## 1. Decisión de arquitectura

Power Automate será **orquestador de recepción, validación de transporte, custodia, reintentos, conciliación y alertas**. No será el productor de hechos ni el sistema de registro. Wix conserva la autoridad sobre los datos y documentos originales. SharePoint recibe copias append-only; no se escribe de vuelta en Wix.

No se reutiliza la función de exportación trimestral C3 ni su agregador fiscal para el canal raw. La PR Draft #1233 añade funciones de transporte RAW dedicadas dentro de `sharePointGraph.js`; comparten el módulo contenedor, pero no el contrato ni las funciones C3.

**Decisión cerrada 2026-12-13:** Wix backend → Microsoft Graph → SharePoint es el único camino de escritura RAW. Power Automate solo consume evidencias ya escritas. No existe alternativa de writer Power Automate en este proyecto.

### Camino lógico

```text
Wix (event handlers / fuentes nativas)
  └─ Capturador raw + outbox técnico (Wix)
       ├─ envelope versionado, payload fiel, IDs fuente
       ├─ SHA-256 de bytes y clave de idempotencia
       └─ estado PENDING / SENT / ACK / RETRY / DEAD_LETTER
            ↓ HTTPS autenticado
       Gateway de integración (recomendado: Azure Function / API Management)
            ├─ valida identidad, firma, timestamp, replay y tamaño
            ├─ valida esquema/versión y límites de datos
            └─ invoca endpoint Power Automate con token Entra
                 ↓
       Power Automate — solución MM_RawSource_Integration
            ├─ reserva EventKey único
            ├─ crea archivo sin sobrescritura
            ├─ escribe metadatos técnicos permitidos
            ├─ lee de vuelta y compara SHA-256
            └─ ACK / error / alerta (sin mutar el hecho fuente)
                 ↓
       SharePoint MarianMadrid_RegistroFiscal
            ├─ biblioteca de copias fuente
            └─ lista técnica de entregas / idempotencia
```

**Alternativa solo si se valida técnicamente:** Wix obtiene token de aplicación Entra y llama directamente al HTTP request trigger configurado para aceptar exclusivamente el service principal Wix. Microsoft documenta el modo “Specific users in my tenant” con object IDs de service principals. Antes de adoptarlo hay que demostrar que el token para la audiencia del servicio Flow se puede obtener desde el runtime Wix con la credencial y permisos correctos. No usar el modo heredado “Anyone” como solución productiva. Si no se puede demostrar el token/audiencia, mantener el gateway como frontera.

La acción SharePoint “Send an HTTP request” no es necesaria para el CRUD normal de listas y bibliotecas. Usar el conector SharePoint estándar y reservar REST para requisitos no cubiertos por acciones estándar.

## 2. Solución y flujos

Crear una solución Power Platform **`MM_RawSource_Integration`** en un entorno Development/QA, con publisher propio, versión semántica y connection references. Mantener Dev, QA y Prod separados; no desplegar en Prod hasta aceptar QA.

| ID | Flujo | Disparador | Responsabilidad | Resultado |
|---|---|---|---|---|
| PA-01 | `MM-Raw-Receipt-Check` | SharePoint: archivo creado (solo propiedades) | Leer metadatos y comprobar presencia de campos de entrega; no crea ni modifica archivo | Alerta de validación o confirmación observacional |
| PA-02 | `MM-Raw-Reconcile` | Recurrence QA, inicialmente manual | Conciliar únicamente metadatos/evidencias ya depositados en SharePoint; sin llamadas HTTP a Wix/Graph | Informe de discrepancias; no reintenta escrituras |
| PA-03 | `MM-Raw-Document-Review` | Child flow desde PA-01 o trigger acotado | Revisar tipo, tamaño y metadatos de referencia; conservar bytes sin alteración | Alerta/documento pendiente de revisión |
| PA-04 | `MM-Raw-DeadLetter-Alert` | Trigger sobre registro técnico de error escrito por el productor | Notificar error ya registrado, sin reescribir RAW ni alterar outbox Wix | Incidencia/alerta técnica |
| PA-05 | `MM-Raw-Health` | Recurrence QA | Detectar antigüedad, conteos y señales de error disponibles en SharePoint | Alerta técnica a canal interno aprobado |

PA-03/04 pueden ser child flows dentro de la misma solución. No duplicar la lógica de escritura de archivos en múltiples flujos.

## 3. Contrato de entrada

El trigger recibe el envelope v1 definido en [RAW-SOURCE-EVENT-CONTRACTS](RAW-SOURCE-EVENT-CONTRACTS.md) y validado por `src/backend/rawSource/rawEnvelope.js`.

**Núcleo obligatorio del envelope v1:**
- `schemaVersion` (constante `1.0.0`, generada por el builder).
- `eventId`, `sourceDomain`, `occurredAt`, `sourceSystem`, `rawPayload`.

**Metadatos opcionales, solo cuando la fuente los proporciona:** `eventType`, `sourceRecordId`, `sourceCollection`, `sourceRevision`, `recordedAt`, `exportedAt`, `timeZone`, `payloadContentType`, `sourceDocument`, `relatedEventIds`, `correlationId`, `integrationId` y `deliveryEventId`. No exigir ni inventar `eventType`, `sourceRecordId`, `exportedAt` o `deliveryEventId` si la fuente no los entrega.

El writer de la PR #1233 requiere además `environment=synthetic-qa` como contexto de transporte/outbox para esta primera instalación. Ese gate no convierte `environment` en uno de los seis campos obligatorios del núcleo v1. El transporte productivo permanece bloqueado.

- `rawPayload` conserva la estructura, valores, tipos, ausentes/null y precisión fuente. No recalcular importes ni transformar estados.
- Para documentos, `sourceDocument` es opcional; la referencia debe resolver a los bytes originales y el hash se calcula sobre esos bytes, no sobre un PDF regenerado.
- La identidad de entrega es `sourceSystem + sourceDomain + eventId + sourceRevision` (revisión vacía si la fuente no la proporciona). No usar solo timestamp ni `deliveryEventId` como identidad de negocio.
- Rechazar ambiente distinto de `synthetic-qa` en la primera instalación. Rechazar esquema desconocido, payload excesivo y tipos no permitidos.

No colocar secretos, tokens ni credenciales dentro del envelope. El payload debe aplicar la política de minimización aprobada; no registrar datos personales en acciones de diagnóstico.

## 4. Secuencia detallada PA-01

1. **Trigger HTTP:** restringido a identidad Entra autenticada, preferentemente service principal concreto. Nunca “Anyone” para producción. Configurar Secure Inputs/Outputs en trigger y acciones que contengan payload personal o documento.
2. **Validación inicial:** método, content-type, tamaño, ambiente QA, versión de esquema, campos requeridos, timestamp tolerado y límites anti-replay.
3. **Idempotencia:** calcular/recibir `EventKey` determinista. Crear una reserva en lista técnica con columna `EventKey` única e indexada. La unicidad en SharePoint es la defensa ante concurrencia; una consulta previa por sí sola no evita carreras. Si ya existe, recuperar su estado y verificar el archivo/hash existente; nunca reemplazarlo.
4. **Archivo:** construir ruta determinista con dominio/fecha/ID técnico sanitizado. Crear archivo con acción que falle si el nombre ya existe. No usar “Create or overwrite”. No interpolar nombres de cliente ni datos personales en rutas.
5. **Metadatos:** registrar solo columnas aprobadas: EventKey, sourceDomain, eventType, sourceRecordId, sourceRevision, occurredAt, exportedAt, schemaVersion, SHA-256, estado, correlationId, environment. La lista/columnas reales deben inspeccionarse y aprobarse antes de configurar.
6. **Read-back:** recuperar bytes/contenido del archivo recién creado y recalcular SHA-256 con una implementación probada. Comparar hash y tamaño con el origen. Si no hay forma nativa fiable de calcular SHA-256 en Power Automate, hacerlo en el gateway/Azure Function y verificar la respuesta de lectura; no sustituir SHA-256 por ETag/QuickXorHash.
7. **ACK:** solo tras confirmar archivo, metadatos y hash. Responder al gateway con EventKey, SharePoint item/file ID, hash remoto, estado y fecha.
8. **Error:** scopes `TRY`, `CATCH`, `FINALLY`; capturar código HTTP, acción, correlationId y clase de error, sin volcar payload/secretos. Mantener estado pendiente/reintentable o DEAD_LETTER. No marcar ACK si el resultado es incierto.

## 5. PA-02: conciliación y recuperación

- Recurrence solo en QA, inicialmente deshabilitada hasta completar configuración y pruebas manuales.
- Consultar únicamente la evidencia de transporte ya depositada en SharePoint; PA no llama a endpoints Wix/Graph ni lee/actualiza colecciones CMS.
- Para cada EventKey pendiente/expirado, consultar la lista técnica SharePoint y el archivo.
- Si existe ACK y hash coincide, reconciliar estado de transporte.
- Si falta un archivo esperado, notificar la discrepancia al responsable; el reintento lo ejecuta el productor Wix según su propio protocolo.
- Si hay evidencia de reserva sin archivo, abrir incidencia; no recrear ni modificar desde Power Automate.
- Si existe archivo con hash distinto, bloquear y escalar: nunca sobrescribir.
- Si el resultado de una llamada fue timeout incierto, hacer GET/read-back antes de reintentar.
- Lotes paginados, topes y backoff; no procesar toda la biblioteca en un único bucle.

## 6. Seguridad, conexiones y configuración

### Connection references
- SharePoint: conexión de identidad de servicio dedicada y limitada a la biblioteca/lista QA; no usar la conexión personal de un empleado para producción.
- Gateway: conexión HTTP/Entra específica, con audiencia y principal permitidos explícitos.
- Alertas: destino interno de operaciones aprobado; no enviar datos fuente en correo/Teams.
- No conectar el flujo a Wix mediante usuario/contraseña ni secretos embebidos.

### Variables de entorno (no secretas)
- `MM_SP_SITE_URL`
- `MM_SP_LIBRARY_ID`
- `MM_SP_DELIVERY_LIST_ID`
- `MM_GATEWAY_BASE_URL`
- `MM_ALLOWED_ENVIRONMENT` = `synthetic-qa`
- `MM_SCHEMA_VERSION_MIN`
- `MM_MAX_PAYLOAD_BYTES`
- `MM_RETRY_MAX_ATTEMPTS`
- `MM_ALERT_DESTINATION`

Los valores concretos se cargarán solo tras validar entorno QA, IDs y ACL. No se han configurado.

### Secretos
Credenciales del gateway y certificados/secretos Entra en Key Vault o mecanismo aprobado; nunca en variables de texto ni JSON de flujo. Secure Inputs/Outputs en acciones sensibles. Rotación documentada. No registrar bearer tokens ni URL con SAS.

### Permisos
- Aplicar mínimo privilegio y aislamiento QA por biblioteca/carpeta/lista.
- El principal de Wix solo entrega al endpoint autorizado; no recibe permiso de lectura/escritura general del sitio.
- La conexión de SharePoint solo puede crear/leer copias y gestionar la lista técnica QA; no editar ni borrar originales.
- No conceder acceso a datos laborales hasta separar ACL.
- Confirmar ACL efectiva, herencia, acceso externo, retención, versionado, DLP y Records Management antes de datos reales.

## 7. Errores, límites y operación

- TRY/CATCH/FINALLY con scopes y “Configure run after”.
- Retry exponencial para 408, 429 y 5xx; respetar Retry-After si la acción lo expone. No reintentar errores 4xx de validación sin corregir la causa.
- Idempotencia obligatoria antes de cualquier reintento.
- Alertas con IDs técnicos, acción fallida y clasificación; nunca payload sensible.
- Registrar cada intento, estado y timestamps en lista técnica append-only. No confundir historial de ejecución de Power Automate con registro de custodia.
- Control de concurrencia: diseñar primero unicidad en destino. Si se configura serialización, probar volumen/cola y documentar que el ajuste del trigger puede ser irreversible sin recrearlo.
- Respetar límites de tamaño y paginación de conectores. Para documentos grandes, evaluar carga por Graph/gateway en lugar de forzar contenido binario por el conector.
- Retención y expiración de logs deben revisarse con privacidad/gestoría; no borrar evidencia fuente por automatización.

## 8. Plantillas y patrones de referencia estudiados

No se encontró una plantilla estándar de Microsoft que cubra este caso de extremo a extremo (Wix events + raw archive + idempotency + SHA-256 + read-back + ACL QA). No importar una plantilla genérica como si fuese el flujo terminado. Reutilizar patrones documentados:
- HTTP request trigger autenticado para recepción backend.
- SharePoint connector “Create file” / “Get file content” y acciones de lista para metadatos/ledger.
- Scheduled cloud flow para conciliación.
- Child flows y scopes para reutilizar errores/alertas.
- Solution-aware cloud flows, connection references y environment variables para ALM.
- Trigger conditions/filtros para reducir ejecuciones irrelevantes.
- Retry policies y Secure Inputs/Outputs para resiliencia y confidencialidad.

Las plantillas de “guardar adjunto”, “crear archivo desde formulario”, “avisar al crear un elemento” o “copiar archivos entre bibliotecas” son patrones parciales, no equivalentes al canal raw-source. Deben adaptarse y probarse contra el contrato propio.

## 9. Pruebas de aceptación QA

| ID | Caso | Resultado requerido |
|---|---|---|
| T01 | Archivo sintético creado por writer Wix | PA observa el archivo; no crea archivo ni ACK de writer |
| T02 | Repetir el mismo EventKey por el writer | El flujo PA no crea duplicados ni modifica el archivo; observa la evidencia existente |
| T03 | Dos entregas concurrentes por el writer | La unicidad/idempotencia se prueba en Wix/Graph; PA permanece read-only |
| T04 | SchemaVersion desconocida | Rechazo 4xx y dead-letter sin persistir payload |
| T05 | Token ausente/identidad no permitida | 401/403; cero escritura |
| T06 | Timeout después de crear archivo | Recuperación/read-back a cargo de Wix/Graph; PA solo alerta sobre evidencia incompleta |
| T07 | SharePoint 429/5xx | Backoff/retry; sin ACK prematuro |
| T08 | Hash/tamaño no coincide | Bloqueo, alerta, no ACK, no overwrite |
| T09 | Nombre/ruta maliciosa | Sanitización/rechazo; ruta confinada a QA |
| T10 | Documento con MIME/tamaño no permitido | Rechazo explícito |
| T11 | PII en inputs/outputs | Secure Inputs/Outputs y logs sanitizados |
| T12 | Reconciliación de pendientes | Detecta discrepancias y alerta; no reintenta ni muta fuentes |
| T13 | Identidad con permisos insuficientes | Fallo cerrado y evidencia 403 |
| T14 | Read-only de Power Automate sobre RAW | Ninguna creación, modificación, eliminación ni llamada HTTP a Wix/Graph |
| T15 | Entorno production enviado a QA | Rechazo fail-closed |

**Gate de aceptación:** todos los casos T01–T15 superados en QA aislado, evidencias sanitizadas, lectura posterior y hashes coincidentes; permisos/retención aprobados; revisión de código del capturador Wix y del gateway; aprobación explícita para el siguiente paso. Un test local/offline no equivale a Runtime.

## 10. Estado real al 2026-12-13

### Verificado
- Sitio Wix y biblioteca SharePoint canónica existen; acceso delegado de lectura verificado.
- Nombres de secretos Graph/ruta están presentes en Wix Secrets Manager, pero no se leyeron valores.
- Contrato raw-source por dominios y plan de acción ya están documentados.
- La bandera `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` no existe; `EXTERNAL_INTEGRATION_READ_ONLY=true` sigue vigente.

### No configurado / no demostrado
- No se ha creado una solución ni flujos Power Automate.
- No hay conexión administrativa Power Automate disponible en las herramientas de esta sesión; no se ha podido abrir ni modificar el entorno.
- No se verificó app-only Graph, grant site-specific, ACL efectiva, columnas/índices, retención, DLP ni Records Management.
- PR #1233 Draft contiene el builder de envelope v1, outbox RAW Wix CMS, writer JSON RAW, transporte Graph create-only con read-back SHA-256, carga binaria por upload session y función explícita de recuperación de reservas PENDING. La CI del HEAD de esa PR está verificada; el código no está fusionado ni desplegado en Wix Runtime.
- No existe E2E Wix Runtime → Power Automate → SharePoint con read-back/hash.
- No se activaron triggers, recurrencias, alertas, cron ni writers.

### Bloqueos y siguiente orden
1. Obtener acceso de administración Power Platform al entorno correcto y confirmar licencia/conectores premium necesarios.
2. Crear la solución y referencias de conexión en entorno Dev/QA.
3. Validar service principal, audiencia OAuth del trigger o construir gateway seguro; nunca habilitar trigger “Anyone”.
4. Confirmar biblioteca/lista QA, columnas únicas/indexadas y ACL efectiva.
5. Implementar capturador Wix raw + outbox y gateway, sin activar entrega.
6. Configurar PA-01 a PA-05 en QA, probar T01–T15 y exportar solución gestionada/no gestionada según ALM acordado.
7. Mantener producción bloqueada hasta aprobación explícita.

**Resultado de esta sesión:** estudio de documentación oficial y diseño de arquitectura/flows documentado. No se afirma que Power Automate esté configurado ni que haya entregas funcionales. Release M365: **NO-GO**.


## Revalidación de herramientas y estado operativo — 2026-12-13

- La propietaria confirma que Power Automate Management y Power Platform Admin V2 están conectados y autenticados en Microsoft 365. No se debe pedir reconexión ni tratar la ausencia de acciones en ChatGPT como desconexión del tenant.
- En la sesión actual no hay acciones invocables para listar entornos, solutions, cloud flows, connection references, owners, DLP, ejecuciones, ni para crear/editar/activar/exportar flows. La búsqueda de plugins tampoco encuentra Power Automate.
- Por tanto, el estado real de PA-01..PA-05 en el tenant es **no inspeccionable desde esta sesión**, no “desconectado” ni “fallido”. El diseño de este documento no acredita despliegue.
- Próximo trabajo seguro: obtener un mecanismo administrativo observable para el entorno correcto (acciones Power Platform disponibles o export de solución/flows), inventariar primero y solo después reparar diferencias. No recrear conexiones administrativas que la propietaria ya confirmó.
- La revalidación Graph del 2026-12-13 enumeró seis raíces físicas en `MarianMadrid_RegistroFiscal`; `05_Paquetes_Gestoria_Trimestral` y `07_Laboral_RD8_2019` no aparecieron en esa lectura. El mapa lógico mantiene ocho raíces; no afirmar que todas están físicamente provisionadas. El sitio QA externo y su biblioteca `Documents` están revocados y no se usan como QA. El propietario comunicó posteriormente que ambos perfiles SharePoint fueron reconectados y sus permisos ampliados; los 403 de la auditoría anterior son históricos. Verificar permisos efectivos en el sitio canónico.
- No activar triggers, recurrencias ni conexiones a datos de negocio hasta que la estructura QA, ACL, contrato raw, autenticación del trigger y pruebas T01–T15 estén aprobados.

## Addendum vinculante — escritor único aprobado (2026-12-13)

Este addendum sustituye el párrafo anterior «Decisión pendiente antes de desplegar Power Automate» y cualquier formulación que deje abierta la elección entre Wix y Power Automate como escritor del mismo artefacto.

**Decisión del propietario:** Wix backend → Microsoft Graph es el único escritor directo de datos/artefactos en SharePoint. Power Automate queda limitado a recepción/validación auxiliar cuando corresponda, alertas, conciliación, dead-letter y estado auxiliar. No puede crear el mismo archivo, modificar fuentes, actualizar Wix ni duplicar el writer Graph.

Consecuencias operativas:
- PA-01..PA-05 siguen siendo diseño, no flujos certificados. Primero inventariar el entorno y los flows existentes, incluyendo triggers, acciones, connection references, owners, DLP y estados.
- Mantener `FLUJO CIERRE Z DIARIO` y `FLUJO REGISTRO CONTA` Off hasta completar auditoría y read-back.
- No crear una solución ni flows nuevos hasta conocer el inventario existente, verificar autenticación del trigger y aprobar contratos/ACL/destino QA.
- No usar trigger HTTP público `Anyone`; no habilitar escritores paralelos.
- La falta de herramientas administrativas invocables en una sesión no demuestra que el tenant esté vacío ni que los flows no existan.

La decisión no habilita por sí misma Power Automate, Graph, Wix Runtime, notificaciones ni producción. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` hasta superar los gates de QA y autorización específica.


## Rectificación obligatoria del destino SharePoint — 2026-12-13

Esta sección prevalece sobre cualquier referencia anterior de este documento a un sitio QA separado, a la biblioteca `Documents`, a un drive QA externo o a carpetas QA allí provisionadas.

**Único destino de este proyecto:** sitio `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`. No se utiliza `Documentos`/`Documents` ni el sitio QA externo. El QA sintético debe estar separado dentro del sitio/biblioteca canónicos mediante rutas y ACL aprobadas; su existencia física debe verificarse. No se debe asumir que está provisionado.

**Estado de seguridad:** `EXTERNAL_INTEGRATION_READ_ONLY=true` permanece activo. No activar triggers, recurrencias, conectores de negocio, notificaciones ni escritores. No crear carpetas/listas ni modificar permisos hasta verificar el grant app-only mínimo sobre el sitio canónico, ACL efectiva, contrato de la lista técnica y allowlist QA. La evidencia de lectura delegada no demuestra permiso app-only de escritura.

**Corrección del diseño de flujos:** la decisión de escritor único sigue vigente: Wix backend → Microsoft Graph será el único escritor de artefactos RAW. Power Automate no creará ni sobrescribirá esos archivos; sus responsabilidades quedan limitadas a recepción/validación auxiliar, conciliación de estado, dead-letter y alertas internas, sin mutar el payload fuente ni escribir de vuelta en Wix.

**PA-01..PA-05 no están implementados ni certificados.** En esta sesión no hay acciones administrativas invocables para inspeccionar o modificar Power Platform. La ausencia de esas acciones no prueba que el tenant carezca de flujos. El siguiente paso obligatorio es obtener inventario exportado/observable del entorno real (soluciones, flujos, estados, propietarios, triggers, acciones, connection references, conexiones, DLP y ejecuciones), sin recrear las conexiones administrativas ya autenticadas por la propietaria. Solo después se podrá decidir qué reparar o crear.

**Acciones prohibidas:** no usar el antiguo sitio QA, no usar `Documents`, no crear un segundo árbol QA, no activar `Anyone` en HTTP trigger, no habilitar writers paralelos, no tocar históricos ni datos reales. La limpieza del sitio externo queda pendiente y no se considera realizada.


## Resolución de arquitectura y detalle complementario — 2026-12-13

**Decisión vigente:** Wix backend/Graph es el único escritor de archivos RAW en SharePoint. Power Automate queda limitado a observación, validación de transporte, conciliación, alertas y aprobaciones explícitas de artefactos derivados. Ningún flujo PA puede crear, reemplazar, editar ni borrar archivos RAW. Esta decisión resuelve la alternativa de writer único que figuraba como pendiente en la versión anterior de este documento.

La propuesta funcional PA-01..PA-05 recibida el 2026-12-13 se conserva como análisis de automatizaciones administrativas candidatas, pero **no sustituye** la nomenclatura PA-01..PA-05 del diseño raw-source existente. Para evitar colisión de IDs, las candidatas administrativas se identifican aquí como **PA-OPS-01..PA-OPS-05** y no se consideran configuradas ni aprobadas.

Véase el anexo [POWER-AUTOMATE-PA01-PA05-DETAILS](POWER-AUTOMATE-PA01-PA05-DETAILS.md), que registra el análisis de licencias, contratos, rutas, disparadores, CSV y ALM, junto con las correcciones necesarias y los gates pendientes.

\n