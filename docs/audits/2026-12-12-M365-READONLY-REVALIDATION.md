# Revalidación M365 / SharePoint y secretos Wix — 2026-12-12

**Alcance:** comprobaciones online GET-only para preparar la capa externa de custodia.  
**Resultado:** acceso delegado confirmado; app-only, ACL efectivas, automatización y transporte raw-source no acreditados. **No activar escrituras.**

## 1. Identidad y acceso conectado

- El conector SharePoint con vínculo ADMIN devuelve el perfil `Admin Marian Madrid` (`admin@marianmadrid.es`).
- Los vínculos Primary y ADMIN resuelven el mismo sitio SharePoint y devuelven las mismas dos bibliotecas visibles.
- Esto acredita acceso delegado de lectura a través del conector; no acredita el principal de servicio de Wix, client-credentials ni el grant app-only.

## 2. Sitio y bibliotecas

Sitio resuelto por Microsoft Graph:
- URL: https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`

Listas visibles:
- `MarianMadrid_RegistroFiscal` — biblioteca documental, list ID `e5041520-5d71-46fa-9553-cb2c74faaf01`.
- `Documentos` — biblioteca documental distinta, list ID `61bcaeac-71b4-41fb-9ece-6dcacce05d12`.
- `wte` — lista interna oculta de extensiones de plantillas web.

Drive ID de la biblioteca canónica `MarianMadrid_RegistroFiscal`:
`b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.

La raíz de la biblioteca fiscal devuelve las ocho carpetas funcionales conocidas:
`01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019` y `08_Auditoria_y_Trazabilidad`.
En `08_Auditoria_y_Trazabilidad` se observan `ADRs_Decisiones_Arquitectura`, `Alertas_Sistema` y `Logs_Integridad_HashChain`; la primera contiene un elemento hijo.

No se creó `_QA_SINTETICO`, ni se subieron o modificaron archivos.

## 3. Permisos, Purview y columnas

- `list_item_permissions` sobre la biblioteca devolvió una entrada del grupo Integrantes con `roles: []`. Es un resultado no interpretable como permiso efectivo; no prueba ni lectura ni escritura.
- No se ha obtenido una matriz ACL efectiva por usuario/grupo, herencia, carpeta o principal de aplicación.
- El catálogo de etiquetas de sensibilidad accesible al conector devolvió cero etiquetas. Esto no demuestra ausencia de etiquetas/políticas en todo el tenant.
- Los conectores disponibles no exponen en esta sesión administración de Entra app registrations, grants `Sites.Selected` a nivel de sitio, columnas de listas, versionado, retención, Records Management ni DLP. No se modificó ninguno.
- La duplicidad nominal entre la biblioteca fiscal y una carpeta con nombre semejante bajo la biblioteca Documentos permanece fuera de alcance; no mover ni renombrar histórico.

## 4. Wix Secrets Manager — lectura de metadatos

Se ejecutó `GET https://www.wixapis.com/_api/cloud-secrets-vault-server/api/v1/secrets` usando la API oficial List Secret Info. HTTP 200; 20 nombres devueltos. La respuesta no contiene valores secretos y el script no los leyó.

| Nombre | Presencia |
|---|---|
| `MM_GRAPH_TENANT_ID` | Sí |
| `MM_GRAPH_CLIENT_ID` | Sí |
| `MM_GRAPH_CLIENT_SECRET` | Sí |
| `MM_GRAPH_SITE_ID` | Sí |
| `MM_GRAPH_DRIVE_ID` | Sí |
| `MM_GRAPH_FOLDER_PATH` | Sí |
| `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` | **No** |

La presencia de nombres no valida sus valores, vigencia, correspondencia entre client ID y secreto, token OAuth, scope ni acceso efectivo app-only. La ausencia de la bandera QA mantiene el transporte sintético cerrado.

Fuente oficial de la consulta: https://dev.wix.com/docs/api-reference/business-management/secrets/list-secret-info

## 5. Registro Entra y modelo de permisos

El informe histórico [CAPA3-SESSION-REPORT-2026-12-09](../integraciones/CAPA3-SESSION-REPORT-2026-12-09.md) registra:
- App registration `wix-marianmadrid-capa3-sync`, Client ID `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`.
- `Sites.Selected` Application con admin consent en tenant.
- Grant explícito al sitio con rol `write`: no verificado (0/1) en aquel corte.
- Secreto Entra activo entonces, sin leer ni comparar su valor con Wix.

Este dato es histórico, no una revalidación de Entra el 2026-12-12. En esta sesión no se ha podido consultar `GET /sites/{siteId}/permissions` ni confirmar el grant app-only. No se añadió permiso global ni se concedió grant.

## 6. Automatización y límites de herramientas

- El inventario de herramientas/conectores disponible expone SharePoint, Outlook y Teams delegados; no ofrece acciones administrativas de Power Automate, Entra ID o Purview.
- La búsqueda de plugins disponibles no encontró una integración Power Automate utilizable. No se creó, editó ni activó flujo alguno.
- Whenever devuelve la cuenta autenticada `nachoortegazgz@gmail.com`, no la identidad ADMIN de M365; no se ha usado para crear flujos ni vincular credenciales de otro propietario. Su plan indica máximo 1 workflow activo, 5 conexiones por cuenta y 100 runs por periodo; el inventario de workflows de esa cuenta está vacío.
- No se ha confundido la conexión delegada SharePoint con la aplicación Wix app-only.

## 7. Arquitectura y barreras

La decisión vigente sigue siendo el ADR raw-source: hechos y documentos originales, atómicos, preservados sin cálculo ni reclasificación; SharePoint custodia; gestoría crea derivados en zona separada. No existe flujo SharePoint → Wix.

El transporte heredado `sharePointGraph.js` es un exportador de paquete trimestral agregado/normalizado, no el capturador raw-source requerido. No debe reutilizarse como flujo de datos fuente.

Se mantiene `EXTERNAL_INTEGRATION_READ_ONLY = true`. La bandera `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` no existe; no se ha añadido. No se han ejecutado writers, outbox, webhooks, cron, uploads, entregas, notificaciones ni remisiones AEAT.

## 8. Resultado y gates

| Control | Evidencia | Estado |
|---|---|---|
| Acceso delegado SharePoint | Perfil ADMIN y lectura de sitio/listas/biblioteca | PASS lectura |
| Biblioteca canónica y Drive ID | Graph GET | PASS |
| Ocho carpetas raíz | Graph GET | PASS |
| ACL efectiva | Roles vacíos en respuesta del grupo | BLOQUEADO |
| Entra app-only Sites.Selected grant | Histórico 0/1; sin endpoint admin actual | PENDIENTE |
| Secretos Graph por nombre | 5/5 + folder path; sin valores leídos | PASS presencia |
| Bandera sintética | Ausente | BLOQUEADO |
| Versionado/retención/DLP | No expuesto por conector | NO EVIDENCIADO |
| Flujos Power Automate | No hay acción/conexión disponible | NO CONFIGURADOS/NO VERIFICADOS |
| Wix raw-source schemas y capturador | Contrato/plan; implementación pendiente | PENDIENTE |
| E2E Wix Runtime → Graph app-only → SharePoint → hash read-back | No ejecutado | PENDIENTE |

**Cierre:** se completó la revalidación read-only. No se puede declarar configurada la app Entra, el permiso site-specific, los flujos ni la ingesta raw-source. Mantener el estado **NO-GO para escrituras y automatización** hasta ACL aislada verificable, grant app-only confirmado, contratos raw por dominio, QA aislado y aprobación específica de una PoC sintética.
