# Release readiness — Marian Madrid

**Corte:** 2026-12-06 20:44 Europe/Madrid · **SHA probado en main:** `e5b2f5939648cd830437582944948fe08d1b7d46`
**Veredicto:** **NO-GO comercial**.

## Matriz de aceptación

| Dominio | Estado | Gate pendiente |
|---|---|---|
| Capa 0 | CI offline SUCCESS en `e5b2f5939648cd830437582944948fe08d1b7d46`, run 47689709695 | Runtime autenticado de persistencia, locks, idempotencia y permisos aplicables |
| Bookings V2 | Correcciones Fase 2 integradas | E2E Preview simple/dual, gap, cancelación/reprogramación, calendario y read-back |
| TPV/caja | Pagos parciales secuenciales, Cierre Z y recuperación de justificantes integrados | Preview/Runtime, Add Payments, read-back, ledger, X/Z, devoluciones y conciliación |
| Wix CLI | `wix login --api-key` y `wix whoami` SUCCESS en run 47689709687 | Resolver `PUBLISH_PIPELINE_TASK_NOT_FOUND` durante creación Preview |
| Playwright | Runner y smoke versionados; instalación no alcanzada | Crear Preview, decodificar storage state, instalar Chromium y ejecutar bridge/runner |
| Git↔Wix | Checkout exacto y selección remota de main verificados en workflow | Fingerprint de código del Editor clásico instalado/guardado en Wix |
| Capa 3 | PR #966 integrada; writers endurecidos; sitio y biblioteca SharePoint identificados | Configurar/validar identidad y permisos Graph, ingesta, validadores y read-back E2E |
| Fiscal/SIF/Veri*Factu | No habilitado | Contrato oficial, configuración, vectores BOE/AEAT y aceptación profesional |
| Hardware | No comprobado | Impresora, cajón y terminal físico |

## CI y Runtime del SHA probado

- [Backend offline quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47689709695): SUCCESS.
- [Secret scanning](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47689709674): SUCCESS.
- [Wix Runtime E2E — CLI Preview](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47689709687): FAILURE.
  - Instalación CLI y autenticación con `CLI_API_KEY`: SUCCESS.
  - Selección remota del default branch: SUCCESS.
  - Creación Preview: `PUBLISH_PIPELINE_TASK_NOT_FOUND`; segundo intento timeout a nueve minutos.
  - Playwright, Chromium, smoke online y TPV E2E: SKIPPED.
  - No hubo escrituras TPV ni mutaciones CMS en este run.

El error es de provisión del Preview Wix. No es evidencia de fallo de Playwright ni de lógica TPV, porque esos pasos no se ejecutaron.

## Bloqueadores y próximos gates

1. Resolver el pipeline Preview de Wix y obtener URL `https://wix.to/...` sin fallback a producción.
2. Confirmar secretos `STORAGE_STATE_B64` y, para `e2e`, identidad QA privada.
3. Ejecutar `read-only`: smoke site-wide, autenticación Playwright, bridge, contexto, permisos/capacidades, `CASHIER_STATE`, ledger y auditoría.
4. Ejecutar batería escritora `e2e` solo con autorización expresa y todos los gates YES; validar pedido, pagos offline, parcialidades, devoluciones internas, Cierre Z y read-back.
5. Ejecutar E2E Bookings simple/dual y gap, con read-back.
6. Resolver las incidencias históricas de caja/compensaciones mediante lectura actual y trazabilidad, sin fabricar ledger.
7. Verificar Wix Orders/Payments, stock, automatizaciones y ausencia de estados huérfanos.
8. Completar SIF/Veri*Factu, Graph/SharePoint y hardware aplicable.
9. Registrar SHA, run ID, entorno, testRunId, traceId y evidencias; obtener aprobación expresa del propietario.

## Reglas de aceptación

- CI offline SUCCESS no equivale a Runtime SUCCESS.
- CLI login SUCCESS no equivale a Preview SUCCESS.
- Preview SUCCESS no equivale a Playwright autenticado.
- Playwright smoke SUCCESS no equivale a E2E funcional de reservas/TPV.
- Add Payments offline no equivale a cobro de tarjeta ni captura PSP.
- Runtime SUCCESS no acredita conformidad fiscal ni GO comercial.
- No ejecutar pruebas E2E contra el dominio publicado como sustituto del Preview.
- No ejecutar escritores si no se puede atribuir sesión, testRunId, trazas y read-back.
- No borrar ledgers, movimientos contabilizados ni cierres; rectificar mediante eventos trazables.

**Runbook operativo:** [WIX-RUNTIME-E2E-RUNBOOK](WIX-RUNTIME-E2E-RUNBOOK.md).  
**Decisión vigente: NO-GO comercial.**
