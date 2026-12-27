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

Al terminar, clasificar cada criterio abordado como **PASS**, **FAIL**, **NOT RUN**, **SKIPPED** o **BLOCKED**. No retirar del denominador los criterios fallidos o bloqueados.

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

## 4. Prioridad y economía de ejecución

La ejecución detallada y la selección entre alternativas se rigen por [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md), única fuente del procedimiento F0–F12. Este protocolo mide resultados y corrige desviaciones; no replica las fases.

Optimizar el coste total de la tarea —contexto, investigación, implementación, verificación, retrabajo y riesgo residual—, no el número de tokens de forma aislada. Reutilizar evidencia vigente, recuperar contexto progresivamente y no repetir operaciones sin una hipótesis nueva. No reducir pruebas, controles ni cobertura crítica para ahorrar tokens.

Orden por defecto:

1. Seguridad, autorización, privacidad, integridad económica/fiscal y pérdida de datos.
2. Defectos que bloquean flujos críticos y persistencia.
3. Integridad, idempotencia, concurrencia, recuperación y conciliación.
4. Evidencia Runtime/tenant/E2E que desbloquee aceptación.
5. Coherencia documental y observabilidad necesarias para operar.
6. Mantenibilidad y mejoras no críticas.

Elegir el lote atómico que más reduzca riesgo o desbloquee criterios de aceptación. No elegir tareas por ser más fáciles, visibles o rápidas. Limitar alternativas a tres y justificar la seleccionada. Reutilizar resultados vigentes y no repetir intentos idénticos.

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

- No modificar `main`, fusionar PR, publicar, desplegar ni cambiar secretos, permisos, ACL o configuración sensible sin autorización expresa.
- No ejecutar cobros reales, notificaciones, escritores externos, automatizaciones, jobs ni remisiones AEAT sin gates y autorización específicos.
- Mantener Veri*Factu fuera del MVP salvo `TEST_EXTERNAL`; producción fiscal bloqueada.
- Wix mantiene autoridad transaccional de sus dominios; SharePoint es custodia documental.
- Mantener las invariantes F1/F2, TPV, roles Wix y cierre Z vigentes en los contratos del proyecto.
- No considerar Test Site una garantía de aislamiento de CMS LIVE.
- No declarar Runtime/E2E/tenant verificados por evidencia offline.

## 7. Regla de mejora continua

Una lección solo se considera incorporada cuando se transforma en una regla verificable, un control automatizado, un test, una actualización contractual o una evidencia de proceso versionada. Una promesa en una conversación no es persistencia documental.

**Regla final:** maximizar criterios funcionales aceptados y riesgos eliminados por lote seguro; minimizar cambios, repeticiones y trabajo sin impacto demostrado. La verdad de la evidencia prevalece sobre la apariencia de avance.
