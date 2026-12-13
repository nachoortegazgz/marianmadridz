> **RECTIFICACIÓN VIGENTE — 2026-12-13:** este documento contiene observaciones históricas del sitio QA externo `marianmadrid-QA-Sintetico-Integraciones/Documents`. Ese recurso está revocado para este proyecto. El único destino es `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal`. No ejecutar procedimientos ni reutilizar IDs, rutas, grants o errores 403 de aquel recurso. El propietario comunicó posteriormente que ambos perfiles SharePoint fueron reconectados y sus permisos ampliados. Ver [STATE-NOW](../STATE-NOW.md) y [auditoría de reconciliación](2026-12-13-DOCUMENTATION-RECONCILIATION.md). El contenido que sigue se conserva exclusivamente como evidencia del corte histórico indicado.

---

# Ejecución M365 y capa externa — 2026-12-13

## Baseline
- Repositorio: `nachoortegazgz/marianmadridz`.
- HEAD de `main`: `6110f9d49d4f6126fae6d8cbdf2276f537d38105` (incluye PR #1250).
- Intervención externa: solo lectura. No se modificaron secretos, permisos, listas, carpetas, colecciones, flujos, datos ni históricos.

## Resultados

### Wix
- `GetSiteContext`: Marian Madrid Peluquería y Estética, Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado Draft, Editor clásico y Velo habilitado.
- GET Wix Data Collections: HTTP 200; 44 colecciones. No existe `RawSourceOutbox` / `RAW Source Outbox`.
- Existen `RegistroIntegracion` y `AeatFiscalOutbox`, pero no satisfacen el contrato RAW. No reutilizar ni redirigir esas colecciones.
- No se creó ni modificó ninguna colección. No se identificó un sitio Wix QA independiente.

### SharePoint histórico
- Sitio `MarianMadridCumplimiento` y biblioteca `MarianMadrid_RegistroFiscal` localizados.
- Raíz: seis carpetas (`01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `06_Inventario_y_Stock`, `08_Auditoria_y_Trazabilidad`).
- El mapa canónico aprobado exige exactamente ocho raíces funcionales: las seis visibles más `05_Paquetes_Gestoria_Trimestral` y `07_Laboral_RD8_2019`. Estas dos últimas no aparecieron en la lectura actual y quedan pendientes de provisión en el Drive exacto. `09_Eventos_Operativos_Raw` está expresamente prohibida. `_QA_SINTETICO` no es una novena raíz: el QA se mantiene en el sitio aislado `marianmadrid-QA-Sintetico-Integraciones`.
- Inspección de hijos inmediatos: `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw` existe; `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` existe con ocho subcarpetas (`01_Reservas`…`08_Documentos`), todas con `childCount=0`. `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente` también devuelve `childCount=0`. No se observó `07_Laboral_RD8_2019` como raíz de la biblioteca histórica.
- Las consultas recursivas posteriores encontraron throttling HTTP 429; el inventario completo queda PARCIAL. No se modificaron carpetas ni archivos.
- La lectura de permisos de biblioteca devolvió grupos/identidades con `roles: []`; no certifica acceso efectivo del gestor, cuentas nominadas ni principal app-only.

### SharePoint QA
- El aprovisionamiento anterior documenta el sitio aislado `marianmadrid-QA-Sintetico-Integraciones`, biblioteca `Documents`, grant app-only `Sites.Selected: write` y árbol sintético de 37 carpetas/diez rutas terminales.
- En esta sesión, `list_site_drives` sobre el sitio QA devolvió HTTP 403. No se pudo repetir el read-back con la identidad disponible. No se intentó crear carpetas/archivos como alternativa.

### Código RAW
- `sharePointGraph.js` separa el transporte RAW del C3. RAW usa constantes dedicadas para el sitio QA, Drive y biblioteca `Documents`; no consume los secretos de destino C3.
- RAW exige `environment === "synthetic-qa"`, SHA-256 previo, allowlist, `EXTERNAL_INTEGRATION_READ_ONLY` desactivado, bandera QA, token app-only, resolución de carpetas existentes, creación create-only (`conflictBehavior=fail`) y read-back SHA-256.
- El transporte C3 trimestral sigue separado, usa `MarianMadrid_RegistroFiscal` y el perfil de secretos C3; no es el canal de hechos fuente.
- `rawSourceWriter.js`, `rawSourceOutbox.js` y `rawSourceRecovery.js` implementan reserva determinista, recibo separado y recuperación. No se ha demostrado ejecución Runtime.
- `sharePointGraph.contract.test.mjs` fija contractualmente el writer RAW al sitio QA y a `Documents`.
- El wrapper público `rawSourceWriter.js` aplica `EXTERNAL_INTEGRATION_READ_ONLY` antes de reservar en CMS; con el latch activo devuelve `RAW_WRITER_EXTERNAL_READ_ONLY` sin reserva ni transporte. El core de pruebas está separado y no es una entrada Runtime prevista.
- No se encontró conexión del wrapper a productores de dominio Wix Runtime. No hay captura de eventos operativa.
- `EXTERNAL_INTEGRATION_READ_ONLY=true` permanece como barrera. No se añadió bandera ni se habilitó el writer.
- La búsqueda de callers en el repositorio encuentra `writeRawSourceEvent`, `createRawSourceOutboxAdapter` y `recoverPendingRawSourceEvents` solo en sus definiciones, tests y documentación; no hay wiring a los handlers Wix ni a un job de Runtime. El adaptador apunta a `RawSourceOutbox`, colección que falta en CMS. Por tanto, el código RAW actual es una implementación aislada/offline, no un capturador activo.

### Power Automate / Power Platform
- Las conexiones administrativas Power Automate Management y Power Platform Admin V2 constan como creadas/autenticadas por confirmación previa del propietario; no se solicitó reconexión.
- Esta sesión no expone acciones invocables para enumerar entornos, soluciones, flows, connection references, owners, DLP, ejecuciones o modificar flujos.
- No se afirma que el entorno esté vacío ni que PA-01..PA-05 estén creados. No se crearon conexiones duplicadas, soluciones o flujos; mantener los existentes Off hasta auditoría.

## Correcciones documentales en esta rama
1. `docs/STATE-NOW.md`: registra revalidación en vivo, throttling, bloqueo de acceso QA y límites de Power Automate.
2. `docs/architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md`: elimina la instrucción obsoleta de ejecutar `Provision-MarianaMadridFiscalFolders.ps1` contra el sitio histórico para aprovisionar QA. El árbol QA consta como provisionado; no duplicar carpetas.
3. `docs/audits/2026-12-13-SHAREPOINT-QA-GRANT-AND-WRITER-SINGLE-SOURCE.md`: addendum supersede el diagnóstico anterior a PR #1245 que atribuía al writer RAW el nombre de biblioteca histórico. El código actual usa sitio QA + `Documents`; `MarianMadrid_RegistroFiscal` corresponde al transporte C3.

## Checklist consolidada

| ID | Tarea | Estado | Evidencia / bloqueo |
|---|---|---|---|
| M365-01 | Sitio y biblioteca histórica | HECHO | Sitio/Drive resueltos; raíz leída. |
| M365-02 | Inventario físico recursivo | PARCIAL | Raíz e hijos inmediatos; 429 impidió completar recursión. |
| M365-03 | QA y diez rutas terminales | PARCIAL | Aprovisionamiento/read-back previo documentados; 403 impidió revalidación actual. |
| M365-04 | ACL efectiva de gestor, cuentas, sistema y app | PENDIENTE | `roles: []`; requiere inspección administrativa nominal. |
| M365-05 | Versionado, retención, Records Management, auditoría y DLP | PENDIENTE | Sin read-back administrativo actual. |
| M365-06 | Token app-only y grant desde Wix Runtime | PENDIENTE | Grant QA previo documentado; token y operación desde Wix no probados. |
| EXT-01 | Contratos raw por dominio y productores | PARCIAL | Envelope/outbox/transporte comunes; falta inventario completo, schemas por dominio y round-trip. |
| EXT-02 | Provisionar `RawSourceOutbox` en Wix aprobado | BLOQUEADO | Ausente en 44 colecciones; destino Wix Draft vs sitio QA no decidido. |
| EXT-03 | Exportación sin transformaciones | PARCIAL | C3 agregado y excluido; writer RAW separado. Falta cobertura Runtime por productor. |
| EXT-04 | Outbox, idempotencia, recuperación y recibos | PARCIAL | Implementación estática/tests presentes; CMS y Runtime pendientes. |
| EXT-05 | E2E Wix→Graph→SharePoint→SHA-256 | BLOQUEADO | Outbox ausente, read-only activo, acceso QA no revalidado. |
| PA-01 | Inventario entorno, soluciones y flows | BLOQUEADO POR HERRAMIENTA | Conexiones confirmadas; no hay acciones invocables en esta sesión. |
| PA-02 | Triggers, acciones, refs, DLP y owners | PENDIENTE | Requiere export de Solution/flows o superficie administrativa invocable. |
| PA-03 | Flujos auxiliares sin escritor duplicado | PENDIENTE | Diseño existe; no desplegar hasta auditar lo existente. |
| EXT-06 | Formatos, derivados y acuses de gestoría | PENDIENTE | Requiere validación de gestoría. |
| M365-07 | Gate producción, retención y protección borrado | PENDIENTE | No mover, modificar ni eliminar históricos en producción real. |

## Próxima secuencia segura
1. Recuperar acceso de lectura QA con identidad autorizada y verificar Drive, árbol y ACL sin escribir.
2. Completar inventario recursivo del histórico en lotes respetando `Retry-After`; documentar colisiones sin mover ni renombrar.
3. Aprobar mapa físico raw/derivados y ACL por identidad; separar laboral.
4. Decidir destino Wix de `RawSourceOutbox` (sitio Marian Madrid Draft o sitio Wix QA independiente) antes de crearla.
5. Habilitar acceso administrativo verificable a Power Automate o recibir export de solución; auditar antes de modificar.
6. Implementar schemas raw por dominio y pruebas round-trip/negativas, sin normalizadores ni agregadores.
7. Solo tras los gates anteriores, ejecutar prueba sintética controlada, sin cobros, AEAT ni notificaciones, y retirar la bandera al terminar.

## Invariantes
- No transformar ni clasificar hechos originales antes de almacenarlos.
- El gestor genera libros, asientos, conciliaciones e informes en zona derivada separada.
- Wix es el único escritor directo de datos/artefactos; Power Automate queda limitado a alertas y conciliación.
- Antes del despliegue real se permiten altas, modificaciones y borrados únicamente para pruebas controladas. En producción real no se moverán, modificarán ni eliminarán históricos.
- No habilitar producción por fusionar documentación o superar tests offline.

**Dictamen:** inspección y reconciliación documental realizadas; configuración M365 y E2E siguen NO-GO.


## Rectificación posterior: biblioteca SharePoint del proyecto — 2026-12-13

La biblioteca correcta es `MarianMadrid_RegistroFiscal` en el sitio `MarianMadridCumplimiento`; `Documentos` no se utiliza en este proyecto. La revisión de la sesión que enumeró el sitio QA separado y su biblioteca `Documents` no constituye verificación del destino del proyecto. La raíz canónica se leyó correctamente y contiene las ocho raíces aprobadas. La carpeta `_QA_SINTETICO` no existe allí. El código RAW sigue apuntando al sitio/biblioteca equivocados y queda bloqueado por `EXTERNAL_INTEGRATION_READ_ONLY=true`. No se crearon carpetas ni archivos, no se alteraron ACL y no se tocaron históricos. Corregir el destino de código y aprobar el grant app-only del sitio canónico antes de cualquier prueba de escritura.



## Addendum de consolidación y evidencia vigente — 2026-12-13

La evidencia inicial de esta auditoría indicaba que `RawSourceOutbox` no aparecía en las 44 colecciones enumeradas. Esa observación corresponde al estado anterior a su creación. La colección fue creada y confirmada posteriormente por Wix el 2026-12-13T12:29:59.603Z; la evidencia y sus límites se documentan en [Pausa técnica RAW Wix–M365](2026-12-13-WIX-RAW-TECHNICAL-PAUSE.md) (PR #1287, integrada en `9f9d9be7b32027cbb39bb97fb3984c097c76310d`).

La creación del esquema no demuestra aislamiento Preview/Live, conexión de productores, registros reales, escritura en SharePoint ni read-back SHA-256. Se mantiene NO-GO para E2E y producción. El enlace se resuelve dentro de `docs/audits/` y apunta al archivo versionado existente.


## Latest addendum — current Wix and SharePoint read-back (2026-12-13)

The earlier 44-collection/no-outbox and six-root observations above are historical snapshots and are superseded:
- Wix RawSourceOutbox now reads revision 19, 35 fields, zero items. serialized is encrypted/immutable; payload is unencrypted and used only as a non-sensitive pointer. Item permissions read back PRIVILEGED for all four actions.
- Both SharePoint profiles enumerate all eight roots in MarianMadrid_RegistroFiscal. Direct folder reads: the primary profile succeeds on 01/02/03/04/06/08 and receives 404 on 05_Paquetes_Gestoria_Trimestral and 07_Laboral_RD8_2019; the admin profile reads all eight.
- The 05/07 permission listing shows Owners and tenant owner/app principal; gestor identity/membership is not evidenced.
- The Graph writer's deployed GRAPH_SITE_ID/GRAPH_DRIVE_ID values remain unread, so the canonical library discovery does not prove the actual Runtime target.
- No records/files were written and no SharePoint ACL changed. Only the RawSourceOutbox Data Permissions policy was tightened to PRIVILEGED. EXTERNAL_INTEGRATION_READ_ONLY=true.
