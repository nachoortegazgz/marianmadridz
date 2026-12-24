# Estado vigente — corte verificado 2026-12-23 (Europe/Madrid)

## Directiva de entorno Wix — 2026-12-24 (confirmación del propietario)

- **Destino de pruebas:** Test Site de Wix, identificado por https://www.marianmadrid.es/?rc=test-site. No usar Editor Preview como destino de los E2E solicitados.
- **CMS:** el propietario confirma que el modo Sandbox ha sido eliminado y que las colecciones CMS de este sitio existen/operan únicamente en LIVE. No crear ni esperar colecciones Sandbox, no pedir atestación del interruptor Sandbox y no usar el recuento histórico LIVE/SANDBOX del 2026-12-22 como estado actual.
- **Pagos:** el propietario declara el sitio en modo TEST con Payments simulado. Esta declaración no equivale por sí sola a evidencia Runtime de que cada flujo/credencial/proveedor esté en test ni autoriza capturas reales.
- **Seguridad:** “LIVE seguro” es la configuración/objetivo declarado por el propietario; antes de ejecutar escrituras se deben verificar las barreras reales: test mode de Payments, ausencia de captura/transferencia real, notificaciones y automatizaciones contenidas, datos QA identificados, idempotencia, read-back y conciliación. Las colecciones CMS se tratan como LIVE y compartidas; no se atribuye aislamiento a rc=test-site.
- **E2E runners — adaptación en esta rama/PR #1659:** TPV runner y workflow seleccionan explícitamente `WIX_TPV_TARGET=test-site` con URL `?rc=test-site`; el workflow permanece read-only y el runner bloquea E2E writes para Test Site. Reservas usa `WIX_BOOKING_TARGET=test-site` y `test-site-live-qa-write`, con gates humanos de CMS LIVE QA, Wix Apps LIVE, ventana, efectos externos, notificaciones, identidad ficticia y Payments TEST; bloquea y falla ante cualquier solicitud de pago. No se despachó ningún workflow de escritura. CI/offline de esta rama está pendiente de completar; Runtime no ejecutado.
- **Evidencia y alcance:** confirmación del propietario recibida en conversación el 2026-12-24. No se ha realizado en esta intervención una mutación tenant ni una prueba Runtime de pago o escritura CMS. Mantener el release comercial/publicación NO-GO hasta completar gates y aceptación.


## Baseline e integración
- Repositorio: `nachoortegazgz/marianmadridz`; rama objetivo `main`.
- Último baseline de código verificado en main: `09675570cd82eb45bd7f3194104bdbc4209ce109`. El HEAD exacto actual es el commit documental que contiene este estado; se consulta directamente en la referencia viva `main` de GitHub para evitar una autorreferencia SHA que quedaría obsoleta al fusionar esta actualización documental.
- PR #1641: MERGED; Bookings Reader V2 para sincronización incremental, protección de evidencias QA y controles de mantenimiento sintético.
- PR #1642: MERGED; protección del lote QA heredado `TPV-1797976047595`.
- PR #1643: MERGED; bridge Velo de anotaciones QA E2E, sujeto a las guardas de escritura.
- PR #1644: MERGED; actualización documental posterior a la integración.
- Esta actualización es documental; al integrarse como PR #1645, el recuento de PR abiertas vuelve a 0.
- CI del baseline de código `09675570cd82eb45bd7f3194104bdbc4209ce109`: Backend offline quality gates SUCCESS ([run 51456512086](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51456512086)); Wix platform guards SUCCESS ([run 51456512081](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51456512081)); Documentation quality SUCCESS ([run 51456512085](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51456512085)).
- PR #1641, head final `3dbddba8e80e15ff0602c6e8aef6c4319d8e0a79`: backend, platform guards y documentación SUCCESS. `sharePointSync.test.mjs` corregido para respetar el solape de 15 minutos y desactivar explícitamente Bookings Reader V2 en el test offline de proyección CitasF2.
- PR #1644, head `1c7909820bdd840466f5478d83d7df21e3ba34e4`: backend quality gates y Markdown local links SUCCESS.
- La documentación oficial de Wix confirma `extendedBookings.queryExtendedBookings`, filtros `updatedDate` y `status`, respuesta `extendedBookings[].booking` y cursor `pagingMetadata.cursors.next`: [Wix Bookings Reader V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-reader-v2/query-extended-bookings?apiView=SDK).

## Acceso TPV — autorización Wix (cambio propuesto en PR)
- El rol MEMBER STAFF se autoriza con un único dato: el ID Wix exacto `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc` devuelto por `currentMember.getRoles()`. El título `STAFF MIEMBROS ROL` queda como referencia descriptiva y no interviene en la decisión. El rol de propietario existente y `Admin` conservan la autoridad manager.
- La identidad de token `USER` identifica al usuario Wix, pero no concede autorización por sí sola. `currentMember.getRoles()` debe confirmar STAFF (ID exacto), PROPIETARIO o Admin; fallo de consulta o ausencia de rol permitido deniega acceso. Bookings Staff es atribución opcional, no autorización. USER sin rol `Admin` no obtiene operaciones manager-only.
- `VISITOR`, `APP`, `UNKNOWN`, token inactivo y MEMBER sin el ID/rol de propietario siguen denegados.
- Alcance pendiente de CI y Wix Runtime: los tests offline no prueban permisos efectivos del tenant ni la identidad del sitio publicado.

## Estado de aceptación y release
- Wix Site Context consultado: Editor clásico, Velo activo, sitio en estado Draft. No acredita publicación ni Runtime E2E.
- Release comercial y publicación: **NO-GO**. No se ha acreditado Runtime autenticado de TPV, reservas F1/F2, pagos de prueba, CMS Sandbox ni conciliación Graph upload/read-back.
- Caja y TPV: contratos y CI offline PASS; concurrencia, read-back y recuperación en Wix Runtime siguen pendientes.
- Reservas: lectura incremental nativa actualizada a Bookings Reader V2; el ciclo comercial dual F1/F2 continúa pendiente de aceptación Runtime.
- Anotaciones QA: el bridge Velo y las protecciones de evidencias están integrados. No se ha ejecutado escritura E2E ni read-back en Runtime.
- SharePoint: `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y `QA_ANNOTATIONS_SYNC_ENABLED=false`; no se ejecutaron uploads ni se avanzaron cursores. La ruta contractual QA_Annotations no estaba provisionada en el preflight documentado.
- Automatizaciones: no se activaron workflows ni se ejecutaron notificaciones; las automatizaciones preinstaladas protegidas por Wix no se alteraron.
- Evidencias QA: se preservan los nueve registros heredados `TPV-1797976047595`; no se borraron ni modificaron.
- AEAT/SIF/Veri*Factu: fuera del MVP; producción fiscal y remisiones permanecen bloqueadas. Sin cambios ni comunicaciones fiscales.
- Sin cobros reales, reservas reales, publicaciones, despliegues ni escrituras tenant en estas integraciones.

## Evidencias canónicas
- [Auditoría PR #1641](audits/2026-12-23-pr-1641-documentation-reconciliation.md).
- [Auditoría de protección QA Runtime](audits/2026-12-23-TPV-QA-RUNTIME-PROTECTION.md).
- [Auditoría bridge de anotaciones QA](audits/2026-12-23-tpv-qa-annotation-runtime-bridge.md).
- Este documento es el estado operativo; las auditorías fechadas conservan el alcance histórico y no sustituyen la comprobación dinámica de GitHub/Wix.

## Snapshot histórico anterior
El contenido que sigue se conserva como referencia histórica del estado anterior a las PR #1642 y #1643. No debe utilizarse como baseline, SHA, estado de PR ni evidencia de Runtime vigente.


**Corte verificado:** 2026-12-23 · Europe/Madrid  
**Repositorio:** `nachoortegazgz/marianmadridz` · **Rama:** `main` · **HEAD:** `4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c` (merge PR #1638)  
**Plataforma:** Wix Editor clásico · Velo · JavaScript SDK V2, con excepción limitada para leer roles Wix en backend mediante `wix-members-backend.currentMember.getRoles()`.  
**Sitio:** Marian Madrid · Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e` · https://www.marianmadrid.es

> Release comercial permanece **NO-GO**. También está bloqueada la publicación, la operación comercial, los cobros reales, los escritores fiscales, la sincronización externa y la activación de automatizaciones. Los cambios de código recientes están integrados en GitHub. No se ha demostrado el flujo completo en Wix Runtime ni se ha publicado esta revisión.

## 1. Repositorio y evidencia

| Elemento | Estado comprobado |
|---|---|
| HEAD main | `4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c` |
| PR #1637 | MERGED; integración funcional `2a90e642b62fb6ff51247cd896934d6d24792b7e` |
| PR #1638 | MERGED; integración documental `4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c` |
| PR abiertas en main antes de esta entrega | 0; la consolidación documental de este corte está propuesta en PR #1639 (abierta, sin merge) |
| Issues abiertas | 31 |
| Checks del HEAD actual | Backend quality gates SUCCESS; Markdown local links SUCCESS |
| Checks del head exacto PR #1637 `531838142dcdc788e0b215611c8295ef9b49080e` | Backend quality gates, Wix platform guards y Documentation quality SUCCESS |
| Pruebas del head de PR #1637 | Layer 1: 61 suites / 758 PASS; Layer 2: 45 suites / 397 PASS; suite completa: 189 suites / 1.525 PASS; 0 fallos |
| Despliegue Wix de este SHA | NO ACREDITADO |
| Wix Runtime / E2E autenticado | NOT RUN |

Los checks del SHA actual acreditan solo los workflows que ejecutaron. Los recuentos de Layer 1/2 y suite completa corresponden al head exacto de PR #1637, no a una nueva ejecución local del SHA de merge #1638. GitHub no acredita qué revisión está instalada en Wix.

## 2. Arquitectura y decisiones de negocio vigentes

1. **Autoridad:** Wix Apps gobierna sus entidades nativas; Wix CMS, las entidades y proyecciones propias. GitHub gobierna el código versionado. SharePoint conserva documentos/evidencias derivadas; no es ledger, autoridad transaccional ni canal de escritura de vuelta a Wix.
2. **Reservas duales:** F1 es visible, comercializable y pagada. F2 es auxiliar, no reservable por clientes y se crea desde backend después de F1. Ambas usan el mismo recurso; F2 empieza exactamente en `F1.end + exposiciónDuracion`. F1/F2 son una unidad lógica indivisible. No sustituir por Bookings multi-service ni segundo checkout.
3. **TPV MVP:** efectivo, tarjeta externa, Bizum, pagos mixtos secuenciales, devoluciones en efectivo, movimientos, arqueo X, cierre Z e histórico. Tarjeta/Bizum son confirmaciones externas anotadas por el operador; no son captura PSP ejecutada por Wix.
4. **Caja:** apertura de referencia 300 EUR. `tpvCierres.web.js` es el único responsable del cierre Z. `HistoricoCierresZ` es histórico de solo lectura. Ante discrepancia, el segundo recuento completo prevalece; si persiste, exige motivo.
5. **Acceso TPV:** visibilidad de página con roles nativos Wix `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`. Los WebMethods usan `Permissions.Anyone` solo como transporte y la autorización de negocio se resuelve en un guard backend central. MEMBER y USER consultan roles Wix server-side; STAFF se identifica por ID exacto y no obtiene operaciones manager-only. No aceptar roles del navegador ni duplicar listas de autorización.
6. **Fiscalidad:** Veri*Factu/SIF queda fuera del MVP operativo. Solo `TEST_EXTERNAL` bajo sus gates. Producción fiscal, firma, writers externos y remisiones AEAT permanecen bloqueados.
7. **Capa externa:** Wix backend → Microsoft Graph v1.0 → SharePoint es el único writer previsto. Power Automate se limita a alertas y conciliación auxiliar. No recrear RawSourceOutbox ni el pipeline RAW retirado.

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220` (referencia histórica de funcionalidad, no SHA actual ni evidencia Runtime). La topología confirmada es la misma colección física `MovimientosCaja`. No hay dos colecciones físicas ni una caja unificada. Sandbox/Live no se deben inferir a partir del nombre de la colección: comprobar el data plane real.

## 3. Implementación de código revisada

| Dominio | Implementación localizada en main | Aceptación |
|---|---|---|
| TPV RBAC | `security.js`, `tpvMemberRolesCore.js`; MEMBER compara subject/token con miembro actual y consulta `currentMember.getRoles()`; USER requiere rol Wix permitido; Bookings Staff solo atribuye; manager-only exige PROPIETARIO/Admin | Cambio propuesto en PR #1646; CI offline PASS en SHA `eb4c56a7da37c46f2483690088427097e49df93d`. Runtime por identidad: NOT RUN |
| Anotaciones QA CMS | `qaE2eAnnotations.web.js`, `qaE2eAnnotationsCore.js`, scope CMS durable limitado a `QAE2ESimulaciones` | Código integrado y CI offline PASS. Insert/read-back, lectura y cleanup owner-only Runtime: NOT RUN |
| Pareja F1/F2 | `bookingSaga.js`, `bookingCore.js`, `citasManager.web.js`, journal y reconciliación dual | Reprogramación individual rechazada; operación dual exige exactamente dos bookings y recurso común. CI PASS. Writer V2 create F2/reschedule/cancelación Runtime: NOT RUN |
| Minimización Graph | `exports/sharePointSync.js`: eliminado `rawPayload`; dominios negocio emiten metadatos técnicos + SHA-256 opaco; `qaAnnotations` usa proyección allowlisted | Código y pruebas offline integrados. Ruta/ACL/upload/read-back Runtime: NOT RUN |
| Sync general SharePoint | Motor y cron existen; `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; worker cerrado. Dry-run lee fuentes y verifica Graph GET/hash sin upload, lock ni cursor | Código parcial; activación no autorizada; Runtime NOT RUN |
| TPV / caja | WebMethods, ledger, proyecciones, pagos offline secuenciales, devoluciones efectivo, arqueos y cierre Z presentes | CI offline PASS; venta/pago/read-back/conciliación/cierre E2E Runtime: NOT RUN |
| CMS Draft | Allowlist y scopes server-side durables; hooks mantienen restricciones por colección | Runtime, ciclo Draft/Published y matriz CRUD efectiva: NOT ACCEPTED |
| AEAT / C3 | Separación fiscal conservada; PR #1637 no modificó módulos AEAT ni writer fiscal C3 | Aislado y bloqueado para producción; no certificado fiscalmente |

La revisión de código de este lote se centró en PR #1637, sus productores/consumidores inmediatos y los contratos TPV/Bookings/QA/Graph. No se declara una auditoría exhaustiva de cada archivo del repositorio ni ausencia total de código muerto.

## 4. Wix y CMS — último estado tenant documentado

La última lectura documentada el 2026-12-23 identificó Wix Editor clásico, Velo activo y sitio en contexto Draft. Es evidencia fechada; no se ha repetido desde esta intervención.

- Política Bookings `bac104b4-3723-4217-a2ef-e6a9d3fe500e`: asignación documentada 48/48; F1 online 24/24; F2 oculta y `onlineBooking.enabled=false` 24/24; reprogramación nativa deshabilitada y cancelación 24h conservada. Read-back de configuración PASS; no demuestra ciclo de vida Runtime.
- Última lectura CMS documentada: `CajaActual=0`, `ControlOperativo=1` (RATE_LIMIT/ACTIVE), `MovimientosCaja=1`, `HistoricoCierresZ=0`, `LibroAsientosContablesDetalle=0`, `AeatFiscalLedger=0`, `AeatFiscalOutbox=0`, `QAE2ESimulaciones=8`.
- El movimiento y las ocho anotaciones heredadas se clasificaron como sintéticos/QA, pero incumplen el contrato canónico actual. No son evidencia E2E aceptable. Se conservan sin alteración; no eliminarlos por heurística.
- Última lectura Automations V2 documentada: siete automatizaciones PREINSTALLED ACTIVE con cambio de estado bloqueado por Wix. No se han disparado ni neutralizado. Issue #520 abierta.
- No se ha verificado en esta intervención la revisión instalada, permisos efectivos, automatizaciones, ACL Graph ni estado Published.

**Aislamiento Preview y persistencia QA:** la última lectura Site Data Usage documentada (2026-12-22) mostró 16 colecciones NATIVE, 140 items LIVE / 148 SANDBOX; no acredita el estado actual del interruptor Sandbox, que debe confirmarse visualmente en CMS Advanced Settings antes de cualquier escritura. En Editor Preview, las colecciones Wix App (Bookings, Orders, Payments y otras) siguen LIVE y pueden afectar al sitio publicado. El modo E2E de escritura está BLOCKED hasta confirmar Sandbox y contener efectos de automatizaciones/notificaciones. El contrato de anotaciones usa la colección NATIVE real `QAE2ESimulaciones`; no crear colecciones QA paralelas. El propietario designa la biblioteca SharePoint canónica para anotaciones y su reset controlado antes del despliegue real; ruta, ACL, upload/read-back y estado de esa biblioteca no se revalidaron en este corte.

## 5. Bloqueos de aceptación

| Prioridad | Issue | Trabajo pendiente |
|---|---:|---|
| P0 | #520 | Clasificar y contener efectos de automatizaciones Wix antes de pruebas que puedan dispararlas; no sortear bloqueos Wix |
| P0 | #525 | Probar concurrencia real de escritores `CajaActual`, recuperación y read-back Runtime |
| P0 | #1204 | Demostrar expiración Cart V2 y rechazo de pago tardío antes de cancelar una pareja |
| P0 | #1210 | Demostrar ciclo de vida nativo F2 tras pago único F1; no usar métodos de confirmación prohibidos para checkout eCommerce |
| P0 | #1212 | Obtener entorno no productivo válido para checkout Bookings con pago simulado y aislamiento real |
| P0 | #1403 | Aceptar mantenimiento CMS Draft con scopes/roles y matriz de operaciones por colección en Runtime |
| P1 | #1616 | Ejecutar pruebas Runtime de RBAC TPV tras integrar autorización por roles Wix |
| P1 | #471 / #435 | Demostrar aislamiento efectivo Sandbox/Live de CajaActual, MovimientosCaja y ControlOperativo; no asumir que Preview acredita el data plane |
| P1 | #188 | Validar área privada de cliente y acciones individuales/duales F1/F2 en Wix autenticado |
| P1 | #211 | Ejecutar campaña E2E de Bookings, Payments y agentes externos una vez satisfechas las precondiciones y sin efectos reales |
| P1 | #173 | Verificar carpeta física/ACL Graph y upload/read-back QA; después conciliar y resetear biblioteca QA |
| P1 | #523 / #522 | Reconciliar CitasF2 y flags de pago con Bookings V2 mediante lectura y eventos trazables |
| P0 futuro | #209 / #415 / #441 | Trabajo fiscal separado, fuera del MVP; producción y remisiones bloqueadas |

Los issues pueden conservar diagnósticos históricos ya corregidos. Prevalecen el código de `4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c`, esta matriz y la evidencia más reciente. Issue abierta no significa que su descripción inicial siga describiendo el código actual.

## 6. Plan único de implementación y aceptación

1. **Precondiciones Runtime:** revalidar contexto Wix, identidad, roles y automatizaciones. No disparar eventos con posibles efectos externos sin contención soportada.
2. **TPV RBAC:** probar MEMBER STAFF, MEMBER PROPIETARIO, MEMBER sin rol, USER colaborador, USER Admin y anónimo. Verificar operaciones normales y manager-only.
3. **Anotaciones QA CMS:** confirmar visualmente Sandbox activo y contención de efectos; usar `testRunId` UUID y marcador QA explícito en la colección NATIVE real `QAE2ESimulaciones`; no escribir Wix App collections desde Preview. Crear anotaciones sintéticas allowlisted; leer mediante owner/Admin; verificar rechazos no autorizados; limpiar solo el testRunId exacto y verificar read-back. No tocar ledgers ni filas heredadas.
4. **Entorno Bookings:** obtener y documentar un entorno no productivo que admita checkout Bookings sin fondos reales ni efectos sobre clientes. Test Purchase Flow de Stores no sustituye Bookings.
5. **F1/F2:** comprobar creación nativa, mismo recurso, GAP exacto, pago único F1, estado nativo F2, disponibilidad, reprogramación dual, cancelación emparejada, expiración y pago tardío. Ante ambigüedad, mantener pareja bloqueada y reconciliar; no rollback especulativo.
6. **TPV/caja:** venta, pagos mixtos secuenciales, devolución efectivo, ledger, apertura referencia 300 EUR, arqueo X, segundo recuento, cierre Z único, histórico read-only, concurrencia, idempotencia y read-back. Sin cargos reales.
7. **Graph QA:** usar la biblioteca SharePoint canónica (sin biblioteca QA paralela); preflight de ruta/ACL, upload de una anotación sintética allowlisted, read-back/checksum y conciliación. Mantener `QA_ANNOTATIONS_SYNC_ENABLED=false` hasta superar preflight y recibir autorización expresa. Identificar exactamente los testRunId que se resetearán antes del despliegue real. Sync general y cron siguen deshabilitados.
8. **CMS e históricos:** verificar scopes Draft en Runtime y clasificar filas heredadas sin inferir por fecha. Cualquier reset requiere identificación exacta, read-back y procedimiento aprobado.
9. **Fiscalidad:** mantener Veri*Factu, SIF productivo, C3 fiscal, certificados y remisiones AEAT fuera de este MVP.
10. **Documentación:** actualizar esta fuente única con SHA, entorno, identidad, pruebas, persistencia/read-back y bloqueadores. Actualizar contratos solo si cambia el contrato; no duplicar el estado.

## 7. Criterio de salida

No declarar GO ni publicar hasta demostrar los gates aplicables de seguridad, TPV, reservas, datos, automatizaciones, Graph, fiscalidad, operación y aceptación del propietario. CI verde, configuración tenant leída o código implementado no sustituyen E2E con persistencia y conciliación.

## 8. Documentos rectores

- [Canon](PROJECT-CANON.md) · [Directrices](PROJECT-DIRECTIVES.md) · [Contrato operativo](AI-OPERATING-CONTRACT.md)
- [Contrato TPV](TPV-UNIFIED-FLOW.md) · [Aceptación por dominio](AI-DOMAIN-ACCEPTANCE.md) · [Trazabilidad](REQUIREMENT-TRACEABILITY.md)
- [Arquitectura Wix→M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) · [Contrato QA CMS](architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md)
- [Runbook Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md) · [Matriz QA](../tests/runtime/QA-EXECUTION-MATRIX.md)


## Actualización de runners Test Site / CMS LIVE — 2026-12-24

Se implementó en rama aislada fix/wix-test-site-live-qa-runners-20261224 (apilada sobre la rama documental de PR #1649) la adaptación estática de los runners TPV y reservas:

- TPV acepta WIX_TPV_TARGET=test-site con https://www.marianmadrid.es/?rc=test-site; distingue este destino del Editor Preview externo. El workflow TPV permanece fijado a read-only y el runner bloquea E2E writes cuando el target es Test Site, porque CMS/Wix Apps son LIVE compartidos. No se habilita TPV operativo write en este lote.
- Reservas usa WIX_BOOKING_TARGET=test-site y WIX_BOOKING_E2E_MODE=test-site-live-qa-write. Antes de escribir exige confirmaciones de CMS LIVE QA, Wix Bookings/App LIVE, ventana reservada, efectos externos/AEAT aislados, notificaciones guardadas, identidad ficticia y Payments TEST. Las solicitudes a checkout/proveedor de pagos se abortan en el navegador; el flujo solo intenta reservas presenciales no pagadas. El runner no implementa idempotencia transaccional en Wix Bookings: exige confirmación manual de conciliación/no-existencia de una ejecución previa y bloquea reintentos del mismo workflow (`GITHUB_RUN_ATTEMPT=1`). Esta atestación no sustituye idempotencia backend. Estas escrituras Wix Apps LIVE no se han despachado.
- Las atestaciones de workflow son controles de autorización, no pruebas automáticas de configuración tenant. No acreditan por sí solas que notificaciones/automatizaciones estén contenidas ni que el proveedor esté en TEST.
- No se ha despachado ningún workflow, no se han creado reservas/cobros/registros, no se ha ejecutado Runtime, y no se han cambiado Wix/SharePoint/AEAT.
- Las pruebas de contrato/offline de esta rama aún no se han ejecutado. CI y Runtime permanecen NOT RUN; no declarar PASS. La evidencia histórica de sitio Draft/HTTP 404 sigue siendo bloqueo operativo hasta nueva comprobación autorizada.

Archivos de implementación: scripts/wix-published-site-tpv-e2e.mjs, .github/workflows/wix-preview-sandbox-tpv.yml, scripts/wix-booking-preview-runtime-e2e.mjs, .github/workflows/wix-booking-preview-runtime.yml y contratos asociados en src/backend/tests/.


### CI de contratos y corrección de aserciones — 2026-12-24

En el SHA intermedio 014427ee033ecfe3f2351585418c700b001a2aa0, la validación de sintaxis TPV/Bookings y Layer 1 terminaron SUCCESS (Layer 1: 61 suites, 765 tests PASS). Layer 2 ejecutó 45 suites: 396 PASS y 2 aserciones FAIL dentro de wix.published-site.workflow.contract.test.mjs, ambas por expectativas históricas Preview/Sandbox no actualizadas. Las aserciones se corrigieron en 5f62e104cb285ff94dd48df385476d5e85d8ab72. Los workflows Documentation quality y Wix platform guards habían terminado SUCCESS para el SHA 014427; deben volver a verificarse sobre el HEAD final. El estado CI del SHA final permanece pendiente; no elevar a PASS hasta obtener los checks exactos del HEAD final.
