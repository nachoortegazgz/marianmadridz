# Revalidación GitHub–Wix, Members/CMS y Automations

**Fecha:** 2026-12-30  
**Sitio:** Marian Madrid Peluquería y Estética  
**Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Modo:** lecturas autenticadas y consultas de solo lectura. No se modificaron Wix, CMS, Members, automatizaciones, custom embeds, permisos ni datos.

## 1. GitHub y Wix Editor

### GitHub
- `main` revalidado 2026-12-30 19:37 Europe/Madrid: `acd60d26ceb02d9277bf361060a7407c9c5a15f1`.
- PR #2253 integrada por squash en `d013dd00f2bd657f4c872d46e6f537c07510130d`; no hay PR abiertas.
- CI del HEAD actual: Backend offline quality gates SUCCESS (run `52759240899`) y Documentation quality SUCCESS (run `52759240841`).
- API de rama: `protected=false`; issue #210 permanece abierta.
- El usuario `nachoortegazgz` conserva permiso `admin` en el repositorio.
- El repositorio es administrado por `nachoortegazgz`; permisos GitHub: admin/maintain/push/pull/triage.
- `wix.config.json` contiene el Site ID correcto y `uiVersion=15941`. El repo contiene `src/pages`, `src/backend` y cinco archivos HTML: `#html1.txt`, `#html2.txt`, `#htmlAdmin.txt`, `#htmlTPV.txt`, `#htmlWidgetCustomService.txt`.

### Wix
- GetSiteContext: Draft, Wix Editor clásico, Velo habilitado, EUR y Europe/Madrid.
- No se ha obtenido evidencia que confirme la conexión del panel GitHub Integration del Editor con este repositorio ni el commit que Wix tiene sincronizado. El Site ID correcto en `wix.config.json` no acredita una conexión.
- Wix documenta que la integración Velo sincroniza el Editor con la rama por defecto del repositorio conectado y deja el código del Editor en solo lectura. La publicación es una acción separada.
- La documentación actual indica que la conexión se inicia creando un repositorio nuevo; no se puede conectar un repo existente mediante el flujo de alta. Tras desconectar un sitio, no se puede volver a conectar al repo anterior. Por tanto, **no conectar, desconectar, renombrar ni recrear repositorios** hasta confirmar si `marianmadridz` es el repo Wix original.

### Custom Embeds y HTML Components
La API de Custom Embeds devuelve cuatro registros; no proporciona un mapeo con los cinco HTML Components versionados:
- HEAD `8e007083-3d64-4529-8ed7-4b4a550412cc`, enabled: JSON-LD con propiedad `telephone` duplicada.
- BODY_START `702097f0-bb26-4401-b13e-ceeb7f5925b9`, enabled: referencias a `tu-dominio.com/assets/widget.css` y `widget.js`.
- BODY_END `dc7dd17e-4e66-4566-b359-09d5179492e8`, disabled.
- BODY_END `65e94e99-555f-40ca-a44b-c516fd102628`, enabled: widget antiguo de reservas con servicios/fechas estáticos y enlaces directos a slugs de Bookings.

Estos elementos son una superficie distinta de los cinco archivos `#html*.txt`. No se pudo leer el contenido actual de los HTML Components dentro del Editor mediante la API consultada. Los snippets no se modificaron.

**Cierre pendiente:** abrir Wix Editor → Code → GitHub Integration y registrar repo, rama por defecto y último commit. Comparar después cada HTML Component con su archivo versionado y revisar los cuatro Custom Embeds. Issue [#2255](https://github.com/nachoortegazgz/marianmadridz/issues/2255).

## 2. CMS: inventario y permisos

La consulta actual devuelve **45 colecciones: 16 NATIVE y 29 WIX_APP**. El inventario NATIVE actual es:

`AeatFiscalLedger`, `AeatFiscalOutbox`, `CajaActual`, `CitasF2`, `ComplementosCatalogo`, `ConfigRegistroJornada`, `ControlOperativo`, `HistoricoCierresZ`, `LibroAsientosContablesDetalle`, `MapaStaff`, `MovimientosCaja`, `RegistroIntegracion`, `RegistrosHorariosStaff`, `ServiciosCatalogo`, `TransaccionesTPV`, `TrazabilidadEjecuciones`.

`RawSourceOutbox` no aparece en el catálogo actual. El documento CMS anterior la mantenía en el inventario de 16; debe considerarse superado ese listado.

### Diferencia entre APIs de permisos
- El objeto `permissions` devuelto en el catálogo de colecciones informa ADMIN para las cuatro operaciones en las 16 NATIVE.
- La consulta específica Data Permissions API (`GET /wix-data/v1/permissions`) devuelve item-level:
  - `PRIVILEGED` en 13 colecciones: AeatFiscalLedger, AeatFiscalOutbox, CajaActual, CitasF2, ControlOperativo, HistoricoCierresZ, LibroAsientosContablesDetalle, MapaStaff, MovimientosCaja, RegistroIntegracion, RegistrosHorariosStaff, TransaccionesTPV y TrazabilidadEjecuciones.
  - `CMS_EDITOR` en ComplementosCatalogo, ConfigRegistroJornada y ServiciosCatalogo.
- La documentación Wix define PRIVILEGED como administradores/special permissions y CMS_EDITOR como usuarios con roles CMS. Para acciones sobre items, la lectura específica Data Permissions es la evidencia que debe usarse; la discrepancia con el objeto `permissions` debe mantenerse visible y reconciliarse, no ocultarse.
- GetMyPermissions devuelve true en las cuatro acciones para la identidad conectada en ocho colecciones seleccionadas. Esto solo describe esa identidad autenticada; no acredita permisos de otros colaboradores ni acceso anónimo.
- No se cambiaron ACL. No se probó escritura ni rechazo desde un colaborador CMS_EDITOR.

## 3. Wix Members: superficie de privacidad

Lectura de esquema de las cuatro colecciones Members; no se leyeron registros:
- `Members/FullData`: `read=ANYONE`; 28 campos, incluidos loginEmail, phone, address, correo electrónico, fecha de nacimiento, `custom_alergias-med`, `custom_checkinid`, preferencias y comentarios.
- `Members/PublicData`: `read=ANYONE`; 12 campos, incluidos `custom_correo-electronico` y firstName.
- `Members/PrivateMembersData`: `read=SITE_MEMBER_AUTHOR`; colección deprecated por Wix.
- `Members/Badges`: esquema de insignias.
- Recuentos agregados: FullData=13, PublicData=9. No se recuperó ningún valor personal.
- El intento de contar por `privacyStatus` falló con WDE0080 porque ese campo no admite el filtro; no se infiere cuántos perfiles son PUBLIC o PRIVATE.
- La búsqueda de código en `main` no encontró referencias de aplicación a `Members/FullData`, `Members/PublicData` ni `custom_alergias-med`; las coincidencias son documentales.

Wix documenta FullData y PublicData como colecciones de sistema con permisos fijos; no se pueden endurecer cambiando su ACL en CMS. Wix permite establecer privacidad Public/Private por campo de perfil, pero indica que el miembro puede cambiar esa preferencia. Para alergias/medicación, domicilio, fecha de nacimiento, identificadores de check-in y correo no debe dependerse de un perfil público: revisar y retirar/ocultar esos campos del perfil Members, sin borrar los campos maestros de Contacts ni sus datos. Si el negocio necesita conservar datos sensibles, definir finalidad, minimización y retención y usar almacenamiento propio restringido.

Issue [#2254](https://github.com/nachoortegazgz/marianmadridz/issues/2254). La inspección de privacidad por campo y la prueba anónima siguen pendientes; no se declara brecha explotada ni exposición de valores concretos.

## 4. Wix Automations

Inventario Automations V2:
- 166 automatizaciones en total: 121 PREINSTALLED, 38 APPLICATION, 6 USER y 1 RECIPE.
- 14 ACTIVE: 10 PREINSTALLED y 4 APPLICATION. Los 14 estados se releyeron individualmente con Get Automation.
- Las 4 APPLICATION: dos triggers `wix_form_app-form_submitted` (Contact Form y Contact Form 1) y dos `wix_automations-scheduled_trigger` que delegan a Agent Maker.
- Tareas programadas:
  - `6b25a524-3d7e-4d73-b23d-2a779b77802d`, “Configuración de servicios y productos de tienda”, Task ID `b941912b-b70a-4a56-9ee1-3bd946245680`, revisión 4.
  - `d52ce79b-b26f-46db-8708-383a986c3815`, “Auditoría y corrección de TPV personalizada”, Task ID `b188a04d-3641-436e-bd38-3a326c5b8616`, revisión 3.
- Las 10 PREINSTALLED incluyen avisos al propietario, correos de confirmación/reset de Members, notificación al cliente al guardar tarjeta, aviso de formulario y notificaciones del asistente/CMS.
- La API consultada no expone el run history ni las instrucciones completas de Agent Maker. El Dashboard conserva la evidencia de ejecuciones.
- No se ejecutó Test/Run/Rerun ni se modificó estado/configuración. Issue [#520](https://github.com/nachoortegazgz/marianmadridz/issues/520) sigue abierta.

**Inspección manual:** abrir cada tarea Agent Maker y sus run logs, sin ejecutar ni guardar cambios. Inventariar trigger, schedule, acciones, destinatarios, conexiones y últimas ejecuciones. Las automatizaciones activas que envían emails/notificaciones no deben usarse como mecanismo de QA.

## 5. Identidades y alcance

- GitHub: `nachoortegazgz`, admin del repositorio.
- Wix: la identidad conectada es `nachoortegazgz@gmail.com`; tiene itemRead/Insert/Update/Remove=true en ocho colecciones consultadas. La consulta de contributors devuelve cuatro account IDs, pero no se obtuvo un mapeo fiable de roles/emails. **No se ha demostrado que esta identidad sea el propietario del sitio.**
- `admin@marianmadrid.es` y `marian@marianmadrid.onmicrosoft.com` son identidades de conexiones Microsoft; no se deben presentar como cuentas Wix.
- Los cambios de GitHub se gestionan con `nachoortegazgz`. La conexión Velo, los campos de perfil y las automatizaciones requieren una sesión Wix con rol de propietario o permisos efectivos de administración.

## 6. Resultado y límites

- Revalidación y documentación: completables desde las conexiones disponibles.
- Sincronización GitHub–Wix: **NO DEMOSTRADA**; requiere inspección del panel del Editor.
- Seguridad Members/CMS: **RIESGO DE PRIVACIDAD IDENTIFICADO; REMEDIACIÓN MANUAL PENDIENTE**. Las ACL de las colecciones Wix Members son fijas.
- Inventario Automations: **INVENTARIO API COMPLETADO; INSPECCIÓN DE DEFINICIONES/HISTORIAL PENDIENTE**.
- Release: NO-GO. Sitio Draft.
- No se modificó Wix, CMS, Members, ACL, custom embeds, automatizaciones, jobs, pagos, datos ni publicación.


## 7. Revalidación posterior — 2026-12-30 19:37 Europe/Madrid

### GitHub
- HEAD de `main`: `acd60d26ceb02d9277bf361060a7407c9c5a15f1`, commit firmado/verificado por GitHub.
- No hay PR abiertas. PR #2253 está merged; su merge SHA es `d013dd00f2bd657f4c872d46e6f537c07510130d`.
- Los dos workflows sobre el HEAD actual finalizaron SUCCESS: Backend offline quality gates run `52759240899`; Documentation quality run `52759240841`.
- `main.protected=false`; no hay protección de rama efectiva. Issue #210 sigue abierta.

### Wix y superficies de código
- GetSiteContext vuelve a indicar Draft, Editor clásico y Velo habilitado. La conexión del panel GitHub Integration y el commit sincronizado siguen sin ser consultables por la API disponible.
- Relectura Custom Embeds: cuatro registros. HEAD `8e007083-3d64-4529-8ed7-4b4a550412cc` revision 5 enabled, JSON-LD con `telephone` duplicado. BODY_START `702097f0-bb26-4401-b13e-ceeb7f5925b9` revision 1 enabled, URLs placeholder `tu-dominio.com/assets/widget.css` y `widget.js`. BODY_END `dc7dd17e-4e66-4566-b359-09d5179492e8` revision 2 disabled, mismo placeholder. BODY_END `65e94e99-555f-40ca-a44b-c516fd102628` revision 2 enabled, widget antiguo de reservas con servicios/fechas/slots estáticos y enlaces directos a slugs de Bookings. No se modificaron.
- Los cinco archivos HTML versionados continúan siendo artefactos distintos; no se obtuvo un mapeo API hacia sus hosts HTML Component en Editor.

### CMS y Members
- Relectura de las 45 colecciones: 16 NATIVE y 29 WIX_APP. En las 16 NATIVE, Data Permissions confirma PRIVILEGED en 13 y CMS_EDITOR en `ComplementosCatalogo`, `ConfigRegistroJornada` y `ServiciosCatalogo` para las cuatro operaciones. No se cambiaron permisos.
- Relectura de esquemas Members confirma FullData read=ANYONE (28 campos, incluidos address, loginEmail, phone, birthdates, allergies/medication y check-in ID); PublicData read=ANYONE (12 campos, incluido correo personalizado); PrivateMembersData read=SITE_MEMBER_AUTHOR y deprecated; Badges read=ANYONE. No se leyeron registros ni valores personales.
- API Get Member Privacy Settings: `publicMemberVisibility=VISIBLE_TO_MEMBERS_ONLY`, `publicMemberCandidates=ANYONE`, revision 10 (updated 2026-11-05). API Get Default Privacy Status: `defaultPrivacy=PRIVATE`, revision 2. Los nuevos miembros empiezan privados; los perfiles que un miembro haga públicos solo son visibles a miembros autenticados. Esto reduce la exposición anónima, pero no sustituye la comprobación de visibilidad de cada campo ni una prueba Runtime anónima.

### Automations
- Query paginada completa: 166 automatizaciones (121 PREINSTALLED, 38 APPLICATION, 6 USER, 1 RECIPE); Get Automation individual confirma 14 ACTIVE (10 PREINSTALLED, 4 APPLICATION).
- Las dos APPLICATION programadas Agent Maker siguen ACTIVE: “Configuración de servicios y productos de tienda” (revision 4; startDate `2026-12-28T12:40:00+01:00`; task `b941912b-b70a-4a56-9ee1-3bd946245680`) y “Auditoría y corrección de TPV personalizada” (revision 3; startDate `2026-12-28T13:00:00+01:00`; task `b188a04d-3641-436e-bd38-3a326c5b8616`). La API no devuelve el prompt completo ni run history. No se ejecutó ni modificó ninguna automatización.
- No se puede afirmar que no hayan corrido: sus startDate ya son anteriores al corte. Es imprescindible revisar el historial de ejecuciones en Dashboard, sin pulsar Test/Run/Rerun.

### Decisión
- GitHub/CI: PASS para el SHA actual; protección de main NO PASS.
- GitHub–Wix: NO DEMOSTRADO hasta leer repo/rama/commit en el panel GitHub Integration y comparar los cinco HTML Components.
- Members/CMS: inventario/permisos leídos; privacidad de perfiles y prueba anónima Runtime pendientes. No declarar brecha explotada ni ausencia de exposición por campo.
- Automations: inventario API completo; run history y configuración Agent Maker no aceptados. Mantener sin ejecutar.
- Release: NO-GO. No se modificaron Wix, CMS, Members, ACL, embeds, automatizaciones, datos ni publicación.
