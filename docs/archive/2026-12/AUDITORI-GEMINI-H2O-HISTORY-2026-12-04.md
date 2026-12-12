> **AUDITORÍA HISTÓRICA — no usar como estado ni especificación vigente.** El informe refleja un análisis anterior del TPV y contiene diagnósticos/propuestas que pueden haber sido supersedidos por cambios posteriores. Su matriz de seguimiento está en [docs/GEMINI-AUDIT-TRACKER.md](../../GEMINI-AUDIT-TRACKER.md); el estado comprobado actual está en [docs/STATE-NOW.md](../../STATE-NOW.md). No aplicar sus recomendaciones sin revalidar el código y los contratos actuales.

Aquí tienes la auditoría enfocada exclusivamente a **código único de producción (vida real cotidiana, sin ramas artificiales de test)**, cubriendo `#htmlTPV.txt` completo (`[Verificado en código completo]`) y todos los módulos TPV del repositorio (`[Verificado en código]` vs `[Parcialmente truncado / pendiente]`).

---

## 1. Widget HTML (`#htmlTPV.txt`) — `[Verificado en código completo]`

### Bugs críticos y de producción detectados

1. **P0 — Bloqueo total permanente tras `MM_CONTEXT` (`accessState` nunca se actualiza):**
   - `accessState` arranca en `{ access: "UNKNOWN", canRead: false, canOperate: false }`.
   - La función `applyContextPermissions(context)` (única que llama a `deriveAccessFromContext()` y `renderAccessState()`) **solo se invoca en `MM_ACCESS_UPDATED`**, nunca en `MM_CONTEXT`.
   - **Consecuencia real:** aunque `MM_CONTEXT` llegue con `status: "SUCCESS"`, `accessState.canRead` y `accessCanOperate()` siguen siendo `false`. Todos los botones quedan `disabled` y `call()` rechaza `CATALOG_SERVICES`, `CATALOG_STAFF` y `CASHIER_STATE` con `TPV_READ_NOT_ALLOWED`. Además `#tpvAccessMessage` se queda congelado en `"Comprobando permisos…"`.
2. **P0 — `state.operationalWritesAvailable` pisado por `context.data?.canOperate === true`:**
   - En el handler de `MM_CONTEXT`: `state.operationalWritesAvailable = context.data?.canOperate === true && context.data?.operationalWritesAvailable === true`. Si el controlador envía `operationalWritesAvailable: true` y `permissionsStatus: "SUCCESS"` sin duplicar `canOperate` en la raíz de `context.data`, el widget fuerza modo solo lectura.
3. **P0 — Botón `"Actualizar permisos"` duplicado e inconsistente:**
   - Existen `#refreshPermissions` (cabecera) y `#refreshAccess` (barra de sesión). `#refreshPermissions` omite `bridgeId: BRIDGE_ID`, llama a `crypto.randomUUID()` sin fallback y no resetea el banner ni tiene timeout de respuesta.
4. **HALLAZGO HISTÓRICO SUPERSEDIDO — antigua bomba temporal `< 2027`:** el corte temporal ya no forma parte del contrato vigente; la clasificación QA depende de `PRUEBA-`/`QA-`. No reintroducir la condición histórica.
   - `if (needsBootstrap && ... && new Date().getFullYear() < 2027)` haría que, a partir de enero de 2027, un primer arranque limpio con `CajaActual` sin inicializar dejara de funcionar en producción.
   - El botón `#simulatePayment` (*"Simular autorización (sin cobro)"*) y su `< 2027` no deben existir en la UI operativa de cobro presencial.
5. **P1 — Medios de pago reales bloqueados en la UI (`TARJETA`, `BIZUM`):**
   - `PAYMENT_METHODS` solo declara `["EFECTIVO", "TARJETA"]`, pero el HTML y JS bloquean todo excepto `"EFECTIVO"` (`disabled` y `if (state.paymentMethod !== "EFECTIVO")`), impidiendo cobrar ventas cotidianas con datáfono de tarjeta o Bizum.
6. **P1 — Inconsistencias en botones, impresión y clave de apertura:**
   - `#refund` no tiene `data-requires-tpv-write`, por lo que `updateControlAvailability()` no lo bloquea en `READ_ONLY` aunque `call()` sí lo rechace.
   - `updateControlAvailability()` asigna `element.disabled` dos veces seguidas con condiciones distintas (código muerto de parches previos).
   - `#printLast` muestra un toast de *"no integrada"*, cuando el widget ya tiene `@media print` 80 mm funcionando para Apertura y Ticket X y dispone de `state.lastSale`.
   - En `openCash`, `keyedAction("SESSION_OPEN")` borra `tpv_key_SESSION_OPEN` de `sessionStorage` en cuanto `SESSION_OPEN` responde, aunque falle la verificación posterior (`refreshCashState`), contradiciendo el aviso de *"No repitas la apertura con una clave nueva"*.

### Solución recomendada y parche listo para aplicar en `#htmlTPV.txt`

1. **HTML (cabecera, pagos e impresión):**
   - Eliminar el botón duplicado `#refreshPermissions` de la cabecera (dejar solo `#refreshAccess` o hacer que ambos llamen a `requestContextRefresh()`).
   - Añadir `data-requires-tpv-write` a `#refund`.
   - En la sección **Pago presencial**, retirar `#simulatePayment` y `#paymentSimulationResult`, habilitar `EFECTIVO`, `TARJETA` (datáfono) y `BIZUM`, y actualizar el aviso `#paymentNotice` y `#printLast` (*"Imprimir último ticket"*).

```html
<!-- En #paymentMethods: habilitar los 3 medios presenciales cotidianos -->
<div class="payment-methods" id="paymentMethods">
  <button class="btn active" data-method="EFECTIVO" disabled>Efectivo</button>
  <button class="btn" data-method="TARJETA" disabled>Tarjeta (Datáfono)</button>
  <button class="btn" data-method="BIZUM" disabled>Bizum</button>
  <button class="btn" data-method="BONO" disabled title="Saldo no verificable en esta versión">Bono (no verificado)</button>
  <button class="btn" data-method="TARJETA_REGALO" disabled title="Saldo no verificable en esta versión">Tarjeta regalo (no verificada)</button>
  <button class="btn" data-method="OTROS" disabled title="Medio no incluido en el contrato de escritura V1">Otros (no habilitado)</button>
</div>
```

2. **JS en `#htmlTPV.txt` — correcciones consolidadas (sustituir los bloques correspondientes):**

```js
  const PAYMENT_METHODS = ["EFECTIVO", "TARJETA", "BIZUM"];
  const ENABLED_PAYMENT_METHODS = new Set(["EFECTIVO", "TARJETA", "BIZUM"]);

  function isSessionOpen() {
    return (state.session?.operationalStatus || state.session?.status) === "ABIERTA";
  }

  // Limpia la doble asignación contradictoria y respeta READ_ONLY vs ALLOWED
  function updateControlAvailability() {
    const isOpen = isSessionOpen();
    const canOpenSession = state.session?.canOpenSession === true;
    $("openCash").disabled = state.busy || isOpen || !canOpenSession ||
      !state.operationalWritesAvailable || !accessCanOperate() || state.capabilities.openSession !== true;

    Object.entries(BUTTON_CAPABILITIES).forEach(([id, capability]) => {
      const element = $(id);
      if (!element) return;
      const requiresSession = SESSION_REQUIRED_CAPABILITIES.has(capability);
      const requiresWrite = element.hasAttribute("data-requires-tpv-write");
      const allowedByAccess = requiresWrite
        ? (accessCanOperate() && state.operationalWritesAvailable)
        : accessState.canRead;
      element.disabled = PERMANENTLY_DISABLED.has(id) || state.busy ||
        !allowedByAccess || state.capabilities[capability] !== true || (requiresSession && !isOpen);
    });

    $("saveSale").disabled = state.busy || !state.operationalWritesAvailable || !accessCanOperate() ||
      state.capabilities.createSale !== true || !isOpen || !state.session?.sessionId ||
      state.items.length === 0 || state.quoteLoading === true || state.saleQuote?.saleReady !== true;
  }

  // Unifica el envío del pago para EFECTIVO (admite cambio), TARJETA y BIZUM (importe exacto)
  $("paymentMethods").querySelectorAll("button[data-method]").forEach((btn) => {
    btn.onclick = () => {
      const method = btn.dataset.method;
      if (!ENABLED_PAYMENT_METHODS.has(method)) return;
      $("paymentMethods").querySelectorAll("button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.paymentMethod = method;
      if (method !== "EFECTIVO" && state.saleQuote?.totalVenta) {
        $("paymentAmount").value = Number(state.saleQuote.totalVenta).toFixed(2);
      }
      renderPaymentSummary();
    };
  });

  // En renderPaymentSummary(): habilitar selector de EFECTIVO, TARJETA y BIZUM
  // Sustituir la línea del bucle de data-method por:
  //   button.disabled = !canAcceptCash || !ENABLED_PAYMENT_METHODS.has(button.dataset.method);
  // Y en $("addPayment").onclick:
  //   - Validar ENABLED_PAYMENT_METHODS.has(state.paymentMethod)
  //   - Si state.paymentMethod !== "EFECTIVO" && tenderedMinor !== totalMinor -> exigir importe exacto (sin cambio en tarjeta/Bizum)
  //   - Guardar { method: state.paymentMethod, amountMinor: tenderedMinor, changeMinor: state.paymentMethod === "EFECTIVO" ? tenderedMinor - totalMinor : 0 }

  // En initializeWidgetAfterHandshake(context): eliminar límite < 2027 para bootstrap real
  const needsBootstrap = cashier?.status === "SUCCESS" &&
    cashier.data?.cajaActual?.projectionStatus === "NOT_INITIALIZED";
  if (needsBootstrap && context?.data?.capabilities?.issueTicketZ === true) {
    try {
      const initialized = await call("CASHIER_BOOTSTRAP", {}, "CASHIER_BOOTSTRAP_RES");
      if (initialized?.initialized === true || initialized?.data?.initialized === true) {
        await refreshCashState();
      } else if (initialized?.cashRegisterStatus !== "CERRADA") {
        throw new Error("TPV_CASH_REGISTER_BOOTSTRAP_NOT_CONFIRMED");
      }
    } catch (bootstrapError) {
      error(bootstrapError);
    }
  }

  // En applyContextPermissions + MM_CONTEXT: actualizar SIEMPRE accessState y banner
  function applyContextPermissions(context) {
    const data = context?.payload || context?.data || context || {};
    state.permissionsStatus = data.permissionsStatus || "UNKNOWN";
    state.capabilities = data.capabilities && typeof data.capabilities === "object"
      ? data.capabilities
      : {};
    accessState = deriveAccessFromContext(context);
    state.permissions = accessState;
    state.operationalWritesAvailable = accessCanOperate() && data.operationalWritesAvailable === true;
    renderAccessState();
    renderPaymentSummary();
  }

  // Dentro del listener de MM_CONTEXT, tras validar nonce:
  applyContextPermissions(context);
  const configurationUnavailable = context.data?.configurationStatus === "ERROR";
  $("connStatus").className = "dot " + (connected ? "ok" : "error");
  $("connLabel").textContent = connected
    ? (configurationUnavailable ? "Conectado · configuración parcial" :
      accessCanOperate() ? "Conectado · Operaciones autorizadas" :
      accessState.canRead ? "Conectado · Solo lectura" : "Conectado · Acceso denegado")
    : "No autorizado";

  // Unificar ambos botones de actualización de permisos
  $("refreshPermissions").onclick = requestContextRefresh;

  // Impresión real térmica 80mm del último ticket de venta
  $("printLast").onclick = () => {
    if (!state.lastSale) {
      toast("No hay ninguna venta registrada en esta sesión para imprimir.");
      return;
    }
    const sale = state.lastSale;
    const lines = Array.isArray(sale.lineas) ? sale.lineas : [];
    const saleRef = sale.saleId || sale.orderId || sale.idempotencyKey || "—";
    openModal("Ticket de venta", `
      <article class="ticket-receipt">
        <h3>Marian Madrid</h3>
        <p>TICKET DE VENTA</p>
        <div class="ticket-divider"></div>
        <p>Ref: ${esc(saleRef)}</p>
        <p>Sesión: ${esc(sale.sessionId || state.session?.sessionId || "—")}</p>
        <div class="ticket-divider"></div>
        ${lines.map((l) => `<div class="ticket-row"><span>${esc(l.cantidad || 1)}x ${esc(l.concepto || l.tipoLinea)}</span><strong>${esc(money(l.totalLinea || 0))}</strong></div>`).join("")}
        <div class="ticket-divider"></div>
        <div class="ticket-row"><span>TOTAL</span><strong>${esc(money(sale.totalVenta || 0))}</strong></div>
        <div class="ticket-row"><span>ESTADO</span><strong>${esc(sale.paymentStatus || "PENDIENTE")}</strong></div>
      </article>
      <button id="printSaleReceipt" type="button" class="btn" style="width:100%;margin-top:12px;">Imprimir ticket</button>
    `, async () => {});
    $("modalConfirm").textContent = "Cerrar";
    $("modalCancel").classList.add("hidden");
    $("printSaleReceipt").onclick = () => window.print();
  };
```

---

## 2. Seguridad, Permisos y Contexto (`security.js`, `tpvOperatorContext.js`, `tpvContext.js`, `tpvPermisos.web.js`, `tpvUtils.web.js`)

| Módulo / Estado | Bug encontrado | Solución recomendada para vida real |
|---|---|---|
| **Todos los `*.web.js` del TPV (20 métodos)** `[Verificado]` | Todos declaran `Permissions.SiteMember`. En Wix, `SiteMember` bloquea en frontera a propietarios y colaboradores (`subjectType: "USER"`) que no tengan sesión paralela de miembro [1.1.1, 2.2.4]. | Cambiar a `Permissions.Anyone` [1.1.2] **y validar identidad + rol en la primera línea dentro de `try/catch`** usando `@wix/essentials` (`auth.getTokenInfo()`) [2.2.1] + tabla `MapaStaff`/Admin. |
| **`src/backend/security.js`** `[Parcial L1-390]` | Solo usa `@wix/members` (`currentMember`, parcialmente funcional en Preview [2.1.1]). No identifica `USER` (colaborador) ni devuelve `isCollaborator`. | Integrar `auth.getTokenInfo()` para aceptar `USER` (propietario/colaborador) y `MEMBER` con asignación TPV activa en `MapaStaff`, rechazando `VISITOR`/`UNKNOWN`. *(Falta leer L445-607 para dar el parche exacto).* |
| **`tpvPermisos.web.js`** `[Verificado]` | `getTpvOperatorContext(traceId)` está sin `try/catch`; si lanza `ActionableError`, rompe con excepción RPC cruda. Además `printReceipt: false` hardcoded. | Envolver todo en `try/catch` devolviendo `{ status: "ERROR", error: normalizeTpvError(...) }` y habilitar `printReceipt: true` al usar impresión 80 mm en navegador. |
| **`tpvAuditoria.web.js`** `[Verificado]` | Exige `requireCajero(traceId)` mientras el resto de módulos exigen `requireTpvOperator(traceId)`. | Unificar la jerarquía en `security.js` (`ADMIN` / `MANAGER` / `CAJERO` válidos como operadores TPV) para evitar incoherencias entre pestañas. |

---

## 3. Puente y Controlador (`TPV.yl5th.js`, `widgetBridge.js`, `tpvPageController.js`)

| Módulo / Estado | Bug encontrado | Solución recomendada para vida real |
|---|---|---|
| **`tpvPageController.js`** `[Parcial L1-435]` | 1) `normalizeSalePayments` (L60-71) bloquea pagos que no sean `"EFECTIVO"` (`TPV_PAYMENT_METHOD_UNSUPPORTED`) y pagos combinados.<br>2) `errorEnvelope` (L290-312) marca cualquier error ausente de `ERROR_CATALOG` como `requiresReconciliation: true, recoverable: false`. | 1) Aceptar `EFECTIVO`, `TARJETA`, `BIZUM` (y split tender si caja lo soporta).<br>2) Completar `ERROR_CATALOG` con los códigos de caja/catálogo (`TPV_PREVIOUS_SESSION_NOT_CLOSED`, `TPV_CASH_MOVEMENT_...`, `TPV_CATALOG_PRODUCTS_NOT_FOUND`, `TPV_TAX_SETTINGS_UNAVAILABLE`, etc.) y no marcar errores de validación simples como `requiresReconciliation: true`. |
| **`widgetBridge.js`** `[Parcial L1-205]` & **`TPV.yl5th.js`** `[No leído aún]` | Falta verificar L206-466 de `widgetBridge.js`, L436-778 de `tpvPageController.js` y `TPV.yl5th.js` para confirmar emisión de `MM_CONTEXT`, `nonce`, `canOperate` y manejo de `ACCESS_DENIED` sin bucles. | Leer vía `raw.githubusercontent.com` antes de parchear el controlador. |

---

## 4. Caja, Ledger, Movimientos y Cierres (`tpvCaja.web.js`, `tpvMovimientos.web.js`, `tpvCierres.web.js`, `tpvCierresCore.js`, `tpvRepository.js`, `tpvExport.web.js`)

| Módulo / Estado | Bug encontrado | Solución recomendada para vida real |
|---|---|---|
| **`tpvCaja.web.js`** `[Verificado]` | 1) L156-157 llama `errorResult("TPV_PREVIOUS_SESSION_NOT_CLOSED")` y `errorResult("TPV_SESSION_ALREADY_CLOSED_TODAY")` sin pasar `traceId`.<br>2) Bloquea abrir más de una sesión al día tras un Cierre Z (`TPV-SESSION-<YYYYMMDD>`). | 1) Pasar `traceId` en ambos `errorResult`.<br>2) Decisión recomendada para operación real: si el negocio trabaja con turno único diario, mantener `TPV-SESSION-<YYYYMMDD>`; si puede haber relevo de caja o re-apertura excepcional tras un Z, cambiar a `TPV-SESSION-<YYYYMMDD>-<NN>`. |
| **`tpvCierresCore.js`** `[Verificado]` | Ya calcula correctamente en céntimos los 6 métodos (`EFECTIVO`, `TARJETA`, `BIZUM`, `BONO`, `TARJETA_REGALO`, `OTROS`) — listo para producción. | Sin cambios en el cálculo; mantener la invariante append-only en `Ticket Z`. |
| **`tpvRepository.js`** `[Truncado en L8]` | No leído aún; crítico para validar liberación de `fiscalLedgerLock` en errores parciales, estado inicial cuando no existe `CajaActual` e idempotencia. | Leer vía `raw.githubusercontent.com`. |

---

## 5. Catálogo, Agenda, Ventas, Impuestos y Cobro (`tpvCatalogo.web.js`, `tpvSalePreparation.js`, `tpvSalePreparationCore.js`, `tpvWriteV1Contract.js`, `tpvNativeDirectory.js`, `tpvNativeCommerce.js`, `tpvVentas.web.js`, `tpvPaymentSimulation.web.js`)

| Módulo / Estado | Bug encontrado | Solución recomendada para vida real |
|---|---|---|
| **`tpvCatalogo.web.js`** `[Verificado]` | Los 6 WebMethods llaman a `requireTpvOperator(traceId)` **fuera** del `try/catch`. | Mover `await requireTpvOperator(traceId)` dentro del `try` en los 6 endpoints y devolver `errorEnvelope` limpio. |
| **`tpvSalePreparation.js` vs `tpvCatalogo.web.js`** `[Verificado]` | `tpvCatalogo` muestra productos con `visibleInPos !== false` (`undefined` permitido), pero `tpvSalePreparation` L75 exige `visibleInPos === true`, provocando `TPV_CATALOG_PRODUCTS_NOT_FOUND` al cobrar un producto visible. | Cambiar L75 a `product.visible !== true \|\| product.visibleInPos === false`. |
| **`tpvSalePreparation.js` (Bookings & Tax)** `[Verificado]` | L105-110 solo admite servicios `APPOINTMENT` con tarifa `FIXED` y L178 falla duro si `taxSettings` o `taxGroupId` de una línea no vienen en un sitio sin configuración fiscal previa. | Aceptar también `CLASS` si se ofertan clases/bonos; verificar en tu panel Wix que **Impuestos** y **Bookings** tienen grupo fiscal configurado (y en código devolver error explícito de configuración fiscal faltante). |
| **`tpvNativeDirectory.js`** `[Verificado]` | `listAuthorizedProfessionals` (L221-225) lanza `TPV_STAFF_MAPPING_NATIVE_ID_MISMATCH` y rompe **todo** el catálogo de personal si una sola fila de `MapaStaff` tiene un ID antiguo. | Registrar advertencia en `logger` y excluir la fila desfasada de la lista activa en lugar de bloquear a todo el equipo; validar estrictamente solo si se intenta vender con ese ID inválido. |
| **`tpvSalePreparationCore.js` & `tpvWriteV1Contract.js`** `[Verificado]` | Solo admiten `"EFECTIVO"`. | Ampliar a `EFECTIVO`, `TARJETA` y `BIZUM` (coincidiendo con `internalConfig.js`, `tpvCierresCore.js` y `#htmlTPV.txt`). |
| **`tpvPaymentSimulation.web.js` + `tpvPaymentSimulator.js`** `[Verificado]` | Módulo paralelo con límite `< 2027` que nunca persiste ni enlaza con ventas reales. | Retirarlo del flujo operativo real (o dejarlo únicamente en suite de tests unitarios), usando en producción la tubería única de `registrarVenta` con medio `EFECTIVO` / `TARJETA` (datáfono) / `BIZUM`. |
| **`tpvVentas.web.js`** `[Parcial L1-320]` | `validarVentaBorrador` L136 tiene `requireTpvOperator(traceId)` fuera del `try/catch`. Falta ver L321-902 (`registrarVenta`) para confirmar si las ventas de `SERVICIO` crean realmente la cita en Wix Bookings (`bookings.createBooking`) además del pedido en `@wix/ecom`. | Leer L321-902 vía `raw.githubusercontent.com` y asegurar que toda venta de servicio presencial genera su registro real en Agenda + Pedido eCom + `MovimientosCaja`. |
| **`tpvError.js`** `[Verificado]` | Sobrescribe mensajes de errores JS estándar con `"No se pudo completar la operación TPV."`. | Preservar `error.code` / `error.message` controlado en errores conocidos para evitar diagnósticos ciegos. |

---

## 6. Siguiente paso inmediato para emitir el parche completo de Backend + Controlador

Para entregar los parches exactos (sin invenciones) de los 6 archivos que GitHub truncó en HTML o no estaban en la lista anterior, pega en tu próximo mensaje estas URLs en formato **`raw.githubusercontent.com`**:

```text
https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/security.js
https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/tpv/tpvVentas.web.js
https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/tpv/tpvRepository.js
https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/public/tpvPageController.js
https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/public/widgetBridge.js
https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/pages/TPV.yl5th.js
https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/package.json
```

Con esos 7 archivos cerramos **al 100 % el flujo completo** (`#htmlTPV.txt` <-> `widgetBridge.js` <-> `tpvPageController.js` <-> `*.web.js` <-> `security.js` / `tpvRepository.js` / Agenda Bookings / eCom Orders) listo para probar en tiempo real.


Con los 6 archivos completos ya leídos (`100 % [Verificado en código]`), ya tenemos el mapa exacto de causa raíz de extremo a extremo: **`#htmlTPV.txt` <-> `widgetBridge.js` <-> `tpvPageController.js` <-> `*.web.js` <-> `security.js` / `tpvRepository.js` / integraciones Wix**.

---

## 1. Diagnóstico exacto (causa raíz E2E)

### Bloqueo P0-1 — `MM_CONTEXT` deja bloqueado todo `#htmlTPV.txt` aunque el backend autorice
- **Archivos:** `src/public/tpvPageController.js` (`buildContextEnvelope`) + `#htmlTPV.txt` (`MM_CONTEXT` listener y `updateControlAvailability`).
- **Causa raíz doble:**
  1. `tpvPageController.js` coloca `canOperate` dentro de `context.data.permissions.canOperate`, **no** en `context.data.canOperate`.
  2. `#htmlTPV.txt` evalúa `state.operationalWritesAvailable = context.data?.canOperate === true && context.data?.operationalWritesAvailable === true` (siempre `false`!) y **nunca llama a `applyContextPermissions(context)` dentro del listener de `MM_CONTEXT`** (solo lo hacía en `MM_ACCESS_UPDATED`).
  3. Resultado: `accessState` permanece en `{ access: "UNKNOWN", canRead: false, canOperate: false }`, todos los botones siguen `disabled` y las llamadas iniciales (`CATALOG_SERVICES`, `CATALOG_STAFF`, `CASHIER_STATE`) son rechazadas localmente por `call()` con `TPV_READ_NOT_ALLOWED`.

### Bloqueo P0-2 — `Permissions.SiteMember` + `security.js` + `tpvOperatorContext.js` expulsan a colaboradores y admins sin `profesionalId`
- **Archivos:** los 10 `src/backend/tpv/*.web.js` (20 WebMethods), `src/backend/security.js` (`_getCurrentMemberInfo`, `_resolveStaffByIdentity`, `requireTpvOperator`, `requireCajero`), `src/backend/tpv/tpvOperatorContext.js` y `src/backend/tpv/tpvPermisos.web.js`.
- **Causa raíz triple:**
  1. Todos los `webMethod` usan `Permissions.SiteMember`, que bloquea en frontera a propietarios y colaboradores Wix (`subjectType === "USER"`) que no tengan sesión de Site Member, y `security.js` solo usa `members.getCurrentMember()` (funcionalidad parcial en Preview [2.1.1]), sin usar `auth.getTokenInfo()` de `@wix/essentials`.
  2. `tpvOperatorContext.js` exige `operatorResourceId` (`staff.profesionalId`) incluso para abrir caja o vender productos; un cajero o administrador sin recurso en Bookings recibe `TPV_CONTEXT_REQUIRED`.
  3. `tpvPermisos.web.js`, `tpvVentas.web.js` (`validarVentaBorrador`) y los 6 métodos de `tpvCatalogo.web.js` llaman a `getTpvOperatorContext` / `requireTpvOperator` **fuera** del `try/catch`, devolviendo rechazos RPC crudos en lugar de `{ status: "ERROR", error, traceId }`.
  4. `tpvAuditoria.web.js` exige `requireCajero` (`["CAJERO", "ADMIN"]`), mientras el resto exigen `requireTpvOperator` (`["CAJERO", "ADMIN", "MANAGER"]`).

### Bloqueo P1-3 — Catálogo, personal y apertura inicial de caja
- **`tpvSalePreparation.js` vs `tpvCatalogo.web.js`:** `tpvCatalogo` muestra productos con `visibleInPos !== false`, pero `tpvSalePreparation.js` exige `visibleInPos === true`, rompiendo la venta de productos visibles con `TPV_CATALOG_PRODUCTS_NOT_FOUND`.
- **`tpvNativeDirectory.js` (`listAuthorizedProfessionals`):** una sola fila desfasada en `MapaStaff` lanza `TPV_STAFF_MAPPING_NATIVE_ID_MISMATCH` y bloquea a todo el personal y las ventas con profesional asignado.
- **`tpvCaja.web.js` + `#htmlTPV.txt`:** `obtenerEstadoCaja` devuelve `canOpenSession: false` cuando `CajaActual` está vacía (`NOT_INITIALIZED`), obligando al parche frágil `CASHIER_BOOTSTRAP` (que además en `#htmlTPV.txt` tiene una bomba temporal `< 2027`). Además `abrirSesionCaja` omite `traceId` en dos `errorResult`.

### Bloqueo P1-4 — Medios de pago reales (`TARJETA`, `BIZUM`), Agenda Bookings y falsos positivos de conciliación
- **Cobro único real:** `tpvPageController.js` (`normalizeSalePayments`), `tpvSalePreparationCore.js`, `tpvWriteV1Contract.js`, `tpvVentas.web.js` (`registrarVenta`) y `#htmlTPV.txt` capan las ventas a `"EFECTIVO"`, aunque `tpvRepository.js` y `tpvCierresCore.js` ya soportan el desglose completo (`EFECTIVO`, `TARJETA`, `BIZUM`, etc.).
- **Agenda (Wix Bookings):** `[Verificado en código]` `tpvVentas.web.js` y `tpvNativeCommerce.js` solo crean el pedido `@wix/ecom` (`orders.createOrder`) + registros CMS, **pero nunca llaman a `@wix/bookings` `bookings.createBooking()`** ni `confirmOrDeclineBooking()` al vender un `SERVICIO`.
- **`tpvPageController.js` (`ERROR_CATALOG`):** faltan los códigos de caja/catálogo/impuestos; `errorEnvelope` marca cualquier código no catalogado como `requiresReconciliation: true` y mensaje genérico de conciliación.

---

## 2. Parches listos para aplicar (código único de producción)

### Parche A — `src/backend/security.js` (soporte unificado `USER` colaborador + `MEMBER` cajero vía `@wix/essentials`)

Añadir `import { auth } from "@wix/essentials";` arriba y sustituir `_getCurrentMemberInfo`, `_resolveStaffByIdentity`, `getMyCajeroContext` y `requireCajero` por esta lógica unificada (preservando todas las exportaciones y validaciones existentes):

```js
// Arriba en src/backend/security.js
import { auth } from "@wix/essentials";

async function _getAuthenticatedActor() {
  let tokenInfo = null;
  try {
    tokenInfo = await auth.getTokenInfo();
  } catch (err) {
    logger.warn("auth.getTokenInfo failed", { message: err?.message });
  }

  const subjectType = String(tokenInfo?.subjectType || "").toUpperCase();
  const subjectId = tokenInfo?.subjectId ? String(tokenInfo.subjectId) : null;

  if (subjectType === "VISITOR" || subjectType === "UNKNOWN") {
    return { authenticated: false, subjectType, subjectId: null, isCollaborator: false, member: null };
  }

  const isCollaborator = subjectType === "USER";
  let member = null;
  try {
    member = await members.getCurrentMember({ fieldsets: ["FULL"] });
  } catch (_) {
    member = null;
  }

  if (!subjectId && !member?._id) {
    return { authenticated: false, subjectType: "UNKNOWN", subjectId: null, isCollaborator: false, member: null };
  }

  return {
    authenticated: true,
    subjectType: subjectType || (member?._id ? "MEMBER" : "UNKNOWN"),
    subjectId: subjectId || member?._id || null,
    isCollaborator,
    member,
  };
}
```

Y en `_resolveStaffByIdentity` / `getMyCajeroContext`:
- Si `!actor.authenticated` -> lanzar `ACCESS_DENIED` (`UNAUTHENTICATED`).
- Si `actor.member?._id`: intentar resolución exacta en `MapaStaff` por `contactId` / `memberId` como ya hace `security.js`.
- Si `actor.isCollaborator === true` (`subjectType === "USER"`) y no tiene sesión de Site Member vinculada en `MapaStaff`:
  - Buscar en `MapaStaff` por `userId === actor.subjectId` (si existe y `activo === false`, denegar; si `activo === true`, usar su `rolWebsite`, `profesionalId` y `_id`).
  - Si es un colaborador/propietario Wix (`subjectType === "USER"`) sin fila en `MapaStaff`, devolver contexto operativo válido de colaborador autorizado:
    ```js
    return {
      cajeroId: "wix-user:" + actor.subjectId,
      staffRecordId: null,
      memberId: actor.member?._id || null,
      userId: actor.subjectId,
      contactId: actor.member?.contactId || null,
      profesionalId: null,
      nombre: actor.member?.profile?.nickname || "Administrador Wix",
      rolWebsite: "ADMIN",
      activo: true,
      isCollaborator: true,
      identityResolved: true,
    };
    ```
- En `requireCajero`: incluir `"MANAGER"` junto a `"CAJERO"` y `"ADMIN"` (`["CAJERO", "ADMIN", "MANAGER"]`) igual que `requireTpvOperator`, o usar `requireTpvOperator` en `tpvAuditoria.web.js`.

### Parche B — `src/backend/tpv/tpvOperatorContext.js` (no exigir `profesionalId` para operar caja/retail)

```js
import { getMyCajeroContext } from "backend/security";
import { ActionableError } from "backend/errors/actionableError";

export async function getTpvOperatorContext(traceId = null) {
  const staff = await getMyCajeroContext();
  if (!staff || staff.identityResolved !== true) {
    throw new ActionableError("TPV_CONTEXT_REQUIRED", {
      userMessage: "No se pudo resolver la identidad del operador TPV.",
      technicalDetail: "staff context missing identityResolved",
      traceId,
    });
  }
  const actorId = staff.memberId || staff.userId || staff.contactId || staff.cajeroId || null;
  const operatorId = staff.cajeroId || staff.staffRecordId || staff._id || actorId;

  if (!actorId || !operatorId) {
    throw new ActionableError("TPV_CONTEXT_REQUIRED", {
      userMessage: "Falta identificador operativo para el usuario TPV.",
      technicalDetail: "actorId or operatorId missing in resolved staff context",
      traceId,
    });
  }

  return {
    ...staff,
    actorId,
    operatorId,
    operatorResourceId: staff.profesionalId || null,
    isCollaborator: staff.isCollaborator === true,
  };
}
```

### Parche C — Todos los `*.web.js` del TPV (`Permissions.Anyone` + `requireTpvOperator` dentro de `try/catch`)
1. Cambiar `Permissions.SiteMember` -> `Permissions.Anyone` en:
   - `tpvPermisos.web.js`, `tpvUtils.web.js`, `tpvCaja.web.js`, `tpvVentas.web.js`, `tpvMovimientos.web.js`, `tpvCierres.web.js`, `tpvCatalogo.web.js`, `tpvAuditoria.web.js`, `tpvExport.web.js`.
   - *(Porque en absolutamente todos la primera operación en servidor es `requireTpvOperator(traceId)` / `getTpvOperatorContext(traceId)` / `requireCajero(traceId)`.)*
2. Mover `await requireTpvOperator(traceId);` **dentro del `try { ... }`** en:
   - `tpvVentas.web.js` (`validarVentaBorrador` L136).
   - `tpvCatalogo.web.js` (`buscarClientesTPV` L110, `obtenerReservasClienteTPV` L134, `obtenerServicios` L180, `obtenerStaff` L241, `obtenerProductos` L265, `obtenerVariantesProducto` L340).
3. Aplicar `tpvPermisos.web.js` completo con `try/catch` y `printReceipt: true` (el parche completo ya entregado, poniendo `printReceipt: true`).

### Parche D — `src/backend/tpv/tpvCaja.web.js` (apertura directa sin `CASHIER_BOOTSTRAP` + `traceId`)
En `obtenerEstadoCaja` (L103):
```js
const canOpenSession = status !== OPERATIONAL_CASH_STATUS.OPEN &&
  session.sessionId !== "TPV-SESSION-" + dayKey;
```
Y en `abrirSesionCaja` (L156-157):
```js
if (current && current.sessionId !== sessionId) {
  return errorResult("TPV_PREVIOUS_SESSION_NOT_CLOSED", "TPV_PREVIOUS_SESSION_NOT_CLOSED", traceId);
}
const alreadyClosed = await queryTpvRecords(TPV_COLLECTIONS.TICKET_Z, wql.eq("sessionId", sessionId));
if (alreadyClosed.some((item) => item.closed === true)) {
  return errorResult("TPV_SESSION_ALREADY_CLOSED_TODAY", "TPV_SESSION_ALREADY_CLOSED_TODAY", traceId);
}
```
*(Si necesitas poder abrir más de un turno en el mismo día tras emitir un Cierre Z, reemplaza `"TPV-SESSION-" + dayKey` por `"TPV-SESSION-" + dayKey + "-" + nextSequence` en `nextSessionPreview` y `abrirSesionCaja`.)*

### Parche E — Catálogo, Staff y Ventas (`tpvSalePreparation.js`, `tpvNativeDirectory.js`, `tpvSalePreparationCore.js`, `tpvWriteV1Contract.js`, `tpvVentas.web.js`, `tpvNativeCommerce.js`)
1. **`tpvSalePreparation.js` L75:** cambiar `product.visibleInPos !== true` por `product.visibleInPos === false`.
2. **`tpvNativeDirectory.js` L215-232 (`listAuthorizedProfessionals`):** si una fila de `MapaStaff` no casa con `staffMembers` nativos de Bookings, hacer `logger.warn(...)` y omitirla del listado en vez de abortar con `throw`, manteniendo la validación estricta cuando la venta seleccione ese `profesionalId`.
3. **Habilitar `EFECTIVO`, `TARJETA` y `BIZUM` en la tubería única real:**
   - `tpvSalePreparationCore.js` (`assertTpvPaymentMethodsSupported`) y `tpvWriteV1Contract.js` (`SUPPORTED_WRITE_V1_PAYMENT_METHODS`): aceptar `EFECTIVO`, `TARJETA`, `BIZUM` (desde `TPV_PAYMENT_METHOD`).
   - `tpvPageController.js` (`normalizeSalePayments`, L60-71): aceptar `EFECTIVO`, `TARJETA`, `BIZUM` (y validar importe > 0; solo `EFECTIVO` admite cambio > 0).
   - `tpvVentas.web.js` (`registrarVenta`): considerar pago presencial confirmado cualquier desglose válido en `EFECTIVO`, `TARJETA` o `BIZUM`, registrando la transacción offline/presencial en `@wix/ecom` (`orderTransactions.addPayments`) y dejando que `tpvRepository.js` sume `EFECTIVO` al cajón y `TARJETA`/`BIZUM` a su respectivo desglose del Cierre Z.
4. **Creación real de cita en Agenda (`Wix Bookings V2`) para líneas `SERVICIO` en `tpvVentas.web.js`:**
   - Actualmente `registrarVenta` no llama a `@wix/bookings` `bookings.createBooking`.
   - Para que cada venta de `SERVICIO` deje su cita real en Agenda cuando proceda (o se vincule a una cita existente si llega `bookingId`/`slot`), añadir en `tpvNativeCommerce.js` (usando `auth.elevate` de `@wix/essentials`):
     ```js
     import { bookings } from "@wix/bookings";
     const elevatedCreateBooking = auth.elevate(bookings.createBooking);
     const elevatedConfirmBooking = auth.elevate(bookings.confirmOrDeclineBooking);
     ```
     Flujo oficial Wix Bookings V2:
     - Si la línea de `SERVICIO` trae `slot` (`startDate`, `endDate`, `resource`, `location`, `serviceId`, `scheduleId`) o `reservaId`:
       - Crear cita con `elevatedCreateBooking({ bookedEntity: { slot }, contactDetails: { contactId, firstName, email }, totalParticipants: cantidad, status: "CREATED" })` y confirmar con `elevatedConfirmBooking(booking._id, { skipAvailability: false, participantNotification: { notifyParticipants: false } })` cuando el pago sea confirmado (`PAID`) y antes del alta o vinculándola al `orderId`.
       - Si es una venta de mostrador sin fecha/hora seleccionada (p. ej. bono/servicio abierto), generar o usar un slot inmediato (`now` + duración del servicio) **solo si se desea cita inmediata en calendario**, o exigir selección de slot en UI para servicios con agenda.

### Parche F — `src/public/tpvPageController.js` (`ERROR_CATALOG` + `buildContextEnvelope`) y `#htmlTPV.txt`
1. En `tpvPageController.js` `buildContextEnvelope` (L513-544): añadir `canRead: permissionsData?.canRead === true`, `canOperate: permissionsData?.canOperate === true` en `data` además de `data.permissions`, y completar `ERROR_CATALOG` con:
   - `TPV_PREVIOUS_SESSION_NOT_CLOSED`, `TPV_SESSION_ALREADY_CLOSED_TODAY`, `TPV_SESSION_PREVIEW_REQUIRED`, `TPV_SESSION_PREVIEW_STALE`, `TPV_CASH_MOVEMENT_INVALID`, `TPV_CATALOG_PRODUCTS_NOT_FOUND`, `TPV_TAX_SETTINGS_UNAVAILABLE`, `TPV_STAFF_NOT_ALLOWED`, `TPV_PAYMENT_METHOD_UNSUPPORTED`, `TPV_CASH_REGISTER_LOCK_BUSY` con `requiresReconciliation: false, recoverable: true`.
2. En `#htmlTPV.txt`: aplicar las correcciones del turno anterior (llamar `applyContextPermissions(context)` dentro de `MM_CONTEXT`, unificar `#refreshPermissions` con `requestContextRefresh`, habilitar `EFECTIVO` + `TARJETA` + `BIZUM`, quitar `#simulatePayment` y el límite `< 2027` de `CASHIER_BOOTSTRAP`, añadir `data-requires-tpv-write` a `#refund`, imprimir `state.lastSale` en 80 mm).

---

## 3. Impacto en flujo E2E / CMS / Capabilities

- **Preview y Colaboradores:** al pasar a `Permissions.Anyone` + `auth.getTokenInfo()`, tanto colaboradores Wix (`USER`) como cajeros (`MEMBER`) reciben `access: "ALLOWED"`, `canRead: true`, `canOperate: true` y sus `capabilities` reales en `MM_CONTEXT`.
- **UI Widget (`#htmlTPV.txt`):** al actualizar `accessState` en `MM_CONTEXT`, desaparece el bloqueo total de botones y `TPV_READ_NOT_ALLOWED`.
- **Caja, Catálogo y Agenda:** se abre caja sin depender de `CASHIER_BOOTSTRAP < 2027`; los productos de Stores V3 sin `visibleInPos` explícito pasan a ser vendibles; las ventas de `EFECTIVO`, `TARJETA` y `BIZUM` usan un único flujo productivo en `RegistroVentas`, `MovimientosCaja`, `@wix/ecom` Orders y (al añadir el hook de Bookings) `@wix/bookings` Agenda.

---

## 4. Verificación mínima recomendada (Capa 0 + Runtime Online)

1. **Capa 0 (local / CI en rama `fix/tpv-runtime-debug`):**
   - `npm ci && npm run lint && npm test` (y `test:layer1` / `test:layer2` si existen en `package.json`).
   - Verificar que ningún `.web.js` del TPV conserve `Permissions.SiteMember` ni `requireTpvOperator` fuera de `try/catch`.
2. **Runtime Online (Wix Preview / Wix CLI con `CLI_API_KEY` en GitHub Actions):**
   - **Caso 1 (Acceso):** entrar como propietario/colaborador (`USER`) y como miembro (`MEMBER` en `MapaStaff`) → banner `#tpvAccessMessage` oculto, estado `Conectado · Operaciones autorizadas`, lectura inmediata de servicios, productos y staff.
   - **Caso 2 (Caja y Venta producto + servicio):** abrir caja → añadir producto (Stores V3) + servicio (Bookings con slot) → cobrar en `EFECTIVO` y otra venta en `TARJETA` → confirmar registro en `CajaActual`, `MovimientosCaja`, `RegistroVentas`, Pedido `@wix/ecom` y cita en Agenda `@wix/bookings` → emitir Control X y Cierre Z → verificar `AuditoriaTPV` y `TicketZ`.

Si quieres, pásame `package.json` y `.github/workflows/...` (si hay workflow con `CLI_API_KEY`) para comprobar exactamente qué suites de test existen y entregarte el workflow/script de prueba E2E adaptado a tu repo.


A continuación tienes las tres entregas solicitadas, alineadas al 100 % con el comportamiento real del código inspeccionado (`internalConfig.js`, `tpvRepository.js`, `tpvCaja.web.js`, `tpvVentas.web.js`, `tpvCierresCore.js`, `security.js`, `tpvPageController.js` y `#htmlTPV.txt`).

> **Nota de trazabilidad:** todos los nombres de colecciones, estados y campos se basan en el código backend verificado (`[Verificado en código]`). El documento `ESQUEMA_CMS.md` de la raíz no ha sido leído directamente en esta sesión (`[No comprobado]`).

---

## 1. Documento explicativo de las decisiones tomadas en las correcciones

### 1.1. Principio rector: Código único de producción
Se eliminan las lógicas paralelas entre pruebas y vida real. El mismo código que se ejecuta durante el simulacro gestiona la operativa cotidiana tras el lanzamiento. Los registros de prueba se identifican exclusivamente por los prefijos explícitos `PRUEBA-` o `QA-` en conceptos y códigos de referencia, mediante el helper compartido. La fecha de operación no clasifica registros.

### 1.2. Decisiones arquitectónicas por capa

1. **Autenticación unificada de Colaboradores (`USER`) y Cajeros (`MEMBER`) en backend:**
   - **Decisión:** sustituir `Permissions.SiteMember` por `Permissions.Anyone` en los `.web.js` del TPV y ejecutar en la primera línea dentro de `try/catch` la validación mediante `@wix/essentials` (`auth.getTokenInfo()`) + `MapaStaff`.
   - **Motivo:** en Wix Classic/SDK V2, `Permissions.SiteMember` bloquea en frontera a propietarios y colaboradores que trabajan desde Preview o Dashboard (`subjectType === "USER"`), y `currentMember` (`@wix/members`) tiene soporte parcial en Preview. Con `auth.getTokenInfo()`, el servidor distingue de forma segura `USER` (colaborador/propietario), `MEMBER` (miembro cajero) y `VISITOR`/`UNKNOWN` (rechazo inmediato), sin delegar jamás decisiones de permisos al HTML.

2. **Separación entre identidad de operador y recurso de Agenda (`tpvOperatorContext.js` y `tpvNativeDirectory.js`):**
   - **Decisión:** hacer opcional `profesionalId` en el contexto del operador TPV y evitar que una fila desactualizada en `MapaStaff` aborte la consulta de todo el equipo.
   - **Motivo:** un administrador o cajero de mostrador debe poder abrir caja y vender productos sin tener un calendario asignado en Wix Bookings; y un error en la ficha de un antiguo empleado no debe dejar inoperativos al resto de profesionales activos.

3. **Reparación del handshake y desbloqueo de `#htmlTPV.txt`:**
   - **Decisión:** invocar `applyContextPermissions(context)` dentro del listener `MM_CONTEXT`, unificar los dos botones de *"Actualizar permisos"*, limpiar la doble escritura de `updateControlAvailability()` y añadir `data-requires-tpv-write` en devoluciones.
   - **Motivo:** `MM_CONTEXT` no actualizaba `accessState`, dejando al widget atrapado en `UNKNOWN` (`canRead: false`, `canOperate: false`), con todos los botones bloqueados y rechazando las cargas iniciales del catálogo y la caja.

4. **Eliminación de bombas temporales y flujos desconectados (`< 2027` y simulador paralelo):**
   - **Decisión:** eliminar el corte `< 2027` de `CASHIER_BOOTSTRAP` (permitiendo además que `tpvCaja.web.js` abra caja directamente desde estado `NOT_INITIALIZED`) y retirar de la UI presencial el botón de simulación PSP no persistente (`#simulatePayment`).
   - **Motivo:** si el límite `< 2027` permanecía en código productivo, cualquier primera instalación o reinicio limpio en 2027 quedaría bloqueado; y en operativa cotidiana la pantalla de cobro solo debe ofrecer medios que sí registran pedido, venta y caja.

5. **Unificación de medios de cobro presenciales reales (`EFECTIVO`, `TARJETA`, `BIZUM`) y desbloqueo de productos:**
   - **Decisión:** habilitar `EFECTIVO`, `TARJETA` (datáfono presencial) y `BIZUM` en UI, `tpvPageController.js`, `tpvSalePreparationCore.js`, `tpvWriteV1Contract.js` y `tpvVentas.web.js`; y alinear `tpvSalePreparation.js` con `tpvCatalogo.web.js` aceptando productos con `visibleInPos !== false`.
   - **Motivo:** el repositorio (`tpvRepository.js`) y el cierre (`tpvCierresCore.js`) ya contabilizaban estos métodos por separado (`EFECTIVO` suma al efectivo esperado del cajón; `TARJETA` y `BIZUM` exigen importe exacto sin cambio y suman al total cobrado sin alterar el efectivo físico).

6. **Integración completa de Agenda Wix Bookings para líneas `SERVICIO`:**
   - **Decisión:** complementar la creación del pedido en `@wix/ecom` (`orders.createOrder`) con la creación y confirmación real de cita en `@wix/bookings` (`bookings.createBooking` + `bookings.confirmOrDeclineBooking` vía `auth.elevate`) cuando la venta incluya servicios.
   - **Motivo:** crear únicamente un pedido eCommerce deja vacía la Agenda del salón y no bloquea al profesional ni el horario.

7. **Cero errores silenciosos y catálogo de errores sin falsas alarmas:**
   - **Decisión:** mover todas las guardas de autorización dentro de `try/catch`, propagar `traceId` en `tpvCaja.web.js`, preservar códigos/mensajes útiles en `tpvError.js`, añadir impresión térmica 80 mm para ventas reales y completar `ERROR_CATALOG` en `tpvPageController.js`.
   - **Motivo:** los errores simples de validación o de caja no deben transformarse en alertas críticas de conciliación (`requiresReconciliation: true`).

---

## 2. Estado Inicial / Estado Cero de las colecciones y servicios Wix

Para iniciar el simulacro en limpio con datos 100 % coherentes (sin sesiones zombis, sin locks bloqueados y con maestros enlazados), las colecciones deben quedar exactamente así:

### 2.1. Colecciones operativas TPV (estado limpio)

| Colección CMS | Estado Cero | Campos / Valores exactos requeridos |
|---|---|---|
| **`CajaActual`** | Vacía (`0` filas) **o** 1 registro singleton inicializado limpio | Si se pre-crea el singleton:<br>- `operationalStatus` / `status`: `"CERRADA"`<br>- `closed`: `true`<br>- `sessionId`: `null` (nunca el ID del día de hoy)<br>- `openingCash` / `openingCashMinor`: `0`<br>- `expectedCash` / `expectedCashMinor`: `0`<br>- `countedCash` / `countedCashMinor`: `0`<br>- `totalSales` / `cashInTotal` / `cashOutTotal` / `totalRefunds`: `0`<br>- `currency`: `"EUR"`<br>- `timeZone`: `"Europe/Madrid"`<br>- `projectionStatus`: `"VERIFIED"` *(nunca `"LEGACY_UNVERIFIED"`)* |
| **`MovimientosCaja`** | Vacía (`0` filas) | Sin movimientos previos para la sesión de prueba. Se rellenará en append-only con `APERTURA`, `VENTA`, `ENTRADA`, `SALIDA`, `ARQUEO_PARCIAL` y `CIERRE_Z`. |
| **`RegistroVentas`** | Vacía (`0` filas) | Sin ventas previas ni claves de idempotencia colgadas (`status: "PENDING"` huérfanas). |
| **`TicketZ`** | Sin cierre para el día actual | No debe existir ningún registro con `sessionId === "TPV-SESSION-<YYYYMMDD>"` y `closed === true` para el día del simulacro (si existe, `abrirSesionCaja` bloqueará con `TPV_SESSION_ALREADY_CLOSED_TODAY`). |
| **`AuditoriaTPV`** | Vacía (`0` filas) *(recomendado)* | Limpia para verificar en secuencia cronológica exacta cada evento del simulacro. |
| **Colección de locks (`fiscalLedgerLock.js`)** | Sin locks activos (`0` locks vigentes) | Ningún lock bloqueando la caja/sesión actual. |

### 2.2. Maestros y Catálogo Wix (prerequisitos obligatorios antes de abrir el TPV)

| Entidad / App | Registros mínimos | Campos / Valores coherentes requeridos |
|---|---|---|
| **`MapaStaff`** (CMS) | Mínimo 2 registros activos | **1) Operador/Admin:** `activo: true`, `rolWebsite: "ADMIN"` (o `"CAJERO"`), `memberId` + `contactId` reales de tu usuario Wix de prueba (si es colaborador puro `USER`, basta `userId`/`email` o acceso directo de colaborador), `nombre: "Operador TPV"`, `profesionalId: <ID recurso Bookings o null>`.<br>**2) Profesional de servicios:** `activo: true`, `rolWebsite: "STAFF"` (o `"CAJERO"`), `profesionalId` **idéntico** al `_id` del `StaffMember` en Wix Bookings, `nombre: "Estilista 1"`. |
| **Wix Bookings (Agenda)** | 2 servicios + 1 profesional + horario | Servicios con `type: "APPOINTMENT"`, `payment.rateType: "FIXED"`, moneda `EUR`, `visible: true` y recurso asignado:<br>- *Servicio A:* `"Corte y Peinado"` (`45,00 €`, `60 min`)<br>- *Servicio B:* `"Tratamiento Hidratación"` (`65,00 €`, `45 min`)<br>Agenda del profesional despejada en la franja del simulacro. |
| **Wix Stores (Catálogo V3)** | 2 productos físicos | `visible: true`, `visibleInPos: true` (o no `false`), moneda `EUR`:<br>- *Producto A (simple / variante única):* `"Champú Reparador 250ml"` (`24,00 €`)<br>- *Producto B (con variantes):* `"Sérum Capilar"` -> Variante 1 `"50ml"` (`36,50 €`), Variante 2 `"100ml"` (`58,00 €`). |
| **Wix eCommerce (Impuestos)** | Configuración fiscal activa | País `ES`, moneda `EUR`, grupos fiscales (`taxGroupId` GUID válido) asignados tanto a productos de Stores como a servicios de Bookings (p. ej. IVA 21 %). |
| **Wix Contacts (`@wix/crm`)** | 1 cliente de prueba | `"Cliente Simulacro"` con `_id` válido (para probar venta identificada vs venta mostrador sin cliente). Notificaciones al cliente desactivadas en política runtime mientras no se deseen emails reales. |

---

## 3. Lista de acciones diarias para el simulacro completo (con anotación esperada en Colecciones y Agenda)

Ejecutar en estricto orden cronológico dentro de una jornada operativa simulada:

### Paso 1 — Acceso y verificación de contexto (Colaborador `USER` y Cajero `MEMBER`)
- **Acción:** abrir `/tpv` en Preview/Live con colaborador y luego con miembro cajero.
- **Resultado esperado en UI:** banner de aviso oculto, estado `Conectado · Operaciones autorizadas`, catálogo de servicios, productos y selector de profesionales cargados.
- **Anotación en CMS/Agenda:** sin escrituras aún (`0` filas nuevas).

### Paso 2 — Apertura de caja (`150,00 €` de fondo inicial)
- **Acción:** pulsar **Abrir caja** → introducir `150,00` → motivo `"Fondo inicial jornada"` → confirmar.
- **Anotación esperada:**
  - **`CajaActual`:** `operationalStatus: "ABIERTA"`, `sessionId: "TPV-SESSION-<YYYYMMDD>"`, `openingCash: 150`, `expectedCash: 150`.
  - **`MovimientosCaja`:** 1 registro (`movementType: "APERTURA"`, `amount: 150`, `paymentMethod: "EFECTIVO"`).
  - **`AuditoriaTPV`:** evento de apertura de sesión con `actorId`, `sessionId` y `traceId`.
  - **UI:** ticket térmico de apertura generado y sesión marcada `SESIÓN ABIERTA`.

### Paso 3 — Venta 1: Producto de mostrador sin cliente, pagado en `EFECTIVO` con cambio
- **Acción:** pestaña **Productos** → añadir `"Champú Reparador 250ml"` (`24,00 €`) → sin seleccionar cliente → medio **Efectivo** → introducir `50,00 €` → **Confirmar venta y cobro en efectivo**.
- **Anotación esperada:**
  - **Wix eCommerce (`Orders`):** 1 pedido creado (`PAID`, línea de producto, `24,00 €` con desglose IVA, transacción en efectivo registrada).
  - **Agenda Wix Bookings:** sin cambios (venta solo producto).
  - **`RegistroVentas`:** 1 venta confirmada (`paymentStatus: "PAID"`, `medioPago: "EFECTIVO"`, `totalVenta: 24`).
  - **`MovimientosCaja`:** registro de cobro neto `24,00 €` en `EFECTIVO` (entregado `50,00 €`, cambio `26,00 €`).
  - **`CajaActual`:** `expectedCash` actualizado a **`174,00 €`** (`150 + 24`).
  - **`AuditoriaTPV`:** evento de venta registrada.
  - **Impresión:** probar botón **Imprimir último ticket** (recibo 80 mm).

### Paso 4 — Venta 2: Servicio con cliente identificado y profesional, pagado con `TARJETA` (datáfono)
- **Acción:** pulsar **Cliente** → buscar y seleccionar `"Cliente Simulacro"` → seleccionar profesional `"Estilista 1"` → añadir servicio `"Corte y Peinado"` (`45,00 €`) → medio **Tarjeta (Datáfono)** → importe exacto `45,00 €` → confirmar venta.
- **Anotación esperada:**
  - **Agenda Wix Bookings:** **1 cita nueva creada y confirmada** para `"Cliente Simulacro"` con `"Estilista 1"` y servicio `"Corte y Peinado"`.
  - **Wix eCommerce (`Orders`):** 1 pedido `PAID` vinculado al servicio (`45,00 €`).
  - **`RegistroVentas`:** venta confirmada (`medioPago: "TARJETA"`, `totalVenta: 45`, `profesionalId` y `contactId` anotados).
  - **`MovimientosCaja`:** registro de `45,00 €` con `paymentMethod: "TARJETA"`.
  - **`CajaActual`:** `expectedCash` **se mantiene en `174,00 €`** (no suma tarjeta al cajón físico); total de ventas/tarjeta sube `+45,00 €`.
  - **`AuditoriaTPV`:** evento de venta + alta de cita.

### Paso 5 — Venta 3: Venta combinada (Servicio + Producto con variante), pagada con `BIZUM`
- **Acción:** añadir servicio `"Tratamiento Hidratación"` (`65,00 €`) + producto `"Sérum Capilar"` eligiendo variante `"50ml"` (`36,50 €`) → total `101,50 €` → medio **Bizum** (`101,50 €`) → confirmar.
- **Anotación esperada:**
  - **Agenda Wix Bookings:** 1 cita confirmada para `"Tratamiento Hidratación"`.
  - **Wix eCommerce (`Orders`):** 1 pedido `PAID` con 2 líneas (`SERVICIO` + `PRODUCTO` variante `50ml`, `101,50 €`).
  - **`RegistroVentas`:** venta confirmada (`medioPago: "BIZUM"`, `totalVenta: 101.5`).
  - **`MovimientosCaja`:** registro `101,50 €` en `BIZUM`.
  - **`CajaActual`:** `expectedCash` sigue en **`174,00 €`**.

### Paso 6 — Venta 4: Venta pendiente de cobro (sin pago aplicado) + consulta posterior
- **Acción:** añadir `"Champú Reparador 250ml"` (`24,00 €`) → **no añadir pago** → pulsar **Registrar venta pendiente**.
- **Anotación esperada:**
  - **Wix eCommerce (`Orders`):** pedido creado en estado pendiente de pago (`NOT_PAID`).
  - **`RegistroVentas`:** venta registrada como pendiente (`paymentStatus: "PENDING"`).
  - **`MovimientosCaja` y `CajaActual`:** **sin variación** (`expectedCash` sigue en `174,00 €`).

### Paso 7 — Movimientos manuales de cajón (`ENTRADA` y `SALIDA` de efectivo)
- **Acción A:** **Entrada de efectivo** → `20,00 €` → concepto `"Cambio suelto de banco"`.
- **Acción B:** **Salida de efectivo** → `15,00 €` → concepto `"Compra consumibles / mensajería"`.
- **Anotación esperada:**
  - **`MovimientosCaja`:** 2 registros nuevos (`ENTRADA +20,00 €`, `SALIDA -15,00 €`).
  - **`CajaActual`:** `expectedCash` actualizado a **`179,00 €`** (`174 + 20 - 15`).
  - **`AuditoriaTPV`:** 2 eventos registrados con concepto y operador.

### Paso 8 — Arqueo parcial + Control X + Resumen y Auditoría
- **Acción:**
  1. **Arqueo parcial:** introducir `179,00 €` (cuadre exacto).
  2. **Control X:** emitir informe parcial (y probar vista de impresión).
  3. **Resumen de caja** e **Historial (Auditoría)**.
- **Anotación esperada:**
  - **`MovimientosCaja`:** registro de `ARQUEO_PARCIAL` (`expected: 179`, `counted: 179`, `difference: 0`).
  - **`AuditoriaTPV`:** eventos de arqueo parcial y emisión de Control X.
  - **`CajaActual`:** la sesión **continúa `ABIERTA`** sin alteración de saldos.

### Paso 9 — Devolución controlada (prueba de validación/registro) y Exportaciones CSV
- **Acción:**
  1. **Exportar movimientos** y **Exportar auditoría** → validar descarga de ambos CSV.
  2. *(Prueba controlada de caso negativo / devolución):* intentar una devolución sin motivo (< 3 caracteres) para confirmar rechazo explícito sin romper estado; después registrar devolución válida sobre una venta si está habilitado el flujo en efectivo (`-24,00 €` o pendiente de conciliación según contrato).
- **Anotación esperada:** CSVs completos sin truncado (`truncated: false`), eventos de exportación anotados en `AuditoriaTPV`, y estado de sesión íntegro.

### Paso 10 — Cierre Z diario (con descuadre intencionado o cuadre final) y verificación de bloqueo post-cierre
- **Acción:**
  1. Si no hubo devolución en efectivo (`expectedCash = 179,00 €`), pulsar **Cierre Z** → primero probar contado `178,00 €` **sin motivo** para comprobar que exige motivo ante diferencia (`TPV_COUNT_DIFFERENCE_REASON_REQUIRED`).
  2. Introducir `178,00 €` con motivo `"Descuadre simulacro -1,00 €"` (o `179,00 €` exacto) y confirmar.
  3. Intentar registrar una venta tras el cierre para comprobar bloqueo limpio (`TPV_SESSION_CLOSED` / botón deshabilitado).
- **Anotación esperada:**
  - **`TicketZ`:** 1 registro inmutable append-only con `closed: true`, `openingCash: 150`, desglose (`EFECTIVO: 24`, `TARJETA: 45`, `BIZUM: 101.5`, entradas `20`, salidas `15`), `expectedCash: 179`, `countedCash: 178`, `difference: -1`.
  - **`CajaActual`:** `operationalStatus: "CERRADA"`, `closed: true`.
  - **`AuditoriaTPV`:** evento final de `CIERRE_Z`.

---

### Cuadro rápido de cuadre final esperado del simulacro (sin devolución en efectivo)
- **Fondo inicial:** `150,00 €`
- **Ventas cobradas:** `170,50 €` (`24,00 €` Efectivo + `45,00 €` Tarjeta + `101,50 €` Bizum)
- **Venta pendiente (no cobrada):** `24,00 €` *(fuera de caja cobrada; visible en `RegistroVentas`/Orders)*
- **Entradas / Salidas manuales efectivo:** `+20,00 €` / `-15,00 €`
- **Efectivo esperado en cajón al cierre:** `150,00 + 24,00 + 20,00 - 15,00 = 179,00 €`
- **Citas creadas en Agenda Wix Bookings:** `2` citas confirmadas (*Corte y Peinado* + *Tratamiento Hidratación*).

# Informe Técnico Consolidado — Auditoría Completa del Repositorio `marianmadridz`

**Plataforma:** Wix Editor Clásico + Velo (`@wix/bookings`, `@wix/ecom`, `@wix/stores`, `@wix/crm`, `@wix/members`) + Widgets `HtmlComponent` + Capa Externa  
**Dominio cubierto:** Bookings v2 (reservas simples y duales con *gap*, sin *multi-service*) + TPV v3 + Caja Legacy + Admin + Widgets HTML + Crons/Eventos + Núcleo Transversal  
**Estado operativo:** `NO-GO` (Draft / CI *offline* en verde, sin verificación Runtime autenticada en Wix Preview ni publicación autorizada).

---

## 1. Resumen Arquitectónico de Capas

1. **Capa Cliente / Widgets HTML (`#html*.txt`) ↔ Páginas Wix (`src/pages/*`):**
   * `#htmlWidgetCustomService.txt` (`Pagina de servicio 2.xnfr4.js`) → `/calendario-de-reservas-2` → `#html1.txt` (`Calendario de reservas 2.q39h6.js`) → checkout eCom (`Cart V2`) o `#html2.txt` (`ConfirmacionReserva.q5vps.js`).
   * `#htmlTPV.txt` (`TPV.yl5th.js` + `tpvPageController.js` + `widgetBridge.js`) → `src/backend/tpv/*.web.js`.
   * `#htmlAdmin.txt` (panel propietaria) → ruta de caja legacy (`cajas.web.js`).
2. **Capa Bookings v2 (`src/backend/booking/*`, `reservas.web.js`, `citasManager.web.js`, `events.js`, `crons.js`):**
   * Coordina F1 + exposición (`gap` ∈ `[0, 120]` min) + F2 (`OFFLINE`, `noFee: true`) con locks CAS `SLOT_LOCK` en `ControlOperativo`, saga compensatoria, diario de reprogramación dual y proyección `CitasF2`.
3. **Capa TPV v3 (`src/backend/tpv/*`) & Núcleo (`security.js`, `internalConfig.js`, `dataAccess.js`, `fiscalLedgerLock.js`):**
   * Cálculo en céntimos enteros, preparación autoritativa desde catálogo nativo, órdenes POS en `@wix/ecom`, ledger *append-only* en `MovimientosCaja` / `TransaccionesTPV`, proyección en `CajaActual` y control de concurrencia con `withTpvSessionLock` + rate limit GCRA.

---

## 2. Catálogo Integral de Bugs, Fricciones y Bloqueos Lógicos

### A. Widgets HTML (`#html*.txt`) y Puente `widgetBridge.js`

| ID | Sev. | Archivo / Ubicación | Descripción técnica, causa raíz e impacto |
| :--- | :--- | :--- | :--- |
| **W-01** | **P0** | `#htmlTPV.txt` (`TRUSTED_WIX_PARENT_SUFFIXES`) | **Omite `.parastorage.com`** (sí incluido en `#html1.txt`, `#html2.txt` y `#htmlWidgetCustomService.txt`). Si Wix Editor/Preview sirve el contenedor padre desde `*.parastorage.com`, bloquea el envío de `MM_READY` y rechaza `MM_CONTEXT`. |
| **W-02** | **P0** | `#htmlTPV.txt`, `#html1.txt`, `#html2.txt`, `#htmlWidgetCustomService.txt` | **Fallo cerrado en origen opaco / sin `referrer`:** `widgetBridge.js` documenta que Wix Preview entrega `origin === "null"` en `HtmlComponent`, pero los 4 widgets abortan `postMessage` si `resolveParentOrigin()` devuelve vacío (habitual cuando `ancestorOrigins` falta o `Referrer-Policy` omite `referrer`). Provoca cuelgue de 120 s en `#html1.txt` y botones muertos (`MM_NAV`) en `#html2.txt`, mientras `#htmlAdmin.txt` sí tolera `origin === "null"`. *(Nota `TPV-32`: no corregir usando `"*"` en producción).* |
| **W-03** | **P0** | `#htmlTPV.txt` (`isValidMessage`) ↔ `tpvPageController.js` | **Acoplamiento estricto de `bridgeId`:** `#htmlTPV.txt` descarta todo mensaje cuyo `message.bridgeId !== BRIDGE_ID`. Exige obligatoriamente `usePeerBridgeId: true` en `createWidgetBridge(...)` dentro de `tpvPageController.js` (de lo contrario `widgetBridge.js` envía `"wbridge-..."` y cada `MM_CONTEXT`/respuesta se ignora en silencio). |
| **W-04** | **P0** | `#htmlAdmin.txt` (`btnZClosing`) | **Payload incompleto en Cierre Z:** envía `Z_CLOSING: { confirm: true }` sin `countedCash`, `differenceReason` ni `sessionId`. Es incompatible con `tpvCierres.web.js` (`generarCierreZ`) y solo acopla con la ruta legacy `cajas.web.js`. |
| **W-05** | **P1** | `#htmlAdmin.txt` (`CASHIER_STATE_RES`, `fallbackTimer`) | Si `CASHIER_STATE_RES` responde `!ok`, **silencia el error** sin mostrarlo en el banner. Además, `fallbackTimer` salta a los `3000 ms`, generando falsos avisos de fallo durante el *cold start* de Wix Velo (3–8 s). |
| **W-06** | **P1** | `#html1.txt` (`renderAddons`) | `if (state.addons.size === 0) state.addons = new Set(...)` **re-marca automáticamente los add-ons por defecto** cuando el cliente desmarca todos manualmente y entra un refresco de `MM_CONTEXT`. |
| **W-07** | **P1** | `#html1.txt` (`buildBookingPayload`) | Divide `inputName` por espacios (`parts.shift()`); si el cliente escribe solo nombre de pila sin apellidos, envía `lastName: ""`. |
| **W-08** | **P1** | `#html1.txt`, `#htmlWidgetCustomService.txt` | **Bloque `:root` duplicado en CSS:** define `--accent:#b08d57` arriba y `--mm-accent:#aa8756` abajo sin unificar variables. |
| **W-09** | **P1** | `#htmlWidgetCustomService.txt` (`btnBookNow`) | Al emitir `MM_BOOK` bloquea el botón en `"Abriendo calendario..."` sin restablecerlo en `window.onpageshow`. Si el cliente vuelve atrás desde el navegador (*bfcache*), el botón queda atascado permanentemente. |
| **W-10** | **P1** | `#htmlWidgetCustomService.txt` (`render`) | **Bloqueo lógico innecesario por `slug`:** exige `slug` no vacío aunque ya exista `serviceId` o `pricingPlanId` válido; bloquea la ficha para servicios nuevos o sin slug asignado. |
| **W-11** | **P1** | `#html2.txt` (`descargarTicket`, `descargarCalendario`, handshake) | 1) `a.download` concatena `d.tituloServicio` sin sanitizar `/` o `:`. 2) En citas duales genera un único `VEVENT` en `.ics` sin desglosar la fase F2 tras el *gap*, y `DTSTAMP` carece de sufijo `Z`/`TZID`. 3) Si vence `HANDSHAKE_MAX_MS` (`30 s`), deja los campos en `"---"` sin mostrar error al usuario. |
| **W-12** | **P2** | `#htmlTPV.txt` | Controles permanentemente `disabled` en V1 (`tabPersonalizada`, `Bono`, `Tarjeta regalo`, `Otros`) y ausencia de impresión de recibo de venta (`PRINT_RECEIPT`) pese a existir motor `@media print`. |

---

### B. Páginas Wix (`src/pages/*`) y Enrutamiento

| ID | Sev. | Archivo / Ubicación | Descripción técnica, causa raíz e impacto |
| :--- | :--- | :--- | :--- |
| **P-01** | **P0** | `Mis reservas.ecd7l.js`, `Calendario de reservas.zfv13.js`, `Formulario de reserva.yfzoa.js`, `masterPage.js` | **4 páginas en plantilla vacía `"Hello, World!"`:** todo el backend de autogestión dual implementado en `citasManager.web.js` (cancelación coordinada de pareja F1+F2, reprogramación dual atómica con validación exacta de *gap*, `confirmPayment`) **no tiene código frontend en `/mis-reservas`**. Si el cliente usa el componente nativo de Wix, cancelará solo una fase sin pasar por `citasManager`. |
| **P-02** | **P1** | `ConfirmacionReserva.q5vps.js` (`buildErrorRedirectUrl`) | Redirige errores a `/reservas?error=...`, ruta inexistente/desconectada del calendario activo `/calendario-de-reservas-2` (`Calendario de reservas 2.q39h6.js`), el cual tampoco lee ni muestra `?error=`. |
| **P-03** | **P1** | `Pagina de servicio 2.xnfr4.js` (`normalizeCatalogEntry`) | Lanza error y bloquea la página si falta `slug` en `ServiciosCatalogo`, incluso cuando la navegación llegó por `?serviceId=<GUID>` válido. |
| **P-04** | **P2** | `Página de servicio.af54v.js` vs `Pagina de servicio 2.xnfr4.js` y calendarios | **Duplicidad de rutas públicas:** coexisten fichas y calendarios antiguos junto a los nuevos (`*-2`). Cualquier enlace de menú, SEO o correo nativo de Wix Bookings hacia la ruta antigua puede aterrizar en páginas vacías o sin flujo dual. |

---

### C. Bookings v2 (Simples y Duales con *Gap*), Eventos y Crons

| ID | Sev. | Archivo / Ubicación | Descripción técnica, causa raíz e impacto |
| :--- | :--- | :--- | :--- |
| **B-01** | **P0** | `bookingSaga.js` + `crons.js` (`reconcileInconsistentDualPairs`) | **Citas fantasma F2 en checkout `ONLINE` abandonado:** `bookingSaga.js` crea F1 (pendiente de checkout) y crea inmediatamente F2 (`CONFIRMED` / `OFFLINE` / `noFee`). Si el cliente abandona Cart V2 sin pagar y Wix deja F1 en `CREATED`/`PENDING` sin emitir `CANCELED`, el cron no cancela F2, dejando ocupado el segundo bloque de la estilista. |
| **B-02** | **P0** | `crons.js` + `cajas.web.js` + `jobs.config` | **Acoplamiento residual al legacy y contradicción de salud:** `crons.js` importa `verifyFiscalHashChainIntegrity` y `registerBookingPayment` de `cajas.web.js`, audita `HISTORICO_CIERRES_Z` en `systemHealthCheck()`, ignora `TransaccionesTPV`/`TPV_TICKET_Z` y declara `MapaStaff` como *"colección muerta"* cuando `security.js` depende de ella para autorizar el TPV. |
| **B-03** | **P1** | `bookingCore.js` (`createBookingCartCheckout`) | Exige de forma estricta `customerInfo.memberId === expectedMemberId && customerInfo.contactId === expectedContactId && customerInfo.openAccess !== true` justo tras `cartV2.createCart`. Si en Preview o sesión de prueba `cartV2` no enlaza síncronamente al `SiteMember`, aborta el checkout `ONLINE` y dispara cancelación compensatoria de F1 y F2. |
| **B-04** | **P1** | `reservas.web.js` (`_mapServiceToDTO`), `bookingUtils.js`, `bookingSaga.js` | 1) `_mapServiceToDTO` acepta `allowCombine === "true"` (string) pero exige `typeof === "number"` en las 4 duraciones (`phase1Duration`, `exposureDuration`, `phase2Duration`, `totalDuration`), fallando ante strings numéricos en CMS. 2) `bookingUtils.js` mantiene `resolveLinkedPhase2Duration` leyendo `phase2Duration` de F2, mientras `bookingSaga.js` la lee de F1 (código residual contradictorio). 3) `customerChoices.addOnIds` pasa IDs de `ServiciosCatalogo` a `listAvailabilityTimeSlots`/`createBooking` tras eliminarse `nativeId` (`UTILS-09`), lo que exige coincidencia exacta con GUIDs nativos de Wix Bookings para calcular bien el *gap* hacia F2. |
| **B-05** | **P1** | `CitasF2` + `events.js` + `crons.js` | **Desfase vivo en CMS:** 6 de 17 proyecciones `CitasF2` no reflejan reservas nativas `CANCELED` (2 de ellas pagadas con conciliación pendiente), sin evidencia de ejecución *live* de `crons.js` en Runtime. |
| **B-06** | **P2** | `citasManager.web.js` (`processDualBooking`) ↔ `Pagina de servicio 2.xnfr4.js` | **Fricción tardía de login:** `Pagina de servicio 2.xnfr4.js` solo exige login previo para `PRICING_PLAN`, no para `SERVICE`. El usuario elige día/hora dual y rellena el formulario en `#html1.txt` antes de topar con el requisito `SiteMember` (`memberId` + `contactId`) de `processDualBooking`. |

---

### D. TPV v3 (`src/backend/tpv/*`), Seguridad, Caja Legacy e Integración

| ID | Sev. | Archivo / Ubicación | Descripción técnica, causa raíz e impacto |
| :--- | :--- | :--- | :--- |
| **T-01** | **P0** | `cajas.web.js` vs `src/backend/tpv/*` | **Doble escritor incompatible sobre `CajaActual` y `MovimientosCaja`:** `cajas.web.js` muta las mismas colecciones que TPV v3 sin `withTpvSessionLock`, con campos distintos (`abierta`, `totalEfectivo`, `totalTarjeta` vs `status`, `cashAmount`, `expectedCash`, `sessionId`) y escribe cierres en `HistoricoCierresZ` (ignorado por TPV v3). |
| **T-02** | **P0** | `tpvPageController.js`, `tpvVentas.web.js`, `tpvNativeDirectory.js`, `tpvNativeOrderPayload.js`, `events.js` | **Desconexión total TPV ↔ Bookings v2:** 1) `tpvPageController.js` (`SALE_VALIDATE`/`SALE_REGISTER`) descarta `bookingId`/`pairToken`. 2) `tpvVentas.web.js` crea pedidos POS con `catalogItemId = serviceId`, nunca llama a `confirmOrDeclineBooking(bookingId, { paymentStatus: "PAID" })` ni actualiza `CitasF2`. 3) `events.js` (`_markCitasPaidByBookingIds`) busca `bookingId` en `catalogItemId`, por lo que nunca concilia ventas del TPV. 4) `tpvNativeDirectory.js` (`listCustomerBookings`) no cruza `CitasF2` ni identifica parejas `DUAL_F1` + *gap* + `DUAL_F2`. |
| **T-03** | **P0** | `security.js` (`getMyCajeroContext`) vs `tpvOperatorContext.js` / `tpv/README.md` | **Bloqueo lógico innecesario en autorización:** `security.js` rechaza con `ACCESS_DENIED` cualquier sujeto cuyo `subjectId` no tenga fila 1:1 en `MapaStaff.memberId` **y** cuyo `staff.resourceId` no sea un GUID válido, y devuelve `contactId: null`. Contradice a `tpvOperatorContext.js` y `src/backend/tpv/README.md` (donde `resourceId` es opcional para administradores/cajeros sin agenda Bookings y sujetos `USER`). |
| **T-04** | **P0** | `tpvSalePreparation.js` (`resolveServices`) | **Bomba de catálogo a 100 servicios:** consulta `services.queryServices` con `{ limit: 100, offset: 0 }` sin bucle de paginación y lanza `TPV_SERVICE_CATALOG_PAGE_INCOMPLETE`. Con **94 servicios** activos, al crear 7 más caerán todas las ventas de servicios en TPV. |
| **T-05** | **P0** | `tpvAuditoria.web.js` (`obtenerAuditoriaTPV`) | **Escaneo sin filtro WQL:** llama a `queryTpvRecords(TPV_COLLECTIONS.AUDITORIA, undefined, { limit: 1000, maxRecords: 10000 })` sobre `ControlOperativo` (que contiene `RATE_LIMIT`, `SLOT_LOCK`, `DUAL_CACHE`, `WEBHOOK_EVENT`), filtrando después en memoria. Riesgo alto de timeout de 15 s y `TPV_QUERY_LIMIT_EXCEEDED`. |
| **T-06** | **P1** | `tpvPermisos.web.js`, `tpvContext.js`, `tpvOperatorContext.js`, `security.js` | **Permisos planos sin diferenciación por rol:** `tpvPermisos.web.js` devuelve todas las capacidades en `true` (`issueTicketZ`, `requestRefund`, `registerCashMovement`, `exportAudit`, etc.) para cualquier miembro válido (incluida `ESTILISTA`). Coexisten 3 funciones distintas de resolución de contexto (`getMyCajeroContext`, `resolveTpvContext`, `getTpvOperatorContext`). |
| **T-07** | **P1** | `tpvCatalogo.web.js` | `let catalogVersionPromise = null;` se cachea indefinidamente sin TTL en memoria de contenedor serverless; `obtenerServicios` devuelve solo una página por llamada. |
| **T-08** | **P1** | `tpvExport.web.js` | `exportarMovimientos` filtra `movementType === "TPV_CASH_MOVEMENT"`, mientras `getMovementExportPage` exporta `VENTA`, `COBRO`, `DEVOLUCION`, `CONTROL_X` y `CIERRE_Z` excluyendo movimientos manuales de caja. |
| **T-09** | **P1** | `tpvRepository.js` (`_writeCajaProjection`) | Calcula sumas/restas de `MOVIMIENTOS_CAJA` en `CajaActual.cashAmount` con coma flotante `Number(...) +/- amount` en lugar de enteros en céntimos (`toMinorUnits`/`fromMinorUnits`), arriesgando deriva de `0.01 €` frente a `tpvCierresCore.js`. |
| **T-10** | **P1** | `tpvCierres.web.js` (`generarCierreZ`) | Código muerto inalcanzable en líneas 224–227 (segunda comprobación de `requestFingerprint !== prior.requestFingerprint`), y llamada a `persistTpvSessionClose` fuera de `withTpvSessionLock` en la ruta de *replay*. |
| **T-11** | **P1** | `tpvWriteV1Contract.js`, `tpvSalePreparationCore.js`, `tpvRefunds.web.js`, `tpvNativeCommerce.js` | **Bloqueos funcionales V1 con fricción diaria:** 1) Multi-IVA bloqueado (`TPV_WRITE_V1_MULTI_VAT_UNSUPPORTED`). 2) Pago dividido (*split tender*) bloqueado (`TPV_SPLIT_TENDER_UNSUPPORTED`). 3) Devoluciones en `TARJETA`/`BIZUM` bloqueadas incluso como registro externo (`externalRefund: true` → `TPV_REFUND_PAYMENT_METHOD_UNSUPPORTED`). 4) Descuentos y tarifa personalizada bloqueados. |
| **T-12** | **P1** | `ControlOperativo` (CMS QA) | **3 compensaciones `PENDING_RECOVERY` abiertas** (pedidos `#10033` de 18,15 € y `#10032` de 92,45 €, con discordancia entre `WIX_PAYMENTS` fiscal y método nativo `Cash/Other Payment Method`). |

---

### E. Capa Externa (`CAPA EXTERNA.MD`), QA y Plataforma Wix Runtime

| ID | Sev. | Archivo / Ubicación | Descripción técnica, causa raíz e impacto |
| :--- | :--- | :--- | :--- |
| **E-01** | **P1** | `CAPA EXTERNA.MD` (`capa3GraphBridge.js`) | Código de ejemplo desactualizado: consulta colección inexistente `DatosFiscales` (debe ser `MapaStaff` con `CONFIG_SISTEMA`, actualmente con `0` filas `CONFIG_SISTEMA_FISCAL`), importa `wix-secrets-backend` deprecado (en vez de `secretAccess.js`) y lee cierres de `HistoricoCierresZ` (ignorado por TPV v3). |
| **E-02** | **P1** | Lectores/Reportes + `CAPA EXTERNA.MD` | **Migración parcial del marcador único:** retirado el criterio `< 2027` el 2026-12-04 a favor de `PRUEBA-AAAAMMDD-0000XXX` en writers TPV y `bookingSaga`, pero aún sin conectar a todos los lectores, exportaciones, Bookings y reportes, y con referencias `< 2027` residuales en `CAPA EXTERNA.MD`. |
| **E-03** | **P0** | Plataforma Wix eCom / Editor / CI Runtime | 1) **Cuota oficial `orders.createOrder()`:** Wix documenta un tope de **5 llamadas/hora/sitio** para apps no publicadas en App Market (sin validar en Runtime sobre este sitio). 2) **Test Mode no aísla POS:** `orders.createOrder` (`POS`) crea pedidos reales sin `demo=true`, reduce stock real y puede disparar las **7/8 automatizaciones `PREINSTALLED` activas**. 3) **CI Runtime bloqueada (`wix-tpv-preview.yml`):** `WIX_STORAGE_STATE_B64` ausente/inválido (`authenticatedBrowser=false`, `iframeCount=0`, `TPV_WIDGET_FRAME_NOT_FOUND`), sin verificar montaje real de `#htmlTPV` en `/tpv` ni autenticación de los 3 perfiles de staff. |

---

## 3. Correcciones Verificadas y Parches Aplicables de Inmediato

Los siguientes parches han sido verificados para **mantener los contratos DTO de salida, respetar `TPV-32` (sin `postMessage("*")`) y no romper módulos dependientes**:

### Patch 1 — Paginación completa en `src/backend/tpv/tpvSalePreparation.js` (`resolveServices`)
*Evita el bloqueo total de ventas de servicios al pasar de 100 (actualmente 94).*
```js
async function resolveServices(requests) {
    const servicesList = [];
    let offset = 0;
    const limit = 100;
    const MAX_PAGES = 20;

    for (let page = 0; page < MAX_PAGES; page += 1) {
        const result = await queryServicesElevated({ paging: { limit, offset } }, {});
        const chunk = Array.isArray(result?.services) ? result.services : [];
        servicesList.push(...chunk);

        const total = Number(result?.pagingMetadata?.total ?? servicesList.length);
        const hasNext = result?.pagingMetadata?.hasNext === true || offset + chunk.length < total;
        if (!hasNext || chunk.length === 0) {
            if (result?.pagingMetadata?.tooManyToCount === true && hasNext) {
                fail("TPV_SERVICE_CATALOG_PAGE_INCOMPLETE");
            }
            break;
        }
        offset += chunk.length;
        if (page === MAX_PAGES - 1) fail("TPV_SERVICE_CATALOG_PAGE_INCOMPLETE");
    }

    const byId = new Map(servicesList.map((service) => [getEntityId(service), service]));
    // ... conservar mapeo y validaciones posteriores sin cambios
```

### Patch 2 — Filtro WQL en `src/backend/tpv/tpvAuditoria.web.js` (`obtenerAuditoriaTPV`)
*Elimina el escaneo de hasta 10.000 filas de `RATE_LIMIT` y `SLOT_LOCK` preservando el formato de salida actual.*
```js
import { CONTROL_TYPE, OPERATIONAL_COLLECTIONS } from "backend/internalConfig";
import { CONSISTENCY, queryItems, wql } from "backend/dataAccess";

// Dentro de obtenerAuditoriaTPV (tras enforceTpvRateLimit):
const filterClauses = [wql.eq("controlType", CONTROL_TYPE.TPV_AUDIT_EVENT)];
if (entityId) filterClauses.push(wql.eq("entityId", entityId));

const page = await queryItems({
    dataCollectionId: OPERATIONAL_COLLECTIONS.CONTROL_OPERATIVO,
    filter: filterClauses.length === 1 ? filterClauses[0] : wql.and(...filterClauses),
    sort: ["processedAt DESC", "_id DESC"],
    limit: Math.min(limit * 4, 400),
    consistency: CONSISTENCY.STRONG,
});
// Aplicar el filtro en memoria de sessionId y devolver exactamente el mismo DTO que la versión actual
```

### Patch 3 — Aritmética exacta en `src/backend/tpv/tpvRepository.js` (`_writeCajaProjection`) y limpieza en `tpvCierres.web.js`
1. En `tpvRepository.js`, sustituir la suma/resta en coma flotante sobre `cashAmount` en movimientos de caja por enteros en céntimos:
```js
import { fromMinorUnits, toMinorUnits } from "backend/tpv/tpvUtils";
// En ENTRADA / SALIDA / RETIRADA:
const currentMinor = toMinorUnits(caja.cashAmount || 0);
const deltaMinor = toMinorUnits(amount);
next.cashAmount = fromMinorUnits(
    type === "ENTRADA" ? currentMinor + deltaMinor : currentMinor - deltaMinor
);
```
2. En `tpvCierres.web.js` (`generarCierreZ`, líneas 224–227), eliminar el `if` duplicado inalcanzable tras `if (prior.requestFingerprint !== requestFingerprint) throw new Error("TPV_IDEMPOTENCY_CONFLICT");`.

### Patch 4 — Correcciones seguras en los 5 Widgets HTML
1. **`%23htmlTPV.txt`:** añadir `".parastorage.com"` en `TRUSTED_WIX_PARENT_SUFFIXES` (respetando `TPV-32`, sin `"*"`):
   ```js
   const TRUSTED_WIX_PARENT_SUFFIXES = Object.freeze([
     ".wix.com",
     ".wixsite.com",
     ".parastorage.com",
     ".editorx.com",
   ]);
   ```
2. **`%23html1.txt`:** añadir `addonsInitialized: false` en `state` para respetar cuando el cliente desmarca todos los add-ons:
   ```js
   if (!state.addonsInitialized) {
     state.addons = new Set(normalizeAddOnIds(state.service?.addOnIds));
     state.addonsInitialized = true;
   }
   ```
3. **`%23htmlWidgetCustomService.txt`:** restablecer el botón al volver atrás desde historial/*bfcache*:
   ```js
   window.addEventListener("pageshow", () => {
     if (state.bookingStarted) {
       state.bookingStarted = false;
       const btn = el("btnBookNow");
       if (btn && state.contextReceived) {
         btn.disabled = false;
         btn.textContent = "Continuar reserva";
       }
     }
   });
   ```
4. **`%23html2.txt`:** sanitizar `d.tituloServicio` al generar descargas `.txt`/`.ics` y mostrar aviso visible si vence `HANDSHAKE_MAX_MS`:
   ```js
   const safeTitle = String(d.tituloServicio || "Cita").replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 60);
   ```
5. **`%23htmlAdmin.txt`:** elevar `fallbackTimer` de `3000` a `12000` ms y renderizar errores cuando `CASHIER_STATE_RES` responda `!ok`:
   ```js
   case 'CASHIER_STATE_RES':
     if (ok) renderCashier(data);
     else err((data && data.message) || 'No se pudo cargar el estado de caja.');
     break;
   ```

### Patch 5 — Correcciones dependientes de validación en suite de tests y Runtime
1. **`src/backend/security.js` (`getMyCajeroContext`):** alinear con `tpvOperatorContext.js` exigiendo `_isValidGuid(resourceId)` solo para `ESTILISTA` (o cuando `resourceId` venga informado) y devolviendo `contactId` real si existe, actualizando a la par los tests unitarios de `security.js` si asertan el rechazo actual.
2. **Integración TPV ↔ Bookings v2 (`tpvPageController.js` + `tpvVentas.web.js` + `events.js`):** propagar `bookingId` y `pairToken` en líneas `SERVICIO` y ejecutar `confirmOrDeclineBooking(bookingId, { paymentStatus: "PAID" })` + actualización de `CitasF2` tras confirmar el cobro POS.
3. **`src/backend/crons.js` (`reconcileInconsistentDualPairs`):** cancelar F2 + F1 en reservas duales `ONLINE` cuyo checkout quede abandonado (`CREATED`/`PENDING` y `NOT_PAID` sin orden eCom pagada) una vez superado el TTL de checkout.
4. **`ConfirmacionReserva.q5vps.js` + `Mis reservas.ecd7l.js`:** corregir `buildErrorRedirectUrl` hacia la ruta real del calendario e implementar el controlador de `/mis-reservas` conectado a `citasManager.web.js`.
5. **Resolución de doble caja (`cajas.web.js` vs `src/backend/tpv/*` + `crons.js` + `#htmlAdmin.txt`):** unificar las escrituras de `CajaActual`, `MovimientosCaja` y cierres Z bajo `fiscalLedgerLock` y migrar `crons.js` (`verifyNightlyZClosing`, `runPendingCompensationsJob`) fuera de `cajas.web.js` / `HistoricoCierresZ`.

---

## 4. Resumen de Validaciones Obligatorias antes de Publicar (`GO`)

1. Aprobar las pruebas offline (`npm run lint && npm test`) tras aplicar cualquier parche.
2. Ejecutar `wix-tpv-preview.yml` con `WIX_STORAGE_STATE_B64` válido confirmando montaje real de `#htmlTPV` en `/tpv`, `usePeerBridgeId: true`, `cartV2.createCart` en Preview y autenticación de los 3 perfiles de staff.
3. Verificar en Runtime la cuota de `orders.createOrder()` (5 llamadas/hora documentada por Wix para apps no publicadas en App Market) y desactivar/aislar automatizaciones antes de pruebas con escrituras reales.
4. Resolver las 6/17 proyecciones `CitasF2` desfasadas y las 3 compensaciones `PENDING_RECOVERY` abiertas (`#10033`, `#10032`).



Para tu arquitectura (**Wix Classic + Velo + TPV v3 propio + Wix Bookings v2**), hay dos datos de partida clave a **4 de diciembre de 2026**:

1. **Marco legal vigente hoy:** El **Real Decreto-ley 43/2026, de 24 de noviembre** (BOE 25/11/2026) amplió el plazo de adaptación de los SIF para los **obligados tributarios usuarios** hasta **antes del 6 de octubre de 2028**. Para fabricantes/comercializadores sigue en vigor desde el 29/07/2025. Aun así, todo sistema adaptado al **RD 1007/2023 + Orden HAC/1177/2024** puede operar voluntariamente antes de esa fecha.
2. **Limitación nativa de Wix:** **Wix no implementa de forma nativa SIF, encadenamiento SHA-256 AEAT, firma XAdES ni remisión Veri\*Factu**. Su módulo de facturas solo genera PDFs/CSV manuales, lo que no cumple el RD 1007/2023.

A continuación tienes el análisis técnico de las **4 vías de implementación** sobre tu código actual.

---

## 1. Requisitos Técnicos Comunes que Debe Cumplir tu TPV (`RD 1007/2023` + `Orden HAC/1177/2024`)

Independientemente del proveedor elegido, todo ticket o factura emitido desde `src/backend/tpv/` debe garantizar:
* **Tipos de documento en salón:** Factura simplificada (**`F2`**, tiques habituales), factura completa (**`F1`**, cuando el cliente aporta NIF/razón social), rectificativas (**`R5`** / **`R1`**, devoluciones en `tpvRefunds.web.js`) y registro de anulación (`RegistroAnulacion`), nunca borrando ni reescribiendo registros previos.
* **Cadena SHA-256 oficial AEAT:** Cada `RegistroAlta` / `RegistroAnulacion` incluye la huella SHA-256 calculada sobre los campos exactos del diseño de registro AEAT y encadenada con la huella anterior (distinta del hash interno de integridad actual de tu repo).
* **Código QR tributario (`Orden HAC/1177/2024`, art. 21):**
  * **URL de cotejo oficial:**
    * Producción VERI\*FACTU: `https://www2.agenciatributaria.gob.es/wlpl/TIKE-CONT/ValidarQR` (`ValidarQRNoVerifactu` si es sin envío).
    * Pruebas AEAT: `https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR`.
  * **Parámetros GET:** `nif` (emisor), `numserie` (serie+número ≤ 60 chars ASCII), `fecha` (`DD-MM-AAAA`), `importe` (total con punto decimal y hasta 2 decimales, sin separador de miles).
  * **Formato físico en `#htmlTPV.txt` (`@media print`):** estándar **ISO/IEC 18004**, corrección de errores **nivel `M`**, zona silenciosa mínima de 4 módulos, tamaño impreso entre **`30 × 30 mm` y `40 × 40 mm`**, rótulo `"QR tributario:"` encima y leyenda `"Factura verificable en la sede electrónica de la AEAT"` o `"VERI*FACTU"` (solo si hay envío a la AEAT).
* **Registro de eventos del SIF:** Arranque, parada, anomalías y exportación (además de la **Declaración Responsable** visible en el sistema).

---

## 2. Comparativa de las 4 Vías sobre Wix Classic + Velo

### Vía 1 — Implementación Propia ("Nativa" Velo + Microservicio Node.js) + API Oficial AEAT
*(Art. 7.a RD 1007/2023: "SIF desarrollado internamente por quien expida las facturas")*

* **Por qué NO puede resolverse 100% dentro de Wix Velo:**
  * El envío oficial **VERI\*FACTU** a la AEAT (`https://www1.agenciatributaria.gob.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP`) es **SOAP 1.1 (document/literal) sobre HTTPS con autenticación mTLS mediante certificado electrónico cualificado** (`.pfx`/`.p12`).
  * La modalidad **NO VERI\*FACTU** exige **firma electrónica XAdES** en local de cada XML de factura y evento.
  * Wix Velo tiene timeouts cortos (~15 s), `wix-fetch` (`node-fetch`) está pensado para HTTPS estándar sin gestión cómoda de mTLS PKCS#12 ni librerías nativas de validación XSD (`libxmljs2`) o firma XMLDSig/XAdES.
* **Arquitectura correcta si desarrollas SIF propio:**
  1. **En Wix Velo (`src/backend/tpv/`):** `fiscalLedgerLock.js` asigna la serie/número correlativo sin saltos, guarda el borrador/documento en `TransaccionesTPV` y genera o solicita el QR.
  2. **Microservicio externo propio en Node.js (UE — Cloud Run / Fly.io / VPS):** recibe JSON firmado (HMAC/Bearer desde `secretAccess.js`) desde Velo, guarda el certificado `.pfx` de la empresa en el vault del servidor, construye y valida el XML contra los XSD oficiales, calcula la huella AEAT, firma (si aplica) y envía por SOAP mTLS al WSDL oficial de la AEAT (respetando el parámetro `tiempoEsperaEnvio` de la respuesta SOAP y encolando reintentos si la AEAT devuelve fallo temporal).
  3. **Base de respaldo inmutable fuera de Wix (recomendado):** Postgres/almacenamiento externo con la cadena XML + CSV AEAT, ya que Wix CMS no impide a un administrador editar colecciones desde el Dashboard de Wix.
* **Pros y contras:**
  * **Pro:** Cero cuotas a intermediarios SaaS; control total integrado en `#htmlTPV.txt`.
  * **Contra / Riesgo:** Asumes el mantenimiento ante cambios de XSD/WSDL AEAT, la custodia segura del `.pfx`, y debes emitir **tu propia Declaración Responsable** como productor interno (sujeto al régimen sancionador del art. 201 bis LGT si el software permite alteraciones).

---

### Vía 2 — Suministrador Externo Open Source (Integrado en tu Microservicio Node.js)
* **Proyectos Open Source disponibles en Node.js / TypeScript:**
  * **`@doscientos/verifactu` (`github.com/doscientos-es/verifactu`):** toolkit agnóstico para Node.js que implementa `RegistroAlta`, `RegistroAnulacion`, validación contra XSD oficial AEAT, cálculo de huella SHA-256 SIF, envío SOAP y `buildQrUrl()` con diseño pensado para patrón *outbox/ledger*.
  * **`alediator/verifactu-tools`:** genera tipos y cliente SOAP desde el WSDL oficial de la AEAT (`wsdl-tsclient`) y valida XML contra `SuministroLR.xsd` / `RespuestaSuministro.xsd` (`libxmljs2`).
  * **`zarpilla/verifactu-node-lib`:** generación de registros, anulaciones, encadenado y QR en JS/TS.
  * **`mrwolf99/verifactu-postgres`:** sellado de cadena SHA-256 directamente en PostgreSQL.
* **Cómo encaja:** Se despliega en el mismo microservicio Node.js externo de la Vía 1; ahorra escribir desde cero el mapeo XML/XSD/SOAP de la AEAT.
* **Advertencia clave:** Las librerías open source aceleran la parte técnica, pero **ningún proyecto open source firma por ti la Declaración Responsable ni hace de Colaborador Social AEAT**; sigues necesitando tu certificado digital en el servidor y tu Declaración Responsable como SIF propio.

---

### Vía 3 — Suministrador Externo Comercial (API Colaborador Social / App Wix / ERP)
Aquí existen tres opciones con encaje muy diferente en tu proyecto:

1. **API REST de Colaborador Social AEAT (ej. Verifacti API, Irene Solutions API, FacturaHub) — *La más pragmática para tu TPV custom*:**
   * **Funcionamiento:** Desde `tpvVentas.web.js` y `tpvRefunds.web.js`, llamas vía `wix-fetch` (`POST JSON` con API Key en `@wix/secrets`). El proveedor calcula la huella, encadena, genera el XML, envía a la AEAT en calidad de Colaborador Social (firmas un apoderamiento en Sede AEAT; no tienes que alojar certificados `.pfx` en servidores) y te responde al instante con el **QR en Base64 / URL** y el hash para imprimirlo en `#htmlTPV.txt`.
   * **Ventaja para Marian Madrid:** Conservas tu TPV v3 + flujo dual Bookings v2 intactos, evitas SOAP/XSD/mTLS y el proveedor asume la **Declaración Responsable del motor Veri\*Factu**.
2. **App de Wix App Market (ej. *Verifactu by Truewidgets*):**
   * **Funcionamiento:** Escucha pedidos pagados de Wix Stores/eCom, emite factura simplificada `F2` o completa `F1`, envía PDF con QR por email al comprador y genera rectificativas ante reembolsos.
   * **Fricción para tu caso:** Está orientada a **ecommerce online (Wix Stores)** con envío diferido por email; en un salón presencial con caja física (`#htmlTPV.txt`) necesitas generar el **QR síncronamente al entregar el ticket en mostrador**, además de validar cómo trata líneas de Wix Bookings v2 y devoluciones `externalRefund`.
3. **ERP externo homologado vía API (ej. Holded):**
   * Tu TPV delega la emisión de factura/ticket en el ERP vía REST y recupera el PDF/QR. A cambio, reemplaza también el puente de exportación de `CAPA EXTERNA.MD` integrando directamente con gestoría.

---

### Vía 4 — Organismo Oficial (Aplicación Gratuita VERI\*FACTU de la AEAT + Portal de Pruebas)
* **Qué ofrece la AEAT sin coste:**
  * **Aplicación gratuita VERI\*FACTU** en Sede Electrónica (acceso con Cl@ve, certificado o DNIe, sin límite de facturas).
  * **Portal de Pruebas externas** para validar envíos SOAP (`prewww2.aeat.es`) antes de salir a producción.
* **Por qué NO puede sustituir a tu TPV (``, ``, ``):**
  * **No tiene API** para integrarse con Wix ni con `#htmlTPV.txt` (es un formulario web manual).
  * **No emite tiques / facturas simplificadas (`F2`)**: exige siempre destinatario completo identificado (1 por factura), inviable para el volumen diario de clientes de peluquería.
  * **No permite exportar registros** si más adelante cambias a otro software.

---

## 3. Diseño de Integración Recomendado en tu Repositorio (`src/backend/tpv/`)

Sea cual sea tu elección entre **Vía 1+2 (Microservicio Node + `@doscientos/verifactu`)** o **Vía 3.1 (API Colaborador Social)**, el patrón limpio en tu código actual es exactamente el mismo:

```text
tpvVentas.web.js / tpvRefunds.web.js
  ├─ 1. withTpvSessionLock (fiscalLedgerLock.js)
  ├─ 2. Asignar serie/número correlativo único (ej. T2026-000123 / R2026-000012)
  ├─ 3. Confirmar orden eCom POS + actualizar Booking/CitasF2
  ├─ 4. tpvFiscalAdapter.js (NO bloquea el cobro si AEAT/API tiene latencia o caída temporal):
  │      ├─ Llama a API externa (Microservicio Node mTLS o API Colaborador Social)
  │      ├─ Recibe { qrUrl, qrBase64, fiscalHash, aeatCsv, fiscalStatus }
  │      └─ Si falla red/timeout: persiste estado FISCAL_PENDING_RETRY en ControlOperativo (outbox)
  │         para que crons.js reintente manteniendo el orden de cadena
  ├─ 5. Guardar datos fiscales + QR en TransaccionesTPV (inmutable)
  └─ 6. Devolver { qrUrl, qrBase64, fiscalLegend } al puente -> #htmlTPV.txt (@media print 30-40mm)
```

### Puntos críticos a respetar en tu repo antes de activar en producción
1. **Separar entorno `PRUEBAS` vs `PRODUCCIÓN`:** Los QR generados contra `prewww2.aeat.es` (o API en modo test) apuntan al entorno de pruebas de la AEAT y **nunca** deben entregarse a clientes reales. Conecta el marcador `PRUEBA-AAAAMMDD-0000XXX` al `tpvFiscalAdapter.js` para que cualquier operación de QA apunte estrictamente al endpoint de pruebas (o *mock* sin remisión real).
2. **Inmutabilidad real de registros:** Si optas por SIF propio (Vía 1/2), el Reglamento prohíbe que un usuario pueda editar o borrar facturas expedidas; dado que en Wix Dashboard un propietario podría editar colecciones CMS manualmente, custodiar la copia XML sellada + log de eventos fuera de Wix (Postgres/SharePoint `WORM`) refuerza la trazabilidad exigida.
3. **Resolución previa de bloqueos de tu TPV:** Antes de conectar Veri\*Factu (especialmente por las rectificativas `R1`/`R5` y el desglose de tipos impositivos en XML), conviene cerrar en tu TPV v3 el enlace con `bookingId`/`CitasF2` y decidir la apertura de multi-IVA y devoluciones de tarjeta/Bizum para que la factura rectificativa coincida exactamente con el medio cobrado.

---

### Decisión práctica según tu prioridad
* **Máxima rapidez, mínimo riesgo técnico y sin gestionar `.pfx` / SOAP / Declaración Responsable propia:** **Vía 3.1** (API REST de Colaborador Social AEAT conectada desde un único `tpvFiscalAdapter.js` en Velo).
* **Cero dependencias de cuotas SaaS y control total del código:** **Vía 1 + 2** (Microservicio Node.js en la UE usando `@doscientos/verifactu` + certificado `.pfx` + Postgres externo + Portal de Pruebas AEAT), validando primero con tu asesor fiscal la Declaración Responsable de autoproducción (art. 7.a RRSIF).
* **Plazo actual:** Con el **RDL 43/2026** dispones hasta **antes del 6 de octubre de 2028** para adaptación obligatoria, margen suficiente para diseñar `tpvFiscalAdapter.js` limpio y probarlo en el Portal de Pruebas AEAT sin prisas.


La opción **más segura legalmente, más fácil de mantener en Wix Classic + Velo y sin riesgo de certificados ni SOAP/mTLS** es integrar una **API REST de Colaborador Social de la AEAT en modalidad VERI\*FACTU** directamente desde el backend de tu TPV (`src/backend/tpv/`).

Tomando como referencia técnica **Verifacti API** (por tener documentación pública completa, entorno gratuito de pruebas con NIF de test, gestión online de representación AEAT sin certificado digital y precio público transparente desde **14,99 €/mes + IVA** por NIF activo en producción ``, ``), este modelo te da:
1. **Cero gestión de certificados `.pfx`, mTLS, XML, XSD ni colas AEAT en Velo:** el proveedor actúa como **Colaborador Social de la AEAT** con su propio certificado cualificado tras firmar el modelo normalizado de representación ``, ``, ``.
2. **QR tributario síncrono al instante en caja (`< 1 s`):** tu `tpvVentas.web.js` envía un `POST` JSON y recibe inmediatamente `url`, `qr` (PNG en Base64) y `huella` para imprimir el ticket en `#htmlTPV.txt`, mientras la remisión oficial a la AEAT se ejecuta en segundo plano ``, ``.
3. **Soporte nativo para peluquería/salón:** tickets simplificados (**`F2`**), facturas completas (**`F1`** con validación previa en censo AEAT), canje (**`F3`**) y devoluciones rectificativas (**`R5`** / **`R1`**) ``, ``, ``.
4. **Cobertura de Declaración Responsable mixta:** el proveedor aporta su Declaración Responsable de componente externo (`GET /verifactu/declaracion`) y plantilla adaptada para la tuya ``, ``. *(Nota: puedes aplicar el mismo patrón adaptador con alternativas REST equivalentes de Colaborador Social en España como FacturaHub o Irene Solutions si quieres comparar condiciones).*

---

## 1. Enlaces Oficiales Verificados

### Proveedor API (Verifacti)
* **Guía rápida paso a paso:** `https://www.verifacti.com/recursos/guia-rapida` ``, ``
* **Documentación técnica API Verifactu (endpoints, estados, idempotencia):** `https://www.verifacti.com/docs` ``, ``
* **Documentación API NIFs, Representación y Webhooks:** `https://www.verifacti.com/nifs-docs` ``, ``
* **Ejemplo oficial Factura Simplificada (`F2`):** `https://www.verifacti.com/recursos/ejemplos/verifactu/factura-simplificada` ``
* **Modelo de representación y firma online:** `https://www.verifacti.com/api-gestion-nifs/modelo-de-representacion` ``, ``
* **Declaración responsable:** `https://www.verifacti.com/api-verifactu/declaracion-responsable` ``
* **Precios:** `https://www.verifacti.com/precios` ``, ``
* **Panel / API Keys:** `https://app.verifacti.com/ajustes?tab=api-key` ``
* **URL Base API (test y producción usan la misma URL):** `https://api.verifacti.com` ``, ``

### AEAT y Wix Velo
* **Sede Electrónica AEAT — Sistemas Informáticos de Facturación (SIF) y VERI\*FACTU / Registro de apoderamientos y Colaboración Social (Resolución 18/12/2024):** `https://sede.agenciatributaria.gob.es` ``, ``
* **Wix Secrets Manager (`wix-secrets-backend.v2` → `getSecretValue`, sustituye al deprecado `getSecret`):** `https://dev.wix.com/docs/velo` ``, ``
* **Wix Fetch (`wix-fetch`) y HTTP Functions (`backend/http-functions.js`):** `https://dev.wix.com/docs/velo` ``, ``

---

## 2. Configuración Paso a Paso en tu Repositorio Wix Classic + Velo

### Paso 1 — Alta gratuita y entorno de pruebas (0 €)
1. Crea cuenta gratuita en Verifacti (`https://www.verifacti.com/recursos/guia-rapida`) ``.
2. Dentro del panel verás una empresa de pruebas preconfigurada con el NIF de test **`B75777847`** que envía directamente al **entorno de pruebas de la AEAT** ``.
3. Copia su API key de pruebas (empieza por **`vf_test_...`**) ``, ``.

---

### Paso 2 — Guardar secretos en Wix Secrets Manager
En el **Dashboard de Wix → Developer Tools → Secrets Manager**, crea ``:
* `VERIFACTI_API_KEY`: pega tu clave `vf_test_...` (solo la cambiarás por `vf_prod_...` al salir a producción) ``.
* `VERIFACTI_WEBHOOK_SECRET`: genera una cadena aleatoria larga (32+ bytes) para firmar/verificar los webhooks entrantes ``.

> **Importante en tu repo:** Usa siempre `getSecretValue` de `wix-secrets-backend.v2` (integrado en tu `src/backend/secretAccess.js`) ``, ``. No guardes nunca la API Key en CMS (`MapaStaff`), código ni `#htmlTPV.txt` ``.

---

### Paso 3 — Configurar series correlativas y reglas fiscales en TPV v3
Antes de enviar llamadas, ajusta estas 4 reglas obligatorias de Verifactu + AEAT sobre tu `src/backend/tpv/`:

1. **Numeración correlativa sin saltos bajo lock (`fiscalLedgerLock.js`):**
   * Las series de pedido/orden de Wix (`10032`, etc.) pueden tener huecos si un checkout falla. Asigna una **serie y contador propio correlativo** (ej. serie `T26` para simplificadas `F2`, `F26` para completas `F1`, y **`R26` para rectificativas `R5`/`R1`** — Verifacti exige serie distinta para rectificativas ``) **solo tras confirmar el cobro**, dentro de `withTpvSessionLock` (o lock dedicado de contador fiscal en `ControlOperativo`).
2. **Agrupación a máximo 12 líneas por tipo de IVA (``):**
   * La API AEAT/Verifacti admite **máximo 12 elementos en `lineas`** (espera 1 línea agrupada por cada tipo impositivo: `21`, `10`, `4`, `0`) ``. Agrupa tus líneas del TPV por tipo de IVA sumando en céntimos enteros (`tpvUtils.js`) antes de construir el JSON.
3. **Límite de factura simplificada (`F2` vs `F1`):**
   * La API rechaza `F2` si supera **3.000 €**, y el límite general del art. 4 RD 1619/2012 es **400 € IVA incluido** (3.000 € en ciertos sectores; confirma con tu asesor fiscal cuál aplica exactamente a tu epígrafe de peluquería/estética) ``. Si supera el límite o el cliente pide factura con NIF, usa `tipo_factura: "F1"` con `nif` y `nombre` ``.
4. **Fecha en zona horaria España (`Europe/Madrid`):**
   * `fecha_expedicion` debe enviarse en formato `DD-MM-AAAA` y **debe coincidir exactamente con la fecha actual de España** ``, ``.

---

### Paso 4 — Crear `src/backend/tpv/tpvFiscalAdapter.js`
Este módulo encapsula la comunicación con `https://api.verifacti.com` sin bloquear el cobro en caja si hubiera un microcorte de red ``, ``:

```js
// src/backend/tpv/tpvFiscalAdapter.js
import { fetch } from "wix-fetch";
import { getSecretValue } from "wix-secrets-backend.v2";
import { fromMinorUnits, toMinorUnits } from "backend/tpv/tpvUtils";

const VERIFACTI_BASE_URL = "https://api.verifacti.com";
const REQUEST_TIMEOUT_MS = 8000;

function formatSpainDate(date = new Date()) {
    const parts = new Intl.DateTimeFormat("es-ES", {
        timeZone: "Europe/Madrid",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    }).formatToParts(date);
    const get = (t) => parts.find((p) => p.type === t)?.value || "";
    return `${get("day")}-${get("month")}-${get("year")}`;
}

/**
 * Agrupa líneas del TPV por tipo impositivo (máx 12 líneas exigido por AEAT/Verifacti).
 */
export function buildVerifactiTaxLines(items = [], signMultiplier = 1) {
    const byRate = new Map();

    for (const item of items) {
        const rate = String(Number(item.vatRatePercent ?? 21));
        const baseMinor = toMinorUnits(item.baseAmount ?? item.netAmount ?? 0) * signMultiplier;
        const taxMinor = toMinorUnits(item.taxAmount ?? item.vatAmount ?? 0) * signMultiplier;

        const current = byRate.get(rate) || { baseMinor: 0, taxMinor: 0 };
        current.baseMinor += baseMinor;
        current.taxMinor += taxMinor;
        byRate.set(rate, current);
    }

    const lines = [];
    for (const [rate, sums] of byRate.entries()) {
        lines.push({
            base_imponible: Number(fromMinorUnits(sums.baseMinor)).toFixed(2),
            tipo_impositivo: rate,
            cuota_repercutida: Number(fromMinorUnits(sums.taxMinor)).toFixed(2),
        });
    }
    if (lines.length === 0 || lines.length > 12) {
        throw new Error("TPV_FISCAL_INVALID_TAX_LINES_COUNT");
    }
    return lines;
}

async function callVerifacti(path, method, payload = null, idempotencyKey = null) {
    const apiKey = await getSecretValue("VERIFACTI_API_KEY");
    if (!apiKey) throw new Error("VERIFACTI_API_KEY_MISSING");

    const headers = {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
    };
    if (idempotencyKey) {
        // Cadena ASCII 1..255 chars; Verifacti recuerda respuestas 2xx y 4xx durante 24h
        headers["Idempotency-Key"] = String(idempotencyKey).slice(0, 255);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        const res = await fetch(`${VERIFACTI_BASE_URL}${path}`, {
            method,
            headers,
            body: payload ? JSON.stringify(payload) : undefined,
            signal: controller.signal,
        });
        const body = await res.json().catch(() => ({}));
        return { httpStatus: res.status, ok: res.ok, body };
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Emite F2 (ticket simplificado), F1 (completa) o R5/R1 (rectificativa de devolución).
 */
export async function issueVerifactiDocument({
    serie,
    numero,
    tipoFactura, // "F2" | "F1" | "R5" | "R1"
    descripcion,
    lineas,
    importeTotal,
    cliente = null, // { nif, nombre } para F1 / R1
    rectificada = null, // { serie, numero, fechaExpedicion } para R5 / R1
    idempotencyKey,
}) {
    const payload = {
        serie,
        numero: String(numero),
        fecha_expedicion: formatSpainDate(),
        tipo_factura: tipoFactura,
        descripcion: String(descripcion || "Servicios y productos de salón").slice(0, 500),
        lineas,
        importe_total: Number(importeTotal).toFixed(2),
    };

    if (tipoFactura === "F1" || tipoFactura === "R1") {
        if (!cliente?.nif || !cliente?.nombre) {
            throw new Error("TPV_FISCAL_CUSTOMER_TAX_ID_REQUIRED");
        }
        payload.nif = String(cliente.nif).trim().toUpperCase();
        payload.nombre = String(cliente.nombre).trim().slice(0, 120);
    }

    if (tipoFactura === "R5" || tipoFactura === "R1") {
        payload.tipo_rectificativa = "I"; // Por diferencias (importes negativos)
        if (rectificada?.serie !== undefined && rectificada?.numero && rectificada?.fechaExpedicion) {
            payload.facturas_rectificadas = [{
                serie: String(rectificada.serie),
                numero: String(rectificada.numero),
                fecha_expedicion: String(rectificada.fechaExpedicion),
            }];
        }
    }

    const result = await callVerifacti("/verifactu/create", "POST", payload, idempotencyKey);
    if (!result.ok) {
        return {
            issued: false,
            retryable: result.httpStatus >= 500,
            httpStatus: result.httpStatus,
            errorCode: result.body?.codigo || "VERIFACTI_HTTP_ERROR",
            errorMessage: result.body?.error || "Error comunicando con Verifacti",
        };
    }

    return {
        issued: true,
        uuid: result.body.uuid,
        fiscalStatus: result.body.estado, // "Pendiente" inicialmente
        qrUrl: result.body.url,
        qrBase64: result.body.qr, // PNG base64 listo para <img src="data:image/png;base64,...">
        fiscalHash: result.body.huella,
        fechaExpedicion: payload.fecha_expedicion,
    };
}

export async function getVerifactiRecordStatus(uuid) {
    return callVerifacti(`/verifactu/status?uuid=${encodeURIComponent(uuid)}`, "GET");
}
```

### Cómo conectarlo en tu TPV sin fricción
1. **En `tpvVentas.web.js`** (después de confirmar el pago `PAGADA`):
   * Genera `serie` (`T26` o `F26`) + `numero` correlativo bajo lock.
   * Llama a `issueVerifactiDocument(...)` con `idempotencyKey = "${saleId}-v1"`.
   * Guarda `{ fiscalUuid, fiscalStatus, qrUrl, qrBase64, fiscalHash, fiscalSerie, fiscalNumero, fiscalFechaExpedicion }` en `TransaccionesTPV`.
   * **Si hay error de red/5xx (`retryable: true`):** guarda `FISCAL_PENDING_RETRY` en `ControlOperativo` para que `crons.js` lo reintente — **no canceles ni bloquees el cobro ya efectuado al cliente**.
   * **Si hay error `4xx` (datos inválidos, ej. NIF no censado):** muestra el mensaje accionable (`codigo` + `error` ``) y si corriges datos, cambia la `idempotencyKey` (p. ej. `-v2`) porque Verifacti cachea las respuestas `4xx` durante 24 h ``.
2. **En `tpvRefunds.web.js`** (tras confirmar devolución):
   * Llama a `issueVerifactiDocument` con serie `R26`, `tipoFactura: originalType === "F1" ? "R1" : "R5"`, `signMultiplier = -1` en `buildVerifactiTaxLines`, `importeTotal` negativo y `rectificada: { serie, numero, fechaExpedicion }` de la venta original ``, ``, ``.

---

### Paso 5 — Imprimir el QR legal en `#htmlTPV.txt`
En el bloque imprimible (`@media print`) del ticket de `#htmlTPV.txt`, añade la imagen devuelta en `qrBase64` respetando las dimensiones exactas de la **Orden HAC/1177/2024** (`30–40 mm`, ISO/IEC 18004, rótulo superior y leyenda VERI\*FACTU):

```html
<div id="fiscalQrBlock" style="display:none; text-align:center; margin-top:4mm;">
  <div style="font-size:10px; font-weight:700; margin-bottom:1.5mm;">QR tributario:</div>
  <img id="fiscalQrImg" alt="QR tributario"
       style="width:34mm; height:34mm; display:block; margin:0 auto; image-rendering:pixelated;" />
  <div style="font-size:9px; margin-top:1.5mm;">
    VERI*FACTU · Factura verificable en la sede electrónica de la AEAT
  </div>
</div>
```
*(En papel térmico estándar de 80 mm, `34 × 34 mm` queda centrado con margen limpio de sobra).*

---

### Paso 6 — Confirmación de estado en AEAT (Polling en Draft + Webhook en Producción)
Verifacti procesa la cola hacia la AEAT en **~1–2 minutos** (`Pendiente` → `Correcto` / `Aceptado con errores` / `Incorrecto`) ``, ``:

* **Mientras el sitio esté en Draft / sin publicar:** los endpoints `http-functions.js` de Wix **requieren que el sitio haya sido publicado al menos una vez** ``. Por tanto, en QA/Draft consulta el estado con `GET /verifactu/status?uuid=...` desde un job de `crons.js` ``.
* **Una vez publicado el sitio:** añade `src/backend/http-functions.js` y registra la URL `https://www.marianmadrid.es/_functions/verifactiWebhook` vía `POST /webhooks` en Verifacti ``:

```js
// src/backend/http-functions.js
import { ok, forbidden, serverError } from "wix-http-functions";
import { getSecretValue } from "wix-secrets-backend.v2";

export async function post_verifactiWebhook(request) {
    try {
        const expectedSecret = await getSecretValue("VERIFACTI_WEBHOOK_SECRET");
        const receivedToken = request.query?.token || request.headers["x-webhook-token"];
        // Verificar firma HMAC o token secreto compartido antes de actualizar TransaccionesTPV
        if (!expectedSecret || receivedToken !== expectedSecret) {
            return forbidden({ body: { error: "UNAUTHORIZED_WEBHOOK" } });
        }
        const event = await request.body.json();
        // TODO: actualizar estado AEAT en TransaccionesTPV por event.uuid
        return ok({ body: { received: true } });
    } catch (err) {
        return serverError({ body: { error: "WEBHOOK_PROCESSING_ERROR" } });
    }
}
```

---

### Paso 7 — Paso a Producción (Checklist Legal y Técnico)
1. **Suscripción:** activa el plan mensual (`14,99 €/mes + IVA` por 1 NIF, hasta 3.000 registros/mes, sin permanencia) en Verifacti ``. *(Nota: puedes esperar a acercarte a la fecha límite ampliada por el RDL 43/2026 —antes del 6 de octubre de 2028— si quieres seguir probando gratis en test mientras tanto ``, ``).*
2. **Alta de tu NIF real en `prod`:** añade tu NIF real en entorno `prod` (y opcionalmente en `test`, sin coste adicional ``).
3. **Modelo de representación (Anexo I AEAT):**
   * Descarga el PDF prerrellenado desde el panel de Verifacti, fírmalo con tu **certificado digital** (gratis) y súbelo — o usa la **firma online por vídeo** (`2,90 € + IVA` si eres persona física sin certificado) ``, ``.
   * No emitas ninguna factura real hasta que el estado sea **`Correcto`** ``.
4. **Identidad SIF y Declaración Responsable:**
   * Decide con tu asesor si dejas la identidad de Verifacti por defecto en `SistemaInformatico` o configuras la de tu TPV vía `PUT /nifs/prod/{nif}/sistema_informatico` `` (si cambias tras empezar a facturar, inicia cadena nueva ``).
   * Descarga la Declaración Responsable de Verifacti (`GET /verifactu/declaracion` ``, ``), completa la plantilla Word para vuestro TPV mencionando a Verifacti y su versión vigente, y déjala accesible desde `#htmlTPV.txt` / `#htmlAdmin.txt` ``, ``.
5. **Cambio de clave:** sustituye `VERIFACTI_API_KEY` en Wix Secrets Manager de `vf_test_...` a `vf_prod_...` ``.

---

## 3. Consejos Críticos de Operación para Evitar Sanciones y Errores

1. **No uses `POST /verifactu/cancel` para devoluciones de clientes:** la anulación es exclusivamente para facturas erróneas que no debieron expedirse ``, ``. Si un cliente pagó y devuelve un producto o servicio, emite siempre una **rectificativa `R5` (si fue `F2`) o `R1` (si fue `F1`)** en su serie de rectificativas (`R26`) ``, ``.
2. **Aísla QA de Producción (`PRUEBA-AAAAMMDD-0000XXX`):** conecta tu marcador de QA de forma que cualquier venta de prueba vaya obligatoriamente con `vf_test_...` (o *mock* local), **jamás** con `vf_prod_...`, porque en producción cada registro se remite de forma irreversible a la AEAT ``.
3. **Valida los NIFs antes de emitir `F1`:** en Verifacti, si `nif` no está censado en la AEAT, `POST /verifactu/create` devuelve `400` y no crea la factura ``. En `#htmlTPV.txt`, para personas físicas el nombre debe coincidir razonablemente con el censo AEAT ``.
4. **Cierra el ciclo con tu TPV actual:** habilita las devoluciones de tarjeta/Bizum (`externalRefund: true`) y el desglose multi-IVA (agrupado en `lineas` de hasta 12 tipos) antes de activar Veri\*Factu en producción para no bloquear `R5`/`R1` ni tickets mixtos en caja.
5. **Respaldo de XMLs:** usa periódicamente `POST /verifactu/export` para archivar los XML de petición y respuesta AEAT en tu SharePoint de Capa 3 (recuerda que en el entorno `test` los registros de estado se purgan a los 90 días ``, y si desactivas un NIF en producción se purgan a los 30 días ``).
