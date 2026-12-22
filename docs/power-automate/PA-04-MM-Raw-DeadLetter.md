# PA-04 — MM-Raw-DeadLetter

**Tipo:** Instant cloud flow, child flow reutilizable.  
**Invocadores:** scopes CATCH de PA-01, PA-02 y PA-03; PA-05 no lo invoca.  
**Estado inicial:** OFF.

## Entradas permitidas

- FlowName (Text)
- FlowRunId (Text)
- ObservationKey (Text, opcional)
- ItemId (Text, opcional)
- FailureStage (Text)
- ErrorCode (Text, código controlado)
- RetryCount (Integer)

No aceptar mensaje completo de excepción, cuerpo HTTP, payload, identidad de cliente ni secretos.

## Acciones

1. Trigger **Manually trigger a flow** con las entradas anteriores.
2. Condition: FlowName pertenece a PA-01..PA-05 y ErrorCode está en la allowlist controlada.
3. Compose DeadLetterKey determinista con FlowName + FlowRunId + FailureStage + ErrorCode.
4. **Get items — MM_IntegrationDeadLetter** filtrando por DeadLetterKey, Top Count 1.
5. Si existe, no duplicar; si no existe, **Create item** con Status=`OPEN`, los campos técnicos mínimos y CreatedAt.
6. Responder al invocador con Accepted/Existing y DeadLetterKey; no propagar detalle sensible.
7. En caso de fallo de la propia lista, dejar que la ejecución falle y conservar solo el error técnico estándar del conector; no intentar escribir recursivamente otra dead-letter.

## Pruebas

- Misma clave repetida: un único registro.
- ErrorCode fuera de allowlist: rechazado.
- No aparecen secretos ni mensajes completos en inputs/outputs/run history.
- PA-04 no toca la biblioteca RAW.


## Contrato de aplicación cerrado — allowlist ErrorCode (2026-12-22)

Única lista de escritura: MM_IntegrationDeadLetter GUID 818151b5-b90f-4835-9121-fe8e262baddf. Biblioteca de referencia MarianMadrid_RegistroFiscal list GUID e5041520-5d71-46fa-9553-cb2c74faaf01; Drive ID b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B. Conector estándar SharePoint + Child Flow. Cero HTTP/Premium. Estado inicial OFF/Stopped.

Allowlist exacta, ordinal y case-sensitive: ROUTE_NOT_ALLOWED; DOCUMENT_ROUTE_NOT_ALLOWED; OBSERVATION_KEY_NOT_FOUND; PA01_EVENTS_READ_FAILED; PA01_EVENTS_WRITE_FAILED; PA02_EVENTS_READ_FAILED; PA02_FILE_PROPERTIES_READ_FAILED; PA02_RECONCILIATION_WRITE_FAILED; PA03_FILE_PROPERTIES_READ_FAILED; PA03_DOCUMENT_POLICY_REJECTED; PA04_DEADLETTER_WRITE_FAILED.

Significado: ROUTE_NOT_ALLOWED (PA-01 ruta/Drive/biblioteca no permitidos); DOCUMENT_ROUTE_NOT_ALLOWED (PA-03 ruta no canónica); OBSERVATION_KEY_NOT_FOUND (PA-02 evento no encontrado); PA01_EVENTS_READ_FAILED / PA01_EVENTS_WRITE_FAILED (lectura/escritura Events); PA02_EVENTS_READ_FAILED / PA02_FILE_PROPERTIES_READ_FAILED / PA02_RECONCILIATION_WRITE_FAILED (lectura Events, propiedades o escritura Reconciliation); PA03_FILE_PROPERTIES_READ_FAILED / PA03_DOCUMENT_POLICY_REJECTED (lectura propiedades o política de documento); PA04_DEADLETTER_WRITE_FAILED (reservado para observabilidad local, nunca invocar recursivamente). Los códigos de acción son códigos contractuales nuevos, no afirmaciones de errores runtime observados.

PATH_PERIOD_UNVERIFIED, DUPLICATE, MISSING_IN_SHAREPOINT y HASH_NOT_VERIFIABLE son resultados/estados, no ErrorCode de dead-letter. No aceptar Error.message, HTTP status libre, stack trace, alias, espacios, casing distinto ni código no listado.

Validar FlowName exactamente PA-01, PA-02 o PA-03; validar ErrorCode por igualdad exacta antes de SharePoint. DeadLetterKey = FlowName + ':' + FlowRunId + ':' + FailureStage + ':' + ErrorCode. RetryCount entero >=0. Consultar por igualdad exacta Top 1; si existe, responder Existing; si no, Create item Status=OPEN. Solo referencias técnicas mínimas. Nunca payload, PII, nombres, email, teléfono, NIF, tokens, secretos, error.message ni contenido de archivo. No escribir en RAW/Wix ni notificar. Si la lista falla, terminar; no dead-letter recursivo.

Pruebas de contrato: aceptar cada código; rechazar código desconocido, casing distinto, espacio final, null/vacío; deduplicar clave; rechazar RetryCount negativo/decimal/texto y FlowName fuera de lista; verificar ausencia de PII/payload/secretos. No ejecutar writes de QA en listas reales.