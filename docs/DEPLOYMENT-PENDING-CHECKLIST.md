# Checklist de despliegue y aceptación — Marian Madrid

**Estado rector:** [STATE-NOW](STATE-NOW.md) · **Release:** **NO-GO comercial y fiscal**.
La Fase 1 (T1.1–T1.4) está integrada en `main`: PR #1404 (`528582d7...`), PR #1406 (`3defd538...`) y PR #1407 (`055a87e3ae66decaebf5147aa5ef5d3090511974`). Esta checklist conserva únicamente las Fases 2, 3, 5 y 6 pendientes; Preview se incorpora a Fase 2.

## Fase 2 — Wix Editor / Preview

- [ ] Sincronizar en Wix Editor clásico el SHA final de `main` y verificar read-back de los archivos Velo.
- [ ] Confirmar que el sitio sigue en Draft y que la sincronización no publica el sitio.
- [ ] Ejecutar pruebas de hooks CMS en Draft con identidad `siteOwner`; probar rechazo en `PRODUCTION_LOCKED`.
- [ ] Probar CRUD individual permitido sobre colecciones propias allowlisted; verificar rechazo de Wix Apps y colecciones fuera de allowlist.
- [ ] Confirmar protección de `CajaActual/CAJA_PRINCIPAL`: remove rechazado; update/reinicio controlado permitido.
- [ ] Verificar autorización Staff/MarianManager por identidad real y no solo por contratos offline.
- [ ] Ejecutar Playwright autenticado en Preview para reservas simple/dual y TPV, con modo `read-only`; no crear/cancelar reservas, cobrar, reembolsar ni disparar notificaciones.
- [ ] Verificar que los informes Playwright identifican el SHA probado y que no hubo escrituras comerciales.

## Fase 3 — Microsoft 365 / SharePoint / Power Automate

- [ ] Verificar MFA y acceso administrativo de las cuentas autorizadas; documentar Break Glass.
- [ ] Verificar ACL efectiva de biblioteca y sitio, roles sin borrado, versionado y retención/Purview según licencia.
- [ ] Verificar principal Graph, `Sites.Selected` y permisos mínimos efectivos sin revelar secretos.
- [ ] Inventariar y revisar PA-01…PA-05, conexiones y propietarios; detectar escritores paralelos y evitar duplicidad de eventos.
- [x] Confirmar por lectura delegada las ocho raíces funcionales de `MarianMadrid_RegistroFiscal` (2026-12-17). Esto no confirma los subárboles QA.
- [ ] Reconciliar rutas QA: nombres históricos `03_TPV_Ventas`, `04_Pagos`, `07_Facturas_AEAT` difieren del router; `_QA_SINTETICO` falta bajo las raíces 06 y 07. Aprovisionar solo mediante workflow protegido con Drive ID exacto y comprobar años/meses.
- [ ] Configurar el GitHub Environment protegido `m365-qa-provision` (reviewers + secretos de app/certificado) antes de cualquier aprovisionamiento.
- [ ] Ejecutar manualmente `M365 SharePoint QA tree provisioning (protected)` con confirmación exacta `PROVISION_QA_TREE_ONLY` y meses autorizados; crear únicamente carpetas QA vacías bajo raíces existentes 06/07/08, sin ACL ni datos.
- [ ] Ejecutar el workflow protegido M365 Readonly Preflight en modo `-VerifyOnly` para `2026/12` y `2027/01`; revisar el artefacto JSON de ocho raíces y rutas RAW, y comprobar app-only `Sites.Selected` sin modificar ACL ni contenido.
- [ ] Tras sincronizar `src/pages/ZONA MARIAN.gn7mx.js` y `#htmlAdmin.txt` en Wix Editor y validar Preview autenticado, ejecutar «Auditar paridad SharePoint (solo lectura)»; conservar `checked/matched/mismatches` y `traceId`. No activar recuperación ni entrega.
- [ ] Mantener `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` ausente y `EXTERNAL_INTEGRATION_READ_ONLY=true`; no ejecutar entregas ni escrituras.

## Fase 5 — AEAT / fiscalidad / Salón

- [ ] Contrastar cada contrato, XSD, algoritmo, hash, firma, QR, numeración y regla Veri*Factu con especificaciones oficiales vigentes.
- [ ] Completar mapeo de campos obligatorios desde productores Wix reales y fixtures auténticos; no inferir completitud por existencia de campos.
- [ ] Validar ledger, outbox, compensaciones y reconciliación sin reactivar escritores legacy.
- [ ] Validar TPV, terminales, impresora, cajón y demás hardware del Salón en entorno aislado; comprobar fallos y recuperación.
- [ ] Mantener `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false` hasta aprobación independiente.

## Fase 6 — Cutover / aceptación

- [ ] Ejecutar revisión final de permisos, secretos, automatizaciones, jobs y efectos externos.
- [ ] Aprobar y ejecutar reset de datos sintéticos solo con alcance, recuento y read-back verificados.
- [ ] Verificar append-only, bloqueos de producción y rechazo de mantenimiento Draft en `PRODUCTION_LOCKED`.
- [ ] Obtener aprobación expresa del propietario y responsables fiscales/operativos.
- [ ] Activar individualmente y documentar solo los componentes aprobados; no activar flags en bloque.
- [ ] Publicar solo después de cerrar todos los gates Runtime, M365, fiscalidad y hardware.

## Invariantes permanentes durante las fases pendientes

- `CMS_DRAFT_MAINTENANCE_ENABLED=true` solo habilita la vía Draft autorizada; no habilita producción.
- `RAW_SOURCE_CAPTURE_MODE="disabled"`.
- `EXTERNAL_INTEGRATION_READ_ONLY=true`.
- `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` permanece ausente.
- AEAT y escritores fiscales legacy permanecen deshabilitados.
- No modificar `src/backend/aeat*.js` ni `services/aeat_validator/`.
- **RELEASE: NO-GO** hasta completar aceptación y cutover formal.

**Referencias:** [Release readiness](RELEASE-READINESS.md) · [Arquitectura SharePoint](architecture/SHAREPOINT-REAL-ARCHITECTURE.md) · [Runbook Preview autenticado](PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md).


### Subtareas fiscales de repositorio — auditoría 2026-12-17

- [ ] Migrar `eventLog.js` al resolver `getFiscalIssuerConfig`; preservar exactamente el contrato SIF que consume el builder y probar ausencia/invalidación/cache fail-closed.
- [ ] Migrar `fiscalAggregator.web.js` a `getFiscalIssuerConfig().issuer.taxId`; conservar rechazo cuando la configuración canónica no está disponible.
- [ ] Migrar `events.js::_getEmisorFiscal` al resolver canónico y eliminar el nombre de emisor hard-coded solo cuando el contrato y sus ocho handlers estén cubiertos.
- [ ] Auditar `cajas.web.js` y todos sus callers; no retirar `FISCAL_NIF_EMISOR`, `SECRET_FISCALKEY` ni secretos del firmador mientras exista cualquier consumidor activo.
- [ ] Demostrar que las series F1/F2 del secreto alimentan cada ruta de numeración sin colisiones ni cambios en históricos.
- [ ] Reconciliar tests contractuales que actualmente fijan el comportamiento legacy; no debilitar tests para hacer pasar la migración.
- [ ] Verificar el secreto real `MM_FISCAL_ISSUER_CONFIG` en Wix mediante lectura de presencia/estructura sin revelar su valor. Runtime/credenciales reales requieren gate independiente.

**Estado:** migración global de configuración fiscal **ABIERTA**. El contrato de secreto existe en código; los consumidores legacy y la configuración operativa real no están cerrados.
- [ ] En Wix Preview autenticado, validar por separado sesión USER y MEMBER: identidad CONNECTED Bookings Staff exacta, denegación de visitante/no vinculado, rechazo de duplicados y operaciones de gerencia. `Permissions.Anyone` no debe interpretarse como autorización de negocio.


### Evidencia ACL y automatizaciones M365 — 2026-12-17

- [x] Leer metadatos de permisos de las ocho raíces: Propietarios=owner en todas; Integrantes=write en 01–04/06 y read en 08; Visitantes=read en 01–04/06; sin entradas explícitas de Integrantes/Visitantes en 05/07. Primary/marian@ devuelve `existingAccess/read` en las ocho; ADMIN/admin@ devuelve una entrada `owner` sin principal expandido en las ocho.
- [ ] Conciliar la diferencia de acceso observada entre Primary/marian@ (read) y ADMIN/admin@ (owner) con la política aprobada. Aprobar mapa de roles para 05/07/08 y validar lectura de gestor en fuentes/escritura solo en derivados. No modificar ACL hasta cerrar el alcance de Integrantes/Visitantes y cuentas individuales.
- [ ] Verificar grant app-only de Wix `Sites.Selected: write` mediante el workflow protegido; la lectura delegada no es suficiente.
- [ ] Configurar Environment `m365-qa-provision`, reviewers y secretos app-only; después ejecutar el workflow manual de provisión QA con confirmación `PROVISION_QA_TREE_ONLY` y realizar read-back.
- [ ] Inventariar PA-01…PA-05: propietario, trigger, conexiones, referencias, permisos, destino, retries, concurrencia, idempotencia y escritor efectivo. En esta sesión no se inspeccionaron ni modificaron flujos de Power Automate.
- [ ] Ejecutar en Windows PowerShell 5.1 `scripts/m365/Export-PowerAutomateInventory.ps1` con cuenta administradora MFA y guardar el JSON sanitizado. Revisar flujos, owners y conexiones del entorno default.
- [ ] Revisar manualmente triggers, acciones, referencias de conexión, reintentos, concurrencia, idempotencia y escritor final de PA-01…PA-05. No activar/desactivar ni modificar conexiones durante el inventario.
