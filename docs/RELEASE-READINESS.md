# Release readiness — estado verificado 2026-12-17

**Baseline auditada antes de la consolidación documental:** `a211a5e939664298af9534729c16fc14ddf5478b` (main previo a PR #1433).  
**Veredicto:** **NO-GO para publicación, operaciones comerciales y fiscalidad productiva.** La preparación de código para pruebas controladas está integrada; la aceptación Wix Runtime y M365 tenant no está acreditada.

## Evidencia del repositorio

| Control | Resultado |
|---|---|
| Backend offline quality gates — push main | SUCCESS · run 8689 (SHA base a211a5e) |
| Documentation quality — push main | SUCCESS · run 1484 (SHA base a211a5e) |
| Secret scanning — push main | SUCCESS · run 7942 (SHA base a211a5e) |
| PR abiertas | 0 |
| Baseline main | a211a5e939664298af9534729c16fc14ddf5478b |

El Backend gate incluye ESLint. Estos resultados solo certifican el SHA indicado; no certifican Wix Runtime, M365, automatizaciones ni efectos externos.

## Invariantes obligatorios

- `RAW_SOURCE_CAPTURE_MODE="disabled"`.
- `EXTERNAL_INTEGRATION_READ_ONLY=true`.
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`.
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.
- `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false`.
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- **RELEASE: NO-GO.**

## Matriz de aceptación

| Área | Estado real | Gate pendiente |
|---|---|---|
| GitHub / CI | Baseline de main sin PR abiertas; tres workflows push SUCCESS en el SHA de referencia. La reconciliación documental posterior se integró mediante PR #1433. | Revalidar CI ante cualquier nuevo commit. |
| Wix / Velo | Código en GitHub; sincronización exacta en Wix no acreditada en esta auditoría. Último estado histórico comunicado: Draft. | Sincronizar SHA, read-back Velo, confirmar Draft, Preview autenticado y pruebas read-only. |
| CMS / identidad | Guardas y contratos offline integrados. | Verificar permisos reales por identidad, allowlist, hooks y rechazo en PRODUCTION_LOCKED. |
| Bookings / TPV | Código integrado; E2E autenticado Runtime no acreditado. | Playwright simple/dual, identidad USER/MEMBER, sin escrituras comerciales ni notificaciones. |
| SharePoint / Graph | Scripts de provisión y ACL preparados y revisados por CI. | Ejecutar VerifyOnly, revisar informe, comprobar grant app-only y ACL; Apply solo con aprobación explícita. |
| Power Automate | Inventario read-only preparado. | Ejecutar inventario MFA y revisar triggers, acciones, conexiones, reintentos, concurrencia, idempotencia y escritor final. |
| AEAT / SIF | Gates cerrados; núcleo AEAT no alterado por las PR documentales #1433/#1434. | Especificaciones oficiales, mapeo completo, XSD, firma, QR, cadena y Runtime aislado. |
| Cutover | No aprobado. | Aprobación expresa del propietario y responsables aplicables tras cerrar todos los gates. |

## Criterios para pruebas MVP online

1. Confirmar que el sitio sigue en Draft y registrar el SHA exacto sincronizado en Velo para la ventana de prueba.
2. Ejecutar solo pruebas autenticadas de lectura/validación; no crear ni modificar reservas, ventas, pagos, reembolsos o registros fiscales.
3. Mantener aisladas notificaciones, automatizaciones y efectos externos; no activar cron ni writers para hacer pasar pruebas.
4. En M365, verificar primero en modo lectura y conservar informes; no aplicar cambios ACL ni crear rutas sin revisar el plan y autorizar explícitamente el modo Apply.
5. Conservar evidencia del SHA, identidad, resultado, trazas y ausencia de escrituras comerciales.

## Regla de salida

CI verde permite avanzar a pruebas controladas, no a producción. No habilitar publicación, entrega Graph, escrituras comerciales/fiscales ni remisión AEAT hasta una aceptación independiente documentada.
