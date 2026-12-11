# Capa 3 — estado de integración Wix → SharePoint (evidencia 2026-12-07)

> **Cambio de criterio 2026-12-11:** este documento es evidencia histórica de una implementación anterior orientada a paquetes contables/fiscales. No debe utilizarse como contrato vigente del contenido que se conserva en `MarianMadrid_RegistroFiscal`. La decisión actual exige eventos fuente atómicos y documentos originales, sin transformación contable/fiscal por la aplicación; gestoría elabora derivados en zona separada. Véanse [ADR raw-source](../architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md), [plan de acción](../architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md) y [estado actual](../STATE-NOW.md).

> **Nota de vigencia 2026-12-07:** este documento conserva una captura de evidencia externa y código anterior. Para estado actual consultar [STATE-NOW](../STATE-NOW.md) y [arquitectura SharePoint](../architecture/SHAREPOINT-REAL-ARCHITECTURE.md). En main se corrigió `ensureTargetFolder()` para crear todos los segmentos de las rutas allowlist y se movió `@microsoft.graph.conflictBehavior=fail` a la query URL de creación de carpetas. [Ver código](../../src/backend/exports/sharePointGraph.js) y [test contractual](../../src/backend/tests/sharePointGraph.contract.test.mjs). No hay prueba Runtime de escritura ni read-back.


**Corte documental:** 2026-12-07  
**Base Git inspeccionada:** `main` · `496bfe0d43f9b4d388a84fce53d186f752c70434`  
**Estado:** estructura SharePoint identificada; consentimiento Graph `Sites.Selected` concedido en Entra; grant `write` a la site collection pendiente; transporte Wix → SharePoint no verificado en Runtime.  
**Fuente:** ZIP aportado por el propietario en esta conversación, contrastado con el código y la documentación existentes en `main`. Este documento no certifica una entrega real.

## 1. Resumen ejecutivo

La integración tiene ya tres piezas diferenciadas:

1. **Destino documental real identificado:** sitio SharePoint `Marian Madrid - Archivo de Cumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`, IDs de site/drive y árbol documental registrados en [SHAREPOINT-REAL-ARCHITECTURE](../architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
2. **Preparación y trazabilidad en código:** existen el contrato de exportación, el adaptador Microsoft Graph y el outbox Capa 3 en `src/backend/exports/`.
3. **Autorización de Graph incompleta:** la aplicación Entra tiene `Sites.Selected` como permiso Application y se registró el mensaje de consentimiento administrativo satisfactorio. La concesión explícita `write` a `MarianMadridCumplimiento` no estaba creada ni verificada en la evidencia aportada.

Por tanto, no describir la integración como conectada, desplegada o validada extremo a extremo. El código y el consentimiento de Entra no prueban acceso efectivo al sitio, carga de archivos, escritura de metadatos ni read-back.

## 2. Evidencia externa aportada

### 2.1 Sitio, biblioteca y estructura

[Verificado en evidencia Microsoft Graph incluida en el ZIP, 2026-12-05/07]

- Sitio: `Marian Madrid - Archivo de Cumplimiento`.
- URL: https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento
- Biblioteca: `MarianMadrid_RegistroFiscal`; no usar la biblioteca genérica `Documentos` como destino.
- Site ID compuesto: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- List/library ID observado por SharePoint REST: `e5041520-5d71-46fa-9553-cb2c74faaf01`.
- La lectura recursiva documentó 34 carpetas, incluidos elementos del sistema Forms, sin errores en esa consulta. Las ocho áreas funcionales y sus rutas confirmadas están descritas en el documento de arquitectura.

**Regla:** preservar la biblioteca y su histórico. No crear bibliotecas paralelas, no migrar, renombrar ni borrar contenido como parte de esta integración.

### 2.2 Metadatos de biblioteca

[Verificado en evidencia SharePoint REST incluida en el ZIP, 2026-12-07]

El campo `TipoDocumento` tiene tipo `Choice`, `FillInChoice=false`. Los valores admitidos exactamente son:

- `F1`
- `F2`
- `R1`
- `Albaran`
- `CierreZ`
- `Paquete`
- `Laboral`
- `Inventario`
- `Otro`

No enviar `ACCOUNTING_QUARTERLY` a esa columna: no es una opción admitida. `Paquete` solo podrá usarse si el contrato funcional del artefacto lo aprueba. Para un borrador interno no presentado a AEAT, no asignar `F1`, `F2`, `R1` ni un estado de envío AEAT ficticio. No se realizaron escrituras de metadatos.

El ADR alojado en SharePoint declara 13 columnas opcionales, siete índices y la vista `All Documents`, con obligatoriedad condicional por tipo documental. La evidencia incluida confirma de forma directa el esquema/opciones de `TipoDocumento`; no equivale a una relectura actual de las 13 columnas, índices y validadores.

### 2.3 Entra ID y permisos Microsoft Graph

[Verificado en la secuencia de evidencias Entra incluida en el ZIP, 2026-12-07]

- La aplicación `wix-marianmadrid-capa3-sync` muestra `Sites.Selected` como permiso de tipo Application.
- La lista persistente dejó de mostrar el permiso delegado `User.Read`.
- La interfaz mostró `Grant consent successful` al conceder consentimiento administrativo.
- **Pendiente:** crear y verificar el grant específico `write` sobre la site collection `MarianMadridCumplimiento`, asociado al Application/Client ID correcto.
- **No comprobado:** lectura autenticada desde la identidad app-only de Wix, escritura, lectura posterior y acceso efectivo al drive.

El consentimiento de `Sites.Selected` no concede por sí solo acceso al sitio. Se requieren tanto el consentimiento del scope como la concesión explícita al recurso. La evidencia de Microsoft Learn incluida en el ZIP identifica `POST /sites/{siteId}/permissions` con rol `write` como mecanismo previsto.

### 2.4 Secretos Wix

La lectura histórica de Wix Secrets Manager descrita en la evidencia encontró nombres `MM_GRAPH_*`, pero sus metadatos/descripciones eran placeholders o referencias incorrectas (tenant/client pendientes, site desconocido, drive apuntando a `Documentos` y ruta antigua). No se revelaron valores secretos.

No asumir que esos secretos están correctamente configurados. Antes de Runtime hay que comprobar nombres y presencia desde el backend/Secrets Manager sin exponer valores, y corregir los IDs/ruta para apuntar a `MarianMadrid_RegistroFiscal`. No copiar secretos, tokens ni valores al repositorio, ZIP, logs o documentación.

## 3. Estado del código contrastado en main

[Verificado en código por inspección de `main` en SHA `496bfe0d43f9b4d388a84fce53d186f752c70434`]

| Archivo | Responsabilidad observada | Límite |
|---|---|---|
| `src/backend/exports/exportContract.js` | Construye un paquete trimestral determinista, normaliza registros, genera checksum SHA-256 y manifest. | Preparación en memoria; no persiste ni entrega el artefacto. |
| `src/backend/exports/sharePointGraph.js` | Adaptador Graph; lee configuración de secretos y define rutas diferenciadas para `SYNTHETIC_TEST` y `PRODUCTION_CANDIDATE`. | La presencia del adaptador no acredita credenciales, permisos ni ejecución externa. |
| `src/backend/exports/integrationOutbox.js` | Registra eventos de integración Capa 3 con metadatos de artefacto, clasificación, checksum e idempotencia. | No acredita que un evento haya sido entregado ni verificado en SharePoint. |

### Hallazgo de contrato que debe resolverse antes de habilitar una ruta productiva

En el SHA inspeccionado, `exportContract.js::classifyExportRows(rows)` rechaza el conjunto si alguna fila no contiene el marcador QA y, cuando todas lo contienen, devuelve siempre `SYNTHETIC_TEST`. El manifest usa directamente ese resultado.

En el mismo SHA, `sharePointGraph.js::targetFolderPath(manifest)` contempla tanto `SYNTHETIC_TEST` como `PRODUCTION_CANDIDATE`, pero el constructor de manifest inspeccionado no genera `PRODUCTION_CANDIDATE`. La ruta de producción queda, por tanto, sin productor demostrado en el flujo revisado. No corregirlo mediante clasificación por fecha ni asumir que la ruta productiva está operativa. Definir primero el contrato de clasificación autorizado por el propietario y añadir pruebas de ambos caminos.

### Compatibilidad de metadatos

El tipo de artefacto interno `ACCOUNTING_QUARTERLY` no coincide con ninguna opción exacta de `TipoDocumento`. No existe mapeo validado entre el tipo interno y la Choice de SharePoint. Mantener el metadato omitido o rechazar la escritura hasta aprobar una correspondencia semántica; no enviar un valor inventado.

## 4. Arquitectura y límites que permanecen vigentes

- Dirección unidireccional: Wix → SharePoint. No hay sincronización SharePoint → Wix.
- Wix Apps y Wix CMS siguen siendo las fuentes autoritativas de hechos operativos; SharePoint custodia artefactos derivados.
- No modificar ni borrar ledgers Wix para facilitar exportaciones.
- No exportar datos de tarjeta, tokens, secretos ni PII que no sea necesaria para la finalidad aprobada.
- No equiparar HTTP 2xx con entrega verificada: exigir lectura posterior de metadatos y contenido, checksum SHA-256 coincidente y correlación por IDs/traceId.
- SharePoint no es, por sí mismo, presentación AEAT, sistema SIF/VERI*FACTU, libro contable legalizado ni aceptación de gestoría.
- No activar cron, Power Automate o automatización externa hasta cerrar permisos, configuración, clasificación, metadatos y prueba controlada.

## 5. Secuencia técnica pendiente

1. Confirmar el Application/Client ID de la app y crear el grant `write` sobre el site ID exacto; después listar permisos y verificar el rol asociado a esa aplicación.
2. Corregir/verificar los secretos Wix para tenant, client, client secret/certificado, site ID y drive ID. No imprimir sus valores.
3. Resolver el contrato `SYNTHETIC_TEST` / `PRODUCTION_CANDIDATE` con pruebas que demuestren ambos resultados sin basarse en la fecha.
4. Aprobar el mapeo de `ACCOUNTING_QUARTERLY` a `TipoDocumento` o dejar el campo fuera del PATCH.
5. Validar nombres internos, tipos y obligatoriedad de las columnas que realmente se escribirán.
6. Ejecutar PoC controlada en `08_Auditoria_y_Trazabilidad/Logs_Integridad_HashChain`: token app-only, lectura site/library, creación de carpeta de prueba, carga, metadatos permitidos, read-back de metadatos y bytes, SHA-256 coincidente. Eliminar únicamente el artefacto de prueba creado por esa ejecución si la política lo permite.
7. Registrar resultado, traceId, IDs externos, eTag/version y checksum; luego ejecutar una entrega end-to-end desde Wix Preview con la misma identidad y sin activar automatización recurrente.

Hasta completar estos pasos, estado Capa 3: **código preparado / autorización SharePoint incompleta / Runtime externo no verificado**.

## 6. Fuentes incorporadas desde el ZIP

- `capa3-evidence.txt`: inventario SharePoint, IDs, árbol y lectura de metadatos/secretos.
- `capa3-evidence-choice-2026-12-07.txt`: opciones reales de `TipoDocumento`.
- `capa3-evidence-readonly-2026-12-07.txt`: secuencia de permisos Entra y consentimiento administrativo.
- `capa3-evidence-graph-docs-2026-12-07.txt`: contratos Microsoft Graph y condición de doble autorización para `Sites.Selected`.
- `ADR-06-capa3-sharepoint-registrofiscal.md` y `CAPA3_REGISTROFISCAL_WIX.md`: decisiones e inventario histórico, sujetos a las evidencias posteriores anteriores.

Los dossiers fechados 2026-11-28 y otros planes del ZIP se conservan como antecedentes, no como estado actual. No se importan sus estados antiguos ni sus diseños alternativos cuando contradicen la evidencia real del 2026-12-07 o el código actual de `main`.


## 7. Actualización de misión — comprobación administrativa y destino (2026-12-07)

Esta sección actualiza el estado de autorización con evidencia de sesión administrativa y de lectura del conector SharePoint. No sustituye una consulta directa del recurso de permisos del sitio.

### Comprobaciones nuevas

- [Verificado en Entra portal] Tenant: MARIANMADRID.EU; Tenant ID `f1524d4e-8509-4e25-b280-dc69d338c1f5`.
- [Verificado en Entra portal] App `wix-marianmadrid-capa3-sync`; Client ID `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`; Service Principal/Object ID observado `e4827abc-4389-4e7a-9b6f-0c0d908d9ccd`.
- [Verificado en Entra portal] Microsoft Graph `Sites.Selected` de tipo Application tiene admin consent Granted.
- [Verificado mediante SharePoint connector] El sitio solicitado resuelve al Site ID `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- [Verificado mediante SharePoint connector] `MarianMadrid_RegistroFiscal` resuelve al Drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`. Se confirmó también que `Documentos` es un drive distinto y no debe usarse.
- [No visible en ficha Entra] La inspección de la pestaña Permissions de Enterprise Application no mostró contexto/grant asociado al sitio. Esta observación **no demuestra por sí sola que el grant no exista**; esa ficha no sustituye el endpoint de permisos de SharePoint.

### Precisión del mecanismo de grant

Para `Sites.Selected`, el permiso de aplicación en Graph y su consentimiento administrativo son solo la primera parte. El grant del recurso se consulta en `GET /sites/{site-id}/permissions` y, si falta, se crea en el recurso del sitio mediante `POST /sites/{site-id}/permissions`, con `roles: ["write"]` y la identidad de la aplicación correcta. No usar `POST /sites/{site-id}/drive/permissions` como mecanismo de grant de site collection. La operación requiere una identidad de aprovisionamiento con privilegios administrativos suficientes; no añadir privilegios globales a la app Wix.

### Estado actualizado y siguiente secuencia

1. Consultar `GET /sites/{site-id}/permissions` y buscar `application.id = 7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`; comprobar `roles` incluye `write`.
2. Solo si la consulta confirma que no existe el grant, crearlo para el Site ID exacto con identidad de aprovisionamiento separada y volver a listar para verificarlo.
3. Verificar en Wix Secrets Manager los cinco nombres canónicos `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID`, `MM_GRAPH_DRIVE_ID`, sin exponer valores.
4. Resolver la clasificación `SYNTHETIC_TEST` / `PRODUCTION_CANDIDATE` y el mapeo `ACCOUNTING_QUARTERLY` / `TipoDocumento` antes de habilitar producción.
5. Ejecutar una única PoC sintética controlada en `_QA_SINTETICO` desde Wix app-only y comprobar upload + read-back SHA-256 + outbox.
6. No activar cron ni exportación productiva hasta que todo lo anterior esté verificado.

**No se ha cambiado ningún permiso, secreto, archivo, metadato ni automatización de SharePoint/Wix durante esta inspección.**
