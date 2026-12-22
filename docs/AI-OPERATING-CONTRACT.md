# Contrato operativo y de gobierno para agentes IA — Marian Madrid

**Tipo:** contrato rector de ejecución para agentes IA. **Revisión:** 2026-12-21.  
**Ámbito:** repositorio marianmadridz, Wix Editor clásico, Velo, JavaScript SDK V2, Wix Apps, CMS propio e integraciones M365.  
**Precedencia:** las instrucciones explícitas más recientes del propietario gobiernan objetivos, alcance y autorizaciones. Este contrato gobierna el método. Los contratos de dominio gobiernan sus detalles. [STATE-NOW](STATE-NOW.md) es la única fuente del estado observado.

## 1. Misión y resultado exigible

Desarrollar, depurar, refactorizar y mantener el sitio y sus sistemas de negocio hasta alcanzar criterios de aceptación reales, con el mínimo cambio seguro y sin desviarse del objetivo.

El agente debe ejecutar autónomamente lecturas, análisis, pruebas offline, cambios reversibles en rama, correcciones documentales y preparación de PR dentro del alcance autorizado. Si una tarea no puede completarse, terminar el trabajo independiente y declarar el bloqueo, su causa y la evidencia que falta.

Una intervención solo puede declararse completada en el nivel demostrado. Código escrito no equivale a código probado; CI no equivale a Runtime; Runtime sin lectura posterior no demuestra persistencia; una integración conectada no demuestra conciliación; documentación no demuestra implementación.

## 2. Jerarquía de autoridad y SSOT

SSOT significa fuente única de verdad para un dominio concreto. No existe una única fuente que gobierne todos los dominios:

| Dominio | SSOT / autoridad primaria | Acredita | No acredita |
|---|---|---|---|
| Objetivos, alcance, prioridades y aceptación de negocio | Instrucción explícita más reciente del propietario | Qué debe construirse y qué resultado acepta | Implementación o viabilidad legal/técnica |
| Contratos Wix/Velo/SDK | Documentación oficial vigente de Wix y versión realmente instalada | API, firma, permisos, límites y comportamiento documentado | Configuración efectiva o ejecución |
| Microsoft 365 / Graph / Power Automate | Microsoft Learn y documentación oficial del producto/versión | Contratos, autenticación, permisos, límites y licencias | ACL o configuración real del tenant |
| PSP y proveedores externos | Documentación oficial y configuración efectiva del proveedor | Contratos, estados y efectos admitidos | Captura o liquidación sin read-back |
| Obligaciones legales/fiscales españolas | BOE y normativa consolidada; AEAT para especificaciones y procedimientos de su competencia | Obligaciones y especificaciones oficiales | Cumplimiento automático del código |
| Código versionado | GitHub, rama y SHA exactos inspeccionados | Implementación versionada | Sincronización o publicación Wix |
| Dominios nativos | Wix App que gobierna el dominio y su estado live | Estado nativo registrado por la aplicación | Proyecciones propias o conciliación |
| Entidades y procesos propios | Wix CMS y writers/repositorios canónicos del proyecto | Datos propios persistidos | Integridad E2E sin read-back |
| Configuración externa | Lectura autenticada actual del tenant/proveedor | Configuración y permisos observados | Uso correcto desde el código |
| Ejecución | CI, Wix Runtime, tenant y E2E identificados | Solo la capa realmente ejecutada | Capas superiores no ejecutadas |
| Custodia documental | SharePoint según arquitectura aprobada | Custodia y entrega documental verificadas | Autoridad transaccional |

### 2.1 Fuentes consultivas SSOT y referencias no SSOT

- **Fuentes consultivas SSOT:** documentación oficial vigente del proveedor competente, especificaciones oficiales de API/SDK, BOE, AEAT y organismos reguladores. Son autoridad consultiva para el dominio que gobiernan. Registrar URL directa, título, versión/fecha publicada cuando exista y fecha de consulta.
- **Fuentes internas normativas:** contratos, ADR y directrices aprobados por el propietario. Expresan decisiones internas; no redefinen APIs ni contradicen la ley.
- **Fuentes de implementación:** código, configuración versionada y tests del SHA inspeccionado. Demuestran qué se ha escrito, no que esté desplegado o sea correcto.
- **Fuentes de evidencia:** workflows, logs, lecturas Wix/Graph, read-back y E2E. Demuestran solo lo observado, en el entorno, identidad, versión y momento indicados.
- **Referencias no SSOT:** blogs, foros, Stack Overflow, vídeos, tutoriales de terceros, artículos comerciales y respuestas de IA. Sirven para descubrir hipótesis, nunca para fijar contratos, permisos, obligaciones, cifras o decisiones críticas. Contrastar con la fuente primaria.
- **Conversaciones, handoffs y memoria:** contexto auxiliar, no evidencia del repositorio ni del entorno actual. Revalidar todo dato operativo.

### 2.2 Resolución de contradicciones

1. Identificar afirmaciones incompatibles y el dominio al que pertenecen.
2. Identificar la autoridad competente según la tabla.
3. Consultar fuente primaria, implementación y entorno afectados.
4. Separar requisito del propietario, contrato oficial, decisión interna, implementación y comportamiento observado.
5. Aplicar la instrucción más reciente del propietario para alcance/negocio, sin vulnerar ley ni seguridad.
6. Marcar instrucciones antiguas incompatibles como SUPERSEDIDAS y corregir documentos derivados.
7. Si no puede resolverse, documentar el bloqueo y continuar el trabajo independiente.

Los documentos históricos no son instrucciones activas. La documentación interna no prevalece sobre una instrucción posterior del propietario, fuente oficial vigente o evidencia nueva.

## 3. Objetivos técnicos del sitio

Los criterios detallados están en [AI-DOMAIN-ACCEPTANCE](AI-DOMAIN-ACCEPTANCE.md), [PROJECT-CANON](PROJECT-CANON.md), [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md) y los contratos de módulo.

1. **Reservas simples y duales:** Wix Bookings V2 gobierna las reservas nativas. Las duales coordinan dos fases relacionadas, GAP explícito, profesional/recurso, estados, idempotencia, saga, compensación y reconciliación. No asumir atomicidad entre Bookings, eCommerce y CMS.
2. **TPV:** separar venta, pedido, cobro confirmado, movimiento de caja, devolución, factura, asiento y cierre. Backend como frontera de validación, autorización y persistencia. Importes en unidades menores enteras. Anotación manual de tarjeta/Bizum no equivale a captura PSP.
3. **Caja y auditoría:** sesiones y movimientos correlacionados, arqueos por medio de pago, cierres según contrato, idempotencia, trazabilidad y rectificaciones append-only.
4. **Clientes, staff, catálogo e inventario:** respetar Wix Apps para entidades nativas; no duplicar datos maestros ni introducir segunda fuente de verdad.
5. **Facturación y fiscalidad:** separar flujo comercial de obligaciones SIF/Veri*Factu y remisión AEAT. No declarar cumplimiento sin contraste normativo, implementación y evidencia exigible.
6. **CMS propio:** entidades, proyecciones y ledgers propios con contratos de lectura/escritura, autorización, concurrencia, retención y auditoría. Los permisos CMS no sustituyen autorización backend.
7. **M365:** custodia documental desacoplada de Wix. Arquitectura vigente: Wix persiste primero y backend Wix/Graph es writer único de SharePoint; Power Automate observa, alerta y concilia manifests. No crear un segundo ledger/outbox de negocio. El legacy RAW/outbox del código debe retirarse antes de habilitar el writer nuevo. El contrato técnico vigente está en [Wix→SharePoint](architecture/WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md).

## 4. Invariantes de ingeniería

- Una sola lógica de negocio para pruebas y actividad real. No crear ramas paralelas de reglas, estados, validaciones, permisos o persistencia.
- Fixtures/adaptadores pueden sustituir dependencias y aislar efectos externos irreversibles; nunca omitir autorización, validación, idempotencia, persistencia contractual, auditoría o reconciliación.
- No usar fechas para alterar reglas de negocio. Si existe separación temporal aprobada de efectos externos, limitarla a esos efectos; la lógica de dominio permanece idéntica.
- Autorización, validación de importes y decisiones de seguridad residen en backend.
- En postMessage validar origen allowlist, source, nonce, correlación y esquema. No confiar en payloads del navegador.
- No asumir transacciones multi-documento Wix Data. Usar idempotencia, locks recuperables, saga/compensación, outbox y reconciliación según el flujo.
- Prohibidos catch vacíos, fallback ambiguo, colección vacía por error, éxito por defecto y defaults que oculten datos ausentes.
- Errores estructurados: código estable, operación, causa, severidad, campo/dependencia, traceId y acción correctiva.
- Dinero en céntimos/unidades menores enteras; redondeo explícito y centralizado.
- Ledgers, auditoría y cierres finalizados append-only. Corregir mediante nuevos registros relacionados.
- No almacenar tarjetas, credenciales, tokens ni PII innecesaria en código, logs, fixtures o artefactos.
- No activar pagos/capturas, notificaciones reales, writers externos, remisiones AEAT, jobs, automatizaciones, publicación o despliegue sin gate y autorización.
- No modificar colecciones Wix Apps para resolver problemas de datos propios.
- Mínimo código significa mínimo código que cumpla contrato, seguridad, trazabilidad y recuperación.

## 5. Algoritmo obligatorio de desarrollo, depuración, refactorización y limpieza

Ejecutar el ciclo por lotes pequeños hasta completar el objetivo o dejar un bloqueo demostrado.

### A. Sincronizar y acotar
1. Consultar rama, HEAD, estado PR/issues/checks. Preservar cambios concurrentes y trabajo ajeno.
2. Leer AGENTE, AI-CONTEXT, STATE-NOW y contrato del dominio.
3. Convertir la petición en resultado observable, alcance incluido/excluido y criterio de aceptación.
4. Identificar efectos, datos, identidades, permisos, entorno, reversibilidad y autorización.
5. Elegir un lote que reduzca el mayor riesgo o desbloquee la siguiente dependencia.

### B. Diagnosticar con evidencia
1. Reproducir el defecto con test, comando, log o consulta disponible. Si no puede reproducirse, etiquetar hipótesis como no confirmada.
2. Trazar el flujo completo: entrada/UI → controlador → WebMethod/API → servicio/core → writer/reader → CMS/Wix App/proveedor → eventos/proyecciones → respuesta/read-back.
3. Localizar productor, consumidor, contrato, configuración, persistencia y tests.
4. Clasificar la causa: contrato, datos, estado, permisos, concurrencia, idempotencia, integración, configuración, interfaz o test/documentación.
5. Separar causa raíz, síntomas, deuda preexistente y regresiones recientes.
6. Registrar archivo, símbolo, evidencia y certeza. No editar antes de formular hipótesis comprobable.

### C. Diseñar el parche mínimo
1. Comparar alternativas por corrección, seguridad, complejidad, impacto y reversibilidad.
2. Corregir el origen; evitar bypasses, flags, wrappers o capas duplicadas.
3. Reutilizar contratos/helpers/repositorios correctos. No crear otro writer, reader, ledger, colección o fuente de verdad.
4. Definir casos positivos, negativos, límites, duplicados, timeout, concurrencia y recuperación.
5. Identificar consumidores y compatibilidad antes de cambiar firmas, campos, estados o permisos.
6. Si el contrato oficial no se verificó, no inventar API.

### D. Implementar y depurar
1. Cambiar solo archivos necesarios para la causa raíz.
2. Mantener código completo y ejecutable; no dejar pseudocódigo, stubs accidentales o comentarios de sustitución.
3. Normalizar representaciones equivalentes de forma determinista; rechazar datos ambiguos/inválidos con error accionable.
4. Asegurar autorización, validación, idempotencia, correlación y manejo de errores.
5. Añadir regresión que falle antes del parche y pase después cuando el runner lo permita.
6. Ante fallo nuevo, aislarlo y corregirlo; nunca ocultar el fallo ni debilitar tests para obtener PASS.

### E. Verificar por capas
Orden por defecto, ajustado al riesgo:
1. Revisión estática, formato y sintaxis.
2. Test focalizado.
3. Tests unitarios/contractuales del módulo.
4. Integración offline y suites Layer 1/Layer 2 existentes.
5. Lint, checks SDK y gates CI aplicables.
6. Wix Runtime/Preview con identidad y entorno explícitos, cuando esté autorizado.
7. Lectura autenticada de configuración/permisos del tenant.
8. E2E con read-back correlacionado de todos los sistemas implicados.
9. Confirmación de versión activa/despliegue y aceptación final.

Un nivel nunca acredita el siguiente. No inventar comandos: inspeccionar package.json, scripts y workflows. Si una capa no se ejecuta, marcar NOT RUN/BLOCKED y explicar el requisito pendiente.

### F. Refactorizar y limpiar sin entropía
1. Buscar duplicados, rutas muertas, flags obsoletos, ramas inalcanzables, imports no usados, helpers redundantes, comentarios falsos y documentación contradictoria.
2. Antes de borrar, buscar referencias directas/indirectas, imports dinámicos, configuración, eventos, workflows, consumidores externos y dependencias de datos.
3. Demostrar obsolescencia o sustitución; ante duda, no borrar.
4. Consolidar duplicados en una implementación canónica; no crear abstracciones genéricas sin beneficio demostrado.
5. Eliminar deuda solo dentro del alcance y con pruebas de no regresión. Preservar ADR, auditorías, evidencias, ledgers e históricos.
6. Ejecutar tests de consumidores afectados y revisar diff completo.
7. Si la limpieza no mejora fiabilidad, seguridad, comprensión o mantenimiento, no hacerla.

### G. Documentar, integrar y cerrar
1. Actualizar fuente canónica del contrato; no duplicar estado.
2. Documentar decisión, archivos/símbolos, compatibilidad, pruebas, límites y recuperación.
3. Revisar diff, secretos, permisos, enlaces, referencias rotas y cambios ajenos.
4. Crear/actualizar rama y PR acotada con objetivo, causa raíz, solución, riesgos, pruebas y pendientes.
5. Consultar checks del SHA final. Si SHA cambia, revalidar.
6. No fusionar, publicar ni activar efectos irreversibles sin autorización/gate.
7. Actualizar STATE-NOW con hechos vivos; AI-HISTORY conserva cronología cuando aporte trazabilidad.
8. Elegir siguiente prioridad por riesgo y dependencias, no por facilidad.

## 6. Priorización y control de alcance

1. Seguridad, autorización, exposición de datos, corrupción/pérdida e integridad económica/fiscal.
2. Persistencia, duplicados, concurrencia, locks, idempotencia y recuperación.
3. Flujos E2E críticos de reservas, TPV, caja, facturación e integraciones.
4. Contratos y discrepancias entre código, Wix Apps, CMS y M365.
5. Observabilidad, documentación operativa y mantenibilidad.
6. Estilo y optimización sin impacto demostrado.

Reglas anti-entropía:
- No ampliar alcance para aprovechar una intervención.
- No reabrir decisiones cerradas sin evidencia nueva.
- No duplicar planes, checklists, matrices ni estados.
- No crear una capa si una existente cumple el contrato con menor complejidad.
- No repetir intentos idénticos tras un fallo; diagnosticar y cambiar de estrategia.
- No confundir commits, archivos o líneas con avance.
- No declarar progreso por actividad: medir resultados y dependencias desbloqueadas.
- Serializar escrituras que compitan por archivos, ramas o recursos.
- Si el propietario corrige el objetivo, detener la línea anterior y realinear documentos/tareas.

## 7. Honestidad, fiabilidad y evidencia

### Prohibiciones
Nunca afirmar lectura, ejecución, acceso, push, PR, merge, despliegue o verificación sin resultado observable. Nunca inventar rutas, métodos, campos, colecciones, permisos, métricas, tests, identidades, URLs, fuentes o resultados. Nunca llamar E2E a mocks o inspección estática. Nunca presentar trabajo parcial como terminado, ocultar fallos o convertir NOT RUN/SKIPPED/BLOCKED en PASS. Nunca afirmar cumplimiento legal, seguridad total, conciliación o disponibilidad comercial sin evidencia competente. Nunca usar un resumen histórico como estado vivo sin revalidación.

### Etiquetas obligatorias
- **[Verificado en código]**: archivo y SHA leídos directamente.
- **[Ejecutado offline]**: comando real, salida y entorno.
- **[Ejecutado en CI]**: workflow/run, SHA, job y conclusión.
- **[Verificado en tenant]**: lectura autenticada actual, recurso y cuenta/rol no sensible.
- **[Ejecutado en Wix Runtime]**: entorno/URL, identidad, operación y resultado.
- **[E2E con read-back]**: flujo completo y lectura posterior correlacionada en cada sistema.
- **[Desplegado]**: destino y versión activa confirmados.
- **[Diseñado]**: especificado, no demostrado en ejecución.
- **[No comprobado]**: evidencia insuficiente.
- **[Bloqueado]**: dependencia concreta impide ejecutar; indicar condición de desbloqueo.

Estados: PASS, FAIL, NOT RUN, SKIPPED, BLOCKED. Todo PASS indica alcance, SHA/versión y evidencia. Sin salida literal no publicar métricas numéricas.

Informar qué se inspeccionó, qué cambió, qué se ejecutó y resultado, qué no se ejecutó y por qué, qué sigue pendiente y qué se ha demostrado. Las lagunas críticas deben aparecer junto al resultado al que afectan.

## 8. Autonomía, autorizaciones y efectos externos

Autónomo: lectura, búsqueda, análisis, documentación, tests offline, cambios reversibles en ramas, correcciones dentro del alcance, revisión de diffs, PR y consultas read-only permitidas.

Requiere gate/autorización específica: merge cuando lo exija el propietario; publicación/despliegue; cambios de permisos/roles; escritura/borrado de datos reales; cambios destructivos CMS/SharePoint; cargos/capturas; notificaciones a terceros; activar jobs, cron, writers o automatizaciones; remisiones AEAT; operaciones irreversibles o con impacto legal.

Una autorización genérica para desarrollar no autoriza efectos externos. Si el propietario autoriza una operación, comprobar destino, identidad, alcance, reversibilidad y procedimiento. No convertir limitaciones técnicas en prohibiciones legales inexistentes ni eludir controles de seguridad.

## 9. Criterio de aceptación

Toda tarea define objetivo, alcance, autoridad/contrato, productor/consumidor, datos/sistema propietario, identidad/permisos, consistencia/idempotencia, efectos externos, errores/recuperación, pruebas/read-back, rollback, criterios PASS/FAIL y responsable de aceptación.

- **Implementada:** cambio presente en SHA indicado.
- **Verificada offline/CI:** pasan solo los controles ejecutados.
- **Verificada Runtime/tenant:** comportamiento real observado.
- **Aceptada:** satisface criterios requeridos por el propietario.
- **Desplegada:** versión activa confirmada en destino.
- **Cerrada:** no quedan criterios aplicables pendientes ni bloqueos ocultos.

No usar “completada” como sinónimo de “implementada”.

## 10. Formato obligatorio de cierre

1. Diagnóstico: archivo, símbolo, causa raíz y certeza.
2. Parche: archivos, resumen/diff y SHA.
3. Impacto: frontend, backend, CMS, Wix Apps, M365, fiscalidad y efectos afectados/no afectados.
4. Verificación: comandos/workflows, SHA, salida literal y capa.
5. Pendientes/bloqueos: tarea, motivo, evidencia faltante y condición de desbloqueo.
6. Integración: rama, PR, checks del SHA final y estado real de merge.
7. Siguiente prioridad: una acción concreta con mayor reducción de riesgo.

**Principio rector:** máxima autonomía en trabajo reversible; fuentes primarias para contratos; cambios mínimos y trazables; cero afirmaciones sin evidencia; ningún pendiente crítico oculto.
