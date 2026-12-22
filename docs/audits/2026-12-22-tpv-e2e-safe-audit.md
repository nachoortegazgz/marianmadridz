# Auditoría TPV y criterios de E2E seguro — 2026-12-22

**Baseline:** `main@f64d7af4a1a8603df6c88f1128ff4f2eb2943cb4`.
**Alcance:** venta/pagos, devoluciones, caja, Ticket X, cierre Z, repositorio/ledger y preparación de E2E.
**Método:** lectura de código y contratos en el SHA indicado; workflows post-merge; contexto Wix de solo lectura.
**Límite:** no se ejecutaron escrituras Wix, pedidos, pagos, devoluciones, cierres, anotaciones CMS ni operaciones AEAT. No se afirma Runtime/E2E PASS.

## Veredicto

- **Código/CI:** las correcciones TPV recientes están integradas en `main`; Backend offline quality gates y Wix platform guards finalizaron SUCCESS en el SHA exacto indicado (runs 51186062163 y 51186061864).
- **Runtime TPV:** NOT RUN.
- **Anotaciones CMS QA:** writer integrado por #1614; create → read-back → cleanup → read-back en Wix Runtime NOT RUN.
- **E2E TPV:** BLOCKED / NOT ACCEPTED. No confundir CI ni simulación offline con persistencia en tenant.
- **Release:** NO-GO.

## Hallazgos por dominio

### 1. Venta y cobros

La intención comercial de `TransaccionesTPV` no acredita por sí sola el cobro. El flujo conserva la separación entre pedido Wix, confirmación de pagos, ledger físico y auditoría. El contrato V1 usa un único pedido por venta y pagos parciales secuenciales; no admite enviar varios medios como un lote simultáneo. Efectivo requiere confirmación del operador; tarjeta externa y Bizum requieren referencia y confirmación externa antes de registrar el parcial. Los registros offline de Wix no ejecutan el cargo en datáfono/Bizum.

**Riesgo residual:** las escrituras en Orders/Order Transactions son efectos LIVE de Wix Apps. No ejecutar el runner de sitio publicado ni invocar operaciones nativas en tenant hasta tener autorización/gates explícitos y contención demostrada de automatizaciones y efectos secundarios. Un pago offline evita un cargo PSP, pero no convierte el pedido/registro en una fixture aislada.

### 2. Devoluciones

El contrato implementado admite devolución en efectivo; no implementa reembolso PSP de tarjeta/Bizum ni rectificativa fiscal AEAT. La ruta mantiene idempotencia por clave, exclusión por venta, validación del pago/venta original, límites acumulados y estado pendiente recuperable. La selección de un registro más reciente con empate de secuencia/fecha debe continuar fallando de forma segura hacia reconciliación pendiente; no eliminar esa condición.

El cierre Z consulta devoluciones pendientes bajo el lock de sesión y bloquea el cierre. La ausencia de builder AEAT de rectificativa/RegistroAnulacion sigue siendo una exclusión/gap fiscal explícito; AEAT permanece fuera del MVP y aislado.

### 3. Ticket X y caja

Ticket X es de solo lectura: no debe adquirir lock de cierre, escribir ledger/auditoría ni actualizar proyección. Expone inconsistencias conocidas, ventas pendientes y devoluciones pendientes como incidencias, en lugar de presentar la sesión como íntegra.

La caja mantiene separación entre `MovimientosCaja` (ledger físico append-only), `CajaActual` (proyección), `TransaccionesTPV` (intención/estado comercial) y `ControlOperativo` (locks/idempotencia/auditoría). No crear ledgers paralelos ni tratar `HistoricoCierresZ` como writer de cierre Z.

### 4. Cierre Z

`tpvCierres.web.js` es el único responsable del cierre Z. El flujo re-lee la sesión dentro de `withTpvSessionLock`, impide cerrar con devoluciones o ventas pendientes, valida los seis medios de recuento y conserva el segundo recuento como valor definitivo. Un primer recuento discrepante o una auditoría de primer recuento que se vuelve obsoleta activa `closePending` y exige un segundo recuento completo.

**Corrección integrada:** PR #1615 corrige el caso en que el primer recuento había conciliado, pero su auditoría quedó obsoleta tras cambios del ledger: el segundo recuento ya no exige que la auditoría histórica indique `matched=false`; exige que exista y que `closePending` siga activo. La regresión está cubierta en `tpv.z-close-session.regression.test.mjs`.

El Ticket Z usa clave idempotente por sitio/sesión. La ruta de replay verifica el fingerprint y repara movimiento/proyección sin crear un segundo cierre. La persistencia del cierre contempla un único movimiento `CIERRE`, actualización de proyección y auditoría. La respuesta indica `fiscalLedgerWritten: false`; no se presenta como emisión fiscal.

### 5. Repositorio y concurrencia

El repositorio centraliza consultas, paginación, locks, inserciones idempotentes, ledger y proyecciones. Los importes de cierre se normalizan a unidades menores enteras y la lectura debe fallar al alcanzar el límite duro de consulta, no devolver un resumen truncado como si fuera completo. La proyección `CajaActual` no sustituye al ledger.

Los contratos offline cubren recuperación del segundo recuento, cierre con pendientes, replay, movimiento único de cierre, reparación de proyección, importes en céntimos y controles de migración sintética. **No demuestran concurrencia real ni consistencia bajo Runtime Wix**. Issue #525 mantiene la aceptación Runtime de concurrencia de CajaActual pendiente.

## Bloqueos de aceptación

1. **P0 autorización (#1616):** el requisito rector pide roles Wix `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`. La implementación backend actual exige identidad activa y asociación Bookings Staff/roles internos; la documentación SDK consultada no acredita un método V2 backend para leer los roles Wix personalizados. No confiar en claims del navegador, no introducir API legacy y no retirar la guardia backend. Requiere decisión arquitectónica explícita del propietario o API V2 oficial server-side.
2. **P0 concurrencia (#525):** falta prueba autorizada en Runtime de escritores concurrentes, lock, replay, expiración/liberación y read-back de la proyección.
3. **Runtime del writer QA (#1614):** falta create/read-back/cleanup/read-back de `QAE2ESimulaciones` con identidad autorizada.
4. **E2E de dominio:** falta observar en tenant la cadena venta → pedido → pagos parciales → ledger/auditoría → devolución (efectivo) → Ticket X → segundo recuento → Ticket Z → read-back y conciliación.

## Condiciones para un simulacro seguro

- No usar Wix Editor Preview como Sandbox para Orders, Bookings o Payments; las colecciones Wix Apps pueden afectar LIVE.
- No ejecutar operaciones de Orders/Payments, reservas, notificaciones, automatizaciones, jobs, writers externos ni AEAT sin autorización/gates específicos.
- No ejecutar `scripts/wix-published-site-tpv-e2e.mjs` como prueba inocua: el runner de sitio publicado contiene fases de pagos y escrituras de comercio; requiere revisión de preflight, doble aprobación y autorización específica antes de cualquier dispatch.
- Mantener AEAT fuera del MVP: `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`, `PRODUCTION_APPROVED=false`; solo `TEST_EXTERNAL`.
- Para pruebas offline, usar fixtures/adaptadores que sustituyan únicamente las dependencias externas; mantener la lógica de dominio real.
- Las anotaciones QA deben limitarse a `QAE2ESimulaciones`, con `testRunId`, marcador QA y evidencia sin PII. Nunca usarlas para simular una venta/pago/cierre ni como ledger.

## Resultado de auditoría

No se identifica en este corte un nuevo defecto funcional confirmado que justifique un parche de código adicional en venta, devolución o cierre Z. La corrección P0 de recuperación del segundo recuento ya está integrada y CI está verde. Los riesgos que impiden declarar el objetivo completo son de autorización, concurrencia y Runtime/tenant, no se resuelven debilitando guards ni añadiendo mocks.

**Cierre honesto:** auditoría estática/contractual y CI post-merge PASS dentro de su alcance; Runtime, tenant E2E y aceptación final NOT RUN/BLOCKED.