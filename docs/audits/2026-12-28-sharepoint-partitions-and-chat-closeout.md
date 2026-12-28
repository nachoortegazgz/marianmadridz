# Suplemento de cierre — merges finales y correcciones de navegación/reintento (2026-12-28)

**Base main de este corte:** `8908a08ae02ce070b55d425f8226ee9d0f0f1393` (firma verificada). Este suplemento supersede el estado de PRs descrito en las secciones históricas de este informe.

## PRs integradas después del primer corte

- #2008 integrada: guard TPV USER ligado a Bookings Staff CONNECTED, wixUserId exacto y rol funcional explícito. Checks Backend quality gates y Wix platform guards SUCCESS.
- #2010 integrada: parser/retry Graph respeta el valor completo de Retry-After, hasta 24 h, sin truncarlo al backoff exponencial. Checks de PR SUCCESS.
- #2012 integrada: no duerme dentro de un WebMethod cuando Retry-After excede el presupuesto síncrono; devuelve el 429 original y no reintenta antes. La invocación actual falla cerrada; una invocación posterior puede volver a intentar. Checks de PR SUCCESS.
- #2013 integrada: helper `buildTpvPageUrl` preserva `rc=test-site` al construir `/tpv`, Published permanece limpio y el runner valida que el marcador sobreviva a redirecciones. Checks de PR SUCCESS.

## PRs antiguas cerradas sin merge

- #1996: divergida/Draft, reemplazada por #2008.
- #2007: Backend quality gates falló porque un test contractual seguía exigiendo el antiguo `tpvUrl.searchParams.set`; corrección reaplicada y test actualizado en #2013.
- #2009: rama documental basada en main antiguo; contenido actualizado y fusionado en #2011.

Los cambios no ejecutaron Runtime Wix, escrituras CMS/SharePoint, pagos, automatizaciones ni AEAT. El fix `rc=test-site` corrige un defecto de navegación demostrable, pero no demuestra por sí solo la causa del 403 anterior. La aceptación Runtime sigue abierta. Los hallazgos físicos de particiones no cambian en Cierres Z: 22/22 particiones presentes entre las diez ramas RAW/Inventario/Ejecuciones y Laboral; Cierres Z 0/2; no se crearon carpetas por falta de un create-folder dirigido al Drive ID exacto.

---

# Auditoría de cierre — SharePoint, TPV y GitHub (2026-12-28)

**Corte:** 2026-12-28, 15:45 Europe/Madrid.  
**Main verificado:** `7f3e8222614e3957b47f9973c298cf5fa40384a2` (firma verificada).  
**Biblioteca SharePoint:** `MarianMadrid_RegistroFiscal`.  
**Drive ID:** `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.  
**Sitio SharePoint:** `/sites/MarianMadridCumplimiento`.

## 1. Particiones mensuales: lectura física

Se enumeraron las diez ramas RAW en el Drive ID canónico. Cada una tiene el mes exacto `2026/12` y `2027/01`; además, la enumeración de cada carpeta `2027` devolvió los doce nombres `01`–`12`.

| Rama | 2026/12 | 2027/01 |
|---|---:|---:|
| `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas` | Presente | Presente |
| `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos` | Presente | Presente |
| `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones` | Presente | Presente |
| `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV` | Presente | Presente |
| `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos` | Presente | Presente |
| `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos` | Presente | Presente |
| `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas` | Presente | Presente |
| `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos` | Presente | Presente |
| `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones` | Presente | Presente |
| `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente` | Presente | Presente |
| `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales` | Presente | Presente |

**Resultado: 22/22 particiones presentes** en las diez ramas RAW/Inventario/Ejecuciones y la rama Laboral. Las diez rutas de la allowlist PA-01 (ocho RAW + Inventario + Laboral) tienen `2026/12` y `2027/01` presentes. La subrama `Ejecuciones` conserva su propio árbol anual/mensual; no forma parte de las diez rutas PA-01.

### Excepción: Cierres Z

Ruta inspeccionada: `03_Cierres_Z_Diarios`.

- La raíz contiene únicamente `2026`; no existe `2027`.
- `03_Cierres_Z_Diarios/2026` contiene únicamente `10`.
- Faltan `03_Cierres_Z_Diarios/2026/12` y `03_Cierres_Z_Diarios/2027/01`, incluida la carpeta intermedia `2027`.

**Resultado Cierres Z: 0/2 particiones solicitadas presentes.** No se crearon carpetas.

### Por qué no se ejecutó la creación

La lectura sí se realizó contra el Drive ID canónico. Las acciones de creación de carpetas disponibles para el conector aceptan sitio/ruta, pero no permiten fijar ese `drive_id` exacto. Sin destino de biblioteca inequívoco, una escritura por ruta podría acabar en otra biblioteca predeterminada del sitio. Se mantuvo fail-closed y no se llamó a una acción de creación ambigua.

Graph devolvió un 429 con `Retry-After: 62`; se respetó el cooldown. La PR #2010 ya integrada corrige el truncamiento de esperas largas en `sharePointGraphRetry.js`: respeta `Retry-After` hasta 24 horas y añade regresión para 62 segundos.

## 2. Seguridad TPV USER: integrada

- PR #1996 se cerró sin merge: Draft, divergida 55 commits respecto de main y sin checks.
- PR #2008 se creó sobre la base vigente, revisada y fusionada mediante squash.
- Merge commit: `c6cc0c996d8696aec297c4279968122563531c2f`.
- Head validado: `6278a331b53a1c0adaad2a7b012015468524520d`.
- Backend quality gates: run `52317634585`, SUCCESS.
- Wix platform guards: run `52317634501`, SUCCESS.

Contrato integrado:
- MEMBER conserva validación de subject exacto y rol Wix backend.
- USER requiere un registro Bookings Staff único, CONNECTED, con `wixUserId` coincidente y rol explícito derivado de `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID`.
- USER no hereda `currentMember.getRoles()`, no obtiene ESTILISTA por defecto y solo accede a operaciones manager con mapping ADMIN explícito.
- Fallos del proveedor y mappings ambiguos deniegan acceso.

**La integración de código no cierra el gate Runtime.** Issue #1616 permanece abierto hasta ejecutar matriz autorizada de MEMBER STAFF, MEMBER PROPIETARIO, miembro sin rol, USER con mapping, USER sin mapping, no autenticado y operaciones manager-only.

## 3. TPV HTTP 403 y permisos de página Wix

El contexto Wix consultado confirma que `Marian Madrid Peluquería y Estética` está Published, usa el Editor clásico y tiene Velo habilitado. No se verificó la sincronización del SHA actual del repositorio con Wix Editor.

La documentación de ayuda Wix describe los permisos de página desde el Editor: **Pages & Menu → More Actions junto a la página → Settings → Access/Permissions**. Para una prueba temporal, las opciones documentadas incluyen Everyone o Site Members (All members / Specific members). No se cambió ninguna opción. La búsqueda de API REST no devolvió un endpoint público para cambiar permisos de página; no se intentó una mutación indirecta.

El HTTP 403 del runner sigue sin resolverse. La hipótesis de permiso nativo de página es plausible, no una causa probada. Tras un cambio humano controlado en el Editor y publicación autorizada, debe repetirse el runner y verificar navegación 2xx, handshake y contexto autenticado. No aceptar 403 ni rebajar guards server-side. `?rc=test-site` no aísla CMS LIVE ni sustituye identidad/permisos.

## 4. Consolidación GitHub

| PR | Estado | Resultado |
|---|---|---|
| #2004 | Merged | Contrato Bookings `OWNER_BUSINESS` |
| #2005 | Merged | URI Graph PowerShell segura; script local no ejecutado |
| #2006 | Merged | Cutover NO-GO y límites de purga |
| #1996 | Closed, not merged | Supersedida; sin código integrado |
| #2008 | Merged | Guard TPV USER/Bookings |
| #2010 | Merged | Retry-After Graph de larga duración |
| #2009 | Closed, not merged | Rama documental obsoleta por avance de main; reemplazada por PR #2011 |
| #2011 | Open | Documentación de cierre actualizada sobre main vigente |

PR #2010: head `20738a84460a36501db9b3e70229533e7b5f6245`; Backend quality gates run `52317668777`, Markdown local links run `52317668809`, Wix platform guards run `52317668793`: todos SUCCESS. Merge commit de #2010: `7f3e8222614e3957b47f9973c298cf5fa40384a2`.

Checks post-merge de main observados al corte: Documentation quality run `52317947488` SUCCESS; Backend offline quality gates run `52317947289` IN_PROGRESS; Wix platform guards run `52317947400` PENDING.

### Gobierno de ramas

La lectura `GET /branches/main/protection` devolvió 403 `Resource not accessible by integration`. No se puede certificar desde esta conexión si la protección está activa o ausente. Tampoco hay una acción de escritura de rulesets/branch protection disponible. Issue #210 permanece abierto sin cambios de configuración.

## 5. Issues y límites operativos

- #1616: abierta hasta aceptación Runtime de autorización TPV.
- #173: abierta; el inventario físico no demuestra grant app-only, ACL efectiva de aplicación ni upload/read-back desde Wix.
- #210: abierta; estado de branch protection no verificable con esta integración.
- La ejecución de carpetas Cierres Z queda pendiente de una operación que seleccione el Drive ID exacto y permita read-back.
- No se ejecutaron scripts PowerShell locales.
- No se modificaron ACL, archivos SharePoint, permisos Wix, datos CMS, reservas, pagos, movimientos económicos, automatizaciones, notificaciones ni writers AEAT.
- `RawSourceOutbox` y el dispatcher duplicado siguen retirados; Wix CMS continúa como SSOT.
- No se borraron ni purgaron datos; no se eludieron hooks.

## 6. Gates de release

- `RELEASE: NO-GO`.
- `FISCAL_EXTERNAL_INTEGRATION_READ_ONLY=true`.
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`.
- No se publicó ni sincronizó código en Wix.
- No se habilitaron writers externos, pagos reales, automatizaciones ni comunicaciones.
- `TransaccionesTPV`, `CitasF2`, CajaActual, ledgers y trazas operativas permanecen protegidos.

**Conclusión:** las diez ramas RAW están correctamente particionadas para 2026/12 y 2027/01. La única brecha de estructura mensual es Cierres Z. El guard TPV USER y la corrección de Retry-After ya están integrados y probados offline. Los gates Runtime, el aprovisionamiento seguro de Cierres Z y la aceptación app-only/ACL siguen pendientes. No existe evidencia suficiente para declarar GO.


## Revalidación de protección de main — 2026-12-28 15:55 Europe/Madrid

La consulta actual de `GET /repos/nachoortegazgz/marianmadridz/branches/main` devuelve:
- `protected=false`.
- `protection.enabled=false`.
- `required_status_checks.enforcement_level=off`.
- `required_status_checks.contexts=[]` y `checks=[]`.

Por tanto, **main está desprotegida y no exige checks obligatorios** en esta lectura. Esta evidencia actualiza la nota anterior de 403 del conector: la consulta de branch devolvió ahora el objeto de rama y el estado de protección. La integración disponible no ofrece una acción de escritura de rulesets/branch protection; Issue #210 permanece abierto hasta configurar la protección y verificarla de nuevo. No se ha modificado la configuración de GitHub.
