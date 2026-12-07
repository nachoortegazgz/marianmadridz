# Checklist operativa — Marian Madrid

**Estado y evidencia:** [STATE-NOW](STATE-NOW.md).  
**Secuencia:** [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md).  
**Criterios GO/NO-GO:** [RELEASE-READINESS](RELEASE-READINESS.md).

Marcar una tarea solo con SHA, run, entorno, resultado y read-back verificables. No reutilizar snapshots históricos como lectura actual.

**G0 offline completado:** run [47824220570](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220570), SHA `55c7ca9...`: 120 suites / 1.086 PASS / 0 FAIL; Layer 1 538/0; Layer 2 296/0; SDK, ESLint y sintaxis de smoke/TPV runner/URL guard SUCCESS. Gitleaks [47824220571](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220571): SUCCESS.

## Pendientes prioritarios

- [x] **PRs de código:** no quedan PR abiertas. Única PR abierta: [#1010](https://github.com/nachoortegazgz/marianmadridz/pull/1010), documentación-only; candidatas antiguas cerradas como supersedidas/no integrables.
- [ ] **Documentación:** mantener AI-CONTEXT, STATE-NOW, RELEASE-READINESS, plan e índice sincronizados con main; retirar del árbol activo documentos supersedidos.
- [ ] **Smoke público:** verificar workflow y crawler HTTPS read-only en el dominio publicado; no login, no credenciales, no acciones de negocio ni escrituras.
- [ ] **Reservas:** completar cobertura offline contractual de reserva simple/dual, gap, cancelación, idempotencia y compensación; Runtime autenticado permanece separado.
- [ ] **TPV:** completar tests offline de venta, cobro, pagos parciales, devoluciones admitidas, ledger, Ticket X y Cierre Z manual.
- [ ] Ejecutar runner TPV publicado autenticado en modo `read-only` con sesión QA privada; registrar SHA, informe, traceId y read-back. No activar modos con escrituras sin autorización explícita y comprobación de efectos externos.
- [ ] **#416:** releer CMS actual y reconstruir orígenes antes de cualquier writer; read-back obligatorio.
- [ ] **#972:** clasificar pedidos POS históricos con evidencia Wix; no importarlos automáticamente al ledger TPV.
- [ ] **SharePoint:** comprobar permiso Graph write, transporte, metadatos, read-back y checksum.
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
