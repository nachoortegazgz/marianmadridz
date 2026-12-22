> **AUDITORÍA HISTÓRICA — 2026-12-13.** Los gates, permisos y árbol RAW de esta captura no acreditan el tenant actual ni gobiernan la arquitectura externa 2026-12-22. Consultar el contrato Wix→SharePoint y verificar lecturas live antes de cualquier cambio.

# Consolidación de gates vigentes — RAW, Wix, SharePoint, Power Platform y normativa

Fecha: 2026-12-13  
Base: main en 98644f0fd806e6e0e3de77290ac069a64e12501c  
Estado: AUDITORÍA ACTUALIZADA · VARIOS GATES CERRADOS EN DOCUMENTACIÓN/CMS · RELEASE NO-GO

## Resumen ejecutivo

- Wix RawSourceOutbox existe en revisión 19, tiene 35 campos y cero registros. serialized es TEXT cifrado e inmutable; payload es OBJECT sin cifrar y debe contener solo un puntero técnico no sensible. attempt y transportItemId son opcionales y de recibo.
- La política efectiva de elementos de RawSourceOutbox es PRIVILEGED en lectura, inserción, actualización y borrado. Se cambió de CMS_EDITOR a PRIVILEGED y se verificó por read-back. No se crearon ni modificaron registros. Las colecciones operativas/fiscales críticas revisadas también devuelven PRIVILEGED.
- El código main actual deja el payload original completo solo dentro de serialized cifrado; payload contiene storageField=serialized y contentChecksum. La revisión de privacidad de main 98644f0 supersede el mapping anterior de PR #1323 que duplicaba rawPayload en el campo no cifrado.
- SharePoint: ambos perfiles enumeran las ocho raíces aprobadas de MarianMadrid_RegistroFiscal. El perfil principal puede enumerar 01/02/03/04/06/08, pero no 05_Paquetes_Gestoria_Trimestral ni 07_Laboral_RD8_2019. El perfil admin puede enumerar las ocho. Las ACL de 05/07 exponen Owners; no se ha acreditado la identidad ni el acceso de gestoría.
- Q2: inventario estático de ocho handlers terminado; claims son idempotencia/fencing por evento, no orden global. Ningún handler productivo llama al RAW writer; el marker no es captura RAW.
- N1–N5: contraste normativo incorporado en auditoría separada. El plazo SIF para obligados del art. 3.1 RD 1007/2023 es 06-10-2028 por RDL 43/2026; factura electrónica B2B mantiene 12/24 meses (06-10-2027 / 06-10-2028). Requiere validación de gestoría.
- El secuenciador atómico global sigue sin implementarse ni conectarse. El outbox actual asegura idempotencia determinista por eventKey, no sequence/previousHash.
- Power Automate PA-01…PA-05 no se han inspeccionado administrativamente en esta sesión; no hay acción/conector de administración Power Platform disponible.
- Wix Runtime → SharePoint Graph E2E no se ha ejecutado. EXTERNAL_INTEGRATION_READ_ONLY=true se mantiene; no se habilita producción.

## 1. Wix CMS — esquema, cifrado y permisos efectivos

Read-back Wix actual:
- Collection: RawSourceOutbox, tipo NATIVE, revisión 19, 35 campos.
- Conteo strongly consistent: 0.
- serialized: TEXT, required, encrypted=true, immutable=true.
- payload: OBJECT, required, encrypted=false.
- attempt y transportItemId: optional=true, immutable=true; solo recibo.
- Otros campos obligatorios incluyen recordType, contentChecksum, occurredAt, eventId, createdAt, environment, status, serialized, fileName, relativePath, sourceDomain, eventKey, eventType, idempotencyKey y schemaVersion.

Contrato actual de código:
- serialized conserva el envelope canónico original completo y su rawPayload.
- payload solo contiene un puntero no sensible a serialized y el contentChecksum; no duplicar datos personales ni rawPayload ahí.
- Reservas y recibos son filas inmutables separadas; los campos attempt/transportItemId se escriben solo en el recibo.
- El checksum cubre el envelope serializado, no un payload transformado.

Permisos:
- RawSourceOutbox: itemRead/itemInsert/itemUpdate/itemRemove = PRIVILEGED; specialPermissions vacío. Cambio de CMS_EDITOR a PRIVILEGED aplicado y leído de vuelta.
- También devuelven PRIVILEGED en las cuatro acciones: ControlOperativo, AeatFiscalLedger, AeatFiscalOutbox, MovimientosCaja, LibroAsientosContablesDetalle, RegistrosHorariosStaff, HistoricoCierresZ, MapaStaff y CitasF2.
- src/backend/dataAccess.js utiliza auth.elevate para operaciones Wix Data del backend.
- No se ha hecho insert/read-back de RawSourceOutbox; memoryStore/CI no equivalen a Runtime.

## 2. SharePoint — raíces y acceso efectivo

Biblioteca: MarianMadrid_RegistroFiscal. Ambos perfiles enumeran las ocho raíces:
01_Facturacion_Emitida; 02_Facturacion_Recibida_Proveedores; 03_Cierres_Z_Diarios; 04_Libros_Registro_AEAT; 05_Paquetes_Gestoria_Trimestral; 06_Inventario_y_Stock; 07_Laboral_RD8_2019; 08_Auditoria_y_Trazabilidad.

Prueba de enumeración directa:
- Perfil principal: lectura correcta de 01, 02, 03, 04, 06 y 08; 404 itemNotFound en 05 y 07.
- Perfil admin: lectura correcta de las ocho raíces.
- Permisos leídos con perfil admin en 05 y 07: grupo Owners y principal de tenant/owner; no se expone principal de gestoría ni grupo Members.
- No se han cambiado ACL de SharePoint.

Límites:
- La enumeración con el conector SharePoint de usuario no prueba la identidad app-only de Wix Runtime.
- Los valores de SECRETS.GRAPH_SITE_ID y SECRETS.GRAPH_DRIVE_ID no se han leído; no se afirma que el Graph writer esté apuntando a MarianMadrid_RegistroFiscal.
- No están acreditadas políticas de retención, auditoría, bloqueo de borrado ni permisos efectivos del gestor, trabajadores o representantes.

## 2 bis. Graph destination guard — follow-up de código (2026-12-13)

La inspección de `sharePointGraph.js` confirma que el código usa `SECRETS.GRAPH_SITE_ID` y `SECRETS.GRAPH_DRIVE_ID`; no contiene constantes `RAW_QA_SITE_ID`/`RAW_QA_DRIVE_ID`. `RAW_QA_LIBRARY_NAME` apunta a `TARGET_LIBRARY_NAME = MarianMadrid_RegistroFiscal`. Los valores de Secrets Manager no se han leído y no se afirma que el destino Runtime esté probado.

Los IDs canónicos se verificaron de forma independiente mediante `get_site` y `list_site_drives`:
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- Biblioteca: `MarianMadrid_RegistroFiscal`.

El PR #1333 está mergeado en main (`d30262dcd4af9e9b2e0c832f9374ca304dcf6cba`): comparación exacta de los secretos contra esos IDs antes de solicitar token Graph en C3, RAW JSON y binario. `getSharePointConfigurationStatus()` devuelve únicamente `targetMatchesCanonical` (booleano), nunca los valores secretos. CI de PR y post-merge pasó. Falta desplegar el código en Wix y leer ese estado en Runtime; hasta entonces el destino efectivo sigue OPEN.

La inspección física con perfil admin confirma que `_QA_SINTETICO` no existe bajo 05, 06, 07 ni 08. El transporte usa `syntheticQaPath()` y `resolveExistingFolder()`; por tanto, debe fallar cerrado hasta que se apruebe ACL y se provisionen esas rutas. No se crearon carpetas ni se hicieron escrituras Graph.

## 2 ter. P1-01 — lectura física de separación RAW / derivados

La lectura posterior con perfil administrador confirma las ocho raíces 01–08. El perfil operativo enumera 01/02/03/04/06/08; no enumera 05 ni 07 por ACL, aunque ambas raíces existen.

- 08 contiene `01_Fuentes_Atomicas_Raw` con ocho subcarpetas de dominio.
- 06 contiene `03_Fuentes_Atomicas_Raw/Movimientos_Fuente`.
- 07 contiene `01_Fuentes_Atomicas_Raw` y el árbol histórico `2026/Registros_Horarios_Mensuales`.
- 05 contiene `2026-T4` y tres subcarpetas de derivados.
- Las carpetas RAW y derivadas inspeccionadas estaban vacías; no se movió histórico.

El transporte exige `_QA_SINTETICO` bajo 05/06/07/08 y los segmentos año/mes dentro de las rutas RAW. Ninguno está provisionado. `resolveExistingFolder()` no crea carpetas, por lo que las rutas sintéticas fallan cerrado. No crear hasta cerrar ACL.

ACL observada en lectura:
- 05/07: Owners propietario; el perfil operativo no puede enumerar.
- RAW 08: Owners propietario, Members lectura.
- RAW 06: Owners propietario, Visitors lectura, Members escritura.

La auditoría P1-01 está en `docs/audits/2026-12-13-P1-01-SHAREPOINT-PHYSICAL-SEPARATION-READBACK.md`. El mapa físico de raíces está actualizado; aprovisionamiento QA permanece bloqueado por P1-02.

## 2 quater. P1-02 — permisos e identidades

La lectura ACL con perfil administrador confirma:
- 05 y 07: Owners propietario y buzón del sitio propietario; no se acredita acceso de gestoría. El perfil operativo no puede enumerarlas.
- RAW 08: Owners propietario, Members lectura.
- RAW 06: Owners propietario, Visitors lectura, Members escritura.
- En la raíz de biblioteca hay un principal directo no clasificado con roles vacíos; no se elimina sin confirmación.
- Los perfiles `admin@` y `marian@` tienen lectura efectiva diferente, pero no se ha probado membresía directa en grupos. El buzón del sitio no es la cuenta operativa `marian@`.
- No se ha verificado el grant app-only `Sites.Selected` en el sitio canónico.
- `get_sensitivity_labels` devuelve catálogo vacío. El conector actual no expone políticas de retención, Audit, preservación ni protección contra borrado.

P1-02 está auditado en lectura, pero las correcciones ACL quedan bloqueadas hasta identificar por correo al gestor y aprobar roles. La matriz propuesta está en `docs/audits/2026-12-13-P1-02-SHAREPOINT-PERMISSIONS-AUDIT.md`. No se cambió ninguna ACL, grupo, grant o política.

## 3. Secuenciador RAW

Contrato objetivo: sequence monotónica, eventKey, eventChecksum, previousHash, entryHash versionado, reserva idempotente y recuperación fenced.

Estado:
- rawSourceOutbox usa _id determinista por eventKey y recibo separado. Esto no asigna una secuencia global ni previousHash.
- ControlOperativo tiene payload/version y el código ya usa patch condicionado/version fencing para otros tipos de control. Es un candidato de almacenamiento para una cabecera dedicada, pero no se ha probado la semántica de carrera Wix en Runtime.
- La documentación Wix describe filtros condicionales y operaciones bulkPatch, pero no basta para certificar por sí sola la linealizabilidad del SET_FIELD condicional bajo concurrencia.
- No se ha creado un controlType/registro de secuenciador ni se ha conectado al writer. No se ha generado una cadena de prueba con dos procesos concurrentes.

Criterios obligatorios antes de cerrar:
1. Implementar head y chain-entry append-only con un solo pending y CAS versionado.
2. Persistir reserva completa y recuperar tras crash entre cada transición.
3. Probar N escritores simultáneos, misma eventKey/mismo checksum, misma key/checksum distinto, stale owner, CAS perdido, read failure y recuperación.
4. Demostrar secuencias únicas, sin huecos no explicados, previousHash correcto y ningún evento posterior adelantándose a un pending.
5. Mantener RAW chain separada de la cadena SIF fiscal.

## 4. Wix events / Q2 / captura RAW

La matriz estática de ocho handlers está en 2026-12-13-Q2-WIX-EVENT-EFFECT-MATRIX.md. Los claims por eventId/type dan fencing/idempotencia de replay; no garantizan orden global ni exactly-once. CitasF2 es proyección, Wix Catalog V3 es autoridad de stock, ORDER_CREATED correlaciona, pagos/refunds tienen rutas fiscales diferenciadas y los reembolsos generan nuevos movimientos.

No se encontró consumidor productivo de writeRawSourceEvent/writeRawSourceEventCore. El marker de _runClaimedWixEvent es metadato y no copia el payload original. La captura RAW previa a normalización continúa abierta.

Los contratos estáticos y tests SDK Wix documentados (Bookings V2/eCommerce, Cart, Transactions y TPV) no equivalen a pruebas de emisión real de Wix Runtime ni a fixtures auténticas.

## 5. N1–N5 legal

Ver docs/audits/2026-12-13-BOE-FISCAL-LABOR-DATA-GATES.md.

Puntos críticos:
- SIF: RDL 43/2026 vincula el plazo de adaptación de obligados del art. 3.1 RD 1007/2023 al plazo de 24 meses del RD 238/2026. Orden HAC/1028/2026 entró en vigor 06-10-2026; plazo SIF resultante 06-10-2028.
- Factura electrónica B2B: 06-10-2027 para volumen superior a 8M y 06-10-2028 para el resto.
- RAW chain no es SIF chain; el secuenciador RAW no acredita Veri*Factu.
- Jornada laboral: conservación 4 años y disponibilidad para trabajadores, representantes e Inspección; la ACL actual de 07 no demuestra esos accesos.
- Gestoría debe confirmar obligado, SII/exclusiones, sistema que expide facturas, volumen de operaciones, declaración responsable del productor, retención y protección de datos.

## 6. Power Automate / M365

PA-01…PA-05 siguen sin inspección administrativa. No hay herramienta de administración Power Platform disponible en esta sesión; la existencia de conexiones SharePoint no acredita flows. Para cerrar se requiere export de solución/flows o acceso de administración autorizado, con triggers, estados, owners, connection references, DLP, run history y dependencias.

Tampoco se ha probado el grant app-only del sitio canónico desde Wix Runtime, ni retención/audit/deletion protection en el tenant.

## 7. Gates de salida

| Gate | Estado |
|---|---|
| Outbox schema revision 19 / zero records | READ-ONLY PASS |
| Outbox item permissions PRIVILEGED | PASS (read-back) |
| Outbox adapter mapping / encrypted raw payload | CODE MAIN; offline tests, Runtime untested |
| Sensitive Wix CMS collections reviewed | PARTIAL PASS (10 collections) |
| SharePoint eight root folders exist | READ-ONLY PASS |
| SharePoint effective access gestor / Marian 05 & 07 | OPEN |
| SharePoint retention/audit/deletion protection | OPEN |
| Graph app-only grant and actual Wix Runtime destination | OPEN |
| Atomic global RAW sequencer | OPEN / NOT IMPLEMENTED |
| Q2 static event effect matrix | PASS |
| RAW event producers/capture | OPEN / NOT CONNECTED |
| Wix Runtime → Graph E2E | NOT RUN |
| Power Automate PA-01…PA-05 | NOT INSPECTED |
| Legal/gestoría acceptance | OPEN |
| Production | NO-GO |

## Seguridad

- EXTERNAL_INTEGRATION_READ_ONLY=true.
- No Wix outbox records created; count remains zero.
- No SharePoint files/folders/ACLs or historical records changed.
- No producers, writers, cron, webhooks, Power Automate flows, payments, refunds, AEAT or production integration enabled.
- No historical ledgers, labor records or finalized closes edited, moved or deleted.
