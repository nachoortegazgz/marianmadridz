# Cierre técnico — identidad de personal y autorización TPV

**Fecha:** 2027-01-02  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama base revisada:** `main`  
**HEAD revisado:** `51976ce7d88b104996ea5d42e441dbb0b602cd28`

## Resultado de la revisión

La micro-tarea de autorización TPV descrita en el dossier de trabajo ya estaba implementada en `main`. No se repitieron cambios de código ni se alteraron los archivos excluidos por la frontera de hilo.

### Contratos confirmados en el código

- `src/backend/tpv/tpvMemberRolesCore.js` contiene los IDs inmutables:
  - OWNER: `3a929562-bc31-46ac-8799-6daec4be5db2`.
  - STAFF: `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc`.
- `resolveTpvMemberRole()` prioriza el rol de sistema `ADMIN` y el ID OWNER; reconoce STAFF por su ID; devuelve `null` para títulos personalizados sin ID coincidente.
- `src/backend/staff.js` extrae `contactId`, `memberId` y `wixUserId` desde `associatedWixIdentity.identificationData` sin condicionar la extracción al estado de conexión. Conserva `identityStatus` como metadato.
- `src/backend/security.js`:
  - MEMBER: comprueba que el sujeto del token coincide con el miembro actual y resuelve autorización exclusivamente con `currentMember.getRoles()` y `resolveTpvMemberRole()`.
  - USER: aplica la allowlist de desarrollador o la coincidencia exacta de `wixUserId` con un registro Bookings Staff y un rol web permitido.
  - La coincidencia de identidad de staff mantiene las comprobaciones exactas de `contactId`, `memberId` y `resourceId`, sin filtrar por `identityStatus`.
  - No contiene `_throwIfAllStaffIdentitiesDisconnected` ni el error `STAFF_IDENTITY_NOT_CONNECTED`.
- `src/backend/tpv/tpvContext.js` delega autorización en `requireTpvStaffCollaboratorAccess()` y no aplica un filtro por estado CONNECTED.

### Cobertura contractual presente

- `staff.identity.contract.test.mjs`: DISCONNECTED y PENDING conservan los tres identificadores de `identificationData`.
- `tpv.member-roles.core.test.mjs`: IDs OWNER/STAFF, títulos sin ID, títulos renombrados y precedencia ADMIN.
- `tpv.member-role-auth.integration.test.mjs`: MEMBER por rol Wix, denegación de títulos sin ID, USER por identidad exacta y rol web permitido incluso con estado DISCONNECTED; conserva denegación por identidad/rol no coincidente.
- `tpv.authenticated-bootstrap.contract.test.mjs`: comprueba la separación entre identidad autenticada y autorización backend, y el límite de autorización compartido.

## CI y evidencia

El workflow de calidad de backend asociado al push de `main` en el HEAD revisado terminó en `completed/success`:

- Backend offline quality gates: run `53212899099`.
- Job Backend quality gates: `164785666300`, `completed/success`.
- Pasos Layer 1, Layer 2, suite offline completa, pruebas P0 modificadas y ESLint: `completed/success`.
- Documentation quality: run `53212899089`, `completed/success`.

Esta evidencia acredita CI offline sobre el HEAD indicado; no acredita runtime Wix ni pruebas E2E en el tenant.

## Alcance y exclusiones respetadas

No se modificaron:
- capas AEAT ni sus validadores;
- SharePoint / Microsoft 365;
- `bookingCore.js`, `data.js`, `#htmlTPV.txt`;
- archivos de runtime o workflows;
- CMS, reservas, pagos, notificaciones, automatizaciones, secretos ni publicación.

No se ejecutaron cobros reales, notificaciones, escritores externos ni remisiones AEAT.

## Pendientes que siguen bloqueados o no acreditados

1. **Runtime Wix / Preview autenticado:** no hay evidencia de sesión gráfica autenticada disponible en esta ejecución. Por ello no se declara validado el acceso real de Nacho, ni el recorrido TPV desde navegador.
2. **Bookings E2E:** falta ejecutar en runtime la reserva simple y dual F1/F2, verificar recurso, separación temporal por exposición y persistencia/read-back. No se creó ninguna reserva durante esta revisión.
3. **Hardware y pagos:** no se validaron impresora, cajón, datáfono ni pagos reales; permanecen fuera del alcance autorizado.
4. **Producción:** el contexto Wix consultado en la sesión previa indicó estado Draft. No publicar ni activar cobros, notificaciones, automatizaciones o remisiones fiscales como workaround.
5. **CMS residual:** no truncar colecciones operativas restantes sin inventario de referencias, clasificación de registros y plan reversible. El tenant compartido no es un sandbox por estar el Editor en Draft.

## Cierre

La tarea concreta de roles e identidad TPV está **implementada y cubierta por CI offline en main**; no requería un parche adicional. El objetivo de validación Runtime y la preparación completa para producción continúan **NO ACREDITADOS**. La siguiente acción útil es ejecutar la batería autenticada de Preview/Runtime cuando exista una sesión autorizada, manteniendo AEAT aislada y sin efectos económicos o comunicaciones reales.
