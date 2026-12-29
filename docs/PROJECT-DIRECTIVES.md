> **Rectificación de precedencia — 2026-12-21 (instrucción vigente del propietario):** este documento contiene directrices históricas subordinadas a [AGENTE](../AGENTE.md) y [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md). Quedan **SUPERSEDIDAS** las afirmaciones de §3 que declaran que el sitio es exclusivamente QA o que no puede contener actividad comercial real. Sigue vigente la regla de que la fecha, el dominio, el importe o el estado no clasifican un registro como QA: solo lo hacen el marcador y la trazabilidad explícitos definidos en QA-TESTING-POLICY. El objetivo del proyecto es un sitio destinado a actividad profesional real. Las pruebas deben utilizar la misma lógica de dominio que la operativa; solo se aíslan efectos externos irreversibles o no autorizados. Cualquier separación temporal de efectos externos debe seguir la instrucción vigente del propietario y nunca alterar reglas de negocio. No usar la antigua clasificación QA para relajar seguridad, fiscalidad, permisos, integridad o trazabilidad. Revalidar estado Wix/entorno antes de cualquier operación y consultar la política QA vigente.

# Directrices maestras del proyecto — Marian Madrid

## Addendum de decisiones de negocio consolidadas — 2026-12-29

Este addendum recoge decisiones funcionales vigentes del propietario. No acredita por sí mismo la configuración efectiva de Wix ni autoriza efectos externos.

- **Reservas duales:** F1 es visible, comercializable y pagada. F2 es auxiliar, no reservable por clientes, creada por backend tras F1, con el mismo recurso e inicio `F1.end + exposiciónDuracion`. No sustituir por Bookings multi-service.
- **Precio y depósito:** hasta 100 EUR inclusive, pago presencial por defecto; por encima de 100 EUR, depósito online del 30% y saldo restante en TPV. La política está decidida; la configuración de cada servicio Bookings debe leerse en Wix antes de afirmar que está aplicada.
- **TPV MVP:** efectivo, tarjeta externa, Bizum, pagos mixtos secuenciales, devoluciones en efectivo, movimientos, arqueo X, cierre Z e histórico. No convertir pagos mixtos en un batch atómico.
- **Caja:** 300 EUR es el importe de referencia de apertura, no autorización para inicializar. Requiere recuento físico y confirmación del efectivo real.
- **Cierre Z:** `tpvCierres.web.js` es el único responsable; la fuente de movimientos es `MovimientosCaja`; `HistoricoCierresZ` es read-only; ante discrepancia prevalece el segundo recuento.
- **Roles TPV:** `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; la autorización se decide en servidor, sin duplicar guards ni confiar en roles enviados por cliente.
- **QA:** Test Site `?rc=test-site` comparte CMS LIVE y no es sandbox. Nuevos registros sintéticos requieren marcador explícito `PRUEBA-AAAAMMDD-XXXXXXX`; no autogenerar marcadores ni crear colecciones/bibliotecas QA paralelas.
- **SharePoint/M365:** SharePoint custodia documentos/evidencias, no transacciones. Writer Graph deshabilitado por defecto; Power Automate se limita a alertas/conciliación aprobadas.
- **Fiscal:** Veri*Factu fuera del MVP; `TEST_EXTERNAL` únicamente; producción fiscal bloqueada. El builder AEAT runtime no admite `LOCAL_FIXTURE`; conservar XML golden como fixture estático de CI y mantener íntegros los artefactos oficiales AEAT/SIF/QR.
- **Ejecución de desarrollo:** #2211 establece AVANZAR POR DEFECTO y permite mutaciones de código/documentación/datos sintéticos cuando el destino es realmente aislado. El Test Site comparte CMS LIVE, por lo que no se considera aislado para escrituras/borrados de datos compartidos; siguen vigentes los gates para datos comerciales y efectos reales.
- **Efectos externos:** no activar cobros/capturas reales, notificaciones, automatizaciones, jobs, writers externos, remisiones AEAT, ACL/secrets ni publicación sin autorización y gates explícitos.

**Restricción específica vigente:** la integración Git autorizada no equivale a autorización para activar jobs o writers financieros. PR #2176 (recuperación programada TPV) permanece sin merge hasta autorización específica, actualización con main y CI sobre SHA final.



> **Directriz de entorno vigente 2026-12-24 (sustituye instrucciones históricas de Preview/Sandbox):** el destino de pruebas solicitado por el propietario es Wix Test Site `https://www.marianmadrid.es/?rc=test-site`, no Editor Preview ni Wix CLI Preview. Sandbox CMS fue eliminado: las colecciones CMS son LIVE y compartidas entre revisiones; `rc=test-site` no aísla datos. El propietario declara Payments en modo TEST/simulado, pero esto no acredita por sí solo el modo efectivo de cada proveedor ni autoriza capturas reales. Antes de cualquier escritura deben verificarse y contenerse efectos externos, automatizaciones, notificaciones y jobs; identificar registros QA explícitamente; aplicar autorización, idempotencia, read-back y conciliación. No exigir atestación Sandbox ni inventar aislamiento. Mantener operaciones read-only hasta satisfacer los gates y autorizaciones de la política QA vigente y el estado en [STATE-NOW](STATE-NOW.md).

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

## 3. Naturaleza del sitio, entorno de pruebas y clasificación QA

- **Sitio y destino de pruebas:** `https://www.marianmadrid.es`, Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`. GetSiteContext leído el 2026-12-24 confirma Published, Editor clásico y Velo activo. El destino solicitado para pruebas es `https://www.marianmadrid.es/?rc=test-site`; no sustituirlo por Editor Preview. El estado Published no acredita qué SHA está sincronizado ni la disponibilidad/funcionamiento Runtime del Test Site.
- **CMS:** decisión vigente del propietario (2026-12-24): Sandbox eliminado; las colecciones CMS son LIVE y compartidas. Las escrituras del Test Site pueden afectar a la misma base de datos utilizada por la revisión publicada. `rc=test-site`, flags y nombres de workflow no constituyen aislamiento de datos.
- **Pagos y efectos externos:** el propietario declara Payments en modo TEST/simulado. Esto no sustituye la verificación Runtime de cada proveedor/flujo ni autoriza cobros o capturas reales. No activar notificaciones, automatizaciones, jobs, writers externos ni remisiones fiscales sin gates explícitos y autorización. Antes de cualquier escritura se debe comprobar la contención efectiva de efectos, identidad/autorización, idempotencia, marcador PRUEBA, read-back y conciliación.
- **Clasificación de pruebas:** solo los registros creados expresamente como datos sintéticos se clasifican mediante el marcador canónico `PRUEBA-AAAAMMDD-XXXXXXX` y su trazabilidad. Se conserva compatibilidad con marcadores históricos `QA-...`. No clasificar registros por fecha, dominio, importe, entorno o estado. No etiquetar automáticamente toda actividad del sitio. Nunca prefijar GUIDs nativos.
- `testRunId`, `traceId`, SHA y entorno son metadatos de trazabilidad, no clasificadores alternativos.
- No reutilizar sesiones singleton abiertas ni registros de otro `testRunId`; reconciliar mediante el flujo canónico. No fabricar identidades de clientes múltiples: usar únicamente identidades QA autorizadas.
- Proteger secretos, tokens y datos personales: nunca incluirlos en el repositorio, fixtures versionados, logs, capturas o artefactos.

### 3.1 CMS propio — flujo ordinario

- Todas las operaciones CMS propias usan el DAL ordinario, sus validaciones y hooks de dominio. No existe un modo de mantenimiento Draft, CRUD administrativo paralelo, scope temporal ni bypass de hooks.
- Las operaciones permitidas se determinan por el contrato de cada colección y por las APIs/permisos nativos de Wix. No se crean excepciones generales para editar o borrar datos heredados.
- Se mantienen las restricciones append-only, singleton CajaActual, histórico Z, contabilidad, datos laborales y aislamiento AEAT. Las anotaciones QA usan exclusivamente el writer específico allowlisted y su esquema sintético; no habilitan CRUD genérico.

## 4. Efectos externos y seguridad
- **TPV — acceso [roles Wix en backend; Runtime pendiente]:** los WebMethods TPV declaran `Permissions.Anyone` solo como transporte. MEMBER y USER requieren identidad Wix activa y rol devuelto por `currentMember.getRoles()`. Wix devuelve roles de miembro más `{ name: "Admin" }` a propietarios/colaboradores con permisos administrativos y rechaza otras identidades USER. El resolver prioriza `ADMIN > PROPIETARIO > STAFF`; STAFF no puede ocultar permisos manager. Fallo de consulta o ausencia de rol permitido deniega acceso. Bookings Staff solo aporta atribución opcional; nunca autoriza. Cierre Z y migraciones exigen `requireTpvMarianManager`. No se confía en roles del navegador ni se mantiene un fallback de autorización por Bookings Staff/`ROL_WEBSITE`. La visibilidad nativa de página es independiente y no sustituye al guard. Runtime autenticado sigue pendiente.

- No ejecutar cargos/capturas bancarias reales, remisiones AEAT, firma fiscal productiva ni comunicaciones a terceros durante QA. Las pruebas sobre CMS LIVE compartido requieren autorización explícita, contención demostrada de efectos y datos QA identificados; el modo TEST declarado no se toma como prueba suficiente.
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
7. Revisar diff, workflows del SHA final, PR y post-merge. No fusionar si checks requeridos fallan. Cuando todos los checks requeridos estén SUCCESS, la PR esté actualizada con `main` y GitHub confirme `mergeable_state=clean`, fusionar automáticamente sin pedir validación humana adicional; esta es una autorización permanente del propietario. Si `main` avanza, reconciliar y repetir CI sobre el SHA resultante. Verificar después el merge SHA y el estado de `main`.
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
