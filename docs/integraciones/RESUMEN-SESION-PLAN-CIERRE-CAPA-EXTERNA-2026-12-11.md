# Resumen de sesión y plan de cierre de Capa externa

**Fecha y hora de corte:** 2026-12-11, 06:38 CET  
**Proyecto:** Marian Madrid · Wix Classic/Velo → Microsoft 365 · SharePoint `MarianMadrid_RegistroFiscal`  
**Rama revisada:** `feat/capa3-sharepoint-auto-sync`  
**Commit al inicio de esta sesión:** `88774d01d0784cd31c64ad15ee2fb94fbdc10ed6`

## Resumen de la sesión

Se completaron los ACL previamente autorizados en SharePoint. Se leyeron después las asignaciones efectivas mediante REST.

- `05_Paquetes_Gestoria_Trimestral`: Propietarios conserva Full Control; Members y Visitors no tienen asignación.
- `07_Laboral_RD8_2019`: herencia rota; Propietarios conserva Full Control; Members y Visitors no tienen asignación.
- `08_Auditoria_y_Trazabilidad`: herencia rota; Propietarios conserva Full Control; Integrantes/Members tiene Read; Visitors no tiene asignación.
- Los tres elementos devolvieron `HasUniqueRoleAssignments=true`. No se añadieron grupos ni usuarios.

Power Automate se inspeccionó en `marianmadrid (default)`. **All flows** indicó “You don't have any flows”; **Connections** indicó “No connections”. No se creó ni activó un flujo. El equipo/canal de Teams y los destinatarios de correo no están definidos.

La raíz de `MarianMadrid_RegistroFiscal` muestra las ocho carpetas principales. La ruta REST de `08_Auditoria_y_Trazabilidad` existe. Su consulta devolvió cero archivos y cero subcarpetas antes de guardar este resumen.

[Verificado en código] `src/backend/exports/sharePointGraph.js` implementa transporte Wix backend→Graph→RegistroFiscal, limitado a datos `SYNTHETIC_TEST`, directorio `_QA_SINTETICO`, creación sin sobrescritura y comprobación SHA-256 mediante read-back. El código puede crear `_QA_SINTETICO` si no existe.

[No comprobado] Token app-only válido desde Wix Runtime, carga real, hash read-back en Runtime, metadatos PATCH/read-back y prueba E2E. No se modificaron Wix CMS, ledgers, secretos ni permisos de la app Entra. No hubo envío a AEAT ni acción de Power Automate.

El HEAD remoto al inicio de sesión coincidía con el local. `main` estaba en `2f49e541c83c4208e38be776be885fa6809cb058`. La comparación `main...feat/capa3-sharepoint-auto-sync` devolvió 451 commits exclusivos de `main` y 22 de la rama. No se tocó `main` ni se integraron esos historiales.

Para el registro detallado de las ACL y las fuentes normativas, véase el [dossier SharePoint y Power Automate](DOSSIER-RESOLUCION-BLOQUEOS-SHAREPOINT-POWER-AUTOMATE-2026-12-11.md). Para alcance y permisos de la app, véase el [ADR de Capa 3](../architecture/ADR-2026-12-08-CAPA3-SHAREPOINT-SITE-GRANT.md).

## Acciones para completar Capa externa

### P0 — Reconciliar la rama y fijar una base segura

1. Revisar el diff de `feat/capa3-sharepoint-auto-sync` frente al `main` vivo. La rama tiene 451 commits de retraso y 22 propios según la lectura de 2026-12-11.
2. Determinar con el historial real si se resuelve mediante PR/rebase/cherry-pick o una rama de integración. No forzar pushes ni actualizar `main` directamente.
3. En la base elegida, ejecutar los tests focalizados de Capa 3, `node --check` y los gates aplicables. Documentar SHA exacto y resultados antes de cualquier Runtime.

**Aceptación:** diff revisado, historial reconciliado sin pérdida de cambios, gates vinculados al SHA publicado y `main` intacto hasta aprobación de merge.

### P0 — Cerrar autenticación app-only sin ampliar permisos

1. Comprobar desde el backend/runtime Wix si los secretos existentes permiten obtener token app-only. No devolver ni registrar valores de secretos o tokens.
2. Verificar la identidad de la app y su permiso `Sites.Selected`, más el grant `write` limitado al sitio `MarianMadridCumplimiento`.
3. Comprobar si sigue vigente el consentimiento delegado amplio concedido a Graph Explorer. Si existe y puede revocarse sin afectar a Wix, retirar solo ese consentimiento y verificar que el grant específico de la app Wix permanezca intacto.

**Aceptación:** token válido adquirido desde Runtime y prueba de acceso al drive objetivo con alcance de sitio; ningún permiso amplio añadido a la app Wix; evidencia de lectura sin credenciales.

### P0 — Completar el contrato de metadatos SharePoint

1. Obtener por GET el inventario completo de columnas, tipos, opciones Choice, obligatoriedad, indexación y restricciones.
2. Comparar el esquema con el manifest exportado por Wix. Definir mapeo campo a campo y valores permitidos antes de codificar.
3. Implementar PATCH y read-back solo para los campos acordados. No usar `EstadoEnvioAEAT` como estado del paquete interno ni inventar opciones para `TipoDocumento`.

**Aceptación:** pruebas de contrato cubren mapeo válido, rechazo de valores no permitidos, idempotencia y read-back; ningún campo obligatorio queda sin resolver.

### P1 — Ejecutar una prueba sintética Wix→SharePoint

1. Preparar un `testRunId` y `traceId` nuevos. Cada registro Wix nuevo debe llevar el marcador canónico `PRUEBA-AAAAMMDD-0000XXX`.
2. Invocar el writer/exporter canónico desde el Wix Runtime autenticado; no insertar datos directamente en CMS ni modificar ledgers.
3. Permitir la carpeta `_QA_SINTETICO` solo bajo la biblioteca RegistroFiscal. Crear un archivo nuevo con conflicto `fail`; no sobrescribir.
4. Leer el contenido desde SharePoint, recalcular SHA-256 y comparar con el checksum esperado. Leer después los metadatos acordados y el estado del outbox append-only.

**Aceptación:** un único artefacto sintético creado, identificadores correlacionados, hash y metadatos iguales tras read-back y outbox en estado verificado. Guardar evidencia sin PII ni secretos.

### P1 — Diseñar y probar Power Automate después del transporte

1. Definir una identidad de conexión SharePoint con permisos mínimos y verificar que accede al sitio objetivo. No crear una conexión administrativa amplia por defecto.
2. Si se confirma una acción posterior necesaria, usar el trigger vigente **When a file is created (properties only)**, limitado a `_QA_SINTETICO`. No asumir un conector Wix ni convertir Power Automate en segundo transporte.
3. Confirmar de antemano qué acción debe producir el flujo. Validar las funciones de hash disponibles antes de prometer SHA-256 dentro del flujo; el checksum ya se comprueba en Wix→Graph.
4. No activar notificaciones de Teams o correo hasta identificar conexión y destino. Usar únicamente el contacto QA permitido por `QA-TESTING-POLICY.md`.

**Aceptación:** flujo QA con conexión válida, disparador acotado a la carpeta, prueba con un archivo sintético único y run history revisado; sin eventos sobre carpetas fiscales o laborales ajenas.

### P2 — Completar controles documentales de M365

1. Verificar por biblioteca y grupo quién accede a documentos fiscales y laborales; mantener los ACL ya aplicados en 05, 07 y 08.
2. Revisar licencias y capacidades efectivas de retención/Purview antes de proponer etiquetas. Acordar política y duración con la responsable y la asesoría, evitando aplicar eliminación automática por defecto.
3. Definir si OneDrive debe actuar como copia de seguridad secundaria y comprobar restauración; no equiparar sincronización con backup probado.

**Aceptación:** matriz de acceso revisada, retención aprobada y probada, procedimiento de restauración verificado y sin duplicar datos personales innecesarios.

### P0 — Mantener separado SIF/Veri*Factu

- No enviar registros a AEAT desde esta automatización ni declarar conformidad a partir de archivos, hashes o Power Automate.
- Mantener la implementación SIF bajo revisión específica del RD 1007/2023, sus modificaciones vigentes y las especificaciones oficiales AEAT. La adaptación y remisión deben tener pruebas fiscales propias, aprobación del responsable y trazabilidad independiente.
- Cualquier corrección de registros históricos debe generar operaciones rectificativas trazables; no editar ledgers append-only.

## Orden de cierre

Completar P0 Git y autenticación; cerrar el esquema de metadatos; ejecutar la prueba Runtime única; decidir si Power Automate añade una acción necesaria; después cerrar controles de retención/backup. La capa externa no se declara operativa hasta que la prueba sintética E2E de Wix Runtime, SharePoint read-back y outbox haya pasado en el SHA desplegado.
