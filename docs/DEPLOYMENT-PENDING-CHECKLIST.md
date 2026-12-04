> **Consolidación vigente 2026-12-04:** ver [plan y checklist de cierre MVP](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md). El snapshot histórico de este archivo no describe el HEAD actual: main al abrir PR #930=`517615e178287001b883a63448f08d174cf31908` (docs-only PR #929); baseline funcional=`fa4d457c384e8f617865badce6260cf911c4cd7d`; PR #927 MERGED, CI offline 116 suites / 1.028 PASS / 0 FAIL. Runtime sigue sin acreditarse; release NO-GO.  
> Diagnóstico CMS read-only actual: 3 compensaciones PENDING_RECOVERY; 2 CitasF2 PENDING_LEDGER; CajaActual PRUEBA/OPEN/ONLINE sin sessionId ni metadatos TPV runtime; TransaccionesTPV y MovimientosCaja vacías; MapaStaff no contiene el singleton recordType=CONFIG_SISTEMA (ID esperado CONFIG_SISTEMA_FISCAL). No ejecutar reconciliación destructiva ni escribir directamente en CMS.

# Plan de despliegue y checklist de aceptación

> **SNAPSHOT HISTÓRICO 2026-12-03 — revalidado parcialmente el 2026-12-04.** Los SHA, cifras CI, número de issues/PRs y lista de identidades de este documento pertenecen al corte indicado y no son métricas actuales. Para estado vivo consultar [STATE-NOW](STATE-NOW.md). La decisión de acceso TPV por roles nativos Wix y los pendientes CORR-02/04/05/07 están actualizados en el addendum final.

**Corte:** 2026-12-03 · **Rama base:** `main` · **SHA auditado:** `34053155d35466bcc535d7d3ce08b436b8693381`
**Estado:** CI offline verde; **NO-GO para despliegue comercial**. Según `docs/archive/2026-11/qa/QA-ENVIRONMENT-SSOT.md` y la directriz expresa del propietario, `www.marianmadrid.es` es el QA único del proyecto, sin actividad comercial real y con datos sintéticos. No se requiere un segundo sitio. El estado Published es metadato de publicación, no clasificación comercial del entorno. El almacén Wix CMS LIVE/SANDBOX debe seguir distinguiéndose del entorno funcional QA.
**Política QA y matriz de ejecución:** [QA-TESTING-POLICY](QA-TESTING-POLICY.md) · [QA-EXECUTION-MATRIX](../tests/runtime/QA-EXECUTION-MATRIX.md). Estos documentos sustituyen restricciones históricas de Sandbox obligatorio y bloqueo general de escrituras QA.
**Auditoría de issues:** [2026-12-03 — revisión individual de las 22 issues abiertas](audits/2026-12-03-open-issues-deployment-audit.md).

## Resumen ejecutivo

- CI del SHA `4a72c2cc`: [Backend offline quality gates — SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47203703742); [Secret scanning — SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47203703557). El resultado de 107 suites / 967 PASS pertenece al baseline anterior, no se atribuye al SHA actual.
- Pull requests abiertas: 0. PR #889/#890 y PR #894–#902 están fusionadas.
- Issues abiertas: 22. La revisión no cerró ninguna porque las candidatas con código corregido aún mantienen criterios de aceptación Runtime, conciliación o integración externa. #791 ya estaba cerrada.
- Se dejó el resultado en [#442](https://github.com/nachoortegazgz/marianmadridz/issues/442) y se actualizó [#173](https://github.com/nachoortegazgz/marianmadridz/issues/173): Capa 3 ya tiene implementación versionada; su configuración y entrega SharePoint siguen sin acreditarse.
- TPV-31: paginación de movimientos/auditoría conectada en código y cubierta por CI offline; Runtime pendiente.
- TPV-3: el ciclo de venta pendiente ha avanzado en código; la aceptación de read-back, pago/cancelación, inventario y auditoría en Runtime sigue pendiente.
- El lock común de CajaActual (#525) está integrado mediante PR #528; falta concurrencia Wix Runtime.
- El guard POS del webhook (#441) está integrado mediante PR #445; falta E2E y recuperación histórica.
- #523 tiene reconciliación de proyecciones canceladas en código actual; la recuperación financiera de cancelaciones pagadas y la entrega real de eventos siguen pendientes.
- El bloqueo transversal es completar aceptación Runtime y proteger efectos externos; el sitio QA y sus datos sintéticos están autorizados por el propietario.

## Plan de acción por fases

### Fase 0 — Higiene del repositorio y control del backlog

**Objetivo:** que GitHub y la documentación describan el estado real de `main`.

- [x] Obtener inventario de las 22 issues abiertas.
- [x] Consultar el estado de las PR abiertas: 0.
- [x] Contrastar el contenido y criterios de aceptación de las 22 issues con su historial disponible, commits/PR citados y estado de CI.
- [x] Registrar una auditoría individual con estado, evidencia, riesgo y siguiente acción por issue.
- [x] Diferenciar implementación integrada, validación offline y aceptación Wix Runtime.
- [x] Revalidar inventario tras las fusiones #898–#902; comentar el resultado en #442 y corregir en #173 la afirmación obsoleta de que no existe implementación Capa 3.
- [x] Mantener abiertas las issues con gates explícitos pendientes; #791 ya estaba cerrada.
- [ ] Mantener revisión incremental tras cada hito y revisión global antes de release.

**Criterio de salida:** inventario de 22 issues revalidado y documentado; comentarios de seguimiento actualizados; no cerrar una issue solo por merge/CI si su criterio incluye Runtime, conciliación o validación externa.

### Fase 1 — Preparación y control del entorno QA Wix

**Objetivo:** ejecutar pruebas autorizadas con datos identificables como QA y evitar efectos externos no deseados.

- [ ] Confirmar el SHA exacto desplegado en Wix Editor/Preview frente al SHA candidato de GitHub.
- [ ] Verificar el estado actual del sitio y la vía real de ejecución: Preview, Local Editor o sitio publicado.
- [x] Confirmar la clasificación funcional del sitio: QA único por SSOT del propietario; no se necesita segundo sitio.
- [x] Consultar Site Data Usage: 13 colecciones nativas, LIVE 268 elementos / 328.444 bytes, SANDBOX 0 elementos / 0 bytes (03-12-2026, `consistentRead=true`). LIVE identifica el almacén CMS del sitio QA, no producción comercial.
- [x] Entorno funcional QA confirmado por el propietario. LIVE es el almacén CMS del sitio QA; SANDBOX vacío no bloquea pruebas en el sitio ni acredita el data plane de una invocación Preview. Registrar el contexto efectivo de cada ejecución.
- [ ] Acordar un prefijo/fixture y `testRunId` para cada prueba, con identidad QA y correlación de registros.
- [ ] Antes de cada caso, identificar efectos secundarios: emails/SMS, automatizaciones, Bookings, Orders, Payments, inventario, caja, facturación, AEAT y hardware.
- [ ] Ejecutar primero pruebas read-only y comprobar read-back.
- [ ] Ejecutar escrituras sintéticas mediante los WebMethods/writers canónicos, con fixture y `testRunId`, read-back y recuperación definida. La autorización del propietario permite usar las colecciones LIVE del sitio QA porque sus datos operativos son ficticios; no hacer escrituras REST directas que eludan validaciones, permisos, locks o auditoría.
- [ ] No realizar cobros reales, remisiones AEAT, envíos a clientes, ni mutaciones de ledgers históricos durante QA.
- [ ] Conservar evidencia antes/después, IDs, SHA, identidad/rol, timestamps, `traceId` y `testRunId`.
- [ ] No borrar registros append-only; la limpieza de fixtures solo podrá realizarse sobre datos identificados y bajo un contrato reversible.

**Issues:** #435, #520, #434, #211.

**Criterio de salida:** cada caso de prueba tiene entorno, identidad, datos, efectos permitidos, rollback y read-back documentados. La clasificación QA del sitio está autorizada por el propietario; los efectos de Wix Apps, automatizaciones y proveedores externos deben comprobarse por separado.

### Fase 2 — Integridad financiera y TPV

**Orden de validación:**

1. [ ] Verificar lock común de `CajaActual`: dos writers concurrentes, idempotencia, fallo entre insert/proyección, timeout, expiración y recuperación. PR #528 está integrada; no reimplementar sin evidencia de defecto.
2. [ ] Validar venta pendiente: read-back del pedido Wix, pago offline/manual simulado, cancelación sin pago, variación/restauración de inventario ficticio, auditoría e idempotencia.
3. [ ] Verificar que Ticket X/Z y conciliación reflejan el ledger y bloquean divergencias.
4. [ ] Probar auditoría de EFECTIVO, TARJETA y BIZUM, incluyendo resultado persistido/error visible.
5. [ ] Probar exportación paginada de movimientos y auditoría con más de una página, cursor final, fallo de página, cursor repetido y cambios concurrentes.
6. [ ] Verificar devolución, reimpresión y conciliación del pedido sin duplicar movimientos.
7. [ ] Verificar en Wix la visibilidad nativa de la página TPV con un miembro que tenga cualquier rol asignado y otro sin rol; comprobar operativa con el primero. Los WebMethods usan `Permissions.SiteMember`; no probar RBAC por rol ni denegación directa por rol.
8. [~] Helper único `src/backend/qaRecordMarker.js` implementado y usado por `bookingSaga.js`, `tpvVentas.web.js` y `tpvRepository.js`; la fecha no clasifica. **Pendiente:** conectar/validar el clasificador en lectores, exportaciones, reportes y demás proyecciones; comprobar que no se mezclan registros marcados/no marcados. Contratos offline parciales; Runtime pendiente.

**Issues:** #525, #416, #435, #441. Checklist funcional TPV: [TPV-REGISTROS-CHECKLIST](TPV-REGISTROS-CHECKLIST.md).

**Criterio de salida:** cada movimiento económico se registra una sola vez, es trazable, conciliable y recuperable. El marcador único se reconoce uniformemente en cada escritor y lector mediante el mismo helper. Las pruebas no modifican históricos ni activan escritores fiscales.

### Fase 3 — Reservas y sincronización Wix

- [ ] Comparar Bookings V2 nativo con `CitasF2`, incluyendo cancelaciones, reservas no proyectadas y parejas duales.
- [ ] Verificar el cron de reconciliación en Runtime, sin reinyectar eventos históricos ni recrear/cancelar reservas para forzar consistencia.
- [ ] Separar la actualización de proyección de la recuperación financiera de reservas pagadas canceladas.
- [ ] Probar reservas simples/duales, cancelación, reprogramación, expiración del lock y recuperación de journal.
- [ ] Verificar Members Area, Mis reservas, Mis pedidos y ownership por `memberId`.
- [ ] Probar claims de webhooks: concurrencia, lease, fencing, replay, fallo recuperable y marcador final.
- [ ] Validar el bridge de calendario en navegador Wix y su frontera de mensajes.

**Issues:** #523, #162, #164, #188, #290, #159.

**Criterio de salida:** Bookings nativo es la fuente de verdad; las proyecciones convergen sin mutaciones especulativas; eventos y claims son idempotentes; el ownership de cliente está probado.

### Fase 4 — Fiscalidad, contabilidad, permisos y Capa 3

- [ ] Resolver compensaciones fiscales históricas pendientes mediante evidencia de origen; no alterar esos ledgers ni fabricar asientos. Los movimientos de caja ficticios de QA sí pueden crearse por el flujo operativo canónico.
- [ ] Aprobar el modelo canónico de emisor/terceros/gestoría entre `MapaStaff` y el esquema fiscal; no crear colecciones ni datos legales por inferencia.
- [ ] Completar SIF/VERI*FACTU con requisitos oficiales AEAT, vectores, cadena, firma, remisión, respuesta y recuperación. No activar remisión real durante QA.
- [ ] Revisar permisos CMS de ledgers y comprobar desde Content Manager y writers backend autorizados.
- [ ] Persistir snapshots exactos de gestoría antes de cualquier envío; probar identidad mensual/trimestral, reintentos y fallo de proveedor.
- [ ] Confirmar si Capa 3 SharePoint/Power Automate está implementada, configurada y probada; no afirmar automatización sin evidencia.
- [ ] Validar inventario nativo Wix Stores y retirar el personalizado solo tras inventario completo de consumidores y regresión.
- [ ] Repetir auditoría de accesibilidad por método soportado; el scan fallido no equivale a cero findings.
- [ ] Revisión profesional de fiscalidad, privacidad, laboral y legal antes de apertura.

**Issues:** #416, #415, #209, #261, #223, #173, #237, #521.

**Criterio de salida:** integridad de datos y trazabilidad acreditadas; obligaciones fiscales y legales aprobadas; sin writers fiscales productivos habilitados por el mero éxito de pruebas técnicas.

### Fase 5 — Release candidate y despliegue

- [ ] Congelar SHA candidato y asociar artefactos CI.
- [ ] CI offline completa, lint, contratos SDK y secret scanning verdes en ese SHA.
- [ ] Completar E2E Runtime aplicable; para TPV, evidencia de visibilidad de página con/sin rol y operación con miembro con rol. No crear una matriz backend rol × acción.
- [ ] Verificar CMS, Bookings, Orders, pagos, stock y proyecciones con read-back.
- [ ] Revisar automatizaciones y destinatarios/efectos externos.
- [ ] Confirmar conciliación financiera/fiscal y aprobación profesional donde corresponda.
- [ ] Revisar issues abiertas: cada una debe ser bloqueo, excepción aprobada o trabajo posterior claramente fuera del alcance.
- [ ] Revisar diff final, plan de rollback y recuperación.
- [ ] Obtener autorización expresa del propietario para publicar.

**Criterio GO:** solo se despliegan los módulos cuyo SHA, CI, Runtime, integridad de datos, controles de seguridad y aceptación legal/fiscal estén demostrados. No se infiere que todo el sitio esté listo por tener CI verde.

## Gobierno permanente de issues

Formato mínimo de seguimiento por issue:

- Estado: vigente / corregida en código / pendiente Runtime / bloqueada / obsoleta / duplicada / necesita redefinición.
- SHA de referencia y rutas/símbolos.
- Tests/CI aplicables y evidencia Runtime.
- Riesgo y alcance.
- Siguiente acción y dependencia.
- Criterio observable de cierre.

Cadencia: tras cada PR funcional, al cierre de cada fase y antes de cada release. No cerrar por commit o CI si el criterio requiere Runtime, validación fiscal o aprobación externa.

## Evidencia del baseline técnico inicial

- HEAD: `34053155d35466bcc535d7d3ce08b436b8693381` (snapshot inicial, no HEAD actual).
- [Backend offline quality gates — SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47042372723).
- [Secret scanning — SUCCESS](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47042372666).
- Resultado de CI reportado: 107 suites / 967 PASS / 0 FAIL.
- Sitio Wix Published, pero clasificado como QA único por SSOT del propietario; no existe un segundo sitio QA designado.
- Site Data Usage 03-12-2026: 13 colecciones nativas, LIVE 268 elementos / 328.444 bytes, SANDBOX 0 elementos / 0 bytes. No confundir almacén LIVE del sitio QA con producción comercial.

## Regla de seguridad QA

La autorización para operar en QA permite ejecutar pruebas controladas. No autoriza por sí sola cobros reales, envíos a clientes, remisiones AEAT, cambios de políticas de negocio, alteración de ledgers históricos o publicación. Si un test puede afectar datos/usuarios reales, primero se debe identificar el data plane y el efecto; se aplica la Norma de oro: pausa única, comunicación precisa y, tras confirmación del propietario, alternativa simulada/aislada que complete el caso sin producir el efecto prohibido.

## Revalidación Wix read-only — 03-12-2026

Se ha ejecutado una nueva auditoría autenticada de solo lectura contra el sitio QA único del proyecto (Wix lo muestra Published). No se ha ejecutado ningún writer, cron, pago, reserva ni trigger.

- [x] Catálogo: 94 servicios correlacionados con Bookings; 24/24 relaciones duales/F2 existen, están ocultas y tienen duración consistente.
- [x] Permisos: las diez colecciones financieras/operativas revisadas devuelven escrituras PRIVILEGED; falta probar el rechazo real desde CMS_EDITOR.
- [x] Identidad: los tres registros STAFF de MapaStaff corresponden a los tres Staff de Bookings; falta autenticar cada rol y verificar subjectId.
- [ ] Reservas: 6 de 17 proyecciones CitasF2 no reflejan Bookings nativo CANCELED; 2 son pagadas y requieren conciliación financiera.
- [ ] Compensaciones: 3 FISCAL_LEDGER/PENDING_RECOVERY con attempts=0; se detecta discordancia entre paymentMethod fiscal WIX_PAYMENTS y método nativo Cash/Other Payment Method.
- [ ] TPV: CajaActual y MovimientosCaja están vacías; solo existe 1 cierre simulado y 3 registros contables SIMULATED_ONLY.
- [ ] Automatizaciones: 8 ACTIVE confirmadas como PREINSTALLED; revisar historial y efectos antes de E2E.
- [ ] QA: 13 registros TPV_TEST_RUN, pero solo uno tiene testRunId y ninguno SHA, fixture o entorno. No acreditan una campaña reproducible.
- Las nuevas inserciones TPV_TEST_RUN requieren payload.testRunId, commitSha completo, environment y fixtureId; esta validación no corrige registros históricos ni habilita escritores QA.
- [x] Clasificación QA: confirmada por SSOT del propietario; el almacén CMS consultado es LIVE del sitio QA (268 items), Sandbox está vacío (0 items).

**Informe detallado:** [Auditoría Wix Runtime de solo lectura — 03-12-2026](audits/2026-12-03-wix-readonly-qa-baseline.md).

**Decisión operativa:** continuar QA en el sitio actual; no crear un segundo sitio. Los datos de inventario y caja son ficticios y pueden utilizarse en flujos funcionales realistas. Ejecutar writers TPV y reservas por sus WebMethods canónicos, con fixture, `testRunId`, SHA, identidad, before/after y read-back. Las ocho automatizaciones PREINSTALLED y sus efectos de comunicación deben mantenerse fuera de los casos que puedan dispararlas. No ejecutar `runPendingCompensationsJob` sobre las tres compensaciones fiscales históricas ni reconciliar reservas pagadas automáticamente. La aceptación Runtime requiere probar el código realmente sincronizado con Wix.


## Corrección de clasificación del entorno — 2026-12-03

La auditoría inicial interpretó el estado Wix Published como motivo para tratar el sitio como producción y exigir otro QA. Esa conclusión queda corregida por la SSOT del proyecto y la directriz expresa del propietario: este Site ID es el QA único, sin actividad comercial real y con datos sintéticos. Published no cambia esa clasificación. El informe de auditoría Wix read-only y la matriz de issues se han alineado con esta decisión.

**Distinción técnica:** la lectura oficial de Site Data Usage devuelve 268 elementos LIVE y 0 SANDBOX. Son los almacenes CMS del propio sitio QA. Esto no demuestra dónde aterriza una invocación desde Preview; tampoco impide realizar pruebas en el sitio QA actual. Las colecciones de Wix Apps y automatizaciones deben evaluarse por separado, ya que pueden producir efectos que CMS Sandbox no aísla.

Fuente: [Wix Site Data Usage API](https://dev.wix.com/docs/api-reference/business-solutions/cms/operations/site-data-usage/get-site-data-usage) y [SSOT QA del proyecto](archive/2026-11/qa/QA-ENVIRONMENT-SSOT.md).


## Criterio de clasificación supersedido — revisión QA 2 (2026-12-04)

Queda retirado `<2027-01-01=TEST / >=2027-01-01=REAL` y cualquier helper de fecha para clasificar registros. La clasificación sintético/real depende exclusivamente del marcador `PRUEBA-AAAAMMDD-0000XXX`, reconocido por un único helper compartido. La fecha dentro del marcador es parte del identificador, no una regla de clasificación. La auditoría histórica de frontera temporal conserva valor documental, pero su propuesta de clasificación por fecha no debe implementarse. Véase [QA-TESTING-POLICY](QA-TESTING-POLICY.md), revisión 2.

## Directriz QA operativa vigente — 2026-12-03

El propietario confirma que el inventario y las cantidades de caja del sitio son ficticios, creados para pruebas funcionales. Se autoriza realizar altas, modificaciones, ventas simuladas, movimientos, conteos y cierres de QA, incluyendo escrituras/lecturas CMS LIVE del sitio designado. No se requiere un segundo sitio ni habilitar CMS SANDBOX para poder probar el flujo de negocio.

**Forma obligatoria de prueba:** utilizar los WebMethods y writers canónicos, permisos de aplicación, locks, idempotencia y auditoría; asociar `testRunId`, `traceId`, SHA y fixture; comprobar read-back en todas las colecciones relacionadas. No usar escrituras directas por REST para saltarse las reglas del dominio. No eliminar manualmente ledgers append-only; la limpieza o reset de datos sintéticos debe seguir un procedimiento de reset controlado y verificable.

**Efectos externos que siguen deshabilitados:** cargos bancarios reales, correos/SMS a clientes, triggers de automatización que puedan notificar, remisiones AEAT, firma fiscal productiva y hardware. Pagos manuales/offline simulados, devoluciones de prueba, inventario ficticio, conteos y cierres X/Z sí forman parte de QA.

Esta directriz actualiza la regla documental anterior que condicionaba de forma genérica las escrituras sintéticas a demostrar separación CMS LIVE/SANDBOX. La separación del data plane de Preview se registra para trazabilidad, pero no se utiliza para bloquear las pruebas en el sitio QA autorizado.

## Revalidación de repositorio y backlog — 2026-12-03 21:15 UTC

- `main` en `4a72c2cc5293376d0bd761de656ff5bfea18c07d`; PR #898–#902 fusionadas.
- GitHub Actions en ese SHA: Backend offline quality gates y Secret scanning SUCCESS (runs [47203703742](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47203703742) y [47203703557](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47203703557)).
- Inventario: 22 issues abiertas, 0 PR abiertas. No se cerró ninguna; las que tienen fixes integrados conservan gates Runtime, conciliación o externos. #791 ya estaba cerrada.
- Comentarios de seguimiento: [#442](https://github.com/nachoortegazgz/marianmadridz/issues/442) registra la revisión; [#173](https://github.com/nachoortegazgz/marianmadridz/issues/173) documenta que `exportService.web.js`, `sharePointGraph.js` e `integrationOutbox.js` implementan preparación, transporte/read-back y outbox, con configuración/entrega real aún pendientes.
- Wix CLI publicó el código del SHA `4a72c2cc`; Editor advirtió de cambios visuales más recientes. No se acredita sincronización de esos cambios ni ejecución Preview/Runtime.
- El cambio posterior de `#html1.txt` rechaza también mensajes entrantes si no se resuelve el origen padre; se cubre en contrato offline. No se ha publicado ese cambio ni validado en navegador Wix.
- No se invocaron Microsoft Graph/WebMethods ni se escribieron datos Wix en esta revisión.


> **Política QA prioritaria:** aplicar [QA-TESTING-POLICY](QA-TESTING-POLICY.md) para identidad única de cliente, automatizaciones, trazabilidad y ciclo completo X/Z. Las referencias a contactos sintéticos alternativos, Sandbox obligatorio o bloqueo absoluto de notificaciones quedan supersedidas.

### Gate vigente del runner Runtime E2E — PR #896

El gate anterior `data_isolation_confirmed=YES` que exigía acreditar CMS Preview/SANDBOX queda supersedido por la clasificación funcional QA confirmada por el propietario. La propuesta actual separa:

- `confirm_writes=YES`: autorización de esta ejecución para persistir datos sintéticos.
- `qa_site_confirmed=YES`: destino es el sitio QA designado y todos los datos/identidades son ficticios.
- `external_effects_guarded=YES`: el caso no puede generar cargos reales, emails/SMS, notificaciones no controladas, remisiones AEAT, firma fiscal productiva ni hardware.

El runner informa por separado la clasificación QA del sitio y el data plane CMS; este último queda `UNVERIFIED_BY_RUNNER` y no se presume LIVE/SANDBOX. Si se detecta un efecto externo concreto no neutralizado, el asistente pausa una sola vez, informa al propietario y, tras su confirmación, implementa una alternativa simulada/aislada; no repite el bloqueo ni abandona el objetivo. `bridge-smoke` sigue siendo el default y `read-only` termina antes de writers. `e2e` requiere workflow_dispatch autenticado y storage state válido.

Referencia: [Política de autorización de escrituras Runtime TPV](audits/2026-12-03-runtime-write-gate-policy.md).

## Addendum vigente — 2026-12-04

Este checklist conserva el inventario de despliegue del 03-12. El estado actual, SHA y checks están en [STATE-NOW](STATE-NOW.md); el PR #927 está abierto y no equivale a despliegue.

### Acceso TPV nativo

- La página TPV debe ser visible para cualquier miembro con cualquier rol asignado y no visible para miembros sin rol.
- Los diez WebMethods TPV v3 usan `Permissions.SiteMember`. No duplicar autorización por rol en backend/HTML ni usar `MapaStaff` para conceder o denegar operativa.
- Límite aceptado: un miembro autenticado sin rol podría invocar directamente un WebMethod si conoce su contrato; Wix no propaga los roles de página al WebMethod.
- Verificar por separado visibilidad de página y frontera de WebMethods en Runtime. No ejecutar matriz rol × acción.

### Pendientes añadidos/confirmados

1. **P0 CORR-02 — código corregido, aceptación pendiente:** nuevos webhooks separan `CitasF2.paymentStatus` del estado fiscal en `meta.fiscalLedgerStatus`; el importe se toma de `totalPriceAfterTax.amount` de la línea Bookings. Cron incorporado para reconciliar históricos `PENDING_LEDGER` desde Wix Orders. Falta ejecutar el cron/webhook en Runtime y resolver las 3 compensaciones; `CONFIG_SISTEMA_FISCAL` no existe y el SIF sigue fail-closed.
2. **P0 CORR-04 — código corregido, Runtime pendiente:** `#htmlAdmin.txt` usa allowlist HTTPS, nonce criptográfico, bridgeId/version/messageId/requestId y no usa wildcard. El panel Admin usa `obtenerEstadoCaja()` + `generarCierreZ()` TPV v3 con recuento físico y clave idempotente. Falta ejecutar handshake y Cierre Z en Wix Runtime.
3. **P0 CORR-07:** código y contratos offline corregidos; validar add-ons, precio/duración, disponibilidad y persistencia F1/F2 en Bookings Runtime.
4. **P1 CORR-05:** no hay consumidor interno del export legacy en el repositorio; mantenerlo hasta rastrear llamadas desde páginas/automatizaciones Wix externas. La exportación keyset sigue activa.
5. **P1 E-02 — marcador:** abierto; writers principales usan el marcador compartido, pero `hasPruebaMarker()` no tiene consumidores operativos verificados en readers/exports/reportes. Definir política y probarla antes de añadir filtros.
6. Conciliar Bookings ↔ CitasF2, cancelaciones y automatizaciones; comprobar efectos de Test Mode en Orders/inventario.
7. Ejecutar TPV Runtime completo. Antes, resolver por writer/lock canónico la proyección `CajaActual PRUEBA/OPEN/sessionId=null`; después apertura, venta, pagos V1, movimientos, devolución de efectivo, X/Z, exportación y read-back.
8. Verificar impresión/hardware, Capa 3/SharePoint y SIF/Veri*Factu con fuentes oficiales antes de GO.
9. Revisar las advertencias de dependencias CI (`glob@7.2.3` y `url.parse`); trazar origen directo/transitivo y planificar actualización compatible. No realizar upgrades masivos de Wix SDK.

### Snapshot vivo CMS/Orders — lectura de solo lectura 2026-12-04

- `CitasF2`: 17 filas, 2 `PENDING_LEDGER`, ambas con `totalAmount=0`. Order #10032 está PAID (92,45 €, Booking line 18,15 € + Store); #10033 está FULLY_REFUNDED (Booking line 18,15 €).
- `ControlOperativo`: 109 filas y 3 compensaciones pendientes: #10033 pago Bookings-only (`EVENT_LOG_ORDER`), #10033 refund sin processor (`ORIGINAL_ORDER_LEDGER_MISSING`), #10032 pago mixto manual (`UNSUPPORTED_ORDER_COMPOSITION`).
- `MapaStaff`: 5 filas, sin `CONFIG_SISTEMA_FISCAL`. `TransaccionesTPV` y `MovimientosCaja`: 0 filas.
- `CajaActual`: 1 registro `PRUEBA`, `OPEN`, sin `sessionId`, `projectionStatus` ni `canStartSession`; apertura/esperado 0 €, `countedCash` ausente. Por la condición de `obtenerEstadoCaja()`, el estado puede bloquear apertura v3 hasta reconciliarlo por código canónico.
- No se hicieron escrituras, reintentos, cobros ni cierres en Wix. Ver [STATE-NOW](STATE-NOW.md) para detalle y estado CI.

No se ha acreditado Wix Runtime, configuración de permisos de página, sincronización Git↔Wix ni publicación del HEAD de esta rama. El proyecto continúa NO-GO comercial.

## Addendum de auditoría externa y backlog — 2026-12-04

### Baseline main y correcciones ya integradas

El informe aportado compara c796a9d → cf5af4b, atribuye a PR #912–#926 las correcciones integradas y declara npm test local en cf5af4b: 114 suites / 1.017 PASS / 0 FAIL. Esta evidencia es offline, no Wix Runtime. La corrección de expectativas UTC-2027 obsoletas de #907/#908 se atribuye a #909; no mantenerla como bug abierto.

### Pendientes que deben mantenerse en el release gate

- [ ] **P0 — PR #927 / reembolso:** el ReferenceError de bookingLineAmounts se observó en el HEAD intermedio b09882e. En el HEAD revisado de esta rama la función processCompletedEcommerceRefund ya declara bookingLineAmounts = {} [Verificado en código]. Verificar los call-sites, el mapa real de importes por Booking y ambos caminos de refund antes de merge. CI del HEAD final obligatorio.
- [ ] **P1 — #164:** ejecutar en navegador real/Wix Preview la validación MessageEvent.source, origen allowlist y caso de iframe hermano. El código descrito en main ya valida e.source === window.parent; issue sigue abierta solo para QA Runtime. No usar wildcard.
- [ ] **P0 — #416:** reconciliar compensaciones fiscales pendientes y singleton CajaActual con read-back de CMS y ledger, writer/lock canónico e idempotencia. Prohibido descartar/reintentar a ciegas.
- [ ] **P1 — #211:** campaña E2E autenticada Bookings + Wix Payments + agentes externos; separar pruebas offline de operaciones reales. Proteger cargos, notificaciones y remisiones.
- [ ] **P0 — #209:** SIF/Veri*Factu: contrato de huellas, vectores oficiales, configuración, certificado/representación, cliente AEAT y parser; fail-closed hasta validación.
- [ ] **P1 — PII del informe:** localizar el documento original, revisar la copia entregable y verificar la redacción de identificadores/datos personales. Evidencia por archivo y versión.
- [ ] **P1 — marcador de fecha:** inspeccionar el artefacto generado y confirmar que el marcador sustituyó realmente la fecha/campo temporal; comprobar que no queda el literal anterior y que readers/export/reportes lo interpretan.

### Revalidación CI de la rama #927

En el HEAD 6238df7, backend quality gates: 116 suites / 1.027 PASS / 1 FAIL (ReferenceError: page is not defined en admin-tpv-zclosing.contract.test.mjs). Se corrigió el test en 85ae45c; falta CI posterior al arreglo. Layer 1: 40/504/0; Layer 2: 18/292/0. El workflow Runtime en verde no acredita ejecución E2E autenticada si sus jobs operativos se omiten por guardas.

No fusionar ni declarar MVP comercial hasta CI verde del HEAD final, Runtime E2E, conciliación #416 y gate fiscal #209 resueltos.
