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
4. **P1 — Bomba temporal `< 2027` en `initializeWidgetAfterHandshake` y botón simulador en el panel real de cobro:**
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
Se eliminan las lógicas paralelas entre pruebas y vida real. El mismo código que se ejecuta durante el simulacro gestiona la operativa cotidiana tras el lanzamiento. La única frontera que separa registros de ensayo de actividad comercial real es la **fecha de operación** (`< 2027-01-01` = periodo de pruebas; `>= 2027-01-01` = operativa real).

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


