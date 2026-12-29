# Política documental

## Fuentes canónicas

- [STATE-NOW](STATE-NOW.md): único estado operativo, SHA, PR, checks y aceptación.
- [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md): prioridades, límites e invariantes.
- [PROJECT-CANON](PROJECT-CANON.md): arquitectura y sistemas de registro.
- Contrato de dominio: comportamiento y requisitos específicos.
- Runbook: procedimiento ejecutable.
- Código y tests: implementación en el SHA indicado.
- CI, Runtime y tenant: evidencia de lo realmente ejecutado.

## Reglas

1. Un dato tiene una sola fuente canónica. Los demás documentos enlazan esa fuente.
2. README e índices orientan; no duplican estado, contratos ni cronologías.
3. Escribir en presente y con lenguaje técnico directo. Cada instrucción indica acción, condición y resultado.
4. Cada afirmación de estado indica fecha, SHA y alcance de evidencia cuando sea relevante.
5. No copiar estados volátiles, tablas de PR, logs, handoffs ni snapshots en documentos estables.
6. Eliminar documentos marcados como retirados, supersedidos, no ejecutables o duplicados. Git conserva su historial.
7. Conservar auditorías solo si acreditan decisiones, pruebas o actuaciones no reproducidas en fuentes canónicas. Eliminar planes fallidos, inventarios caducados y cronologías redundantes.
8. No enlazar documentos retirados desde índices, README ni contratos activos.
9. Al cambiar una decisión, actualizar su fuente canónica y eliminar el material sustituido en el mismo cambio.
10. No afirmar despliegue, Runtime, permisos, sincronización ni aceptación sin evidencia directa.

## Estructura

- Raíz: README, instrucciones de agente y preparación local.
- docs: gobierno, contratos, arquitectura y procedimientos vigentes.
- docs/audits: evidencia técnica puntual que siga siendo necesaria.
- No crear carpetas de archivo para mantener documentación descartada.
