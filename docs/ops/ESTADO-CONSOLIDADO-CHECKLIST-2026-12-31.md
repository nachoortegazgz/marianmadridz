# Estado consolidado y checklist operativo — 2026-12-31

## Fuente de estado
- Repositorio: `nachoortegazgz/marianmadridz`.
- Base verificada tras PR #2332: `main` = `bbf72dbcbeb4b76354f235e4e24f708fd54d2d66`.
- PR #2332 fusionada: navegación de Bookings Preview, enmascarado de email en runner y contratos explícitos de pre-cutover.
- PR #2331 sigue abierta sobre base antigua `43656cc0b6628b008978c00715fbe343bc9a7cfb`; evaluar si su cambio quedó superado por #2332/#2333 antes de cualquier fusión.
- PR #2333 abierta sobre HEAD actual: `Wait for Wix Editor Preview service hydration in booking E2E` (head `998a45acc6e302a0e325dbc3825b54ee4102cd17`). Revisar su diff/checks frente a #2331; evitar duplicar o fusionar ambas sin comparación.
- PR #2334 contiene este documento y está pendiente de CI.
- Última lectura: 3 PR abiertas (#2331, #2333, #2334).

## CI de main en SHA bbF72
| Workflow | Run | Estado |
|---|---:|---|
| Backend offline quality gates | 52958843566 | SUCCESS |
| Wix platform guards | 52958843560 | SUCCESS |
| Documentation quality | 52958843565 | SUCCESS |

Los tres workflows requeridos terminaron SUCCESS sobre el mismo SHA `bbf72dbcbeb4b76354f235e4e24f708fd54d2d66`.

## Cambios consolidados por PR #2332
- `scripts/wix-booking-preview-route-discovery.mjs`: acepta enlaces/rótulos de catálogo y reserva online y fallback a `/reserva-online`.
- El runner real es `scripts/wix-booking-editor-preview-qa-e2e.mjs`; el nombre `scripts/wix-booking-preview-runtime-e2e.mjs` no existe y el contrato del repositorio lo mantiene ausente. El enmascarado de emails se aplica al snapshot/diagnóstico usando `_maskEmail()`.
- `src/backend/internalConfig.js`: `DEPOSIT_POLICY` explícita (FREE, 0 EUR, canales universales habilitados) y `SHAREPOINT_SYNC_CONFIG.ENABLED=false`.
- `scripts/ops/pre-cutover-gate.mjs`: comprueba esas declaraciones, además de los sellos AEAT. La validación estática no sustituye pruebas runtime ni aceptación operativa.

## Invariantes de seguridad y arquitectura
- AEAT: `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`; entorno permitido únicamente `TEST_EXTERNAL`; `PRODUCTION_APPROVED=false`.
- No realizar escrituras en AeatFiscalLedger/AeatFiscalOutbox ni comunicaciones AEAT reales.
- Release permanece **NO-GO**. No publicar Wix, no activar cutover ni inferir autorización a partir de CI.
- TPV V1: `PROTOCOL_VERSION=1`; pagos admitidos `EFECTIVO`, `TARJETA`, `BIZUM`; no añadir `OTROS`.
- Wix conserva la fuente de verdad por dominio; TPV actúa como orquestador. No reintroducir Gift Cards, Pricing Plans, Invoices ni `#developerPanel` en runtime V1.
- `#htmlTPV` no es frontera de autorización; los permisos se verifican en backend.
- SharePoint sync permanece deshabilitada. La declaración `ENABLED=false` es un contrato explícito; no activar sincronización.
- No ejecutar escrituras sintéticas en CI. QA controlado debe usar identidad QA, marcador único y trazabilidad aprobada.

## Checklist de cierre

### A. GitHub / CI
- [x] Run 52958843566: SUCCESS.
- [x] Backend, Wix platform guards y Documentation quality: SUCCESS sobre el mismo SHA `bbf72dbcbeb4b76354f235e4e24f708fd54d2d66`.
- [ ] Comparar PR #2331 y #2333; decidir cuál contiene la solución necesaria de hidratación Preview, comprobar checks/diff/conflictos y resolver duplicidad.
- [ ] Fusionar o cerrar PR #2331/#2333 según evidencia; después resolver PR documental #2334 y confirmar 0 PR abiertas.
- [ ] Mantener protección de rama pendiente: `main.protected=false` en última verificación histórica; volver a consultar y habilitar mediante administración si está disponible.

### B. Bookings Preview / E2E
- [ ] Reejecutar workflow Wix Bookings Editor Preview QA con un marcador nuevo y único.
- [ ] Confirmar que encuentra catálogo/reserva online sin depender del texto «Reservar».
- [ ] Confirmar selección de servicio, fecha y hora, payload dual F1/F2 y resultado en My Bookings.
- [ ] Confirmar que cualquier email de logs/snapshots queda completamente enmascarado; escanear artefactos para PII y secretos.
- [ ] El run histórico 52953920287 falló con `WIX_PREVIEW_MENU_ITEM_NOT_FOUND:Reservar`; no se considera prueba superada. No intentó submit ni escrituras CMS.
- [ ] No asumir que Preview E2E equivale a aceptación de sitio publicado.

### C. TPV Runtime
- [ ] Ejecutar `wix-preview-readonly-battery.yml` con sesión autenticada vigente.
- [ ] Registrar Run ID real y artefacto.
- [ ] Verificar `authenticatedBrowser=true`, handshake `PROTOCOL_VERSION=1`, cero excepciones y controles V1.
- [ ] Si se autorizan pruebas de escritura QA, verificar read-back de colecciones y `TrazabilidadEjecuciones`; nunca inventar registros ni usar escrituras sintéticas automáticas en CI.
- [ ] No modificar `#htmlTPV.txt` para retirar controles UI de capacidades ni afirmar inspección visual del Wix Editor desde automatización.

### D. Wix / operador
- [ ] En Wix Editor, operador verifica integración GitHub (repositorio, rama y commit).
- [ ] Comparar byte a byte los cinco HTML Components contra artefactos versionados.
- [ ] Revisar Preview/Runtime y los embeds ya corregidos; confirmar que los embeds antiguos siguen desactivados y el embed HEAD corregido mantiene un único `telephone`.
- [ ] No publicar hasta completar aceptación del operador y checklist de release.

### E. Datos / operaciones
- [ ] Confirmar bootstrap real de `CajaActual` con `CAJA_PRINCIPAL` y apertura de caja autorizada; el estado histórico tenía 0 filas.
- [ ] Verificar cierres Z en `MovimientosCaja` con `TPV_LOGICAL_TICKET_Z`, no en `HistoricoCierresZ`.
- [ ] Verificar reservas y operaciones contra colecciones fuente de verdad y read-back; documentar datos ausentes y errores.
- [ ] SharePoint: mantener apagado; no habilitar biblioteca/sync hasta autorización y prueba independiente.
- [ ] AEAT: mantener aislamiento TEST_EXTERNAL y escrituras/comunicaciones deshabilitadas.

## Evidencias previas relevantes
- PR #2327, #2326, #2328 y #2330 constan como fusionadas en el historial del proyecto.
- PR #2332 fusionada en `bbf72dbcbeb4b76354f235e4e24f708fd54d2d66`.
- Wix F2: sesión Bookings ajustada de 55 a 85 min; `ServiciosCatalogo` F2 con fases 45/85/20 y total 150 min. Dos embeds obsoletos desactivados, no eliminados. Embed HEAD corregido (revisión 5→6), enabled=true y una propiedad telephone. No se publicó el sitio.
- Run Bookings histórico 52953920287: FAIL, CTA «Reservar» no encontrado; `bookingSubmissionAttempted=false`, `businessWritesInvoked=false`, `myBookingsResult=NOT_REACHED`. El artefacto mostró PII parcial en snapshot; no repetir datos sensibles.
- No hay evidencia de un Run ID TPV válido en la última auditoría; por tanto handshake/autenticación runtime siguen sin certificar.

## Criterio de salida
**NO-GO** hasta: CI completo sobre HEAD actual; PR #2331/#2333 evaluadas y resueltas; Bookings E2E y TPV Runtime válidos con artefactos sin PII; aceptación manual de Wix Editor; verificación de datos/read-back y caja; y aprobación explícita de release. AEAT debe permanecer aislado durante todo el proceso.
