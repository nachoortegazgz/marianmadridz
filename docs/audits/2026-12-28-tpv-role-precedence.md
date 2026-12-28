# Auditoría P1 — precedencia de roles Wix TPV

**Fecha:** 2026-12-28  
**Baseline main:** `a5938812739871e3e4299f54b5eefc6585ccaf03`  
**Rama:** `fix/tpv-role-precedence-main-current-20261228`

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

CI final pendiente. No se ha probado Wix Runtime ni la configuración real del tenant. No se han modificado datos productivos ni se han activado pagos, jobs, notificaciones o efectos externos.
