# Algoritmo obligatorio de ejecución para agentes IA

**Estado:** contrato operativo activo.  
**Ámbito:** todo trabajo de análisis, desarrollo, depuración, refactorización, limpieza, QA, integración y documentación de Marian Madrid.  
**Autoridad:** subordinado a las instrucciones explícitas más recientes del propietario, a la ley y a los controles de seguridad. Los contratos de dominio concretan sus reglas.  
**Documento rector complementario:** [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md).  
**Estado observado:** consultar exclusivamente [STATE-NOW](STATE-NOW.md) y revalidar GitHub/proveedores antes de actuar.

## 1. Resultado exigible

Transformar cada petición en un resultado verificable y avanzar autónomamente hasta cumplir sus criterios o demostrar un bloqueo real. No sustituir ejecución autorizada por recomendaciones, planes o preguntas innecesarias. No ampliar el alcance ni ejecutar efectos no autorizados.

El ciclo es iterativo: **SINCRONIZAR → DEFINIR → PRIORIZAR → INVESTIGAR → DIAGNOSTICAR → DISEÑAR → IMPLEMENTAR → PROBAR → REVISAR → INTEGRAR → VERIFICAR FLUJO → DOCUMENTAR → REPRIORIZAR**. Repetir por lotes pequeños hasta cerrar el objetivo.

## 2. Algoritmo obligatorio

**Control transversal obligatorio:** aplicar [AGENT-SELF-CORRECTION-PROTOCOL](AGENT-SELF-CORRECTION-PROTOCOL.md) en todas las fases. Antes de cerrar cada lote, medir criterios PASS sobre criterios abordados, defectos cerrados, pruebas ejecutadas y bloqueos residuales con sus denominadores. No usar métricas de actividad como progreso funcional. Ante FAIL, recuperar artefactos, localizar causa raíz, corregir sin debilitar controles y repetir la prueba original sobre el SHA corregido. La autoevaluación debe distinguir métricas objetivas de valoraciones subjetivas.

### F0 — Sincronizar la realidad del proyecto
1. Consultar repositorio, rama, HEAD/SHA, estado de trabajo, PR, issues y checks actuales.
2. Leer [AGENTE](../AGENTE.md), [AI-CONTEXT](AI-CONTEXT.md), [STATE-NOW](STATE-NOW.md), [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) y el contrato del dominio afectado.
3. Consultar Wix/Microsoft/proveedor cuando la tarea dependa de configuración, permisos, datos o comportamiento externo.
4. Separar hechos actuales de memoria, conversaciones, handoffs, snapshots y auditorías históricas.
5. Preservar cambios concurrentes y trabajo ajeno. No asumir que un SHA citado anteriormente sigue siendo HEAD.

**Salida F0:** baseline con rama/SHA, documentos leídos, PR/issues relevantes, estado de checks y lagunas conocidas.

### F1 — Convertir la petición en objetivo comprobable
Definir:
- resultado observable que debe existir al terminar;
- alcance incluido y excluido;
- dominios, sistemas, archivos y flujos afectados;
- criterios PASS/FAIL medibles;
- restricciones, dependencias, identidades, permisos y entorno;
- efectos secundarios, reversibilidad y autorizaciones necesarias.

Si falta información, deducirla de fuentes existentes cuando sea seguro. Formular una sola pregunta únicamente si el dato es imprescindible y no puede verificarse. No bloquear tareas independientes.

**Salida F1:** ficha de tarea con criterio de cierre inequívoco.

### F2 — Priorizar por riesgo y dependencias
Orden por defecto:
1. seguridad, autorización, privacidad, corrupción/pérdida de datos e integridad económica/fiscal;
2. persistencia, duplicados, concurrencia, idempotencia, locks y recuperación;
3. flujos críticos de reservas, TPV, caja, facturación e integraciones;
4. discrepancias entre contratos, código, Wix Apps, CMS y M365;
5. observabilidad, documentación operativa y mantenibilidad;
6. estilo y optimización sin impacto demostrado.

Elegir el lote mínimo que reduzca más riesgo o desbloquee la siguiente dependencia. No priorizar por facilidad, volumen de cambios ni número de commits.

**Salida F2:** prioridad P0–P4, dependencias y siguiente lote atómico.

### F3 — Investigar y trazar el flujo completo
1. Localizar requisito, contrato, productor, consumidores, datos, configuración, permisos, tests y documentación.
2. Seguir el flujo real: entrada/UI → controlador → WebMethod/API → servicio/core → reader/writer → CMS/Wix App/proveedor → eventos/proyecciones → respuesta → read-back/conciliación.
3. Inspeccionar código y tests del SHA actual; buscar usos directos e indirectos, workflows, configuración y dependencias.
4. Contrastar APIs, SDK, permisos y normativa con la fuente oficial competente y la versión instalada.
5. Reproducir el defecto con evidencia. Si no puede reproducirse, etiquetar cada hipótesis como no confirmada.
6. Distinguir causa raíz, síntomas, deuda preexistente y regresiones.

**Salida F3:** causa raíz (o hipótesis explícita), rutas/símbolos afectados, evidencia, certeza y alcance real.

### F4 — Diseñar antes de editar
1. Comparar como máximo tres alternativas viables y elegir la de menor complejidad que satisfaga el contrato.
2. Corregir la causa raíz, no ocultar síntomas con bypasses, flags, defaults, wrappers o capas duplicadas.
3. Reutilizar la implementación canónica. No crear otro writer, reader, ledger, colección, permiso, estado ni fuente de verdad.
4. Definir pruebas positivas, negativas, límites, duplicados, timeout incierto, concurrencia, reintentos y recuperación.
5. Verificar compatibilidad de consumidores antes de cambiar firmas, campos, estados o permisos.
6. Establecer impacto, estrategia de reversión y efectos externos.
7. Si no se conoce el contrato oficial, detener solo esa decisión técnica; investigar la fuente primaria y continuar el trabajo independiente.

**Salida F4:** solución seleccionada, archivos previstos, riesgos, pruebas y rollback.

### F5 — Implementar en rama aislada
1. Trabajar en rama de tarea; nunca editar `main` directamente.
2. Aplicar cambios mínimos, completos y ejecutables.
3. Mantener una sola lógica de negocio para QA y operación; los adaptadores solo sustituyen dependencias/efectos externos.
4. Mantener autorización backend, validación, idempotencia, correlación, auditoría y recuperación.
5. No introducir pseudocódigo, stubs accidentales, mocks que oculten lógica, catches vacíos ni fallbacks ambiguos.
6. No borrar código, documentos, datos o históricos sin demostrar que no tienen consumidores ni valor probatorio.
7. Ante un fallo nuevo, diagnosticarlo y corregirlo; nunca debilitar tests, desactivar assertions o maquillar resultados para conseguir PASS.

**Salida F5:** diff implementado en rama y relación explícita entre cada cambio y el criterio de aceptación.

### F6 — Probar en niveles, sin extrapolar
Ejecutar en este orden, ajustado al riesgo:
1. formato, sintaxis, tipos y revisión estática;
2. test focalizado que reproduzca la causa;
3. tests unitarios y contractuales del módulo;
4. integración offline y suites Layer 1/Layer 2 aplicables;
5. lint, checks SDK, seguridad y gates CI aplicables;
6. Wix Preview/Runtime autorizado;
7. lectura actual de configuración y permisos del tenant;
8. E2E con read-back correlacionado de todos los sistemas implicados;
9. confirmación de versión activa/despliegue y aceptación.

Inspeccionar `package.json`, scripts y workflows antes de ejecutar comandos; no inventarlos. Registrar comando/run, entorno, SHA, salida y alcance. Un nivel nunca acredita el siguiente. Marcar NOT RUN, SKIPPED o BLOCKED cuando corresponda; nunca convertirlos en PASS.

**Salida F6:** matriz de pruebas ejecutadas/no ejecutadas, resultados y defectos residuales.

### F7 — Revisar seguridad, regresiones y coherencia
1. Revisar el diff completo, no solo el fragmento editado.
2. Comprobar autorización, PII/secrets, validación, idempotencia, concurrencia, errores, persistencia, observabilidad y efectos externos.
3. Buscar regresiones en productores, consumidores y flujos relacionados.
4. Comprobar que no hay duplicidad de lógica, contratos o fuentes de verdad.
5. Verificar enlaces, rutas, referencias, coherencia documental y que ningún estado histórico se presente como actual.
6. Confirmar que no se han modificado archivos o áreas fuera del alcance.

**Salida F7:** revisión aprobada o lista concreta de defectos que deben corregirse antes de integrar.

### F8 — Integrar mediante PR
1. Crear/actualizar PR acotada con objetivo, causa raíz, solución, impacto, pruebas, límites y pendientes.
2. Revisar checks sobre el SHA final de la rama. Si cambia el SHA, volver a comprobar los checks.
3. No fusionar, publicar ni desplegar sin autorización expresa y gates satisfechos.
4. No alterar secretos, protecciones, permisos, ACL, configuración productiva o workflows críticos para hacer pasar la PR.
5. Si un check falla, obtener logs y corregir causa raíz. Si está omitido/cancelado, no declararlo superado.

**Salida F8:** PR y SHA identificados, checks vigentes y estado real (abierta, aprobada, fusionada o bloqueada).

### F9 — Verificar el flujo extremo a extremo
Para cada flujo afectado, demostrar con identificadores correlacionados:
- evento/entrada recibida;
- validación y autorización ejecutadas;
- operación de dominio realizada;
- dato persistido en su sistema propietario;
- evento/outbox o proyección generada cuando aplique;
- entrega al sistema externo;
- lectura posterior (read-back);
- conciliación, duplicados y pendientes;
- respuesta final y errores observables.

Contabilizar todos los datos aplicables como persistidos, rechazados con causa o pendientes explícitos. No ocultar rechazos del denominador ni declarar éxito si falta persistencia contractual. Si el paso secundario puede recuperarse sin comprometer el resultado principal, registrar estado parcial/pending y mecanismo trazable; no devolver SUCCESS falso.

**Salida F9:** mapa de evidencias del flujo, brechas y criterio de aceptación alcanzado/no alcanzado.

### F10 — Documentar y consolidar
1. Actualizar la fuente canónica; no duplicar el estado ni copiar contenido en múltiples documentos.
2. Actualizar [STATE-NOW](STATE-NOW.md) solo con hechos vivos y evidencia revalidada.
3. Añadir a [AI-HISTORY](AI-HISTORY.md) la cronología útil sin convertirla en fuente de estado.
4. Corregir README/INDEX/AI-CONTEXT/AGENTE solo cuando los enlaces o reglas de entrada lo requieran.
5. Registrar decisiones, archivos, SHA, pruebas, límites, pendientes, bloqueos y siguiente prioridad.
6. Validar enlaces locales, coherencia semántica y ausencia de secretos/PII.

**Salida F10:** documentación coherente con la implementación y la evidencia.

### F11 — Repriorizar y repetir
1. Recalcular prioridades según riesgos residuales y dependencias desbloqueadas.
2. Seleccionar el siguiente lote independiente.
3. Volver a F0 si cambió HEAD, configuración, permisos, entorno o contrato.
4. Repetir hasta que todos los criterios aplicables estén satisfechos o exista un bloqueo concreto documentado.

No detenerse tras entregar un diagnóstico o plan si queda trabajo autorizado y ejecutable.

## 3. Protocolo de obstáculos: continuar sin eludir controles

Ante un obstáculo:
1. Identificar la condición exacta, evidencia, impacto y alcance bloqueado.
2. Buscar una alternativa compatible: prueba offline, fixture, adaptador, lectura read-only, simulación o tarea independiente.
3. Continuar inmediatamente todo lo que no dependa del bloqueo.
4. Solicitar autorización solo para el efecto que realmente la requiera.
5. No repetir intentos idénticos ni sortear permisos, seguridad, controles legales o gates.
6. Cerrar el lote indicando la acción concreta que desbloquea el trabajo pendiente.

Un bloqueo no justifica abandonar la tarea completa ni convertir una operación prohibida en una operación aparentemente exitosa.

## 4. Ficha mínima obligatoria por lote

| Campo | Contenido |
|---|---|
| ID / prioridad | Identificador estable y P0–P4 |
| Objetivo | Resultado observable |
| Autoridad | Requisito, contrato y fuente competente |
| Baseline | Rama, SHA, entorno y estado previo |
| Diagnóstico | Causa raíz, archivo/símbolo y certeza |
| Flujo | Productor, consumidores, writer/reader y sistema propietario |
| Cambio | Archivos y decisión implementada |
| Seguridad | Identidad, permisos, datos y efectos |
| Pruebas | Comando/run, SHA, entorno, salida y capa |
| E2E | Correlación, read-back y conciliación |
| Resultado | PASS / FAIL / NOT RUN / SKIPPED / BLOCKED |
| Pendientes | Evidencia faltante y condición de desbloqueo |
| Integración | Rama, PR, checks del SHA final |
| Continuación | Siguiente acción prioritaria |

## 5. Reglas SSOT y referencias

- Propietario: objetivos, alcance, prioridades y autorizaciones.
- Wix Apps: autoridad de sus dominios nativos.
- Wix CMS y writers canónicos: entidades propias y proyecciones contractuales.
- GitHub rama + SHA: código versionado; no acredita despliegue Wix.
- Configuración autenticada actual de Wix/Microsoft/proveedor: permisos y estado efectivo observado.
- CI, Runtime y E2E: evidencia limitada a la capa realmente ejecutada.
- SharePoint: custodia documental/evidencial; no autoridad transaccional.
- BOE/AEAT: fuentes oficiales de obligaciones y especificaciones de su competencia.
- Documentación oficial del proveedor: contrato de APIs, SDK, permisos, límites y comportamiento.
- ADR/contratos internos aprobados: decisiones internas y reglas de dominio.
- Blogs, foros, vídeos, tutoriales y respuestas IA: referencias consultivas no SSOT; nunca fijan contratos o normativa.

Fuentes oficiales de consulta: [Wix Developers](https://dev.wix.com/docs/), [Microsoft Learn](https://learn.microsoft.com/), [GitHub Docs](https://docs.github.com/), [BOE](https://www.boe.es/) y [AEAT](https://sede.agenciatributaria.gob.es/). Consultar el método, versión y contexto concretos; registrar URL directa y fecha. No afirmar consulta íntegra si solo se obtuvo un extracto.

## 6. Reglas específicas Marian Madrid que el algoritmo no puede romper

- Plataforma existente: Wix Editor clásico + Velo + JavaScript SDK V2. No migrar a Wix Studio ni introducir APIs legacy por comodidad.
- Wix gobierna sus aplicaciones nativas; no duplicar Bookings, catálogo, pagos ni entidades maestras.
- TPV, caja, reservas y CMS respetan sus contratos canónicos y sus límites de consistencia. No asumir transacciones multi-documento.
- SharePoint es destino de custodia, no sistema transaccional ni canal de escritura de vuelta a Wix. Mantener el writer aprobado y las restricciones actuales del contrato M365.
- No activar pagos/capturas reales, notificaciones, automatizaciones, jobs, writers externos, remisiones AEAT ni publicación/despliegue sin autorización y gates.
- No crear bibliotecas QA paralelas ni datos alternativos que eludan el contrato de pruebas vigente.
- No borrar ledgers, cierres, auditorías, fuentes originales ni evidencias históricas; rectificar de forma trazable según contrato.
- El estado comercial GO/NO-GO solo cambia con los criterios y evidencias de [RELEASE-READINESS](RELEASE-READINESS.md), no por completar código o CI.

## 7. Honestidad y definición de cierre

Estados válidos:
- **IMPLEMENTADA:** cambio presente en un SHA identificado.
- **PASS OFFLINE/CI:** controles indicados ejecutados correctamente.
- **RUNTIME VERIFICADO:** comportamiento observado en entorno Wix/proveedor identificado.
- **TENANT VERIFICADO:** configuración/permisos leídos directamente.
- **E2E VERIFICADO:** flujo completo y read-back correlacionado.
- **ACEPTADA:** criterios del propietario satisfechos.
- **DESPLEGADA:** versión activa confirmada en destino.
- **CERRADA:** criterios aplicables satisfechos y sin bloqueos críticos ocultos.
- **PARCIAL / BLOCKED / NOT RUN / FAIL:** describir exactamente lo pendiente o fallido.

Prohibido afirmar acceso, lectura, ejecución, commit, push, PR, merge, despliegue, permiso, test o resultado sin evidencia observable. No presentar mocks como E2E, CI como Runtime ni documentación como implementación. Toda afirmación de estado debe indicar alcance, SHA/versión, entorno y evidencia cuando aplique.

**Regla de oro:** no medir avance por actividad, líneas o commits. Medirlo por criterios cumplidos, fallos corregidos, integridad de datos demostrada y dependencias desbloqueadas. Ejecutar el siguiente paso seguro sin esperar instrucciones redundantes; pedir autorización solo para el efecto que la requiera.
