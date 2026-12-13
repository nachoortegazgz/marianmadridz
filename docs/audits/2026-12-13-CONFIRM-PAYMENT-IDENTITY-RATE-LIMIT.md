# Identidad de sesión antes del rate limit de confirmPayment — MVP-15 / T-24

**Corte:** 2026-12-13  
**Estado:** implementación en rama; pendiente CI.

## Diagnóstico

`citasManager.confirmPayment` aplicaba el rate limit con `orderId` controlado por el cliente antes de resolver la identidad. Esto permitía que una sesión miembro consumiera el bucket de otro pedido conocido, afectando la disponibilidad de confirmación de ese pedido. Además, `_assertBookingOwner` volvía a consultar el miembro por cada reserva/F2 emparejada.

## Corrección

- Resolver `members.getCurrentMember({ fieldsets: ["FULL"] })` al inicio de `confirmPayment`.
- Obtener `sessionMemberId` desde el objeto resuelto por servidor. Si no existe, fallar con `AUTH_REQUIRED` antes de consumir el rate-limit bucket.
- Aplicar el rate limit por `sessionMemberId`, no por `orderId` del payload.
- Pasar el miembro verificado a `_assertBookingOwner(cita, traceId, sessionMember)` para evitar reconsultas y mantener la comprobación de propiedad/ADMIN staff en el mismo contexto.
- Mantener `Permissions.SiteMember`: esta ruta confirma el pago de una reserva propia y requiere identidad de miembro. No se convierte en `Permissions.Anyone` ni se autoriza un USER colaborador sin una correlación de identidad oficial demostrada.

## Límite de identidad USER

El resolver actual de `staff.js` normaliza `associatedWixIdentity.identificationData.memberId` y `contactId` cuando la conexión está CONNECTED; no expone una correlación probada entre `auth.getTokenInfo().subjectId` de tipo USER y un registro `MapaStaff`. Por tanto, aceptar USER en este WebMethod exigiría un contrato de mapeo autorizado y verificado; no se sustituye por comparación de nombres, emails ni IDs inferidos.

## Prueba añadida

- `CITAS-IDENTITY-03`: comprueba que la resolución de miembro y `sessionMemberId` preceden al rate limit, que el bucket usa ese ID y que la comprobación de propiedad reutiliza el contexto resuelto.

## Límites

- **[Verificado en código de rama]** Rate limit ya no depende de un `orderId` enviado por el cliente; el memberId se obtiene del provider Wix antes de ejecutar la lógica económica.
- **[No comprobado]** CI, Wix Runtime, sesiones reales MEMBER/USER, carga de rate limit y retorno de checkout.
- **[Seguridad]** No se cambia el permiso nativo, no se acepta identidad del payload, no se altera el ledger, no se cobra ni se escribe CMS.
