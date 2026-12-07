# Checklist operativa — Marian Madrid

**Estado y evidencia:** [STATE-NOW](STATE-NOW.md).  
**Secuencia:** [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md).  
**Criterios GO/NO-GO:** [RELEASE-READINESS](RELEASE-READINESS.md).

Marcar una tarea solo con SHA, run, entorno, resultado y read-back verificables. No reutilizar snapshots históricos como lectura actual.

**G0 offline completado:** push post-merge #1028 [47835656086](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47835656086), SHA `0325ce37df66700bef43bb4492a535881a78372d`: 122 suites / 1.096 PASS / 0 FAIL; Layer 1 40/541; Layer 2 21/278; SDK, ESLint y npm audit SUCCESS. Gitleaks [47835655491](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47835655491): SUCCESS.

## Pendientes prioritarios

- [x] **PRs revisadas hasta #1028:** #1028 integrada; #1024, #1026 y #1027 cerradas como supersedidas/no fusionadas. Consultar GitHub para PRs posteriores.
- [x] **Documentación rectora:** AI-CONTEXT, STATE-NOW, RELEASE-READINESS, plan y checklist sincronizados con el merge #1028 y CI main `47835656086`.
- [ ] **Smoke público (diferido por alcance offline):** no ejecutado en esta intervención. Cuando se autorice, solo crawler HTTPS read-only; sin login, credenciales, acciones de negocio ni escrituras.
- [x] **Reservas offline:** Layer 1 incluye pruebas de writers simple/dual, disponibilidad, saga, cancelación, concurrencia, idempotencia y reconciliación; 40 suites / 541 PASS / 0 FAIL. Runtime autenticado y read-back siguen pendientes.
- [x] **TPV offline:** contratos de venta, pagos nativos/offline, refund reconciliation, ledger físico, sesión, arqueo por medio, segundo conteo y Cierre Z manual; Layer 2 21 suites / 278 PASS / 0 FAIL; suite completa 122 / 1.096 PASS / 0 FAIL. Runtime y hardware siguen pendientes.
- [ ] Ejecutar runner TPV publicado autenticado en modo `read-only` con sesión QA privada; registrar SHA, informe, traceId y read-back. No activar modos con escrituras sin autorización explícita y comprobación de efectos externos.
- [x] **#416 offline:** core y contratos, más dos pruebas conductuales del writer contra CMS mock PASS en main. Cubren bootstrap CERRADA, read-back, auditoría append-only con actor y snapshot legado, replay idempotente, liberación del lock y ledger gate.
- [x] **#416 read-only:** snapshot CMS consistente y correlación Orders/Bookings V2 completados. CajaActual legacy sin sesión ni actividad; MovimientosCaja=0, TransaccionesTPV=0, sin lock fiscal. #10033 POS/FULLY_REFUNDED y #10032 POS/PAID mixto; ambos bookings CANCELED/PAID frente a CitasF2 CONFIRMED/PENDING_LEDGER/0 €. Tres compensaciones PENDING_RECOVERY/attempts=0; una refund carece de IDs de origen.
- [ ] **#416 Runtime:** verificar que en www.marianmadrid.es/tpv el botón `Regularizar caja inicial` aparece solo cuando el estado es LEGACY_UNVERIFIED; si no aparece, no forzar ni abrir caja. Ejecutar solo desde sesión autenticada Confirmar la modal y verificar `CANONICAL_BOOTSTRAP`, `CERRADA`, `auditPersisted=true`, sin sessionId y read-back. No pulsar `Abrir caja`; no reintentar compensaciones fiscales.
- [ ] **#972:** clasificar pedidos POS históricos con evidencia Wix; no importarlos automáticamente al ledger TPV.
- [x] **SharePoint offline:** mock determinista ejecuta token flow, selección de biblioteca, creación de carpeta, upload, read-back SHA-256, conflicto 409 y fallo por checksum distinto; cobertura incluida en Layer 2 del push main `47835656086`.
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
