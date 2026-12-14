# Auditoría de limpieza posterior a E3 — 2026-12-14

## Alcance

Revisión de los módulos modificados o directamente afectados por PR #1382–#1385 sobre la base `b018e112cfbc00c0241ccd3f035c3edd2e1d4ac7`:

- `.github/workflows/wix-preview-sandbox-tpv.yml`
- `src/public/tpvPageController.js`, `src/public/widgetBridge.js`, `src/public/mmUtils.js`
- `#htmlTPV.txt`
- `src/backend/cajas.web.js`, `src/backend/internalConfig.js`, `src/backend/exports/exportContract.js`
- contratos de regresión Layer 2 y flujos TPV/SharePoint
- `scripts/m365/Provision-MarianaMadridRawQaTree.ps1`
- documentación operativa y auditorías E3.

## Resultado de la revisión

1. **No se ha eliminado código de producción por heurística.** Las rutas públicas, wrappers Wix, exportaciones y guards tienen consumidores dinámicos o contratos externos; quitarlos sin evidencia de cobertura completa sería una regresión potencial.
2. **TPV legacy:** el kill switch independiente continúa fail-closed antes de cualquier firma, secuencia o escritura. Se mantiene distinto del gate AEAT canónico.
3. **Preview:** el secreto sigue limitado al step que lo consume; no hay referencia a `secrets.*` en `jobs.<id>.if`. El modo permanece `read-only`.
4. **C3:** 1.1.0 conserva clasificación `SYNTHETIC_TEST` / `INTERNAL_DRAFT_ONLY`; 2.0.0 productivo solo se selecciona cuando `PRODUCTION_APPROVED === true`. La rama productiva rechaza marcadores sintéticos.
5. **XSS TPV:** los contratos existentes verifican escape de texto, construcción DOM allowlisted, ausencia de sinks HTML y sanitización allowlist del atributo `style`. No se identificó un cambio adicional de producción que justificase alterar el renderizador en esta pasada.
6. **ConfirmacionReserva:** la navegación usa rutas canónicas existentes; no necesita alias propio en `PROTOCOL_URLS`.
7. **M365:** `-VerifyOnly` se mantiene en lectura y la creación queda aislada en el flujo explícito de provisión. No se ejecutó Graph ni se modificó ningún árbol real.
8. **Documentación:** los tres documentos rectores se alinean con el HEAD de partida, los merges #1382–#1385, la evidencia CI y las tareas reservadas al operador.

## Limpieza aplicada

- Se corrigieron referencias de HEAD que aún señalaban el merge #1384 después del cierre documental #1385.
- Se añadió enlace cruzado a este informe en STATE-NOW, checklist y Runbook.
- No se borraron módulos, exports, handlers, fixtures ni contratos sin prueba de ausencia de consumidores.
- No se alteraron los módulos AEAT protegidos.

## Validación y límites

La PR de esta pasada debe volver a ejecutar Backend quality gates, Gitleaks y Markdown local links. Los workflows de sintaxis PowerShell y la auditoría XSS/contratos se habían validado en los merges E3 correspondientes; esta pasada documental no modifica esos módulos.

No se ejecutaron pruebas contra Wix Runtime, SharePoint Graph, Power Automate ni servicios externos. No se publicó Wix ni se habilitaron escrituras.

## Invariantes

Se mantienen `RAW_SOURCE_CAPTURE_MODE = "disabled"`, `EXTERNAL_INTEGRATION_READ_ONLY = true`, `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`, `AEAT_TPV_FISCAL_WRITES_ENABLED = false`, `LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false`, `STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false`, `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED = false` y `RELEASE: NO-GO`.

**Conclusión:** limpieza conservadora completada. No se encontró deuda muerta demostrable cuya eliminación fuera segura; se corrigió la deuda documental y se preservaron las barreras funcionales.
