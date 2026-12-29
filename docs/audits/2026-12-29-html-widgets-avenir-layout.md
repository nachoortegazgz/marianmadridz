# Auditoría visual de componentes HTML — Avenir Light y proporciones de reservas

**Fecha:** 2026-12-29  
**PR funcional:** [#2149](https://github.com/nachoortegazgz/marianmadridz/pull/2149)  
**SHA integrado:** `34e5a0f857d0dd9cdcf5f4971ad7a4f201ee165f`

## Objetivo y alcance

Aplicar la tipografía Avenir Light en mayúsculas a los cinco componentes HTML versionados y equilibrar exclusivamente la geometría visual de los bloques de `#html1`, conservando el diseño de marca, los colores, el contenido y el comportamiento.

## Cambios realizados

| Componente | Cambio |
|---|---|
| `#html1.txt` | Tipografía Avenir Light en mayúsculas; cabecera con proporción imagen/texto 0,9fr/2,1fr; columnas de reserva/resumen 1,9fr/0,95fr; espaciado uniforme de paneles; proporción de imagen del resumen y apilado responsive. |
| `#html2.txt` | Tipografía Avenir Light en mayúsculas. |
| `#htmlTPV.txt` | Tipografía Avenir Light en mayúsculas. |
| `#htmlAdmin.txt` | Tipografía Avenir Light en mayúsculas. |
| `#htmlWidgetCustomService.txt` | Tipografía Avenir Light en mayúsculas. |

Los cambios se implementaron mediante hojas CSS añadidas al `<head>`; no se modificó el marcado del `<body>`, los identificadores, el texto fuente, los controladores ni los scripts inline.

## Integridad del comportamiento

Comparación automatizada entre `main` y la rama de trabajo antes del merge:

- Cuerpo HTML: idéntico en los cinco componentes.
- Scripts inline: idénticos en los cinco componentes.
- IDs y contratos DOM: sin cambios.
- Lógica de reservas, TPV, pagos, eventos y puentes `postMessage`: sin cambios.
- Paleta, imágenes, contenido y estados funcionales: sin cambios.

Se añadieron dos pruebas contractuales en `src/backend/tests/htmlComponents.source-contract.test.mjs` para proteger la tipografía común y las proporciones responsive de `#html1`.

## Verificación ejecutada

- PR #2149, SHA `b02919991f461e839eb5c72e4835ddd993b7613a`:
  - Backend offline quality gates — run `52435629904`: **SUCCESS**. Incluye Layer 1, Layer 2, suite offline completa, pruebas P0, verificadores SDK y ESLint.
  - Wix platform guards — run `52435629882`: **SUCCESS**.
- Merge squash: `34e5a0f857d0dd9cdcf5f4971ad7a4f201ee165f`.
- CI post-merge del SHA exacto:
  - Backend offline quality gates — run `52435812670`: **SUCCESS**.
  - Wix platform guards — run `52435812716`: **SUCCESS**.

La CI acredita contratos offline y validaciones estáticas. No acredita renderizado visual en navegador ni ejecución Runtime de Wix.

## Límites y pendientes

1. **Sincronización Wix Editor clásico pendiente.** Los componentes HTML no se sincronizan automáticamente desde GitHub. Hay que copiar el contenido completo actualizado de cada artefacto a su componente correspondiente en el Editor clásico. No se ha modificado el Editor ni se ha publicado el sitio.
2. **Avenir Light no está embebida.** La hoja declara `"Avenir Light", "Avenir Next", Avenir, sans-serif`. Se mostrará Avenir Light cuando el dispositivo disponga de esa fuente; en otro caso se usará el fallback disponible. Para garantizar la misma fuente en todos los dispositivos se necesitaría un archivo webfont con licencia y autorización para alojarlo.
3. **Runtime visual no comprobado.** La última evidencia de reservas documentada detectó que el runner no encontraba el iframe `#html1` (`iframeElementCount=0`). Este lote no corrige ni demuestra el montaje del componente.
4. **Aceptación de reservas sigue NO-GO.** No se ejecutó una reserva, checkout, cobro, persistencia ni conciliación F1/F2.

## Seguridad y efectos

No se modificaron backend, datos CMS, catálogo Bookings, TPV, roles, permisos, secretos, automatizaciones, notificaciones, AEAT/Veri*Factu ni configuración productiva. No se publicó ni desplegó nada.


## Seguimiento de limpieza CSS — 2026-12-29 (PR #2152)

- Se consolidaron las proporciones visuales de `#html1` dentro de la hoja `mm-viewport-layout`; se retiró la hoja independiente `mm-booking-layout-proportions`.
- Se eliminaron del calendario las reglas heredadas `grid-column:2` y `grid-row:1 / span 2` que sobrevivían al cambio de la rejilla interior a una sola columna. Esas reglas podían generar una columna implícita y alterar la simetría esperada. Se mantuvo la adaptación responsive y se fijaron los espaciados compactos en móvil.
- Se retiraron los imports/preconnects a Google Fonts de `#html1`, `#html2` y `#htmlWidgetCustomService`: sus fuentes remotas dejaron de ser necesarias al imponer la capa Avenir Light.
- Análisis estático de los cinco widgets: no se encontraron selectores CSS sin referencias en el HTML/JS; por ello no se borraron selectores de componentes que pudieran ser funcionales.
- Comparación contra main: `body` y scripts inline idénticos en los cinco widgets. Los cambios se limitan a CSS/head y tests.
- Se añadieron tests para evitar el retorno de las reglas de cuadrícula obsoletas y de descargas de fuentes remotas.
- Runtime visual, sincronización de HTML Components y publicación siguen pendientes; la PR no cambia Wix Editor ni producción.


## Cierre de integración y límite Wix Editor — 2026-12-29

- PR #2152 fusionada por squash en `main`: `b9ad5770adfbc25655a2ac03de0ed4556bdcde52`.
- CI de la PR sobre el SHA final `4e607e2490354967e941bb9202535b75810eaf9d`: Backend offline quality gates SUCCESS (Layer 1, Layer 2, suite completa, pruebas P0, verificadores SDK y ESLint); Wix platform guards SUCCESS; Documentation quality SUCCESS.
- CI posterior al merge sobre el SHA exacto `b9ad5770adfbc25655a2ac03de0ed4556bdcde52`: Backend offline quality gates run `52440047515` SUCCESS; Wix platform guards run `52440047452` SUCCESS; Documentation quality run `52440047332` SUCCESS.
- Read-back Wix `GetSiteContext` posterior: sitio sigue **Published**, Editor Type **Editor** (Wix Editor clásico), Velo Enabled. La última actualización que Wix informa es 2026-12-29 02:37; no se ha modificado el Editor ni se ha publicado una nueva versión en este lote.
- La documentación oficial de Wix para [Wix Editor: Embedding a Site or a Widget](https://support.wix.com/en/article/wix-editor-embedding-a-site-or-a-widget) indica actualizar un embed seleccionándolo en el Editor, abriendo **Enter Code**, pegando el HTML y pulsando **Apply**. La búsqueda de REST API no identificó un endpoint soportado para reemplazar el código de un iframe HTML ya insertado en una página; el recurso Custom Embeds corresponde a inyecciones HEAD/BODY y no es equivalente a `#html1`.
- **Bloqueo restante:** sincronización manual de los cinco artefactos en Wix Editor clásico y comprobación visual en Preview/Runtime. No se debe declarar el objetivo visual en producción completado hasta esa verificación. No se publicó ni se alteró configuración productiva.
