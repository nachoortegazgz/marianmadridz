# Cambio de diseño — mapa raw de ocho raíces — 2026-12-13

## Motivo
El resolvedor anterior dirigía ocho dominios a una novena raíz 09_Eventos_Operativos_Raw, incompatible con la estructura de ocho carpetas de la biblioteca de cumplimiento y con la instrucción del propietario. La raíz física observada contiene seis carpetas; las raíces 05 y 07 no están todavía provisionadas.

## Decisión aplicada al diseño y al código
- Mantener exactamente las ocho raíces documentadas en SHAREPOINT-REAL-ARCHITECTURE.md.
- No crear ni referenciar 09_Eventos_Operativos_Raw.
- Ubicar eventos operativos raw bajo 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw, inventariados por dominio y mes.
- Mantener inventario raw bajo 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw.
- Mantener jornada laboral bajo 07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw, con ACL separada como gate previo.
- Reservar 05_Paquetes_Gestoria_Trimestral para derivados profesionales. Ningún raw envelope se almacena allí.
- Conservar intactas las carpetas y documentos históricos.

## Cambios de código
- rawSharePointRouting.js: diez dominios allowlisted con rutas dentro de las ocho raíces; cálculo AAAA/MM basado solo en occurredAt y zona de fuente.
- rawSharePointRouting.test.mjs: asserts de las diez rutas, prohibición de raíz 09, calendario fuente, fracciones ISO, validación de timestamps y ruta laboral separada.
- El resolvedor sigue siendo puro, sin I/O. No es writer ni crea carpetas.

## Integridad del dato
El mapa no autoriza transformaciones. El contrato raw envelope v1 conserva el objeto rawPayload; el futuro writer deberá copiar documentos byte a byte, calcular SHA-256 preenvío y verificar read-back. IDs Graph y estado de entrega van a manifiesto/ledger técnico separado. Correcciones se agregan como nuevos eventos relacionados; no se sobrescribe una fuente.

## Estado de SharePoint y limitación operativa
La consulta live identificó:
- Site ID: marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba.
- Drive ID MarianMadrid_RegistroFiscal: b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B.
- List ID: e5041520-5d71-46fa-9553-cb2c74faaf01.
- Seis carpetas raíz físicas: 01, 02, 03, 04, 06, 08. No se encontraron 05 ni 07.

No se creó estructura física. La única acción disponible de creación de carpetas es path-based y no permite fijar el drive ID exacto; usarla puede volver a escribir en Documentos, por lo que queda expresamente excluida. No se usó. No se modificaron ACL, secretos, Wix, Power Automate ni datos de negocio.

## Gates que siguen abiertos
1. Provisión exacta de carpetas usando el drive ID correcto, sin tocar Documentos.
2. ACL efectiva: gestor lectura raw/escritura derivados; app create/read-back; aislamiento laboral.
3. Versionado, auditoría, retención y protección de eliminación.
4. Capturador/outbox raw independiente de C3, con idempotencia, create-only y ledger de entrega.
5. Fixtures reales/sintéticos por dominio y tests de round-trip sin transformación.
6. E2E sintético Wix Runtime → Graph app-only → SharePoint → read-back SHA-256.
7. Aprobación de gestoría y revisión legal/privacidad.

Estado: diseño y resolvedor integrados en main mediante PR #1226 (squash `c08dc8befe1082a9e96f878c36a53d2ec8fea0b7`). SharePoint sin cambios; writer raw no implementado; EXTERNAL_INTEGRATION_READ_ONLY=true; producción NO-GO.


## Integración en main

PR #1226 fusionada por squash en `c08dc8befe1082a9e96f878c36a53d2ec8fea0b7`. CI del PR: Layer 1, Layer 2, suite offline completa, validadores SDK Cart V2/eCommerce Transactions/TPV, ESLint, Gitleaks y calidad documental SUCCESS. `npm audit` fue omitido por configuración de workflow PR. Validación post-merge de push a main iniciada; no se declara terminada hasta observar conclusión final.


## Addendum — current root enumeration supersedes earlier physical snapshot (2026-12-13)

The earlier snapshot in this audit reported six physical roots and missing 05/07. A later read-only enumeration of the canonical MarianMadrid_RegistroFiscal library by both connected SharePoint profiles returned all eight approved root folders:
01_Facturacion_Emitida, 02_Facturacion_Recibida_Proveedores, 03_Cierres_Z_Diarios, 04_Libros_Registro_AEAT, 05_Paquetes_Gestoria_Trimestral, 06_Inventario_y_Stock, 07_Laboral_RD8_2019, and 08_Auditoria_y_Trazabilidad.

The previous six-root observation is retained as historical evidence, but it no longer describes the current library state. No folders were created in this intervention.

Folder ACL is not closed by root enumeration: the primary Marian profile cannot enumerate 07_Laboral_RD8_2019 (404 itemNotFound); the admin profile can enumerate its two immediate subfolders. No permission was changed. The intended gestor and worker/representative access must be tested separately before any real labor data is loaded.


## Addendum — root access matrix and restricted 05/07 folders (2026-12-13)

Direct folder enumeration, not only root listing:
- marian@marianmadrid.onmicrosoft.com can enumerate 01, 02, 03, 04, 06 and 08.
- The same identity receives 404 itemNotFound for 05_Paquetes_Gestoria_Trimestral and 07_Laboral_RD8_2019.
- admin@marianmadrid.es can enumerate all eight roots.
- Admin's permission listing for 05 and 07 shows only the Owners group and tenant owner/app principal; no gestor/member entry was exposed.

This means the two folders exist but are not available to the primary Marian identity through the current SharePoint connection. No ACL changes were made. Do not treat successful library-root enumeration as proof of folder-level access.
