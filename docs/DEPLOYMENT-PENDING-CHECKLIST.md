# Checklist operativa — Marian Madrid

**Estado y evidencia:** [STATE-NOW](STATE-NOW.md).  
**Secuencia:** [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md).  
**Criterios GO/NO-GO:** [RELEASE-READINESS](RELEASE-READINESS.md).

Marcar una tarea solo con SHA, run, entorno, resultado y read-back verificables. No reutilizar snapshots históricos como lectura actual.

**G0 offline completado:** push post-merge #1012 [47828192214](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47828192214), SHA `d62f458...`: 121 suites / 1.089 PASS / 0 FAIL; Layer 1 538/0; Layer 2 303/0; SDK, ESLint y npm audit SUCCESS. Gitleaks [47828192259](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47828192259): SUCCESS.

## Pendientes prioritarios

- [x] **PRs de código revisadas hasta #1012:** #1010 y #1012 integradas con checks SUCCESS; #1011 cerrada como supersedida. Consultar GitHub para PRs documentales posteriores.
- [x] **Documentación rectora:** AI-CONTEXT, STATE-NOW, RELEASE-READINESS, plan y checklist sincronizados en #1010; push de main con CI offline y Gitleaks SUCCESS.
- [ ] **Smoke público (diferido por alcance offline):** no ejecutado en esta intervención. Cuando se autorice, solo crawler HTTPS read-only; sin login, credenciales, acciones de negocio ni escrituras.
- [x] **Reservas offline:** Layer 1 incluye pruebas de writers simple/dual, disponibilidad, saga, cancelación, concurrencia, idempotencia y reconciliación; 40 suites / 538 PASS / 0 FAIL. Runtime autenticado y read-back siguen pendientes.
- [x] **TPV offline:** contratos de venta, pagos nativos/offline, refund reconciliation, ledger físico, sesión, arqueo por medio, segundo conteo y Cierre Z manual; Layer 2 20 suites / 303 PASS / 0 FAIL. Runtime y hardware siguen pendientes.
- [ ] Ejecutar runner TPV publicado autenticado en modo `read-only` con sesión QA privada; registrar SHA, informe, traceId y read-back. No activar modos con escrituras sin autorización explícita y comprobación de efectos externos.
- [ ] **#416:** releer CMS actual y reconstruir orígenes antes de cualquier writer; read-back obligatorio.
- [ ] **#972:** clasificar pedidos POS históricos con evidencia Wix; no importarlos automáticamente al ledger TPV.
- [x] **SharePoint offline:** mock determinista ejecuta token flow, selección de biblioteca, creación de carpeta, upload, read-back SHA-256, conflicto 409 y fallo por checksum distinto; 3 tests PASS en push main `47828192214`.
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
