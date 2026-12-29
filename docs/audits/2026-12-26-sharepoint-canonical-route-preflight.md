> **PREFLIGHT HISTÓRICO — 2026-12-26:** la afirmación de gate global default-off quedó supersedida por PR #2223 (`main@7073ab7`). El cron horario puede intentar Graph writes si se publica. No reutilizar el resultado como estado actual ni como autorización de ejecución; Runtime/ACL/read-back siguen sin verificar.

# Auditoría SharePoint — destino canónico y rutas físicas

**Fecha:** 2026-12-26 · **Alcance:** lectura Graph delegada y corrección estática de rutas; no es aceptación de Wix Runtime.

## Evidencia viva del tenant

- Sitio resuelto: `MarianMadridCumplimiento` en `/sites/MarianMadridCumplimiento`.
- Biblioteca canónica: `MarianMadrid_RegistroFiscal`; Drive ID verificado contra `list_site_drives` y coincidente con el guard canónico de `sharePointGraph.js`.
- Se enumeró la raíz usando explícitamente ese Drive ID (no la biblioteca predeterminada `Documentos`). Existen las ocho raíces canónicas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019` y `08_Auditoria_y_Trazabilidad`.
- Ambas identidades delegadas conectadas (Marian y Admin) enumeraron las ocho raíces y las rutas consultadas. Esto acredita lectura delegada, no identidad app-only de Wix.
- `05_Paquetes_Gestoria_Trimestral/2026-T4` existe y contiene `Acuse_Envio_AEAT`, `Mayor_Contable` y `Resumen_IVA_IRPF`.
- Las rutas mensuales `2026/12` se encontraron bajo las raíces RAW consultadas de reservas, pedidos, pagos, TPV, caja, devoluciones, facturas, documentos, inventario y laboral.
- `08_Documentos/2026/12` existe. No existe el segmento intermedio `Ejecuciones` en la ruta inspeccionada; la ruta específica de trazas queda bloqueada hasta provisionamiento explícito de la carpeta canónica y verificación de ACL.

## ACL observada

En `08_Auditoria_y_Trazabilidad`, Graph delegada devuelve: grupo Propietarios = owner; grupo Integrantes = read; Admin Marian Madrid = write; Marian Madrid = write. La misma lectura no muestra un principal de aplicación en los permisos compartidos de carpeta. Esto no demuestra por sí solo ausencia del grant app-only `Sites.Selected`, que requiere preflight con el token de aplicación desde Wix. No se modificaron ACL, grupos, herencia ni permisos.

## Causa raíz corregida en código

`targetFolderPath()` generaba `05_Paquetes_Gestoria_Trimestral/{year}/T{quarter}`, pero la estructura física canónica existente usa `{year}-T{quarter}` (ejemplo `2026-T4`). El runbook QA repetía la ruta errónea y afirmaba que la ruta física existente no debía reutilizarse.

La PR cambia el resolver a `05_Paquetes_Gestoria_Trimestral/{year}-T{quarter}`, actualiza el mock contractual para representar la jerarquía física observada y corrige el runbook. El writer sigue create-only, limitado a `SYNTHETIC_TEST`, y resuelve carpetas existentes sin crearlas.

## Límites y bloqueos restantes

- No se ejecutó el WebMethod Wix `runSharePointAppOnlyPreflight` ni `runSharePointSyncDryRun`: las herramientas disponibles permiten leer contexto/API de Wix, pero no invocar un WebMethod Velo del Editor clásico. No se ha comprobado el contenido actual de Wix Secrets Manager ni el token/grant app-only.
- No se realizó Graph upload, read-back de bytes desde Wix, SHA-256 E2E, ni escritura CMS/cursores.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `EXECUTION_TRACES_SYNC_ENABLED=false` se mantienen. No se activó cron ni writer general.
- La exportación de datos de negocio sigue excluida hasta mapping de finalidad, privacidad, retención y aprobación profesional. Power Automate queda limitado a alertas y conciliación auxiliar.
- No se crearon bibliotecas QA, no se movieron ni borraron archivos y no se tocaron los 11 IDs históricos/sintéticos preservados.

## Criterios de aceptación pendientes

1. Desplegar la revisión aprobada en Wix Draft mediante el proceso autorizado y verificar que el código del Editor corresponde al SHA.
2. Invocar `runSharePointAppOnlyPreflight` como Admin; comprobar token app-only, claims `Sites.Selected`, Site ID/Drive ID canónicos y GET de las rutas mensuales; cero escrituras.
3. Verificar ACL efectiva por ruta y la concesión de la aplicación con Entra/Graph; no ampliar Integrantes ni conceder permisos sin aprobación de finalidad/alcance.
4. Ejecutar solo un artefacto `PRUEBA` de alcance reducido si el propietario autoriza expresamente el upload; confirmar create-only, read-back binario y SHA-256; demostrar reset seguro por identidad sintética.
5. Mantener el writer general, cursores y cron cerrados hasta que el paso anterior, privacidad y reconciliación hayan pasado.

**Dictamen:** raíz canónica y rutas mensuales observadas PASS por Graph delegado; discrepancia de ruta trimestral corregida en PR; app-only Wix, ACL de aplicación, upload/read-back y sincronización operacional siguen NOT RUN / NOT ACCEPTED. RELEASE NO-GO.
