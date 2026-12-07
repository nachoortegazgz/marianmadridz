# Plan de cierre — Marian Madrid

**Estado y evidencia vivos:** [STATE-NOW](STATE-NOW.md).  
**Criterios de aceptación:** [RELEASE-READINESS](RELEASE-READINESS.md).  
**Entrada IA:** [AI-CONTEXT](AI-CONTEXT.md).  
**Decisión:** NO-GO comercial.

Este plan sustituye planes y secuencias anteriores que exigían Wix CLI Preview. No existe un flujo paralelo de dominio para pruebas: una sola lógica de negocio, con fixtures/adaptadores únicamente para dependencias externas.

## Secuencia de cierre

### G0 — Consolidar main y gates offline
- [x] PR revisadas hasta #1028: #1028 integrada; #1024, #1026 y #1027 cerradas como supersedidas/no fusionadas. Consultar GitHub para PRs posteriores.
- [x] Código útil integrado selectivamente en main: guard de canal POS, corrección SharePoint, runner TPV publicado y retirada de Preview.
- [x] CI offline main post-merge #1028: 122 suites / 1.096 PASS / 0 FAIL en run `47835656086`; Gitleaks `47835655491` SUCCESS.
- [x] STATE-NOW, AI-CONTEXT, RELEASE-READINESS y checklist actualizados.
- Mantener la regla: cada cambio de código nuevo debe pasar los gates offline en su SHA exacto.

### G1 — Smoke web pública
- [ ] Diferido por alcance: esta intervención se limita a CI/tests offline; no se ha ejecutado smoke online.
- Ejecutar solo el crawler público HTTPS read-only en `www.marianmadrid.es` y apex allowlisted.
- Sin login, credenciales, storage state, acciones de negocio ni escrituras.
- Guardar URL, SHA, resultado y errores; no atribuir a este smoke pruebas backend.

### G2 — Reservas
- [x] Cobertura offline contractual ejecutada: writers simple/dual, disponibilidad, saga, cancelación, concurrencia, idempotencia y reconciliación.
- [x] CI Layer 1: 40 suites / 541 PASS / 0 FAIL en run `47835656086`.
- Runtime autenticado y read-back siguen siendo evidencia independiente pendiente; no usar Preview como requisito.

### G3 — TPV y caja
- [x] Cobertura offline contractual ejecutada: venta, pagos nativos/offline, devoluciones, ledger, apertura/read-back, arqueo por medio, segundo conteo, Cierre Z manual e idempotencia.
- [x] CI Layer 2: 21 suites / 278 PASS / 0 FAIL; suite completa 122 / 1.096 PASS / 0 FAIL en run `47835656086`.
- [ ] Runtime autenticado `read-only` y persistencia real siguen pendientes; esta fase no los ejecuta.
- No ejecutar `session-open` ni `e2e` sin verificar guardas externas y autorización expresa de escrituras sintéticas.
- Mantener arqueo separado por medio de pago y rectificaciones append-only.
- No importar ni compensar pedidos históricos directamente; tratar #972 y #416 por su flujo auditable.

### G4 — Reconciliación #416
- [x] Implementado `reconciliarCajaLegacy` como operación separada de SESSION_OPEN, con auth/rate-limit, locks de proyección/fiscal, singleton exacto, ledger gate, bootstrap `CERRADA`, read-back y auditoría append-only.
- [x] El evento de auditoría conserva el actor autenticado original en `legacyProjection.reconciliationActorId`; replay usa ese actor estable para mantener idempotencia.
- [x] Tests offline de elegibilidad/bootstrap y contratos de WebMethod/UI/política PASS: `tpv.caja-reconciliation.core.test.mjs` 4/4; Layer 1 40 suites / 541 PASS / 0 FAIL en run `47835656086`.
- [x] `tpv.caja-reconciliation.repository.test.mjs`: dos pruebas conductuales PASS contra CMS mock. Validan bootstrap cerrado, read-back, auditoría append-only, atribución del actor, replay idempotente, liberación del lock y ledger gate (run `47835656086`).
- [x] Snapshot CMS consistente y correlación Wix Orders/Bookings V2: CajaActual legacy PRUEBA/OPEN/ONLINE sin sesión ni actividad; 0 movimientos/0 transacciones; sin lock. #10033 POS/FULLY_REFUNDED y booking CANCELED/PAID; #10032 POS/PAID mixto y booking CANCELED/PAID; CitasF2 conserva CONFIRMED/PENDING_LEDGER/0 € para ambos. Tres compensaciones PENDING_RECOVERY/attempts=0; una refund sin IDs de origen.
- [ ] Verificar en el sitio publicado que el botón `Regularizar caja inicial` aparece para LEGACY_UNVERIFIED y refrescar snapshot justo antes de ejecutar; no inferir despliegue desde GitHub main.
- [ ] Invocar `SESSION_RECONCILE` desde el botón `Regularizar caja inicial` en sesión autenticada publicada, confirmar la modal y comprobar read-back `CANONICAL_BOOTSTRAP`, `CERRADA`, auditoría persistida y sin sessionId. No se ha invocado en Runtime; no reintentar las tres compensaciones fiscales.

### G5 — SharePoint
- [x] Contrato y transporte ejercitados offline con mock Graph determinista: OAuth token mock, biblioteca allowlist, creación de carpeta, upload, read-back SHA-256, conflicto 409 y checksum mismatch fail-closed.
- [x] Layer 2: 21 suites / 278 PASS / 0 FAIL; suite completa 122 / 1.096 PASS / 0 FAIL en run `47835656086` (main tras merge #1028).
- [ ] Verificar permiso Graph write efectivo y secretos sin exponer valores.
- [ ] Ejecutar transporte real, metadatos, read-back de bytes/metadatos y SHA-256 contra SharePoint autorizado.
- No declarar integrado por tener rutas o código de cliente.

### G6 — Fiscalidad y hardware
- [x] Tests offline de agregación/facsimile fiscal ejecutados dentro de la suite completa; esto no acredita conformidad normativa ni habilita SIF/Veri*Factu.
- Validar emisor, facturación, SIF/Veri*Factu y normativa vigente con fuentes oficiales y asesoría.
- Probar impresora, cajón y terminal físico.
- No habilitar producción comercial hasta cerrar los gates aplicables y obtener aceptación del propietario.

## Evidencia mínima por hito

Registrar SHA completo, workflow/run, entorno, caso, identidad técnica cuando aplique, request/response, `traceId`, resultado y read-back. Separar `[Ejecutado en CI/offline]`, `[Ejecutado en web pública]` y `[Ejecutado en Wix Runtime]`. Sin evidencia, mantener `[No comprobado]`.

La lista operativa corta está en [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md).
