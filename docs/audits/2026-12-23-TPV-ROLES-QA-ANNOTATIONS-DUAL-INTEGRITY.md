> **SNAPSHOT HISTÓRICO — 2026-12-23:** la referencia a SharePoint writer default-off quedó supersedida por PR #2223 (`main@7073ab7`). El cron está programado en código; no hay evidencia Runtime/Graph. Las conclusiones TPV de este informe deben leerse según su fecha y no como estado global actual.


> **Nota de vigencia (2026-12-31):** este documento conserva la evidencia histórica de la revisión original. Para el contrato de autorización vigente, la rama `USER` ya no se describe mediante `currentMember.getRoles()`: consulta `docs/TPV-UNIFIED-FLOW.md` y `docs/audits/2026-12-31-tpv-access-roles-buttons-cms.md`, que reflejan el código actual y la ruta USER por Bookings Staff conectado.

# Auditoría e implementación — roles TPV, anotaciones QA y pareja F1/F2

**Fecha:** 2026-12-23 (Europe/Madrid)  
**Rama:** `feat/qa-annotations-member-rbac-dual-integrity-20261223`  
**Base:** main tras PR #1636  
**Estado:** integrada en main mediante PR #1637 squash-merged en `2a90e642b62fb6ff51247cd896934d6d24792b7e`. CI final SUCCESS en head de PR `531838142dcdc788e0b215611c8295ef9b49080e`: Layer 1 (61/758), Layer 2 (45/397), suite completa (189/1.525), P0, SDKs, ESLint, Wix platform guards y Documentation quality. Runtime pendiente.

## 1. Objetivo y alcance

Resolver tres bloqueos funcionales sin abrir efectos fiscales ni comerciales:
1. Autorizar TPV a Site Members con roles Wix exactos.
2. Permitir anotaciones de pruebas funcionales en CMS y su exportación externa minimizada.
3. Impedir que una fase dual se reprograma como reserva simple.

Fuera de alcance: publicación Wix, cobros, notificaciones, automatizaciones, escrituras de negocio, ledgers fiscales, permisos/ACL tenant, secretos, remisiones AEAT y habilitación del sync general.

## 2. TPV — RBAC server-side

### Causa raíz

El guard anterior vinculaba tanto MEMBER como USER a Bookings Staff. Los roles de visibilidad de página Wix no llegan a WebMethods. El SDK `@wix/members` V2 no publica un método backend para leer roles personalizados.

### Cambio

- MEMBER: identidad activa del token comparada con el miembro actual; backend consulta `currentMember.getRoles()` desde `wix-members-backend`.
- Roles exactos admitidos: `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; `Admin` sistema Wix se admite como administrador.
- USER colaborador: se conserva asociación conectada de Bookings Staff y allowlist website existente.
- Manager-only: propietario/Admin; STAFF no obtiene acceso a cierres Z ni migraciones.
- Se retira `findStaffByMemberIdentity` y su test tras verificar que no queda consumidor productivo; el USER mantiene su búsqueda por Wix User ID.
- La excepción Velo queda limitada a leer roles server-side porque es la ruta documentada por Wix; no habilita otros módulos legacy.

### Seguridad

El rol nunca procede del navegador, HTML, email o CMS. La consulta de roles falla cerrada. Los WebMethods siguen usando `Permissions.Anyone` solo como transporte y ejecutan el guard backend.

## 3. CMS y anotaciones funcionales

- `QAE2ESimulaciones` mantiene permisos de colección ADMIN y permisos por elemento PRIVILEGED.
- MEMBER STAFF/PROPIETARIO y USER colaborador autorizado pueden crear anotaciones sintéticas mediante WebMethod con guard backend.
- El scope de mantenimiento CMS solo permite INSERT en `QAE2ESimulaciones` con `WixTpvMemberRole`; el mismo marcador no permite tocar caja, movimientos, ledgers ni otras colecciones.
- Lectura y limpieza quedan reservadas al propietario/Admin. Limpieza por `testRunId` exacto, naturaleza/entorno/marcador QA y versión; read-back obligatorio.
- El contrato es append-only; no hay update ni limpieza automática.
- Filas heredadas no conformes se conservan y no se exportan ni se borran por heurística.

## 4. SharePoint / Graph — minimización

- `rawPayload: record` eliminado de `sharePointSync.js`.
- Los ocho dominios de negocio emiten únicamente `schemaVersion`, `eventId`, `sourceDomain`, `occurredAt`, `sourceRecordRef` SHA-256 opaco y `sourceRevision`. No se exportan payloads, PII ni campos económicos.
- Nuevo dominio `qaAnnotations` con proyección cerrada desde `QAE2ESimulaciones`; solo UUID de test, marcador, escenario, estado, naturaleza, entorno, SHA commit, traceId, schemaVersion, fecha y evidencia escalar.
- Evidencia permitida: booleanos de read-back/pareja/TPV/caja/ledger/Graph, contadores, duración, código de error y nivel de ejecución. Sin texto libre ni objetos anidados.
- Ruta aislada: `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/{año}/{mes}`.
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; cron general permanece fail-closed. `QA_ANNOTATIONS_SYNC_ENABLED=false` habilita solo los WebMethods manuales owner-only de preflight read-only y sync de `qaAnnotations`.
- Graph resuelve carpetas existentes; no crea carpetas. Upload/read-back requiere ruta física y ACL efectiva, todavía no acreditadas.

## 5. F1/F2 — unidad indivisible

- `rescheduleExistingBooking` rechaza una cita con `pairToken` o fase `DUAL_F1/DUAL_F2`.
- `rescheduleDualBookings` exige exactamente dos filas, dos bookingIds GUID distintos y el mismo resourceId GUID verificado.
- La saga existente mantiene Bookings Writer V2, revalidación de slots, locks y journal. El custom writer aplica `ignoreReschedulePolicy:true` solo después de validar la ventana de 24h y la disponibilidad exacta; nunca omite validación de disponibilidad.
- Política Wix dedicada `bac104b4-3723-4217-a2ef-e6a9d3fe500e` creada y asignada a 24 F1 + 24 F2; reschedule nativo deshabilitado y cancelación 24h preservada. Read-back 48/48 PASS.
- Los 24 F2 quedan ocultos y `onlineBooking.enabled=false`; los 24 F1 siguen online-bookable. `reservas.web.js` soporta `internalPhase:true`: acepta solo `bookOnlineDisabled=true` con las demás violaciones de política falsas y revalida el slot por Time Slots V2; los tests offline existentes cubren este caso.
- `getServiceBySlugOrId` ya oculta F2 y `resolveServiceId` público ahora consulta el servicio antes de devolver el ID; un GUID conocido de servicio oculto devuelve `SERVICE_NOT_AVAILABLE`. La referencia F2 sigue siendo interna para la saga y no se autoriza por cliente.
- Wix Editor no soporta Bookings Validation service plugin (N/A), por lo que la política nativa es el control para clientes; el handler existente sigue marcando `pairRepairRequired` si un administrador altera una sola fase desde dashboard.
- Runtime aún debe demostrar que el Writer V2 crea F2 pese a `onlineBooking.enabled=false`, que el reschedule custom mueve ambas fases y que la cancelación nativa cancela la pareja. No se afirma atomicidad distribuida entre dos bookings.

## 6. Archivos modificados

- `src/backend/bookingPolicyConfig.js` (nuevo; `internalConfig.js` no se modifica)
- `src/backend/security.js`
- `src/backend/tpv/tpvMemberRolesCore.js` (nuevo)
- `src/backend/staff.js` (eliminación helper sin consumidores)
- `src/backend/qaE2eAnnotations.web.js`
- `src/backend/qaE2eAnnotationsCore.js` (nuevo)
- `src/backend/cmsDraftMaintenancePolicy.js`
- `src/backend/exports/sharePointSync.js`
- `src/backend/exports/rawSharePointRouting.js`
- `src/backend/exports/sharePointPreflight.web.js`
- `src/backend/citasManager.web.js`
- pruebas de RBAC, CMS scope, anotaciones, Graph, routing y pareja dual.
- documentación canónica TPV, proyecto, Wix, QA CMS, Graph, AI context y estado.

## 7. Pruebas y evidencia

### Añadidas

- Roles exactos Wix; STAFF vs PROPIETARIO; no rol; error provider; MEMBER sin Bookings Staff.
- Proyección QA allowlisted; rechazo de free text/objetos; omisión de filas legacy.
- Artefactos Graph sin rawPayload, PII ni IDs de origen; hash opaco.
- Scope CMS limitado a QAE2ESimulaciones INSERT por rol staff y REMOVE por propietario.
- Ruta QA dentro de raíz existente.
- Rechazo de reprogramación individual de fase dual; exactamente dos fases y recurso común.

### Pendientes de ejecutar

- CI iniciales detectaron aserciones desactualizadas en la correlación de errores y en contratos de TPV/CMS/Graph. Se corrigieron sin relajar controles. CI final del SHA `83c37f07315f771f8f7a523769101e4874d099dc`: Backend quality gates SUCCESS (run 51236968493), Wix platform guards SUCCESS (run 51236968520), Documentation quality SUCCESS (run 51236968503). Resultados: Layer 1 61 suites/758 PASS; Layer 2 45 suites/397 PASS; suite offline 189 suites/1.525 PASS; P0, validadores SDK y ESLint SUCCESS.
- Wix Runtime: MEMBER STAFF, MEMBER PROPIETARIO, MEMBER sin rol, USER colaborador y visitante.
- Wix CMS insert/read-back de anotación sintética.
- Graph preflight físico y ACL; upload/read-back de una anotación marcada PRUEBA.
- Wix Bookings Runtime: crear, cancelar y reprogramar pareja; verificar política nativa de acciones individuales y relación F1.end + exposiciónDuracion.

## 8. Seguridad y exclusiones

- No se modifican `src/backend/exports/*` fiscales, C3 ni módulos AEAT.
- No se activa `SHAREPOINT_SYNC_CONFIG.ENABLED` ni cron general.
- No se ejecutan reservas, cobros, devoluciones, cierres, notificaciones, automatizaciones, ACL ni secretos.
- No se publica Wix.
- RELEASE sigue NO-GO hasta Runtime/E2E, gates fiscales y aceptación del propietario.



## 9. Wix tenant — política y catálogo (lectura/escritura autorizada)

- Site Context read-back: Wix Editor, Velo enabled, site Draft; no publicación.
- Inventario `ServiciosCatalogo`: 24 correlaciones F1→F2. Query Bookings V2: 24 F1 + 24 F2, las 48 compartían la política original `288a6d74-b054-4289-b10a-e2d826fc9a6e`.
- Política nueva creada: `bac104b4-3723-4217-a2ef-e6a9d3fe500e`, reschedule disabled, cancellation 24h enabled, booking window 15d/8h conservada, no default.
- Bulk update Wix: 48/48 servicios asignados a política nueva; 24/24 F2 `onlineBooking.enabled=false`; todas las 24 F2 permanecen hidden. F1 24/24 online enabled.
- Read-back posterior: 48 servicios, 24 F1/24 F2, una única policy ID, cero mismatch, F1 online 24/24, F2 online 0/24, F2 hidden 24/24.
- No se ejecutó booking, pago, notificación ni Runtime; las mutaciones fueron solo de configuración de servicios/política.
