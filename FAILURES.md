# FAILURES

## Corte verificado — 2026-12-24 · main@7dcc8f4eca81d903a45d1791ada15caee1860bd3

- **Base:** main @ `7dcc8f4eca81d903a45d1791ada15caee1860bd3`; PR #1758 y #1759 abiertas. #1759 es documental.
- **CI main:** Backend offline quality gates SUCCESS (run 51551500831); Documentation quality SUCCESS (run 51551500891). No hay evidencia Runtime en esos runs.
- **Wix:** GetSiteContext directo devuelve **Draft**, Premium, Editor clásico y Velo activo. Prevalece sobre el estado Published del corte anterior. No se ha sincronizado ni publicado código.
- **Dominio:** custom domain indicado en Site Context; DNS/asignación y respuesta pública no revalidados aquí.
- **Tenant:** CMS LIVE compartido; `?rc=test-site` no aísla escrituras. El último snapshot read-only documentado no se ha repetido.
- **TPV:** el contrato backend y el código v3 están en Git; `#htmlTPV.txt` y la revisión instalada en Editor no están verificados. Autorización por perfiles, operación de caja, venta, devolución, X/Z y read-back Runtime NOT RUN.
- **Jobs:** `jobs.config` declara 17 jobs; la activación Runtime no está comprobada. `runPendingCompensationsJob` está programado cada hora y filtra QA solo por disposición append-only. No ejecutar el job ni modificar compensaciones sin reconciliar #416.
- **AEAT:** permanece en `TEST_EXTERNAL`; escrituras TPV fiscales y producción no aprobadas. Sin cambios a módulos AEAT ni remisiones.
- **Conclusión:** RELEASE **NO-GO** por Site Context Draft, dominio no verificado, sincronización Editor y aceptación Runtime pendientes.

## Reproduced Runtime failures
No se reprodujo ningún fallo Runtime en esta intervención. No se ejecutó Test Site ni se realizaron escrituras de negocio.

## Static findings requiring disposition
- La lectura actual de Wix contradice el estado Published documentado en el corte anterior; el estado efectivo ahora observado es Draft.
- La versión de `#htmlTPV.txt` en Wix Editor no está sincronizada/read-back.
- `runPendingCompensationsJob` está configurado en `jobs.config`; su activación Runtime no está comprobada y no debe invocarse manualmente.

## Runtime acceptance still outstanding
- Resolver publicación/dominio y confirmar la revisión del código instalada en Wix Editor.
- Validar autorización real USER/MEMBER con perfiles permitidos y denegados.
- Ejecutar TPV read-only y, solo en entorno no productivo verdaderamente aislado, escrituras sintéticas con read-back de pedido, pago, ledger, CajaActual, auditoría y Cierre Z.
- Acreditar idempotencia, concurrencia, segundo recuento y recuperación.
- Reconciliar issue #416 y efectos de jobs/automatizaciones antes de cualquier prueba escritora.

