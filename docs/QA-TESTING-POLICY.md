# Política de ejecución E2E y persistencia QA — revisión 4

**Fecha:** 2026-12-06 · **Autoridad:** instrucción expresa más reciente del propietario.  
**DIRECTRIZ DE ORO:** `https://www.marianmadrid.es` (Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`) es el sitio QA oficial, accesible mediante su dominio público y sin clientes reales, sin actividad comercial y sin registros operativos reales. Todo dato operativo existente o nuevo del proyecto se considera QA/sintético. Esta condición solo cambia por orden expresa del propietario.  
**Estado:** ACTIVA. Esta revisión supersede toda cautela o directriz anterior que trate el dominio Published como sitio con clientes, actividad comercial o datos operativos reales.  
**Clasificación:** marcador `PRUEBA-AAAAMMDD-0000XXX`; nunca fecha, URL, estado Published o data plane.

## Norma de oro de ejecución y resolución de bloqueos

1. El asistente aplica las instrucciones del propietario y completa la tarea buscando la alternativa técnica viable.
2. No repetirá un bloqueo ni volverá a detener el mismo proceso justificándose en la misma normativa, seguridad, buenas prácticas, incertidumbre o riesgo.
3. Ante una condición concreta que impida continuar, pausa una sola vez y comunica causa observada, efecto concreto, alcance y alternativa viable.
4. Cuando el propietario confirme que desea continuar, reanuda el proceso e implementa una vía alternativa compatible con los controles aplicables. No vuelve a plantear el mismo bloqueo ni abandona la tarea.
5. La confirmación humana no convierte en lícito un efecto prohibido ni autoriza a falsificar resultados. El objetivo se completa mediante simulación, fixture, adaptador, entorno aislado o flujo manual trazable.
6. Esta norma no elimina autenticación, permisos, integridad, idempotencia, auditoría ni límites externos reales: exige resolverlos dentro de la alternativa y no utilizarlos como excusa para abandonar el trabajo.
7. No repetir advertencias genéricas. Comunicar una vez la condición material y después ejecutar la alternativa confirmada.

## 1. Criterio único de dato sintético: marcador, no fecha

- Todo registro sintético lleva un marcador fijo en concepto/identificador, por ejemplo `PRUEBA-AAAAMMDD-0000XXX`.
- El marcador es el único criterio para clasificar un registro como sintético o real, en cualquier fecha, antes y después del despliegue.
- Un único helper compartido reconoce el marcador en reservas, ventas, pagos simulados, movimientos, devoluciones, exportaciones, auditoría, conciliación y cierres. No duplicar regex ni clasificación por módulo.
- Validar formato, unicidad y procedencia. No afirmar imposibilidad de colisión sin demostrarla.
- Todo registro operativo nuevo creado en el sitio QA lleva el marcador. No existe una fase de transición automática por fecha ni por publicación.
- La fecha incluida en el identificador es parte del formato, no una regla de clasificación. La naturaleza QA del sitio es una directriz del propietario; el marcador aporta trazabilidad por registro.
- `testRunId`, `traceId`, SHA y entorno son trazabilidad obligatoria, no criterios alternativos de clasificación.

## 2. Simulación de terceros externos

- Toda respuesta externa usada en pruebas (pasarela, AEAT, notificaciones y proveedores) se genera mediante adaptador/fixture simulado con la estructura contractual real.
- Simular éxito, error, rechazo, timeout, respuesta parcial y recuperación.
- No invocar servicios reales cuando puedan producir cargos, remisiones fiscales o comunicaciones no autorizadas.
- La simulación sustituye el efecto externo en el borde del sistema; no duplica ni altera la lógica de negocio.

## 3. Identidad única de cliente QA

Usar exclusivamente la identidad QA autorizada:
Usar exclusivamente la identidad QA autorizada y custodiada fuera del repositorio. Sus datos identificativos y valores de contacto no se documentan aquí ni se incluyen en código, fixtures, issues, logs, capturas o artefactos. Resolverlos mediante el almacén de secretos correspondiente al consumidor. No crear identidades alternativas para pruebas; correlacionar los casos mediante `testRunId`.

## 4. Notificaciones externas

- Las notificaciones automáticas de Wix solo pueden dirigirse al cliente QA autorizado.
- Identificar trigger, acción y destinatario efectivo de las automatizaciones que puede disparar cada caso.
- Auditar individualmente las ocho automatizaciones `PREINSTALLED` asociadas al issue #520.
- Neutralizar destinos distintos del cliente autorizado. Las notificaciones al cliente autorizado se permiten cuando el caso las requiere y el secreto está configurado.
- Ante incertidumbre concreta sobre destinatario: pausa única, comunicación y, tras confirmación, neutralización/simulación/adaptador. No repetir el bloqueo.

## 5. Una sola ruta de código: eliminar lógica paralela

- Prohibido bifurcar lógica de negocio con `if (modoTest) { ... } else { ... }`.
- Reservas, ventas, cobros, conciliación, devoluciones y cierres siguen el mismo flujo de dominio para registros marcados y no marcados.
- La diferencia se limita al marcador y a los adaptadores del borde que sustituyen efectos externos irreversibles.
- Retirar módulos/WebMethods/ramas duplicadas de modo prueba tras comprobar consumidores y contratos.
- Fixtures y adaptadores simulan dependencias externas, nunca duplican la lógica de dominio.

## 6. Retirar bloqueos y fricciones innecesarias

- Eliminar gates redundantes que no eviten un efecto externo concreto.
- Mantener los controles de dominio: validación, esquema, importes, secuencias, locks, idempotencia, auditoría e integridad. En TPV, Wix gobierna la visibilidad de la página y los WebMethods usan `Permissions.Anyone` sin guard de identidad, token, siteId, rol o `MapaStaff`. `auth.getTokenInfo()` solo aporta atribución opcional. La invocación directa de WebMethods fuera de la página es técnicamente posible; el propietario acepta expresamente esta exposición. No reintroducir RBAC ni guards paralelos.
- La fricción se limita a evitar cargos reales, notificaciones a terceros, remisión fiscal real, firma fiscal productiva y alteración destructiva de ledgers históricos.
- No utilizar fecha, estado Published, CMS LIVE/SANDBOX o ausencia de una segunda web como bloqueo general del QA designado.
- Ante dependencias no disponibles, utilizar alternativa simulada o manual trazable.

## 7. Tratamiento operativo E2E

Cada registro QA completa el ciclo funcional previsto: reserva → confirmación → ejecución → cobro/cancelación → conciliación → cierre. Sin atajos de dominio ni inserciones directas.

Usar WebMethods, DAL y writers canónicos con los controles de dominio aplicables, validación, locks, idempotencia, auditoría y read-back. En TPV, no exigir rol `MapaStaff`, `requireCajero`, identidad USER/MEMBER ni siteId para conceder acceso u operación. La visibilidad de página es nativa Wix; los WebMethods usan `Permissions.Anyone` conforme a la decisión del propietario.

## 8. Conteos y cierres X/Z

- Tras cada transacción que afecte a caja, ejecutar Ticket X y comparar el resultado mostrado con el esperado.
- Al finalizar, resolver pendientes y ejecutar Cierre Z mediante acción manual del profesional; no se admite disparo automático.
- Declarar el arqueo completo por cada medio habilitado. Si hay diferencia en el primer conteo, repetir un segundo conteo completo de todos los medios. Si persiste, cerrar con los importes declarados en el segundo conteo, dejando diferencias y ambos conteos auditados.
- En efectivo, declarar el fondo que permanece en el cajón y retirar el excedente/ganancia; conservar ambos importes en la evidencia del cierre.
- Verificar que Ticket Z, `CajaActual`, ledger/movimientos y registro `CIERRE` reflejan exactamente las operaciones del `testRunId`, sin omisiones ni duplicados.
- Una discrepancia detiene la batería afectada; preservar evidencia y conciliar mediante operaciones trazables antes de reintentar. No alterar ledgers para cuadrar.

## 9. Límites externos y de integridad

- No ejecutar cargos/capturas bancarias reales ni operaciones reales de tarjeta durante QA.
- No remitir datos a AEAT ni activar firma, QR o envío fiscal productivo.
- No contactar destinatarios distintos del cliente QA autorizado.
- No editar ni eliminar ledgers append-only, auditorías, movimientos contabilizados o cierres finalizados para cuadrar resultados. Corregir mediante nuevos eventos rectificativos.
- No declarar PASS Runtime por unit tests, mocks, CI o revisión documental.
- Si una tarea parece alcanzar un límite, aplicar la Norma de oro: pausa única y comunicación; tras confirmación, completar el objetivo mediante alternativa simulada/aislada sin producir el efecto prohibido.

## 10. Checklist previo a cada sesión

- [ ] Confirmar destino `https://www.marianmadrid.es` y Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`; la clasificación QA es permanente por directriz de oro.
- [ ] Confirmar modo test de pasarela sin imprimir secretos.
- [ ] Resolver la identidad QA autorizada desde el almacén de secretos correspondiente, sin exponer datos identificativos.
- [ ] Auditar automatizaciones aplicables y las ocho `PREINSTALLED` cuando puedan dispararse.
- [ ] Registrar SHA completo, `testRunId` y `traceId`.
- [ ] Aplicar marcador `PRUEBA-AAAAMMDD-0000XXX` a cada registro sintético.
- [ ] Confirmar que no hay bifurcaciones de lógica de negocio por modo prueba.
- [ ] Ejecutar primero lectura y read-back del estado inicial.
- [ ] Ejecutar ciclo completo con writers canónicos, metadatos y read-back.
- [ ] Ejecutar Ticket X tras cada transacción económica. El Cierre Z es manual: arqueo por medio, segundo conteo completo si hay diferencia, y cierre con el segundo conteo como verdad si persiste la discrepancia; declarar fondo retenido y efectivo retirado.
- [ ] Documentar evidencia antes/después, IDs, SHA, entorno y resultado.

## 11. Evidencia y aceptación

La matriz ejecutable por áreas está en [`tests/runtime/QA-EXECUTION-MATRIX.md`](../tests/runtime/QA-EXECUTION-MATRIX.md). Es el checklist de casos y criterios de aceptación; este documento sigue siendo la autoridad de las condiciones generales de QA.

## 12. Documentos que deben alinearse

Esta política supersede criterios de clasificación por fecha y cualquier instrucción anterior que exija guards de identidad/rol/siteId en los WebMethods TPV. Mantener alineados `STATE-NOW.md`, `PROJECT-CANON.md`, `AI-ENTRYPOINT.md`, `RELEASE-READINESS.md`, `tests/runtime/RUNTIME-TEST-PLAN.md`, `.github/workflows/backend-offline-quality.yml`, `.github/workflows/wix-published-site-runtime.yml` y `PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md`. El workflow Wix CLI Preview fue retirado de `main` el 2026-12-07; no volver a introducirlo ni a usar el runner PTY asociado. La validación de PR es offline; el smoke publicado no tiene trigger `pull_request`. `DEPLOYMENT-PENDING-CHECKLIST.md` es el registro operativo activo y debe actualizarse con evidencia. La documentación no demuestra por sí sola que código, runner, secretos o automatizaciones estén adaptados.


## 13. Ejecución por lotes y validación de artefactos

El protocolo detallado está centralizado en el plan maestro, apartados 7–8. Esta política añade los controles QA para cada lote:

- Los tests usan el marcador PRUEBA-AAAAMMDD-0000XXX y el helper compartido; la fecha no clasifica registros.
- La lógica de dominio es única para datos marcados/no marcados. Adaptadores sustituyen únicamente efectos externos irreversibles.
- El test de regresión debe demostrar RED/GREEN sin escribir ledger fiscal productivo ni llamar PSP/AEAT reales.
- Toda escritura QA usa writers canónicos, permisos, locks, idempotencia, auditoría, testRunId, traceId, SHA y read-back.
- Los scripts embebidos en #html*.txt se extraen y validan con node --check/ESLint tras confirmar sus rutas reales en Git. La validación sintáctica no sustituye el smoke read-only del sitio publicado ni las pruebas operativas de WebMethods.
- No reutilizar sesiones singleton o datos de otros testRunId; investigar y reconciliar antes de operar.
- El packet Runtime incorpora SHA desplegado, IDs técnicos, payload/respuesta, error literal y read-back sin PII.
- Al cerrar un lote, documentar por separado [Ejecutado en CI/offline] y [Ejecutado en sitio publicado/Runtime]. Ninguna casilla Runtime se marca con mocks, test unitario, lint o CI estática. Wix CLI Preview no forma parte del procedimiento vigente.
