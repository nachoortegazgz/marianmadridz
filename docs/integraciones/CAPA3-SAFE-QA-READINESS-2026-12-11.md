# Capa 3 — preparación para pruebas sintéticas seguras

**Fecha:** 2026-12-11  
**Estado:** guardas de código preparadas en esta PR; pendientes CI, revisión y prueba desde Wix Runtime. No desplegado.

## Objetivo

Permitir una prueba manual controlada Wix → Microsoft Graph → `Documentos` (nombre visible `Documentos compartidos`), sin habilitar entregas productivas ni trabajos programados.

## Cambios de seguridad en esta rama

- El transporte Graph solo acepta manifiestos `SYNTHETIC_TEST`. Cualquier otra clasificación falla cerrado con `C3_GRAPH_PRODUCTION_DELIVERY_DISABLED`.
- Se incorpora el secreto-bandera `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY`. La entrega exige que su valor sea exactamente `true`; por defecto ausente o cualquier otro valor bloquea la carga.
- El estado de configuración Graph informa de la bandera ausente sin revelar valores de secretos.
- Se retiran de `jobs.config` los trabajos programados de preparación y entrega C3. Las funciones internas y WebMethods protegidos para administrador siguen disponibles para ejecución manual controlada.
- La ruta de escritura queda limitada a `_QA_SINTETICO` dentro de la biblioteca existente `Documentos` (nombre visible `Documentos compartidos`). No se crean bibliotecas nuevas ni se habilita una ruta de producción.

## Estado de las dependencias externas

Verificado en lectura mediante Microsoft Graph:
- Sitio: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.
- Biblioteca destino: `Documentos` (nombre visible `Documentos compartidos`).
- ID de biblioteca contrastado con el ID documentado en el repositorio.
- Carpetas de raíz visibles: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `06_Inventario_y_Stock`, `08_Auditoria_y_Trazabilidad`.

No se ha verificado mediante esta lectura:
- Grant app-only `Sites.Selected` con rol `write` para la aplicación Wix en este sitio.
- Token client-credentials y acceso de la aplicación Wix.
- Presencia/validez de los cinco secretos Graph en Wix Secrets Manager.
- Sincronización de esta rama a Wix Preview/Runtime.
- Carga y read-back SHA-256 desde Wix Runtime.
- Creación de carpeta QA por la identidad de la aplicación.

La conexión delegada usada para consultar SharePoint no prueba que la aplicación Wix tenga permiso app-only.

## Procedimiento de prueba (no ejecutar hasta completar precondiciones)

1. Revisar y fusionar esta rama tras CI y revisión.
2. Sincronizar exactamente el commit aprobado a Wix Draft/Preview y confirmar el SHA/runtime desplegado.
3. Verificar los cinco secretos `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID`, `MM_GRAPH_DRIVE_ID` en Wix Secrets Manager sin imprimir sus valores.
4. Verificar en Entra/Graph el grant de la aplicación correcta al sitio con rol `write`, manteniendo `Sites.Selected` y sin permisos globales adicionales.
5. Añadir temporalmente `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY=true` en el entorno QA de Wix.
6. Preparar un paquete sintético con marcadores QA explícitos y revisar su manifiesto, periodo, recuento y checksum antes de entregar.
7. Invocar manualmente el WebMethod administrativo de entrega para ese `artifactId`. No ejecutar la entrega automática ni procesar una cola histórica completa.
8. Verificar el archivo en `MarianMadrid_RegistroFiscal/_QA_SINTETICO`, descargarlo y comparar SHA-256 con el manifiesto; confirmar el evento append-only `C3_PACKAGE_VERIFIED` en `RegistroIntegracion`.
9. Repetir con el mismo `artifactId` para comprobar idempotencia; probar un artefacto con clasificación no sintética y confirmar rechazo.
10. Retirar la bandera de QA y comprobar que la entrega vuelve a fallar cerrada.

## Criterios de aceptación

- No se escribe en Wix CMS Live durante la prueba salvo los eventos C3 sintéticos expresamente preparados en el entorno aislado.
- No se crean facturas, asientos, pagos, cierres Z ni reservas.
- No se modifica ningún archivo existente en SharePoint; la carga usa conflicto `fail`.
- Solo aparece el archivo de prueba sintético en la carpeta QA.
- El read-back SHA-256 coincide exactamente.
- Outbox registra preparación, entrega verificada y replay idempotente.
- La clasificación no sintética y la bandera ausente bloquean la entrega.
- Los dos crons C3 permanecen desactivados hasta aceptación manual y decisión posterior.

## Fuera de alcance

No incluye flujos Power Automate, remisión AEAT/VERI*FACTU, firma XAdES, clasificación productiva, publicación Wix ni activación comercial. Power Automate sigue siendo opcional para notificaciones y conciliación documental posterior; no sustituye al transporte Graph.


## Corrección de destino SharePoint — 2026-12-13

El destino correcto para el trabajo raw-source y QA futuro es la biblioteca `Documentos` (nombre visible `Documentos compartidos`) en `MarianMadridCumplimiento`, drive `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S`. Cualquier mención anterior a `MarianMadrid_RegistroFiscal` en este procedimiento queda supersedida para el destino. El secreto Wix `MM_GRAPH_DRIVE_ID` no se ha leído ni actualizado; la entrega continúa bloqueada.
