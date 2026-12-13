# Informe de enlaces locales — 2026-12-13

## Barrido integral de main

- Repositorio: `nachoortegazgz/marianmadridz`.
- SHA: `004a246ed87e14730f9a2bef4ba4aa7100775555`.
- Workflow: Documentation quality, run [49156816918](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49156816918).
- Job: Markdown local links, ID `151216195081`.
- Comando literal: `node scripts/check-markdown-links.mjs`.
- Salida literal: `Checked 203 Markdown files; found 0 local-link issues.`
- Resultado del job: SUCCESS. `node --check scripts/check-markdown-links.mjs` también SUCCESS.

El evento fue `push` a `main`: el paso de enlaces modificados quedó SKIPPED y el recorrido integral quedó SUCCESS.

## Alcance

- Los 203 archivos son los que recorre el checker activo; no equivalen al total histórico de Markdown.
- Se comprueban enlaces locales según el script. No se valida HTTP, autenticación ni vigencia de enlaces externos.
- No se infiere que los archivos archivados excluidos por el checker estén libres de enlaces rotos.
- El recuento 375 de la PR #1297 pertenece al árbol anterior `aa2842e49f9f82e080cf96ade9882ec7fd483463`; no se reutiliza como recuento actual.

## PR documental #1297

- HEAD `2e5004926f7267c554171342d99a046377a9edc7`.
- Run Documentation quality [49127789105](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49127789105): `Check changed Markdown links` SUCCESS; `Check all repository Markdown links` SKIPPED.
- Ese run no fue un barrido integral. El barrido integral referido arriba corresponde únicamente a main en el SHA indicado.

## No ejecutado

- [NOT RUN] Enlaces HTTP externos.
- [NOT RUN] Grafo semántico de enlaces entrantes/salientes por documento.
- [NOT RUN] Validación integral de anclas en documentos excluidos del checker.
- [NOT RUN] Escaneo manual exhaustivo de valores sensibles en todos los documentos; Gitleaks debe interpretarse por SHA, evento y alcance del run.

## Verificación de la rama documental

- SHA comprobado: `a222e9059475b87757ed1eec41ce7f5952af873e`.
- Workflow Documentation quality, run [49157020794](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49157020794), job `151216836566`.
- Comando literal: `node scripts/check-markdown-links.mjs`.
- Salida literal: `Checked 205 Markdown files; found 0 local-link issues.`
- Paso de enlaces modificados: SKIPPED en evento push; recorrido integral: SUCCESS.
- Este run comprueba la rama antes de esta actualización del informe; el run del commit final debe consultarse por separado.
