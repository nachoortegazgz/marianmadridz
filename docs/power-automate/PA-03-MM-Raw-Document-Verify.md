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
