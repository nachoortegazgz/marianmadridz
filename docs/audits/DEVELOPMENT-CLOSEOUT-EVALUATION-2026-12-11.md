# Evaluación de cierre de desarrollo — MARIANMADRIDZ

**Fecha de corte:** 2026-12-11  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD de `main` evaluado:** `656462ee480c489f68b5bf51251ca400792027c1`  
**Sitio Wix:** Marian Madrid · MetaSite `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Resultado:** **NO APTO PARA DECLARAR DESARROLLO INTEGRAL COMPLETADO**. Sí existe una base de desarrollo avanzada con CI offline satisfactorio y gates de seguridad, pero faltan pruebas operativas externas y evidencia de Runtime.

## 1. Criterio de evaluación

Se considera completado el desarrollo de una integración únicamente cuando existe:
1. implementación versionada y revisada;
2. pruebas automatizadas reproducibles;
3. prueba sintética end-to-end en el Runtime de origen;
4. persistencia en la biblioteca externa correcta;
5. lectura posterior y verificación SHA-256;
6. idempotencia, conflicto, reintento y recuperación demostrados;
7. permisos efectivos de mínimo privilegio y trazabilidad;
8. simulación de respuestas externas claramente separada de respuestas oficiales;
9. evidencia de que los entornos y las rutas reales no reciben datos de QA.

Un test offline que simula Microsoft Graph no demuestra conectividad real, ACL, app registration, despliegue Wix ni persistencia en SharePoint.

## 2. Evidencia positiva comprobada

### GitHub / código
- `main` apunta a `656462ee480c489f68b5bf51251ca400792027c1`, merge de PR #1089.
- PR #1089: corrección de notificaciones de reservas con corte temporal `Europe/Madrid` 2027-01-01; F2 y compensaciones siguen sin notificaciones externas.
- CI de PR #1089: Backend offline quality gates SUCCESS (run 48763059240) y Secret scanning SUCCESS (run 48763059245).
- PR #1087: Backend offline quality gates SUCCESS (run 48757078518) y Secret scanning SUCCESS (run 48757078498).
- PR #1088: Backend offline quality gates SUCCESS (run 48758970181) y Secret scanning SUCCESS (run 48758969839).
- Los tests existentes cubren contratos del transporte C3 heredado, clasificación sintética obligatoria, bloqueo de producción, creación de carpeta QA simulada, conflicto de creación, read-back y mismatch de checksum.
- El outbox C3 existente es append-only a nivel de política CMS y dispone de pruebas de validación de metadatos/PII.

### Arquitectura
- Wix permanece como SSOT de reservas, pedidos, pagos, TPV, caja y datos de negocio.
- SharePoint se define como custodia externa; no debe crear ni corregir hechos de negocio.
- Existe documentación de flujos raw, contratos por dominio, inventario P0 y matriz de acceso.
- La integración C3 existente sigue siendo un exportador trimestral agregado/normalizado; no satisface el contrato de eventos fuente atómicos y no debe reutilizarse como capturador raw.

## 3. Hallazgos que impiden el cierre

### 3.1 Canal raw de eventos Wix
- No se ha demostrado un capturador raw/outbox independiente por evento y dominio.
- Los contratos JSON Schema completos por dominio siguen pendientes.
- El inventario de writers, webhooks y documentos originales es parcial.
- No se ha demostrado la sincronización del código evaluado con Wix Runtime.

### 3.2 SharePoint / Microsoft Graph
- La biblioteca fiscal `MarianMadrid_RegistroFiscal` y su drive ID están identificados mediante lectura.
- El permiso de la conexión observada incluye `Sites.Read.All` y `Files.ReadWrite.All`; no se ha verificado `Sites.Selected` con rol efectivo `write` para el principal de servicio Wix.
- El grupo general de integrantes aparece con permiso `write` en la biblioteca/ruta inspeccionada. No se ha demostrado una ACL única y aislada en `_QA_SINTETICO`.
- No se ha ejecutado un upload real de Wix Runtime a SharePoint ni read-back real.
- La bandera `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` no estaba presente en la inspección de metadatos de secretos. No se ha creado ni activado.
- No se han leído valores de secretos ni se han modificado ACL, app registrations o permisos del tenant.

### 3.3 Teams y Outlook
- Se creó el canal privado `QA-Sintetico-Integraciones` dentro del equipo `marianmadrid`; la identidad conectada figura como owner.
- La publicación de mensajes falló con HTTP 403 relacionado con la comprobación de licencia; no se ha demostrado el envío/recepción de mensajes.
- Outlook devuelve `MailboxNotEnabledForRESTAPI`; el buzón no está operativo para el conector en esta evaluación.
- SharePoint, Teams y Outlook están configurados en ChatGPT con lectura permitida y confirmación antes de escrituras (`ask_before_writes`). Esto no concede roles administrativos ni amplía scopes OAuth del tenant.

### 3.4 Agentes externos simulados
- Hay escenarios y contratos descritos para proveedor, pasarela de pago, TPV, AEAT simulada y SharePoint.
- Los tests Graph existentes son mocks offline; no constituyen una suite integrada de agentes externos ni demuestran round-trip real de todos los dominios.
- No se ha llamado a AEAT, bancos, TPV, proveedores ni clientes. Ninguna respuesta simulada puede registrarse como aceptación oficial.

## 4. Matriz de aceptación

| Capacidad | Evidencia actual | Estado |
|---|---|---|
| Código y arquitectura raw documentados | ADR, contratos, inventario y diseño de flujos | Parcial |
| CI offline y secret scan | Runs SUCCESS de PR #1087, #1088 y #1089 | PASS en esos commits |
| Outbox técnico raw por dominio | No demostrado | PENDIENTE |
| Captura fiel de eventos Wix | No probado en Runtime | PENDIENTE |
| Simuladores externos offline | Mocks parciales del transporte C3 | PARCIAL |
| Canal privado Teams | Creado; publicación 403 | PARCIAL |
| Outlook REST | MailboxNotEnabledForRESTAPI | BLOQUEADO |
| Biblioteca SharePoint correcta | Identificada en lectura | PASS lectura |
| ACL exclusiva QA | No demostrada; grupo general con write | BLOQUEADO |
| Graph app-only Sites.Selected | No acreditado | BLOQUEADO |
| Upload/read-back real + SHA-256 | Solo mock offline | PENDIENTE |
| Idempotencia y recuperación E2E | Parcialmente cubierta por tests offline | PENDIENTE |
| Wix Runtime Preview E2E | No ejecutado | PENDIENTE |
| Producción / AEAT real | No habilitado ni probado | NO-GO |

## 5. Acciones seguras realizadas en esta evaluación

- Se consultó el estado actual de `main`, las PR relevantes y los resultados de GitHub Actions.
- Se comprobó que los tests offline de Graph son simulaciones con `globalThis.fetch`, credenciales de prueba en memoria y endpoints mock; no realizan escritura real en SharePoint.
- Se volvió a comprobar la matriz de permisos de ChatGPT para SharePoint, Teams y Outlook; los tres conservan lectura y confirmación previa a escrituras.
- No se ha activado Wix Automations, Power Automate, el transporte Graph, la bandera sintética, AEAT ni producción.
- No se han creado, eliminado ni modificado registros de negocio o documentos SharePoint.

## 6. Plan obligatorio para alcanzar cierre de desarrollo

### P0 — Seguridad M365 (administrador SharePoint/Entra)
1. Romper herencia solo en la ruta QA acordada y conceder acceso mínimo a operadores QA y principal de pruebas.
2. Verificar que usuarios/grupos generales no conservan escritura en esa ruta.
3. Conceder y verificar `Sites.Selected` sobre el sitio correcto para la identidad de aplicación Wix; probar el token app-only y operaciones permitidas.
4. Verificar auditoría, versionado, retención y recuperación de la biblioteca.
5. Resolver la licencia de Teams y la habilitación REST del buzón Exchange si se requieren esos canales.

### P1 — Implementación raw en Wix
1. Completar inventario de cada writer, webhook y API de lectura por dominio.
2. Implementar sobre raw versionado y outbox técnico separado del outbox C3.
3. Implementar router allowlist, idempotencia, leases, retry acotado y estados OUTCOME_UNKNOWN.
4. Prohibir normalizadores fiscales/contables y preservar valores fuente, null/ausente, arrays, precisión y timestamps.
5. Crear fixtures sintéticos por dominio y adaptadores simulados de agentes externos.
6. Mantener el transporte deshabilitado hasta que P0 esté firmado y verificado.

### P2 — Prueba end-to-end
1. Ejecutar solo en Wix Draft/Preview con fixtures sintéticos.
2. Persistir en `MarianMadrid_RegistroFiscal/_QA_SINTETICO/`.
3. Leer de vuelta desde Graph y comparar bytes/SHA-256.
4. Probar duplicado, conflicto, hash alterado, timeout incierto, reintento, permiso denegado y bandera ausente.
5. Registrar correlationId, testRunId, Graph item ID y resultado; no incluir PII ni secretos.
6. Retirar la bandera y demostrar fallo cerrado.
7. Emitir informe de aceptación con evidencia CI, Runtime y SharePoint.

## 7. Decisión de cierre

**No se recomienda declarar el desarrollo integral completado ni habilitar la persistencia automática.**

El desarrollo de software y la arquitectura tienen una base sólida y varias pruebas offline satisfactorias, pero la integración externa real no está acreditada. El cierre solo podrá cambiar a **DESARROLLO COMPLETADO — QA ACEPTADA** después de P0, P1 y P2, con evidencias reproducibles y sin excepciones de seguridad.

La presente evaluación no constituye certificación AEAT/VeriFactu, auditoría legal, validación de protección de datos ni aceptación de producción.


## 8. Verificaciones adicionales posteriores al primer borrador

- Se volvió a enumerar la raíz de la biblioteca fiscal correcta. La lista visible contiene las carpetas históricas `01`, `02`, `03`, `04`, `06` y `08`; no aparece `_QA_SINTETICO` ni la zona raw propuesta. No se crearon carpetas durante esta evaluación.
- El workflow Backend offline quality gates del HEAD `656462ee480c489f68b5bf51251ca400792027c1` terminó SUCCESS (run 48763350731). Sus pasos de auditoría de dependencias, Layer 1, Layer 2, suite completa, verificadores SDK y ESLint finalizaron SUCCESS. Secret scanning del mismo HEAD también SUCCESS (run 48763350754).
- La PR #1090 contiene este informe y ha disparado sus propios workflows; el resultado de esos workflows queda pendiente de su finalización. No se declara CI de #1090 como PASS hasta verificarlo.
- El HEAD `656462e` y su CI validan código y pruebas offline; no cambian la conclusión sobre la ausencia de pruebas Wix Runtime y SharePoint real.


## 10. Verificación del informe de configuración M365 aportado (2026-12-11)

### Identificadores y rutas
- Sitio real: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.
- Site ID compuesto: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Biblioteca fiscal: `MarianMadrid_RegistroFiscal`; drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- El documento aportado confunde la biblioteca con la ruta del sitio al usar `/sites/MarianMadrid_RegistroFiscal` y `Documentos_Fiscales`. Son incorrectas; la ruta del sitio es `/sites/MarianMadridCumplimiento` y la biblioteca es `MarianMadrid_RegistroFiscal`.

### Permisos
- `Sites.Selected` + rol `write` para el principal de Wix es el diseño recomendado de mínimo privilegio.
- No se ha comprobado el registro de aplicación, el consentimiento admin ni el permiso concedido al service principal. Los scopes de la conexión delegada de ChatGPT no acreditan el permiso app-only de Wix.
- La API Graph `POST /sites/{siteId}/permissions` requiere `Sites.FullControl.All` como permiso de aplicación; en delegado requiere usuario administrador de SharePoint o superior y miembro del sitio. El cuerpo con `roles: ["write"]` y `grantedToIdentities.application.id` coincide con el ejemplo oficial. La respuesta 201 debe ir seguida de prueba real con token app-only.
- No existe herramienta administrativa conectada en esta sesión para otorgar el permiso o modificar Entra ID.

### Carpetas y listas
- La raíz fiscal contiene seis carpetas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `06_Inventario_y_Stock` y `08_Auditoria_y_Trazabilidad`.
- No aparecen `_QA_SINTETICO`, `01_Cierres_Diarios_Z`, `02_Transacciones_TPV_Raw`, `03_Reservas_Online_eCom` ni `05_Paquetes_Gestoria_Trimestral`. La carpeta de cierres existente es `03_Cierres_Z_Diarios`; no crear duplicado con otro nombre sin decisión de migración.
- Las listas del sitio enumeradas son las bibliotecas `Documentos` y `MarianMadrid_RegistroFiscal`, además de la lista de sistema oculta `wte`. No aparecen `Registro_Cierres_Caja_Z` ni `Registro_Operaciones_Fiscales`.
- Graph documenta `Sites.Manage.All` como permiso de aplicación menos privilegiado para crear listas (y `Sites.ReadWrite.All` como permiso superior). No se ha demostrado que `Sites.Selected` + `write` sea suficiente para ese aprovisionamiento. No ampliar permisos del runtime Wix para crear listas; usar identidad administrativa de setup y retirarla después.
- El conector permite enumerar listas, pero no ofrece acción para crear listas/columnas. No se crearon.

### ACL
- La raíz de la biblioteca fiscal muestra `Propietarios` = `owner`, `Visitantes` = `read` e `Integrantes` = `write`.
- No existe `_QA_SINTETICO`; por tanto no hay ACL aislada verificable. El conector no permite romper herencia ni retirar el grupo general. No se creó la carpeta QA ni se habilitó la bandera sintética.

### Wix y transporte real
- En `sharePointGraph.js` existen `getSharePointConfigurationStatus()` y `uploadAndVerifySharePointPackage()`; no existe `verifyExternalSharePointConnection()`.
- `getSharePointConfigurationStatus()` comprueba presencia de secretos y estado de la bandera QA; no obtiene token ni prueba acceso Graph.
- El método web `deliverExternalRegistryPackage()` exige `artifactId` SHA-256 y permisos de administrador. No acepta `{exportId, targetFolder, allowSynthetic}` del ejemplo del informe aportado.
- El transporte actual solo acepta `SYNTHETIC_TEST`, escribe en `_QA_SINTETICO`, exige `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY === "true"`, bloquea producción y serializa el paquete trimestral con `serializeQuarterlyRegistryContent`. No es un capturador raw de eventos por dominio.
- La consulta de solo lectura al CMS `RegistroIntegracion` devuelve dos registros, ambos de `TPV_CUSTOM_QA`, con `deliveryStatus=NOT_SENT` y `deliveryAttempts=0`. No hay evento C3 preparado/verificado entre esos registros. No se modificó ningún dato.
- Los cinco nombres de secretos Graph aparecieron en la inspección previa de metadatos; no se leyeron sus valores. `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` no aparece configurado. Presencia nominal no acredita credenciales válidas ni acceso efectivo.

### Power Automate, Teams, Outlook y Purview
- No hay conector de Power Automate ni herramienta de administración de flujos en esta sesión. No se crearon ni activaron `PA-C3-01` o `PA-C3-02`.
- El trigger “When a file is created in a folder” está obsoleto; usar “When a file is created (properties only)” en la biblioteca. El trigger de carpeta no procesa automáticamente subcarpetas.
- Outlook continúa bloqueado por `MailboxNotEnabledForRESTAPI`; Teams devolvió 403 al publicar en el canal QA. Las alertas no están aceptadas.
- El catálogo consultado con `get_sensitivity_labels` devuelve vacío, pero enumera etiquetas de sensibilidad, no etiquetas/políticas de retención. No permite concluir que Purview carezca de retención. No hay herramienta Purview administrativa conectada.

### Retención legal
- La AEAT indica como regla general seis años desde el último asiento realizado en los libros para conservar libros, correspondencia, documentación y justificantes empresariales (art. 30 del Código de Comercio); no equivale al plazo de prescripción tributaria de cuatro años.
- Una etiqueta genérica de cinco años desde creación no acredita esa obligación. Diseñar la retención por clase documental y ancla temporal jurídica, con validación fiscal/jurídica.
- Purview ofrece anclas desde creación, última modificación, etiquetado o evento según política/etiqueta. Algunas capacidades avanzadas (event-based, disposition review y marcar como record/regulatory record) requieren licencias específicas que no se han verificado para este tenant. No afirmar que Business Standard incluye WORM o retención inmutable avanzada.

### Matriz de verificación del informe aportado
| Punto | Resultado |
|---|---|
| Cinco secretos Graph | Nombres presentes en metadatos previos; valores/validez no probados |
| Transporte Graph app-only | Código presente; runtime no probado |
| Hardening QA-only | Confirmado en código; bandera QA ausente |
| Sites.Selected + write | Diseño correcto; concesión real no verificada |
| `verifyExternalSharePointConnection()` | No existe en el código actual |
| Biblioteca/rutas del informe | Corregir a sitio `MarianMadridCumplimiento` y biblioteca `MarianMadrid_RegistroFiscal` |
| Carpetas propuestas | No creadas; algunas duplican o contradicen nombres existentes |
| Dos listas de indexación | No existen en la enumeración actual |
| PA-C3-01/02 | No creados ni activados |
| Retención de cinco años desde creación | No acredita seis años desde último asiento para libros empresariales |
| Purview WORM/retención | No verificado; requiere comprobación administrativa y de licencias |

**Decisión:** NO-GO para pruebas online de escritura. Se permiten pruebas offline y lecturas de diagnóstico. Habilitar Wix → SharePoint únicamente después de aislar ACL QA, verificar permiso app-only, corregir la firma/health-check del código y demostrar un E2E exclusivamente sintético.


### Aclaración adicional de mínimo privilegio por biblioteca

- `Sites.Selected` concede el acceso seleccionado a nivel de colección de sitios; el rol `write` no limita por sí mismo la aplicación a la biblioteca fiscal.
- Microsoft Graph documenta también permisos seleccionados de nivel inferior: `Lists.SelectedOperations.Selected` para una lista concreta y `Files.SelectedOperations.Selected` para archivos/carpetas o una biblioteca documental. Dado que el destino de negocio es una sola biblioteca, evaluar primero el scope seleccionado de biblioteca/archivos antes de otorgar `Sites.Selected` con `write` a todo el sitio.
- Cualquier scope seleccionado necesita consentimiento Entra y concesión explícita sobre el recurso; sin los dos pasos no hay acceso. La asignación a lista/archivo/carpeta interrumpe la herencia en ese recurso, por lo que la ACL y sus límites deben revisarse antes de concederla.
