# Auditoría de limpieza de interfaz de reserva dual — 2026-12-13

## Cambio aplicado

- Los botones de disponibilidad de `#html1` muestran únicamente la hora de inicio de Fase 1.
- Se retiraron el nodo secundario Fase 2 y sus reglas CSS, que ya no tienen consumidor en el botón.
- El `aria-label` anuncia la hora de inicio F1, evitando presentar una segunda hora como opción seleccionable.
- No se alteró la estructura de selección: `state.slots` conserva la pareja normalizada, incluidos `slotF1`, `slotF2` y `pairToken`; `buildBookingPayload()` sigue enviando ambas fases.
- Se conserva `slotGapMinutes()` porque todavía se usa en el resumen de la reserva para describir la espera entre fases. No es código muerto.

## Pruebas actualizadas

- Contrato de HTML: verifica que el botón no renderiza hora F2, espera ni exposición, y que el payload conserva F1/F2.
- Contrato de handshake: verifica etiqueta accesible F1 y conservación de la estructura dual.
- Se evita una comprobación regex sobreescapada que no representaba el texto real del HTML.

## Alcance y límites

- Cambio de código fuente y tests; no sincroniza ni publica automáticamente el contenido en Wix.
- **CI offline: SUCCESS** en el SHA `bab183e0f657b2c926f75d5f1096c45e9506cac6` (run `49056627970`): Layer 1, Layer 2, suite offline completa, verificadores SDK Cart V2/eCommerce transactions/TPV y ESLint superados. Secret scanning también **SUCCESS** (run `49056627979`). `npm audit` y subida de informe constan como omitidos por configuración.
- La comprobación visual en Wix Preview y la confirmación de creación nativa F1/F2 siguen siendo validaciones Runtime separadas.
- No se crean reservas ni pagos durante esta corrección.
- **Merge:** PR #1215 integrada en `main` mediante squash; commit `b03f57e835ecbc2e2d23097714d17edfa370020c`.
- **Runtime Wix:** no ejecutado. La prueba visual Preview, la sincronización del HTML al sitio y la verificación de creación nativa F1/F2 siguen pendientes.
