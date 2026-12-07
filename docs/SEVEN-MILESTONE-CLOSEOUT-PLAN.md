# Plan de cierre — Marian Madrid

**Estado y evidencia vivos:** [STATE-NOW](STATE-NOW.md).  
**Criterios de aceptación:** [RELEASE-READINESS](RELEASE-READINESS.md).  
**Entrada IA:** [AI-CONTEXT](AI-CONTEXT.md).  
**Decisión:** NO-GO comercial.

Este plan sustituye planes y secuencias anteriores que exigían Wix CLI Preview. No existe un flujo paralelo de dominio para pruebas: una sola lógica de negocio, con fixtures/adaptadores únicamente para dependencias externas.

## Secuencia de cierre

### G0 — Consolidar main y gates offline
- [x] PR revisadas hasta #1016: #1010, #1012, #1014 y #1016 integradas; #1011, #1013, #1018 y #1019 cerradas como supersedidas/no fusionadas. Consultar GitHub para PRs posteriores.
- [x] Código útil integrado selectivamente en main: guard de canal POS, corrección SharePoint, runner TPV publicado y retirada de Preview.
- [x] CI offline y sintaxis de runners: 121 suites / 1.094 PASS / 0 FAIL en run `47833968750`; Gitleaks `47833968551` SUCCESS.
- [x] STATE-NOW, AI-CONTEXT, RELEASE-READINESS y checklist actualizados.
- Mantener la regla: cada cambio de código nuevo debe pasar los gates offline en su SHA exacto.

### G1 — Smoke web pública
- [ ] Diferido por alcance: esta intervención se limita a CI/tests offline; no se ha ejecutado smoke online.
- Ejecutar solo el crawler público HTTPS read-only en `www.marianmadrid.es` y apex allowlisted.
- Sin login, credenciales, storage state, acciones de negocio ni escrituras.
- Guardar URL, SHA, resultado y errores; no atribuir a este smoke pruebas backend.

### G2 — Reservas
- [x] Cobertura offline contractual ejecutada: writers simple/dual, disponibilidad, saga, cancelación, concurrencia, idempotencia y reconciliación.
- [x] CI Layer 1: 40 suites / 541 PASS / 0 FAIL en run `47832101574`.
- Runtime autenticado y read-back siguen siendo evidencia independiente pendiente; no usar Preview como requisito.

### G3 — TPV y caja
- [x] Cobertura offline contractual ejecutada: venta, pagos nativos/offline, devoluciones, ledger, apertura/read-back, arqueo por medio, segundo conteo, Cierre Z manual e idempotencia.
- [x] CI Layer 2: 20 suites / 276 PASS / 0 FAIL; suite completa 121 / 1.093 PASS / 0 FAIL en run `47832101574`.
- [ ] Runtime autenticado `read-only` y persistencia real siguen pendientes; esta fase no los ejecuta.
- No ejecutar `session-open` ni `e2e` sin verificar guardas externas y autorización expresa de escrituras sintéticas.
- Mantener arqueo separado por medio de pago y rectificaciones append-only.
- No importar ni compensar pedidos históricos directamente; tratar #972 y #416 por su flujo auditable.

### G4 — Reconciliación #416
- [x] Implementado `reconciliarCajaLegacy` como operación separada de SESSION_OPEN, con auth/rate-limit, locks de proyección/fiscal, singleton exacto, ledger gate, bootstrap `CERRADA`, read-back y auditoría append-only.
- [x] El evento de auditoría conserva el actor autenticado original en `legacyProjection.reconciliationActorId`; replay usa ese actor estable para mantener idempotencia.
- [x] Tests offline de elegibilidad/bootstrap y contratos de WebMethod/UI/política PASS: `tpv.caja-reconciliation.core.test.mjs` 4/4; Layer 1 40 suites / 541 PASS / 0 FAIL en run `47832101574`.
- [ ] Ejecutar CI de `tpv.caja-reconciliation.repository.test.mjs`: dos pruebas conductuales contra CMS mock cubren persistencia/read-back/auditoría/actor/replay y ledger gate.
- [x] Snapshot CMS consistente read-only y correlación nativa Wix Orders/Bookings V2. `CajaActual` legacy vacío; 0 movimientos/0 transacciones; sin lock. #10033 POS/FULLY_REFUNDED; #10032 POS/PAID mixto; ambos bookings CANCELED/PAID vs CitasF2 CONFIRMED/PENDING_LEDGER/0 €. Tres compensaciones PENDING_RECOVERY; una refund carece de IDs de origen.
- [ ] Invocar `SESSION_RECONCILE` solo desde sesión autenticada del sitio publicado, mediante `Regularizar caja inicial` y su confirmación. Verificar read-back `CANONICAL_BOOTSTRAP`, `CERRADA`, `auditPersisted=true`, sin `sessionId`. No se ha invocado en Runtime. No reintentar las tres compensaciones fiscales.

### G5 — SharePoint
- [x] Contrato y transporte ejercitados offline con mock Graph determinista: OAuth token mock, biblioteca allowlist, creación de carpeta, upload, read-back SHA-256, conflicto 409 y checksum mismatch fail-closed.
- [x] Layer 2: 20 suites / 275 PASS / 0 FAIL; suite completa 121 / 1.093 PASS / 0 FAIL en run `47832101574` (main tras merge #1016).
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
