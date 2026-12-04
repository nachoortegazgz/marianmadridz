# Informe técnico — Correcciones en código y checklist de bugs pendientes

**Corte declarado:** 2026-12-04  
**HEAD de `main` declarado en el informe:** `cf5af4b`  
**Corte anterior citado en `docs/STATE-NOW.md`:** `c796a9d`  
**CI offline declarado:** 114 suites / 1017 PASS / 0 FAIL  
**Estado de evidencia:** los resultados de Git/CI/runtime de este informe proceden del informe de auditoría aportado para su incorporación. Esta actualización documental no vuelve a ejecutar ni valida esas operaciones.

> Este documento registra el corte y los hallazgos comunicados. No sustituye a los checks de GitHub Actions ni acredita Wix Preview/Runtime. Los estados de código y CI se entienden referidos al SHA indicado, no a cualquier HEAD posterior.

## 1. Resumen ejecutivo

Según la auditoría aportada, `docs/STATE-NOW.md` y `docs/TPV-REGISTROS-CHECKLIST.md` estaban desactualizados respecto de `main`: documentaban `c796a9d`, mientras que el HEAD auditado era `cf5af4b`.

1. **PR #927 abierta y bloqueada:** el último push auditado, `b09882e`, introduce un error en `src/backend/events.js`. No fusionar mientras el defecto siga presente y los checks no vuelvan a verde.
2. **Issue #164 abierta:** validación de `MessageEvent.source` en el bridge del widget de calendario.
3. **Issues abiertas adicionales:** #416, #211 y #209, dependientes de Runtime, operaciones y/o cumplimiento fiscal.
4. **CI offline de main:** el informe aportado declara 114 suites / 1017 PASS / 0 FAIL en `cf5af4b`. Esto no acredita Runtime.

## 2. Correcciones integradas en main desde c796a9d

El informe aportado identifica las PR #912–#926 como integradas entre `c796a9d` y `cf5af4b`:

| PR | Tema | Evidencia declarada |
|---:|---|---|
| #912 | Registro de merge PR #911 y CI post-merge | Verificado en código |
| #913 | TPV: autorización por rol de login y refresco de acceso | Código + CI offline |
| #914 | TPV: reparación de puente async y contexto de operador por rol | CI offline |
| #915 | Staff: omitir cruces nativos obsoletos sin bloquear directorio | CI offline |
| #916 | Widgets: defaults de add-ons, bfcache y fallback de slug | CI offline |
| #917 | Reservas: export ICS dual y error de confirmación | CI offline |
| #918 | TPV: paginación de servicios Bookings y proyecciones de ledger | CI offline |
| #919 | TPV: retener idempotencia de apertura hasta read-back verificado | CI offline |
| #920 | Crons: colecciones TPV y Z nocturno read-only | Verificado en código |
| #921 | Fiscal: issues P0 de configuración fiscal | CI offline |
| #922 | Reservas: una llamada Writer V2 elevada en lugar de retry selectivo | CI offline |
| #923 | Fiscal: seeder CONFIG_SISTEMA y restricciones del singleton | CI offline |
| #924 | TPV: preservar identidad USER vs MEMBER en permisos | CI offline |
| #925 | Reservas: evitar reconciliación falsa de pares duales cancelados | CI offline |
| #926 | Reservas: eliminar helper de duración F2 enlazada no usado/contradictorio | CI offline |

**Resultado global declarado:** `npm test` en `cf5af4b`: 114 suites / 1017 PASS / 0 FAIL. Ninguna de estas cifras acredita por sí sola ejecución en Wix Runtime.

### Aclaración PR #907/#908

Según el informe aportado, el fallo de #907/#908 correspondía a tests desactualizados que aún esperaban el corte temporal UTC-2027, retirado por la directiva del marcador explícito. Se corrigió mediante PR #909. No clasificar ese incidente como fallo de Runtime.

## 3. Hallazgo bloqueante en PR #927 — no integrado en main

**PR:** #927, abierta y no fusionada en el corte comunicado.  
**HEAD de la PR declarado:** `b09882e` (push posterior al HEAD verde citado en el cuerpo de la PR, `91a9df2`).  
**Estado de checks declarado:** `mergeable_state: unstable`; check “Backend quality gates” en failure.

### Causa raíz comunicada

En `src/backend/events.js`, función:

```js
processCompletedEcommerceRefund(orderId, refundId, refundAmount, traceId)
```

el informe indica que se referencia `bookingLineAmounts` tres veces (aprox. líneas 2784, 2826 y 2854), sin que exista como parámetro ni variable local en el ámbito de la función. El resultado comunicado es:

```
ReferenceError: bookingLineAmounts is not defined
```

La ruta afectada incluye el reembolso con error fiscal no reintentable (`MANUAL_REVIEW_REQUIRED`) y el camino de éxito (`RECORDED`) de `_markCitasRefundedByBookingIds`. Si se reproduce en la rama, puede impedir que se marquen las citas reembolsadas y dejar escapar un error no controlado.

**Decisión:** no fusionar #927 hasta corregir la variable/contrato de datos, ejecutar los tests afectados y obtener checks verdes sobre el nuevo HEAD. No trasladar a `main` las afirmaciones CORR-01 a CORR-08 de esa PR mientras no se fusione y verifique.

## 4. Checklist actualizado de bugs pendientes

- [ ] **P0 — #927: `bookingLineAmounts` no definida en `processCompletedEcommerceRefund`.** Solo en la rama de PR #927 según el informe; no afecta a `main` mientras no se fusione. Bloqueante para merge. Evidencia declarada: inspección de código + fallo CI.
- [ ] **P1 — #164: validar `MessageEvent.source`** en el bridge del widget de calendario. Abierta; corrección pendiente.
- [ ] **P0 — #416: conciliar compensaciones fiscales pendientes y singleton de caja abierto.** Abierta; requiere Runtime/datos.
- [ ] **P1 — #211: campaña E2E QA de Wix Bookings + Wix Payments + agentes externos.** Abierta; requiere Runtime autenticado.
- [ ] **P0 — #209: preparar y validar SIF propio para Veri*Factu.** Abierta; requiere análisis normativo AEAT y asesoría profesional.
- [x] **#898–#902: seis correcciones rápidas** de `docs/QUICK-FIXES-CHECKLIST.md`. El informe declara que siguen verificadas en código, sin cambios desde el corte anterior.

No se marcan CORR-01 a CORR-08 de #927 como pendientes individuales de `main`: la PR no está fusionada. Se revisarán contra el código integrado si se corrige y supera CI.

## 5. Documentación que requiere reconciliación

- `docs/STATE-NOW.md`: actualizar SHA, PRs integradas, estado de CI y pendientes cuando se confirme el HEAD vigente de `main`.
- `docs/TPV-REGISTROS-CHECKLIST.md`: incorporar PRs #912–#926 y reflejar #927 como bloqueo exclusivo de rama, además de los issues abiertos.
- Mantener la separación explícita entre **[Verificado en código]**, **[CI offline]**, **[Ejecutado en Runtime/Preview]** y **[No comprobado]**.
- No convertir métricas de CI offline en evidencia de Wix Runtime.

## 6. Pasos de auditoría declarados en el informe de origen

El informe aportado declara haber realizado:

1. `git fetch` y comparación `c796a9d..cf5af4b`.
2. Obtención de metadatos de PR #912–#926 mediante GitHub CLI/API.
3. Ejecución completa de `npm test` en `cf5af4b`.
4. Consulta del estado de PR #927 y sus check-runs para el HEAD `b09882e`.
5. Lectura del log fallido de CI.
6. Fetch de la rama #927 e inspección de `processCompletedEcommerceRefund`.

Esta incorporación documental no ha repetido esos pasos. Para el estado actual, consultar GitHub y ejecutar las verificaciones sobre el SHA candidato vigente.

## 7. Criterio de cierre

- #927: corregir la referencia no definida, añadir/ajustar pruebas de ambos caminos de reembolso y obtener CI verde en el último HEAD antes de fusionar.
- #164: validar el emisor del mensaje en el transporte realmente usado por el widget, sin confiar en propiedades no documentadas del wrapper Wix.
- #416/#211: cerrar solo con evidencia Runtime autenticada, read-back y conciliación de datos.
- #209: cerrar solo tras especificación SIF y validación normativa/documental aplicable.
- Mantener **NO-GO comercial** mientras permanezcan los bloqueos operativos, E2E y fiscales identificados en el estado del proyecto.
