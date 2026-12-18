# PA-03 — MM-Raw-Document-Verify

**Tipo:** Instant cloud flow, configurado como child flow de solución.  
**Trigger:** Manually trigger a flow con entradas tipadas mínimas.  
**Invocador:** PA-01 únicamente cuando Domain=`documents`.  
**Estado inicial:** OFF.

## Entradas permitidas

- `DriveId` (Text)
- `ItemId` (Text)
- `ObservationKey` (Text)
- `RelativePath` (Text)

No recibir bytes, contenido, NIF, nombre de persona, token ni URL arbitraria.

## Acciones

1. Trigger **Manually trigger a flow** con las cuatro entradas.
2. Condition: validar que RelativePath empieza exactamente por `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/` y contiene partición AAAA/MM. Rechazar prefijos QA y cualquier segmento adicional.
3. SharePoint **Get file properties** con el ItemId en la biblioteca canónica.
4. Comprobar que el elemento existe, es archivo, y que tamaño y extensión están dentro de la política documental aprobada.
5. No descargar el contenido. No recalcular SHA-256 dentro de Power Automate.
6. Si el writer Wix proporciona un recibo autenticado con hash y read-back, registrar solo la referencia técnica y el estado. Hasta entonces resultado `HASH_NOT_VERIFIABLE`.
7. Responder al flujo invocador con Result, ErrorCode y ObservationKey, sin datos de documento.

## Invocación desde PA-01

Después de crear observación para Domain=`documents`, usar **Run a Child Flow** y pasar los cuatro campos. Configurar run-after para capturar fallo y llamar PA-04.

## Pruebas

- Ruta documents permitida y metadatos válidos: resultado técnico sin afirmar hash.
- Ruta de otro dominio o QA: REJECTED.
- ItemId no existente: MISSING_IN_SHAREPOINT.
- Run history no contiene bytes ni datos personales.
- No se ejecutan acciones de modificación de archivos.


## Live implementation — 2026-12-18

Created in solution `MM_RawSource_Integration`; flow ID `28f4d409-9c3b-4db6-1ab0-b3db774c2c03`; read-back state **Stopped**.

- Manual child-flow trigger requires DriveId, ItemId, ObservationKey and RelativePath.
- Accepts only the canonical drive and the Documents RAW route with a six-segment relative path and year/month in the current configured range.
- Reads library file properties only; never downloads content or recalculates SHA-256.
- Returns `HASH_NOT_VERIFIABLE` after a successful metadata read; invalid route returns `REJECTED`.
- Uses standard SharePoint solution reference `new_sharedsharepointonline_71791`. No run has been triggered.
- **Not certified:** approved file-size and extension limits are not present in the source contract and are not enforced. The route expression and real trigger-to-child-flow contract still require runtime tests before activation.


## Negative-path runtime test — 2026-12-18

Temporarily started only for a safe invalid-route test. Input used an invalid DriveId/path and synthetic ObservationKey `QA-PA03-INVALID-ROUTE`; response was HTTP 200, `Result=REJECTED`, `ErrorCode=DOCUMENT_ROUTE_NOT_ALLOWED`, `FileExists=false`. The SharePoint metadata action was not entered. Flow was immediately stopped; live state read-back is **Stopped**. Valid-route runtime test remains pending a real QA file/metadata fixture.

Run history read-back: run `08584039984785859538371635595CU10` completed **Succeeded**. The trigger response above confirms the expected REJECTED result; this is only a negative-path test, not a valid-document test.
