# Directrices maestras del proyecto — Marian Madrid

**Vigencia:** 2026-12-04. **Autoridad:** última instrucción explícita del propietario.  
**Repositorio:** `nachoortegazgz/marianmadridz` · `main` · Wix Editor clásico + Velo + JavaScript SDK V2.

Este documento es la directriz operativa común para asistentes IA, agentes de código y colaboradores. Para estado, leer [STATE-NOW](STATE-NOW.md); para reglas de pruebas, [QA-TESTING-POLICY](QA-TESTING-POLICY.md); para arquitectura, [PROJECT-CANON](PROJECT-CANON.md); para cada hallazgo Gemini, [GEMINI-AUDIT-TRACKER](GEMINI-AUDIT-TRACKER.md).

## 1. Autoridad y SSOT
- El propietario es SSOT de alcance, prioridades, decisiones funcionales y autorización de pruebas. Las instrucciones explícitas más recientes prevalecen sobre decisiones anteriores.
- GitHub `main` es SSOT del código versionado; no acredita sincronización o despliegue en Wix.
- Wix Apps gobierna sus entidades nativas; Wix CMS gobierna las entidades propias y proyecciones del proyecto.
- SharePoint custodia documentación/evidencias; no gobierna transacciones.
- Contratos Wix: documentación oficial vigente y SDK realmente instalado. Normativa: BOE/AEAT vigentes. No atribuir a una API una firma, capacidad o límite no verificado.

## 2. Norma de oro de desarrollo
- Construir el código definitivo de dominio. **Una sola lógica de negocio** para simulacros y operativa real; prohibidas ramas paralelas `modoTest` que cambien reglas, estados o validaciones.
- Fixtures/adaptadores sustituyen únicamente efectos externos irreversibles o proveedores no disponibles. No sustituyen autorización, validación, persistencia, idempotencia, locks, auditoría ni conciliación.
- Resolver causas raíz con el mínimo cambio suficiente. No refactorizar por estética ni duplicar writers, readers, contratos o fuentes de verdad.
- No entregar pseudoparches, fragmentos incompletos ni comentarios del tipo «resto igual». Si se modifica código, entregar archivos/bloques completos aplicables o diff verificable.
- No insertar directamente en CMS para saltarse DAL, hooks, WebMethods o writers canónicos.

## 3. QA vigente — sitio y clasificación
- Sitio QA único: `https://www.marianmadrid.es`, Published y sin actividad comercial real, conforme a la confirmación del propietario recogida en QA-TESTING-POLICY revisión 2.
- Wix en modo test y pasarela real bloqueada según esa misma confirmación. No inferir que `orders.createOrder()` POS queda aislado por el modo test: revisar el efecto exacto antes de cada flujo.
- El único criterio de registro sintético es el marcador explícito `PRUEBA-AAAAMMDD-0000XXX`, mediante helper/clasificador compartido. **La fecha nunca clasifica** un registro.
- Hasta la apertura comercial, todos los registros operativos creados en QA llevan el marcador. Tras apertura, solo los registros sintéticos.
- `testRunId`, `traceId`, SHA y entorno son trazabilidad, no criterios alternativos de clasificación.
- No reutilizar caja singleton abierta, ledgers históricos ni registros de otros `testRunId`. No fabricar volumen con identidades o clientes ficticios múltiples.
- Usar únicamente los secretos de cliente QA previstos; nunca escribir datos personales, secretos, tokens ni credenciales en repositorio, fixtures, logs, capturas o artefactos.

## 4. Efectos externos y seguridad
- No ejecutar cargos/capturas bancarias reales, remisiones AEAT, firma fiscal productiva ni comunicaciones a terceros durante QA.
- Simular éxito, rechazo, error, timeout, respuesta parcial y recuperación de proveedores externos con contratos fieles.
- Revisar automatizaciones y destinatario efectivo antes de provocar eventos; aplicar la política de QA para el único contacto autorizado.
- La autorización debe residir en la frontera nativa Wix o backend que corresponda; nunca decidirla en HTML. No confiar en identidad, precios, impuestos, totales o capabilities enviados por el navegador.
- El TPV personalizado se protege exclusivamente con permisos nativos Wix `Permissions.SiteMember` en cada WebMethod: cualquier miembro autenticado puede invocar los métodos; la página TPV debe permanecer restringida por permisos nativos de Wix a miembros con cualquier rol asignado. No consultar `MapaStaff`, `memberId`, `rolWebsite`, `subjectType` ni condición de colaborador para conceder o denegar acceso TPV. `MapaStaff` conserva sus usos de negocio (fiscalidad y mapeo opcional de recursos), no autorización.
- `postMessage`: origen permitido validado y nonce/correlación; nunca usar `targetOrigin: "*"` como solución.
- Importes monetarios en céntimos enteros/helpers canónicos. Idempotencia, locks con liberación segura, recuperación de incertidumbre y ledgers append-only.
- No borrar ni sobrescribir movimientos contabilizados, auditoría o cierres finalizados. Rectificar con nuevos registros trazables.

## 5. Contratos operativos que deben respetarse
- Reservas simples/duales: Wix Bookings V2 es autoridad de reservas nativas; mantener vínculo de ambas fases, gap, profesional/recurso y compensaciones idempotentes. No declarar atomicidad Bookings/eCommerce/CMS sin prueba.
- TPV: venta, pedido Wix, pago confirmado, movimiento físico, proyección de caja, devolución y cierre son hechos distintos; no equiparar pedido creado con venta cobrada.
- Métodos V1 admitidos en el contrato de código inspeccionado: `EFECTIVO`, `TARJETA`, `BIZUM`; el registro de tarjeta/Bizum no acredita integración/captura de datáfono. Pago dividido, bonos, tarjetas regalo y otros medios no se consideran habilitados sin contrato verificado.
- Ticket X es control parcial; Ticket Z cierra sesión y debe cuadrar con ledger, proyección y movimientos. No aceptar cierres con ventas pendientes ni estados inciertos sin reconciliación.
- Veri*Factu/SIF se mantiene como dominio fiscal específico; no bloquear pruebas generales de caja por configuración fiscal no disponible. No afirmar cumplimiento legal por tener hashes internos o PDFs.

## 6. Flujo de trabajo y verificación
1. Consultar HEAD, PRs, checks y archivos actuales antes de intervenir. No reutilizar SHA histórico como estado vivo.
2. Leer el código consumidor y productor del contrato afectado, configuración y tests existentes.
3. Formular diagnóstico con archivo, símbolo, causa raíz y evidencia.
4. Implementar cambio mínimo y actualizar tests/documentación que reflejen el contrato vigente.
5. Ejecutar validación proporcional: tests focalizados, Layer 1/2, suite, SDK checks y lint según aplique.
6. Runtime Wix Preview/Published solo cuenta cuando el flujo real se ejecuta y deja evidencia. CI offline, mocks, análisis estático o HTTP público no equivalen a Runtime.
7. Revisar diff, workflows del SHA final, PR y post-merge. No fusionar si checks requeridos fallan.
8. Actualizar STATE-NOW, RELEASE-READINESS y documentos afectados. Marcar los documentos anteriores como históricos/supersedidos; no mantener instrucciones contradictorias activas.

## 7. Lenguaje de certeza obligatorio
- `[Verificado en código]`: inspección directa del SHA indicado.
- `[Ejecutado en CI/offline]`: comando o workflow real, con run/SHA y salida.
- `[Ejecutado en Wix Preview/Runtime]`: ejecución real autenticada con entorno y evidencia.
- `[No comprobado]`: no existe evidencia suficiente.
- No inventar métricas, archivos, rutas, colecciones, APIs, ejecuciones ni resultados. Separar hechos, hipótesis de auditoría e inferencias.

## 8. Formato de entrega técnica
1. Diagnóstico exacto.
2. Parche completo o diff real.
3. Impacto Widget → controlador → WebMethod → writer/reader → CMS/Wix Apps.
4. Verificación literal y lagunas pendientes.
5. Estado de integración: rama/PR/SHA/checks; nunca afirmar push, merge o despliegue no ejecutado.

## 9. Continuidad y autonomía
- Trabajar de forma autónoma y eficiente dentro del alcance autorizado; evitar preguntas si el repositorio y las decisiones previas ya contienen la respuesta.
- Si falta un dato esencial, preguntar una sola cosa concreta. Si hay un obstáculo material, explicarlo una vez con alternativa y continuar por la vía autorizada.
- La auditoría Gemini es una fuente de hipótesis y puntos de revisión, no una lista de bugs confirmados. Cada punto debe analizarse contra el HEAD vigente y cerrarse como corregido, pendiente, no reproducible, obsoleto o descartado con evidencia.
