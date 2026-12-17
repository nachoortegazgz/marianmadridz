# Capa externa M365 — dossier corregido e implementación sobre la biblioteca real

**Fecha:** 2026-12-17  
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
