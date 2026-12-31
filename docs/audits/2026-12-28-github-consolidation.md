# Consolidación GitHub — 2026-12-28


> **Nota de vigencia (2026-12-31):** este informe conserva el estado y la interpretación vigentes en su fecha. Para el contrato actual de autorización TPV, consulta `docs/TPV-UNIFIED-FLOW.md` y `docs/audits/2026-12-31-tpv-access-roles-buttons-cms.md`; en la rama USER la autorización actual se resuelve por allowlist o Bookings Staff CONNECTED, no por `currentMember.getRoles()`.

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama de referencia:** `main`  
**HEAD inspeccionado:** `8a599e3da0d0b8deefd015f090d626b7a6b0fb1d`  
**Intervención:** consolidación de PR abiertas, comparación con código vigente, clasificación de incidencias y actualización documental.  
**Resultado:** 3 PR cerradas por duplicidad/supersedencia; 1 PR abierta como Draft por una cuestión de identidad USER que requiere prueba; 32 issues permanecen abiertas. La PR #1998 documental se fusionó después de superar CI en `55874f1b90f866ae42685bd957997d0a02970f7d`; no se fusionó código de aplicación.

## 1. Pull requests

| PR | Estado final | Decisión |
|---|---|---|
| [#1994](https://github.com/nachoortegazgz/marianmadridz/pull/1994) | Cerrada, sin merge | La resolución CAS de alertas ya está integrada en `main` por PR #1963. El helper, la política ALERT y el read-back existen en el código actual. El test de `main` incluye además replay/read-back más completo. La rama estaba 59 commits detrás y sin CI propio. |
| [#1995](https://github.com/nachoortegazgz/marianmadridz/pull/1995) | Cerrada, sin merge | Duplicada funcional de #1994: mismos seis archivos y mismo cambio funcional. No se identificó código único que preservar. |
| [#1996](https://github.com/nachoortegazgz/marianmadridz/pull/1996) | Abierta como Draft | No fusionar. Propone autorización USER por Bookings Staff exacto/CONNECTED y rol funcional explícito, en lugar de reutilizar `currentMember.getRoles()`. El contrato de identidad USER no está resuelto con evidencia Runtime suficiente. La rama estaba 46 commits detrás, `mergeable=false`, sin checks publicados. |
| [#1997](https://github.com/nachoortegazgz/marianmadridz/pull/1997) | Cerrada, sin merge | Precedencia `ADMIN > PROPIETARIO > STAFF`, test unitario, tests de integración y auditoría ya presentes en `main`; el test vigente de `main` añade cobertura de fallo de lookup USER. Rama 38 commits detrás y sin CI propio. |

### Criterio de autorización TPV USER pendiente

La documentación oficial Wix de `currentMember.getRoles()` especifica que:
- Un miembro autenticado recibe sus roles de miembro.
- Un site owner o contributor con permisos administrativos recibe sus roles y un rol adicional `{ name: "Admin" }`.
- Otras identidades reciben rechazo de la consulta.

Fuente oficial: https://dev.wix.com/docs/velo/apis/wix-members-backend/current-member/get-roles

Esto respalda la precedencia de rol de sistema ya integrada en `main`, pero no demuestra por sí solo la vinculación exacta entre `auth.getTokenInfo().subjectId` y el contexto `currentMember` para cada sesión `USER`, ni resuelve si un colaborador USER no-admin debe poder operar mediante un vínculo Bookings Staff. Por eso #1996 se mantiene como Draft para definir y probar una matriz de identidad:
1. USER owner/contributor con permisos administrativos.
2. USER colaborador no-admin con Bookings Staff exacto, CONNECTED y rol funcional explícito.
3. USER sin Staff, con Staff desconectado, duplicado o con otro `wixUserId`.
4. MEMBER STAFF/PROPIETARIO y MEMBER sin rol.
5. Error/indisponibilidad de cada proveedor.

El criterio sigue siendo fail-closed: sin rol explícito, con identidad ambigua/no coincidente o con fallo del proveedor de autorización no se concede acceso. Bookings Staff no autoriza a MEMBER ni se permite rol profesional implícito.

## 2. CI y estado de main

Para el HEAD `8a599e3da0d0b8deefd015f090d626b7a6b0fb1d`, GitHub devolvió:
- Backend offline quality gates — push/main: SUCCESS, run `52289489419`.
- Documentation quality: SUCCESS, run `52289489405`.
- El endpoint de combined status no publicó status entries independientes.
- No se encontraron workflow runs de evento `pull_request` para los cuatro heads revisados.

Los resultados de CI de `main` no se atribuyen a las ramas cerradas ni sustituyen Wix Runtime. La PR #1998 (solo documentación) superó Documentation quality (run `52291361412`) y Backend offline quality gates (run `52291361316`), ambos SUCCESS, antes del merge. No se afirma aceptación Runtime, despliegue o sincronización del código al Editor Wix.

## 3. Issues

La búsqueda final devuelve **32 issues abiertas**. No se cerró ninguna: las incidencias conservan criterios de aceptación externos/offline pendientes, entre ellos Runtime Wix, concurrencia/read-back CMS, Bookings F1/F2, automatizaciones, checkout de prueba, seguridad de ledgers, SharePoint app-only/ACL/writer y aceptación fiscal. Ejemplos prioritarios: #525, #1640, #1616, #173, #520, #416, #1210, #1212, #1204, #290, #261 y #1792.

No se considera resuelta una issue porque el código esté integrado o el CI offline sea verde cuando su aceptación exige lectura/escritura controlada en Runtime, evidencia documental o validación del propietario.

## 4. Límites y salvaguardas

- La PR #1998 documental se fusionó en `main` como commit `55874f1b90f866ae42685bd957997d0a02970f7d` tras CI verde; solo cambió `docs/STATE-NOW.md`, `docs/INDEX.md` y esta auditoría.
- No se fusionó ninguna PR de código.
- No se ejecutaron WebMethods Wix, crons, Bookings, Payments, TPV, caja, asientos, cierres Z, writers SharePoint ni remisiones AEAT.
- No se modificaron CMS, pagos, ACL, roles ni configuración del tenant.
- `RELEASE: NO-GO` permanece vigente.
- No se reintroduce `RawSourceOutbox`, su código ni sus flujos eliminados.
- Los ledgers y registros económicos siguen sujetos a append-only; no se fabrican cierres ni movimientos para resolver alertas.

## 5. Siguiente gate concreto

Resolver #1996 con evidencia de la matriz USER/MEMBER y contrato oficial de Wix; actualizar la rama desde el `main` vigente, ejecutar Backend offline quality gates y Wix platform guards, y completar la validación Runtime autenticada antes de cualquier merge o cambio de permisos. Mantener abiertas las issues externas hasta que cada criterio de aceptación tenga evidencia verificable.
