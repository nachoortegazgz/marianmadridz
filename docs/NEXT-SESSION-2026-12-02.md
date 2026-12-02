# Próxima sesión — Marian Madrid — 2026-12-02

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Baseline de cierre:** `main` = `4aaf317b49c2ef4590daaa7cfe2c63e085c29c38` (actualizado tras PR #871 y preview)  
**Handoff anterior:** [NEXT-SESSION 2026-12-01](NEXT-SESSION-2026-12-01.md) (histórico)  
**Estado de release:** **NO-GO**

## 1. Qué quedó cerrado en esta sesión

- PR #866 revisada y fusionada (`477f636`): consolidación de identidad de operador y limpieza de autorización.
- PR #865 ya integrada (`57fc696`): Playwright con autenticación Wix y smoke del editor.
- PR #867 fusionada (`50b10a6`): `ESPECIFICACIÓN TÉCNICA TPV.md` alineada con la nomenclatura real del código.
- CI post-merge en `50b10a6`:
  - Backend offline quality gates: SUCCESS (run `46907130430`).
  - Secret scanning: SUCCESS (run `46907130908`).

La especificación ya describe módulos, WebMethods, mensajes, colecciones, campos, estados y errores reales. Incluye tabla de correspondencia y marca como **NO IMPLEMENTADO** lo que aún no existe (`PAYMENT_SIMULATE`, `OTHER_PAYMENT_REGISTER`, `PRINT_RECEIPT`, reserva Bookings en ventas `SERVICIO`).

## 2. Estado de evidencia

| Nivel | Estado |
|---|---|
| `STATIC` | Verificado por lectura de código |
| `CI` | PASS en `4aaf317` |
| `PREVIEW` | **PARCIAL**: preview anónimo del sitio PASS (`https://wix.to/vxIHCBL`); `/tpv` autenticado no verificado |
| `RUNTIME` | **NO EJECUTADO** |
| `PRODUCTION` | **NO-GO** |

Un PASS de CI offline no acredita Preview, Runtime ni producción. El preview anónimo acredita que el sitio compila y sirve el código de `main`, no el bridge ni las escrituras.

## 3. Orden de inicio de la próxima sesión

1. Consultar HEAD de `main`, PRs y checks actuales. El SHA de este handoff es una fotografía.
2. Recuperar `storageState` de navegador autenticado. `CLI_API_KEY` no sustituye la sesión de navegador ni el secreto `STORAGE_STATE_B64`.
3. Ejecutar bridge-smoke autenticado en modo read-only y conservar artefactos: `iframe`, `MM_READY`, `MM_CONTEXT` con nonce válido y `CASHIER_STATE`. Correlacionar el SHA desplegado en Wix con el de GitHub.
4. Asociar manualmente los perfiles Bookings de Marian, Andrea y Alba en **Wix Bookings > Personal** (hoy `DISCONNECTED`). Verificar resolución `MEMBER` vía `MapaStaff.memberId`.
5. Solo tras 2–4, preparar E2E en ámbito aislado: apertura de sesión, venta sintética en efectivo, movimiento de caja, Ticket X, Cierre Z y devolución. Sin pagos reales, sin reutilizar la caja singleton abierta ni ledgers históricos.
6. Decidir e implementar, si procede, la creación de reserva Bookings en ventas `SERVICIO` (slot + consentimiento). Hoy no existe.
7. Decidir si se persiste histórico de Ticket X y si se crea una entidad de "otros cobros/pagos". Hoy el Ticket X es solo lectura y no se persiste; los movimientos son `ENTRADA` / `SALIDA` / `RETIRADA`.
8. Actualizar `STATE-NOW`, `RELEASE-READINESS` y este handoff con SHA, runs, evidencias y límites.

## 4. Estado que NO debe darse por completado

- Preview autenticado y Runtime Wix: sin evidencia.
- Bridge real (`MM_READY` / `MM_CONTEXT` / `CASHIER_STATE`) en Wix: no observado.
- Venta `SERVICIO` con reserva Bookings: no implementada.
- Cobro real con tarjeta/Bizum: no integrado; solo registro manual con referencia externa.
- Impresión de comprobantes y hardware: no implementados / deshabilitados (`HARDWARE_ENABLED: false`).
- Perfiles Bookings `DISCONNECTED`: bloqueo externo pendiente de acción manual.
- Rate limit por operador en WebMethods públicos: no explícito.
- Producción: **NO-GO**.

## 5. Bootstrap de caja — contrato vigente

Verificado en código (`STATIC`):

- `CASHIER_STATE` es lectura y **no** crea `CajaActual`; si no existe, devuelve `projectionStatus: "NOT_INITIALIZED"` y `canOpenSession`.
- El bootstrap es efecto explícito de `SESSION_OPEN` mediante `initializeTpvCaja` bajo lock de proyección.
- El widget no emite `CASHIER_BOOTSTRAP`; solo consume `bootstrap` de `MM_CONTEXT`.

Queda pendiente confirmar este comportamiento en Runtime, no reabrirlo como divergencia sin evidencia nueva.

## 6. Reglas de evidencia

Cada resultado debe indicar SHA, entorno, workflow/run, scope, identidad/rol, fixture, read-back y efectos externos. Separar `VERIFIED — STATIC`, `VERIFIED — CI`, `VERIFIED — PREVIEW/RUNTIME` y `VERIFIED — PRODUCTION`. No trasladar un PASS entre niveles ni entre SHAs.

En esta sesión solo hubo cambios GitHub/documentales. No se publicó Wix, no se escribieron CMS/Bookings/Orders, no se hicieron pagos, devoluciones, movimientos de caja ni cierres Z.
