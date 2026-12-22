# Registro de integraciones, CLI y custodia de claves

> **Registro histórico de capacidades e integraciones:** describe el alcance de la sesión y los metadatos conocidos al corte indicado. No contiene valores secretos ni demuestra disponibilidad o permisos actuales. Revalidar conexiones, herramientas y permisos antes de actuar.


**Corte documental:** 2026-12-13.  
**Procedencia:** cada fila identifica fuente y SHA; `[V]` significa leído directamente en esta revisión; `[R]` significa estado comunicado en documentación/confirmación previa y no revalidado en el proveedor en este hilo; `[NOT RUN]` indica no ejecutado aquí.

## 1. Integraciones

| Integración | Contrato / fuente | Autenticación y ámbito | Estado declarado/configurado/ejecutado/verificado | Lo no verificado |
|---|---|---|---|---|
| Wix Apps y SDK V2 | `package.json:2-20`, SHA `9abbfa06b28709ecb696089bb55234f393918f54` [V]; `docs/PROJECT-CANON.md` | SDK V2: dependencias `@wix/bookings`, `@wix/crm`, `@wix/data`, `@wix/ecom`, `@wix/essentials`, `@wix/members`, `@wix/stores`. La autenticación/permiso de cada app se rige por su contrato oficial y configuración Wix. | Dependencias declaradas [V]. Instalación/configuración de apps y ejecución de llamadas no verificadas en este hilo. | Estado actual de cada app instalada, consentimientos, permisos efectivos, versión runtime y llamadas reales. |
| Wix CLI | `package.json:22,29`, SHA `9abbfa06b28709ecb696089bb55234f393918f54`; workflows consultados | `CLI_API_KEY` en GitHub Actions; permiso de sitio Wix CLI Git Integration documentado por workflows/runbooks. | Nombre de secreto y scripts declarados [V]. No se ejecutó Wix CLI ni se probó la credencial en este hilo. | Validez de la clave, alcance efectivo, sitio asociado, caducidad/rotación y login actual. |
| Microsoft Graph / SharePoint | `src/backend/mmSecrets.js:34-41`, SHA `c962d7d1bef89e6f09abffdc8042a79cd11a344b`; `docs/architecture/RAW-SOURCE-ACCESS-MATRIX.md`; `docs/audits/2026-12-13-RAW-PAUSE-STATE.md` | OAuth app-only client credentials; permiso previsto `Sites.Selected` limitado al sitio. Secretos Graph en Wix Secrets Manager. | Los cinco nombres de credenciales aparecen en código [V]. La presencia de nombres en Secrets Manager y la lectura de sitio/biblioteca se reportan en auditorías previas [R]. `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` figura como ausente en evidencias fechadas [R]. | No se obtuvo token, no se verificó client secret, grant app-only al sitio canónico, ACL efectiva, escritor desplegado ni E2E/read-back en este hilo. |
| Power Automate / Power Platform | `docs/architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md:7-20,58-62`, SHA `ebf0c9c052fbafefbe3b4fcbbf170cb73638c82e` | Conectores autenticados en interfaz según confirmación del propietario; identidades, roles y connection references de cada flujo pendientes de inspección. | Conexiones autenticadas comunicadas [R]. PA-01..PA-05 son diseño; el documento declara no desplegado/no configurado [V como contenido documental]. | Flujos, triggers, connection references, permisos reales, ejecuciones, reintentos y alertas. |
| AEAT / VERI*FACTU | `docs/integraciones/AEAT-INTEGRATION-SSOT-2026-12-08.md:5,92-102,118`, SHA `93831035c4d149e3d149b793e82189ed16b99df8` | Contrato AEAT y certificado cualificado; gateway previsto con HMAC entre Wix y Render y mTLS hacia AEAT. | Bundle XSD/WSDL y validadores descritos como integrados; CI offline reportado SUCCESS. NO-GO fiscal, no desplegado ni remitido [R]. | XML fiscal productivo, certificado real, mTLS, envío/aceptación AEAT, QR físico, ConsultaLR y conformidad legal. |
| Worker/API Render | `render.yaml:1-65`, SHA `65d0d4f6ef6d5cf5d0036724322956c3f8d8504c`; `services/aeat_gateway/README.md:58-62`, SHA `6c270cbcd1c6ca2d83f55dc8c8d7459245e2b920` | Blueprint define API, worker, Postgres, HMAC, Fernet y ficheros de certificado. Solo `TEST_EXTERNAL`. | Blueprint versionado [V]; README indica que la creación inicial falló por `need_payment_info`, sin servicios/DB creados ni costes aceptados [R]. No se verificó Render. | Servicios activos, variables reales, secret files, despliegue, health, worker, DB, mTLS y envío externo. |
| GitHub Actions | `.github/workflows/documentation-quality.yml`, `backend-offline-quality.yml`, `secret-scan.yml`; API GitHub Actions | GitHub Actions; secretos de workflow se inyectan por nombres de variable, sin valores en documentación. | Workflows consultados están presentes; cuatro workflows Wix consultados devuelven `state=active` en GitHub [V]. Para PR #1297, sobre SHA `7bca5ed29ccabd82c6b96b057845ce1f774b75f8`: Documentation quality run `49127676730` SUCCESS con enlaces modificados SUCCESS y chequeo integral SKIPPED; Gitleaks full-history run `49127676751` SUCCESS; Backend offline quality run `49127676799` estaba en ejecución al corte. Ninguno de estos resultados acredita Wix Runtime. | No se infiere PASS hasta conclusión del run; no se verifica por este registro el contenido de secretos ni despliegue externo. |

## 2. CLI: comandos fuente

Los comandos siguientes se copian literalmente de `package.json` y de workflows leídos. No se infieren flags adicionales.

### Scripts de package.json

Fuente: `package.json:21-30`, SHA `9abbfa06b28709ecb696089bb55234f393918f54`.

| Script | Comando literal | Entorno | Credenciales | Efecto |
|---|---|---|---|---|
| `dev` | `wix dev` | Local | No especificadas en package.json | Inicia entorno de desarrollo Wix; no ejecutado aquí. |
| `lint` | `eslint .` | Local/CI | Ninguna declarada | Lectura/análisis estático. |
| `test` | `node --no-warnings --loader ./src/backend/tests/loader.mjs ./src/backend/tests/run-all.mjs` | Local/CI | Ninguna declarada | Tests offline según el runner; no ejecutado aquí. |
| `test:layer1` | `node --no-warnings --loader ./src/backend/tests/loader.mjs ./src/backend/tests/run-layer1.mjs` | Local/CI | Ninguna declarada | Tests offline; no ejecutado aquí. |
| `test:layer2` | `node --no-warnings --loader ./src/backend/tests/loader.mjs ./src/backend/tests/run-layer2.mjs` | Local/CI | Ninguna declarada | Tests offline; no ejecutado aquí. |
| `verify:wix-ecom-cart-v2` | `node scripts/verify-wix-ecom-cart-v2.mjs` | Local/CI | Ninguna declarada | Verificación de contrato; no ejecutada aquí. |
| `verify:wix-ecom-order-transactions` | `node scripts/verify-wix-ecom-order-transactions.mjs` | Local/CI | Ninguna declarada | Verificación de contrato; no ejecutada aquí. |
| `wix` | `wix` | Local | No especificadas en package.json | Invoca CLI; no ejecutado aquí. |
| `verify:wix-tpv-native-sdk` | `node scripts/verify-wix-tpv-native-sdk.mjs` | Local/CI | Ninguna declarada | Verificación de contrato; no ejecutada aquí. |

### Comandos de workflows documentales

Fuente: `.github/workflows/documentation-quality.yml:42-62`, SHA `a5316a6931f0add7d630d068e375aedcf4a8ffba`.

| Comando literal | Entorno | Credenciales | Efecto |
|---|---|---|---|
| `node --check scripts/check-markdown-links.mjs` | CI | Ninguna declarada | Comprueba sintaxis del checker. |
| `node scripts/check-markdown-links.mjs "${changed[@]}"` | CI | Ninguna declarada | Valida enlaces de Markdown modificado. |
| `node scripts/check-markdown-links.mjs` | CI | Ninguna declarada | Valida enlaces de Markdown del repositorio. |

No se copia un comando de Wix Preview/Playwright retirado como si fuese vigente. Los workflows separados de Wix Editor Preview se describen en [QA-TESTING-POLICY](QA-TESTING-POLICY.md).

## 3. Registro de claves y variables sensibles

Solo se registran nombres. No se incluyen valores, fragmentos, ejemplos con valores ni capturas.

| Nombre | Custodia / sistema | Ámbito | Rotación / obtención | Estado y procedencia |
|---|---|---|---|---|
| `CLI_API_KEY` | GitHub Actions Secrets | Wix CLI Git Integration para el sitio/proyecto | Generación en Wix con permiso Git Integration; sustitución del secret en GitHub. Responsable/periodicidad no especificados en documentación inspeccionada. | Nombre declarado por workflows/runbooks [R]; no validado aquí. |
| `WIX_BOOKING_MEMBER_STORAGE_STATE_JSON` | GitHub Actions Secrets | Sesión Playwright de miembro QA para lectura de disponibilidad | Renovar sesión QA y sustituir el secret; responsable/periodicidad no especificados. | Referenciado en workflow Editor Preview autenticado [V en workflow]. |
| `WIX_TPV_STORAGE_STATE_JSON` | GitHub Actions Secrets | Sesión Playwright QA para TPV Preview read-only | Renovar sesión QA y sustituir el secret; responsable/periodicidad no especificados. | Referenciado en workflow TPV Preview [V en workflow]. |
| `MM_GRAPH_TENANT_ID` | Wix Secrets Manager | Identificador del tenant Entra para Graph app-only | Rotación de credencial no aplica al identificador; responsable de mantenimiento no especificado. | Nombre canónico en `mmSecrets.js:35` [V]. |
| `MM_GRAPH_CLIENT_ID` | Wix Secrets Manager | Identificador de aplicación Graph | Rotación no aplica al identificador; responsable no especificado. | Nombre canónico en `mmSecrets.js:36` [V]. |
| `MM_GRAPH_CLIENT_SECRET` | Wix Secrets Manager | Secreto OAuth app-only Graph | Rotación en Entra y actualización coordinada en Wix Secrets Manager; responsable/periodicidad no especificados. | Nombre canónico en `mmSecrets.js:37` [V]. |
| `MM_GRAPH_SITE_ID` | Wix Secrets Manager | Site ID destino SharePoint | Actualización solo tras verificar destino canónico; responsable no especificado. | Nombre canónico en `mmSecrets.js:38` [V]. |
| `MM_GRAPH_DRIVE_ID` | Wix Secrets Manager | Drive ID de biblioteca SharePoint | Actualización solo tras verificar biblioteca; responsable no especificado. | Nombre canónico en `mmSecrets.js:39` [V]. |
| `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` | Wix Secrets Manager | Opt-in para entrega sintética SharePoint | No crear/activar hasta que el propietario autorice y los gates QA se verifiquen. | Nombre canónico en código; ausencia reportada en evidencias M365 fechadas [V/R]. No es credencial. |
| `SECRET_FISCALKEY` | Custodia prevista: Wix Secrets Manager; confirmar propietario de custodia | Material fiscal/firmador usado por módulos legacy | Rotación/responsable no especificados. | Nombre en `mmSecrets.js:27` [V]; valor y presencia no comprobados. |
| `FISCAL_NIF_EMISOR` | Wix Secrets Manager (si aún existe) | Clave legacy retirada del mapa de código tras grep global sin consumidores activos en `main`. | No borrar el secreto externo hasta confirmar dependencias fuera del repositorio y revisar la custodia. | Retirada del mapa `SECRETS` en la micro-PR 2B; no se leyó ni eliminó su valor externo. |
| `FISCAL_SIGNER_ENDPOINT` | Wix Secrets Manager según contrato de secretos del proyecto | Endpoint del servicio firmador | Responsable/rotación no especificados. | Nombre en `mmSecrets.js:31` [V]. |
| `FISCAL_SIGNER_BEARER` | Wix Secrets Manager según contrato de secretos del proyecto | Autenticación bearer al firmador | Rotación del bearer coordinada con el servicio firmador; responsable/periodicidad no especificados. | Nombre en `mmSecrets.js:32` [V]. |
| `MM_AEAT_GATEWAY_URL` | Wix Secrets Manager | URL del gateway Render TEST_EXTERNAL | Configurar solo tras despliegue aprobado; responsable no especificado. | Declarado como pendiente de configuración en README del gateway [R]. |
| `MM_AEAT_GATEWAY_HMAC_SECRET` | Wix Secrets Manager | HMAC Wix → gateway Render | Debe corresponder a `GATEWAY_HMAC_SECRET`; rotación coordinada entre sistemas, responsable no especificado. | Declarado como pendiente de configuración [R]. |
| `GATEWAY_HMAC_SECRET` | Render Environment Group / secret | Autenticación HMAC del gateway API | Rotación en Render y Wix coordinada con `MM_AEAT_GATEWAY_HMAC_SECRET`; responsable no especificado. | `render.yaml:15` declara generación; despliegue no acreditado [V/R]. |
| `PAYLOAD_FERNET_KEY` | Render Environment Group / secret | Cifrado Fernet de payloads en Postgres | Rotación requiere plan de re-encriptación; responsable no especificado. | `render.yaml:9` declara generación; despliegue no acreditado [V/R]. |
| `GATEWAY_KEY_ID` | Render Environment Group | Identificador de clave HMAC | No es secreto; actualizar coordinadamente con el cliente Wix si cambia. | `render.yaml:13` [V]. |
| `AEAT_CLIENT_CERT_FILE`, `AEAT_CLIENT_KEY_FILE` | Render Secret Files (certificado y clave privada) | mTLS worker → AEAT TEST_EXTERNAL | Renovar certificado antes de caducidad; responsable/periodicidad no especificados. | Rutas declaradas en `render.yaml:62-65`; no se ha configurado certificado [R]. |
| `AEAT_CLIENT_KEY_PASSWORD` | Render secret | Contraseña de clave privada cliente | Rotación con el material certificado; responsable no especificado. | Variable opcional declarada en gateway README; no comprobada en Render [R]. |
| `GATEWAY_KEY_ID`, `GATEWAY_HMAC_SECRET`, `PAYLOAD_FERNET_KEY` | Render | API gateway HMAC y cifrado | No se incluyen valores; procedimiento de rotación debe mantener compatibilidad API/worker/Wix. | Fuente: `services/aeat_gateway/README.md:42-44` [V]. |

## 4. Estado de verificación y límites

- **[V]** Se leyeron los archivos de código/configuración citados para identificar nombres y comandos; no se modificaron.
- **[R]** La presencia de secretos Graph, estado de conexiones M365/Power Automate y estado de servicios Render se toma de auditorías y documentos previos, no de una consulta de proveedor en este hilo.
- **[NOT RUN]** No se ejecutaron los comandos de CLI, no se autenticó Wix, no se accedió a Render, Graph, SharePoint, Power Automate ni AEAT.
- No se ha identificado en los documentos inspeccionados un responsable nominal ni una periodicidad formal de rotación para la mayoría de claves. No se inventan; deben asignarse en el registro de custodia autorizado.
- No se ha realizado un secret scan integral de los 374 Markdown en esta sesión. El workflow Secret scanning de la PR actual se encuentra en ejecución al corte; su conclusión debe consultarse en GitHub Actions.


## Addendum de vigencia — 22/12/2026

- La arquitectura externa vigente es Wix SSOT → backend Wix/Graph → biblioteca canónica. Power Automate queda limitado a observación, alertas y conciliación. El endpoint/secret `MM_RAW_RECONCILE_API_TOKEN` y PA-02 GET-only de RawSourceOutbox quedan supersedidos; no crear ni provisionar ese secreto para el nuevo diseño.
- `Sites.Selected` sigue siendo candidato de mínimo privilegio, pero no se presume suficiente para todos los endpoints Graph: upload content lista `Files.ReadWrite.All` como permiso de aplicación menos privilegiado y createUploadSession lista `Sites.ReadWrite.All`. Verificar soporte de permisos seleccionados por endpoint y tenant; no conceder permisos globales sin decisión expresa de la propietaria.
- Los nombres `MM_GRAPH_*` en código no prueban que el secreto exista, que el service principal tenga grant, que el token funcione o que el writer esté desplegado. No leer ni mostrar valores secretos en documentación.

## Addendum histórico anterior — 17/12/2026

- `MM_RAW_RECONCILE_API_TOKEN`: nombre heredado de PA-02/RawSourceOutbox; **SUPERSSEDIDO** para la arquitectura vigente. No provisionar ni activar. La presencia del getter/código antiguo no acredita necesidad del nuevo writer.
- `FISCAL_NIF_EMISOR`: eliminado de `SECRETS` porque no hay consumidores activos en código. No se ha eliminado el secreto externo ni se afirma que esté ausente en Wix.
- `SECRET_FISCALKEY`: se conserva porque `securityEngine.js` y `horario.web.js` siguen leyéndolo para firma/verificación de fichajes.
- `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID` y `MM_GRAPH_DRIVE_ID` siguen siendo necesarios para el provisionamiento local SharePoint. No se han leído valores ni ejecutado los scripts de operador.
- PR #1450 integra `Define-SharePointRoles.ps1` y `Provision-SharePointMonthlyPartitions.ps1`; ambos están listos para ejecución local controlada. Su presencia en GitHub no demuestra que ACL o particiones hayan sido aplicadas.
