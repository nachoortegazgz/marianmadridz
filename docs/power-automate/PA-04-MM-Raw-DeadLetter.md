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
