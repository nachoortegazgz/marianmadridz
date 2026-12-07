# Plan de cierre — Marian Madrid

**Estado y evidencia vivos:** [STATE-NOW](STATE-NOW.md).  
**Criterios de aceptación:** [RELEASE-READINESS](RELEASE-READINESS.md).  
**Entrada IA:** [AI-CONTEXT](AI-CONTEXT.md).  
**Decisión:** NO-GO comercial.

Este plan sustituye planes y secuencias anteriores que exigían Wix CLI Preview. No existe un flujo paralelo de dominio para pruebas: una sola lógica de negocio, con fixtures/adaptadores únicamente para dependencias externas.

## Secuencia de cierre

### G0 — Consolidar main y gates offline
- [x] Candidatas antiguas revisadas; no quedan PR abiertas. La PR documental #1010 se integró en main mediante merge `251d711`. Cierres de otras PR no equivalen a merges.
- [x] Código útil integrado selectivamente en main: guard de canal POS, corrección SharePoint, runner TPV publicado y retirada de Preview.
- [x] CI offline y sintaxis de los tres runners: 120 suites / 1.086 PASS / 0 FAIL en run 47824220570; Gitleaks SUCCESS en 47824220571.
- [x] STATE-NOW, AI-CONTEXT, RELEASE-READINESS y checklist actualizados.
- Mantener la regla: cada cambio de código nuevo debe pasar los gates offline en su SHA exacto.

### G1 — Smoke web pública
- Ejecutar solo el crawler público HTTPS read-only en `www.marianmadrid.es` y apex allowlisted.
- Sin login, credenciales, storage state, acciones de negocio ni escrituras.
- Guardar URL, SHA, resultado y errores; no atribuir a este smoke pruebas backend.

### G2 — Reservas
- Ejecutar pruebas offline contractuales de reservas simples/duales, gap, idempotencia, compensación y calendario.
- Runtime autenticado y read-back siguen siendo una evidencia independiente pendiente; no usar Preview como requisito.

### G3 — TPV y caja
- Ejecutar primero `PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK` en modo `read-only` sobre el sitio publicado, con storage state QA privado.
- No ejecutar `session-open` ni `e2e` hasta verificar las guardas externas y autorizar explícitamente las escrituras sintéticas.
- Verificar contratos de venta, pagos parciales, ledger, devoluciones admitidas, Ticket X y Cierre Z manual.
- Mantener arqueo separado por medio de pago y rectificaciones append-only.
- No importar ni compensar pedidos históricos directamente; tratar #972 y #416 por su flujo auditable.

### G4 — Reconciliación #416
- Obtener snapshot CMS actual de solo lectura.
- Correlacionar cada compensación/proyección con su evento, pedido y reserva de origen.
- Diseñar writer canónico idempotente y read-back; ejecutar solo después de comprobar origen y precondiciones.

### G5 — SharePoint
- Verificar permiso Graph write efectivo y secretos sin exponer valores.
- Ejecutar transporte permitido, metadatos, read-back de bytes/metadatos y SHA-256.
- No declarar integrado por tener rutas o código de cliente.

### G6 — Fiscalidad y hardware
- Validar emisor, facturación, SIF/Veri*Factu y normativa vigente con fuentes oficiales y asesoría.
- Probar impresora, cajón y terminal físico.
- No habilitar producción comercial hasta cerrar los gates aplicables y obtener aceptación del propietario.

## Evidencia mínima por hito

Registrar SHA completo, workflow/run, entorno, caso, identidad técnica cuando aplique, request/response, `traceId`, resultado y read-back. Separar `[Ejecutado en CI/offline]`, `[Ejecutado en web pública]` y `[Ejecutado en Wix Runtime]`. Sin evidencia, mantener `[No comprobado]`.

La lista operativa corta está en [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md).
