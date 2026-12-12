# Recuperación de revisiones y paquete predespliegue — 2026-12-12

**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD base de main:** `e01a0050a11b67a527f40b6f20f5ff383cd88380`  
**Alcance:** preparación de regresión operativa, TPV, Bookings y seguridad.  
**Release:** **NO-GO**. No se ha sincronizado/publicado este SHA en Wix.

## 1. Baseline actual

El HEAD actual incluye el merge de PR #1180 (limpieza de workflows y auditoría de ramas). El documento `STATE-NOW.md` todavía identifica `1313d832...`; debe actualizarse al HEAD `e01a0050...` para no presentar un baseline anterior como vigente.

**CI observado en el HEAD e01a0050:**
- Backend quality gates: SUCCESS, run [48911960691](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48911960691).
- Suite completa: 146 suites, 1.284 PASS, 0 FAIL, según log del job Backend.
- Layer 1, Layer 2, npm audit, tres verificadores SDK y ESLint: SUCCESS en el mismo job.
- Gitleaks: SUCCESS, run [48911960871](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48911960871).
- El workflow de Preview TPV run [48912024619](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48912024619) terminó FAIL antes de iniciar Playwright: falta el secreto privado `WIX_TPV_STORAGE_STATE_JSON`. Es bloqueo de configuración de sesión, no evidencia de fallo funcional TPV.
- Booking sandbox run [48912214109](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48912214109): el job de ejecución de reservas fue omitido correctamente porque no se aprobaron explícitamente las escrituras sintéticas y el aislamiento de notificaciones. No es un E2E ejecutado.

## 2. Correcciones interrumpidas ya recuperadas e integradas

| Área | Estado verificado | Referencia |
|---|---|---|
| F1 / exposición / F2 | Duración nativa F1 corregida en 23 servicios Wix Draft; read-back 94/94; validación fail-closed en código | PR #1157 |
| Nota de cita | El writer Bookings V2 no envía `internalBusinessNote`; `appointmentNote` permanece en writer intent y metadatos F1/F2 de `CitasF2` | `bookingSaga.js`, test `booking.elevated-writer.contract.test.mjs` |
| TPV identidad | Token Wix activo USER/MEMBER y roles nativos de acceso TPV; sin RBAC paralelo | PR #1140 |
| Ticket Z | Writer v3 en `MovimientosCaja`; eventLog rechaza el writer fiscal incorrecto para `CIERRE_Z` | PR #1140 y regresiones TPV |
| Preflight fiscal | Validación SIF precede upsert auxiliar de `MapaStaff` | PR #1165 |
| Writer fiscal TPV | Gate fail-closed independiente para AEAT TPV v3 | PR #1163 |
| Capa 3 | `EXTERNAL_INTEGRATION_READ_ONLY=true` bloquea preparación/entrega Graph-SharePoint antes de efectos laterales | PR #1158 |
| Runner offline | Ejecutor común, listas Layer 1/2 sin solapamiento y suite completa preservada | PR #1166 y #1170 |
| Inventario páginas | Retirado únicamente stub confirmado huérfano; páginas nativas Bookings conservadas | PR #1172 y #1176 |
| Workflows CI | Triggers de ramas inexistentes retirados y paths AEAT push/PR alineados | PR #1177–#1179 |

No reimplementar estas correcciones. Las PR #1155, #1159 y #1164 quedaron cerradas por supersesión; la corrección válida de duraciones está en #1157. #1142, #1144, #1145, #1148, #1151 y #1153 fueron ramas/documentos obsoletos sustituidos por cambios posteriores. No fusionar sus diffs.

## 3. Revisiones aún abiertas

### P0 — Issue #416: caja y compensaciones
Tres filas `FISCAL_LEDGER/PENDING_RECOVERY` permanecen sin resolución demostrada. La evidencia histórica correlaciona pedidos #10032/#10033, refund y webhooks, pero no existe ledger fuente correlacionado suficiente. La lectura posterior encontró además discrepancia en la presencia de `CajaActual`/ `MovimientosCaja`.

**No reintentar, no marcar COMPLETED, no crear ledger, no reconstruir CajaActual, no cerrar caja y no modificar pedidos/refunds.** Requiere reconciliación de eventos fuente y evidencia QA/real, con trazabilidad append-only si procede.

### P1 — Issue #211: Bookings + Payments E2E
Fixtures offline existen; no acreditan proveedor sandbox, webhook Runtime, checkout, persistencia E2E ni agentes externos. Workflow de lectura de disponibilidad está preparado. El workflow de escritura sandbox requiere dos aprobaciones explícitas y no se ejecutó en run #48912214109.

### P1 — Issue #164: calendario / widget bridge
La allowlist y la comprobación `event.source === window.parent` ya existen en `#html1.txt`; el contrato offline pasa. Falta prueba de navegador real/Wix Preview, incluido iframe hermano del mismo origin confiable. No relajar allowlist ni aceptar wildcard.

### P1 — Issue #972: pedidos históricos Wix
Clasificar #10017, #10030, #10031 y #10034 con evidencia del propietario. #10001 mantiene discrepancia entre transacción Wix Payments APPROVED y `order.paymentStatus=NOT_PAID`. No importar, actualizar estados ni crear movimientos/asientos por inferencia.

### P0 fiscal — Issue #209 (fuera de este paquete operativo)
Veri*Factu/SIF continúa pendiente de requisitos, identidad de emisor, configuración, certificado/presentador, builders, pruebas AEAT y anticipo de reservas. No modificar en este lote; no habilitar escritores ni remisiones.

### Writer legacy de reservas
`cajas.web.js::registerBookingPayment()` y TPV v3 escriben en la misma colección física `MovimientosCaja`, con contratos distintos. La migración requiere resolver pagos sin sesión física, identidad de sistema, idempotencia `bookingId/orderId`, secuencia/lock, equivalencia fiscal, recuperación y read-back. No migrar por bypass ni cambiar el writer en este lote.

## 4. Bloqueos de Runtime y aislamiento

- El workflow TPV read-only falló porque no existe `WIX_TPV_STORAGE_STATE_JSON` configurado en GitHub Actions. Debe provisionarse una sesión QA privada válida por el titular; nunca commitear el JSON.
- El workflow Bookings sandbox no ejecutó escrituras: faltaron las dos aprobaciones humanas. No activar hasta comprobar aislamiento efectivo de notificaciones/automatizaciones.
- El parámetro `?rc=test-site` no demuestra por sí solo aislamiento de datos. Wix Preview sandbox de CMS puede estar desactivado; apps nativas pueden seguir usando datos Live y Test Sites/Release Candidates pueden compartir colecciones con la versión publicada.
- La auditoría estática identificó 15 jobs programados con efectos de escritura/negocio/mantenimiento. No certificar el ecosistema conectado como globalmente read-only. No desactivar ni reconfigurar jobs en este lote.
- El smoke público histórico devolvió HTTP 404; no hay causa confirmada ni evidencia de que el SHA de GitHub esté sincronizado en Wix.

## 5. Paquete de pruebas offline

El workflow canónico `.github/workflows/backend-offline-quality.yml` es la fuente de verdad. En el SHA candidato:

```bash
npm ci --ignore-scripts --include=dev --no-audit --no-fund
npm run test:layer1
npm run test:layer2
npm test
npm run verify:wix-ecom-cart-v2
npm run verify:wix-ecom-order-transactions
npm run verify:wix-tpv-native-sdk
npm run lint
```

La CI actual del HEAD base ya completó estos gates: 146 suites / 1.284 PASS / 0 FAIL, validadores SDK y ESLint SUCCESS. La rama de esta PR añade un contrato de regresión para que `appointmentNote` permanezca en metadatos F1/F2 aunque no se envíe `internalBusinessNote` al writer nativo. Su validación debe ejecutarse en CI sobre el HEAD de PR.

## 6. Secuencia predespliegue

1. Fusionar únicamente tras CI verde de esta PR y revisar diff exacto.
2. Fijar SHA aprobado y acreditar sincronización del mismo código con Wix Draft/entorno designado.
3. Ejecutar smoke público GET-only y Preview TPV autenticado read-only tras provisionar sesión QA privada.
4. Ejecutar Booking Preview read-only availability; no crear reservas en esta fase.
5. Validar en navegador el bridge de calendario y el render/estado TPV.
6. No ejecutar checkout, cobros, refunds, reservas persistentes, cierres Z, cron, compensaciones ni SharePoint writes hasta que el aislamiento real y las autorizaciones específicas estén acreditados.
7. Resolver #416 y #972 con evidencia fuente; resolver la migración del writer online mediante diseño aprobado.
8. Mantener Veri*Factu/SIF y #209 fuera del MVP operativo hasta reapertura explícita del alcance fiscal.

## 7. Dictamen

**Código offline:** base actual verde; nueva regresión contractual pendiente de CI de PR.  
**Wix Runtime:** incompleto; TPV no llegó a navegador por falta de storage state.  
**Datos y operaciones:** P0 #416 abierto; no mutar.  
**Despliegue:** **NO-GO**. Este paquete prepara pruebas; no declara E2E, sincronización Wix ni publicación.
