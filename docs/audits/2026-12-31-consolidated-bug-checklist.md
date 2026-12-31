# Checklist consolidada de bugs y bloqueos — 2026-12-31

**Base verificada:** `main` @ `d92581faa0d499ff21b953ab82b9916622d1ffc7`.
**Rama de auditoría:** `audit/consolidated-bugs-2026-12-31`.
**Alcance:** 15 BUG + 7 WIX. Esta revisión es estática/API de GitHub; no acredita Wix Runtime, Dashboard ni datos físicos actuales.
**AEAT:** mantener `TEST_EXTERNAL`; no habilitar escrituras fiscales productivas.

## Criterio de estado
- **CONFIRMADO**: reproducible en código o contrato actual.
- **PARCIAL**: existe mitigación/código, pero falta parte funcional o prueba Runtime.
- **BLOQUEADO**: requiere credencial, dato del tenant, ejecución manual o Runtime.
- **NO REPRODUCIBLE / OBSOLETO**: el código actual contradice el hallazgo del informe.
- **PENDIENTE**: riesgo plausible no demostrado todavía.

## A. Bugs de código y Runtime

| ID | Sev. | Estado | Hallazgo actualizado y evidencia | Corrección / aceptación |
|---|---:|---|---|---|
| BUG-01 | P0 | BLOQUEADO | El último fallo E2E citado por el informe no se puede dar por resuelto por tests offline. Los runners actuales de Bookings son manuales y requieren evidencia de ejecución Preview. | Ejecutar workflow manual con anotación y corregir hasta PASS real; conservar artefactos sin PII. |
| BUG-02 | P0 | BLOQUEADO | No hay evidencia Runtime TPV aportada en esta auditoría. Los gates offline no prueban handshake, RBAC ni HTTP 403 en Preview. | Ejecutar batería readonly en Preview fresco con storage state autorizado; PASS de handshake y permisos. |
| BUG-03 | P0 | CORREGIDO EN PR #2337 · CI PENDIENTE | `runSharePointSync()` ahora consulta `SHAREPOINT_SYNC_CONFIG.ENABLED` antes de lock, CMS, Graph, cursor o alertas. El cron no inyecta override; el test adapter permite probar el writer aislado. PR #2337 añade prueba de cero side effects con gate false. | Aceptar solo tras CI SUCCESS y revisión; no activar el writer en producción. |
| BUG-04 | P0 | PARCIAL | `wixTaxSettingsCore.taxRate()` rechaza tasas <=0 y la configuración exige mapping por taxGroupId. Evita cobrar 0% por esa ruta, pero no acredita auditoría exhaustiva de los 24 productos + 70 servicios ni que todos los caminos de venta pasen por el cálculo. | Inventariar 94 ítems desde Wix; exigir mapping positivo y tax calculation concordante en cada ruta de venta; exportar evidencia por ítem. |
| BUG-05 | P0 | CONFIRMADO | `tpvMemberRolesCore.js` identifica STAFF por GUID, pero OWNER por título mutable `ROL MIEMBROS PROPIETARIO`. | Obtener GUID real desde Wix autenticado; introducir OWNER_ID; tests ID válido, título renombrado, GUID ajeno y rol ausente. No inventar el GUID. |
| BUG-06 | P0 | PARCIAL | `ConfirmacionReserva.q5vps.js` acepta `bookingId` y `displayToken` y llama a `getConfirmedBookingForDisplay`; no hay evidencia de compra ONLINE real ni de retorno F1/F2 en Runtime. | Verificar webhook/confirmación y retorno con una operación autorizada de prueba; comprobar F1/F2 nativas, Order PAID, proyecciones y ausencia de duplicados. |
| BUG-07 | P1 | PENDIENTE | El informe afirma que serviceId query pisa slug dinámico, pero los contratos actuales contienen pruebas de precedencia distintas (SERVICE-ROUTE-05/09). No aplicar un cambio sin resolver la semántica path vs query. | Añadir tests de matriz: GUID en query, slug de ruta, query residual, Preview y URL canónica; rechazar GUID/slug contradictorios en lugar de cargar servicio distinto. |
| BUG-08 | P1 | PARCIAL | Saga devuelve `BOOKING_STATUS_UNCERTAIN` ante resultado incierto. Hay reconciliación CRON-11 con Bookings Reader V2; si no puede demostrar el resultado, marca REPAIR_REQUIRED y alerta, no cancela automáticamente una cita desconocida. | Test de timeout con writer tardío; reconciliación por fingerprint y alerta; asegurar que citas nativas no proyectadas se detectan o quedan en reparación manual. |
| BUG-09 | P1 | PARCIAL | `_filterDaysByLimit` excluye hoy y permite mañana hasta el límite; es política de negocio activa, no defecto probado. No se encontró evidencia suficiente de invalidación inmediata de DAYS_CACHE tras alta manual desde Wix. | Confirmar política de reservas same-day; inspeccionar TTL/clave y añadir invalidación o mecanismo de freshness tras webhooks y altas manuales. |
| BUG-10 | P1 | CONFIRMADO | `tpvRefunds.web.js` exige exactamente un pago y método EFECTIVO; tarjeta, Bizum y ONLINE no se reembolsan desde TPV V1. | Mantener bloqueo explícito y procedimiento conciliable; V1.1 debe integrar refund PSP o registrar devolución externa con evidencia y ledger separado. No devolver efectivo como sustituto silencioso. |
| BUG-11 | P1 | PARCIAL | El informe describe dual-gate entre Staff CMS y rol Member. La inspección actual no basta para certificar equivalencia entre entrada a ZONA MARIAN y cada WebMethod ni los botones CSV. | Trazar gate de entrada, backend y acciones CSV; unificar identidad/decisión y probar usuario permitido/no permitido desde Runtime. |
| BUG-12 | P1 | PARCIAL | `audit.js` actual crea registros con `expiresAt`; el hallazgo de ALERT sin expiración queda mitigado para nuevas filas. Las filas legacy sin expiresAt no serán candidatas a una consulta por vencimiento. La exposición PII del run citado no queda validada por el código actual. | Auditar filas legacy y purgarlas solo con política/retención aprobada; comprobar máscara de email en un nuevo E2E y escanear logs/artefactos por PII. |
| BUG-13 | P1 | CONFIRMADO | `internalConfig.js` mantiene `MS_TTL_MUTEX: 300000` (5 min) para locks. Un abandono puede retener el lock hasta expirar. | Evaluar TTL según latencia real y renovar/liberar en finally; test de desconexión, expiración y doble reserva concurrente antes de reducir TTL. |
| BUG-14 | P2 | NO REPRODUCIBLE / OBSOLETO | La lectura actual de `cajas.web.js` enruta Bizum a `CAJA_KEYS.BIZUM`; `readExecutionTraces` recorre páginas con `hasNext` hasta 100 páginas y falla cerrado si excede. El hallazgo de Bizum en otherAmount y corte fijo de 100 no coincide con estos módulos actuales. | Cerrar ambos subhallazgos estáticos; verificar datos físicos y consumidores legacy antes de retirar campos. |
| BUG-15 | P2 | PENDIENTE | `bookingSaga.js` sigue siendo un módulo grande (2.759 líneas en HEAD auditado). Riesgo de mantenibilidad, no bug funcional demostrado. | No modularizar durante el cierre P0/P1. Abrir refactor posterior con contratos y tests de regresión. |

## B. Wix / GitHub / operación

| ID | Sev. | Estado | Hallazgo actualizado y evidencia | Corrección / aceptación |
|---|---:|---|---|---|
| WIX-01 | P0 | BLOQUEADO | No hay lectura directa del estado actual del Wix Editor, SHA enlazado ni contenido de los cinco HTML en esta auditoría. El estado Draft del informe es histórico. | Comparar SHA/branch del Editor con main y cotejar byte a byte los cinco `#html*.txt`; publicar solo tras revisión y aprobación. |
| WIX-02 | P0 | BLOQUEADO | Existencia actual de singleton `CAJA_PRINCIPAL` no verificable desde GitHub. | En Wix CMS comprobar unicidad y abrir caja con arqueo real autorizado; validar una fila y estado ABIERTO. No insertar datos ficticios. |
| WIX-03 | P0 | BLOQUEADO | Visibilidad de `custom_alergias-med` en Site Members requiere Dashboard. | Ocultar el campo a otros miembros; probar con cuenta distinta y revisar permisos de lectura/exportación. |
| WIX-04 | P0 | BLOQUEADO | Home, Twipla, Chaty, BestChat y textos de notificación no verificables en Editor/Dashboard actual. | Inspeccionar sitio publicado y consentimientos; retirar elementos no aprobados y comprobar que el texto de notificaciones coincide con la configuración efectiva. |
| WIX-05 | P0 | BLOQUEADO | Branch protection de main no se puede inferir de los workflows ni de cero PR abiertas. | Consultar protección real; exigir PR, checks requeridos y bloquear force-push/deletion. |
| WIX-06 | P1 | BLOQUEADO | ACL de /tpv, /zona-marian y visibilidad de F2 en /my-bookings requieren Runtime. | Probar roles en sesiones separadas; cliente no debe ver F2 técnicas; staff/propietario solo acceden a sus superficies autorizadas. |
| WIX-07 | P1 | BLOQUEADO | Automatizaciones Agent Maker, duración del servicio Terapia y filas QA en SharePoint/CitasF2 no se pueden verificar con GitHub. | Revisar automatizaciones, confirmar duración comercial con Marian y conciliar/eliminar solo registros QA identificados y autorizados. |

## C. Correcciones prioritarias por batería

### Batería 1 — Seguridad y guardas P0 (código)
1. BUG-03: verificar CI y revisión de PR #2337; el gate fail-closed ya está propuesto.
2. BUG-05: OWNER_ID inmutable, tras recuperar GUID desde Wix.
3. BUG-04: cobertura completa de taxGroupId en 94 ítems y todas las rutas de venta.
4. BUG-06: completar pruebas de retorno ONLINE/F1/F2; no simular pago real sin autorización.

### Batería 2 — Integridad Bookings / TPV
1. BUG-07: matriz de precedencia de rutas.
2. BUG-08: test writer-timeout + reconciliación.
3. BUG-09: política same-day e invalidación de caché.
4. BUG-10: mantener rechazo seguro de refunds no efectivo y diseñar V1.1.
5. BUG-11: unificar gates y probar CSV.
6. BUG-12: PII y retención legacy.
7. BUG-13: lock TTL y recuperación.

### Batería 3 — Wix Runtime y publicación
BUG-01/02 y WIX-01 a WIX-07. Sin PASS Runtime, conciliación de datos y aprobación, mantener NO-GO.

## D. Criterio de liberación
- No habilitar escrituras AEAT productivas.
- No ejecutar cobros/devoluciones reales como prueba sin autorización expresa.
- No borrar filas de CMS/SharePoint sin identificar su naturaleza y conservar evidencia.
- No declarar GO por CI offline, ni por una PR fusionada.
- Release solo tras P0 cerrados, P1 críticos aceptados, Runtime PASS y conciliación documentada.
