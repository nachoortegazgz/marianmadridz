# Auditoría y corrección P0 — autorización TPV de identidades USER

**Fecha:** 2026-12-28  
**PR:** asociada a la rama `fix/tpv-user-authz-contracts-20261228`; las PR #1964 y #1967 se cierran como supersedidas por baselines o contratos canónicos anteriores.  
**Baseline main:** `a3163f0fb5c4fa9a6086aac666c1f103c6980194`  
**Rama:** `fix/tpv-user-authz-main-current-20261228`

## Hallazgos confirmados

### P0-1 — Rol Site Member reutilizado en una identidad USER no vinculada

`getTpvStaffCollaboratorAccessContext()` consultaba `currentMember.getRoles()` también para tokens `USER`. La rama podía devolver `authorized=true` sin probar que el miembro asociado a esos roles correspondía al `subjectId` del token USER. La prueba anterior reproducía la concesión con `members._current = null`.

**Impacto:** una identidad USER podía heredar un rol STAFF/ADMIN de un contexto Site Member que no estaba vinculado al sujeto autenticado.

### P0-2 — Asignación implícita de ESTILISTA

La rama USER contenía:

```js
const roleWebsite = staff?.roleWebsite || ROL_WEBSITE.ESTILISTA;
```

Un registro Bookings Staff conectado, pero sin rol funcional explícito, recibía ESTILISTA por defecto y superaba la allowlist.

**Impacto:** una identidad conectada sin autorización funcional asignada podía operar el TPV.

## Causa raíz

Se mezclaban dos dominios de identidad diferentes y se aplicaba una política fail-open al faltar el rol. La identidad USER no puede heredar roles de Site Member ni recibir un rol profesional implícito.

## Corrección quirúrgica

En `src/backend/security.js`:

- MEMBER: mantiene la comprobación de que el `memberId` devuelto por Wix coincide exactamente con el `subjectId` del token y consulta el rol Wix aprobado.
- USER: deja de consultar `currentMember.getRoles()`; resuelve una identidad Bookings Staff exacta mediante `wixUserId`.
- USER exige `identityStatus === "CONNECTED"`, coincidencia exacta de `wixUserId`, `resourceId` y rol explícito leído mediante `_readStaffRole()`.
- Un rol vacío/desconocido no se sustituye por ESTILISTA.
- Una caída del proveedor Bookings falla cerrada.
- Para USER, ADMIN solo procede de una asignación ADMIN explícita del mapa canónico de recursos; las operaciones de manager continúan protegidas por `requireTpvMarianManager()`.
- Se actualiza el comentario de módulo que describía incorrectamente Bookings Staff como mera atribución.

No se cambia `Permissions.Anyone` del transporte WebMethod: las operaciones protegidas siguen autorizándose en backend antes de leer o mutar datos. No se cambian roles ni ACL del tenant.

## Regresiones cubiertas

Se actualizaron:

- `src/backend/tests/tpv.member-role-auth.integration.test.mjs`
- `src/backend/tests/staff.identity.contract.test.mjs`

Casos incluidos:

1. USER con rol Site Member STAFF pero sin vínculo Bookings exacto → FORBIDDEN.
2. USER con identidad Bookings conectada, pero sin rol funcional configurado → FORBIDDEN.
3. Proveedor Bookings indisponible → FORBIDDEN.
4. Identidad Bookings asociada a otro `wixUserId` → FORBIDDEN.
5. USER con asignación explícita ESTILISTA → acceso ordinario, sin permiso manager.
6. USER con asignación explícita ADMIN → permiso manager.
7. MEMBER mantiene la autorización por rol Wix y coincidencia de identidad.

## Limpieza de deuda

- Eliminada la vía de autorización USER basada en roles Site Member no vinculados.
- Eliminada la concesión implícita de ESTILISTA.
- Eliminado el pseudo-rol de salida `WIX_COLLABORATOR`, que no representaba un rol funcional verificable.
- Se conserva `currentMember.getRoles()` para MEMBER, donde sí se comprueba la coincidencia del `memberId`.
- Se conservan helpers legacy usados por consumidores no TPV; no se borran por antigüedad aparente.
- No se hacen eliminaciones masivas ni refactors ajenos al hallazgo.

## Archivos de la corrección

- `src/backend/security.js`
- `src/backend/tests/tpv.member-role-auth.integration.test.mjs`
- `src/backend/tests/staff.identity.contract.test.mjs`
- `docs/PROJECT-CANON.md`
- `docs/TPV-DEVELOPMENT-GUIDE.md`
- `docs/TPV-UNIFIED-FLOW.md`
- `docs/PROJECT-DIRECTIVES.md`

## Validación y límites

- La PR se abre contra el `main` actual desde esta rama; PR #1964 y #1967 se cierran como supersedidas.
- CI backend y Wix platform guards deben terminar sobre el SHA final de la nueva PR antes de aceptar la corrección.
- Las pruebas offline verifican la lógica y los contratos del repositorio; no demuestran permisos efectivos ni comportamiento Wix Runtime.
- No se modificaron CMS ACL, roles, configuración Wix, pagos reales, datos productivos, jobs, notificaciones, automatizaciones, writers externos ni AEAT.
- No se publicó ni sincronizó el código en Wix Editor.

**Release continúa NO-GO** hasta completar los gates CI del SHA final y las validaciones Runtime/tenant autorizadas.
