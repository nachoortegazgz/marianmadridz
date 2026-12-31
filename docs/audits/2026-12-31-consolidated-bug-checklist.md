# Checklist consolidada de bugs y bloqueos — 2026-12-31

**Base verificada:** `main` @ `72def854da235e5dc9e2b939b40823eeda05d049` (PR #2337 fusionada).
**Rama de actualización:** `audit/checklist-refresh-2026-12-31`.
**Alcance:** 15 BUG + 7 WIX. Auditoría estática/API de GitHub más contexto de sitio Wix; no acredita pruebas completas de Wix Runtime ni datos físicos CMS.
**Sitio Wix verificado:** Marian Madrid Peluquería y Estética, publicado, Velo activo, Editor clásico, Europe/Madrid, EUR; Wix Bookings, Stores V3 e Invoices V1 instalados.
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
| BUG-01 | P0 | BLOQUEADO | Tests offline no acreditan E2E Bookings real. Requiere ejecución Preview. | Ejecutar workflow manual con anotación y corregir hasta PASS real; conservar artefactos sin PII. |
| BUG-02 | P0 | BLOQUEADO | No hay evidencia Runtime TPV de handshake, RBAC ni HTTP 403. | Ejecutar batería readonly en Preview fresco con storage state autorizado; PASS de handshake y permisos. |
| BUG-03 | P0 | CORREGIDO EN MAIN · CI POST-MERGE PENDIENTE | PR #2337 fusionada en commit `72def854da235e5dc9e2b939b40823eeda05d049`. `runSharePointSync()` consulta el gate global antes de lock, CMS, Graph, cursor o alertas. El gate queda cerrado por defecto; dryRun sigue siendo lectura. Los workflows de PR (backend, Wix guards y docs) terminaron SUCCESS. En main, Wix guards y docs SUCCESS; backend push sigue IN_PROGRESS al actualizar esta checklist. | Confirmar backend push SUCCESS. Mantener writer externo deshabilitado hasta autorización y prueba externa controlada. |
| BUG-04 | P0 | PARCIAL | `wixTaxSettingsCore.taxRate()` rechaza tasas <=0 y exige mapping por taxGroupId. No acredita auditoría exhaustiva de 24 productos + 70 servicios ni que todas las rutas de venta pasen por cálculo. | Inventariar 94 ítems desde Wix; exigir mapping positivo y tax calculation concordante en cada ruta; exportar evidencia por ítem. |
| BUG-05 | P0 | PENDIENTE DE TENANT · NO CONFIRMADO COMO BUG DE CÓDIGO | `tpvMemberRolesCore.js` usa el GUID inmutable conocido para STAFF (`a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc`) y el título exacto `ROL MIEMBROS PROPIETARIO` para propietario. `docs/PROJECT-CANON.md` y `docs/WIX-DEVELOPMENT-CONTRACT.md` definen expresamente ese contrato. No se debe cambiar a un GUID supuesto: no hay evidencia de GUID propietario disponible en el contexto de Wix. | Leer roles reales del sitio/miembro desde backend autorizado y documentar ID estable si Wix lo expone. Si no, conservar título exacto y testear renombrado/rol ausente como denegación segura. |
| BUG-06 | P0 | PARCIAL | `ConfirmacionReserva.q5vps.js` acepta `bookingId` y `displayToken` y llama a `getConfirmedBookingForDisplay`; no hay evidencia de compra ONLINE real ni retorno F1/F2 en Runtime. | Verificar webhook/confirmación y retorno con operación QA autorizada; comprobar F1/F2 nativas, Order PAID, proyecciones y ausencia de duplicados. |
| BUG-07 | P1 | PENDIENTE | Hay pruebas de precedencia de rutas SERVICE-ROUTE-05/09 con semántica aparentemente contradictoria. | Matriz: GUID query, slug de ruta, query residual, Preview y URL canónica; rechazar GUID/slug contradictorios. |
| BUG-08 | P1 | PARCIAL | Saga devuelve `BOOKING_STATUS_UNCERTAIN`; CRON-11 reconcilia con Bookings Reader V2. Si no demuestra el resultado, marca REPAIR_REQUIRED y alerta, sin cancelar reserva desconocida. | Test timeout con writer tardío; reconciliación por fingerprint y alerta; cubrir booking nativo huérfano. |
| BUG-09 | P1 | PARCIAL | `_filterDaysByLimit` excluye hoy y permite mañana hasta el límite; política no confirmada como defecto. No hay evidencia suficiente de invalidación inmediata de DAYS_CACHE tras alta manual Wix. | Confirmar política same-day; inspeccionar TTL/clave y añadir invalidación/freshness tras webhooks y altas manuales. |
| BUG-10 | P1 | CONFIRMADO | `tpvRefunds.web.js` exige exactamente un pago y método EFECTIVO; tarjeta, Bizum y ONLINE no se reembolsan desde TPV V1. | Mantener bloqueo explícito; V1.1 debe integrar refund PSP o devolución externa conciliada. No sustituir por efectivo silenciosamente. |
| BUG-11 | P1 | PARCIAL | Dual gate Staff CMS + rol Member. Inspección estática no acredita equivalencia entre entrada ZONA MARIAN, cada WebMethod y botones CSV. | Trazar gate de entrada, backend y CSV; probar usuario permitido/no permitido desde Runtime. |
| BUG-12 | P1 | PARCIAL | `audit.js` crea nuevos registros con `expiresAt`. Legacy sin expiración no entra en consulta de vencimiento; la política de auditoría declara ledger WEBHOOK_EVENT append-only y limpieza observacional/retención controlada. No hay nueva evidencia Runtime sobre PII. | No borrar legacy automáticamente. Auditar filas legacy y aprobar retención antes de purgar; comprobar máscara email y escanear logs/artefactos por PII. |
| BUG-13 | P1 | PENDIENTE | `MS_TTL_MUTEX: 300000` (5 min). bookingCore ya implementa CAS, token de fencing, renovación explícita y liberación condicional; no se ha demostrado que la saga mantenga un lock vivo más de TTL. | Medir duración real y revisar cada tramo de adquisición/renovación/liberación; test de desconexión, expiración y doble reserva antes de cambiar TTL. |
| BUG-14 | P2 | NO REPRODUCIBLE / OBSOLETO | `cajas.web.js` enruta Bizum a `CAJA_KEYS.BIZUM`; `readExecutionTraces` pagina con `hasNext` hasta 100 páginas y falla cerrado si excede. El hallazgo antiguo no coincide con código actual. | Cerrar subhallazgos estáticos; verificar datos físicos y consumidores legacy antes de retirar campos. |
| BUG-15 | P2 | PENDIENTE | `bookingSaga.js` es un módulo grande (2.759 líneas en HEAD auditado). Riesgo de mantenibilidad, no bug funcional demostrado. | No refactorizar durante cierre P0/P1. Abrir refactor posterior con contratos y tests. |

## B. Wix / GitHub / operación

| ID | Sev. | Estado | Hallazgo actualizado y evidencia | Corrección / aceptación |
|---|---:|---|---|---|
| WIX-01 | P0 | PARCIAL | Contexto Wix confirma sitio publicado, Editor clásico y Velo activo. No confirma SHA enlazado ni contenido byte a byte de los cinco HTML. | Comparar SHA/branch del Editor con main y cotejar los cinco `#html*.txt`; publicar solo tras revisión y aprobación. |
| WIX-02 | P0 | BLOQUEADO | Existencia actual del singleton `CAJA_PRINCIPAL` y su saldo físico no se han consultado. | En Wix CMS comprobar unicidad y apertura con arqueo real autorizado; validar una fila y estado ABIERTO. No insertar datos ficticios. |
| WIX-03 | P0 | BLOQUEADO | Visibilidad de `custom_alergias-med` requiere Dashboard/Runtime. | Ocultar el campo a otros miembros; probar con cuenta distinta y revisar permisos de lectura/exportación. |
| WIX-04 | P0 | PARCIAL | Sitio publicado verificado; Home, Twipla, Chaty, BestChat y textos de notificación no inspeccionados visualmente en Editor/Dashboard. | Inspeccionar sitio publicado y consentimientos; retirar elementos no aprobados y comprobar textos de notificaciones. |
| WIX-05 | P0 | BLOQUEADO | Branch protection de main no se infiere de workflows ni de PR fusionada. | Consultar protección real; exigir PR, checks requeridos y bloquear force-push/deletion. |
| WIX-06 | P1 | BLOQUEADO | ACL de /tpv, /zona-marian y visibilidad F2 en /my-bookings requieren Runtime. | Probar roles en sesiones separadas; cliente no debe ver F2 técnicas; staff/propietario solo acceden a superficies autorizadas. |
| WIX-07 | P1 | BLOQUEADO | Agent Maker, duración Terapia y filas QA en SharePoint/CitasF2 no se han verificado. | Revisar automatizaciones, confirmar duración con Marian y conciliar registros QA identificados y autorizados. |

## C. Correcciones prioritarias por batería

### Batería 1 — Seguridad y guardas P0
1. BUG-03: gate SharePoint fusionado; esperar backend CI post-merge.
2. BUG-05: validar contrato de rol propietario en tenant; no inventar GUID.
3. BUG-04: cobertura taxGroupId en 94 ítems y todas las rutas de venta.
4. BUG-06: retorno ONLINE/F1/F2 con prueba autorizada, sin cobro real.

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
- No habilitar escrituras AEAT productivas ni comunicaciones AEAT externas.
- No ejecutar cobros/devoluciones reales como prueba sin autorización expresa.
- No borrar filas CMS/SharePoint sin identificar su naturaleza y conservar evidencia.
- No declarar GO por CI offline, ni por una PR fusionada.
- Release solo tras P0 cerrados, P1 críticos aceptados, Runtime PASS y conciliación documentada.
