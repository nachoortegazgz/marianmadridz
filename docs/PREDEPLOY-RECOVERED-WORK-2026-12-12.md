# Recuperación de revisiones y paquete predespliegue — 2026-12-12

**HEAD documental de `main`:** `00f24f56be8212c29e71ccef5eb359d2445e6181`. **Último merge funcional de correcciones TPV:** PR #1140, `bd3553a645e472efe12b000611de5472a323765b`. **Último merge documental TPV:** PR #1143, `7fad82e1eab902262a45b218f750dfe7f8a76b2f`.
**Estado:** código preparado para validación offline; **NO-GO** para sincronización/publicación Wix, operaciones económicas y pruebas de escritura Runtime.
**Alcance:** operativo TPV/Bookings/SharePoint. Veri*Factu, SIF, QR y PR fiscales quedan fuera.

## 1. Baseline y correcciones ya integradas

PR #1140 fusionó las correcciones funcionales (`bd3553a645e472efe12b000611de5472a323765b`). PR #1143 añadió dos precisiones documentales y se fusionó en `7fad82e1eab902262a45b218f750dfe7f8a76b2f`. #1142 quedó cerrada como duplicada/sustituida. Los commits posteriores hasta `00f24f56...` son de documentación/contratos y no cambian la lógica de negocio.

Correcciones verificadas en el diff de #1143:
- `docs/STATE-NOW.md`: corrección de un SHA histórico de estado.
- `docs/TPV-UNIFIED-FLOW.md`: precisión sobre la cadena de autenticación de TPV.
- Las correcciones funcionales de identidad TPV, roles nativos, Cierre Z y regresión fiscal ya habían entrado en #1140; no deben duplicarse.

En el código actual:
- TPV WebMethods autentican en servidor mediante `getTpvIdentityContext()`, directamente o a través de `getTpvOperatorContext()` / `resolveTpvContext()`, exigiendo token Wix activo `USER` o `MEMBER`.
- La visibilidad de la página TPV sigue siendo configuración nativa Wix con `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; no añadir RBAC secundario por `MapaStaff`, staff o siteId.
- `registrarEventoEconomico()` rechaza `CIERRE_Z` con `Z_CLOSING_REQUIRES_CANONICAL_WRITER`. El writer Ticket Z v3 escribe mediante `tpvCierres.web.js` / `insertTpvEvent()` en `MovimientosCaja`; `HistoricoCierresZ` es el histórico legacy, no el writer de Ticket Z v3.
- Existe regresión en `src/backend/tests/eventLog.transaction-id.required.test.mjs` que comprueba el rechazo y que el writer fiscal no inserta en `MovimientosCaja` ni `HistoricoCierresZ`.

## 2. Deuda de integración: writer de pagos online

**[Verificado en código]** Hay dos contratos/writers sobre la misma colección física `MovimientosCaja`; no son dos colecciones:
1. Writer legacy de reservas/fiscal: `src/backend/cajas.web.js`, `registerBookingPayment()` → `registerManualTransaction()`. Usa secuencia y hash fiscal legacy, `acquireFiscalLedgerLock()` y proyección `CajaActual`. El lector legacy `_getLastMovement()` excluye `recordSource=TPV_LEDGER_SOURCE`.
2. Writer TPV v3: `src/backend/tpv/tpvRepository.js`. Filtra `recordSource=TPV_LEDGER_SOURCE`, genera su secuencia/hash/idempotencia y usa su lock. El Ticket Z v3 usa este writer.

La recuperación de compensaciones en `src/backend/crons.js` todavía importa `registerBookingPayment()` para `FISCAL_LEDGER`. El método legacy `registerManualTransaction` declara `Permissions.SiteMember`, llama a `requireCajero()` y valida configuración fiscal. No está acreditado que sea un writer apto para invocación automática de servidor ni que resuelva todas las composiciones de reservas online.

**No migrar mediante bypass.** La migración requiere un contrato interno de servidor autorizado, identidad de sistema trazable, idempotencia por `bookingId/orderId/transactionId`, lock y secuencia coherentes, equivalencia fiscal, recuperación de fallo parcial y read-back. No implementar ni ejecutar la recuperación de #416 mientras no se resuelvan la evidencia fuente y el alcance fiscal.

## 3. Revisiones interrumpidas / abiertas

| Prioridad | Referencia | Trabajo no completado | Límite |
|---|---|---|---|
| P0 | Issue #416 | Tres compensaciones `FISCAL_LEDGER/PENDING_RECOVERY` y estado/singleton `CajaActual` pendientes de reconciliación | No reintentar, no marcar completadas, no crear ledger ni caja |
| P1 | Issue #211 | E2E Bookings + Wix Payments + eventos externos; sandbox/proveedor y notificaciones aisladas sin acreditar | No checkout ni cobros/refunds reales |
| P1 | Issue #164 | Handshake calendario `MessageEvent.source` en navegador real | No relajar allowlist ni aceptar `*` |
| P1 | Issue #972 | Clasificar pedidos históricos #10001, #10017, #10030, #10031 y #10034; resolver discrepancia de #10001 | Solo lectura; no importar ni modificar Orders/Payments |
| P1 | Deuda writer online | Migración del writer legacy al contrato de servidor adecuado | No reutilizar TPV v3 ni omitir controles fiscales |
| P1 | Capa 3 | ACL QA, upload/read-back, hash e idempotencia SharePoint | La biblioteca fiscal actual no es zona de ensayo |

PR documentales que no deben fusionarse desde sus bases antiguas sin rebase/revisión:
- #1141: rama basada en `9aad282...`; sustituir su estado e índice desde el HEAD actual.
- #1144: rama basada en `bd3553a...`; su distinción de writers se incorpora aquí.
- #1145: rama basada en `bd3553a...`; consolidación documental incompleta respecto al merge #1143.
No fusionar estas ramas obsoletas sin rebase y comparación de diff.

Fiscal/Veri*Factu, QR y SIF permanecen fuera del lote operativo y no se alteran.

## 4. Pruebas offline predespliegue

El workflow `.github/workflows/backend-offline-quality.yml` define la secuencia canónica. En el checkout exacto del SHA candidato:

```bash
npm ci --ignore-scripts --include=dev --no-audit --no-fund
npm run test:layer1
npm run test:layer2
npm test
npm run verify:wix-ecom-cart-v2
npm run verify:wix-ecom-order-transactions
npm run verify:wix-tpv-native-sdk
npm run lint
```

El workflow añade validación de package/lockfile, sintaxis de runners, compatibilidad de dependencias y Gitleaks. No mezclar resultados de SHAs distintos.

**Evidencia observada para #1143 / merge funcional `7fad82e...`:**
- Backend quality gates: SUCCESS, run [48897804720](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48897804720).
- Gitleaks full-history scan: SUCCESS, run [48897804719](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48897804719).

Estas ejecuciones acreditan CI offline del SHA; no acreditan Runtime Wix ni despliegue.

## 5. Preparación y límites de Runtime

1. Confirmar que el sitio Wix y el entorno de destino son los previstos y que el SHA aprobado está sincronizado. GitHub merge no publica Velo.
2. Mantener el smoke público en HTTPS anónimo y read-only.
3. Preview autenticado únicamente mediante el workflow manual permitido, read-only y con storage state privado. No ejecutar `wix preview`, `wix publish` ni el controlador PTY retirado.
4. No habilitar escrituras para este paquete. No ejecutar ventas, reservas, checkout, pagos, devoluciones, Cierre Z, jobs de compensación, reconciliaciones ni envíos a SharePoint.
5. La política de flags de notificaciones no demuestra por sí sola que todas las automatizaciones Wix estén aisladas. La eficacia real debe comprobarse en un entorno QA aprobado antes de cualquier prueba de escritura.

## 6. Criterio de salida

- **Offline:** SUCCESS en el SHA candidato, con todos los gates y artefactos del mismo run.
- **Runtime:** pendiente hasta disponer de ejecución Wix verificable, entorno correcto y read-back.
- **Datos/operaciones:** #416 y #972 permanecen abiertos; no se modifica CMS para despejarlos.
- **Release:** NO-GO hasta resolver bloqueos P0, demostrar sincronización Wix y completar las pruebas de aceptación aplicables.

## 7. Etiquetas de certeza

- `[Verificado en código]`: fuente inspeccionada en el SHA indicado.
- `[Ejecutado en CI/offline]`: run y SHA identificados.
- `[Ejecutado en Wix Runtime]`: ejecución real con evidencia de request/response y read-back.
- `[No comprobado]`: sin evidencia suficiente; no se declara PASS.
