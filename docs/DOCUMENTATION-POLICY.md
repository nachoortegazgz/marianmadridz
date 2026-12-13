# Política de documentación — Marian Madrid

**Propósito:** mantener documentación breve, didáctica, verificable y navegable, sin perder evidencia histórica. Esta política gobierna la documentación del repositorio; no sustituye contratos técnicos, normativa ni autorizaciones del propietario.

## 1. Jerarquía y fuente única

| Necesidad | Fuente canónica |
|---|---|
| Entrada y reglas para agentes | [AGENTE.md](../AGENTE.md) |
| Contexto IA compacto | [AI-CONTEXT](AI-CONTEXT.md) |
| Estado operativo vivo y bloqueos | [STATE-NOW](STATE-NOW.md) |
| Directrices de ejecución | [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) |
| Arquitectura e invariantes | [PROJECT-CANON](PROJECT-CANON.md) |
| Pruebas y efectos externos | [QA-TESTING-POLICY](QA-TESTING-POLICY.md) |
| Criterios GO/NO-GO | [RELEASE-READINESS](RELEASE-READINESS.md) |
| Índice por materia | [INDEX](INDEX.md) |
| Decisiones | ADR correspondiente |
| Ejecución concreta | Auditoría/runbook fechado y enlazado desde la fuente rectora |

Cada hecho mutable debe tener un único hogar. Otros documentos lo resumen en una frase y enlazan a la fuente; no copian inventarios, métricas, listas de tareas ni snapshots.

## 2. Modelo didáctico

Escribir para que una persona nueva entienda primero el propósito y después el procedimiento:

1. **Qué es:** propósito y alcance en lenguaje directo.
2. **Por qué existe:** riesgo, requisito o decisión que lo justifica.
3. **Cómo funciona:** actores, entradas, pasos, salidas y límites.
4. **Cómo comprobarlo:** comando/procedimiento, resultado esperado y evidencia.
5. **Qué falta:** bloqueos, responsable/condición de salida y siguiente acción.

Definir acrónimos en su primera aparición. Preferir tablas solo para comparar campos/estados; usar listas breves para secuencias. Evitar párrafos extensos, jerga no explicada, duplicación y promesas vagas.

## 3. Evidencia y certeza

Etiquetar afirmaciones operativas como:
- **Verificado en código:** indicar SHA, archivo y símbolo.
- **Ejecutado offline/CI:** indicar run, SHA, comando/suite y resultado real.
- **Ejecutado en Wix Runtime / SharePoint / Power Platform:** indicar entorno, identidad/alcance no sensible, operación y read-back verificable.
- **Confirmado por el propietario:** identificarlo como confirmación, no como read-back técnico.
- **Diseñado/propuesto:** describe una solución no implementada.
- **No comprobado / bloqueado:** explicar qué evidencia falta.

No convertir existencia de un archivo, workflow, conexión o secreto por nombre en prueba de ejecución, permiso efectivo o despliegue. Los resultados caducan: volver a comprobarlos antes de usarlos para una decisión.

## 4. Estado y fechas

- `STATE-NOW.md` es el único estado vivo. Debe comenzar con fecha/corte, SHA de referencia y dictamen, y contener solo situación actual, evidencias vigentes, bloqueos y próximas acciones.
- Mover informes extensos y snapshots cerrados a `docs/audits/` o `docs/archive/`; enlazarlos desde el estado si siguen siendo relevantes.
- No anexar indefinidamente bloques históricos al estado vivo.
- Fechar auditorías con ISO `YYYY-MM-DD`; incluir hora/zona cuando importe.
- No copiar un SHA o resultado de CI antiguo como si fuera el HEAD actual.

## 5. Cambios y limpieza

Antes de editar:
1. Inventariar rutas, enlaces entrantes/salientes y documentos similares.
2. Leer el documento completo y contrastarlo con código, tests, ADR y evidencia reciente.
3. Clasificar: vigente, parcialmente vigente, histórico, duplicado, contradictorio o no verificable.
4. Elegir tratamiento: conservar, corregir, consolidar, convertir en puntero, archivar o retirar.
5. No eliminar evidencia de decisiones, seguridad, auditoría, fiscalidad o integridad. Preferir archivo con manifiesto y enlaces corregidos.
6. No borrar archivos solo por antigüedad, nombre, tamaño o similitud semántica.

Un documento supersedido debe indicarlo al inicio, enlazar la fuente vigente y conservar el antecedente cuando tenga valor probatorio. No mantener dos instrucciones activas incompatibles.

## 6. Revisión profunda y calidad

Para cada lote documental:
- comprobar enlaces relativos y rutas reales;
- detectar afirmaciones duplicadas y fuentes de estado múltiples;
- comparar nombres de flujos, colecciones, flags, rutas y comandos con código/configuración;
- revisar contradicciones temporales y decisiones posteriores;
- verificar que las pruebas descritas existen y que el procedimiento no introduce efectos no autorizados;
- revisar privacidad, secretos, PII y datos de tenant;
- inspeccionar el diff completo y la lista de archivos;
- registrar límites de la revisión y pendientes.

No afirmar que se ejecutó un validador de enlaces, test o comando si no se ejecutó. Si no hay herramienta disponible, realizar revisión manual y etiquetarla.

## 7. Estructura recomendada

- Raíz: README, AGENTE y punteros de compatibilidad estrictamente necesarios.
- `docs/`: contratos y guías activas.
- `docs/architecture/`: arquitectura y ADR.
- `docs/audits/`: evidencia de inspecciones fechadas.
- `docs/archive/`: material supersedido que conserva trazabilidad.
- `tests/`: planes y matrices ejecutables o explícitamente declaradas como planes.

## 8. Plantilla mínima de auditoría

- Fecha, alcance, SHA/entorno.
- Pregunta/objetivo.
- Fuentes inspeccionadas.
- Hallazgos clasificados por certeza.
- Cambios realizados (rutas y motivo).
- Validaciones ejecutadas y resultados.
- Efectos externos: sí/no y detalle.
- Bloqueos y siguiente paso.
- Enlaces a PR, commits, tests y fuentes canónicas.

## 9. Criterio de aceptación

La documentación queda aceptada cuando existe una ruta de entrada clara, cada hecho mutable tiene una fuente única, no quedan contradicciones activas conocidas, los enlaces críticos resuelven, las afirmaciones tienen nivel de evidencia, los documentos históricos no se confunden con instrucciones y el diff puede revisarse sin inferencias.

**Regla de conservación:** limpiar ruido no significa borrar historia. El historial Git y los documentos archivados preservan el porqué; las fuentes activas explican qué es verdad ahora.
