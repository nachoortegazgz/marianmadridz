# Raw-source envelope v1 — implementación inicial

**Estado:** helper puro y contrato JSON Schema añadidos en rama; no integrado en Wix Runtime ni conectado a outbox/SharePoint.

## Alcance

- Construye un sobre versionado sin llamar a Wix, CMS, red, Graph ni Power Automate.
- Mantiene la referencia y los valores del `rawPayload`; no normaliza, calcula importes, recorta cadenas ni convierte estados.
- Rechaza identidad incompleta y payload ausente/no objeto.
- Genera una clave técnica determinista con componentes length-prefixed para evitar colisiones por delimitadores. No se presenta como ID nativo.
- No calcula SHA-256: el hash debe implementarse en la frontera de transporte sobre bytes definidos y verificarse mediante read-back.

## Archivos

- `src/backend/rawSource/rawEnvelope.js`
- `src/backend/schemas/raw-source-envelope-1.0.0.schema.json`
- `src/backend/tests/rawSourceEnvelope.contract.test.mjs`

## Límites deliberados

No se conectan todavía handlers de eventos, CMS writers, crons, secretos, Graph, Power Automate ni biblioteca SharePoint. Tampoco se define una política de minimización por dominio: requiere aprobación de privacidad y contratos específicos. Los esquemas por dominio y el inventario de callers siguen siendo tareas P0.

## Validación

Pruebas contractuales incluidas: preservación de tipos/null/ausente, rechazo de identidad/payload incompletos y colisión de claves. Deben ejecutarse con la suite del repositorio y CI antes de integrar.
