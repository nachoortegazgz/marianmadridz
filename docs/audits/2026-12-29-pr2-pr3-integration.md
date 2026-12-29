# Integración PR2/PR3 — TPV, lectores y exportaciones

**Fecha:** 2026-12-29 · **Repositorio:** `nachoortegazgz/marianmadridz` · **Rama final:** `main` · **HEAD documentado:** `aded1a04170e674bd324caa369934fb51612c9c0`.

## Lotes integrados

| Lote | PR | Head probado | Backend CI | Wix guards | Squash en main |
|---|---:|---|---:|---:|---|
| PR2 | #2154 | `87ec28b723f4414a71fe44d5fa9cf91dc8ee588e` | 52463666585 SUCCESS | 52463666492 SUCCESS | `c1d81a3e504ad80341993c62c7b8563d7958fc84` |
| PR3 | #2157 | `7be6937042259af9f2f2d80b3edd796fa325ebcc` | 52463985476 SUCCESS | 52463985513 SUCCESS | `aded1a04170e674bd324caa369934fb51612c9c0` |

## PR2 — Bizum y cierres Z

- `CajaActual.bizumAmount` recibe importes BIZUM de forma independiente.
- SharePoint domain `closures` usa `MovimientosCaja` y filtra simultáneamente `movementType=TPV_TICKET_Z` y `payloadFiscal.logicalCollection=TPV_LOGICAL_TICKET_Z`.
- Se retiró la rama inalcanzable de inserción en `HistoricoCierresZ`; el histórico permanece de solo lectura.
- `readMovementField` preserva null fiscal explícito cuando `taxValuesNotApplicable=true`; TPV export y SharePoint sync consumen el lector común y se cubren los alias físicos declarados NIF/IRPF.
- Test añadido: `MOVIMIENTOS-READ-01` en `src/backend/tests/data.hooks.test.mjs`.

## PR3 — trazas y CSV

- `readExecutionTraces` amplía su límite a 100 páginas de 100 registros (10.000 máximo); `cleanupSyntheticExecutionTraces` mantiene su límite independiente de 20 páginas. Si el DAL indica más páginas, cada operación falla cerrado en su propio límite.
- El CSV del Libro Registro de Facturas Expedidas se conecta a `FISCAL_BOOK_CSV` en la página de administración y `FISCAL_BOOK_EXPORT` en el bridge TPV. El generador sigue siendo `getLibroRegistroFacturasExpedidasCsv` en `fiscalAggregator.web.js`.
- Se añadió prueba contractual de que el lector conserva el límite de páginas y los errores fail-closed.

## Seguridad y alcance

- No se modificaron `#htmlTPV.txt` ni `#htmlAdmin.txt`.
- No se activaron pagos, capturas, notificaciones, automatizaciones, jobs, SharePoint writers, remisiones AEAT ni producción fiscal.
- No se cambiaron secretos, ACL, roles ni configuración del tenant.
- AEAT permanece en `TEST_EXTERNAL`, con `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y producción bloqueada. SharePoint sync continúa deshabilitado.

## Evidencia y límites

**[CI offline]** Ambos workflows requeridos fueron SUCCESS para el head SHA exacto de cada PR. Esto demuestra la suite y guards ejecutados por esos workflows; no demuestra Runtime Wix ni estado del tenant.

**[No comprobado]** No se ejecutaron Wix Runtime, Test Site, E2E autenticado, persistencia/read-back real, conciliación TPV, aceptación fiscal, Graph ni sincronización de HTML en Editor clásico. RELEASE continúa NO-GO.

**Post-merge:** los primeros workflows de push para el SHA final de main (runs 52464195320 y 52464195344) fueron cancelados; se pidió reejecución de jobs. No afirmar CI post-merge verde hasta comprobar sus conclusiones.


## Corrección posterior — PR #2162

La auditoría inicial usó el valor lógico genérico `CIERRE` en la descripción del filtro. La inspección del ledger físico confirmó que el valor persistido de `MovimientosCaja.movementType` para el cierre es `TPV_TICKET_Z`. PR #2162 corrigió el filtro y las fixtures contractuales para exigir `movementType=TPV_TICKET_Z` y `payloadFiscal.logicalCollection=TPV_LOGICAL_TICKET_Z`. Head probado `faae80aee0d174154f1312b2fade9e6a18214c6f`; Backend run 52465219954 SUCCESS; Wix platform guards run 52465219938 SUCCESS; squash `a88502ba765b48c37c55c794fa00cac7f3218acc`.
