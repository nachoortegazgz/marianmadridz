# Auditoría de cierre — SharePoint mensual, TPV USER y GitHub (2026-12-28)

**Fecha/hora de corte:** 2026-12-28, 15:35–15:40 Europe/Madrid.  
**Main verificado al iniciar:** `3146933201513a8d5bb2fcd9d55a48507d2a9282`.  
**Biblioteca SharePoint:** `MarianMadrid_RegistroFiscal`.  
**Drive ID verificado:** `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.  
**Site:** `/sites/MarianMadridCumplimiento`.

## 1. Particiones mensuales: resultado de lectura física

Se consultaron las diez ramas canónicas RAW siguientes en la biblioteca exacta:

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

En las diez ramas, la enumeración de `2026` devolvió el nombre exacto `12`; la enumeración de `2027` devolvió exactamente `01` a `12`. Por tanto, las veinte particiones solicitadas están presentes. La rama anidada `Ejecuciones` también conserva sus meses propios.

### Excepción: cierres Z

Ruta inspeccionada: `03_Cierres_Z_Diarios`.

- La raíz contiene únicamente `2026`; no existe `2027`.
- `03_Cierres_Z_Diarios/2026` contiene únicamente `10`.
- Faltan, por tanto, `03_Cierres_Z_Diarios/2026/12` y `03_Cierres_Z_Diarios/2027/01` (incluida la carpeta intermedia `2027`).

**Resultado físico:** 20/20 particiones presentes en las diez ramas RAW; 0/2 particiones presentes en la rama de cierres Z.

## 2. Escrituras SharePoint no ejecutadas

No se crearon carpetas. Las acciones de creación de carpetas disponibles para el conector aceptan sitio/ruta, pero no un `drive_id` exacto. La lectura sí se realizó contra el Drive ID canónico. Sin una operación de creación que permita fijar ese mismo Drive ID, no se puede demostrar que una escritura por ruta vaya a la biblioteca `MarianMadrid_RegistroFiscal` y no a otra biblioteca predeterminada del sitio.

Se mantiene fail-closed: no se llamó a una acción de creación ambigua. Tampoco se modificaron ACL, archivos, permisos, datos Wix, SharePoint writers, Power Automate ni AEAT.

Graph devolvió un 429 con `Retry-After: 62` durante la enumeración; se respetó el cooldown antes de continuar. Las lecturas posteriores confirmaron los nombres de las particiones indicadas.

## 3. PR de seguridad TPV USER

La PR #1996 estaba Draft, divergida y 55 commits por detrás de `main`, con `mergeable=false` y sin checks publicados. Se cerró sin merge como supersedida.

La corrección se reaplicó sobre el HEAD actual en una PR nueva y focalizada:

- PR #2008: https://github.com/nachoortegazgz/marianmadridz/pull/2008
- Head inicial: `bff6d78d886b16a03ceedc3b2e96f0ae33331a3e`.
- Backend offline quality gates: run `52317193347`, en ejecución al redactar este addendum.
- Wix platform guards: run `52317193131`, SUCCESS.

El cambio separa identidades:
- MEMBER mantiene comprobación de subject exacto y rol Wix backend.
- USER exige un único Bookings Staff CONNECTED con `wixUserId` exacto y rol explícito derivado de `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID`.
- USER no hereda `currentMember.getRoles()`, no recibe ESTILISTA por defecto y solo obtiene privilegio manager con mapeo ADMIN explícito.
- Los fallos y mapeos ambiguos de Bookings deniegan acceso.

**No integrar PR #2008 hasta que todos los checks requeridos terminen SUCCESS y se revise el diff final.** La aceptación Runtime de identidades sigue pendiente y no se sustituye por CI offline.

## 4. Consolidación GitHub y deuda de proceso

- PR #2004: merged; contrato `OWNER_BUSINESS` y regresión integrados.
- PR #2005: merged; construcción segura de URI Graph en PowerShell. No se ejecutó el script local.
- PR #2006: merged; mantiene explícitamente RELEASE NO-GO y límites de purga.
- PR #1996: cerrada sin merge, supersedida por #2008.
- PR #2008: abierta, CI pendiente.
- Issue #1616: permanece abierto hasta matriz Runtime de MEMBER STAFF, MEMBER PROPIETARIO, miembro sin rol, USER con mapeo explícito, USER sin mapeo y operaciones manager-only.
- Issue #210: permanece abierto; `main` se observó sin branch protection. No se modificó porque las integraciones disponibles en esta intervención no exponen una acción de escritura de rulesets/branch protection.
- Issue #173: permanece abierto; la enumeración física no acredita ACL app-only ni upload/read-back desde Wix.

## 5. Gates y límites conservados

- `RELEASE: NO-GO`.
- `FISCAL_EXTERNAL_INTEGRATION_READ_ONLY=true`.
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`.
- No se publicó ni sincronizó código en Wix.
- No se alteró configuración nativa de permisos de la página `/tpv`; el HTTP 403 del runner sigue pendiente de prueba con permiso de página corregido en Wix Editor.
- No se ejecutaron cobros, reservas, writers económicos/fiscales, automatizaciones, notificaciones ni escrituras desde Wix a SharePoint.
- `RawSourceOutbox` y el dispatcher duplicado siguen fuera; Wix CMS continúa como SSOT.
- No se borraron ni purgaron datos, ni se relajaron ACL.

**Conclusión:** la estructura mensual RAW solicitada está completa para 2026/12 y 2027/01. La única brecha de carpetas de este corte está en Cierres Z. La PR de seguridad está preparada sobre la base actual, pero todavía no está integrada. La evidencia disponible no autoriza GO ni escrituras productivas.
