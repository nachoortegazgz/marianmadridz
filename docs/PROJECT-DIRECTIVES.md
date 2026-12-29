# Directrices del proyecto

Estas reglas se aplican a todo el repositorio. Los detalles de cada dominio pertenecen a su contrato; el estado volátil pertenece a [STATE-NOW](STATE-NOW.md).

## Prioridad de decisión

1. **Propietario y autorización:** la instrucción expresa más reciente define objetivo, alcance y permisos. No ampliar el alcance por iniciativa propia.
2. **Seguridad, normativa e integridad:** nunca eludir controles de identidad, permisos, privacidad, obligaciones legales, integridad contable o fiscal.
3. **Fuentes de verdad y contratos:** respetar los sistemas propietarios y contratos vigentes; no crear autoridades paralelas.
4. **Implementación y evidencia:** el código/tests del SHA inspeccionado describen lo implementado; CI, Runtime y tenant acreditan únicamente lo que se ejecutó.
5. **Eficiencia y estilo:** aplicar el cambio mínimo suficiente, eliminar duplicidad demostrada y evitar trabajo que no mejore el producto.

Una prioridad inferior nunca invalida una superior. Ante contradicción, detener solo la operación afectada, identificar la fuente autoritativa y continuar tareas independientes.

## Fuentes de verdad

- Propietario: objetivos, requisitos, prioridad y autorización.
- Wix Apps: entidades y operaciones nativas de Bookings, Stores, eCommerce, Payments y Members.
- Wix CMS: entidades propias y proyecciones del proyecto.
- GitHub `main` + SHA: código versionado; no acredita sincronización con Wix.
- SharePoint: custodia documental y evidencias; no es ledger ni autoridad transaccional.
- Normativa y documentación oficial del proveedor: obligaciones y contratos externos.

SharePoint recibe copias documentales aprobadas desde Wix; no modifica ni sustituye los datos fuente. No crear bibliotecas alternativas, colecciones espejo ni circuitos de transporte paralelos.

## Desarrollo

- Una sola lógica de negocio para QA y operación. Fixtures/adaptadores sustituyen dependencias o efectos externos, nunca reglas, validaciones, permisos ni persistencia.
- Resolver causas raíz con el mínimo cambio suficiente. No duplicar writers, readers, validadores, contratos ni fuentes de verdad.
- Usar SDK V2, Velo Web Modules y DAL canónico. No introducir imports directos de `wix-data`, `suppressAuth`, `wix-users` ni módulos backend sustituidos.
- No asumir transacciones multi-documento en Wix Data.
- Autorización y validación en backend. No confiar en identidad, roles, precios, impuestos, totales o capabilities enviados por la interfaz.
- En `postMessage`, validar origen permitido, source, nonce y correlación; nunca usar `targetOrigin: "*"`.
- Dinero en unidades menores enteras y helpers canónicos. Aplicar idempotencia, locks recuperables, correlación y errores accionables.
- Ledgers, movimientos contabilizados y cierres finalizados son append-only. Rectificar mediante nuevos registros relacionados; no sobrescribir ni borrar hechos económicos o de auditoría.
- No registrar ni versionar secretos, tokens, datos de tarjeta o PII innecesaria.

## Efectos externos y fiscalidad

- No ejecutar cargos/capturas reales, notificaciones, automatizaciones, jobs, publicación, cambios de permisos, escrituras destructivas ni writers externos sin gate y autorización específica.
- Una etiqueta TEST/QA o un entorno Preview no demuestra aislamiento de datos, pagos, aplicaciones ni efectos externos. Verificar el entorno real antes de cualquier escritura.
- AEAT/Veri*Factu permanece aislada. No modificar sus módulos protegidos ni habilitar writers, comunicaciones o remisiones fiscales sin autorización y gates fiscales independientes.
- La integración Wix → Graph → SharePoint no se considera aceptada por existir código. Exige evidencia de Runtime, permisos efectivos, carga, read-back y conciliación.
- No bloquear pruebas generales de negocio por una capacidad fiscal diferida; mantener la frontera fiscal aislada.

## Verificación y entrega

1. Revalidar rama, HEAD, PR, checks y estado externo antes de intervenir.
2. Inspeccionar productores, consumidores, contrato, configuración y tests en el SHA actual.
3. Implementar un cambio acotado y añadir regresión cuando corresponda.
4. Ejecutar validaciones proporcionales y registrar comando, SHA y resultado literal.
5. Revisar diff y enlaces. No declarar Runtime, despliegue, permisos ni aceptación por CI offline.
6. Fusionar únicamente con rama actualizada, checks requeridos SUCCESS y GitHub `mergeable_state=clean`; verificar después el merge SHA y CI post-merge.
7. Actualizar [STATE-NOW](STATE-NOW.md) sustituyendo el estado anterior. Registrar cronología y evidencias detalladas en auditorías fechadas.

## Lenguaje de evidencia

- **VERIFICADO EN CÓDIGO:** inspección directa del SHA indicado.
- **EJECUTADO OFFLINE/CI:** prueba o workflow completado; indicar run y SHA.
- **VERIFICADO EN TENANT:** lectura directa de configuración, permisos o datos.
- **EJECUTADO EN RUNTIME:** operación observada en Wix Runtime o proveedor real.
- **NO COMPROBADO / NO EJECUTADO:** no existe evidencia suficiente.

No usar «completado», «funciona», «seguro», «desplegado» o «aceptado» sin delimitar qué se verificó. No inventar métricas, APIs, rutas, permisos, pruebas ni resultados.

Los contratos de reservas, TPV, CMS, QA, fiscalidad y SharePoint contienen sus reglas específicas. Este documento no las duplica.
