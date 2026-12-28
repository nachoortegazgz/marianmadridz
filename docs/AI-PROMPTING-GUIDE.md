# Guía operativa de prompts y colaboración humano–IA

**Ámbito:** desarrollo y mantenimiento de Marian Madrid  
**Stack:** Wix Editor clásico · Velo · JavaScript SDK V2 · GitHub · Microsoft 365  
**Estado:** guía operativa subordinada a `AGENTE.md`, `AI-OPERATING-CONTRACT.md`, `AGENT-EXECUTION-ALGORITHM.md` y los contratos de dominio.  
**Mantenimiento:** actualizar cuando una intervención produzca una lección generalizable; no copiar aquí snapshots de estado ni evidencias históricas.

## 1. Propósito y principio rector

El objetivo de un prompt técnico no es obtener código rápidamente, sino dirigir una resolución completa, segura y demostrable. El resultado depende de cinco factores:

1. Instrucciones precisas y sin contradicciones.
2. Contexto vigente recuperado de las fuentes autorizadas.
3. Resultado observable y criterios PASS/FAIL.
4. Autonomía explícita, con límites para efectos externos.
5. Pruebas y evidencias proporcionales al riesgo.

**Regla principal:** pedir resultados verificables, no actividad. «Revisa el TPV» es una intención; «traza la apertura de caja desde la identidad hasta el ledger y read-back, reproduce el fallo y corrige su causa raíz en rama» es una tarea ejecutable.

Esta guía no sustituye el algoritmo F0–F12. Lo convierte en instrucciones prácticas para formular y ejecutar encargos. El algoritmo es la única fuente del procedimiento; esta guía contiene plantillas y reglas de interacción humano–IA.

## 2. Cómo formular un encargo eficaz

Usa los siguientes bloques. En tareas pequeñas pueden expresarse en un párrafo; en tareas críticas conviene mantenerlos explícitos.

| Bloque | Qué debe indicar | Pregunta de control |
|---|---|---|
| Rol | Especialidad necesaria, sin títulos decorativos | ¿Qué criterio técnico debe aplicar? |
| Contexto | Documentos, contratos, código, SHA y entorno que debe consultar | ¿Qué fuente gobierna cada dato? |
| Objetivo | Resultado observable | ¿Qué debe existir o funcionar al terminar? |
| Alcance | Flujo, dominios y archivos incluidos/excluidos | ¿Qué no debe tocar? |
| Restricciones | Invariantes, seguridad y efectos no autorizados | ¿Qué debe preservar? |
| Procedimiento | Investigación, decisión, implementación y pruebas | ¿Cómo demostrará la causa y la solución? |
| Aceptación | Criterios PASS/FAIL y capas de evidencia | ¿Qué prueba el cierre? |
| Entrega | Diff, SHA, PR, resultados y pendientes | ¿Puede otro agente continuar sin reinterpretar? |

### Plantilla base

```text
ROL
Actúa como [especialidad relevante para el problema].

CONTEXTO
Sincroniza primero rama, HEAD/SHA, PR, issues y checks.
Lee AGENTE.md, docs/AI-CONTEXT.md, docs/STATE-NOW.md,
docs/AGENT-EXECUTION-ALGORITHM.md y el contrato del dominio.
Consulta documentación oficial vigente si afecta APIs,
permisos, configuración o normativa.

OBJETIVO
Consigue este resultado observable: [resultado concreto].

ALCANCE Y EXCLUSIONES
Incluye: [flujo/dominio].
Excluye: [sistemas o efectos que no forman parte del lote].

RESTRICCIONES
Preserva los invariantes y contratos vigentes.
No inventes estado, APIs, permisos ni resultados.
No modifiques main directamente.
No ejecutes efectos externos o productivos sin autorización
específica y gates explícitos.

PROCEDIMIENTO
Aplica F0–F12. Traza entrada, validación, autorización,
productores, consumidores, persistencia, errores,
reintentos, idempotencia y lectura posterior.
Determina causa raíz antes de editar. Elige el parche mínimo
completo y reutiliza la implementación canónica.
Implementa en rama aislada y ejecuta las pruebas pertinentes.

ACEPTACIÓN
[Lista de criterios PASS/FAIL verificables].
Distingue código inspeccionado, pruebas offline, CI,
Runtime Wix, tenant, E2E/read-back y despliegue.
Marca NOT RUN o BLOCKED lo que no se haya ejecutado.

ENTREGA
Resume causa raíz y certeza, archivos/diff, pruebas con
comandos y resultados, SHA, PR, riesgos, bloqueos y
siguiente acción. No declares completado lo no demostrado.
```

## 3. Tres modos de trabajo

### A. Investigación y diagnóstico — sin modificar código

Úsalo cuando el fallo, la causa o el alcance todavía no estén claros.

```text
Investiga [flujo/defecto] sin modificar archivos.

1. Sincroniza el estado actual y lee el contrato vigente.
2. Traza el flujo completo desde la entrada hasta la persistencia
   y sus consumidores.
3. Inspecciona código, tests, configuración y permisos relevantes.
4. Reproduce el defecto cuando sea posible.
5. Identifica causa raíz, evidencia y grado de certeza.
6. Separa hechos verificados, hipótesis y deuda preexistente.
7. Señala regresiones potenciales y pruebas ausentes.

Entrega hallazgos priorizados, archivos/símbolos afectados,
alternativas viables (máximo tres) y parche mínimo recomendado.
No presentes hipótesis como hechos.
```

### B. Implementación y resolución

Úsalo cuando el hallazgo y el resultado esperado estén delimitados.

```text
Implementa [hallazgo/ID] conforme al contrato vigente.

Trabaja en una rama aislada desde la base actual.
Corrige la causa raíz; no ocultes síntomas ni debilites tests.
Reutiliza servicios, writers, readers, permisos y reglas
canónicas. No introduzcas duplicidades o infraestructura paralela.
Añade/ajusta pruebas que reproduzcan el defecto y cubran
casos positivos, negativos, límites, duplicados y recuperación
según el riesgo.
Ejecuta los gates reales del repositorio y revisa el diff completo.
Actualiza documentación canónica si cambia el contrato o el
procedimiento. Prepara PR y ejecuta el merge automáticamente cuando el SHA final esté probado, los checks requeridos estén SUCCESS, la rama esté actualizada con `main` y GitHub indique `mergeable_state=clean`; no solicites validación humana adicional. Esta autorización no incluye publicar ni desplegar.
Entrega SHA, PR, archivos, comandos, resultados y pendientes.
```

### C. Auditoría y aceptación

Úsalo para verificar un cambio existente o decidir si un flujo está terminado.

```text
Audita [cambio/flujo] sobre el SHA exacto [SHA o HEAD actual].

Comprueba requisito y contrato, diff, productores/consumidores,
validación, autorización, persistencia, errores, idempotencia,
reintentos, seguridad, pruebas, regresiones y documentación.
Verifica cada criterio por la capa que corresponda:
- Código: inspección estática.
- Offline: pruebas ejecutadas localmente.
- CI: checks del SHA exacto.
- Runtime: ejecución Wix identificada.
- Tenant: configuración/permisos leídos en el entorno real.
- E2E: recorrido y read-back correlacionados.
- Despliegue: revisión activa confirmada.

Clasifica cada criterio PASS / FAIL / NOT RUN / BLOCKED
e incluye evidencia y alcance. No extrapoles un nivel a otro.
Emite dictamen de aceptación y bloqueos restantes.
```

Para cambios pequeños y de bajo riesgo se pueden combinar diagnóstico, implementación y auditoría en una sola intervención. Para reservas, TPV/caja, permisos, integridad financiera, fiscalidad o integraciones externas, separa las fases cuando la incertidumbre o el impacto lo aconsejen.

## 4. Directrices que reducen errores y trabajo improductivo

| Patrón ineficaz | Corrección operativa |
|---|---|
| «Haz una auditoría completa» sin objetivo | Dividir por dominio y flujo; fijar entregable y criterio de cierre. |
| Repetir todo el contexto en cada prompt | Referenciar la entrada documental y pedir que se sincronice. |
| Prompt largo con decisiones históricas mezcladas | Mantener una fuente vigente y mover historia a archivos de auditoría. |
| Pedir código antes de entender el fallo | Diagnosticar y localizar la primera ruptura antes del parche. |
| Corregir solo el archivo que muestra el error | Seguir productores, consumidores, persistencia y configuración. |
| Aceptar «funciona» o «tests pasan» sin detalle | Exigir SHA, comando/run, entorno, salida y alcance. |
| Confundir CI con Runtime o publicación | Informar cada capa por separado; no inferir aceptación superior. |
| Añadir un nuevo servicio/colección/writer para cada fallo | Buscar primero la solución canónica y corregirla. |
| Reintentar una operación con resultado incierto | Consultar estado, correlación e idempotencia antes de repetir. |
| Dar autonomía sin límites | Autorizar explícitamente el tipo de efecto y el entorno. |
| Paralelizar cambios sobre los mismos contratos | Paralelizar solo investigaciones independientes; serializar escrituras. |
| Cerrar tras generar documentación o abrir una PR | Verificar criterios, checks del SHA y aceptación pendiente. |

Antes de añadir una abstracción, comprobar si ya existe un componente que pueda corregirse o reutilizarse. El cambio mínimo no es necesariamente el de menos líneas: es el de menor complejidad que satisface íntegramente el contrato.

## 5. Investigación, comparación y economía del prompt

El prompt debe delegar el método al algoritmo canónico, no volver a escribirlo. Repetir instrucciones extensas en cada encargo aumenta el riesgo de contradicción y consume contexto sin aportar control nuevo.

Reglas prácticas:
1. Dar un objetivo, resultado observable, alcance y exclusiones; referenciar los contratos por ruta.
2. Pedir sincronización de SHA/PR/checks y recuperación progresiva del contexto, no una lectura indiscriminada del repositorio.
3. Exigir investigación de fuentes primarias y trazado de productores/consumidores antes de editar.
4. Pedir comparación de hasta tres alternativas viables y selección justificada. No fabricar opciones si la solución canónica es evidente.
5. Elegir por cumplimiento, seguridad, fiabilidad, simplicidad, compatibilidad y coste total de ciclo; no por menor número de tokens o líneas.
6. Separar hechos, hipótesis y evidencia. Solicitar una pregunta solo cuando falte una decisión imprescindible del propietario.
7. Definir criterios de aceptación y evidencia antes de autorizar implementación.
8. Exigir un cierre compacto: cambios, SHA/PR, pruebas reales, capas no ejecutadas, bloqueos y siguiente acción. El detalle se conserva en PR/documentación canónica.

**Prompt corto recomendado para tareas delimitadas:**

```text
Ejecuta [objetivo observable] en Marian Madrid conforme a AGENTE.md
y docs/AGENT-EXECUTION-ALGORITHM.md (F0–F12).

Sincroniza primero el SHA, rama, PR y checks. Recupera contexto bajo
demanda y consulta el contrato del dominio. Investiga el flujo completo
y las fuentes oficiales que correspondan; distingue hechos e hipótesis.
Compara las alternativas viables (máximo tres) y elige la que cumpla
mejor el contrato con menor coste total y riesgo residual.

Implementa en rama aislada solo si está dentro del alcance autorizado.
No modifiques main ni ejecutes efectos externos sin gate/autorización.
Prueba por capas, revisa diff y regresiones, y demuestra read-back/E2E
cuando el criterio lo exija. No debilites tests ni conviertas NOT RUN
en PASS.

Entrega causa raíz/certeza, decisión y motivo, archivos/diff, SHA/PR,
comandos y resultados, capas no verificadas, bloqueos y siguiente paso.
```

Para tareas críticas, ampliar la plantilla base con identidades, permisos, datos, concurrencia, idempotencia, efectos externos, rollback y matriz de aceptación. No volver a copiar el algoritmo entero en el prompt.

## 6. Reglas de prompting específicas de Marian Madrid

Estas reglas son restricciones del proyecto, no sugerencias intercambiables:

- Wix Editor clásico, Velo y JavaScript SDK V2. No trasladar patrones de Wix Studio, frameworks o APIs legacy por analogía.
- Consultar el contrato técnico y la documentación oficial vigente antes de cambiar APIs, permisos o configuración.
- Wix Apps gobierna sus dominios nativos. Wix CMS y los servicios propios gobiernan únicamente las entidades propias según contrato. GitHub acredita código versionado, no sincronización con Wix Editor.
- Reservas duales: F1 visible, comercializable y pagada; F2 auxiliar, no reservable por clientes, creada por backend tras F1, mismo recurso e inicio exacto `F1.end + exposiciónDuracion`. Coordinar como saga; no asumir atomicidad entre sistemas.
- TPV: separar venta, pedido, pago confirmado, movimiento de caja, devolución, factura, asiento y cierre. Dinero en unidades menores enteras. `tpvCierres.web.js` es el único responsable del cierre Z; `HistoricoCierresZ` es histórico de solo lectura; ante discrepancia prevalece el segundo recuento.
- Acceso TPV: roles Wix `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`. No duplicar controles de autorización ni confiar en frontend o datos aportados por el navegador.
- Caja: apertura de referencia 300 EUR conforme al contrato TPV vigente; no inferir que la caja esté inicializada o abierta por la existencia del valor de referencia.
- Veri*Factu fuera del MVP; solo `TEST_EXTERNAL`. Producción fiscal bloqueada.
- SharePoint/Microsoft 365 es custodia documental/evidencial, no autoridad transaccional. Wix/Graph es writer operativo según contrato; Power Automate se limita a alertas y conciliación. No crear bibliotecas QA paralelas.
- No activar cobros/capturas reales, notificaciones, automatizaciones, jobs, writers externos, remisiones AEAT, publicaciones, cambios de permisos o escrituras productivas sin autorización específica y gates explícitos.
- Las pruebas controladas deben utilizar datos identificados como `PRUEBA`, compartir la lógica de dominio y poder resetearse conforme al contrato. No deducir que un registro es de prueba por fecha o heurísticas.

## 7. Evidencia y lenguaje de aceptación

Usa etiquetas precisas y no intercambiables:

| Etiqueta | Qué demuestra |
|---|---|
| VERIFICADO EN CÓDIGO | El contenido existe en el SHA inspeccionado. |
| EJECUTADO OFFLINE | El comando/prueba se ejecutó en entorno local y se observó su resultado. |
| CI | El check terminó sobre un SHA concreto. |
| WIX RUNTIME | Se ejecutó la operación indicada en Wix Runtime; detallar entorno e identidad. |
| TENANT | Se leyó la configuración, permiso o dato efectivo del tenant; indicar alcance y momento. |
| E2E / READ-BACK | Se siguió el flujo completo y se leyó posteriormente el estado persistido, con correlación. |
| DESPLEGADO | La versión activa se verificó en el destino. |
| NOT RUN | No se ejecutó. |
| BLOCKED | No pudo ejecutarse; indicar causa y evidencia del bloqueo. |
| FAIL | Se ejecutó y no cumplió el criterio. |

Un resultado PASS debe incluir: criterio, evidencia, SHA o identificador de ejecución, entorno, comando/operación y alcance. «CI verde» no demuestra Runtime; «Runtime ejecutado» no demuestra read-back; una lectura de tenant no demuestra que la aplicación esté desplegada; una PR abierta no es una integración.

## 8. Dirección humana y autonomía del agente

El propietario define objetivos, requisitos, prioridad, alcance, aceptación de negocio y autorizaciones. El agente investiga, compara alternativas, implementa, prueba, documenta y presenta evidencia.

**Autonomía ordinaria:** lecturas, auditorías, investigación, pruebas offline, cambios reversibles en rama, documentación y preparación de PR.

**Merge:** autorizado permanentemente tras pruebas y checks SUCCESS del SHA final, rama actualizada con `main` y `mergeable_state=clean`; fusionar sin pedir aprobación adicional. **Autorización específica independiente:** publicación/despliegue, cambios de permisos o secretos, operaciones sobre datos productivos, escrituras CMS/SharePoint destructivas, cobros, notificaciones, activación de automatizaciones/jobs/writers y remisiones AEAT.

Una autorización genérica para desarrollar no autoriza automáticamente efectos externos. Si una acción está bloqueada, documenta causa y alternativa segura y continúa las tareas independientes.

## 9. Herramientas y coordinación

- **ChatGPT:** dirección, análisis crítico, especificación, revisión de decisiones y formación.
- **OpenCode/agente de código:** ejecución técnica sobre el repositorio y pruebas, siguiendo los contratos.
- **GitHub:** código versionado, ramas, PR, issues, historial y CI.
- **Wix:** autoridad de aplicaciones nativas, CMS propio y ejecución Runtime.
- **Microsoft 365:** custodia documental y evidencias conforme a arquitectura.
- **Power Automate:** alertas y conciliación; no sustituye writers operativos.

No permitir que dos agentes escriban simultáneamente los mismos archivos o contratos. Si se delegan tareas, asignar rutas y entregables separados, fijar SHA base y exigir integración/revisión del conjunto.

## 10. Criterios de calidad del prompt y autocorrección

Antes de ejecutar, el agente debe comprobar:

1. ¿El objetivo puede observarse y verificarse?
2. ¿La fuente de verdad y los documentos rectores están identificados?
3. ¿El alcance y las exclusiones son claros?
4. ¿Se han preservado los invariantes de negocio y seguridad?
5. ¿Se conoce qué acciones están autorizadas y cuáles requieren gate?
6. ¿Se ha trazado el flujo más allá del archivo donde aparece el error?
7. ¿Las pruebas propuestas pueden demostrar el criterio sin ocultar fallos?
8. ¿La entrega permitirá continuar desde el SHA exacto?

Si alguna respuesta es negativa, corregir el encargo con información verificable antes de modificar código. Preguntar al propietario solo cuando una decisión imprescindible de negocio o autorización no pueda obtenerse de las fuentes existentes.

Al finalizar, comparar resultado y objetivo. Si el trabajo no produjo el resultado esperado, registrar qué instrucción/contexto/prueba falló, ajustar el siguiente lote y no repetir el mismo procedimiento sin una hipótesis nueva.

## 11. Cómo mantener esta guía

- Esta guía contiene método reusable, no estado actual, SHA operativo, inventario de PR ni diagnóstico vivo.
- El estado vigente se consulta exclusivamente en [STATE-NOW](STATE-NOW.md); la entrada documental está en [AI-CONTEXT](AI-CONTEXT.md).
- Las decisiones y reglas rectoras permanecen en [AGENTE](../AGENTE.md), [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md), [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md) y contratos de dominio.
- Añadir aprendizajes solo cuando sean generalizables, verificables y no dupliquen una regla existente.
- Si una regla queda superada, actualizar esta guía y enlazar la fuente vigente; no acumular instrucciones incompatibles.
- No declarar que una recomendación procede de métricas comparativas de modelos salvo que exista un experimento reproducible. Las lecciones de esta guía son principios operativos y aprendizajes cualitativos, no estadísticas de rendimiento.

## 12. Referencias internas

- [AGENTE](../AGENTE.md)
- [AI-CONTEXT](AI-CONTEXT.md)
- [STATE-NOW](STATE-NOW.md)
- [Algoritmo F0–F12](AGENT-EXECUTION-ALGORITHM.md)
- [Contrato operativo IA](AI-OPERATING-CONTRACT.md)
- [Contrato técnico Wix](WIX-DEVELOPMENT-CONTRACT.md)
- [Índice documental](INDEX.md)
