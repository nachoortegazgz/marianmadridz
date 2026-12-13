# Informe de enlaces locales — 2026-12-13

## Comprobación integral de la rama principal

- **Repositorio:** nachoortegazgz/marianmadridz
- **Rama y SHA comprobados:** main · fdc291a2d1dbf58b880dd6790ba8b70b03a021ba
- **Workflow:** Documentation quality
- **Run:** [49156072442](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49156072442)
- **Job:** Markdown local links · ID 151213799050
- **Comando literal ejecutado:** `node scripts/check-markdown-links.mjs`
- **Salida literal:** `Checked 202 Markdown files; found 0 local-link issues.`
- **Resultado:** SUCCESS.

El job también ejecutó `node --check scripts/check-markdown-links.mjs` con resultado SUCCESS. En este evento push a main, el paso de enlaces modificados quedó SKIPPED y el recorrido integral quedó SUCCESS.

## Alcance y límites

- Los 202 archivos corresponden al conjunto que recorre el checker en este workflow; no equivale al total histórico de Markdown del repositorio.
- El checker valida enlaces locales conforme a su implementación. No acredita disponibilidad HTTP, autenticación ni vigencia de enlaces externos.
- No se infiere que los archivos archivados excluidos por el checker estén libres de enlaces rotos.
- La cifra de 375 Markdown que aparece en el inventario de la PR #1297 pertenece a un árbol anterior (aa2842e49f9f82e080cf96ade9882ec7fd483463) y no debe reutilizarse como conteo actual de main.

## Comprobación de la PR documental anterior

- PR [#1297](https://github.com/nachoortegazgz/marianmadridz/pull/1297), HEAD 2e5004926f7267c554171342d99a046377a9edc7.
- Run Documentation quality [49127789105](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49127789105): `Check changed Markdown links` SUCCESS; `Check all repository Markdown links` SKIPPED.
- Por tanto, el run de PR no fue un barrido integral. El barrido integral verificable en este informe corresponde a main y al SHA indicado arriba.

## Comprobaciones no ejecutadas

- [NOT RUN] Enlaces HTTP externos.
- [NOT RUN] Inventario semántico de enlaces entrantes/salientes de cada documento.
- [NOT RUN] Validación integral de anclas HTML/Markdown en archivos excluidos del checker.
- [NOT RUN] Escaneo manual exhaustivo de valores sensibles en todos los documentos; el resultado Gitleaks debe interpretarse según el SHA, evento y alcance del run correspondiente.