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


## Addendum de verificación del HEAD vigente — 2027-01-02 00:30 CET

**HEAD vivo de `main`:** `0edc1c8dda6db8f92b2084cf3191dfe504035f50` (commit `docs(ops): record TPV interface implementation closeout (#2406)`).

Se repitió la lectura de los contratos sobre el HEAD vigente. Los blobs observados fueron:

- `src/backend/tpv/tpvMemberRolesCore.js`: `7b2bf575654456e4eb25d0cdeae3b0cdef4281c8`.
- `src/backend/staff.js`: `25c2cc65f2f87d83c7cd1ed6120e95cadf5d3514`.
- `src/backend/security.js`: `f4980050d2963f870529887d7f7ebbf65fccb9f5`.
- `src/backend/tests/staff.identity.contract.test.mjs`: `45b74360ac6dedf8264299997f0da25ee677ae7e`.
- `src/backend/tests/tpv.member-roles.core.test.mjs`: `d1816dfbeeb43176a35172a2caf95dea66920011`.
- `src/backend/tests/tpv.member-role-auth.integration.test.mjs`: `b257276518d133ef4664b5a1cd43ab84c0694161`.
- `src/backend/tests/tpv.authenticated-bootstrap.contract.test.mjs`: `f5138551760ee96080a1b82d3328a13c86a94cb7`.
- `src/backend/tpv/tpvContext.js`: `f4252f342019b5ccb137920efba0665511f1a668`.

La comparación GitHub entre el HEAD revisado originalmente (`51976ce7d88b104996ea5d42e441dbb0b602cd28`) y el HEAD actual (`0edc1c8dda6db8f92b2084cf3191dfe504035f50`) devuelve `ahead_by=3`; ninguno de los archivos de código o tests de identidad/roles anteriores aparece en los cambios de ese intervalo. Por tanto, el cierre técnico previo sigue aplicando sin modificaciones funcionales en esta área.

### CI vigente

Los workflows asociados al push del HEAD `0edc1c8dda6db8f92b2084cf3191dfe504035f50` se consultaron en GitHub y constan como `completed / success`:

- Backend offline quality gates: run `53216140662`.
- Documentation quality: run `53216140700`.

Esto confirma CI offline del HEAD actual; no convierte las pruebas en validación Runtime Wix ni E2E.

### Dictamen actualizado

- **Código de identidad/roles:** ya implementado; sin parche adicional necesario.
- **Pruebas contractuales:** presentes en el HEAD actual; CI offline del HEAD actual en verde.
- **Runtime Wix / Preview, Bookings E2E, persistencia tenant, pagos/hardware y publicación:** continúan NO ACREDITADOS en esta intervención.
- **Frontera respetada:** sin cambios en AEAT, SharePoint/M365, `bookingCore.js`, `data.js`, `#htmlTPV.txt`, workflows, CMS, reservas, pagos, notificaciones ni publicación.
