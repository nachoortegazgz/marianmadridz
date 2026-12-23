> **Rectificación de precedencia — 2026-12-21 (instrucción vigente del propietario):** este documento contiene directrices históricas subordinadas a [AGENTE](../AGENTE.md) y [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md). Quedan **SUPERSEDIDAS** las afirmaciones de §3 que declaran que el sitio es exclusivamente QA o que no puede contener actividad comercial real. Sigue vigente la regla de que la fecha, el dominio, el importe o el estado no clasifican un registro como QA: solo lo hacen el marcador y la trazabilidad explícitos definidos en QA-TESTING-POLICY. El objetivo del proyecto es un sitio destinado a actividad profesional real. Las pruebas deben utilizar la misma lógica de dominio que la operativa; solo se aíslan efectos externos irreversibles o no autorizados. Cualquier separación temporal de efectos externos debe seguir la instrucción vigente del propietario y nunca alterar reglas de negocio. No usar la antigua clasificación QA para relajar seguridad, fiscalidad, permisos, integridad o trazabilidad. Revalidar estado Wix/entorno antes de cualquier operación y consultar la política QA vigente.

# Directrices maestras del proyecto — Marian Madrid

> **Directriz operativa vigente 2026-12-23:** no utilizar Wix CLI Preview ni fallback automatizado. Smoke público LIVE anónimo/read-only. Wix Editor Preview autenticado mediante workflow manual `workflow_dispatch`, read-only por defecto. Escrituras E2E solo en modo manual explícito y con todas las precondiciones de [QA-TESTING-POLICY](QA-TESTING-POLICY.md): Sandbox CMS confirmado visualmente, efectos externos contenidos, autorización expresa y reconocimiento de que Wix App collections siguen LIVE. Los flags son atestaciones, no pruebas de aislamiento.

**Baseline de arquitectura e invariantes:** 2026-12-06. **Addenda operativas:** 2026-12-12 y posteriores, según la instrucción explícita más reciente del propietario. **Autoridad:** propietario.  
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

## 3. DIRECTRIZ HISTÓRICA SUPERSEDIDA — naturaleza del sitio y clasificación QA

- **`https://www.marianmadrid.es` es el único sitio del proyecto y el destino previsto para actividad profesional real.** Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`. En la última consulta Wix documentada (2026-12-13) el sitio figura `Draft`; el último smoke público anónimo/read-only documentado (2026-12-11, run `48867793483`) devolvió HTTP 404 en `/` y no detectó contenedores Wix. La causa exacta del 404 y la asignación efectiva del dominio al sitio no están verificadas. No afirmar que la URL pública responde hasta obtener un smoke satisfactorio.
- **Supersedida:** la clasificación permanente del sitio como exclusivamente QA y la prohibición de actividad profesional real. El objetivo vigente es operación profesional real. La clasificación QA de cada registro sigue dependiendo de marcadores explícitos; no se infiere por fecha, dominio, importe, entorno o estado.
- **Publicación y Test Site:** el estado `Draft` no demuestra por sí solo si el sitio fue publicado alguna vez. Wix Help Center exige que el sitio haya sido publicado al menos una vez antes de crear un Test Site. Por tanto, `?rc=test-site` no se considera disponible hasta comprobar esa precondición. No confundir Test Site con Wix Editor Preview normal. Además, la documentación oficial `Test Site Considerations` confirma que la revisión publicada y la revisión Test Site comparten una única base de datos CMS: las escrituras de cualquiera afectan a ambas. Los Scheduled Jobs de la revisión publicada siguen ejecutándose; los definidos solo en Test Site no. Antes de publicar por primera vez deben estar aisladas las mutaciones y notificaciones de crons y eventos backend. La política vigente prohíbe Wix CLI Preview y permite únicamente el workflow manual de Editor Preview read-only descrito en `QA-TESTING-POLICY.md`.
- No crear ni exigir un segundo sitio QA. No volver a introducir advertencias, bloqueos o procedimientos basados en la hipótesis de que este sitio atiende clientes reales o contiene actividad comercial real.
- Toda operación ejecutada en este sitio dentro del proyecto es una operación QA. Cada nuevo registro de negocio debe llevar el marcador `QA-AAAAMMDD-XXXXXXX`, generado y validado por `qaRecordMarker.js`; se propaga a campos de clasificación/descripcion correlacionados, nunca prefijando GUIDs nativos. Los marcadores históricos `PRUEBA-` siguen siendo legibles. **La fecha nunca clasifica** un registro.
- `testRunId`, `traceId`, SHA y entorno son metadatos de trazabilidad, no clasificadores alternativos.
- **Excepción Draft aprobada 2026-12-16:** los marcadores y metadatos se aplican a registros nuevos; no son requisito retroactivo para editar/borrar registros existentes durante mantenimiento Draft autorizado. No exigir `recordNature/testRunId` retroactivos.
- No reutilizar sesiones singleton abiertas ni registros de otro `testRunId`; reconciliar mediante el flujo canónico. No fabricar identidades de clientes múltiples: usar la identidad QA autorizada.
- Proteger secretos, tokens y datos personales: nunca incluirlos en el repositorio, fixtures versionados, logs, capturas o artefactos.

### 3.1 Mantenimiento CMS Draft — directriz vigente 2026-12-16

- PR #1404/#1405 integran política, hooks, DAL administrativo y WebMethods; evidencia en [auditoría CMS Draft](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md).
- En Draft se permite CRUD individual controlado en las 16 colecciones propias allowlisted, sujeto a guards server-side.
- No se requiere backup persistente, snapshot CMS recuperable ni campos retroactivos `recordNature/testRunId` para registros existentes.
- No modificar colecciones Wix Apps ni decidir autorización desde frontend/`postMessage`. Los WebMethods TPV usan el contrato específico de transporte y guard server-side descrito en §4; `Permissions.Anyone` no concede por sí solo acceso a los datos.
- CMS Editor exige `siteOwner`; WebMethods exigen autorización staff y `MarianManager`.
- En `PRODUCTION_LOCKED` se rechazan todas las excepciones Draft, incluso para `siteOwner`.
- Se mantienen restricciones append-only, fiscales, laborales y contables. No usar `RegistroIntegracion` ni `ControlOperativo` como almacén de snapshots.

## 4. Efectos externos y seguridad
- **TPV — acceso [integrado en main por PR #1637, Runtime pendiente]:** los WebMethods TPV declaran `Permissions.Anyone` solo como frontera de transporte. MEMBER se autoriza en backend comparando el subject ID con el miembro actual y validando `currentMember.getRoles()`; solo se aceptan los títulos exactos `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`. El sistema Wix `Admin` (propiedad `name`) habilita gerencia. USER colaborador mantiene la identidad conectada Bookings Staff y allowlist `ROL_WEBSITE`; USER con rol sistema Admin puede operar como propietario. Cierre Z y migraciones exigen `requireTpvMarianManager`. No se confía en roles del navegador. La visibilidad nativa de página es independiente y no sustituye al guard. Runtime autenticado sigue pendiente.

- No ejecutar cargos/capturas bancarias reales, remisiones AEAT, firma fiscal productiva ni comunicaciones a terceros durante QA.
- Simular éxito, rechazo, error, timeout, respuesta parcial y recuperación de proveedores externos con contratos fieles.
- Revisar automatizaciones y destinatario efectivo antes de provocar eventos; aplicar la política de QA para el único contacto autorizado.
- La autorización debe residir en la frontera Wix/backend que corresponda; nunca decidirla en HTML. No confiar en identidad, precios, impuestos, totales o capabilities enviados por el navegador.
- `postMessage`: origen permitido validado y nonce/correlación; nunca usar `targetOrigin: "*"` como solución.
- Importes monetarios en céntimos enteros/helpers canónicos. Idempotencia, locks con liberación segura, recuperación de incertidumbre y ledgers append-only.
- No borrar ni sobrescribir movimientos contabilizados, auditoría o cierres finalizados. Rectificar con nuevos registros trazables.

## 5. Contratos operativos que deben respetarse
- Reservas simples/duales: Wix Bookings V2 es autoridad de reservas nativas; mantener vínculo de ambas fases, gap, profesional/recurso y compensaciones idempotentes. No declarar atomicidad Bookings/eCommerce/CMS sin prueba.
- TPV: venta, pedido Wix, pago confirmado, movimiento físico, proyección de caja, devolución y cierre son hechos distintos; no equiparar pedido creado con venta cobrada.
- Métodos TPV V1: `EFECTIVO`, `TARJETA` y `BIZUM`. Los pagos parciales secuenciales de distintos medios se aplican sobre una venta y un pedido Wix únicos; cada parcial se confirma/registrar por separado. No se admite un lote simultáneo de varios medios. Tarjeta/Bizum requieren confirmación y referencia externa; Wix registra el pago offline, no realiza la captura. Bonos y tarjetas regalo siguen fuera de alcance.
- Ticket X es control parcial. **Cierre Z es siempre una acción manual y explícita del profesional**; nunca se dispara automáticamente por hora, fin de jornada, cierre de navegador ni último cobro. El profesional declara el arqueo completo desglosado por cada medio de pago habilitado. El sistema compara cada medio por separado con los registros de la sesión. Si el primer conteo presenta diferencias, solicita un segundo conteo completo de todos los medios. Si el segundo conteo también difiere, el cierre se completa tomando como verdad las cantidades declaradas en ese segundo conteo y conserva las diferencias como evidencia/auditoría; no sustituye el segundo conteo por el esperado del sistema. En efectivo, el profesional retira el excedente/ganancia y deja en el cajón el fondo que declara conservar. El cierre Z debe dejar trazabilidad del fondo retenido, efectivo retirado y desglose de medios. No cerrar con pagos/operaciones de resultado incierto sin reconciliación.
- Veri*Factu/SIF se mantiene como dominio fiscal específico; no bloquear pruebas generales de caja por configuración fiscal no disponible. No afirmar cumplimiento legal por tener hashes internos o PDFs.

## 6. Flujo de trabajo y verificación
1. Consultar HEAD, PRs, checks y archivos actuales antes de intervenir. No reutilizar SHA histórico como estado vivo.
2. Leer el código consumidor y productor del contrato afectado, configuración y tests existentes.
3. Formular diagnóstico con archivo, símbolo, causa raíz y evidencia.
4. Implementar cambio mínimo y actualizar tests/documentación que reflejen el contrato vigente.
5. Ejecutar validación proporcional: tests focalizados, Layer 1/2, suite, SDK checks y lint según aplique.
6. Runtime Wix Preview/dominio público solo cuenta cuando el flujo real se ejecuta y deja evidencia. CI offline, mocks, análisis estático o HTTP público no equivalen a Runtime.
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


## 10. Método de ejecución por micro-lotes (obligatorio)

Para acelerar sin aumentar regresiones, cada sesión trabaja un solo lote atómico de 2–4 archivos acoplados como máximo. No se combinan backend, HTML, CMS y Runtime en un mismo parche. Los lotes se ejecutan en fix/mvp-hardening y se integran mediante PR.

Cierre obligatorio de cada lote:
1. Contrato e invariantes.
2. Test de regresión que demuestre RED sobre el SHA base cuando el bug sea reproducible.
3. Patch mínimo con diff completo.
4. Test focalizado mediante el runner realmente disponible; después npm test y npm run lint cuando corresponda.
5. Revisión de diff y consumidores.
6. Commit separado, SHA y CI.
7. Actualización del estado sin trasladar PASS offline a Runtime.

No afirmar que se ejecutó un comando si solo se redactó. No inventar npm run test:filter: inspeccionar src/backend/tests/run-all.mjs y el mecanismo de carga para determinar el comando focalizado correcto.

La regla de pares de contrato, la extracción/sintaxis de scripts #html*.txt, el Packet de Fallo Runtime y los prompts aprobados están en los apartados 7–8 del plan maestro.

## 11. Invariantes adicionales para asistentes de código

- Prohibido || 0, || "", return true o defaults que conviertan dato ausente/ambiguo en importe, texto o éxito. Validar y emitir error tipado/accionable.
- No usar wix-data legacy en backend nuevo; confirmar paquetes SDK V2 y DAL vigente antes de importar.
- No escribir `ownerToken` ni `recordNature` en raíz cuando la política de datos lo prohíba. La reconciliación del singleton `CajaActual` ya no usa `recordNature` como criterio: aplica elegibilidad estructural, cero actividad económica, validación bajo lock y comprobación de ledgers sin marcador QA. No reintroducir dependencia de ese campo.
- eventLog.js permanece fail-closed. No relajar configuración fiscal ni escritores SIF.
- postMessage conserva allowlist, validación de source, nonce, bridgeId y correlación; nunca wildcard.
- Reutilizar helpers SSOT; eliminar validadores duplicados solo tras verificar compatibilidad y consumidores.
- No marcar producción lista por npm test o ESLint. GO exige gates por capa y evidencia Wix Runtime/fiscal/propietario según corresponda.
