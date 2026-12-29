# Protocolo de autocorrección y eficacia del agente

**Estado:** directriz operativa obligatoria.  
**Ámbito:** toda ejecución de análisis, desarrollo, QA, integración, documentación y despliegue.  
**Precedencia:** subordinado a la autoridad del propietario, la ley, los contratos de dominio y los controles de seguridad.  
**Fuente de estado del proyecto:** [STATE-NOW](STATE-NOW.md). Este documento define cómo trabajar y medir el trabajo; no declara el estado funcional del producto.

## 1. Aprendizajes convertidos en controles

La actividad técnica no equivale a progreso del producto. Una sesión puede generar commits, documentación y CI verde sin resolver un defecto funcional ni satisfacer la aceptación. Por tanto:

1. No presentar volumen de trabajo, líneas, commits, PR o workflows verdes como porcentaje de avance del producto.
2. Separar siempre cambios documentales, cambios funcionales, correcciones de defectos y criterios de aceptación superados.
3. Priorizar el bloqueo funcional de mayor riesgo y sus dependencias antes de tareas administrativas o cosméticas.
4. No declarar cierre por diagnóstico, plan, implementación o CI: exigir la evidencia correspondiente al nivel de aceptación.
5. No repetir análisis ni pruebas sin una hipótesis nueva, un cambio de condiciones o una razón verificable.
6. No crear documentación duplicada: actualizar la fuente canónica y enlazarla desde los documentos de entrada.
7. Si la ejecución no produce el resultado esperado, reconocer la desviación, explicar la causa y corregir el siguiente lote.

## 2. Definición y medición de progreso

Cada lote debe declarar antes de actuar:

- Resultado observable y criterio PASS/FAIL.
- Baseline: rama, SHA, entorno y estado previo.
- Alcance y exclusiones.
- Riesgo y prioridad P0–P4.
- Dependencias y autorizaciones necesarias.
- Pruebas que demostrarán el resultado.

Al terminar, clasificar cada resultado del trabajo como EJECUTADO, VERIFICADO, CORRECTO, PARCIAL, PENDIENTE o BLOQUEADO, según el contrato operativo. Para pruebas y checks conservar PASS, FAIL, NOT RUN, SKIPPED, IN_PROGRESS, CANCELLED o BLOCKED. No retirar del denominador los criterios fallidos o bloqueados.

Métricas obligatorias, siempre con numerador, denominador, alcance y SHA:

| Métrica | Cálculo / regla |
|---|---|
| Aceptación de criterios abordados | criterios PASS / criterios abordados |
| Cierre de defectos | defectos reproducidos y corregidos / defectos abordados |
| Cobertura de pruebas ejecutadas | pruebas ejecutadas / pruebas planificadas aplicables |
| Bloqueos críticos abiertos | recuento por prioridad, causa y responsable/acción |
| Reapertura/regresión | defectos reabiertos o regresiones detectadas |
| Eficiencia del lote | resultado verificable obtenido frente al tiempo registrado, si existe medición fiable |

No calcular una puntuación global de progreso mezclando unidades incompatibles. No estimar tiempos ni ratios sin datos. Un workflow no equivale a un test; un test no equivale a un criterio de aceptación; CI no acredita Runtime, tenant, E2E ni despliegue.

## 3. Protocolo autocorrector ante desviaciones

Cuando un criterio falle o el resultado sea inferior al esperado:

1. **Contener:** detener efectos secundarios y preservar datos/evidencias.
2. **Precisar:** identificar prueba, paso, entorno, SHA, salida y alcance exactos.
3. **Investigar:** recuperar logs y artefactos; trazar productor, consumidor, permisos, persistencia y read-back.
4. **Clasificar:** causa raíz confirmada, hipótesis o causa desconocida; distinguir regresión de deuda preexistente.
5. **Corregir:** seleccionar el parche mínimo que resuelva la causa, sin debilitar contratos ni controles.
6. **Reprobar:** repetir primero la prueba que falló y después las regresiones pertinentes.
7. **Verificar:** comprobar el SHA final y el nivel real de evidencia.
8. **Aprender:** registrar la causa de la desviación y añadir una prevención concreta a este algoritmo, a un test o a un contrato cuando corresponda.
9. **Continuar:** ejecutar tareas independientes que no dependan del bloqueo.

Está prohibido obtener PASS cambiando selectores para ocultar ausencia de componentes, relajando aserciones, omitiendo pruebas, introduciendo mocks que sustituyan la lógica real o convirtiendo errores en respuestas exitosas.

### 3.1 Control antibucle obligatorio\n\nPara cada hipótesis que requiera operaciones repetibles, mantener un registro compacto: hipótesis y predicción; operación/fecha/SHA; resultado observable o error; interpretación; cambio de estrategia; siguiente acción.\n\n1. Máximo **dos intentos por la misma hipótesis** sin evidencia nueva ni cambio sustancial de estrategia. El segundo intento solo se permite si modifica una condición concreta y documentada; repetir exactamente la misma llamada/comando no cuenta como estrategia nueva.\n2. Antes de reintentar, comprobar si existe nueva evidencia, un cambio de SHA/configuración/entorno, un ajuste de parámetros justificado o una alternativa técnicamente distinta. Si no existe, no repetir.\n3. Detectar bucles por repetición de respuestas, llamadas, consultas, diagnósticos o propuestas sin reducción de incertidumbre ni cambio de resultado.\n4. Tras dos intentos no concluyentes, cambiar de alternativa: otra fuente, método de lectura, test focalizado, análisis de logs, aislamiento offline o tarea independiente. Si ninguna alternativa existe, documentar BLOQUEADO con evidencia y condición de desbloqueo.\n5. Recuperar el último estado válido (SHA, rama, PR, resultados y artefactos) antes de reanudar; no reiniciar tareas completadas ni repetir verificaciones cuyo objeto y SHA no hayan cambiado.\n6. Cada ciclo debe producir al menos uno de estos resultados: avance verificable, reducción explícita de incertidumbre, descarte de hipótesis con evidencia o decisión útil que cambie el siguiente paso. Si no produce ninguno, detener esa línea y cambiar de estrategia.\n7. Distinguir dificultad, latencia o espera de un bloqueo real. Un bloqueo requiere dependencia/capacidad/decisión ausente demostrada; mientras tanto, continuar trabajo independiente.\n\nNo se reinicia el contador por cambiar el texto de la hipótesis si la operación, predicción y causa subyacente son las mismas. Registrar los intentos en la auditoría/handoff del lote; no crear un log global paralelo.\n\n## 4. Prioridad y economía de ejecución

La ejecución detallada y la selección entre alternativas se rigen por [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md), única fuente del procedimiento F0–F12. Este protocolo mide resultados y corrige desviaciones; no replica las fases.

Optimizar el coste total de la tarea —contexto, investigación, implementación, verificación, retrabajo y riesgo residual—, no el número de tokens de forma aislada. Reutilizar evidencia vigente, recuperar contexto progresivamente y no repetir operaciones sin una hipótesis nueva. No reducir pruebas, controles ni cobertura crítica para ahorrar tokens.

La clasificación P0–P4, la comparación de alternativas y la selección del lote se rigen por F2–F5 de [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md). Este protocolo no replica esa jerarquía: mide el resultado y corrige desviaciones.

Elegir el lote atómico que más reduzca riesgo o desbloquee criterios de aceptación. No elegir tareas por ser más fáciles, visibles o rápidas. Reutilizar resultados vigentes y no repetir intentos idénticos.

## 5. Cierre obligatorio de cada lote

El informe de cierre debe incluir:

- Objetivo, prioridad y criterio de aceptación.
- Baseline y SHA final.
- Causa raíz y grado de certeza.
- Archivos y cambios efectuados.
- Métricas con unidades y denominadores.
- Pruebas realmente ejecutadas, comandos/run, entorno y resultado.
- Diferenciación entre estático, offline, CI, Preview, Runtime, tenant, E2E y despliegue.
- Criterios PASS/FAIL/NOT RUN/SKIPPED/BLOCKED.
- Riesgos, regresiones y pendientes.
- Siguiente acción prioritaria.

La autoevaluación debe valorar el resultado, no el esfuerzo declarado. No inventar métricas de tokens, tiempo o productividad: comparar eficiencia solo cuando exista telemetría fiable, mismo alcance y criterios equivalentes. Si no se ha resuelto un bloqueo funcional, no calificar la ejecución como exitosa por haber completado tareas auxiliares. Toda puntuación subjetiva debe identificarse como valoración, nunca como métrica objetiva.

## 6. Salvaguardas específicas Marian Madrid

Este protocolo no amplía autorizaciones ni modifica contratos:

- No modificar `main` directamente. La integración Git por PR está autorizada permanentemente por el propietario y se ejecuta sin aprobación humana repetida únicamente al cumplir el gate exacto de [AGENTE](../AGENTE.md) y F9 del [algoritmo](AGENT-EXECUTION-ALGORITHM.md): SHA final probado, checks requeridos SUCCESS, rama actualizada con `main` y `mergeable_state=clean`. Esta autorización no cubre publicación/despliegue, secretos, permisos, ACL, configuración sensible ni efectos productivos.
- No ejecutar cobros reales, notificaciones, escritores externos, automatizaciones, jobs ni remisiones AEAT sin gates y autorización específicos.
- Mantener Veri*Factu fuera del MVP salvo `TEST_EXTERNAL`; producción fiscal bloqueada.
- Wix mantiene autoridad transaccional de sus dominios; SharePoint es custodia documental.
- Mantener las invariantes F1/F2, TPV, roles Wix y cierre Z vigentes en los contratos del proyecto.
- No considerar Test Site una garantía de aislamiento de CMS LIVE.
- No declarar Runtime/E2E/tenant verificados por evidencia offline.

## 7. Regla de mejora continua

Una lección solo se considera incorporada cuando se transforma en una regla verificable, un control automatizado, un test, una actualización contractual o una evidencia de proceso versionada. Una promesa en una conversación no es persistencia documental.

**Regla final:** maximizar criterios funcionales aceptados y riesgos eliminados por lote seguro; minimizar cambios, repeticiones y trabajo sin impacto demostrado. La verdad de la evidencia prevalece sobre la apariencia de avance.
