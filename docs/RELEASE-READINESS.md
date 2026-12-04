## Revalidación vigente — 2026-12-04, post-merge PR #934

Este addendum prevalece sobre los cortes anteriores.

- **HEAD funcional de main antes de esta actualización documental:** `da07b8f84066d4f3deef3ddf7c545254eb66d7ba`.
- **Actualización documental:** PR #935, solo este documento y `STATE-NOW.md`; no modifica código funcional.
- **CI post-merge:** Backend offline quality gates SUCCESS (run `47383029979`); Secret scanning SUCCESS (run `47383029910`).
- **Backend:** 119 suites / 1.060 PASS / 0 FAIL; Layer 1 40/524; Layer 2 18/292.
- **Wix SDK contracts:** Cart V2, Order Transactions, Wix Data bulkPatch y TPV SDK SUCCESS.
- **ESLint:** `npm run lint` SUCCESS.
- **PR #934:** MERGED; corrección de los fallos de CI de #933 y endurecimiento del reconciliador `CajaActual`.
- **PR abiertas:** 0. Issues abiertas: #416 P0, #209 P0, #211 P1 y #164 P1.
- **Wix Runtime / Preview autenticado:** [No comprobado]. El workflow de PR valida sintaxis y contratos estáticos; el E2E autenticado requiere ejecución manual con credenciales y sitio QA confirmado.
- **Wix CLI / SHA desplegado:** [No comprobado]. No se ha acreditado sincronización del HEAD GitHub con Editor/Published.
- **CMS:** sin mutaciones en esta intervención; el último snapshot read-only previo sigue siendo histórico, no una lectura viva nueva.
- **Veredicto:** **NO-GO comercial**. Los gates offline están verdes; no se acredita el MVP funcional, la aceptación Runtime, la conciliación productiva ni la habilitación fiscal.

No confundir el CI verde con ejecución local: no se completó un clone local ni se ejecutaron localmente `npm test` o ESLint. No se ejecutó Wix Preview/Published E2E ni Wix CLI.

---

## Revalidación de estado — 2026-12-04, main 85d3b628

Este addendum prevalece sobre la cabecera de corte anterior y los estados de PR históricos de este documento.

- main verificado: 85d3b6283cc14370a4f1f87a0c4e0c2d3d7049c7.
- CI del SHA: Backend offline quality gates SUCCESS (run 47338930799); secret scanning SUCCESS (run 47338930755).
- Log literal de suite: 116 suites / 1.028 PASS / 0 FAIL; Layer 1 40/504; Layer 2 18/292.
- Wix SDK checks y ESLint SUCCESS en el job de backend.
- PR abiertas: 0 al corte; issues P0/P1 #416, #209, #211 y #164 continúan abiertas.
- Wix Runtime autenticado: [No comprobado]. El éxito offline no cierra aceptación funcional.
- Decisión global: NO-GO comercial. El MVP de código tiene gates offline verdes; no se acredita MVP funcional, fiscal ni despliegue Wix.

La intervención documental actual no cambia código, CMS ni Wix Runtime. Consultar el plan maestro para el orden de lotes y Prompts 0–5. Antes de ejecutar writers o crons en el sitio QA, obtener snapshot read-only actual y trazar el origen de cada registro.

---

## Consolidación vigente 2026-12-04 — post-merge

**HEAD main al abrir PR #930:** `517615e178287001b883a63448f08d174cf31908` (docs-only PR #929) · **Baseline funcional:** `fa4d457c384e8f617865badce6260cf911c4cd7d` · PR #927 MERGED.  
**CI offline:** 116 suites / 1.028 PASS / 0 FAIL; Layer 1 40/504; Layer 2 18/292; Wix SDK, ESLint y secret scanning SUCCESS.  
**Runtime:** no acreditado; los pasos autenticados del workflow de PR quedaron SKIPPED.  
**Operaciones:** #416 sigue P0; 3 compensaciones pendientes, 2 proyecciones CitasF2 pendientes y CajaActual legacy no canónica.  
**Fiscal:** #209 sigue P0; MapaStaff no contiene el singleton recordType=CONFIG_SISTEMA (ID esperado CONFIG_SISTEMA_FISCAL); el esquema fiscal sigue incompleto.  
**E2E:** #211 pendiente; #164 tiene guard de source/origin en código, falta navegador real.  
**Veredicto:** MVP de código integrado; MVP funcional no aceptado; NO-GO comercial.

Plan de cierre y checklist detallada: [MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md).

---

# Release readiness — Marian Madrid

**Corte:** 2026-12-04 · **Estado global: NO-GO comercial.**  
La evidencia vigente de GitHub/CI se registra en [STATE-NOW](STATE-NOW.md). La política QA es [QA-TESTING-POLICY](QA-TESTING-POLICY.md). No duplicar aquí históricos de ejecuciones.

## Estado de aceptación por capa

| Capa / dominio | Estado actual | Evidencia necesaria para cerrar |
|---|---|---|
| Capa 0 — seguridad, validación, DAL, errores, persistencia | Código y contratos actualizados; CI del SHA 85d3b628 SUCCESS; Runtime no acreditado | CI completo del HEAD y validación de WebMethods reales |
| Capa 1 — Bookings V2 simples/duales | Implementación en repo; aceptación Runtime actual no acreditada | Crear/confirmar/cancelar/reprogramar ambas fases con gap, locks, compensación y read-back |
| Capa 2 — TPV/caja | Código actualizado; Runtime E2E no acreditado. `CajaActual` está OPEN sin `sessionId`, por lo que puede bloquear apertura v3 | Reconciliar proyección huérfana por writer/lock canónico; apertura, venta, pago, movimientos, devoluciones, X/Z, read-back y conciliación |
| Capa 3 — auditoría/exportación | Parcial; transporte externo no acreditado | Exportación completa, custodia SharePoint, permisos y evidencia |
| Fiscal/SIF/Veri*Factu | No habilitado: no existe `CONFIG_SISTEMA_FISCAL`; fail-closed conservado. Pago operativo Bookings y estado fiscal ya son campos separados en código | Revisión normativa vigente, configuración/proveedor SIF, recuperación de compensaciones y pruebas oficiales |
| Wix deployment/sync | No comprobado; el sitio está publicado, pero no se ha acreditado qué SHA de código está instalado | Acreditar SHA/fingerprint desplegado y correspondencia con Editor/Published |

## Lectura viva adicional — 2026-12-04

Lectura solo de Wix CMS y Orders, sin escrituras: 2 filas `CitasF2` siguen `PENDING_LEDGER` y ambas tienen `totalAmount=0`; sus pedidos muestran una línea Bookings de 18,15 € (uno PAID, otro FULLY_REFUNDED). El código actualizado separa el pago operativo del estado fiscal y reconcilia el importe de la línea Bookings; el cron aún no se ha ejecutado. Hay 3 compensaciones `PENDING_RECOVERY`, falta `CONFIG_SISTEMA_FISCAL`, y `TransaccionesTPV`/`MovimientosCaja` están vacías. `CajaActual` contiene una proyección `PRUEBA/OPEN` sin `sessionId`; requiere reconciliación canónica antes de abrir una sesión TPV v3. Detalle y cifras: [STATE-NOW](STATE-NOW.md).

## Gates obligatorios

1. **Seguridad TPV:** WebMethods con `Permissions.SiteMember`; visibilidad de la página TPV configurada en Wix para cualquier rol asignado. No duplicar RBAC por rol en HTML/backend. Wix no propaga los roles de visibilidad de página a WebMethods: cualquier miembro autenticado puede invocar directamente esos métodos. Verificar y aceptar expresamente este límite. Mantener origen permitido + nonce y controles de dominio.
2. **Integridad:** importes exactos, secuencias, locks, idempotencia, recuperación y errores accionables con `traceId`.
3. **Datos:** escritores canónicos; sin inserciones directas que salten DAL/hooks; ledgers y cierres append-only.
4. **QA:** marcador `PRUEBA-AAAAMMDD-0000XXX` como único clasificador; misma lógica de dominio para QA y producción; `testRunId` y `traceId` para trazabilidad.
5. **Efectos externos:** sin cargos reales, remisiones AEAT ni comunicaciones a terceros en QA; automatizaciones y destinatarios auditados.
6. **Bookings:** consistencia entre Wix Bookings V2 y proyecciones propias; reservas duales y compensación idempotente.
7. **TPV:** pedido no equivale a pago; el estado PAID/REFUNDED de Wix se persiste en la proyección operativa, mientras `meta.fiscalLedgerStatus` refleja por separado RECORDED/PENDING_RECOVERY/MANUAL_REVIEW_REQUIRED. Ledger, caja, devolución y cierre deben conciliar.
8. **Despliegue:** identificar commit/fingerprint realmente instalado en Wix.
9. **Evidencia:** cada PASS incluye SHA, entorno, caso, identidad/rol, resultado, read-back y logs seguros.
10. **Autorización:** GO productivo requiere aprobación expresa del propietario.

## Interpretación de resultados

- CI, lint, mocks y tests offline prueban contratos en su capa; no prueban Wix Runtime.
- Preview/Runtime autenticado prueba el comportamiento del flujo ejecutado; no acredita por sí solo cumplimiento fiscal ni operación comercial completa.
- HTTP público o lectura de Site Context no prueba sincronización del código.
- Un pedido Wix creado no prueba pago recibido; un pago registrado no prueba conciliación física de caja.
- Cualquier discrepancia de caja, venta pendiente o estado incierto debe preservarse y resolverse por el flujo de recuperación, nunca editando ledgers.

## Orden de ejecución recomendado

1. Analizar y clasificar cada punto del [Gemini audit tracker](GEMINI-AUDIT-TRACKER.md).
2. Corregir únicamente hallazgos reproducidos o brechas confirmadas, actualizando tests y documentación.
3. Ejecutar reconciliación cron de CitasF2 pendientes y resolver `CajaActual OPEN/sessionId=null` por el writer canónico.
4. Validar ciclo TPV completo en Wix Runtime con datos marcados.
5. Validar reservas simples y duales con gap.
6. Validar conciliación, devoluciones, exportaciones, automatizaciones y Capa 3.
7. Revisar SIF/Veri*Factu con fuentes BOE/AEAT y preparar habilitación productiva separada.
8. Obtener aprobación del propietario y verificar despliegue final.

**GO solo cuando** todos los gates aplicables estén demostrados en el entorno correcto, sin extrapolar PASS entre capas.
