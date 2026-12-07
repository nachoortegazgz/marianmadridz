# Checklist operativa — Marian Madrid

**Estado y evidencia:** [STATE-NOW](STATE-NOW.md).  
**Secuencia:** [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md).  
**Criterios GO/NO-GO:** [RELEASE-READINESS](RELEASE-READINESS.md).

Marcar una tarea solo con SHA, run, entorno, resultado y read-back verificables. No reutilizar snapshots históricos como lectura actual.

**G0 offline completado:** push post-merge #1016 [47833968750](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47832101574), SHA `5980539...`: 121 suites / 1.094 PASS / 0 FAIL; Layer 1 541/0; Layer 2 276/0; SDK, ESLint y npm audit SUCCESS. Gitleaks [47833968551](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47832101294): SUCCESS.

## Pendientes prioritarios

- [x] **PRs revisadas hasta #1016:** #1010, #1012, #1014 y #1016 integradas; #1011, #1013, #1018 y #1019 cerradas como supersedidas/no fusionadas. Consultar GitHub para PRs posteriores.
- [x] **Documentación rectora:** AI-CONTEXT, STATE-NOW, RELEASE-READINESS, plan y checklist sincronizados en #1014; #1016 añade la intervención #416. CI offline y Gitleaks SUCCESS.
- [ ] **Smoke público (diferido por alcance offline):** no ejecutado en esta intervención. Cuando se autorice, solo crawler HTTPS read-only; sin login, credenciales, acciones de negocio ni escrituras.
- [x] **Reservas offline:** Layer 1 incluye pruebas de writers simple/dual, disponibilidad, saga, cancelación, concurrencia, idempotencia y reconciliación; 40 suites / 541 PASS / 0 FAIL. Runtime autenticado y read-back siguen pendientes.
- [x] **TPV offline:** contratos de venta, pagos nativos/offline, refund reconciliation, ledger físico, sesión, arqueo por medio, segundo conteo y Cierre Z manual; suite completa 121 / 1.093 PASS / 0 FAIL. Runtime y hardware siguen pendientes.
- [ ] Ejecutar runner TPV publicado autenticado en modo `read-only` con sesión QA privada; registrar SHA, informe, traceId y read-back. No activar modos con escrituras sin autorización explícita y comprobación de efectos externos.
- [x] **#416 offline:** core de elegibilidad/bootstrap, contrato WebMethod/UI, rate-limit, locks, atribución de operador y auditoría append-only integrados; `tpv.caja-reconciliation.core.test.mjs` 4/4 PASS. Se añade `tpv.caja-reconciliation.repository.test.mjs` con dos pruebas conductuales de persistencia/read-back/auditoría/replay y ledger gate sobre CMS mock; CI de esta rama pendiente.
- [x] **#416 read-only:** snapshot consistente CMS, singleton/ledgers y correlación Orders/Bookings V2 completados. Confirmado `CajaActual` legacy vacío, 0 movimientos, 0 transacciones y sin lock; #10033 POS/FULLY_REFUNDED y #10032 POS/PAID mixto; bookings nativos CANCELED/PAID frente a CitasF2 CONFIRMED/PENDING_LEDGER/0 €; 3 compensaciones pendientes, sin reintentos.\n- [ ] **#416 Runtime:** desde sesión autenticada en `www.marianmadrid.es/tpv`, usar solo el botón `Regularizar caja inicial` si aparece para `LEGACY_UNVERIFIED`, confirmar la modal y verificar respuesta/read-back `CANONICAL_BOOTSTRAP`, `CERRADA`, `auditPersisted=true`, sin `sessionId`. No pulsar `Abrir caja`. Las compensaciones fiscales siguen en revisión manual; no ejecutar sus writers.
- [ ] **#972:** clasificar pedidos POS históricos con evidencia Wix; no importarlos automáticamente al ledger TPV.
- [x] **SharePoint offline:** mock determinista ejecuta token flow, selección de biblioteca, creación de carpeta, upload, read-back SHA-256, conflicto 409 y fallo por checksum distinto; 3 tests PASS en push main `47832101574`.
- [ ] **SharePoint Runtime:** comprobar permiso Graph write efectivo, metadatos, read-back real y checksum contra tenant/biblioteca autorizados.
- [ ] **Fiscalidad:** validar configuración de emisor, facturación y SIF/Veri*Factu con fuentes BOE/AEAT vigentes.
- [ ] **Hardware:** probar impresora, cajón y terminal físico.
- [ ] **Aceptación:** obtener decisión explícita del propietario tras cerrar gates técnicos, operativos y fiscales.

## No ejecutar

- No ejecutar Wix CLI Preview como requisito ni como fallback.
- No ejecutar operaciones de negocio en el smoke web público.
- No ejecutar writers #416 ni reconciliar snapshots históricos sin lectura CMS actual.
- No editar/borrar ledgers ni cierres append-only.
- No marcar Runtime, conciliación, fiscalidad o hardware como PASS por CI offline, mocks o análisis estático.

**Estado global: NO-GO comercial.**
