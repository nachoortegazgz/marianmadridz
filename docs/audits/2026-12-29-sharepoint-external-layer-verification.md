# Verificación de capa externa Wix → SharePoint — 2026-12-29

## Resultado de esta iteración

- PR #2146 está fusionada. Esta iteración conecta `HistoricoCierresZ` como dominio independiente `closureSummaries`; las pruebas integradas cubren ahora las cuatro colecciones CMS exportables y mantienen `RegistrosHorariosStaff` bloqueada por privacidad.
- El dominio `closures` sigue leyendo movimientos Z desde `MovimientosCaja`: `payloadFiscal.logicalCollection` se usa solo como selector Wix y el sobre fiscal se elimina antes de proyectar. El nuevo dominio `closureSummaries` lee `HistoricoCierresZ` y comparte la ruta canónica `03_Cierres_Z_Diarios`, con cursor independiente.
- El dominio `labor` se conserva como dominio soportado y explícitamente invocable, pero se retira de la lista por defecto del cron mientras `CMS_ALLOWED_FIELDS.RegistrosHorariosStaff` permanezca vacío. Una ejecución explícita sigue fallando cerrada, sin upload ni avance de cursor.
- No se cambia AEAT ni se habilitan escrituras fiscales/laborales o modificaciones CMS. El runner de negocio no tiene latch global y el cron horario lo invoca en el código; esta iteración no sincronizó el código al Editor Wix ni ejecutó el cron/Graph, por lo que no se afirma ningún upload Runtime.

## Wix — comprobación en vivo de solo lectura

Sitio: `Marian Madrid Peluquería y Estética`, ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, publicado, Editor clásico y Velo habilitado.

La API Wix Data respondió HTTP 200 al consultar los metadatos de colecciones. Se inspeccionó exclusivamente el esquema, no los elementos/registros. Las cinco colecciones SSOT cotejadas coinciden exactamente con `CMS_SOURCE_FIELDS`, una vez excluidos los cuatro campos de sistema de Wix:

| Colección | Campos de negocio Wix | Campos mapeados | Campos autorizados |
| --- | ---: | ---: | ---: |
| `HistoricoCierresZ` | 63 | 63 | 27 |
| `LibroAsientosContablesDetalle` | 100 | 100 | 21 |
| `MovimientosCaja` | 114 | 114 | 24 |
| `RegistrosHorariosStaff` | 44 | 44 | 0 |
| `TransaccionesTPV` | 23 | 23 | 14 |

No hay campos de negocio live sin mapear ni campos del mapa que falten en Wix. Las listas autorizadas mantienen exclusión de identificadores personales, fiscalidad sensible, datos de contacto y campos AEAT. Los campos restringidos con valor siguen bloqueando el artefacto, salvo el discriminador `payloadFiscal.logicalCollection` usado exclusivamente en la consulta del dominio de cierres y eliminado antes de proyectar.

## SharePoint — destino y permisos

- Destino de código: sitio `MarianMadridCumplimiento`, biblioteca única `MarianMadrid_RegistroFiscal`.
- El escritor de aplicación del código usa Graph app-only, destino canónico, creación sin sobrescritura y lectura posterior con SHA-256.
- La ACL de Gestoría se concedió y leyó de vuelta como `read` en las ocho raíces canónicas en una intervención previa. Esto verifica el permiso Graph configurado, no una sesión interactiva de la persona invitada.
- No se ha realizado un upload de prueba en esta iteración ni se ha probado un read-back desde el proceso Wix.

## SharePoint — verificación de biblioteca y ACL (lectura actual)

- La enumeración de bibliotecas devuelve `MarianMadrid_RegistroFiscal` y la biblioteca heredada `Documentos`. El destino de la integración sigue siendo exclusivamente el drive canónico `MarianMadrid_RegistroFiscal`; no se usa el drive heredado.
- La raíz del drive canónico contiene las ocho carpetas previstas. También aparece una carpeta preexistente `2026/T4` fuera de esas ocho raíces; no se ha creado, movido ni eliminado, para preservar evidencia histórica hasta determinar su procedencia.
- La lectura independiente de permisos en las ocho raíces confirma el rol `read` para el invitado de Gestoría en 8/8. Esta lectura confirma ACL Graph configurada, no autenticación interactiva ni descarga real con la sesión invitada.

## Ejecución y despliegue

- `syncSharePointRegistryJob` está declarado en `jobs.config` con ejecución horaria y llama a `runSharePointSync()`. Se elimina `SHAREPOINT_SYNC_CONFIG.ENABLED` por instrucción expresa de la propietaria; los controles por dominio, Graph canónico, read-back y cursor permanecen. La ejecución efectiva queda pendiente de sincronizar/publicar el código Wix y validar app-only Runtime.
- `labor` está fuera de los dominios por defecto; la invocación explícita falla cerrada sin upload ni cursor. Los fallos de privacidad por dominio no bloquean los dominios independientes aprobados.
- CI de PR #2146: Wix platform guards SUCCESS y Backend offline quality gates SUCCESS. Las nuevas pruebas usan adaptadores/mocks; no equivalen a ejecución en el tenant.
- El conector permite leer contexto y datos de Wix, pero no ofrece invocación de WebMethods Velo ni publicación/sincronización de fuentes del Editor clásico. Por tanto, este commit no acredita que el código del repositorio esté desplegado en Wix.
- Pendiente de aceptación Runtime: ejecutar `runSharePointAppOnlyPreflight` y `runSharePointSyncDryRun` desde el Editor/Runtime Wix; demostrar el permiso app-only `Sites.Selected: write`; ejecutar un artefacto sintético controlado en una ruta canónica ya existente; leerlo de vuelta desde Graph y comparar SHA-256; comprobar cursor/CAS y conciliación. No usar datos de clientes/empleados reales para el canario.

## Enlace de código con Wix Editor

- Wix documenta Git Integration & Wix CLI también para Wix Editor clásico: se inicia desde el icono **GitHub Integration** del panel Code del Editor, se autoriza la app Velo y el flujo crea un repositorio GitHub nuevo; al conectarlo, el editor pasa a modo de solo lectura.
- El repositorio de trabajo contiene el script `wix dev` y dependencias npm Wix, pero no se ha podido demostrar desde las APIs disponibles que la integración GitHub del sitio esté enlazada precisamente a este repositorio.
- El enlace inicial no tiene endpoint de gestión en el conector Wix disponible: requiere completar/confirmar la autorización desde el Editor. La publicación posterior se hace con Wix CLI (`wix preview` / `wix publish`), no con Wix Data API.
- En este entorno no hay ejecutable `wix` instalado y Node es 22.16; la guía actual de Wix CLI exige Node 24.22.1 o superior. No se ha autenticado una CLI ni se ha publicado código. No se ha sustituido ni duplicado el repositorio ni se ha conectado un repo nuevo a ciegas.

## Límites preservados

- AEAT sigue aislado en `TEST_EXTERNAL`; producción no aprobada y todas las escrituras fiscales deshabilitadas.
- `RegistrosHorariosStaff` no se exporta hasta aprobar una proyección mínima y su finalidad/retención.
- Sin `RawSourceOutbox`, sin nuevas colecciones/esquemas/carpetas QA, sin biblioteca alternativa y sin `09_Eventos_Operativos_Raw`.
- Power Automate no sustituye al writer Wix → Graph.
