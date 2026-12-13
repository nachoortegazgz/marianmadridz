# Limpieza de deuda residual: modales, código sin consumidores y duplicidades

Fecha: 2026-12-13  
PR de trabajo: #1311  
Rama de trabajo: `refactor/seven-pass-quality-20261213`

## Alcance

Ronda acotada a los tres puntos recomendados: sinks HTML residuales de modales TPV, helpers sin consumidores demostrables y duplicidad de utilidades fiscales. No se modifican contratos de dominio, DTOs, colecciones, ledgers, APIs públicas, datos históricos ni integraciones externas.

## 1. Modales TPV: sinks eliminados

En `#htmlTPV.txt` se encontraron seis asignaciones residuales a `innerHTML`: render inicial de modal, justificante de venta, ticket de apertura, mensaje de apertura pendiente, justificante de devolución y cierre Z.

- Se sustituyen por `setModalBody()` y `renderModalMarkup()`.
- El renderer tokeniza el markup propio de la UI y construye el árbol con `document.createElement`, `createTextNode` y `replaceChildren`.
- Allowlist explícita de tags y atributos; se rechazan atributos de evento, `src`, `href` y tags no permitidos.
- Los textos dinámicos siguen pasando por el escape existente antes de construir el markup. La representación final se inserta como nodos de texto, no se interpreta como HTML del navegador.
- No se usa `DOMParser`, `template.innerHTML`, `insertAdjacentHTML` ni `outerHTML`.
- La regresión contractual comprueba la ausencia de sinks de parsing HTML en el widget y el uso del renderer allowlisted.

El alcance verificado es `#htmlTPV.txt`; el smoke runtime Wix no se ejecutó en esta ronda.

## 2. Código sin consumidores

- Eliminada `_getSessionDayKey` de `src/backend/cajas.web.js`: helper privado sin referencias/callers en el archivo ni resultados de búsqueda en el repositorio.
- No se han eliminado funciones exportadas ni WebMethods basándose solo en su falta de llamadas internas. Las referencias externas del grafo Velo/Editor no pueden inferirse con seguridad desde el código local.
- Revisión textual de funciones locales en `#htmlTPV.txt`: 72 declaraciones, sin declaraciones duplicadas ni funciones privadas de uso cero en el script.

## 3. Duplicidad fiscal

La implementación de `_formatAEATDate` era idéntica en `cajas.web.js` y `fiscalHashPayload.js`; `eventLog.js` mantenía una copia privada sin consumidores. Se elimina esa copia muerta y se centraliza la función usada por los dos consumidores reales en `src/backend/fiscalDateUtils.js` como `formatAEATDate`. Se conserva el comportamiento: formato `YYYY-MM-DD` a `DD-MM-YYYY`, y retorno del texto recortado cuando no coincide con el patrón ISO histórico.

Se añade `fiscalDateUtils.contract.test.mjs` al runner Layer 2 para probar formato, fallback y uso común por los dos consumidores reales.

## 4. Validación

- Comprobación estática posterior: cero asignaciones `.innerHTML =`, `.outerHTML =`, `insertAdjacentHTML` o uso de `DOMParser` en `#htmlTPV.txt`.
- Comprobación estática de helpers TPV: sin funciones locales no referenciadas y sin declaraciones duplicadas.
- CI final sobre HEAD final rebased `bd715bf435c722b2943272176517153404254567` (run 49158150551): Layer 1 **53 suites / 693 tests / 0 fallos**; Layer 2 **34 suites / 432 tests / 0 fallos**; suite offline **160 suites / 1.460 tests / 0 fallos**.
- Tests P0 modificados: PASS; Wix eCommerce Cart SDK, Transactions SDK y TPV SDK: PASS; ESLint y npx ESLint: PASS.
- Secret scanning/Gitleaks sobre historia lineal: PASS. Documentation quality: PASS.
- Auditoría npm: omitida por configuración del workflow; no se presenta como ejecutada.
- Las ejecuciones anteriores detectaron y permitieron corregir una llamada modal sin cierre, aserciones de fuente desactualizadas y una prueba demasiado amplia que confundía `_formatAEATDateTimeMadrid` con la copia muerta `_formatAEATDate`. El HEAD final supera todos los gates ejecutados.

## 5. Límites

- No se ejecutó Wix Preview/Runtime ni operaciones CMS, caja, reservas o pagos reales.
- No se modificó SharePoint, Microsoft Graph, Power Automate ni AEAT.
- No se eliminan helpers de módulos públicos ni código legado adicional sin evidencia de ausencia de consumidores.
- Producción e histórico permanecen intactos.
