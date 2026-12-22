# Informe de triage PR 1514–1526 y secuencia RAW

**Base comparada:** `main` `1a1d5529a7892f74db63815b33ff9a5ed266eb0a`.  
**Método:** lista de archivos cambiados de cada PR y patches reales de los PRs RAW. No se infiere el alcance desde el título.

## 1. Corrección de identificación de PRs 1522–1526

| PR | Archivos reales | Contenido verificado | Solapamiento |
|---|---|---|---|
| #1522 | `tpvVentas.web.js`, `rawTpvTimestamp.js`, tests RAW TPV/Booking | Retira dispatch RAW de venta TPV; conserva persistencia nativa de venta y ledger. | Comparte `tpvVentas.web.js` con #1525 y `rawSourceDomainSchemas.contract.test.mjs` con #1523. |
| #1523 | `tpvCierres.web.js`, tests RAW cash/labor y schema | Retira dispatch RAW del cierre Z; conserva Ticket Z, ledger, auditoría e idempotencia. | Comparte `rawSourceDomainSchemas.contract.test.mjs` con #1522. |
| #1525 | `cajas.web.js`, `crons.js`, `reservas.web.js`, `tpvVentas.web.js`, tests P0 | Consistencia fuerte en lecturas, elimina opciones DAL ignoradas, separa paymentIntent por línea y conserva el rate-limit anónimo compartido hasta disponer de identidad por cliente fiable. **No es una retirada RAW de cajas.** | Comparte `tpvVentas.web.js` con #1522. |
| #1526 | `#html2.txt`, `#htmlAdmin.txt`, `#htmlTPV.txt`, test widgets | Corrige dirección, oculta developer panel, elimina listener duplicado y texto de rol hardcodeado. **No es una retirada RAW de bookings.** | Sin solapamiento de archivos con #1522–#1525. |

La búsqueda de PRs abiertos confirma esos títulos y patches en GitHub. No hay, entre #1522–#1526, un PR que retire el productor RAW de Bookings.

## 2. Conflictos y orden de integración

Conflictos reales de archivo:
- #1522 ↔ #1523: ambos editan `src/backend/tests/rawSourceDomainSchemas.contract.test.mjs`. #1522 elimina el productor TPV de la matriz; #1523 elimina el productor cash. Requiere rebase/edición conjunta del array y ejecución del test.
- #1522 ↔ #1525: ambos editan `src/backend/tpv/tpvVentas.web.js`. #1522 elimina imports y dispatch RAW; #1525 modifica consistencia y pagos. #1525 debe rebasarse sobre #1522 para conservar ambas modificaciones.
- #1523 ↔ #1525: no comparten archivos según los diffs listados.
- #1526: independiente de esos cuatro diffs.

Orden solicitado y técnicamente viable, con rebase obligatorio:
1. #1522 — retirar sidecar RAW de ventas.
2. #1523 — retirar sidecar RAW de cierre Z y resolver edición concurrente del test de schemas.
3. #1525 — reaplicar cambios de consistencia/pagos sobre el resultado de #1522.
4. #1526 — integrar correcciones de widgets.

No fusionar los HEAD actuales a ciegas: primero rebase y CI sobre cada nuevo HEAD; no se ha ejecutado E2E Wix aquí y no se usa como requisito para CI/offline de código puro.

## 3. RAW que permanece después de #1522 y #1523

Los dos PRs eliminan únicamente dos call sites. Permanecen consumidores y módulos compartidos:
- Productores/call sites: `bookingSaga.js`, `exports/rawBookingLifecycle.js`, `exports/rawSourceEcomProducers.js`, `horario.web.js`.
- Dispatcher y envelope: `exports/rawSourceDispatch.js`, `rawSource/rawEnvelope.js`.
- Transporte/almacenamiento: `exports/rawSourceWriter.js`, `rawSourceWriterCore.js`, `rawSourceOutbox.js`, `rawSharePointRouting.js`, `sharePointGraph.js`.
- Recuperación: `exports/rawSourceRecovery.js`, `rawSourceRecoveryLock.js`, `rawSourceRecoveryAdmin.web.js`, `exportService.web.js`.
- Exposición/operación: `http-functions.js::get_rawSourceReconcile`, `crons.js::recoverRawSourceOutboxJob`, `jobs.config::recoverRawSourceOutboxJob`.
- Contratos/políticas: `internalConfig.js` (ID de colección), `dataAccessPolicy.js`, schemas y tests RAW.

Por tanto, el cierre de #1522/#1523 no equivale a retirar RAW. El siguiente PR de retirada debe empezar por los productores vivos y después borrar el dispatcher/writer/recovery/cron/endpoint/colección solo tras demostrar cero consumidores.

## 4. Valor de PRs 1514–1521 frente a main

| PR | Archivos | Valor aislado / decisión de triage |
|---|---|---|
| #1514 | `docs/MVP-SAFE-ECOSYSTEM-ATOMIC-ROADMAP-2026-12-22.md` | Documento de hoja de ruta. No cambia runtime. Conservar solo si se mantiene subordinado a SSOT vigente; revisar enlaces y duplicación antes de integrar. |
| #1515 | `README.md`, `docs/AI-CONTEXT.md`, `docs/INDEX.md`, `docs/STATE-NOW.md` | Navegación y precedencia Wix-first. Solapa documentalmente con #1524 en AI-CONTEXT/STATE-NOW; integrar una única versión reconciliada. |
| #1516 | siete documentos de arquitectura/operaciones | Reconciliación de guías con Wix-first. No cambia código. Revisar cada archivo contra documentos canónicos actuales y retirar instrucciones obsoletas sin duplicar #1518. |
| #1517 | 15 documentos RAW/PA históricos + test routing | Archiva diseños RAW/PA. Solapa en `powerAutomateRoutingDesign.contract.test.mjs` con #1519. Mantener el contrato de test coherente con el contenido archivado. |
| #1518 | contratos operativos, quick reference, traceability, mapping matrix, PA docs | Alinea guías y backlog. Solo documental/tests; revisar solapamiento semántico con #1516 antes de integrar. |
| #1519 | seis documentos PA, schemas/manifest y dos tests | Archiva especificaciones PA-01..05. Solapa con #1517 en `powerAutomateRoutingDesign.contract.test.mjs`; resolver una sola vez. |
| #1520 | arquitectura Wix-M365 | Aporta restricciones Wix/event delivery y Velo packages. Mantener solo con referencias oficiales vigentes y sin repetir la arquitectura principal. |
| #1521 | registro JSON 1.230 campos + test contractual | Añade linaje estático; útil como inventario, no prueba de ejecución, valores no nulos o aprobación legal. Mantener esos límites visibles. |

**No se afirma que estas PRs estén integradas ni que sus HEADs hayan sido rebasados.** La lista de archivos confirma el alcance, no la equivalencia semántica final de cada archivo frente al main actual. Antes de cerrar #1514–#1521, obtener diff actualizado contra main y checks del HEAD final; #1515/#1524 y #1517/#1519 son pares que no deben fusionarse independientemente sin reconciliación.

## 5. Conclusión

- El orden #1522 → #1523 → #1525 → #1526 es válido solo tras rebase y resolución de los dos conflictos indicados.
- RAW de Bookings, E-commerce y Laboral permanece conectado; no existe todavía un PR de retirada Bookings entre #1522–#1526.
- #1525 es consistencia/pagos/catálogo; #1526 es widgets. No atribuirles un alcance RAW que sus diffs no contienen.


## Addendum final — resultado de los PRs 1522–1526 (2026-12-22)

- #1522 → #1546 MERGED: sidecar RAW de ventas retirado; se conserva TransaccionesTPV y ledger nativo.
- #1526 → #1553 MERGED: dirección Zaragoza, panel developer oculto, listener duplicado y etiqueta fija eliminados. Se integró antes de #1523 por ser independiente.
- #1523 → #1547 MERGED: sidecar RAW del cierre Z retirado; Ticket Z v3, persistencia de cierre, conciliación y auditoría nativa permanecen.
- #1525 → #1549 MERGED: strong consistency, `paymentIntentId: ${idempotencyKey}:${index}`, writes sin tercer argumento ignorado y conserva el bucket anónimo compartido como fail-closed.

Orden real de merge: #1522 → #1526 → #1523 → #1525. No fue el orden solicitado, pero #1526 no compartía archivos con los otros cambios y CI PASS en su HEAD final.

Los módulos RAW compartidos no se borraron: permanecen consumidores Bookings, E-commerce y Laboral. La retirada global requiere primero retirar esos productores y demostrar cero call sites para dispatcher, writer/outbox, recovery, cron, endpoint y políticas.
