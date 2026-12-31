# Auditoría P1 — precedencia de roles Wix TPV


> **Nota de vigencia (2026-12-31):** este documento conserva la evidencia histórica de la revisión original. Para el contrato de autorización vigente, la rama `USER` ya no se describe mediante `currentMember.getRoles()`: consulta `docs/TPV-UNIFIED-FLOW.md` y `docs/audits/2026-12-31-tpv-access-roles-buttons-cms.md`, que reflejan el código actual y la ruta USER por Bookings Staff conectado.

**Fecha:** 2026-12-28  
**Baseline main antes del cambio:** `18b150a51ccb7cd81e2ddecda9147bfe42d559ec`  
**PR integrada:** #1978  
**Merge commit main:** `3812332c97e9810f96fdc609f5ac766590b0aa7d`  
**Rama:** `fix/tpv-role-precedence-main-latest-20261228`

## Causa raíz

`resolveTpvMemberRole()` devolvía STAFF antes que PROPIETARIO o Admin. Wix puede devolver varios roles en una sola respuesta. En ese caso el rol STAFF enmascaraba el rol manager y `requireTpvMarianManager()` denegaba operaciones que sí correspondían al propietario/administrador.

## Contrato oficial Wix aplicado

`currentMember.getRoles()` devuelve los roles del miembro autenticado. Para el propietario o colaborador con permisos administrativos devuelve también el rol de sistema `{ name: "Admin" }`; para otras identidades USER la consulta se rechaza. Fuente oficial: https://dev.wix.com/docs/velo/apis/wix-members-backend/current-member/get-roles

Por tanto, el guard Wix se conserva. Bookings Staff sigue siendo atribución opcional, no autorización.

## Cambio quirúrgico

Prioridad corregida en `tpvMemberRolesCore.js`:

1. `ADMIN`
2. `ROL MIEMBROS PROPIETARIO`
3. `STAFF MIEMBROS ROL` (ID inmutable exacto)

No se modifican los guards, permisos WebMethod, ACL ni la configuración del tenant.

## Pruebas

- Unitarias de precedencia para STAFF + PROPIETARIO, STAFF + ADMIN y STAFF + PROPIETARIO + ADMIN.
- Integración USER con varios roles: ADMIN prevalece y habilita manager.
- Integración MEMBER STAFF: Bookings no concede manager.
- USER con lookup de roles Wix rechazado: acceso denegado incluso si existe una ficha Bookings conectada.
- Se eliminan expectativas de test que trataban como realista un USER no administrativo con roles Site Member aislados.

## Alcance y estado

Archivos de código/test: `tpvMemberRolesCore.js`, `tpv.member-roles.core.test.mjs`, `tpv.member-role-auth.integration.test.mjs`, `staff.identity.contract.test.mjs`. Contratos y estado actualizados en los documentos canónicos.

CI final PASS: Backend offline quality gates #11449; Layer 1 62/829, Layer 2 43/419, suite completa 198/1.677, sin fallos; suites afectadas 3/3, 12/12 y 18/18. Wix platform guards #1336 SUCCESS y Documentation quality #4574 SUCCESS. `npm audit` SKIPPED en pull_request. No se ha probado Wix Runtime ni la configuración real del tenant. No se han modificado datos productivos ni se han activado pagos, jobs, notificaciones o efectos externos.
