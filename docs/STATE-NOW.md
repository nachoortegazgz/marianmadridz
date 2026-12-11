# Estado operativo vigente — Marian Madrid

**Corte:** 2026-12-11. **Main HEAD:** `607d8b7321997dbe92fb848b69147355735bc9dd`. **Release:** **NO-GO**.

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

## Wix Runtime y publicación

**Smoke público LIVE read-only:** [run 48855574291](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855574291), SHA `607d8b7`.

- Resultado: `FAIL_SITE_SMOKE`.
- Única ruta recorrida: `/`, HTTP 404; no se detectaron `#SITE_CONTAINER` ni `#PAGES_CONTAINER`.
- `pageCount=1`; `bookingWidgetStatus=NOT_DETECTED`; un fallo de navegación y un error de consola; cero errores de página, fallos de recursos y fallos del widget.
- El informe confirma modo `READ_ONLY` y cero escrituras de negocio.
- Es un crawl anónimo del sitio publicado LIVE, no una prueba del calendario autenticado ni del código nuevo de GitHub. No se ha desplegado el commit.

**Preview Sandbox TPV:** `.github/workflows/wix-preview-sandbox-tpv.yml` requiere `workflow_dispatch`, URL Preview aprobada y storage state privado; modo `read-only`. No se ejecutó en este corte. La entrada push [run 48855570465](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48855570465) tuvo cero jobs y no constituye una prueba Preview.

No se ha publicado Wix ni modificado CMS, SharePoint, pasarela, automatizaciones o secretos. No se han ejecutado reservas, ventas, cobros, reembolsos, apertura de caja ni Cierre Z.

## Pendiente y límites

1. **Siguiente lote de código:** lector único de duraciones y parser único de `allowCombine`; cuatro duraciones obligatorias y suma exacta en dual; duración F1 obligatoria en simple, sin fallback inventado a 30 minutos. Mantenerlo en PR separado.
2. Resolver el HTTP 404 del sitio publicado antes de considerar válido el smoke LIVE. No cambiar Wix ni publicar para ocultar el fallo.
3. Ejecutar una prueba específica del calendario en Wix Editor Preview/Sandbox cuando el procedimiento y la sesión QA estén disponibles. CI offline no sustituye esa evidencia.
4. Mantener separado el puerto de pago de reservas hacia TPV v3 y la deuda de las dos cajas.
5. Fiscalidad/Veri*Factu permanece fuera del lote operativo.

**PRs abiertas verificadas en este corte:** #1101 (smoke público read-only), #1104 (routing raw, draft), #1093 (documentación QA, draft), #1053 (harness runtime, draft), #1052 y #1072 (fiscal/Veri*Factu, draft). No se han integrado ni cerrado en esta intervención.

## Convención de certeza

- `[Verificado en código]`: archivos inspeccionados en SHA identificado.
- `[Ejecutado en CI/offline]`: run y SHA concretos.
- `[Ejecutado en web pública]`: navegación HTTPS read-only con informe.
- `[Ejecutado en Wix Runtime]`: ejecución real en Wix con request/response y read-back.
- `[No comprobado]`: evidencia insuficiente.

Consultar [QA-TESTING-POLICY](QA-TESTING-POLICY.md) y [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md). Las auditorías históricas son evidencia fechada, no lecturas live actuales.
