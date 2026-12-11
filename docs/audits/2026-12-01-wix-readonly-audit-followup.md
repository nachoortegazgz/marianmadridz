# Seguimiento de auditoría Wix — 2026-12-01

## Alcance y evidencia

Auditoría de lectura del sitio publicado `188bed94-177c-4bc9-a9f0-35080d874f3e` y repositorio `nachoortegazgz/marianmadridz`. No se han ejecutado reservas, ventas, pagos, devoluciones ni cambios de configuración en Wix durante esta revisión.

### Identidad Bookings — BLOQUEANTE confirmado en Wix

Consulta directa de Wix Bookings Staff Members con `ASSOCIATED_IDENTITY_STATUS`:

| Profesional | Staff member ID | resourceId | Estado |
|---|---|---|---|
| MARIAN MADRID | `0114748d-2806-3928-9b97-ff0d09853759` | `e556070a-6d6a-402e-8422-11133033ea76` | `DISCONNECTED` |
| ANDREA STAFF | `bf177b1a-483a-4c03-9960-8da0aa0b8b41` | `07f7344f-e7e4-4c53-854b-47fd82ac8d40` | `DISCONNECTED` |
| ALBA STAFF | `c5563137-1124-4366-abe0-1afe56418968` | `9b905bfd-1a09-485d-9273-a24a20dfe648` | `DISCONNECTED` |

Los tres recursos coinciden con `STAFF.IDS` y `STAFF.WEBSITE_ROLE_BY_RESOURCE_ID` en `src/backend/internalConfig.js`. Roles configurados: Marian ADMIN; Andrea y Alba ESTILISTA.

Causa: `src/backend/security.js::_resolveStaffByIdentity` requiere contactId y memberId del miembro autenticado, obtenidos desde una identidad Bookings conectada. `src/backend/staff.js::_normalizeStaffMember` solo proyecta estos identificadores cuando `associatedWixIdentity.connection.status === CONNECTED`. `getMyCajeroContext` añade la comprobación de rol. No retirar esta validación ni aceptar operatorId/resourceId del navegador.

La API oficial `Connect Staff Member To User` conecta el staff al usuario Wix por el email del perfil (o un email explícito); puede enviar invitación para crear usuario o incorporarlo al sitio. La asociación correcta debe confirmarse con el propietario de cada identidad antes de ejecutar la mutación. Tras conectar, verificar `associatedWixIdentity.connection.status` e `identificationData.memberId`; la autorización compara este memberId con el miembro autenticado.

## Discrepancia CMS — corregida en esta rama

Lectura directa de `ControlOperativo`:
- Revisión CMS: `95`.
- El esquema físico contiene `recordTimestamp` (DATETIME, opcional) y `recordNature` (TEXT, opcional), entre otros campos.

En `main`, `createTpvRecordMetadata()` emite `recordTimestamp`; sin embargo:
- `CONTROL_OPERATIVO_PHYSICAL_FIELDS` no incluía `recordTimestamp`.
- `ControlOperativo_beforeInsert/Update` no normalizaban `recordTimestamp` como DATETIME.
- Por tanto, el hook podía rechazar una escritura canónica con `SCHEMA_VIOLATION` aunque el campo exista en CMS.

Parche de esta rama:
- Añade `recordTimestamp` a la allowlist física.
- Normaliza `recordTimestamp` en inserción y actualización.
- Añade test de contrato para fecha válida e inválida.
- `recordNature` queda explícitamente retirado del contrato de nuevas escrituras: la política del proyecto clasifica prueba/real por fecha y `createTpvRecordMetadata` solo emite timestamp. No se debe añadir un campo de clasificación sintética/real por comodidad.
- `ownerToken` sigue siendo campo físico legado pero retirado de nuevas escrituras; no se reactiva.

## Hallazgos adicionales del registro QA de Wix

La consulta de `ControlOperativo` recuperó los registros `TPV_TEST_FINDING_20261201_01` a `_08` y `TPV_TEST_RESULT_20261201_RO`. Son ocho hallazgos más un registro resumen. Esta auditoría externa sí escribió esos nueve registros de QA, aunque no ejecutó pagos ni reservas como parte de su batería. La consulta posterior devolvió 104 items; los nueve nuevos registros explican el salto desde los 95 items que el informe externo había contado antes de anotarlos.

| ID | Hallazgo | Prioridad |
|---|---|---|
| 01 | Tres identidades Bookings desconectadas; denegación de acceso TPV | CRITICAL |
| 02 | Solo efectivo; simulador tarjeta/Bizum y devoluciones no conectados; capability genérica | HIGH |
| 03 | Catálogo de errores incompleto; `dispatch()` deriva una clave desde `messageId` para todos los mensajes, aunque las lecturas no consumen esa clave. No exige `idempotencyKey` explícita si el contrato de bridge aporta `messageId` válido. | MEDIUM |
| 04 | Logo enlaza a `/tpv` y TPV aparece en navegación pública | HIGH |
| 05 | Productos demo Sunglasses, Shoes y T-Shirt visibles y vendibles | MEDIUM |
| 06 | Textos/enlaces de plantilla Bobby Fitness y app móvil | MEDIUM |
| 07 | Desfase de recuentos CMS y reserva nativa creada a las 20:46 con proyección incompleta | MEDIUM |
| 08 | Hook desplegado rechaza `recordNature` y `recordTimestamp` | HIGH |

El hallazgo 08 requiere matiz: el rechazo de `recordNature` es intencional en el contrato actual; el rechazo de `recordTimestamp` es un defecto real y se corrige en esta rama.

El hallazgo 07 incluye una reserva Bookings `3bd01576-90d6-47ef-aed1-2add555d176a` (`Corte Clasico`) creada a las 20:46 UTC, con una proyección `CitasF2` que no contiene `contactDetails`. No se ha modificado ni eliminado. Su origen debe identificarse antes de cualquier limpieza.

## Plan de actuación recomendado

1. Confirmar con el propietario el usuario Wix correcto para Marian, Andrea y Alba; conectar cada perfil y verificar identidad/memberId. No conectar por email sin confirmar que pertenece a la persona correcta.
2. Desplegar el hook corregido de `recordTimestamp` desde esta rama tras CI y revisión.
3. Repetir lectura de `ControlOperativo` y verificar una escritura de prueba aislada solo cuando exista entorno de prueba real; no insertar datos de ensayo en la colección operativa publicada.
4. Corregir `dispatch()` para exigir idempotencyKey solo en escrituras y completar catálogo de errores.
5. Alinear capabilities de pagos con el único método operativo EFECTIVO; implementar simulador y devoluciones como tareas separadas, sin habilitar tarjeta/reembolso antes de sus writers y conciliación.
6. Retirar residuos visuales/productos demo mediante cambios del Editor/Stores, preferentemente ocultar productos hasta confirmar que no tienen ventas o referencias que preservar.
7. Investigar la reserva `3bd01576` y corregir el handler/proyección `BOOKING_CREATED` para preservar `contactDetails` cuando estén presentes.
8. Corregir navegación pública: logo a Inicio y ocultar la entrada TPV del menú público.
9. Ejecutar Wix Preview autenticado y E2E con datos aislados. No afirmar PASS de Runtime a partir de API read-only o CI offline.

## Estado de validación

- [Verificado en Wix, lectura]: tres perfiles desconectados; esquema CMS ControlOperativo revisión 95; nueve registros QA externos; reserva nativa indicada.
- [Verificado en código]: cadena de resolución de identidad; mapeo de roles; omisión de recordTimestamp en allowlist/normalización de main.
- [Verificado en código de esta rama]: corrección de recordTimestamp y tests añadidos.
- [Pendiente]: conclusión final de CI de esta rama; despliegue de hooks; vinculación de usuarios; runtime/Preview E2E.
