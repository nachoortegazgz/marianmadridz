# Capa externa M365 — dossier corregido e implementación sobre la biblioteca real

**Fecha:** 2026-12-17  
**Versión:** 1.1 — catálogo normativo único PA-01..PA-05.  
**Estado:** arquitectura y plan de implementación; NO desplegado ni certificado en Power Automate.  
**Autoridad:** Wix es SSOT; SharePoint conserva copias fuente; Wix backend/Graph es el único writer de archivos RAW.  
**Destino único:** sitio MarianMadridCumplimiento, biblioteca MarianMadrid_RegistroFiscal.

## 1. Rectificación vinculante

1. El diseño objetivo no crea, utiliza ni mantiene carpetas QA en SharePoint. Las rutas funcionales se resuelven directamente en la biblioteca original.
2. No se crea una biblioteca alternativa ni un sitio auxiliar. Todo destino documental es la biblioteca original MarianMadrid_RegistroFiscal.
3. Wix sigue siendo el sistema de registro. SharePoint es la capa externa de conservación y consulta; no devuelve datos ni decisiones a Wix.
4. Wix backend/Graph es el único componente autorizado para crear archivos fuente RAW. Power Automate no crea, reemplaza, renombra, mueve, modifica ni elimina archivos fuente; tampoco cambia sus metadatos.
5. Power Automate queda limitado a observación, validación de metadatos/rutas, conciliación de recibos, registro técnico auxiliar, dead-letter y alertas.
6. Las pruebas previas se realizan con fixtures, dobles/mocks y pruebas offline; las comprobaciones online de lectura usan la biblioteca real sin escrituras. No se insertan archivos sintéticos en ella.
7. Eliminar QA del diseño no equivale a una eliminación física ejecutada. La carpeta histórica _QA_SINTETICO detectada en la biblioteca requiere inventario de contenido, identificación inequívoca y autorización/retención antes de borrar. Hasta entonces se mantiene intacta y excluida del nuevo router; no se afirma que haya sido eliminada.
8. No se habilita el writer RAW ni se cambia ninguna barrera de producción como parte de esta corrección documental.

## 2. Destino y rutas canónicas

Destino: https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento / MarianMadrid_RegistroFiscal.

El router src/backend/exports/rawSharePointRouting.js es la autoridad para los diez dominios. Las rutas mensuales usan el occurredAt real del origen y no la fecha de exportación.

| Dominio | Ruta relativa dentro de la biblioteca |
|---|---|
| bookings | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/AAAA/MM |
| orders | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/AAAA/MM |
| payments | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/AAAA/MM |
| tpv | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV/AAAA/MM |
| cash | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/AAAA/MM |
| refunds | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/AAAA/MM |
| invoices | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/AAAA/MM |
| documents | 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/AAAA/MM |
| inventory | 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM |
| labor | 07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/AAAA/Registros_Horarios_Mensuales/MM |

No añadir _QA_SINTETICO, Documents, una raíz 09 ni segmentos derivados de datos personales. No inventar carpetas: el router/provisionador y el inventario real deben concordar antes de habilitar entregas. Inventario y laboral conservan sus ACL específicas.

## 3. Arquitectura de extremo a extremo

Wix Apps/CMS/APIs autoritativas (SSOT) → productores aprobados → envelope versionado + RawSourceOutbox → writer Wix backend → Microsoft Graph (create-only + read-back SHA-256) → MarianMadridCumplimiento/MarianMadrid_RegistroFiscal.

En paralelo: SharePoint file-created event (solo lectura) → PA-01..PA-05 → validar propiedades/ruta, conciliar recibos/estado, comprobar metadatos, registrar incidencias en listas técnicas separadas y alertar a operaciones.

Power Automate no llama a Wix para mutar CMS ni escribe en la biblioteca de fuentes. Cualquier consulta a Wix será GET/read-only, autenticada y con endpoint aprobado; si no existe endpoint/licencia, la conciliación se limita a evidencias disponibles en SharePoint y se declara esa limitación. No usar triggers HTTP públicos Anyone.

## 4. Flujos propuestos

Los cinco flujos conservan los IDs PA-01..PA-05, pero sus responsabilidades se ajustan a la arquitectura vigente. Son diseños, no flujos que se hayan encontrado creados en el tenant.

| ID / nombre | Disparador | Acciones permitidas | Resultado |
|---|---|---|---|
| PA-01 MM-Raw-Ingest-Monitor | SharePoint: When a file is created (properties only), en la biblioteca canónica | Leer propiedades; validar ruta allowlisted, MIME, tamaño, columnas técnicas y correlación; registrar recibo en lista técnica auxiliar | Recibo OBSERVED/VALIDATED/REJECTED; nunca crea ni cambia el archivo |
| PA-02 MM-Raw-Reconcile | Recurrence controlada, inicialmente manual/deshabilitada | Leer ledger técnico y recibos; opcionalmente consultar endpoint Wix GET-only; comparar EventKey, item ID, estado y checksum del writer | Estado de conciliación o incidencia; no reenvía ni modifica el evento fuente |
| PA-03 MM-Raw-Document-Verify | Child flow desde PA-01 o evento documental | Leer propiedades/metadatos; comprobar MIME/tamaño/ruta/ID/hash declarado; verificar evidencia de read-back del writer | Resultado de verificación; no altera bytes, nombre ni metadatos |
| PA-04 MM-Raw-DeadLetter | Scope de error desde PA-01/02/03 | Clasificar error técnico, guardar correlación, acción, intento y estado en lista técnica; deduplicar por DeliveryEventId | Incidencia recuperable; no descarta ni corrige la fuente |
| PA-05 MM-Raw-Health | Recurrence de supervisión, inicialmente deshabilitada | Leer antigüedad de pendientes, dead-letter, fallos de conciliación y desviación de conteos; emitir alerta minimizada | Alerta operativa sin payload personal |

### PA-01 — observación y validación

1. Trigger de biblioteca When a file is created (properties only); no usar triggers de carpeta deprecated ni HTTP anónimo.
2. Filtrar rutas dentro de las diez rutas permitidas del router, excluyendo cualquier carpeta heredada/QA.
3. Leer propiedades; validar dominio, partición AAAA/MM, MIME, tamaño, identificador y metadatos mínimos.
4. No abrir el archivo salvo que la verificación documental lo requiera; no modificar propiedades ni contenido.
5. Registrar resultado en MM_IntegrationEvents, lista técnica separada, si se aprueba y provisiona. La lista no sustituye al archivo fuente ni al outbox Wix.
6. Si el mismo EventKey ya está registrado, comparar referencias y devolver estado idempotente; no crear otra copia.

### PA-02 — conciliación

1. Consultar eventos observados y estados técnicos incompletos.
2. Comprobar si el archivo y la evidencia de read-back del writer existen.
3. Si se autoriza un endpoint Wix GET-only, comparar con RawSourceOutbox sin exponer payload ni credenciales. No existe evidencia actual de que ese endpoint esté desplegado; es un prerequisito.
4. Diferencias de hash, duplicados, archivo ausente o estado incierto se marcan como incidencia. No se dispara una nueva entrega ni se actualiza Wix.
5. Los reintentos de transporte pertenecen al writer Wix y su outbox, no a Power Automate.

### PA-03 — verificación documental

Validar sourceDomain documents, MIME permitido, extensión, tamaño y referencia original. Comprobar que el hash declarado coincide con el recibo del writer. Power Automate no debe afirmar que ha recalculado SHA-256 si no se incorpora y prueba una función criptográfica fiable. Los bytes originales permanecen inalterados; no generar PDF/CSV de sustitución ni convertir formatos.

### PA-04 — dead-letter

Campos propuestos: DeliveryEventId, EventKey, CorrelationId, SourceDomain, SharePointItemId, FailureStage, ErrorCode, AttemptCount, FirstSeenAt, LastSeenAt, ResolutionState y NextAction. No guardar payload raw, PII, tokens ni secretos.

### PA-05 — health

Métricas: pendientes por antigüedad, tasa de errores, dead-letter abiertos, divergencias de conteo, eventos sin read-back confirmado y última ejecución correcta. Alertas solo con IDs técnicos y enlaces internos autorizados; no incluir datos personales o documentos.

## 5. Listas técnicas auxiliares

Son propuestas y no se afirma que existan. Antes de crearlas hay que inventariar la biblioteca y permisos actuales, validar retención, columnas e índices y aprobar el cambio.

| Lista propuesta | Uso | Política |
|---|---|---|
| MM_IntegrationEvents | Registro de observación y correlación de archivos | Append-first; clave única EventKey; sin payload fuente |
| MM_IntegrationDeadLetter | Errores técnicos y resolución | Acceso restringido; deduplicación por DeliveryEventId |
| MM_IntegrationHealth | Último estado/contadores por flujo | Datos agregados y técnicos |
| MM_IntegrationReconciliation | Resultado de conciliaciones | Solo referencias, hashes y estado; no sustituye al ledger Wix |

Las listas, si se aprueban, se alojan en el sitio canónico y fuera de las carpetas de fuentes. PA solo podrá escribir en estas listas mediante identidad dedicada con permisos mínimos. No se concede permiso de escritura sobre archivos fuente.

## 6. Seguridad, conexiones y ALM

- Identidad Wix Graph: writer de archivos, limitada al sitio/biblioteca canónicos mediante grant efectivo verificado; create-only cuando API y permisos lo permitan.
- Identidad Power Automate: lectura de biblioteca y escritura únicamente en listas técnicas aprobadas. Separar permisos laborales y derivados.
- Conexiones SharePoint y Power Platform: referencias dentro de solución; propietarios y co-propietarios documentados.
- DLP: verificar política efectiva del entorno antes de combinar conectores.
- Secretos/certificados: Key Vault o almacén seguro aprobado; nunca en variables de texto, JSON exportado, logs o repositorio.
- Secure Inputs/Outputs en acciones que puedan contener datos personales.
- No usar conexiones personales como identidad de servicio de producción.
- No activar recurrencias, alertas, triggers o flujos existentes sin read-back de definición, conexión, owner y pruebas.
- Exportar solución Power Platform y versionarla en GitHub sin secretos ni connection IDs sensibles.
- No asumir licencia premium para HTTP, custom connectors o conectores premium. PA-02 contra Wix queda condicionado a licenciamiento y endpoint read-only verificados.

## 7. Archivos del repositorio y responsabilidad

### Código de integración Wix existente

| Archivo | Responsabilidad / trabajo pendiente |
|---|---|
| src/backend/rawSource/rawEnvelope.js | Contrato y serialización canónica del envelope; mantener versionado y preservar valores/tipos. |
| src/backend/exports/rawSourceWriterCore.js | Construcción del artefacto y hash; verificar que no admita escritura productiva sin gate explícito. |
| src/backend/exports/rawSourceOutbox.js | Reserva idempotente, recibos y estados; comprobar adaptador CMS real, política y recuperación. |
| src/backend/exports/rawSharePointRouting.js | Única autoridad de rutas de diez dominios; retirar prefijo QA en tarea de código independiente y con tests. |
| src/backend/exports/sharePointGraph.js | Único writer Graph; validar site/drive IDs canónicos, create-only, read-back y hash. No habilitar escrituras en esta PR documental. |
| src/backend/mmSecrets.js | Nombres de secretos/configuración; no leer ni versionar valores. Retirar alias QA obsoletos solo tras migración y tests. |
| src/backend/internalConfig.js | Gates globales; conservar fail-closed y RELEASE NO-GO. |
| src/backend/tests/rawSourceOutbox.test.mjs | Reserva, idempotencia, recibos, hash canónico y recovery. |
| src/backend/tests/rawSharePointRouting.test.mjs | Diez dominios, rutas canónicas sin prefijo QA, calendario por occurredAt y rechazo de rutas no permitidas. |
| src/backend/tests/rawSourceEnvelope.contract.test.mjs | Contrato/serialización round-trip y ausencia frente a null. |
| src/backend/tests/sharePointGraph.offline.integration.test.mjs | Site/drive canónicos, create-only, no overwrite y read-back SHA-256 con mocks. |
| src/backend/tests/rawSourceRecovery.test.mjs, rawSourceRecovery.e2e.offline.test.mjs, rawSourceRecoveryLock.test.mjs | Recuperación de estados inciertos, locks y concurrencia. |
| src/backend/tests/rawSourceDomainSchemas.contract.test.mjs | Contratos de los diez dominios y fixtures sintéticos offline. |

### Documentación

| Ruta | Entregable |
|---|---|
| docs/architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md | Este dossier corregido, plan maestro y gates. |
| docs/architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md | Diseño rector de PA-01..PA-05, alineado con writer Wix/Graph único y biblioteca real. |
| docs/architecture/POWER-AUTOMATE-PA01-PA05-DETAILS.md | Detalle operativo; retirar referencias a QA como destino y acciones de escritura de archivos por PA. |
| docs/architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md | Fases de implementación, ACL, retención y aceptación de la biblioteca real. |
| docs/architecture/RAW-SOURCE-EVENT-CONTRACTS.md | Contratos fuente por dominio; no introducir campos ni productores ficticios. |
| docs/architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md | Mapa de ocho raíces y rutas físicas; sin prefijo QA en destino final. |
| docs/STATE-NOW.md | Estado comprobado, barreras y bloqueos; distinguir carpetas históricas de destino autorizado. |
| docs/audits/WIX-M365-INTEGRATION-READINESS-2026-12-17.md | Evidencia de cobertura de productores, conexiones, ACL y estado tenant. |

### Artefactos Power Platform que deberán versionarse (no verificados como existentes)

    power-platform/
      solutions/MM_RawSource_Integration/
        solution.xml
        customizations.xml
        Workflows/
        ConnectionReferences/
        EnvironmentVariables/
      deployment/deployment-settings.template.json
      deployment/README.md
      tests/PA-01-file-observation.md
      tests/PA-02-reconciliation.md
      tests/PA-03-document-verification.md
      tests/PA-04-dead-letter.md
      tests/PA-05-health.md

No crear placeholders como si fueran exportaciones reales. La solución solo se incorpora cuando se exporte desde el entorno real y se valide su contenido. No versionar tokens, connection IDs personales, secretos, certificados privados ni datos de ejecución.

## 8. Plan de implementación por fases

| Fase | Trabajo | Evidencia de salida | Gate |
|---|---|---|---|
| 0 — Baseline | Confirmar sitio, biblioteca, IDs, ocho raíces, diez rutas y estado de carpetas históricas; inventariar flows/solutions | Export de inventario, IDs, ACL, owners, triggers, acciones, conexiones y run history | No borrar ni escribir; reconciliar discrepancias |
| 1 — Código | Eliminar prefijo QA del router/configuración en branch aislada; fijar destino Graph canónico; revisar outbox/receipt | Tests unitarios/contractuales/offline verdes y diff revisado | No activar flags; no deploy Wix |
| 2 — Permisos | Verificar grant Graph app-only sobre sitio canónico; PA read-only biblioteca y write solo listas técnicas | Read-back de permisos efectivos y pruebas 403/200 con identidades | Mínimo privilegio y aislamiento laboral |
| 3 — Solución PA | Crear/importar solución y referencias; construir PA-01..PA-05 | Export real de solución, definición de cada flow y connection refs | Todos los flujos apagados hasta pruebas |
| 4 — Validación sin escritura | Probar triggers/consultas sobre metadatos existentes; usar mocks para negativos y duplicados | Run history sanitizado, casos de prueba y logs sin PII | No insertar documentos de prueba en biblioteca real |
| 5 — E2E controlado | Solo tras aprobación separada, una entrega de prueba autorizada en ruta designada de biblioteca real, con datos sintéticos inequívocos y retención aprobada | Read-back, SHA-256, recibo Wix, auditoría Graph y evidencia PA observador | Requiere autorización explícita y gates legales/retención |
| 6 — Producción | Revisar cobertura, ACL, retención, DLP, licencias, alertas, runbooks y recuperación | Acta de aceptación y aprobación del propietario | NO-GO hasta aceptación formal |

## 9. Pruebas y criterios de aceptación

- P01: archivo creado por writer Wix en ruta canónica; PA-01 solo lo observa.
- P02: dominio/ruta no permitidos; PA registra rechazo sin mover ni borrar el archivo.
- P03: EventKey duplicado; una única fuente y recibos idempotentes.
- P04: metadatos incompletos o fecha fuente ausente; no inferir fecha ni carpeta.
- P05: checksum declarado distinto del recibo; dead-letter y bloqueo, sin overwrite.
- P06: timeout incierto; reconciliar evidencia, no reintentar desde PA.
- P07: PA carece de permiso de escritura sobre biblioteca; modificación debe devolver 403.
- P08: PA puede escribir únicamente en listas técnicas aprobadas.
- P09: datos laborales no accesibles a identidades generales.
- P10: logs/alertas no contienen payload, PII, tokens ni secretos.
- P11: flujos deshabilitados hasta que se apruebe el plan.
- P12: inventario demuestra que no se depende de carpeta QA ni biblioteca alternativa.

Aceptación: pruebas offline/contractuales verdes; definiciones y permisos reales exportados; flujos observadores probados; ninguna escritura de PA en fuentes; writer Wix con destino/ACL/read-back verificados; acta de aprobación. CI verde no acredita runtime ni habilita producción.

## 10. Estado y bloqueos al 17-12-2026

**Comprobado en repositorio/documentación:** Wix es SSOT; biblioteca canónica identificada; router de diez dominios y ocho raíces; envelope, outbox, writer Graph y tests offline existen en código; RawSourceOutbox fue observada en CMS con esquema y cero registros según auditoría previa.

**No acreditado:** destino efectivo de secretos Graph en Wix Runtime; grant app-only y ACL final; despliegue/sincronización Velo; productores completos de diez dominios; read-back online; solución y flows PA-01..PA-05 en tenant; listas técnicas propuestas; DLP y licencias premium; run history de los flujos.

**Barreras que permanecen:** RAW_SOURCE_CAPTURE_MODE=disabled; EXTERNAL_INTEGRATION_READ_ONLY=true; escritores fiscales/TPV/caja/laborales deshabilitados; RELEASE: NO-GO. No publicar Wix ni activar Power Automate por el hecho de actualizar este dossier.

## 11. Orden inmediato de trabajo

1. Corregir documentos contradictorios y aprobar este plan como referencia técnica.
2. Inspeccionar y exportar inventario real de Power Platform; no recrear conexiones ya autenticadas.
3. Auditar el código actual para quitar el prefijo QA y fijar Graph al sitio/biblioteca canónicos en una PR independiente con tests.
4. Revalidar permisos y rutas reales sin escritura.
5. Construir PA-01..PA-05 como observadores y conciliadores, sin writer de archivos.
6. Probar con run history y fixtures offline; no escribir en biblioteca real hasta un gate de prueba específico.

**Conclusión:** el diseño objetivo es una única biblioteca original real, sin carpetas QA como destino, un writer RAW (Wix backend/Graph) y cinco flujos Power Automate de control auxiliar. Este dossier corrige la arquitectura documental; no declara borrada la carpeta QA histórica, desplegados los flujos ni habilitada la integración.


## 12. Diseño normativo definitivo de Power Automate (v1.1)

**Esta sección y el catálogo de este apartado son la única especificación implementable de los flujos RAW.** Los diseños PA anteriores, las propuestas PA-01 de correo de proveedores, PA-04 de precreación de carpetas QA, PA-02B/Cierre Z y los PA-05 de evidencia laboral quedan fuera de este catálogo. No reutilizar esos identificadores para otros procesos dentro de esta integración. Las automatizaciones de proveedores, Cierre Z, C3, laboral y aprobaciones son procesos separados, no se crean como parte de esta capa.

### 12.1 Principios operativos

- Destino de lectura: sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`; rutas funcionales reales definidas por `src/backend/exports/rawSharePointRouting.js`.
- El escritor de archivos fuente RAW es exclusivamente Wix backend → Microsoft Graph. Power Automate no recibe envelopes para crear archivos y no usa acciones `Create file`, `Update file`, `Move file`, `Delete file`, ni crea carpetas en la biblioteca.
- No hay trigger HTTP de ingesta ni trigger anónimo `Anyone`. La entrada de PA-01 es el evento de SharePoint después de que Wix/Graph haya creado el archivo.
- Los flujos pueden escribir únicamente en listas técnicas auxiliares aprobadas, nunca en la biblioteca de fuentes ni en CMS Wix.
- Sin árbol QA, carpeta sintética, biblioteca alternativa o archivos de prueba en SharePoint. Las pruebas de lógica usan fixtures/mocks offline; la validación online es read-only sobre elementos reales.
- Los cinco flujos no se consideran existentes hasta disponer de IDs/definiciones exportadas del tenant y run history de pruebas. Todos nacen deshabilitados y sin recurrencias activas.

### 12.2 Catálogo único

| ID canónico | Nombre exacto | Tipo | Inicio | Permiso |
|---|---|---|---|---|
| PA-01 | `MM-Raw-Ingest-Monitor` | Cloud flow automatizado | SharePoint — When a file is created (properties only), biblioteca canónica | Leer biblioteca; escribir solo `MM_IntegrationEvents` |
| PA-02 | `MM-Raw-Reconcile` | Cloud flow programado, inicialmente manual/deshabilitado | Manual durante certificación; recurrence solo tras SLA y aprobación | Lectura biblioteca/listas; escritura solo `MM_IntegrationReconciliation` |
| PA-03 | `MM-Raw-Document-Verify` | Child flow | Invocado por PA-01 únicamente para `sourceDomain=documents` | Lectura de propiedades/evidencia; escribir resultado técnico si está autorizado |
| PA-04 | `MM-Raw-DeadLetter` | Child flow | Invocado por scopes de error de PA-01/02/03 | Escritura solo `MM_IntegrationDeadLetter` |
| PA-05 | `MM-Raw-Health` | Cloud flow programado, inicialmente manual/deshabilitado | Manual durante certificación; recurrence tras definir SLA | Lectura de listas técnicas; escritura de snapshot en `MM_IntegrationHealth` y alerta minimizada |

No crear un sexto flujo dentro de este catálogo. No mantener dos versiones de un mismo PA ID. Cualquier proceso distinto deberá tener su propio ADR y prefijo de nombre que no reutilice PA-01..PA-05.

### 12.3 Contrato técnico común

Cada fila de control guarda solo metadatos mínimos, nunca el payload RAW ni datos personales innecesarios:

- `ObservationKey`: clave técnica determinista y única para la observación (EventKey + SharePoint UniqueId).
- `EventKey`, `CorrelationId`, `DeliveryEventId` cuando estén disponibles.
- `SourceDomain`, `SourceSystem`, `OccurredAt` (solo valor de origen validado; no inferirlo).
- `SiteId`, `DriveId`, `SharePointItemId`, `SharePointUniqueId`, ruta relativa y nombre seguro.
- `DeclaredSha256` y `WriterReceiptId` solo cuando los proporcione la evidencia fiable del writer.
- `FlowId`, `FlowRunId`, `ObservedAt`, `Stage`, `ResultCode`, `ErrorCode`.
- No guardar bytes, JSON RAW, NIF, nombres de clientes/trabajadores, correos, teléfonos, tokens ni secretos.

Estados de control permitidos: `OBSERVED`, `VALIDATED`, `REJECTED`, `RECONCILIATION_REQUIRED`, `RECONCILED`, `DEAD_LETTER`. Son estados auxiliares de observación; nunca sustituyen ni mutan el estado de Wix Outbox.

### 12.4 Especificación ejecutable por flujo

#### PA-01 — MM-Raw-Ingest-Monitor

1. Trigger: SharePoint `When a file is created (properties only)` apuntando al drive de `MarianMadrid_RegistroFiscal`; no usar triggers de carpeta deprecated ni `When a file is modified`.
2. El trigger puede recibir altas de otras áreas de la biblioteca. El primer bloque comprueba que es archivo (no carpeta) y que la ruta pertenece exactamente al allowlist de los diez dominios del router. Fuera de allowlist: terminar como `SKIPPED_NON_RAW`, sin crear registro ni ejecutar subflujos.
3. Leer propiedades del elemento; validar dominio, raíz, año/mes, extensión/MIME, tamaño, EventKey/identificador y presencia de evidencia de entrega. No inferir `OccurredAt` si falta.
4. Insertar una observación en `MM_IntegrationEvents` usando `ObservationKey` única. Ante conflicto de unicidad, leer la observación existente y comparar UniqueId/EventKey/declared hash: si coincide, finalizar idempotente; si difiere, enviar a PA-04 como conflicto.
5. Para `sourceDomain=documents`, invocar PA-03. Para el resto, terminar tras la validación y persistencia de metadatos técnicos.
6. No leer ni descargar contenido binario por defecto; no modificar propiedades, bytes, nombre, ruta o ACL del archivo.

#### PA-02 — MM-Raw-Reconcile

1. Inicio manual durante la fase de certificación. La recurrence permanece apagada hasta aprobar frecuencia, ventana, propietario y SLA.
2. Consultar observaciones no terminales en `MM_IntegrationEvents` y verificar por lectura que el SharePointItemId/UniqueId todavía apunta al mismo archivo y ruta.
3. Conciliar contra Wix Outbox solo si existe endpoint autenticado GET-only, contrato versionado, permiso de lectura y licencia/conector aprobados. Si no existe, la conciliación se limita a evidencia de SharePoint y marca `WIX_READBACK_UNAVAILABLE`; no simula una confirmación.
4. Comparar EventKey, DeliveryEventId, estado y checksum declarado/recibo del writer. No afirmar que Power Automate recalcula SHA-256 sin función criptográfica fiable, revisada y probada.
5. Registrar cada resultado en `MM_IntegrationReconciliation`. No reencolar, reintentar transporte, volver a enviar, crear o reparar archivos. Los reintentos de entrega pertenecen exclusivamente a Wix Outbox/Graph.

#### PA-03 — MM-Raw-Document-Verify

1. Child flow invocado únicamente por PA-01 cuando el dominio es `documents`.
2. Validar propiedades, MIME/extensión permitidos, tamaño, ruta, SharePointUniqueId, referencia fuente y metadatos mínimos.
3. Comprobar coherencia entre hash declarado y recibo confiable del writer cuando ambos existan. Si falta evidencia, devolver `VERIFICATION_INCOMPLETE`; no declarar integridad confirmada.
4. No transformar, previsualizar, OCR, convertir, renombrar, mover, sobrescribir ni borrar el documento. No descargar contenido salvo un caso de prueba aprobado y read-only.
5. Devolver resultado técnico a PA-01; la observación se registra en lista auxiliar.

#### PA-04 — MM-Raw-DeadLetter

1. Child flow llamado por scopes `Catch` de PA-01/02/03 solo ante `Failed` o `TimedOut`; no usar reintento recursivo ni llamar de vuelta al flujo que falló.
2. Escribir un registro mínimo en `MM_IntegrationDeadLetter`, deduplicado por `DeliveryEventId` o clave determinista de correlación.
3. Campos: DeliveryEventId, EventKey, CorrelationId, SourceDomain, SharePointItemId, FlowId/RunId, FailureStage, ErrorCode, AttemptCount, FirstSeenAt, LastSeenAt, ResolutionState y NextAction.
4. No guardar payload RAW, PII, tokens, contenido de documentos ni secretos. La resolución es manual y auditada; PA-04 no repara el archivo ni dispara un reenvío.

#### PA-05 — MM-Raw-Health

1. Inicio manual durante certificación; recurrence solo tras acordar SLA, horario, destinatarios y política de alertas.
2. Leer contadores/antigüedad de observaciones, conciliaciones y dead-letter; detectar pendientes antiguos, errores repetidos, divergencias y falta de read-back.
3. Escribir snapshot agregado en `MM_IntegrationHealth`; alertar con identificadores técnicos y enlace interno autorizado, sin payload ni datos personales.
4. No inspeccionar datos de clientes/trabajadores ni escribir en la biblioteca de fuentes.

### 12.5 Modelo de listas y ACL

Las listas son propuestas, no se consideran desplegadas:

| Lista | Escritura autorizada | Contenido |
|---|---|---|
| `MM_IntegrationEvents` | PA-01; PA-03 solo si se define un registro separado de resultado | Observaciones mínimas, clave única `ObservationKey`, estado técnico |
| `MM_IntegrationReconciliation` | PA-02 | Resultado de conciliación y referencias |
| `MM_IntegrationDeadLetter` | PA-04 | Errores técnicos minimizados |
| `MM_IntegrationHealth` | PA-05 | Snapshots agregados |

La identidad de Power Automate debe tener lectura sobre las rutas de fuentes necesarias y escritura solo en estas listas. La escritura sobre la biblioteca de fuentes debe fallar (prueba 403). La identidad Wix/Graph se audita por separado y es la única con permiso de creación de archivos RAW. No conceder permisos amplios al sitio por comodidad; resolver ACL por biblioteca/lista y preservar el aislamiento de Laboral.

### 12.6 Reintentos, concurrencia y fallos

- Lecturas GET: retry exponencial para 408/429/5xx, respetando Retry-After cuando el conector lo exponga; no reintentar 4xx de validación.
- Escritura de observaciones/listas: idempotencia por clave única; conflicto implica read-back y comparación, nunca inserción duplicada.
- PA no reintenta entregas Graph ni vuelve a llamar a Wix writer.
- Durante piloto, concurrencia limitada y documentada; aumentarla solo tras prueba de unicidad, volumen y orden.
- Errores de PA-01/02/03 llaman a PA-04. Si PA-04 también falla, conservar run history de plataforma y generar aviso operativo por el mecanismo de supervisión disponible; no simular que existe dead-letter persistida.
- Retención de listas/run history y alertas debe aprobarse con responsable de privacidad/gestoría.

### 12.7 Conexiones y licencias

- Conector SharePoint estándar para trigger, lectura y listas; validar la licencia efectiva y el propietario de cada conexión.
- Power Automate Management / Power Platform Admin V2 para inventario/ALM solo si las acciones están habilitadas en el entorno.
- Conector HTTP, custom connector o consulta Wix solo tras verificar clasificación premium, licencia por usuario/proceso, DLP, autenticación y endpoint. No son prerequisito para PA-01/03/04/05.
- No usar HTTP Anyone, secretos en variables de texto ni conexiones personales como identidad de servicio productiva.
- Connection references, owners, co-owners y variables de entorno se exportan como solución; nunca exportar secretos o tokens.

### 12.8 Criterios de aceptación obligatorios

1. PA-01 detecta un archivo preexistente/creado por Wix en ruta allowlisted y solo registra metadatos.
2. Ruta fuera de allowlist o carpeta: no se registra como RAW ni se modifica.
3. Repetición del mismo trigger: una sola observación lógica; conflictos de identidad se derivan a PA-04.
4. PA-03 nunca declara hash verificado sin recibo confiable ni función de cálculo probada.
5. PA-02 no reenvía eventos ni escribe en Wix; sin endpoint GET marca limitación explícita.
6. PA-04 deduplica fallos y no conserva PII/payload.
7. PA-05 emite solo métricas agregadas y alertas minimizadas.
8. La identidad PA recibe 403 al intentar crear/alterar/eliminar un archivo fuente; mantiene solo los permisos técnicos aprobados.
9. Los cinco flujos están deshabilitados por defecto; pruebas online de lectura no crean archivos ni carpetas.
10. Export de solución real, run history sanitizado, permisos efectivos y aprobación formal archivados en el repo.

### 12.9 Exclusiones expresas y retirada de diseños anteriores

No son flujos de esta capa y no deben construirse bajo PA-01..PA-05: captura de correo de proveedores, creación de carpetas QA, Cierre Z/PA-02B, paquetes C3/trimestrales, evidencia laboral y aprobaciones de gestoría. Tampoco se incorporan los nombres históricos `Wix Fiscal España`, `Gestor Wix Microsoft`, `FLUJO CIERRE Z DIARIO` o `FLUJO REGISTRO CONTA` al catálogo: son objetos de tenant referidos por el usuario, con definición/estado actual no inspeccionados.

La retirada documental de diseños antiguos no elimina ni desactiva esos objetos del tenant. Antes de retirar cualquier flujo real se requiere inventario read-only con Flow ID, entorno, owner/co-owners, estado, trigger, acciones, connection references, dependencias, solución y run history; luego plan de migración, aprobación y read-back. En esta sesión no hay acciones administrativas invocables para ejecutar ese borrado.

### 12.10 Orden de implementación

1. Inventario read-only de flujos y soluciones existentes; clasificar legacy sin activar/desactivar.
2. Aprobar columnas, unicidad, retención y ACL de las cuatro listas auxiliares.
3. Exportar solución vacía y configurar connection references con identidades mínimas.
4. Construir PA-01 y PA-03; validar trigger, allowlist, idempotencia y metadatos en read-only.
5. Construir PA-04 y probar errores controlados.
6. Construir PA-02 solo con fuente de conciliación y endpoint GET definidos; inicialmente manual.
7. Construir PA-05 tras definir SLA/destinatarios; inicialmente manual.
8. Exportar solución, pruebas, permisos y run history; mantener todos los flujos apagados hasta aprobación.
9. No activar producción ni cambiar los gates RAW/AEAT/TPV/laboral por el mero despliegue documental.

**Decisión final:** una sola solución Power Platform, cinco flujos PA-01..PA-05 con los nombres exactos anteriores, un writer RAW Wix/Graph y una única biblioteca original real. Ninguna versión alternativa de PA-01..PA-05 queda vigente.


### 12.11 Prerrequisito de alineación del código Wix (bloqueante)

La especificación PA anterior no convierte el writer actual en apto para la biblioteca real. El repositorio todavía contiene controles de ejecución ligados a `synthetic-qa` y al prefijo `_QA_SINTETICO`. Antes de considerar implementable la entrega real, una PR de código separada deberá auditar y alinear, como mínimo:

- `src/backend/rawSource/rawEnvelope.js`: enum de `environment` y contrato de eventos; no permitir que el valor `synthetic-qa` sea la ruta de ejecución de la capa real.
- `src/backend/exports/rawSourceWriterCore.js`: retirar la condición que exige `environment === "synthetic-qa"`; sustituirla por gates fail-closed y una política de destino canónico que permanezca bloqueada mientras la captura esté deshabilitada.
- `src/backend/exports/rawSourceOutbox.js` y `src/backend/exports/rawSourceRecovery.js`: retirar filtros de consulta/recuperación que seleccionan exclusivamente `synthetic-qa`; definir contrato y estados de reserva para el destino real sin habilitar la entrega.
- `src/backend/exports/exportService.web.js`: revisar contadores y filtros que solo contabilizan `synthetic-qa`; no mezclar estados históricos de QA con producción.
- `src/backend/exports/rawCaptureContextCore.js`, `rawCaptureWindow.web.js`, `mmSecrets.js` e `internalConfig.js`: retirar la autorización de ventanas QA como mecanismo de habilitación del canal real; mantener gates apagados.
- Tests offline/contractuales: actualizar fixtures, enums, recuperación, allowlist, idempotencia, fecha de origen, checksum, permisos y no-overwrite. No realizar llamadas online ni crear documentos en SharePoint en esta PR.

**Regla de seguridad:** la migración de código no cambia automáticamente `RAW_SOURCE_CAPTURE_MODE="disabled"`, `EXTERNAL_INTEGRATION_READ_ONLY=true` ni `RELEASE: NO-GO`. El valor `production` puede existir como etiqueta contractual, pero no puede habilitar una escritura sin aprobación separada, ACL verificadas, Graph read-back, E2E y gates legales/operativos. Los tests usan fixtures locales y mocks; no se debe conservar un modo QA que escriba en la biblioteca real.

La documentación de `RAW-SOURCE-OUTBOX-CMS-CONTRACT.md` describe el contrato implementado/histórico de la fase sintética; no es el contrato objetivo de producción hasta que se complete esta migración.
