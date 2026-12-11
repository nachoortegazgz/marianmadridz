# Estado operativo vigente — Marian Madrid

**Corte:** 2026-12-11. **Main HEAD verificado:** `333d4f4ed7750a8fad8f3373b3e82ac139b0ff45`. **Release:** **NO-GO**.

GitHub `main` es SSOT del código versionado. Un merge no publica ni sincroniza automáticamente el código Velo de Wix. El smoke LIVE de este corte inspeccionó el sitio publicado anterior; no ejecutó el nuevo código.

## Refactor dual F1/gap/F2 integrado

**PR #1116 — helper y saga**
- Añade `exposureGapMatches` sobre el normalizador existente `normalizeExposureDurationMinutes`.
- Cero minutos sigue siendo válido; valor ausente, vacío, no numérico o negativo no coincide.
- `bookingSaga._validateDualGap` mide el gap una sola vez, normaliza el valor del catálogo y conserva el error tipado y `traceId`.
- Sustituye el test estático del fuente por casos de comportamiento.

**PR #1117 — disponibilidad, staff y reprogramación**
- Disponibilidad dual rechaza la exposición inválida antes de consultar slots y devuelve `ERROR / INVALID_EXPOSURE_DURATION`.
- El catálogo preserva ese código tipado; disponibilidad y recheck de staff no lo degradan a `SERVICE_NOT_FOUND`.
- Staff y reprogramación utilizan el mismo normalizador/comparador.
- Se eliminan tests de fuente duplicados. Se añade regresión de disponibilidad y staff.
- Se conserva `RES-GAP-01`: otro servicio simple puede ocupar el hueco de exposición.

Contratos que permanecen: Bookings V2 es autoridad de reservas; una reserva simple usa un slot; una dual usa F1 + exposición + F2 con el mismo `resourceId`; F2 empieza exactamente en `F1.end + exposureDuration`. La exposición libera al profesional. La venta TPV no crea `bookingId`.

## CI verificado

| Control | Resultado | Evidencia |
|---|---|---|
| PR #1116 — Backend offline | SUCCESS | [run 48854267022](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854267022) |
| PR #1116 — Gitleaks | SUCCESS | [run 48854267137](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854267137) |
| #1116 post-merge — Backend | SUCCESS | [run 48854618182](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854618182) |
| #1116 post-merge — Gitleaks | SUCCESS | [run 48854618262](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854618262) |
| PR #1117 — Backend offline | SUCCESS | [run 48855274558](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855274558) |
| PR #1117 — Gitleaks | SUCCESS | [run 48855274606](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855274606) |
| #1117 post-merge — Backend | SUCCESS | [run 48855574017](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855574017) |
| #1117 post-merge — Gitleaks | SUCCESS | [run 48855574052](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855574052) |

La suite offline completa, capas 1 y 2, verificadores SDK y ESLint terminaron en SUCCESS en la PR #1117. Esto no acredita Wix Runtime.

**PR #1115 — workflows read-only y cierre de auditoría**
- Fusionada en `main`: merge commit `f3296d4e57770b6e2eb891ca94647a9a497d6c8b`; 13 archivos modificados.
- Automatiza smoke público LIVE anónimo/read-only y runner autenticado Preview/Sandbox read-only, mantiene `WIX_TPV_STORAGE_STATE_JSON` fuera del repo, añade guardas de job, redacción de evidencia y estado independiente del widget Bookings.
- Añade regresión contractual: Cierre Z no calcula ni persiste el cierre cuando existen refunds pendientes.
- Integra auditorías QA sanitizadas de reservas, TPV/Caja y revisión del workflow. No incorpora el workflow autenticado contra LIVE de #1101.
- CI post-merge: Backend offline SUCCESS [run 48854908337](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854908337); Gitleaks SUCCESS [run 48854908681](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854908681).

**Endurecimiento del catálogo y DTO — commits `e4245d2` y `333d4f4`**
- Lector común de minutos no negativos y parser estricto de `allowCombine`; las duraciones ausentes no se convierten silenciosamente en cero.
- Servicios simples: `phase1Duration` obligatorio; `totalDuration` se normaliza a F1 y se eliminan campos F2/exposición de la proyección.
- Servicios duales: las cuatro duraciones deben estar presentes y `totalDuration` debe ser exactamente F1 + exposición + F2.
- Mapper DTO y endpoints conservan errores tipados para `INVALID_ALLOW_COMBINE`, `INVALID_SERVICE_DURATION` e `INVALID_LINKED_PHASES`; pruebas ajustadas para `linkedPhases` y fixtures duales coherentes.
- CI de `e4245d2`: Backend SUCCESS [run 48857799060](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48857799060); Gitleaks SUCCESS [run 48857798908](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48857798908). El CI específico de `333d4f4` no se ha consultado en este cierre.

## Wix Runtime y publicación

**Smoke público LIVE read-only:** [run 48855574291](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855574291), SHA `607d8b7`.

- Resultado: `FAIL_SITE_SMOKE`.
- Única ruta recorrida: `/`, HTTP 404; no se detectaron `#SITE_CONTAINER` ni `#PAGES_CONTAINER`.
- `pageCount=1`; `bookingWidgetStatus=NOT_DETECTED`; un fallo de navegación y un error de consola; cero errores de página, fallos de recursos y fallos del widget.
- El informe confirma modo `READ_ONLY` y cero escrituras de negocio.
- Es un crawl anónimo del sitio publicado LIVE, no una prueba del calendario autenticado ni del código nuevo de GitHub. No se ha desplegado el commit.
- Smoke post-merge #1115 [run 48854908641](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854908641) y repetición en el HEAD `e4245d2` [run 48857798842](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48857798842): ambos fallaron en navegación. El último informe registró `FAIL_SITE_SMOKE`, una página, widget `NOT_DETECTED`, un fallo de navegación y un error de consola; cero errores de página/recursos. Ambos fueron read-only, sin escrituras de negocio.

**Preview Sandbox TPV:** `.github/workflows/wix-preview-sandbox-tpv.yml` declara `push` a main por cambios TPV/páginas y `workflow_dispatch`; requiere URL Preview y storage state privado, modo `read-only`.
- Post-merge #1115 [run 48854905623](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48854905623) y push posterior [run 48857796384](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48857796384): failure con cero jobs.
- No se validó el secreto, no se abrió navegador y no hubo llamada a Wix. Causa del job vacío no determinada.

No se ha publicado Wix ni modificado CMS, SharePoint, pasarela, automatizaciones o secretos. No se han ejecutado reservas, ventas, cobros, reembolsos, apertura de caja ni Cierre Z.

## Pendiente y límites

1. **Siguiente lote de código:** lector único de duraciones y parser único de `allowCombine`; cuatro duraciones obligatorias y suma exacta en dual; duración F1 obligatoria en simple, sin fallback inventado a 30 minutos. Mantenerlo en PR separado.
2. Resolver el HTTP 404 del sitio publicado antes de considerar válido el smoke LIVE. No cambiar Wix ni publicar para ocultar el fallo.
3. Ejecutar una prueba específica del calendario en Wix Editor Preview/Sandbox cuando el procedimiento y la sesión QA estén disponibles. CI offline no sustituye esa evidencia.
4. Mantener separado el puerto de pago de reservas hacia TPV v3 y la deuda de las dos cajas.
5. Fiscalidad/Veri*Factu permanece fuera del lote operativo.

**Integradas:** #1115 (workflows read-only, auditorías y regresión Cierre Z); #1116 y #1117 (refactor dual); #1104 (routing raw). **Siguen abiertas:** #1101 (workflow autenticado contra LIVE, no portado), #1093 (preflight QA ya resumido en auditoría de #1115), #1053 (harness antiguo) y #1052/#1072 (fiscal/Veri*Factu, fuera de alcance). No se han cerrado PRs adicionales en este cierre.

## Convención de certeza

- `[Verificado en código]`: archivos inspeccionados en SHA identificado.
- `[Ejecutado en CI/offline]`: run y SHA concretos.
- `[Ejecutado en web pública]`: navegación HTTPS read-only con informe.
- `[Ejecutado en Wix Runtime]`: ejecución real en Wix con request/response y read-back.
- `[No comprobado]`: evidencia insuficiente.

Consultar [QA-TESTING-POLICY](QA-TESTING-POLICY.md) y [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md). Las auditorías históricas son evidencia fechada, no lecturas live actuales.
