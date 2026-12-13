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
- La validación CI offline debe completarse en el SHA de esta rama.
- La comprobación visual en Wix Preview y la confirmación de creación nativa F1/F2 siguen siendo validaciones Runtime separadas.
- No se crean reservas ni pagos durante esta corrección.
