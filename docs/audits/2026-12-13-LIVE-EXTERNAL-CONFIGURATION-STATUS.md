> **SNAPSHOT HISTÓRICO — 2026-12-13.** No acredita configuración/ACL/flows actuales. La arquitectura objetivo 2026-12-22 se describe en el contrato Wix→SharePoint; verificar nuevamente tenant, permisos, conexiones y flujos antes de implementar.

# Estado live de configuración externa — 2026-12-13

> **Rectificación de esquema posterior:** la revalidación Wix más reciente registrada en `docs/STATE-NOW.md` fija `RawSourceOutbox` en revisión 16, **31 campos**, no 35. Las cifras de 25 campos previos y 35 campos finales de esta captura pertenecen a una lectura anterior del mismo día y quedan supersedidas para describir el estado vigente. No se debe inferir que los diez campos añadidos entonces sigan todos presentes sin comparar el esquema físico actual campo a campo.

## Alcance y criterio
Comprobación de solo lectura de Wix, Microsoft 365 y SharePoint, más cambios aditivos de esquema en Wix CMS. No se habilitó el writer, no se publicaron sitios ni flujos, no se insertaron datos, no se alteraron ACL, no se movieron ni eliminaron históricos y no se recuperaron valores de secretos.

## Wix
- Sitio: `Marian Madrid Peluquería y Estética`, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`; estado devuelto por Wix: `Draft`. Velo habilitado y dominio personalizado asociado. No está publicado en el momento de la comprobación.
- `RawSourceOutbox` existe en CMS, tipo `NATIVE`; antes de esta intervención tenía 25 campos y cero registros.
- Se añadieron de forma aditiva diez campos que consume el adaptador actual: `recordType`, `eventKey`, `sourceDomain`, `relativePath`, `fileName`, `serialized`, `status`, `transportItemId`, `webUrl`, `attempt`.
- Se endurecieron `eventId`, `occurredAt`, `contentChecksum`, `environment` y `createdAt` como obligatorios e inmutables. Los campos nuevos de identidad, ruta y recibo son obligatorios/inmutables salvo `webUrl`, que es opcional e inmutable. `serialized` está marcado cifrado.
- Estado final verificado en la comprobación original: revisión 16, 35 campos, permisos CMS `insert/update/remove/read=ADMIN`, cero registros. No se han creado fixtures.
- La colección sigue protegida por permisos ADMIN; el gestor no debe recibir acceso CMS directo. Su acceso de trabajo se realiza en SharePoint conforme a la separación RAW/derivados.

## Wix Secrets Manager
- Se verificó únicamente la presencia de nombres (nunca valores) de los cinco secretos `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID` y `MM_GRAPH_DRIVE_ID`.
- No aparece `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY`; no se creó ni activó.
- Aparecen nombres legacy `M365_POWER_AUTOMATE_ENDPOINT` y `POWER_AUTOMATE_TOKEN`; no se leyeron sus valores ni se utilizaron. No son parte del camino de escritura RAW aprobado.
- La comprobación de token app-only desde Wix Runtime no pudo ejecutarse desde esta sesión; una petición externa a Microsoft no está soportada por la interfaz Wix REST disponible. La presencia de nombres no demuestra que sus valores sean correctos ni que el grant `Sites.Selected` corresponda al sitio canónico.

## SharePoint
- Sitio canónico accesible: `/sites/MarianMadridCumplimiento`; biblioteca canónica `MarianMadrid_RegistroFiscal`. La biblioteca predeterminada `Documentos` es distinta y no debe utilizarse.
- Existen seis de las ocho raíces documentadas. Faltan `05_Paquetes_Gestoria_Trimestral` y `07_Laboral_RD8_2019`.
- La ruta de fuentes RAW está provisionada en 08 Auditoría y 06 Inventario, con ocho subcarpetas de dominio bajo 08. No se encontró el subárbol `_QA_SINTETICO` requerido por el transporte actual; la ruta sintética completa no está provisionada.
- ACL observadas en `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw`: grupo Visitantes con `read`, grupo Integrantes con `write`, Owners con `owner`. La raíz 06 hereda el mismo patrón. Esto expone RAW a Visitantes y permite edición a Integrantes; debe corregirse antes de cualquier escritura.
- ACL observadas en `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`: grupo Integrantes con `read`, Owners con `owner`.
- No se ha demostrado acceso efectivo de gestoría. No se ha cambiado ACL porque la interfaz SharePoint disponible no expone revocación ni ruptura controlada de herencia; la herramienta de creación de carpetas usa la biblioteca predeterminada `Documentos` y no se utilizó para evitar crear destinos incorrectos.
- No se ha probado token app-only, escritura ni read-back SHA-256 desde Wix Runtime.

## Power Automate
- Las conexiones administrativas mencionadas en documentación no demuestran que los flujos existan o estén configurados.
- No hay herramienta/conector de administración de Power Automate disponible en esta sesión; no se han enumerado ni modificado flujos, connection references, owners, DLP o soluciones.
- El diseño aprobado deja Power Automate como observador/conciliador read-only; Wix/Graph es el único escritor RAW.

## Gates vigentes
- `EXTERNAL_INTEGRATION_READ_ONLY=true` sigue activo en el código.
- No se habilitó la bandera de entrega sintética, no se activaron cron, productores ni webhooks.
- El sitio Wix continúa Draft; no se publicó.
- Estado global: **NO-GO para producción y para E2E externo** hasta corregir ACL, provisionar QA sintético dentro de la biblioteca canónica, verificar grant/app-only desde Runtime, disponer de administración Power Automate y aprobar las pruebas sintéticas con read-back/hash.


## Revalidación posterior — 2026-12-13

Una consulta Wix CMS posterior en esta sesión devolvió `RawSourceOutbox` revisión 16, **31 campos físicos**, cero registros y permisos ADMIN. Esta lectura más reciente supersede el recuento de 35 campos de la comprobación original de este documento. No se insertaron fixtures ni se modificaron registros.

La inspección estática del repositorio confirma que `writeRawSourceEvent` no tiene consumidores de dominio: solo aparecen el wrapper/core, recuperación, pruebas y documentación. No hay wiring acreditado desde los handlers de Wix Bookings/eCommerce ni desde un job Runtime. Por tanto, el capturador RAW no está operativo aunque existan módulos y tests offline.

El adaptador `src/backend/exports/rawSourceOutbox.js` consume campos de reserva y recibo (`eventKey`, `recordType`, `relativePath`, `fileName`, `serialized`, `status`, `transportItemId`, `webUrl`, `attempt`, entre otros). El esquema físico actual debe reconciliarse campo a campo con el adaptador; la diferencia de recuento impide afirmar compatibilidad hasta completar matriz de nombres, tipos, nulabilidad, obligatoriedad, inmutabilidad e índices y probarla en sandbox.

En PR #1313, backend offline quality gates y Documentation quality están SUCCESS. Gitleaks no llegó a ejecutar el escaneo: el paso de preparación rechazó el historial porque contiene merge commits (`PR history contains merge commits`). El estado del check es FAILURE; no se ha reportado un secreto concreto en este run. La rama debe recrearse/rebasarse linealmente y volver a escanearse antes de merge.

No se habilitó el writer, no se conectaron productores, no se activaron jobs/webhooks, no se publicaron sitios ni se modificaron ACL o datos SharePoint. Estado sigue NO-GO E2E/producción.
