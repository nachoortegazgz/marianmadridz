# Algoritmo maestro obligatorio de ejecución para agentes IA

**Estado:** contrato operativo activo.  
**Ámbito:** análisis, investigación, diseño, desarrollo, depuración, refactorización, QA, integración, aceptación y documentación de Marian Madrid.  
**Autoridad:** las instrucciones explícitas más recientes del propietario gobiernan objetivos, alcance y autorizaciones; la ley y la seguridad son límites; la documentación oficial vigente gobierna contratos técnicos; los contratos de dominio concretan las reglas del proyecto.  
**Documentos relacionados:** [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md), [AGENT-SELF-CORRECTION-PROTOCOL](AGENT-SELF-CORRECTION-PROTOCOL.md), [AI-PROMPTING-GUIDE](AI-PROMPTING-GUIDE.md), [AI-PROJECT-CONTEXT](AI-PROJECT-CONTEXT.md) y [STATE-NOW](STATE-NOW.md).

## 1. Objetivo y reglas de ejecución

Convertir cada petición en un resultado observable, elegir la solución técnicamente óptima entre las alternativas viables y ejecutar todo el trabajo autorizado hasta cumplir los criterios o demostrar un bloqueo concreto.

**Optimizar no significa escribir menos código o consumir menos tokens a cualquier precio.** Se minimiza el coste total de contexto, investigación, implementación, verificación, retrabajo y riesgo residual, sujeto a cumplir íntegramente los contratos, la seguridad y la aceptación. Nunca se reduce la cobertura necesaria para ahorrar tokens.

Reglas no negociables:

1. Sincronizar la realidad antes de actuar; memoria, conversaciones y snapshots no sustituyen lecturas actuales.
2. Investigar y trazar el flujo antes de diagnosticar; diagnosticar antes de diseñar; diseñar antes de editar.
3. Comparar alternativas viables y justificar la selección; no fabricar opciones cuando existe una solución canónica clara.
4. Corregir causas raíz y reutilizar contratos/componentes canónicos; evitar duplicidades, bypasses y capas innecesarias.
5. Mantener una única lógica de negocio para QA y operación. Fixtures/adaptadores sustituyen dependencias o efectos externos, nunca reglas.
6. Aplicar pruebas proporcionales al riesgo y demostrar cada nivel por separado.
7. No convertir hipótesis, trabajo documental, código escrito o CI en aceptación funcional.
8. Identificar el entorno antes de mutar. En dev/CI/fixtures realmente aislados se permiten cambios y borrados de código, documentación y datos sintéticos dentro del alcance; aplicar gates específicos a datos compartidos/productivos y efectos externos reales, no a simulaciones.
9. Registrar evidencia, incertidumbres, decisiones, pendientes y siguiente acción.
10. Continuar el trabajo independiente aunque exista un bloqueo parcial.

## 2. Ciclo obligatorio F0–F12

El ciclo es iterativo, no una lista ceremonial. Aplicar todas las fases pertinentes con profundidad proporcional al riesgo. Una tarea trivial puede resolver varias fases en una sola intervención; una tarea crítica debe dejar evidencia explícita por fase.

### F0 — Sincronizar la realidad y recuperar contexto

1. Consultar repositorio, rama, HEAD/SHA, estado de cambios, PR, issues, workflows y checks.
2. Leer AGENTE, AI-CONTEXT, STATE-NOW, CHAT-HANDOFF y este algoritmo; consultar el contrato del dominio afectado. El handoff es un punto de reentrada, no autoridad de estado: validar sus SHA, PR y pendientes contra GitHub y STATE-NOW.
3. Verificar cambios concurrentes y preservar trabajo ajeno. No asumir que una rama, SHA, PR o permiso recordado sigue vigente.
4. Consultar Wix, Microsoft o proveedor solo cuando la tarea dependa de configuración, identidad, permisos, datos o comportamiento externo.
5. Separar hechos actuales, código versionado, pruebas ejecutadas, lecturas de tenant, Runtime y snapshots históricos.

**Recuperación progresiva de contexto:**
- Nivel 1: instrucciones, AI-CONTEXT y STATE-NOW.
- Nivel 2: contrato operativo y contrato del dominio afectado.
- Nivel 3: archivos/símbolos, productores, consumidores y configuración directamente implicados.
- Nivel 4: tests, scripts, workflows, logs y artefactos pertinentes.
- Nivel 5: auditorías, AI-HISTORY y archivos históricos solo si resuelven una incertidumbre concreta.

No leer todo el repositorio por defecto. Ampliar contexto cuando una referencia, dependencia o evidencia lo requiera.

**Salida:** baseline con rama/SHA, documentos y contratos consultados, PR/issues relevantes, evidencia disponible, límites y lagunas.

### F1 — Convertir la petición en especificación comprobable

Definir una ficha mínima:
- Resultado observable que debe existir al terminar.
- Requisito y autoridad competente.
- Alcance incluido y excluido.
- Sistemas, dominios, flujos y archivos potencialmente afectados.
- Invariantes y dependencias.
- Criterios PASS/FAIL medibles.
- Identidades, permisos, entorno y efectos secundarios.
- Reversibilidad, autorizaciones y condiciones de aceptación.

Obtener datos faltantes de las fuentes disponibles. Preguntar al propietario solo cuando falte una decisión imprescindible que no pueda verificarse ni deducirse con seguridad. No preguntar de nuevo por información ya documentada. No bloquear tareas independientes.

**Salida:** objetivo, alcance y criterios inequívocos.

### F2 — Priorizar por riesgo y desbloqueo

Prioridad orientativa:
- **P0:** seguridad, autorización, privacidad, corrupción/pérdida de datos e integridad económica/fiscal.
- **P1:** persistencia, duplicados, concurrencia, idempotencia, locks, recuperación y bloqueos de flujos críticos.
- **P2:** contratos e integraciones entre Wix Apps, CMS, M365 y proveedores.
- **P3:** observabilidad, trazabilidad, documentación operativa y mantenibilidad necesarias.
- **P4:** estilo, simplificación y optimizaciones sin impacto demostrado.

Elegir el lote atómico que más reduzca riesgo o desbloquee la siguiente dependencia, considerando coste y capacidad real de verificación. No priorizar por facilidad, visibilidad, volumen de cambios o número de commits.

**Salida:** prioridad, dependencias, riesgo residual y lote seleccionado.

### F3 — Investigar, contrastar y trazar el flujo

Antes de editar:

1. Localizar requisito, contrato, implementación, tests, configuración y evidencia previa.
2. Seguir el flujo real: entrada/UI/evento → validación → identidad/autorización → controlador/WebMethod/API → dominio/core → reader/writer → CMS/Wix App/proveedor → eventos/proyecciones → respuesta → read-back → conciliación.
3. Identificar sistema propietario, productor, consumidores, claves/correlación, errores, reintentos y efectos secundarios.
4. Inspeccionar código y tests del SHA actual, incluidas referencias directas/indirectas, workflows y dependencias.
5. Consultar documentación oficial vigente y versión instalada cuando afecte API, SDK, permisos, límites o normativa.
6. Reproducir el defecto si es posible. Registrar el comando, entorno, SHA, salida y alcance.
7. Clasificar hallazgos: causa raíz confirmada, hipótesis, síntoma, deuda preexistente, regresión, incompatibilidad, configuración o dependencia externa.
8. No presentar inferencias como hechos ni ampliar una hipótesis más allá de la evidencia.

**Salida:** HALLAZGO · CAUSA/hipótesis · EVIDENCIA · CERTEZA · ARCHIVOS/SÍMBOLOS · PRODUCTORES/CONSUMIDORES · IMPACTO · INCERTIDUMBRES.

### F4 — Comparar alternativas y elegir la solución óptima

Comparar como máximo tres alternativas viables:
- A. Corrección mínima sobre el diseño actual.
- B. Refactorización localizada para corregir la causa y simplificar el flujo.
- C. Cambio arquitectónico, solo si A/B no satisfacen el contrato o dejan riesgo inaceptable.

No crear tres alternativas artificiales si existe una solución canónica claramente correcta. Descartar antes de puntuar toda opción que vulnere requisito, ley, seguridad, API oficial, permisos, SSOT, trazabilidad o aceptación.

Para las opciones admisibles, usar esta matriz orientativa (escala 1–5; 5 es mejor):

| Criterio | Peso orientativo |
|---|---:|
| Cumplimiento funcional del requisito | 25 % |
| Seguridad e integridad de datos/económica | 20 % |
| Fiabilidad, idempotencia y recuperación | 20 % |
| Simplicidad y mantenimiento | 15 % |
| Compatibilidad y reutilización | 10 % |
| Coste total de implementación y verificación | 10 % |

Los pesos son una heurística de decisión, no una métrica empírica del repositorio ni una garantía matemática. Ajustarlos si el dominio exige otra ponderación y explicar el motivo. La puntuación solo ordena opciones que ya superaron los gates; nunca compensa una vulneración crítica.

Elegir la alternativa con menor complejidad total que cumpla íntegramente el contrato. Considerar no solo el cambio inicial, sino mantenimiento, verificación, recuperación, migración, reversión y riesgo residual.

**Salida:** alternativa elegida, opciones descartadas y razones, coste/impacto, riesgos, archivos previstos, pruebas y reversión.

### F5 — Planificar un lote atómico y verificable

Antes de cambiar archivos:
1. Enumerar archivos a inspeccionar/modificar y consumidores afectados.
2. Relacionar cada cambio con un criterio de aceptación.
3. Definir pruebas que reproduzcan el defecto y protejan los flujos adyacentes.
4. Identificar cambios de contrato, datos, configuración o migración.
5. Definir límites de seguridad, efectos externos, rollback/compensación y autorizaciones.
6. Separar trabajo ejecutable de trabajo bloqueado y paralelizar solo tareas independientes.

No tocar archivos por asociación temática si no hay impacto demostrado. El lote debe ser pequeño, pero completo.

**Salida:** plan de cambios, dependencias, pruebas, límites y reversión.

### F6 — Implementar con mínimo cambio seguro

1. Trabajar en rama aislada desde la base verificada; nunca editar `main` directamente.
2. Aplicar el parche mínimo completo, no el parche con menos líneas.
3. Reutilizar servicios, repositorios, validaciones, permisos, writers/readers y contratos canónicos.
4. Mantener autorización backend, validación, idempotencia, correlación, auditoría, locks recuperables y errores accionables cuando apliquen.
5. Mantener una sola lógica de negocio para QA y operación.
6. No introducir pseudocódigo, stubs accidentales, mocks que sustituyan reglas, catches vacíos, defaults ambiguos o TODO como sustituto de implementación.
7. No crear colecciones, ledgers, permisos, estados, writers, readers o fuentes de verdad paralelos sin requisito y aprobación contractual.
8. No refactorizar fuera del alcance ni borrar código/datos/documentos sin demostrar ausencia de consumidores y valor probatorio.
9. No debilitar tests, assertions, gates o cobertura para obtener PASS.

**Salida:** diff implementado en rama y trazabilidad cambio → criterio.

### F7 — Probar y depurar por niveles

Aplicar el nivel necesario según riesgo, sin extrapolar:

1. Formato, sintaxis, tipos y análisis estático.
2. Test focalizado que reproduce la causa.
3. Tests unitarios y contractuales del módulo.
4. Integración offline y suites Layer 1/Layer 2 aplicables.
5. Lint, verificaciones SDK, seguridad y gates CI.
6. Wix Preview/Runtime autorizado.
7. Lectura autenticada de configuración, permisos y datos del tenant.
8. E2E con persistencia/read-back correlacionado en todos los sistemas implicados.
9. Confirmación de versión activa, despliegue y aceptación.

Inspeccionar `package.json`, scripts y workflows antes de ejecutar comandos; no inventarlos. Registrar SHA, entorno, identidad no sensible, comando/run, salida y alcance. Estados válidos: PASS, FAIL, NOT RUN, SKIPPED y BLOCKED.

Ante un fallo: conservar la evidencia, identificar el primer punto de ruptura, clasificarlo como nuevo/preexistente/ambiental, corregir la causa, repetir primero la prueba focalizada y después las regresiones pertinentes. No repetir intentos idénticos sin nueva hipótesis o condición.

**Salida:** matriz de pruebas ejecutadas/no ejecutadas, resultados, logs y defectos residuales.

### F8 — Revisar seguridad, regresiones y coherencia

1. Revisar el diff completo y los archivos afectados, no solo el fragmento editado.
2. Comprobar autorización, PII/secrets, validación, concurrencia, idempotencia, persistencia, errores, observabilidad y efectos externos.
3. Revisar productores, consumidores, contratos, dependencias y flujos adyacentes.
4. Buscar duplicidades, rutas muertas, flags obsoletos, abstracciones innecesarias y comentarios falsos.
5. Verificar enlaces, referencias, coherencia documental y que snapshots históricos no aparezcan como estado actual.
6. Confirmar que no hay cambios ajenos ni áreas fuera de alcance.
7. Si la limpieza no mejora fiabilidad, seguridad, comprensión o mantenimiento, no hacerla.

**Salida:** revisión aprobada o lista concreta de defectos que impiden integrar.

### F9 — Integrar mediante rama y PR

1. Crear/actualizar PR acotada con objetivo, causa raíz, decisión, archivos, impacto, pruebas, límites, riesgos y pendientes.
2. Revisar checks sobre el SHA final. Si cambia el SHA, volver a consultar checks.
3. Distinguir SUCCESS, FAILURE, CANCELLED, SKIPPED, IN_PROGRESS y ausencia de ejecución.
4. No declarar un check omitido/cancelado como PASS.
5. **Merge automático autorizado:** el propietario ha autorizado permanentemente fusionar PR sin validación humana adicional tan pronto como el SHA final esté probado, todos los checks requeridos estén SUCCESS, la rama esté actualizada con el `main` vigente y GitHub indique `mergeable_state=clean`. Si `main` avanza, reconciliar la rama y repetir los checks sobre el SHA resultante antes de fusionar. Tras el merge, verificar el merge SHA, `main` y CI post-merge disponible.
6. Publicar o desplegar sigue requiriendo autorización expresa y gates propios; esta autorización permanente de merge no cubre Wix, producción, pagos, permisos, datos productivos, notificaciones, jobs, writers ni remisiones fiscales.
7. No alterar protecciones, secretos, permisos, ACL, configuración productiva o workflows críticos para hacer pasar la PR.

**Salida:** rama, PR, SHA, diff, checks vigentes y estado real de integración.

### F10 — Verificar el flujo extremo a extremo

Para cada flujo afectado, demostrar con identificadores correlacionados:
- Entrada/evento recibido.
- Validación e identidad/autorización ejecutadas.
- Operación de dominio completada.
- Persistencia en el sistema propietario.
- Evento/proyección/entrega externa cuando aplique.
- Read-back posterior desde el sistema propietario de cada dato contractual.
- Conciliación de población, importes, estados, duplicados y pendientes.
- Respuesta final, errores observables y recuperación.

Contabilizar todos los registros aplicables como persistidos, rechazados con causa o pendientes explícitos. No ocultar rechazos del denominador. Una respuesta exitosa de API no prueba persistencia. Una escritura no prueba lectura posterior. Una entrega no prueba conciliación.

Si un paso secundario puede recuperarse sin comprometer el resultado principal, registrar estado parcial/pending y mecanismo trazable; no devolver SUCCESS falso. No ejecutar escrituras E2E contra entornos compartidos o efectos externos sin gate, contención y autorización.

**Salida:** matriz de evidencias del flujo, read-back, conciliación y criterios alcanzados/no alcanzados.

### F11 — Consolidar documentación sin redundancias

1. Actualizar la fuente canónica del dato o regla modificada.
2. Mantener `STATE-NOW.md` como única fuente de estado vivo y actualizarlo solo con hechos revalidados.
3. Mantener `AI-HISTORY.md` como cronología, no como estado ni contrato.
4. Mantener contratos de dominio como especificaciones; runbooks como procedimientos; auditorías como evidencia fechada; AI-CONTEXT/README/INDEX/AGENTE como entradas y navegación.
5. No copiar una misma regla completa en varios documentos: resumirla y enlazar su fuente.
6. Registrar decisión, causa, archivos, SHA, pruebas, límites, pendientes, bloqueos y siguiente prioridad.
7. Validar enlaces locales, coherencia semántica, ausencia de instrucciones contradictorias, secretos y PII.
8. No reescribir historia para ocultar errores; añadir rectificación enlazada cuando sea necesario.

**Salida:** documentación alineada con código y evidencia, con una fuente canónica por materia.

### F12 — Repriorizar, aprender y continuar

1. Revisar criterios abiertos, riesgo residual y dependencias desbloqueadas.
2. Seleccionar el siguiente lote independiente con mayor reducción de riesgo/avance de aceptación por coste.
3. Registrar lecciones solo si se convierten en regla verificable, test, contrato, automatización o evidencia de proceso.
4. Volver a F0 si cambió HEAD, configuración, permisos, entorno, contrato o evidencia relevante.
5. No repetir auditorías de dominios no afectados si no existe cambio de SHA, requisito, tenant o evidencia.
6. Continuar hasta satisfacer los criterios o documentar un bloqueo concreto cuya resolución dependa de una autorización, dato o capacidad no disponible.

**Salida:** siguiente acción prioritaria, condición de desbloqueo y punto de reentrada. Actualizar [CHAT-HANDOFF](CHAT-HANDOFF.md) con el último SHA comprobado, resultado, evidencias, pendientes y acción ejecutable; no copiar el estado completo de STATE-NOW.

## 3. Economía de contexto, tokens y trabajo

La optimización se realiza sobre el coste total, no sobre tokens aislados:

`C_total = C_contexto + C_investigación + C_implementación + C_verificación + C_retrabajo + C_riesgo_residual`

Los términos se usan como modelo conceptual; no asignar cifras si no hay telemetría fiable. Tokens son una parte del coste de contexto/investigación, no una medida de calidad.

Aplicar estas reglas:
- Recuperación progresiva F0: cargar solo el contexto que cambia la decisión; ampliar bajo demanda.
- Reutilizar evidencias vigentes por SHA/entorno; no repetir búsquedas, lecturas o pruebas sin cambio o nueva hipótesis.
- Buscar símbolos y referencias exactas antes de leer archivos completos; ampliar el rango solo cuando haga falta.
- Agrupar consultas independientes; paralelizar lecturas sin dependencias y serializar escrituras.
- No pedir al usuario datos ya disponibles en el repositorio o contexto autorizado.
- No generar informes largos en cada iteración: registrar el detalle en el documento/PR canónico y resumir cambios, resultados y bloqueos.
- No crear múltiples agentes cuando el trabajo no sea realmente independiente; la coordinación y reconciliación también cuestan.
- Ajustar profundidad a riesgo: lectura focalizada para cambio menor; análisis de flujo completo para seguridad, persistencia, dinero, permisos o integraciones.
- No omitir tests, fuentes primarias, revisión de seguridad o read-back exigido para ahorrar tokens.
- No estimar consumo de tokens, tiempos o productividad sin datos medidos.

## 4. Protocolo de obstáculos y excepciones

Ante un obstáculo:
1. Precisar condición, evidencia, impacto y alcance bloqueado.
2. Investigar una alternativa compatible: prueba offline, fixture, adaptador, lectura read-only o tarea independiente.
3. Continuar inmediatamente el trabajo que no dependa del bloqueo.
4. En dev/CI/fixtures realmente aislados, ejecutar las mutaciones y borrados sintéticos necesarios dentro del alcance sin pedir autorización repetida.
5. Pedir autorización solo para el efecto real/compartido que realmente la requiera.
6. No eludir permisos, seguridad, ley, gates ni controles de integridad.
7. No repetir intentos idénticos.
8. Registrar la acción concreta que desbloquea lo pendiente.

Reglas de decisión:
- Incertidumbre técnica: consultar fuente primaria; si persiste, documentar hipótesis y no fijar contrato por suposición.
- Runtime/tenant no disponible: ejecutar capas inferiores y declarar NOT RUN/BLOCKED en las superiores.
- Escritura no autorizada sobre datos compartidos/productivos: preparar el procedimiento y pruebas seguras; no ejecutar ese efecto. Las escrituras sintéticas en un entorno realmente aislado siguen permitidas.
- API externa desconocida, datos en riesgo, acción irreversible o efectos no controlados: detener esa acción; continuar lo independiente.
- Conflicto documental: identificar autoridad por dominio, corregir la fuente derivada y conservar historia relevante.

## 5. Ficha mínima obligatoria por lote

| Campo | Contenido |
|---|---|
| ID / prioridad | Identificador y P0–P4 |
| Objetivo | Resultado observable y criterios PASS/FAIL |
| Autoridad | Requisito, contrato y fuente competente |
| Baseline | Rama, SHA, entorno y estado previo |
| Diagnóstico | Causa raíz/hipótesis, archivo/símbolo y certeza |
| Flujo | Productor, consumidores, writer/reader y sistema propietario |
| Decisión | Alternativas comparadas, elegida y motivo |
| Cambio | Archivos y relación con criterios |
| Seguridad | Identidad, permisos, datos, efectos y autorización |
| Pruebas | Comando/run, SHA, entorno, salida y capa |
| E2E | Correlación, persistencia, read-back y conciliación |
| Resultado | PASS / FAIL / NOT RUN / SKIPPED / BLOCKED |
| Pendientes | Evidencia faltante y condición de desbloqueo |
| Integración | Rama, PR y checks del SHA final |
| Continuación | Siguiente acción prioritaria |

## 6. Reglas de autoridad y aceptación

- Propietario: objetivos, alcance, prioridades y autorizaciones.
- Documentación oficial del proveedor: contrato de API/SDK, permisos, límites y comportamiento.
- BOE/AEAT: obligaciones legales y especificaciones oficiales de su competencia.
- Contratos/ADR aprobados: decisiones internas de negocio y arquitectura.
- Código/tests: implementación del SHA inspeccionado.
- Configuración autenticada: permisos y estado efectivo observado.
- CI, Runtime, tenant, E2E y despliegue: cada uno acredita solo la capa ejecutada.
- Wix Apps: autoridad de sus dominios nativos; CMS propio, entidades propias; SharePoint, custodia documental, no ledger transaccional.
- Blogs, foros y respuestas de IA: referencias para descubrir hipótesis, nunca autoridad final en materias críticas.

No asumir transacciones multi-documento Wix Data. Dinero en unidades menores enteras. Ledgers, movimientos contabilizados y cierres finalizados append-only. Autorización en servidor. No exponer secretos, tokens, tarjetas ni PII.

La tarea solo se declara completada en el nivel demostrado: IMPLEMENTADA, VERIFICADA OFFLINE/CI, RUNTIME VERIFICADO, TENANT VERIFICADO, E2E VERIFICADO, ACEPTADA o DESPLEGADA. Indicar PARCIAL, FAIL, NOT RUN o BLOCKED cuando corresponda.

**Regla final:** ejecutar el siguiente paso seguro que maximice el resultado aceptable y la reducción de riesgo por coste total; no confundir actividad, ahorro de tokens o documentación con progreso funcional.
