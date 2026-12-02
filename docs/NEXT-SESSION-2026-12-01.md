# Próxima sesión — Marian Madrid — 2026-12-01

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Baseline auditado:** `main` = `c30fd8503f7c00d5344b58ca0f8c449653859b74`

> **Superado por:** [NEXT-SESSION 2026-12-02](NEXT-SESSION-2026-12-02.md). Se conserva como registro histórico.  
**Auditoría:** [Dossier global 2026-12-01](audits/2026-12-01-global-audit-and-handoff.md)

## Orden de inicio

1. Consultar HEAD de `main`, ramas, PR #834/#835 y checks actuales. El estado descrito en el dossier es una fotografía y puede haber cambiado.
2. Revisar el diff combinado de #834/#835. No fusionar por suposiciones: confirmar checks, cambios solapados y contrato del workflow.
3. Obtener CI completo PASS en el SHA candidato. La ejecución histórica `46673291137` quedó en 919 PASS / 4 FAIL / 100 suites; Layer 1 y Layer 2 pasaron, falló la suite `wix.preview.workflow.contract.test.mjs`.
4. Corregir la divergencia de bootstrap: inspeccionar `#htmlTPV.txt`, `tpvPageController.js`, WebMethods de caja y tests. Unificar contrato en el que `CASHIER_STATE` sea lectura y bootstrap sea explícito, idempotente y separado de apertura.
5. Recuperar storage state de navegador autenticado y localizar el HTML Component real en Preview. `CLI_API_KEY` no sustituye la sesión de navegador.
6. Ejecutar bridge-smoke/read-only y conservar artefactos. No declarar H1 PASS hasta observar frame, `MM_READY`, `MM_CONTEXT`, `CASHIER_STATE` y correlación con SHA/código efectivo.
7. Antes de escrituras E2E, verificar aislamiento de CMS y efectos Live de Wix Apps. No reutilizar caja singleton ni ledgers históricos.
8. Tras read-only, preparar venta sintética/efectivo, movimientos, Ticket X/Z, read-back y conciliación en ámbito aislado.
9. Actualizar STATE-NOW, RELEASE-READINESS y este handoff con SHA, run, evidencias y límites.

## Estado que NO debe darse por completado

- CI global: el run citado falló en cuatro contratos de workflow.
- Hito 1 Runtime: último run detallado conocido no localizó el frame y no invocó WebMethods.
- TPV E2E: efectivo integrado en código, no aceptado Runtime.
- Refund, tarjeta, impresión integrada y hardware: integración pendiente/no acreditada.
- Hito 2: reconciliación live Bookings/CitasF2 y compensaciones históricas pendientes de revalidación.
- Capa 3: transporte SharePoint no acreditado.
- Producción: NO-GO.

## Reglas de evidencia

Cada resultado debe indicar SHA, entorno, workflow/run, scope, identidad/rol, fixture, read-back y efectos externos. Separar `VERIFIED — STATIC`, `VERIFIED — CI`, `VERIFIED — PREVIEW/RUNTIME` y `VERIFIED — PRODUCTION`. No trasladar un PASS entre niveles ni entre SHAs.
