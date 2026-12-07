# Estado actual — Marian Madrid

**Corte:** 2026-12-07  
**Repositorio:** `nachoortegazgz/marianmadridz` · **Rama base:** `main`  
**HEAD main:** `8806d0e394e42757923159a8f7b64637a8734ed1`  
**Candidata:** [PR #999](https://github.com/nachoortegazgz/marianmadridz/pull/999) · rama `fix/release-candidate-current-main-20261207` · HEAD `9b08505414a5dbcc0fb2b80d5740b2aa9c3ec841`  
**Release:** **NO-GO comercial**.

## 1. Política vigente

- Wix CLI Preview y su workflow se han retirado. No ejecutar `wix preview`, `wix publish` ni el controlador PTY.
- Los pull requests ejecutan exclusivamente gates offline. `npm audit` online se omite en eventos PR.
- El smoke del dominio publicado es read-only, no usa sesión autenticada y no tiene trigger `pull_request`.
- El smoke publicado no equivale a E2E autenticado, persistencia CMS ni aceptación funcional de TPV/Bookings.
- Runbook vigente: [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md).

## 2. CI y verificación

### Baseline offline verde

[Ejecutado en GitHub Actions] Run [47812807958](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47812807958), código SHA `a0041d892af1f7b6e2b15b76d43998d8d0f1447b`:
- Layer 1: 40 suites / 538 PASS / 0 FAIL.
- Layer 2: 18 suites / 295 PASS / 0 FAIL.
- Suite completa: 120 suites / 1.084 PASS / 0 FAIL.
- SDK Cart V2, Order Transactions y TPV: SUCCESS.
- ESLint: SUCCESS.
[Ejecutado en GitHub Actions] Secret scanning [run 47812807905](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47812807905): SUCCESS.

### Candidata actual #999

La candidata añade, después del SHA probado:
- Revalidación de `currentOrder.channelInfo.type` en el cron antes de reproducir una compensación `EVENT_LOG_ORDER`; solo se admite canal nativo `WEB`.
- Regresión `CRON-FISCAL-RECOVERY-05`: un payload histórico que afirme WEB no puede provocar replay si Wix devuelve POS; no se crean movimientos, asientos ni proyecciones.
- Eliminación del workflow Wix CLI Preview y del controlador PTY obsoleto; eliminación del self-test PTY de CI.
- Contrato Z actualizado para verificar que el workflow Preview retirado no existe.
- Runbook público read-only y alineación de documentación activa.

[Ejecutado en GitHub Actions] El run [47816273385](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47816273385) falló en `tpv.z-close-session.regression.test.mjs`, porque el test aún leía el workflow Preview eliminado. Se corrigió el contrato para comprobar su ausencia. **No hay todavía una ejecución nueva sobre el HEAD actual #999.** No atribuir PASS al guard POS ni al test nuevo hasta obtener salida literal.

## 3. PRs y ramas

- [#999](https://github.com/nachoortegazgz/marianmadridz/pull/999): candidata actual, 24 archivos; mergeable según metadatos GitHub. No fusionar hasta CI offline verde del código actual y revisión del P0 #416.
- [#994](https://github.com/nachoortegazgz/marianmadridz/pull/994): candidata antigua basada en main anterior; incluye referencia al workflow Preview retirado. Sustituida por #999.
- #995 cerrada como duplicada de SharePoint; sus cambios se reconstruyeron en #999.
- #997 y #998 cerradas como ramas de validación temporales.
- #979, #982 y #983 permanecen Draft; bases/documentación antiguas o diff inseguro, no fusionar.

## 4. Cambios incluidos en #999

- Crawler publicado HTTPS read-only con allowlist apex/www, sin credenciales, storage state ni rutas operativas.
- Workflow de Runtime publicado sin trigger PR.
- SharePoint: creación de cada segmento permitido y `@microsoft.graph.conflictBehavior=fail` en query URL.
- Cron fiscal: revalidación del canal nativo Wix antes de recuperación automática.
- Tests contractuales para SharePoint, URL, retirada de Preview, Cierre Z manual y canal POS.
- Eliminación del controlador PTY de Preview y su self-test.
- Documentación de estado, checklist, plan de hitos, release readiness, política QA, índices y runbook actualizado.

## 5. G1 — snapshot read-only y P0 #416

[Ejecutado en Wix Data/eCommerce/Bookings, solo lectura] Se consultaron 13 colecciones nativas, Orders, Transactions y Bookings Reader V2. No se modificó ningún registro.

El titular confirmó #10032/#10033 como QA sintético en la auditoría 2026-11-23. Wix devuelve `demo=false`, canal POS, métodos `Cash` / `Other Payment Method` y `providerTransactionId=null`; eso no acredita settlement externo.

- #10032: PAID 92,45 EUR, sin refund, composición mixta (dos productos + un servicio Bookings); recuperación `UNSUPPORTED_ORDER_COMPOSITION` / MANUAL.
- #10033: FULLY_REFUNDED 18,15 EUR; refund Wix `SUCCEEDED`; recuperación espera ledger original.
- Ambos bookings: CANCELED / PAID; espejos CitasF2: CONFIRMED / PENDING_LEDGER / 0 EUR.
- Tres compensaciones ControlOperativo permanecen PENDING_RECOVERY, attempts 0.
- MovimientosCaja y TransaccionesTPV vacías; ledger productivo ausente; CajaActual singleton PRUEBA/OPEN con 0 importes.

#416 sigue abierto como bloqueo de integridad QA: resolver disposición auditable de las tres compensaciones y reconciliar Booking V2/CitasF2. No ejecutar replay, ledger fiscal, movimientos, devoluciones ni cierre Z. Evidencia en [issue #416](https://github.com/nachoortegazgz/marianmadridz/issues/416).

## 6. Otros gates

- **Bookings/TPV:** contratos offline existentes; E2E en sitio publicado y read-back pendientes.
- **SharePoint:** corrección de rutas en candidata; grant Graph write, clasificación/metadatos, upload y checksum pendientes.
- **Fiscal/SIF/Veri*Factu:** no aceptado ni habilitado.
- **Hardware:** impresora, cajón y terminal físico no comprobados.
- **GitHub ↔ Wix:** el SHA de GitHub no demuestra que el código esté instalado/guardado en Wix Editor ni que el sitio publicado lo ejecute.

## 7. Siguiente secuencia

1. Ejecutar de nuevo la batería offline completa sobre #999: `npm ci`, Layer 1, Layer 2, `npm test`, tres verificadores SDK y ESLint.
2. Corregir cualquier fallo con diff completo y repetir la suite afectada y la completa.
3. Resolver #416 mediante disposición auditable QA y reconciliación canónica, sin escritores fiscales productivos.
4. Completar Bookings/TPV y SharePoint con tests offline y después Runtime publicado controlado.
5. Completar fiscalidad y hardware en gates separados.

## 8. Certeza

- `[Verificado en código]`: inspección directa del SHA indicado.
- `[Ejecutado en GitHub Actions]`: log y SHA exactos.
- `[Ejecutado en Wix]`: llamada real, alcance y resultado descritos; las consultas de esta intervención fueron solo lectura.
- `[No comprobado]`: no existe evidencia suficiente.

No inventar APIs, rutas, colecciones, cifras ni ejecuciones. No declarar GO comercial por CI offline.
