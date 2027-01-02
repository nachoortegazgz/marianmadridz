# Grafos de trazabilidad y verificación de flujos — 2027-01-01

**Tipo:** auditoría estática de código y contratos, solo lectura del producto.  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Baseline inspeccionada:** `main@b496b19cf7e122a4da1463a7bc78b2393255eb68`  
**Rama documental:** `docs/refresh-flow-traceability-2027-01-01`  
**Alcance:** reservas simples/duales, seguridad, TPV/caja, persistencia, integraciones y fronteras fiscales.  
**No alcance:** ejecución de escrituras Wix, pruebas Runtime, cambios de permisos/configuración, activación de jobs/writers, cobros, notificaciones o remisiones AEAT.

## 1. Cómo leer estos grafos

- **[CODE]** arista respaldada por imports, invocaciones o implementación inspeccionada en el baseline.
- **[CONTRACT]** arista/invariante declarada en contrato de dominio; requiere contraste con código/runtime cuando se indica.
- **[CI]** existe cobertura automatizada localizada; no implica que se haya ejecutado en esta auditoría.
- **[PENDING]** falta evidencia suficiente o el paso depende de Runtime/tenant/E2E.
- Los grafos describen rutas y dependencias identificadas, no demuestran por sí mismos que el entorno Wix esté desplegado con ese SHA.
- Los nombres de colecciones distinguen autoridad de negocio y proyecciones; no se presupone atomicidad multi-documento de Wix Data.

## 2. Grafo maestro: petición a resultado conciliado

```mermaid
flowchart TD
    A[UI / evento / solicitud] --> B[Validación de entrada]
    B --> C[Identidad y autorización backend]
    C --> D[WebMethod / controlador de dominio]
    D --> E[Core / saga / reglas de negocio]
    E --> F[Lock + idempotencia + correlación]
    F --> G[Writer nativo Wix / CMS DAL]
    G --> H[Persistencia en sistema propietario]
    H --> I[Read-back independiente]
    I --> J[Proyección / evento / entrega]
    J --> K[Conciliación de estados e importes]
    K --> L[Respuesta final + traceId + evidencia]
    I -->|incompleto / incierto| R[Recuperación / reconciliación pendiente]
    G -->|error parcial| R
    C -->|denegado| X[Error seguro y trazable]
```

**Regla de aceptación:** no se considera cerrado un flujo porque el WebMethod responda SUCCESS. Deben probarse por separado persistencia, read-back, entrega/proyección y conciliación. Si una operación queda incierta, el flujo debe bloquear el replay ciego y conservar una ruta de recuperación.

## 3. Grafo de reservas

### 3.1 Entrada, disponibilidad y saga

```mermaid
flowchart TD
    UI[Calendario de reservas] --> AV[reservas.web.js: disponibilidad Bookings V2]
    AV --> SLOT[Slots F1 / F2 y recurso]
    UI --> WM[citasManager.web.js: processDualBooking]
    WM --> ID[Sesión SiteMember + memberId/contactId resueltos en servidor]
    ID --> VAL[Validación de payload / servicio / horario / consentimiento]
    VAL --> SAGA[bookingSaga.js: executeBookingSaga]
    SAGA --> LOCK[bookingCore.js: locks de slot + intent transaccional]
    LOCK --> NATIVE[Bookings V2 createBooking]
    NATIVE --> PROJ[CitasF2: _persistBooking / proyección]
    SAGA --> CART[Cart V2 checkout de F1 si canal ONLINE]
    CART --> OUT[Resultado con IDs / pairToken / traceId]
    PROJ --> RB[Read-back nativo y CMS]
    RB --> REC[Reconciliación / compensación]
```

**Rutas inspeccionadas:** `src/pages/Calendario de reservas 2.q39h6.js`, `src/backend/citasManager.web.js`, `src/backend/reservas.web.js`, `src/backend/booking/bookingSaga.js`, `src/backend/booking/bookingCore.js` y `src/backend/events.js`.

### 3.2 Invariante dual F1/F2

```mermaid
flowchart TD
    START[Solicitud dual validada] --> F1[Crear reserva nativa F1]
    F1 --> F1RB[Leer y confirmar F1]
    F1RB --> GAP[Calcular inicio F2 = F1.end + exposureDuration]
    GAP --> SAME[Validar mismo resourceId y slot F2]
    SAME --> F2[Crear reserva nativa F2]
    F2 --> F2RB[Leer y confirmar F2]
    F2RB --> PAIR[Persistir ambas proyecciones CitasF2 con pairToken]
    PAIR --> CHECK[Conciliar IDs, recurso, fechas, gap y estados]
    F1 -->|fallo / resultado incierto| COMP[Compensación o repair-required]
    F2 -->|fallo| COMP
    F2RB -->|read-back incompleto| COMP
    COMP --> AUDIT[ControlOperativo / intentos / trazas]
```

**Invariantes de contrato:** F1 es visible y comercializable; F2 es interna/no reservable online; F1 y F2 son dos reservas nativas independientes, vinculadas por correlación; mismo recurso; F2 empieza exactamente en `F1.end + exposureDuration`; la reserva dual es indivisible a nivel de negocio. No se usa Multiservice para representar el gap.

**Puntos de control que deben cubrir las pruebas:**
- F1 y F2 tienen IDs nativos distintos y mismo cliente/recurso esperado.
- Pair token estable, sin duplicados al repetir la misma petición.
- Slot F2 calculado con zona `Europe/Madrid`, incluido cambio DST.
- Fallo antes/después de cada Writer, timeout con resultado incierto, compensación y recuperación.
- Pago F1 y estado F2 interno conforme al contrato; pago tardío y abandono de checkout.
- Reprogramación/cancelación concurrente sin dejar una fase huérfana.

**Evidencia localizada:** suites `booking.availability.saga.test.mjs`, `qa.dual-booking.writer.offline.test.mjs`, pruebas de concurrencia y diario de reprogramación. La matriz `docs/E2E-RESERVAS-MATRIZ.md` indica que el Runtime de escritura está bloqueado por la compartición CMS/Test Site y que el workflow actual es read-only. Por tanto, las suites offline no demuestran Writer V2 Runtime ni read-back E2E.

## 4. Grafo de seguridad y autorización

```mermaid
flowchart TD
    REQ[Solicitud] --> TOKEN[security.js: getTpvIdentityContext]
    TOKEN --> TYPE{Token USER o MEMBER válido?}
    TYPE -->|No| DENY[Denegar]
    TYPE -->|Sí| ROUTE{Tipo de identidad}
    ROUTE -->|MEMBER| MEMBER[Subject coincide con miembro actual]
    MEMBER --> ROLES[currentMember.getRoles en servidor]
    ROLES --> ROLE[Resolver STAFF / propietario / Admin]
    ROUTE -->|USER| USER[Allowlist developer o Bookings Staff mapping]
    USER --> OP[tpvOperatorContext / contexto de operador]
    ROLE --> OP
    OP --> GUARD[Guard específico del WebMethod]
    GUARD --> ACTION[Operación de dominio]
    GUARD -->|Sin privilegio / contexto inválido| DENY
```

**Código localizado:** `src/backend/security.js`, `src/backend/tpv/tpvOperatorContext.js`, guards de los WebMethods TPV. El README TPV describe `Permissions.Anyone` como transporte, no como autorización; la ACL de la página Wix y los guards backend son fronteras separadas. La UI `#htmlTPV` no debe ser la autoridad de permisos.

**Verificaciones pendientes de Runtime:** identidad USER/MEMBER real, asignaciones efectivas de roles Wix, ACL nativa de página, acceso directo a WebMethods y denegación de acciones manager-only. CI contractual no prueba la configuración efectiva del tenant.

## 5. Grafo TPV y caja

### 5.1 Venta, pagos parciales y ledger físico

```mermaid
flowchart TD
    HTML[#htmlTPV] --> BRIDGE[tpvPageController.js / widgetBridge]
    BRIDGE --> VALID[Validación de payload y medios]
    VALID --> AUTH[Guards backend + rate limit]
    AUTH --> SALE[tpvVentas.web.js: registrarVenta]
    SALE --> CATALOG[Catálogo Wix + cálculo de impuestos]
    CATALOG --> ORDER[Wix eCommerce Order]
    SALE --> INTENT[TransaccionesTPV: intención / estado]
    PAY[Parcial EFECTIVO / TARJETA externa / BIZUM externo] --> COLLECT[registrarCobroVentaPendiente]
    COLLECT --> NATIVE[Wix Order Transactions: addPayments]
    COLLECT --> LEDGER[MovimientosCaja: PAGOS append-only]
    COLLECT --> AUDIT[ControlOperativo: auditoría / idempotencia]
    NATIVE --> READ[Read-back pedido / pagos]
    LEDGER --> READ
    INTENT --> READ
    READ --> RECON[Conciliar suma pagada = total]
    RECON --> DONE[Venta PAID / CONFIRMADA]
    RECON -->|pendiente o incierta| REC[No repetir cobro; recuperar por correlación]
```

**Distinción económica obligatoria:** venta/intención no equivale a cobro; anotación Wix de pago offline no equivale a captura PSP ni autorización bancaria; movimiento físico de caja es ledger independiente. Tarjeta/Bizum requieren referencia externa y confirmación del operador. El V1 permite parciales secuenciales de un medio por petición, acumulados en un pedido único.

### 5.2 Sesión, movimientos, X y Z

```mermaid
flowchart TD
    OPEN[abrirSesionCaja] --> AUTH[Resolver operador + guard]
    AUTH --> LOCK[Lock de sesión / ledger]
    LOCK --> SESSION[Sesión de caja]
    LOCK --> MOV[MovimientosCaja: APERTURA]
    LOCK --> AUD[ControlOperativo: auditoría]
    SESSION --> RB[Read-back sesión + movimiento + auditoría + CajaActual]
    MOV --> RB
    AUD --> RB
    RB --> SNAP[CajaActual: proyección canónica]
    SNAP --> X[generarTicketX: lectura y resumen]
    X --> COUNT[Conteo por medio + segundo recuento si discrepancia]
    COUNT --> Z[generarCierreZ: guard manager]
    Z --> ZREC[Ticket Z + movimientos cierre + proyección cerrada]
    ZREC --> HIST[Histórico / exportación de cierres]
```

**Código localizado:** `tpvCaja.web.js`, `tpvVentas.web.js`, `tpvMovimientos.web.js`, `tpvCierres.web.js`, `tpvCierresCore.js`, `tpvRepository.js`, `tpvNativeCommerce.js` y `tpvPageController.js`.

**Colecciones/autoridad:**
- `TransaccionesTPV`: intención comercial y estado de venta.
- Wix Orders/Order Transactions: pedido y registros de pago nativos.
- `MovimientosCaja`: ledger físico append-only.
- `ControlOperativo`: locks, idempotencia y auditoría.
- `CajaActual`: proyección de sesión/snapshot; no es ledger.
- `HistoricoCierresZ`: histórico de solo lectura; no es el writer Z.

**Pruebas localizadas:** `tpv-09-persistent-sequential.integration.test.mjs` y contratos de módulos, read-back, ledger, X/Z y conciliación. El test TPV-09 está descrito como integración offline con dobles locales de CMS/eCommerce, no como Runtime Wix.

 **Corrección verificada en `main`:** `tpvCaja.web.js::abrirSesionCaja` consulta la auditoría mediante el campo físico superior `dedupeKey` (`idempotencyKey + ":AUDIT"`) y mantiene las comprobaciones de acción, entidad y correlación con el movimiento. El contrato `tpv.session-open.readback.contract.test.mjs` exige esa consulta; `tpv-09-persistent-sequential.integration.test.mjs` invoca el WebMethod real `abrirSesionCaja`, realiza tres llamadas secuenciales a `registrarCobroVentaPendiente`, verifica el read-back del pedido/pagos/movimientos y cierra Z. El archivo de integración está incluido en la suite autodetectada `run-all.mjs`. CI post-merge de `main@b496b19cf7e122a4da1463a7bc78b2393255eb68`: backend offline quality gates SUCCESS (run `53199118977`; Layer 1, Layer 2, suite completa, SDK y ESLint SUCCESS), Wix platform guards SUCCESS (run `53199119126`) y Documentation quality SUCCESS (run `53199119073`). Esto acredita CI offline, no Wix Runtime/E2E.

## 6. Grafo de datos y sistemas de autoridad

```mermaid
flowchart LR
    BOOK[Wix Bookings V2] -->|bookingId / service / resource| CITA[CitasF2: proyección]
    CITA -->|pairToken / traceId| CONTROL[ControlOperativo]
    CATALOG[Wix Services / Stores Catalog] --> SALE[TransaccionesTPV]
    SALE --> ORDER[Wix eCommerce Order]
    ORDER --> PAYMENT[Order Transactions]
    SALE -->|correlación| LEDGER[MovimientosCaja]
    PAYMENT -->|payment reference| LEDGER
    LEDGER --> CAJA[CajaActual]
    CONTROL --> CAJA
    LEDGER --> Z[Ticket Z / cierres]
    Z --> HIST[Histórico de cierres]
```

No tratar proyecciones como autoridad nativa de Wix Apps. No asumir atomicidad entre Bookings, Orders, CMS, caja y auditoría. Cada arista cross-system necesita clave de correlación explícita, idempotencia, read-back y conciliación.

## 7. Grafo de integraciones documentales y frontera fiscal

```mermaid
flowchart TD
    WIX[Wix CMS / Wix Apps: fuente operativa] --> PROJ[Proyección minimizada allowlist]
    PROJ --> SYNC[runSharePointSync]
    SYNC --> GRAPH[Microsoft Graph app-only]
    GRAPH --> FILE[Biblioteca MarianMadrid_RegistroFiscal]
    FILE --> VERIFY[Read-back + checksum]
    VERIFY --> CURSOR[Cursor CAS / estado de sync]
    SYNC --> TRACE[executionTraces]
    TRACE -->|gate false| SKIP[SKIPPED]
    WIX --> FISCAL[Dominio fiscal separado]
    FISCAL --> LEDGER[AeatFiscalLedger]
    LEDGER --> OUTBOX[AeatFiscalOutbox]
    OUTBOX --> AEAT[AEAT / VeriFactu]
    OUTBOX -->|comunicaciones no habilitadas| HOLD[TEST_EXTERNAL / no remisión real]
```

**Código localizado para Graph:** `src/backend/exports/sharePointSync.js`, `src/backend/exports/sharePointGraph.js`, `src/backend/crons.js::syncSharePointRegistryJob` y `src/backend/jobs.config`. El runner contiene proyección/allowlist, lock, paginación, cursores y read-back de integridad; el dominio `executionTraces` conserva su gate independiente. La declaración de un cron no prueba que el SHA esté desplegado ni que el job se haya ejecutado en Runtime. No se ha ejecutado writer Graph en esta auditoría.

**AEAT:** el grafo muestra la frontera de arquitectura/colecciones descrita por el proyecto; no se inspeccionó en este lote el código fiscal de origen. Se conserva aislado y no se modifica ni se activa. La remisión real y cualquier cambio del código oficial AEAT/SIF/VeriFactu/QR quedan fuera de alcance.

## 8. Matriz de verificación derivada de los grafos

| ID | Flujo / criterio | Código y pruebas localizadas | Evidencia actual en esta auditoría | Estado |
|---|---|---|---|---|
| G-01 | Entrada → validación → autorización → WebMethod | `citasManager.web.js`, `security.js`, contratos TPV/Bookings | Inspección estática | CODE |
| G-02 | Reserva simple Bookings V2 → proyección → read-back | `bookingSaga.js`, `bookingCore.js`, `reservas.web.js`; suites de saga | Código/suites localizados; Runtime escritura no acreditado | PENDING Runtime |
| G-03 | Dual F1/F2: mismo recurso, gap exacto, pairToken | `bookingSaga.js`, `bookingCore.js`; suites duales | Invariante contractual y rutas localizadas | CODE + CI histórica; Runtime NOT RUN |
| G-04 | Timeout, compensación, replay y concurrencia dual | `bookingSaga.js`, `events.js`, `ControlOperativo`; suites de saga/concurrencia | No se ejecutó suite en esta auditoría | NOT RUN aquí |
| G-05 | TPV venta → Order → pagos parciales → ledger | `tpvVentas.web.js`, `tpvNativeCommerce.js`, `tpvRepository.js` | Código y suite TPV-09 localizados | CODE; offline test no reejecutado |
| G-06 | Apertura de sesión: sesión + APERTURA + audit + snapshot read-back | `tpvCaja.web.js`, `tpvRepository.js`, `tpv.session-open.readback.contract.test.mjs` | Consulta por `dedupeKey` y verificaciones correlacionadas presentes en main; contrato incluido en CI | CODE + CI SUCCESS; Runtime NOT RUN |
| G-07 | Ticket X / Cierre Z / segundo conteo / histórico | `tpvCierres.web.js`, `tpvCierresCore.js` | Implementación y contratos localizados | CODE; Runtime NOT RUN |
| G-08 | Identidad USER/MEMBER y manager-only | `security.js`, `tpvOperatorContext.js`, guards WebMethods | Contratos localizados; no lectura de tenant | CODE; Runtime NOT RUN |
| G-09 | SharePoint Graph upload → read-back → checksum → cursor | `sharePointSync.js`, `sharePointGraph.js`, cron | Implementación inspeccionada; no ejecución externa | CODE; Runtime NOT RUN |
| G-10 | AEAT aislamiento y remisión | Colecciones/documentos fiscales del proyecto | Solo frontera documental; código fiscal no inspeccionado | OUT OF SCOPE / NOT RUN |

## 9. Hallazgos, lagunas y riesgos de cobertura

1. **P1 — Apertura TPV:** causa de read-back corregida y ya presente en `main`; contrato y prueba de integración offline están incluidos en las suites. El riesgo residual es Runtime Wix: todavía no hay prueba de apertura/lectura en Preview con CMS real.
2. **P1 — Reservas duales:** las suites offline y contratos protegen muchas invariantes, pero la matriz E2E documenta bloqueo de escritura Runtime por CMS/Test Site compartido. Falta evidencia E2E de ambas reservas nativas, pago, cancelación/reprogramación, compensación y read-back en entorno aislado.
3. **P1 — Caja:** hay cobertura offline de TPV-09 para parciales secuenciales y Ticket Z; no acredita el tenant Wix ni una sesión real de Preview. La evidencia actual de CajaActual/MOVIMIENTOS/Transacciones en documentos de estado es snapshot fechado, no estado actual de este corte.
4. **P2 — Seguridad:** los contratos de código no acreditan ACL nativa, asignaciones efectivas ni pruebas autenticadas por tipo de identidad en Runtime.
5. **P2 — SharePoint:** código y job declarados no acreditan despliegue, cron efectivo, grant de escritura ni upload/read-back de Runtime. No disparar el writer desde esta auditoría.
6. **P0 — Fiscal:** no se inspeccionó código AEAT en este lote. Mantener el aislamiento; no inferir aceptación fiscal de la presencia de colecciones o diagramas.
7. **Calidad del mapa:** este documento es una trazabilidad estática manual basada en archivos/símbolos inspeccionados; no es todavía un call-graph generado automáticamente ni un análisis exhaustivo de todas las referencias dinámicas, eventos Wix, páginas, workflows y consumidores.

## 10. Criterios PASS/FAIL para aceptar cada circuito

- **PASS código:** todos los nodos y aristas críticas del flujo están implementados en el SHA; no hay writer/reader huérfano ni bypass; contrato y test protegen cada transición.
- **PASS offline/CI:** pruebas focalizadas y regresiones ejecutadas en el SHA exacto, con salida registrada y sin skips que oculten el criterio.
- **PASS Runtime:** ejecución en Wix Preview/entorno identificado con identidad autorizada, sin efectos externos reales no aprobados.
- **PASS E2E:** IDs correlacionados, persistencia en autoridad, read-back independiente, conciliación completa y cero huérfanos/duplicados.
- **FAIL:** violación de invariante, discrepancia, read-back incompleto, estado de éxito falso, duplicado, pérdida de correlación o bypass de autorización.
- **NOT RUN / BLOCKED:** capa no ejecutada o impedida por entorno, permisos o gate; no elevarla a PASS.

## 11. Siguiente paso prioritario

Con la corrección TPV #2400 integrada y CI offline verde, la siguiente prioridad es ejecutar la batería autenticada read-only de Wix Preview sobre el código sincronizado en Editor. E2E controlado de escritura sigue bloqueado por CajaActual declarada OPERATIVO y por registros sin anotación PRUEBA reconocible. No activar cobros reales, notificaciones ni remisiones fiscales.


## 12. Revalidación Wix CMS y Runtime — 2027-01-01

La lectura consistente del tenant se realizó después de integrar el grafo. El sitio figura `Draft`, pero el CMS no es sandbox y comparte el plano de datos LIVE.

| Colección | Recuento | Evidencia |
|---|---:|---|
| CajaActual | 1 | OPEN, 300 EUR, `environment=OPERATIVO`, `recordNature=CAJA_ACTUAL`, sin testRunId ni movimiento asociado |
| MovimientosCaja | 1 | 25 EUR, `qa-evidence`, `environment=synthetic`, fixture/testRun presentes, sin PRUEBA estándar |
| TransaccionesTPV | 14 | estados simulated/simulated-failed/simulated-refund; sin PRUEBA reconocible |
| CitasF2 | 25 | sin PRUEBA reconocible |
| ControlOperativo | 200 | recuento consistente |
| AeatFiscalLedger / AeatFiscalOutbox | 0 / 0 | sin registros fiscales/outbox |

- **Anotación E2E:** el workflow valida `human_annotation` y la incluye en el run-name, pero `scripts/wix-published-site-tpv-e2e.mjs` no la lee ni la persiste en `ControlOperativo`; no existe read-back CMS de esa anotación. No ejecutar el workflow hasta cerrar este gap.

**E2E write gate:** cerrado. No se ejecutó el workflow de escritura compartida. El singleton de CajaActual declara OPERATIVO y no es elegible para la migración sintética estrecha; no se le cambia la naturaleza ni se le aplica ESTADO CERO. Las 14 transacciones y 25 CitasF2 no se consideran PRUEBA solo por estados simulated o por la fecha.

**AEAT:** PR #2399 integró `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; producción y comunicaciones externas siguen false, entorno TEST_EXTERNAL. No se modificaron los módulos AEAT oficiales.

**Preview TPV:** PR #2400 integró el reintento de TPV directo tras la carrera de hidratación de frames. Backend quality, platform guards y Documentation quality SUCCESS en el head exacto de PR. Runtime read-only aún NOT RUN tras el merge.

**Superficie pública:** el sitio publicado todavía muestra `Bobby Fitness Studio`; la página legal publicada conserva placeholders de NIF/email/cookies y enlace ODR discontinuado. El Editor está Draft; no se hizo publicación ni edición web.

El baseline de los grafos de las secciones 1–11 sigue siendo el SHA indicado al principio del documento. Este apartado añade evidencia posterior y no eleva Runtime/E2E a PASS.


### Deuda/duplicidades: decisión de no borrar sin prueba de huérfano

- `src/backend/cajas.web.js` **no es código muerto**: búsqueda de consumidores en el HEAD revisado encuentra imports desde `eventLog.js`, `crons.js` y `events.js`, además de suites de reconciliación/proyección. Mantiene funciones de soporte como `updateCajaActualFromMovement`, `verifyFiscalHashChainIntegrity` y `queueFiscalRecovery`. `src/backend/tpv/tpvCaja.web.js` es el entrypoint de sesión TPV consumido por `tpvPageController.js` y `ZONA MARIAN`. No eliminar ni fusionar módulos hasta separar contratos y migrar consumidores con tests.
- La familia de autorización legacy sigue consumida por `security.web.js` y módulos de staff/operativa; el contexto TPV por roles MEMBER/USER es específico. No hacer una sustitución masiva por similitud de nombres.
- La búsqueda de referencias a `StoreCatalog/Products` no encontró consumidores en código fuente actual; la app usa Stores V3. Las colecciones legacy son gestionadas por Wix y no se borran desde el repositorio. La autoridad de catálogo/inventario del código sigue siendo Stores V3.
- `accountingLedger.js` y `aeatFiscalLedger.js` conservan dominios distintos deliberadamente. No unificar ni migrar registros históricos entre ellos.


---

## Addendum de revalidación — 2027-01-02

**HEAD actual contrastado:** `main@0edc1c8dda6db8f92b2084cf3191dfe504035f50`. Los grafos de este documento siguen siendo una trazabilidad estática cuya inspección base es `b496b19cf7e122a4da1463a7bc78b2393255eb68`; este addendum registra cambios posteriores relevantes y evita presentar el baseline anterior como HEAD actual.

### Cambios posteriores que afectan a los circuitos

| PR / merge | Cambio contrastado | Impacto sobre el grafo / aceptación |
|---|---|---|
| #2399 / `b68765ed24ca5d97a559f07abaf1347ca339e18b` | `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; comunicaciones externas y aprobación de producción siguen false; `TEST_EXTERNAL`. | Refuerza el cierre fail-closed de la frontera fiscal. No se modifica el código oficial AEAT ni se habilita remisión. |
| #2400 / `cd3fbb62685803ac921e4a917ab297dd9f63888d` | Reintento de navegación directa TPV tras carrera de hidratación del menú Preview, con tests. | Mejora el runner/flujo de QA; no demuestra que se haya repetido la navegación en Runtime. |
| #2401–#2403 | Revalidación documental y evidencia CMS; cuatro colecciones de registro vaciadas con read-back, CajaActual Estado Cero, etiquetas y tres índices finalmente ACTIVE. | Evidencia del tenant fechada 2027-01-01; no confundir con una lectura nueva ni con aislamiento CMS. |
| #2404 / `3c0b2efd3cdb944b5c5330d419ba53806f31dd29` | Cierre documental de auditoría de identidad y autorización TPV; los contratos USER/MEMBER ya estaban en main según esa revisión. | No añade nueva prueba de ACL efectiva ni autorización Runtime. |
| #2405 / `5ab6ed845fbf29184128348c39fad1b1da943534` | CSS-only para viewport de portátil 1100×640 y variante compacta 640–699 px; tests contractuales. | No altera nodos de negocio del grafo TPV. La validación visual en Wix Preview permanece pendiente. |
| #2406 / `0edc1c8dda6db8f92b2084cf3191dfe504035f50` | Cierre documental de implementación estética y checklist visual. | Confirma el límite CI offline ≠ renderizado Runtime. |

### Estado externo revalidado

- Wix GetSiteContext consultado el 2027-01-02: sitio Draft, Editor clásico, Velo enabled, Bookings instalado, Stores V3, Invoices V1, Europe/Madrid y EUR.
- PR #2405 tiene los tres workflows requeridos SUCCESS sobre su SHA de head. En el HEAD actual `0edc1c8...` se observaron Backend offline quality gates y Documentation quality SUCCESS; el status Markdown local links es SUCCESS. No se observó Wix platform guards ejecutado por push sobre ese HEAD.
- La corrección del read-back de apertura TPV por `dedupeKey` ya estaba integrada antes del baseline de este grafo (PR #2393 corregida y documentada en PR #2397); el contrato de read-back y TPV-09 offline siguen sin acreditar Wix Runtime.
- El estado Draft no convierte el CMS en sandbox. La matriz E2E de reservas debe leerse con el addendum actual de `docs/E2E-RESERVAS-MATRIZ.md`; las instrucciones de Published de su snapshot 2026-12-28 son históricas.

### Matriz de aceptación actualizada

| Circuito | Estado actualizado |
|---|---|
| G-01 Seguridad backend | Contratos de identidad/rol inspeccionados y documentados; ACL efectiva y prueba USER/MEMBER Runtime pendientes. |
| G-02/G-03 Reservas simple/dual | Código y pruebas offline localizadas; escritura/read-back E2E en Bookings V2 no ejecutada y bloqueada por CMS compartido. |
| G-04 Compensación/replay/concurrencia | No elevar a PASS Runtime; suites offline deben ejecutarse sobre SHA actual para nueva evidencia. |
| G-05/G-06 TPV venta/apertura | Read-back apertura corregido en main; TPV-09 cubre WebMethod y flujo secuencial con dobles locales; Runtime Wix no ejecutado. |
| G-07 X/Z | Contratos y lógica localizados; Runtime no ejecutado. |
| G-08 Roles y autorización | Contratos en main; tenant ACL y autorización real aún no comprobados. |
| G-09 SharePoint | Writer general autorizado e integrado; cron, secretos/grants efectivos y upload/read-back Runtime no comprobados. |
| G-10 AEAT | Gates fail-closed verificados en código; remisión externa no habilitada ni ejecutada. |

**Criterio de cierre de esta auditoría:** CI SUCCESS no equivale a Runtime, y Runtime read-only no equivale a E2E con escrituras. No ejecutar mutaciones de CMS, cobros, notificaciones, SharePoint Graph, jobs ni AEAT como parte de esta actualización documental.


---

## Addendum de baseline vigente — 2027-01-02 · main 3c36fbb

El addendum anterior de este archivo describía `0edc1c8...` como HEAD del corte inicial. Ese SHA sigue siendo el merge de PR #2406, pero ya no es el HEAD actual. Tras PR #2408, el HEAD de `main` es `3c36fbb2d15aa9ea3a3c8f1b3620c0f06003e5f0`.

- PR #2408: los checks Backend quality gates (53217274287), Wix platform guards (53217274273) y Documentation quality (53217274276) terminaron SUCCESS sobre `c676c6ba04c5fe3e1ee08f63d9994bba48cf003f`.
- Post-merge en el HEAD actual: Backend offline quality gates run 53217432712 SUCCESS y Documentation quality run 53217432617 SUCCESS.
- Wix platform guards no se ejecutó en push porque PR #2408 integró solo documentación y el workflow restringe paths de push; su ejecución en la PR sí fue SUCCESS.
- El status endpoint del HEAD post-merge expone Markdown local links SUCCESS; no afirmar un status platform-guards en ese SHA.
- El contenido de grafos es trazabilidad estática. Ni los checks ni el estado Draft certifican Runtime Wix, reservas reales, persistencia de tenant o visualización TPV. El siguiente gate sigue siendo la batería Preview read-only autenticada y la comprobación visual por el operador.
