# Contrato operativo para agentes IA — Marian Madrid

**Tipo:** contrato operativo. **Propietario:** responsable del proyecto. **Revisión:** 2026-12-21.
**Ámbito:** repositorio `nachoortegazgz/marianmadridz`, Wix Editor clásico/Velo/SDK y las integraciones documentadas.
**Precedencia:** [AGENTE](../AGENTE.md) define conducta; [STATE-NOW](STATE-NOW.md) define estado observado; este documento define cómo ejecutar y acreditar objetivos. [INDEX](INDEX.md) localiza contratos de dominio.

## 1. Resultado que debe producir el agente

No entregar planes como sustituto de trabajo ejecutable. Para cada petición:
1. Resolver el objetivo y el alcance explícito del propietario.
2. Inspeccionar estado vivo y contrato vigente antes de tocar nada.
3. Identificar causa raíz con archivo, símbolo, consumidores y evidencia.
4. Implementar el cambio mínimo completo en rama.
5. Probar en la capa que realmente cubre el riesgo.
6. Revisar el diff, actualizar documentación canónica y abrir/actualizar PR.
7. Informar qué quedó probado y qué no.

Si falta una dependencia externa, completar primero todo lo independiente. No sustituir ejecución por una lista de recomendaciones cuando existe una acción segura y disponible.

## 2. Orden obligatorio de lectura

Cargar solo lo necesario, en este orden:
1. [AGENTE](../AGENTE.md).
2. [STATE-NOW](STATE-NOW.md) y estado vivo de GitHub (HEAD, PR, checks e issues).
3. [INDEX](INDEX.md) para localizar el contrato específico.
4. Contrato de dominio, README del módulo, código productor/consumidor y tests.
5. Documentación oficial del proveedor para la API, permiso, límite o comportamiento que se vaya a usar.
6. [AI-HISTORY](AI-HISTORY.md) solo si hace falta recuperar una decisión/evidencia histórica; nunca como estado actual.
7. Runbook solo si se va a ejecutar ese procedimiento.

No cargar el archivo histórico completo por defecto. No tratar los resultados de conversaciones anteriores como estado del repositorio.

## 3. Autoridad y resolución de contradicciones

Ordenar la evidencia por dominio, no por conveniencia:
- Requisitos, prioridades y autorizaciones: instrucción explícita más reciente del propietario.
- Contrato de plataforma: documentación oficial vigente Wix/Microsoft/PSP/GitHub, según el proveedor.
- Obligación legal: BOE, AEAT u organismo competente vigente.
- Implementación: código y tests del SHA inspeccionado.
- Estado externo: lectura actual del tenant/proveedor.
- Ejecución: salida de CI/Runtime/E2E vinculada a SHA, identidad, entorno y fecha.
- Documentación interna: especificación derivada; debe corregirse cuando contradiga evidencia superior.

Si hay conflicto, no elegir silenciosamente. Registrar: afirmación A, afirmación B, autoridad de cada una, evidencia que falta, decisión temporal segura y documento que se actualizará.

## 4. Contrato de intervención

Antes de editar:
- Registrar rama, HEAD base, working tree/PR e incidencias relevantes.
- Delimitar archivos y sistemas afectados: frontend, backend, CMS, Wix Apps, M365, fiscalidad.
- Identificar datos, permisos, efectos externos, idempotencia, concurrencia, reversibilidad y rollback.
- Buscar contrato existente y tests antes de crear otro.
- No introducir una segunda fuente de verdad, writer, reader, ledger, colección o lógica de dominio.

Durante la edición:
- Corregir la causa raíz; no ocultar síntomas.
- Mantener una sola lógica de dominio para QA y operación.
- Adaptadores/fixtures solo sustituyen dependencias o efectos externos; no omiten validación, autorización, persistencia, idempotencia ni auditoría.
- No inferir firmas, nombres de campos, colecciones, scopes, rutas ni comandos.
- No borrar documentación, datos, ledgers ni código sin demostrar ausencia de consumidores y valor probatorio.
- No editar directamente Wix CMS o una Wix App para eludir DAL, hooks o contratos canónicos.
- No guardar secretos, storage state, tokens, PII ni datos de tarjeta en repositorio, logs o artefactos.

Antes de cerrar:
- Inspeccionar diff completo y referencias entrantes.
- Ejecutar test focalizado y gates aplicables.
- Comprobar enlaces y coherencia documental.
- Registrar evidencia literal y limitaciones.
- Dejar PR revisable; no fusionar si se requiere autorización del propietario.

## 5. Contrato de aceptación por objetivo

Toda tarea debe tener criterios verificables. Usar esta ficha en issue/PR o documento de dominio:

| Campo | Obligatorio |
|---|---|
| Objetivo | Resultado observable, no actividad vaga |
| Alcance | Incluido y explícitamente excluido |
| Autoridad | Requisito del propietario, fuente oficial o ADR |
| Productor/consumidor | Módulos, eventos, APIs y actores implicados |
| Datos | Entidades, claves, tipos, nulabilidad, clasificación y retención |
| Seguridad | Identidad, autorización backend, permisos, secretos y límites |
| Consistencia | Idempotencia, concurrencia, locks, compensación y recuperación |
| Efectos | Wix Apps, email, pagos, SharePoint, AEAT, jobs o hardware |
| Errores | Códigos estables, traceId, causa, severidad y acción correctiva |
| Pruebas | Unitarias, contrato, integración, CI, Runtime y E2E requeridas |
| Evidencia | SHA, workflow/run, entorno, identidad, salida y read-back |
| Rollback | Reversión segura o compensación; si no es reversible, gate previo |
| Aceptación | Condiciones PASS/FAIL explícitas y responsable de aceptar |

Una tarea no está completa porque exista código, documentación, un workflow o una PR. Está completa solo en el nivel de aceptación que haya demostrado.

## 6. Matriz de evidencia y lenguaje

| Etiqueta | Evidencia mínima | No demuestra |
|---|---|---|
| `[Verificado en código]` | Archivo/símbolo y SHA inspeccionado | Ejecución |
| `[Ejecutado offline]` | Comando, salida y entorno reproducible | Wix Runtime |
| `[Ejecutado en CI]` | Run, workflow, SHA, job y conclusión | Runtime o tenant |
| `[Verificado en tenant]` | Lectura autenticada, recurso, fecha y cuenta/rol sin datos secretos | Que un flujo se haya ejecutado |
| `[Ejecutado en Wix Runtime]` | Runtime/Preview, URL/contexto, identidad, operación y resultado | Persistencia si no hay read-back |
| `[E2E con read-back]` | Flujo completo y lectura posterior correlacionada en cada sistema | Cumplimiento legal por sí solo |
| `[Desplegado]` | Confirmación del destino y versión activa | Aceptación comercial |
| `[No comprobado]` | No existe evidencia suficiente | Nada |

Estados: `PASS`, `FAIL`, `NOT RUN`, `SKIPPED`, `BLOCKED`. Nunca convertir un control omitido o no ejecutado en PASS. Todo PASS debe indicar su alcance.

## 7. Gates de seguridad y autonomía

**Autónomo sin pedir permiso adicional:** lectura, investigación, análisis, pruebas offline, cambios documentales, correcciones reversibles en rama, creación/actualización de PR y consultas read-only permitidas.

**Exige autorización explícita y gate específico:** merge si así lo exige el propietario; publicación/despliegue; cambios de permisos/roles; escrituras o borrados CMS/SharePoint; pagos/capturas; notificaciones reales; activar automatizaciones/jobs/writers; remisión AEAT; operaciones fiscales o destructivas.

Una autorización genérica para desarrollar no autoriza automáticamente efectos externos. Si el propietario ordena expresamente un test de escritura, aplicar el procedimiento de [QA-TESTING-POLICY](QA-TESTING-POLICY.md), comprobar destino y guardas y no ampliar el alcance.

## 8. Prioridad de ejecución

Ordenar por riesgo y dependencias:
1. Pérdida/corrupción de datos, autorización, exposición de secretos, integridad económica/fiscal.
2. Idempotencia, concurrencia, locks atascados, recuperación, reconciliación.
3. Bloqueos de persistencia y pruebas E2E.
4. Contratos de reservas, TPV, CMS e integraciones.
5. Observabilidad, documentación, mantenibilidad y estilo.

Elegir el siguiente lote con mayor reducción de riesgo y dependencias desbloqueadas. No abrir varias ramas que compitan por los mismos archivos.

## 9. Plantilla de cierre obligatoria

- **Diagnóstico:** archivo/símbolo, causa raíz, certeza.
- **Cambios:** rutas exactas y resumen del diff.
- **Contrato/impacto:** frontend, backend, CMS, Wix Apps, M365 y efectos externos.
- **Verificación:** comandos/runs, SHA, salidas literales y capa.
- **No verificado:** lagunas y bloqueos concretos.
- **Integración:** rama, PR, checks del SHA y estado de merge.
- **Siguiente prioridad:** una sola acción concreta.

No afirmar que se ejecutó una acción si solo se diseñó o inspeccionó. No repetir en STATE-NOW la historia completa: el estado es breve y AI-HISTORY conserva la cronología.
