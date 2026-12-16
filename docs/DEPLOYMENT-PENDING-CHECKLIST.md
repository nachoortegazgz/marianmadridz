# Checklist de despliegue y aceptación — Marian Madrid

**Estado rector:** [STATE-NOW](STATE-NOW.md) · **Release:** **NO-GO comercial y fiscal**.
La Fase 1 (T1.1–T1.4) está integrada en `main` mediante PR #1407 (`055a87e3ae66decaebf5147aa5ef5d3090511974`); esta checklist conserva únicamente los siguientes hitos pendientes.

## Fase 2 — Wix Editor / Velo

- [ ] Sincronizar en Wix Editor clásico el SHA final de `main` tras merge de Fase 1; verificar read-back de los archivos Velo.
- [ ] Confirmar que el sitio sigue en Draft y que no se publica como consecuencia de la sincronización.
- [ ] Ejecutar pruebas de hooks CMS en Draft con identidad `siteOwner`; probar rechazo en `PRODUCTION_LOCKED`.
- [ ] Probar CRUD individual permitido sobre colecciones propias allowlisted; verificar rechazo de Wix Apps y colecciones fuera de allowlist.
- [ ] Confirmar protección de `CajaActual/CAJA_PRINCIPAL`: remove rechazado; update/reinicio controlado permitido.
- [ ] Verificar autorización Staff/MarianManager por identidad real y no solo por contratos offline.

## Fase 3 — Microsoft 365 / SharePoint / Power Automate

- [ ] Verificar MFA y acceso administrativo de las cuentas autorizadas; documentar Break Glass.
- [ ] Verificar ACL efectiva de biblioteca y sitio, roles sin borrado, versionado y retención/Purview según licencia.
- [ ] Verificar principal Graph, `Sites.Selected` y permisos mínimos efectivos sin revelar secretos.
- [ ] Inventariar y revisar PA-01…PA-05, conexiones y propietarios; detectar escritores paralelos y evitar duplicidad de eventos.
- [ ] Verificar las ocho carpetas/rutas previstas y su correspondencia con año/mes; no crear ni borrar contenido fuera del plan aprobado.
- [ ] Mantener `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` ausente y `EXTERNAL_INTEGRATION_READ_ONLY=true`; no ejecutar entregas ni escrituras.

## Fase 4 — Preview / pruebas autenticadas

- [ ] Sincronizar y verificar el SHA exacto en Wix Preview; preservar `?rc=test-site`.
- [ ] Completar Playwright autenticado para reservas simple y dual, concurrencia, compra de bono, devoluciones y flujos TPV.
- [ ] Comprobar Staff, usuario no Staff y Dirección con identidades reales; verificar errores de autorización sin conciliación falsa.
- [ ] Verificar persistencia/read-back y aislamiento de notificaciones, automatizaciones y datos sintéticos.
- [ ] No habilitar escrituras comerciales, pagos, hardware ni transporte externo durante pruebas read-only.

## Fase 5 — AEAT / fiscalidad / hardware

- [ ] Contrastar cada contrato, XSD, algoritmo, hash, firma, QR, numeración y regla Veri*Factu con especificaciones oficiales vigentes.
- [ ] Completar mapeo de campos obligatorios desde productores Wix reales y fixtures auténticos; no inferir completitud por existencia de campos.
- [ ] Validar el ledger, outbox, compensaciones y reconciliación sin reactivar escritores legacy.
- [ ] Validar terminales, impresora, cajón y demás hardware en entorno aislado; comprobar fallos y recuperación.
- [ ] Mantener `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false` hasta aprobación independiente.

## Fase 6 — Cutover / aceptación

- [ ] Ejecutar revisión final de permisos, secretos, automatizaciones, jobs y efectos externos.
- [ ] Aprobar y ejecutar reset de datos sintéticos solo con alcance, recuento y read-back verificados.
- [ ] Verificar que se mantienen append-only, bloqueos de producción y rechazo de mantenimiento Draft en `PRODUCTION_LOCKED`.
- [ ] Obtener aprobación expresa del propietario y responsables fiscales/operativos.
- [ ] Activar de forma individual y documentada únicamente los componentes aprobados; no activar flags en bloque.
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
