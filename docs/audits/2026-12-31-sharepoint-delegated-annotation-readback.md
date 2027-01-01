> **EVIDENCIA HISTÓRICA — 2026-12-31:** esta lectura corresponde al SHA indicado en el cuerpo y precede a la autorización del propietario de 2027-01-01. No usar sus afirmaciones de writer cerrado como estado actual. La decisión vigente está en [STATE-NOW](../STATE-NOW.md); el gate independiente de executionTraces permanece cerrado.

# Evidencia de anotación sintética SharePoint — 2026-12-31

## Resultado

**PASS para escritura delegada manual y lectura posterior.** No es una prueba del writer app-only de Wix ni de sincronización automática.

- Sitio: `MarianMadridCumplimiento` — `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.
- Biblioteca canónica: `MarianMadrid_RegistroFiscal`.
- Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- Carpeta: `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/2026/12`.
- Item ID de carpeta: `01KPIOMP4PYMGK7Z4KMZHJLUXFS5WL4I2Z`.
- Cuenta escritora: `Marian Madrid` (conector Microsoft SharePoint delegado).
- ACL observada en la carpeta: Propietarios=`owner`; Integrantes=`read`; Admin Marian Madrid=`write`; Marian Madrid=`write`; Contable Chester=`read`. No aparece un principal de aplicación en la ACL del elemento. Esta ACL delegada no demuestra ni descarta el grant app-only `Sites.Selected` a nivel de sitio.

## Canario creado y read-back

- Archivo: `PRUEBA-20261231-SP-ANNOT-001.json`.
- Item ID: `01KPIOMP3A253T7X77NVH23EEUTSZQBTNJ`.
- Creado: `2026-12-31T01:29:33Z`.
- Tamaño: 571 bytes.
- Marcador explícito: `PRUEBA-20261231-SP-ANNOT-001`.
- Naturaleza: `SYNTHETIC_TEST`; sin datos personales ni transacciones.
- Fetch posterior devolvió el contenido completo esperado y la enumeración de la carpeta devolvió el mismo item.
- SHA-256 local del artefacto y del contenido recuperado: `a78eb1ad4584d7d530d92a8ca3798b6d249e00438f4088cac5d28aec33b7952e` (coincidencia exacta).
- [Abrir el archivo en SharePoint](https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento/MarianMadrid_RegistroFiscal/08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/2026/12/PRUEBA-20261231-SP-ANNOT-001.json).

El primer intento de carga por ruta de biblioteca predeterminada fue eliminado inmediatamente. La consulta posterior a esa biblioteca y ruta devolvió cero elementos. El archivo definitivo se cargó mediante el Drive ID canónico y el ID exacto de carpeta; no se creó una biblioteca paralela.

## Segundo destino: Ejecuciones

También se verificó la ruta de código actual:
`08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones/2026/12`.

- La carpeta existe (item ID `01KPIOMP3QM7FLAFXH6ZDZYYR5BLQKTMC7`).
- La ACL delegada observada es la misma que en QA_Annotations.
- La presencia de carpeta y permisos de usuarios no acredita el permiso de aplicación Wix.

## Gates de código y alcance

En `main@ffda9332c7af3f5d16a7a41f9f055100e1a919f0`:

- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`: writer general y cron permanecen cerrados.
- `EXECUTION_TRACES_SYNC_ENABLED=false`: writer manual Wix de trazas permanece cerrado.
- El código vigente usa el dominio `executionTraces` y la colección `TrazabilidadEjecuciones`; `projectExecutionTrace` acepta tanto `SYNTHETIC_TEST` como `OPERATIONAL_TRACE`. Por ello, levantar simplemente el flag no sería una apertura limitada a anotaciones sintéticas.
- El antiguo `QAE2ESimulaciones` / writer QA no existe en el contrato actual y no debe recrearse.
- No se ejecutó Wix Runtime, `runSharePointAppOnlyPreflight`, el writer app-only, sync, cron ni Power Automate.
- No se modificaron ACL, grants, secretos, configuración, Wix CMS, TPV, Bookings ni AEAT.

## Decisión operativa

Queda habilitado y demostrado el canal **manual delegado** para anotar evidencias sintéticas en la ruta canónica `QA_Annotations`.

No queda habilitado el writer Wix app-only. Para una apertura de pruebas desde Wix se necesita un cambio estrecho que filtre exclusivamente `recordNature=SYNTHETIC_TEST` y marcadores `PRUEBA-`, mantenga la ejecución manual owner/manager-only y preserve cerrado el runner general. Después se debe ejecutar preflight y un upload/read-back SHA-256 desde Wix Runtime. No convertir la prueba delegada de este informe en prueba del writer Wix.

**Release:** NO-GO sin cambios.
