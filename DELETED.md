# DELETED — registro verificable de código retirado

Este archivo registra eliminaciones confirmadas; no es una lista de candidatos.

## Retiradas ya integradas en main antes de 2026-12-19

- Latch global `RAW_SOURCE_CAPTURE_MODE`: retirado. No debe citarse como control runtime vigente.
- Latch global `EXTERNAL_INTEGRATION_READ_ONLY`: retirado. Los controles específicos por dominio siguen vigentes.
- Módulo temporal `rawCaptureWindow.web.js`: retirado.

Estas retiradas constaban en `docs/STATE-NOW.md` y `docs/RELEASE-READINESS.md`; esta revisión no vuelve a ejecutarlas.

## Revisión 2026-12-19

- No se eliminó código funcional adicional. `tpvAdminMigrations.web.js` conserva endpoints administrativos explícitos; ausencia de call site frontend no prueba ausencia de uso manual.
- Se conservaron las restricciones append-only y los hooks CMS independientes de los ledgers económicos, fiscales, laborales y de integración. No son protecciones genéricas de agenda y eliminarlas degradaría la integridad del registro.
- No se borraron colecciones, datos, hooks, permisos, automatizaciones ni configuraciones Wix/M365.

## Evidencia de la revisión

- [Auditoría de PR y limpieza 2026-12-19](docs/audits/2026-12-19-pr-review-and-cleanup.md)
- [PR #1487 fusionada](https://github.com/nachoortegazgz/marianmadridz/pull/1487)
