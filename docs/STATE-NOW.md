# Estado vigente — reconciliación verificada 2026-12-23 (HEAD e2109539)

> Este bloque sustituye los datos de baseline anteriores que permanecen más abajo como fotografía histórica. La fuente dinámica es la rama `main` consultada directamente en GitHub.

- Repositorio: `nachoortegazgz/marianmadridz`; rama `main`; HEAD `e2109539bedf04236ff7701cd4d065e1118b9188`.
- PR abiertas: 0 (lectura directa de `GET /pulls?state=open`).
- CI/status del SHA exacto: la consulta de estado combinado no devuelve contexts/statuses; por tanto **no hay checks acreditados en esta consulta**. No reutilizar checks de SHA anteriores.
- Issue #1640 abierta: backlog RELEASE NO-GO del MVP Comercial Hito 1.
- Wix Site Context consultado ahora: sitio Marian Madrid, Editor clásico, Velo activo, EUR/Europe-Madrid, contexto devuelto como **Draft**. No acredita publicación ni revisión instalada. La lectura anterior de CMS/automations no se ha repetido en este corte.
- Release comercial y publicación: **NO-GO**. No se acredita Wix Runtime E2E, sandbox de Bookings con pago simulado, aislamiento de automatizaciones, hardware, Graph upload/read-back ni publicación del SHA actual.
- AEAT/SIF: fuera del alcance de esta ejecución; mantener módulos, datos, configuración y contratos intactos, con producción fiscal bloqueada y solo TEST_EXTERNAL.
- Los 1.525 tests mencionados en registros previos corresponden al SHA/head de PR #1637 indicado en el historial, no a una ejecución del HEAD `e2109539bedf04236ff7701cd4d065e1118b9188`.

## Corte documental de PR #1641 — 2026-12-23 21:51 Europe/Madrid

Este corte añade evidencia posterior a la reconciliación inicial. **No sustituye el estado de `main`**: describe exclusivamente la rama `audit/mvp-h1-reconcile-2026-12-23` y su PR abierta.

- **PR:** [#1641](https://github.com/nachoortegazgz/marianmadridz/pull/1641), base `main` en `e2109539bedf04236ff7701cd4d065e1118b9188`; head `c9daa0cddc723dfe1f77428f2dc63fb0eab80e67`. Estado observado: OPEN, no fusionada, mergeable=true; no declarar integrable mientras falle CI.
- **Head de código evaluado por esos runs:** `c9daa0cddc723dfe1f77428f2dc63fb0eab80e67`. **Head posterior a la consolidación documental:** `ee2e57729817a582b4089a17d5e852f0241fc190` (STATE-NOW, auditoría nueva e INDEX actualizados); CI del nuevo head todavía no ejecutada.
- **CI del head:** backend run [51380330866](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51380330866) FAIL; Wix platform guards run 51380330865 PASS; Documentation quality run 51380330665 PASS. Los tres corresponden a este head/PR según `fetch_commit_workflow_runs`.
- **Backend:** Layer 1 PASS, 61 suites / 759 tests / 0 fallos. Layer 2 FAIL: 45 suites, 378 tests PASS y una suite fallida. `sharePointSync.test.mjs` excedió el timeout individual de 120 s (`ETIMEDOUT: spawnSync ... node ETIMEDOUT`), con 0 tests ejecutados en esa suite. El log no contiene traza interna ni demuestra si la causa es un test bloqueado, una inicialización lenta o una dependencia. No etiquetar como fallo funcional de aserción ni como mero timeout global: es un timeout individual reproducido en CI.
- **Checks omitidos por fallo temprano:** suite offline completa, tests P0 modificados, verificaciones SDK eCommerce/cart/transactions/TPV y ESLint aparecen SKIPPED; no equivalen a PASS.
- **Corrección contractual Bookings Reader V2 en la rama:** la tabla oficial de filtros admite `updatedDate` y `status` como campos raíz (sin prefijo `booking.`); respuesta `extendedBookings[].booking`; cursor `pagingMetadata.cursors.next`. La sección histórica más abajo se corrige para reflejar este contrato.
- **Cambios de seguridad/evidencia de esta rama:** denylist server-side de `testRunId=TPV-1797976047595` para proteger las nueve anotaciones QA; test contractual asociado. Test de concurrencia del bootstrap de CajaActual exige un único singleton cerrado y ausencia de movimientos/transacciones. Ambos están presentes en la rama; la CI actual no acredita el conjunto completo por el timeout de Layer 2.
- **Alcance sin cambios:** AEAT/SIF fuera del diff; producción fiscal bloqueada y solo TEST_EXTERNAL. `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; no se ejecutó writer/Graph upload. Los nueve registros QA se conservan íntegros; CajaActual permanece sin inicializar y no se abrió sesión. No hubo cobros, notificaciones, reservas ni escrituras Runtime.
- **Aceptación:** implementación en rama, CI parcial con fallo; Wix Preview/Runtime, tenant E2E, Graph read-back y despliegue NOT RUN. Release y publicación siguen **NO-GO**.

### Diagnóstico y siguiente acción

La causa inmediata de CI está acreditada: timeout individual de `sharePointSync.test.mjs` a los 120 s. La causa interna sigue sin determinar. El siguiente lote P0 debe aislar esa suite localmente/CI, identificar el test o hook que bloquea, corregirlo sin reducir assertions y repetir todos los gates sobre un nuevo SHA. No elevar el timeout como solución automática ni desactivar la suite.

## Reconciliación de B4 — código ya existente y brechas reales
Inspección estática de `src/backend/exports/sharePointSync.js` en `e2109539bedf04236ff7701cd4d065e1118b9188` confirma:
1. Caja ya separa cursores: `cash_movimientos` y `cash_cierres`; no comparten checkpoint.
2. `processCmsSource`, `processBookings` y `processNativeBookings` ya recorren páginas dentro de `TIME_BUDGET_MS` y checkpointan; eCommerce usa cursorPaging.
3. Bookings ya combina `CitasF2` con una consulta nativa adicional `bookings.queryBookings`, usando cursor independiente `bookings_native`.
4. Corregido en la rama de trabajo: la consulta nativa se migró a `extendedBookings.queryExtendedBookings` de `@wix/bookings` (Bookings Reader V2), filtra/ordena por `updatedDate` y `status` sin prefijo `booking.`, conserva el filtro de estados vigente y pagina con `pagingMetadata.cursors.next`. El test contractual se ha actualizado para incluir reservas antiguas modificadas recientemente y una segunda página. Pendiente CI del SHA de PR; Runtime Wix sigue NOT RUN.
5. `recordRevision()` genera revisión numérica o timestamp determinista para el artefacto. El cursor CMS se protege mediante `version` numérica y CAS; no se ha localizado una mutación CMS que necesite `safeRev` en este worker. Mantener el requisito separado sin introducir una abstracción sin consumidor.
6. Writer general sigue cerrado por `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; no habilitarlo. Dry-run y upload/read-back Runtime no están acreditados. El cambio de Reader V2 solo modifica lectura; no abre Graph ni escritores.

## Revalidación tenant y bloqueos 2026-12-23 (lectura de solo lectura)

- **Automations V2:** query de activas devolvió 7/7; Get individual confirmó las siete PREINSTALLED ACTIVE, revision 2 y `settings.disableStatusChange=true`. Triggers: guardar tarjeta; notificación de agente; notificación Aria; confirmación de email de miembro; confirmación de suscripción; aviso de límite CMS; reset de contraseña. Ninguna usa trigger Bookings/checkout/pago. La automatización de aplicación `Configuración de control laboral` (ID `6e80b403-4903-4c5a-bfb7-d3b40ed014be`) está INACTIVE, revision 5, y admite cambio de estado; no se modificó ninguna automatización. No ejecutar casos que disparen los siete triggers bloqueados.
- **CMS QA:** query consistente por `testRunId=TPV-1797976047595` devuelve exactamente 1 `MovimientosCaja` y 8 `QAE2ESimulaciones`. El movimiento acredita `fixtureId=testRunId`, `environment=synthetic`, `recordNature=qa-evidence`, `recordSource=qa`, `cashOperationType=operacion-tpv`, `projectionStatus=not-projected` y `estadoEnvioAEAT=aislado-no-enviado`. Los ocho registros tienen `qaMarker` explícito, `recordNature=qa-evidence`, `environment=synthetic`, `commitSha=main` y `status=passed`. La identidad QA está demostrada; no se ha borrado ningún registro. La eliminación sigue requiriendo autorización específica del propietario y el reset debe conservar inventario/read-back. **Decisión del propietario (2026-12-23): conservar los nueve registros íntegros como evidencias QA; no borrar ni resetear estas anotaciones.** Cualquier futura operación de limpieza queda fuera del alcance autorizado. La rama de trabajo añade además una protección server-side por `testRunId` que rechaza cualquier intento de borrado de este lote incluso desde mantenimiento sintético; su test contractual y CI del nuevo SHA están pendientes.
- **CajaActual:** query consistente confirma cero registros. El código de `obtenerEstadoCaja` no crea estado al leer; `abrirSesionCaja` inicializa el singleton cerrado bajo lock y exige read-back solo tras autorización y validación de apertura. No se ha invocado ni se ha abierto sesión. El bootstrap no equivale a apertura económica.
- **TPV/fiscal:** `tpvNativeOrderPayload.js` crea órdenes POS `FULL_PAYMENT_OFFLINE`, `APPROVED/NOT_PAID` y con notificaciones de comprador/negocio desactivadas. `events.js` limita la recuperación fiscal automática a `channelType === "WEB"`; los pedidos POS no entran en esa ruta. Contratos offline existentes; Runtime y roles siguen NOT RUN.
- **Bookings Preview:** existe `.github/workflows/wix-booking-preview-authenticated-readonly-runtime.yml`, que fija modo read-only, exige `?rc=test-site`, usa storage state QA, bloquea submit/create y no invoca pagos ni notificaciones. No ejecutado en este corte; requiere dispatch manual desde GitHub Actions y el secreto `WIX_BOOKING_MEMBER_STORAGE_STATE_JSON` o su alias. También existe `wix-preview-readonly-battery.yml`: TPV autenticado read-only (secreto `WIX_TPV_STORAGE_STATE_JSON`) y disponibilidad Bookings read-only; su descripción advierte que el CMS nativo es LIVE, pero los jobs no escriben. No confundir disponibilidad read-only con E2E de escritura.
- **Servicios/pagos:** `reservas.web.js::_mapServiceToDTO` ya obtiene opciones de pago de Wix Bookings Services V2 y no usa flags CMS como autoridad. PR #1641 añade test de regresión con discrepancia CMS/native; #522 queda abierto hasta que CI del HEAD final pase y la prueba se integre.
- **SharePoint:** `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; no se ha ejecutado dry-run con escrituras, Graph upload, read-back ni cambio de ACL. Reader V2 de Bookings está en PR #1641; su CI está pendiente en el HEAD de esa PR.

Estas comprobaciones acreditan solo lecturas del tenant y revisión de código. No acreditan Preview, Runtime E2E, persistencia de nuevas operaciones, ausencia universal de notificaciones, aislamiento Sandbox/Live, Graph ni publicación. Release permanece **NO-GO**.

## Próxima secuencia única
1. P0: test offline de concurrencia/bootstrap añadido a `tpv.caja-reconciliation.repository.test.mjs`: dos llamadas concurrentes deben producir un único singleton cerrado, una creación y una recuperación idempotente, sin movimientos ni transacciones económicas. En el SHA `0ac7259`, Layer 1 pasó (61 suites/759 tests) pero Layer 2 fue cancelado al alcanzar el timeout global de 35 min durante la suite `sharePointSync.test.mjs`; el log no demuestra todavía la causa interna. Runner actualizado en `f0f91e0` para emitir el nombre de cada suite, imponer timeout individual de 120 s y registrar el error ETIMEDOUT en vez de bloquear CI indefinidamente. La consulta Reader V2 se contrastó además con la tabla oficial de filtros: las claves admitidas son `updatedDate` y `status` (sin prefijo `booking.`); corregido el filtro y el sort en el SHA `32e65ff`, y ajustado el contrato. La documentación oficial confirma que el objeto devuelto anida cada reserva bajo `extendedBookings[].booking`, mientras filtro/sort usan los nombres de campo sin prefijo. En el head `c9daa0c`, Layer 1 PASS (61/759), Layer 2 FAIL por ETIMEDOUT individual de 120 s en `sharePointSync.test.mjs` (0 tests); causa interna aún no determinada. Ver corte documental de PR #1641 al inicio.
2. P0: revisar contratos y pruebas TPV RBAC/events.js; Runtime por perfiles sigue NOT RUN.
3. P0: resolver entorno de prueba Bookings que no genere cobros ni notificaciones; verificar lifecycle nativo F1/F2 y expiración Cart V2.
4. P0/P1: completar auditoría estática y contractual de Graph, sin activar writer.
5. P1: privacidad/consentimiento, laboral, catálogo IVA y datos legales; cualquier valor real faltante se deja como bloqueo, no se inventa.
6. Actualizar docs y abrir PR por lote; nunca editar main, fusionar ni publicar desde esta tarea.

## Límites de autorización
La autorización administrativa general permite auditoría, lecturas, cambios en ramas, pruebas offline y PR. No convierte en autorizados cobros, notificaciones, reservas/cancelaciones LIVE, borrado de datos, cambios de ACL/roles/secretos, activación de cron/writers/automatizaciones, remisiones fiscales ni publicación. Esos efectos siguen sujetos a gates y autorización específica cuando puedan afectar a personas, datos productivos o sistemas externos.

---

# STATE-NOW — estado operativo canónico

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
5. **Acceso TPV:** visibilidad de página con roles nativos Wix `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`. Los WebMethods usan `Permissions.Anyone` solo como transporte y la autorización de negocio se resuelve en un guard backend central. MEMBER consulta roles Wix server-side; USER colaborador conserva Bookings Staff y allowlist existente. STAFF no obtiene operaciones manager-only. No aceptar roles del navegador ni duplicar listas de autorización.
6. **Fiscalidad:** Veri*Factu/SIF queda fuera del MVP operativo. Solo `TEST_EXTERNAL` bajo sus gates. Producción fiscal, firma, writers externos y remisiones AEAT permanecen bloqueados.
7. **Capa externa:** Wix backend → Microsoft Graph v1.0 → SharePoint es el único writer previsto. Power Automate se limita a alertas y conciliación auxiliar. No recrear RawSourceOutbox ni el pipeline RAW retirado.

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220` (referencia histórica de funcionalidad, no SHA actual ni evidencia Runtime). La topología confirmada es la misma colección física `MovimientosCaja`. No hay dos colecciones físicas ni una caja unificada. Sandbox/Live no se deben inferir a partir del nombre de la colección: comprobar el data plane real.

## 3. Implementación de código revisada

| Dominio | Implementación localizada en main | Aceptación |
|---|---|---|
| TPV RBAC | `security.js`, `tpvMemberRolesCore.js`; MEMBER compara subject/token con miembro actual y consulta `currentMember.getRoles()`; USER conserva Bookings Staff; manager-only exige PROPIETARIO/Admin | Código integrado y CI offline PASS en PR #1637. Runtime por identidad: NOT RUN |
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


## Bloqueo CI SharePoint — diagnóstico en curso (2026-12-23)

- Evidencia reproducible: GitHub Actions run 51380330866, job 158748107240, SHA probado `c9daa0cddc723dfe1f77428f2dc63fb0eab80e67`.
- Layer 2 ejecutó 45 suites: 44 suites terminaron correctamente (378 tests PASS, 0 FAIL); `sharePointSync.test.mjs` terminó como fallo del subprocess con `ETIMEDOUT` tras 120 s, registrando `tests=0`, `pass=0`, `fail=0`. No es evidencia de una aserción funcional fallida.
- Se añadió en la rama un timeout individual de 15 s a cada test de `sharePointSync.test.mjs` (commit `dc44f4f0caec1746d2802e74bda1b7a7647f6453`) para que un await/test bloqueado se identifique por nombre en la siguiente ejecución. Este cambio es diagnóstico, no se declara corrección del bloqueo.
- El timeout individual no diagnostica un bloqueo durante la evaluación/importación estática del módulo; si la siguiente ejecución vuelve a terminar sin TAP ni nombre de test, el siguiente aislamiento debe ser del grafo de imports.
- No aumentar el timeout global, omitir la suite, relajar aserciones ni marcarla como flaky para conseguir CI verde.
- Estado al documentar: PR #1641 abierta; ejecución CI para el commit diagnóstico aún no acreditada. No se ha ejecutado Runtime, tenant ni SharePoint Graph. Writer SharePoint continúa deshabilitado; AEAT/SIF aislado.
