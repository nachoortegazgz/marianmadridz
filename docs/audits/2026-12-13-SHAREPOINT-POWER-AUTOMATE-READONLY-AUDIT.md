# Auditoría operativa SharePoint y Power Automate — 2026-12-13

## Alcance

Revalidación de solo lectura (Microsoft Graph delegado) del sitio, bibliotecas, estructura y permisos visibles. Revisión de disponibilidad de herramientas para Power Platform/Power Automate. No se realizaron escrituras, cambios de permisos, creación de carpetas ni activación de flujos.

## Identidad y sitio comprobados

- Identidad efectiva del conector SharePoint: `marian@marianmadrid.onmicrosoft.com`.
- Sitio: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Bibliotecas del sitio: `Documentos` y `MarianMadrid_RegistroFiscal`.
- Drive ID fiscal: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- La biblioteca fiscal conserva las seis carpetas de raíz enumeradas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `06_Inventario_y_Stock`, `08_Auditoria_y_Trazabilidad`.
- No se observan en la raíz `05_Paquetes_Gestoria_Trimestral`, `_QA_SINTETICO`, una zona raw dedicada ni una zona separada de derivados.

## ACL observada

La consulta de permisos sobre `06_Inventario_y_Stock` devolvió:
- grupo Propietarios: `owner`;
- grupo Visitantes: `read`;
- grupo Integrantes: `write`;
- además, un permiso de enlace `existingAccess` con rol `read`.

La consulta de permisos sobre `08_Auditoria_y_Trazabilidad` devolvió un permiso `existingAccess` con rol `read`; no expuso el conjunto de grupos como en Inventario. La respuesta del root de biblioteca mostró entradas de grupos con `roles: []`, por lo que no se debe inferir de esa respuesta una ACL efectiva completa.

**Interpretación:** el grupo Integrantes tiene capacidad de escritura en la carpeta de Inventario observada. Esto no identifica qué usuarios concretos pertenecen al grupo ni prueba el acceso efectivo de `admin@marianmadrid.es`, el gestor o la aplicación Wix. La identidad conectada en esta sesión es `marian@marianmadrid.onmicrosoft.com`, pero la consulta delegada no sustituye pruebas de cada identidad.

## Grant de aplicación Wix

La conexión SharePoint disponible es delegada. No ofrece en esta sesión un endpoint administrativo para verificar el recurso `GET /sites/{siteId}/permissions` con el detalle del service principal, ni para conceder el grant. Por tanto, sigue **no verificado** el grant app-only `Sites.Selected` con rol `write` para el Client ID `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef` en este sitio. El consentimiento administrativo tenant-wide de `Sites.Selected` no acredita el grant específico del sitio.

Acción requerida con identidad de aprovisionamiento/administrador:
1. Consultar `GET /sites/{siteId}/permissions`.
2. Identificar `application.id` exactamente igual al Client ID de Wix.
3. Confirmar rol `write` limitado al sitio.
4. Si falta, revisar autorización administrativa y conceder el grant específico con la identidad de aprovisionamiento; no añadir permisos Graph globales a la app Wix.
5. Validar posteriormente un token app-only desde Wix Runtime en entorno QA aislado.

## Power Automate

- **Conexiones autenticadas confirmadas por el propietario (2026-12-13):** Power Automate Management (cuenta mostrada `marian@marianmadrid.es`), Power Platform para administradores V2 (conexión administrativa independiente) y SharePoint aparecen como conectados en la interfaz de Power Automate.
- **Límite de esta conversación:** el catálogo invocable de ChatGPT no expone acciones de Power Automate Management ni Power Platform Admin V2. La búsqueda de herramientas no encontró esas acciones; esto no contradice ni invalida las conexiones autenticadas en el tenant.
- No se ha podido inspeccionar en vivo el entorno `marianmadrid (default)`, sus soluciones, flujos, connection references, propietarios, permisos de ejecución, licencias o historial.
- El inventario histórico del proyecto registró 0 flujos en un corte anterior; no se puede extrapolar al estado actual. Las conexiones están confirmadas, pero su vinculación a connection references de soluciones concretas no está verificada.
- Los flujos PA-01..PA-05 del documento `POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md` siguen siendo diseño, no implementación acreditada.

## Decisiones de seguridad y límites

- No se crean carpetas en la biblioteca fiscal real hasta aprobar la ubicación QA/desarrollo y la matriz ACL. La documentación anterior también exige no alojar una zona de desarrollo aislada dentro de la biblioteca fiscal real por error.
- No se mueve ni altera el histórico.
- No se modifica la ACL actual ni se invita a usuarios.
- No se crean listas/columnas de idempotencia hasta definir propietario, zona y permisos de la lista.
- No se activa Power Automate, HTTP trigger, recurrencia, gateway, writer ni entrega Wix.
- Se conserva `EXTERNAL_INTEGRATION_READ_ONLY=true`; no se lee ni modifica ningún secreto.

## Próxima secuencia operativa

### P0 — SharePoint
1. Resolver y documentar el sitio/drive QA aislado autorizado.
2. Obtener Object ID y tipo de cuenta de `admin@marianmadrid.es`, `marian@marianmadrid.onmicrosoft.com` y gestoría; validar grupos y acceso efectivo con cada identidad.
3. Obtener evidencia de ACL de la zona fuente raw y la zona derivada conforme a la decisión vigente: biblioteca fuente con datos atómicos originales; el gestor trabaja directamente sobre los registros y crea/gestiona derivados en una zona separada.
4. Verificar el grant app-only de Wix `Sites.Selected` específico al sitio.
5. Acordar lista técnica de entregas en QA, columnas internas, clave única/indexada `EventKey`, retención, versionado, auditoría, sensibilidad y protección frente a borrado/sobrescritura.
6. Solo después, crear la estructura QA aprobada y probar create-only, read-back y SHA-256 con datos sintéticos.

### P0 — Power Automate
1. Usar las conexiones administrativas ya autenticadas y confirmar el entorno `marianmadrid (default)`; no crear conexiones duplicadas.
2. Ejecutar `List Flows as Admin (V2)` y recuperar las definiciones con `Get Flow as Admin`; inventariar soluciones, flujos, connection references, conexiones, propietarios y permisos de ejecución; revisar DLP y licencias/conectores premium.
3. Crear solución `MM_RawSource_Integration` en Dev/QA, con variables no secretas y connection references dedicadas.
4. Implementar PA-01 ingestión autenticada; PA-03 documentos como child flow; PA-04 dead-letter; PA-02 conciliación inicialmente manual; PA-05 salud/alertas solo después de validar PA-01.
5. Usar gateway/API segura o validar técnicamente autenticación Entra del HTTP trigger con service principal. Nunca usar trigger público `Anyone`.
6. Validar idempotencia por clave única, create-only sin overwrite, timeout/replay, Secure Inputs/Outputs, read-back y SHA-256. No aceptar ETag/QuickXorHash como sustituto de SHA-256.
7. Ejecutar T01–T15 en QA aislado; exportar evidencias; mantener producción NO-GO hasta aprobación explícita.

## Resultado

Sitio y biblioteca canónica confirmados por lectura delegada. Se confirmó escritura del grupo Integrantes en la carpeta de Inventario; otras respuestas de permisos son parciales y no acreditan ACL de cada identidad. Grant app-only Wix y estado actual Power Automate continúan sin verificación administrativa. No se ejecutaron escrituras ni cambios de configuración.


## Actualización de conexiones administrativas — 2026-12-13

El propietario confirmó en el chat del proyecto compartido que las conexiones Power Automate Management, Power Platform para administradores V2 y SharePoint están creadas y autenticadas. Esta evidencia corrige cualquier lectura anterior que interpretase la ausencia de acciones de Power Automate en ChatGPT como ausencia de conexiones en Microsoft. Sigue pendiente demostrar la invocación administrativa desde ChatGPT y realizar el inventario de flujos. No solicitar ni crear conexiones adicionales.


## Revalidación de estructura SharePoint — 2026-12-13

Consulta GET-only en el sitio y las dos bibliotecas visibles:

- Bibliotecas del sitio: `MarianMadrid_RegistroFiscal` y `Documentos`.
- En la raíz de `MarianMadrid_RegistroFiscal` aparecen seis carpetas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `06_Inventario_y_Stock` y `08_Auditoria_y_Trazabilidad`.
- No aparecen en esa raíz las zonas propuestas `09_Eventos_Operativos_Raw`, `Fuentes_Raw`, `Derivados_Gestoria` ni `_QA_SINTETICO`; tampoco las carpetas `05` o `07`. No se han creado.
- `04_Libros_Registro_AEAT` contiene `Libros_Bienes_Inversion`, `Libros_Facturas_Expedidas` y `Libros_Facturas_Recibidas`.
- `08_Auditoria_y_Trazabilidad` contiene `ADRs_Decisiones_Arquitectura`, `Alertas_Sistema` y `Logs_Integridad_HashChain`.
- La biblioteca `Documentos` tiene en su raíz `2026`, `Documentacion_Empresa`, una carpeta anidada llamada `MarianMadrid_RegistroFiscal` y `PLAN_CONTINUACION_SHAREPOINT_MARIAN.md`. La carpeta anidada `MarianMadrid_RegistroFiscal` contiene solamente `08_Auditoria_y_Trazabilidad`; se registra como estructura parcial/posible legado, no como una segunda biblioteca ni como prueba de duplicación de datos. No mover ni borrar.
- La enumeración de listas Graph devolvió las dos bibliotecas y la lista de sistema oculta `wte`; no se observó ninguna lista operativa/técnica personalizada en la respuesta visible. Las listas de sistema ocultas no quedan cubiertas por esta enumeración.

### Permisos revalidados

- `06_Inventario_y_Stock`: Propietarios = `owner`; Visitantes = `read`; Integrantes = `write`.
- `08_Auditoria_y_Trazabilidad`: Propietarios e Integrantes aparecen con `roles: []`; no se puede inferir permiso efectivo.
- Raíz de `MarianMadrid_RegistroFiscal`: las entradas de Integrantes y usuario observado también devuelven `roles: []`.
- Estos datos no identifican miembros concretos de los grupos ni acreditan acceso efectivo de gestoría, `admin@marianmadrid.es` o la aplicación Wix.

**Conclusión:** todavía no hay una zona QA separada, un área raw física ni un área de derivados confirmadas en la biblioteca fiscal. No crear carpetas ni listas hasta aprobar ubicación, ACL y separación de datos laborales. El histórico permanece intacto.


## Corrección de biblioteca objetivo — 2026-12-13

La auditoría inicial se centró en la biblioteca separada `MarianMadrid_RegistroFiscal`. El propietario confirma que el destino correcto es `Documentos` / `Documentos compartidos`, drive `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S`. No atribuir a Documentos los recuentos, estructura ni permisos observados en la otra biblioteca. La carpeta anidada errónea fue eliminada y la estructura raw vacía se provisionó en Documentos; detalles en [auditoría de corrección](2026-12-13-SHAREPOINT-DOCUMENTOS-LIBRARY-CORRECTION.md).
