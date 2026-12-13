# Estado de pausa técnica — Wix RAW / M365 / SharePoint

**Fecha:** 2026-12-13  
**Estado global:** PAUSA TÉCNICA CONTROLADA · RELEASE NO-GO  
**Fuente operativa:** esta auditoría complementa y prevalece sobre los estados anteriores de `docs/STATE-NOW.md` que indiquen que `RawSourceOutbox` está pendiente de provisionar o que el árbol QA ajeno es el destino RAW canónico.

## 1. Resultado ejecutado en esta intervención

### Wix CMS — RawSourceOutbox

<badge>CREADA Y CONFIRMADA</badge>

- Sitio: **Marian Madrid Peluquería y Estética**.
- Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- Estado del sitio observado: `Draft`; Velo habilitado; región ES; zona horaria `Europe/Madrid`.
- Colección: `RawSourceOutbox`.
- Display name: `RAW Source Outbox — eventos originales`.
- Tipo devuelto por Wix: `NATIVE`.
- Revisión inicial: `1`.
- Creación confirmada por Wix el `2026-12-13T12:29:59.603Z`.
- La operación fue idempotente: se consultó la colección antes de crearla; no se reutilizaron `RegistroIntegracion` ni `AeatFiscalOutbox`.

Campos definidos:

| Campo | Tipo Wix | Requerido |
|---|---|---:|
| eventId | TEXT | Sí |
| eventType | TEXT | Sí |
| sourceModule | TEXT | No |
| sourceCollection | TEXT | No |
| sourceItemId | TEXT | No |
| occurredAt | DATETIME | No |
| traceId | TEXT | No |
| correlationId | TEXT | No |
| idempotencyKey | TEXT | Sí |
| schemaVersion | TEXT | Sí |
| payload | OBJECT | Sí |
| payloadHash | TEXT | No |
| contentChecksum | TEXT | No |
| deliveryStatus | TEXT | No |
| deliveryAttempts | NUMBER | No |
| nextAttemptAt | DATETIME | No |
| deliveredAt | DATETIME | No |
| lastDeliveryError | TEXT | No |
| environment | TEXT | No |
| testRunId | TEXT | No |
| createdAt | DATETIME | No |

Wix añadió los campos de sistema habituales (`_id`, `_createdDate`, `_updatedDate`, `_owner`).

**Permisos de colección devueltos:** `insert=ADMIN`, `update=ADMIN`, `remove=ADMIN`, `read=ADMIN`. No se concede acceso de lectura/escritura pública.

### Límites de la intervención

- Se creó únicamente el esquema de colección. **No se insertaron registros**, no se modificaron colecciones existentes, no se publicó el sitio, no se activaron pagos ni se ejecutaron procesos comerciales.
- La colección está provisionada, pero todavía no está conectada a productores Wix Runtime ni a un escritor operativo.
- El usuario confirma que los registros de pruebas en Wix Preview se guardan en sandbox. Se mantiene la regla de usar únicamente registros sintéticos y Preview/sandbox para cualquier QA.
- La creación del esquema CMS es una modificación estructural del sitio. No se ha certificado mediante prueba independiente que el esquema esté aislado entre Preview y Live; no debe inferirse que el aislamiento de registros implica aislamiento del esquema. Antes de cualquier publicación o escritura Live se debe verificar este límite en Wix.
- No se ha hecho read-back de un registro sintético ni se ha probado idempotencia/hash end-to-end.

## 2. Arquitectura e invariantes que siguen vigentes

1. RAW conserva el evento y los datos atómicos originales. La integración no calcula, clasifica, normaliza semánticamente ni elimina campos antes de persistir.
2. El gestor/contable procesa RAW y produce derivados en una zona separada. No se usa C3 como sustituto del RAW.
3. Un único escritor RAW previsto: Wix Runtime → Microsoft Graph → SharePoint.
4. Se mantienen exactamente las ocho raíces aprobadas. `09_Eventos_Operativos_Raw` está prohibida.
5. QA sintético separado de datos históricos y de operación real. No usar históricos como datos de prueba.
6. Los históricos no se mueven, modifican ni eliminan en producción real. Antes del despliegue real se permiten operaciones CRUD únicamente en pruebas controladas y aisladas.
7. `EXTERNAL_INTEGRATION_READ_ONLY=true` permanece activo. No habilitar escrituras externas ni E2E sin autorización explícita adicional y gates cerrados.
8. No activar flujos Power Automate como segundo escritor RAW.
9. No crear un segundo sitio Wix. El sitio actual es el entorno acordado para continuar con Preview/sandbox.
10. No publicar el sitio, habilitar pagos ni producir efectos externos durante esta pausa.

## 3. M365 / SharePoint — situación consolidada

- La biblioteca canónica del proyecto es `MarianMadrid_RegistroFiscal`, dentro de `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.
- Las ocho raíces aprobadas están presentes en la biblioteca canónica según la última evidencia reconciliada.
- La ubicación física QA dentro de esta biblioteca, su separación de los históricos y el grant app-only `Sites.Selected: write` para **este sitio canónico** siguen pendientes de acreditación. No reutilizar el sitio QA ajeno `marianmadrid-QA-Sintetico-Integraciones` ni su biblioteca `Documents`; la documentación anterior que los trataba como destino válido quedó revocada.
- Consentimiento de aplicación, permisos app-only y grant `Sites.Selected` limitado al sitio QA anterior fueron confirmados previamente, pero ese grant no prueba acceso al sitio canónico de cumplimiento.
- No se ha acreditado adquisición de token desde Wix Runtime, escritura en la biblioteca canónica, read-back ni SHA-256 extremo a extremo.
- No tocar ACLs, históricos ni rutas de producción durante esta pausa.

## 4. Power Automate

- No hay acciones administrativas invocables de Power Automate / Power Platform en esta sesión; no se han creado, editado ni activado PA-01…PA-05.
- PA-01 (facturas recibidas) y PA-04 (rutas mensuales QA) siguen siendo candidatos prioritarios de diseño, no flujos desplegados.
- PA-02 (Cierre Z), PA-03 (paquete trimestral derivado) y PA-05 (evidencia laboral) permanecen bloqueados por productores, contratos, QA y controles pendientes.
- Reanudar esta parte cuando se disponga de Power Automate Management/Power Platform Management con la cuenta autorizada o de una Solution exportada y sus connection references.
- Power Automate puede validar, alertar, conciliar o gestionar aprobaciones cuando esté autorizado; no debe convertirse en escritor alternativo de RAW.

## 5. Código y contratos

- `src/backend/rawSource/rawEnvelope.js` conserva `rawPayload` por referencia y no lo proyecta ni normaliza.
- El contrato envelope vigente usa `schemaVersion: "1.0.0"`.
- `contentChecksum` no es propiedad del envelope; se conserva como dato de outbox/recibo.
- El contrato C3 derivado mantiene sus reglas propias (`issuerTaxId` no nullable; `recordHash` SHA-256 hexadecimal de 64 caracteres). No mezclar sus transformaciones con la captura RAW.
- `rawSourceWriter.js` aplica `EXTERNAL_INTEGRATION_READ_ONLY` antes de reservar evento, invocar transporte o procesar el payload.
- `rawSourceOutbox.js` contiene lógica de QA sintética, pero la colección CMS recién creada todavía no está conectada ni demuestra que exista un productor Runtime.
- El writer de SharePoint debe corregirse/verificarse contra la biblioteca canónica `MarianMadrid_RegistroFiscal`; cualquier referencia al sitio ajeno de QA es bloqueante.
- No eliminar código de producto por intuición. La limpieza de código obsoleto requiere análisis de callers, contratos y pruebas.

## 6. Checklist de reanudación

### P0 — antes de cualquier prueba de integración

- [ ] Leer de vuelta la definición de `RawSourceOutbox` y contrastar los 21 campos funcionales con el contrato de `rawSourceOutbox.js` y `rawEnvelope.js`.
- [ ] Resolver discrepancias de nombres/campos de forma explícita; no renombrar ni ampliar silenciosamente el contrato.
- [ ] Confirmar por evidencia Wix el comportamiento de esquema y registros entre Preview/sandbox y Live.
- [ ] Provisionar/validar el subárbol sintético QA en la biblioteca canónica, sin tocar históricos.
- [ ] Acreditar `Sites.Selected: write` específicamente sobre el sitio canónico y la identidad de aplicación correcta.
- [ ] Conectar el productor Runtime por dominio a la outbox sin alterar el payload original.
- [ ] Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` hasta disponer de una autorización E2E específica.
- [ ] Diseñar fixture sintético auténtico, idempotencia, serialización/hash y procedimiento de read-back.

### P1 — después de P0 y con autorización de prueba

- [ ] Probar una sola escritura sintética desde Preview/sandbox, con entorno y testRunId explícitos.
- [ ] Verificar read-back del mismo evento, payload íntegro, idempotencia y SHA-256 de los bytes acordados.
- [ ] Repetir con reintento/duplicado y confirmar que no aparece un segundo registro lógico.
- [ ] Probar el recorrido Wix → Graph → SharePoint únicamente en la ubicación QA aislada y autorizada.
- [ ] Verificar permisos de Marian, Admin, sistema y aplicación en el destino canónico.
- [ ] Revisar retención, auditoría y protección contra borrado para producción; en desarrollo controlado se permite CRUD según la directriz del propietario.

### P2 — integración operativa

- [ ] Recuperar acceso administrativo a Power Automate y revisar flujos/conexiones existentes sin duplicarlos.
- [ ] Implementar PA-01 y PA-04 solo tras confirmar sus precondiciones.
- [ ] Mantener PA-02/03/05 desactivados hasta cerrar contratos y productores.
- [ ] Acordar con gestoría formatos de trabajo y documentos derivados cuando el propietario decida reabrir ese frente.

## 7. Dictamen para pausa

**Estado:** colección CMS creada; infraestructura RAW parcialmente preparada; integración real aún no demostrada.

**No equivale a:** productor Runtime conectado, token Graph operativo desde Wix, SharePoint write/read-back, integridad SHA-256 E2E, flujos Power Automate desplegados ni aceptación de producción.

**GO:** continuar documentación, revisión offline y lecturas no destructivas.

**NO-GO:** escrituras externas, E2E, publicación, pagos, automatizaciones con efectos externos, migración/alteración de históricos o despliegue comercial.

**Punto exacto de reanudación:** comprobar la definición real de `RawSourceOutbox` frente al contrato de código; luego resolver el destino QA dentro de `MarianMadrid_RegistroFiscal` y el permiso app-only sobre ese sitio antes de conectar el productor.

## 8. Referencias

- Wix Create Data Collection: https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-collections/create-data-collection
- Sitio Wix actual: https://manage.wix.com/dashboard/188bed94-177c-4bc9-a9f0-35080d874f3e
- SharePoint canónico: https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento
- Repositorio: https://github.com/nachoortegazgz/marianmadridz
- Estado histórico y trazabilidad: [STATE-NOW](../STATE-NOW.md)


## Addendum — current live read-back supersedes creation snapshot (2026-12-13)

- A later authenticated Wix Get Data Collection read returned RawSourceOutbox revision 16 (the revision-1 entry above records the initial creation snapshot). A strongly consistent query returned zero items. No records were inserted or modified.
- The live collection contains both the original adapter fields and additional required physical fields. PR #1323 merged the adapter mapping for eventType, idempotencyKey, schemaVersion, payload, attempt and transportItemId; offline CI passed. Wix Runtime insert/read-back remains untested.
- A later read-only SharePoint enumeration by both connected profiles found all eight approved root folders in MarianMadrid_RegistroFiscal, including 05_Paquetes_Gestoria_Trimestral and 07_Laboral_RD8_2019. This supersedes older snapshots in this file that reported only six root folders or described 05/07 as missing.
- Folder-level access remains different: marian@marianmadrid.onmicrosoft.com cannot enumerate 07_Laboral_RD8_2019; admin@marianmadrid.es can enumerate its two immediate subfolders. No ACL was changed.
- No changes were made to the site's schema or records during this later read. EXTERNAL_INTEGRATION_READ_ONLY=true and RELEASE NO-GO remain in force.


## Addendum — Wix item permissions and SharePoint restricted roots (2026-12-13)

- RawSourceOutbox item permissions were tightened from CMS_EDITOR to PRIVILEGED for read/insert/update/remove using Wix Data Permissions API; read-back confirms all four values and no special permissions. Strongly consistent item count remains zero.
- The other sensitive CMS collections audited (ControlOperativo, AeatFiscalLedger, AeatFiscalOutbox, MovimientosCaja, LibroAsientosContablesDetalle, RegistrosHorariosStaff, HistoricoCierresZ, MapaStaff, CitasF2) already return PRIVILEGED for all four item actions.
- Backend dataAccess uses auth.elevate for Wix Data operations; this change does not enable a writer or create data.
- SharePoint direct read tests now show marian@... can read roots 01, 02, 03, 04, 06 and 08, but cannot enumerate roots 05_Paquetes_Gestoria_Trimestral or 07_Laboral_RD8_2019 (404 itemNotFound). admin@... can read all eight. Permissions on 05/07 expose Owners only; gestor membership is not verified.
- No SharePoint ACL or Wix CMS records were changed by these read tests. Only the RawSourceOutbox item-permission policy was tightened.
