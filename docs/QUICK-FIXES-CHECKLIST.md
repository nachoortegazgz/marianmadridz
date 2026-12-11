# Checklist de correcciones rápidas

**Origen:** lista de correcciones rápidas (solo código, sin dependencia de Wix Runtime, bajo riesgo) propuesta el 2026-12-03 y verificada contra `main`.
**Corte de esta verificación:** 2026-12-03, HEAD `4a72c2cc5293376d0bd761de656ff5bfea18c07d`.
**CI offline en este HEAD:** 108 suites / 984 PASS / 0 FAIL (`npm test`, verificado localmente).

## Estado

- [x] **Eliminar el wrapper `.remove()` sin guardia en `dataAccess.js`.** Corregido en `f27fc09` (PR #898, "fix(data): remove unguarded query delete wrapper"). Confirmado: ya no existe `function remove(idOrItem)` sin `expectedControlType` en el archivo.
- [x] **Cerrar issue #791 (Hito 4).** La decisión de TPV propio + datáfono externo ya estaba documentada; el issue está `closed` en GitHub.
- [x] **Exponer en la UI del TPV el fallo específico de persistencia de auditoría.** Corregido en `6fb826b` (PR #899, "fix(tpv): expose audit persistence failures"), con cobertura añadida en `tpv-ui.qa-source.test.mjs`.
- [x] **Diferenciar explícitamente el hash interno de ledger del hash/huella AEAT.** Resuelto en `d525b58` (PR #900, "refactor(tpv): distinguish ledger digest from AEAT Huella"), con contrato dedicado en `fiscal-chain-separation.contract.test.mjs`.
- [x] **Retirar persistencia de `TPV_TEST_RUN` como lógica de QA paralela.** PR #941 elimina el enum/validador de nuevas escrituras; los 13 registros CMS históricos se conservan append-only y sin mutación.
- [x] **Revisar wildcard `"*"` en el bridge del widget TPV/calendario.** Calendario corregido antes (`6ce9883`); la pieza restante (bridge de confirmación de reserva) se corrige en `4a72c2c` (PR #902, "fix(booking): restrict confirmation bridge origin"). Verificado: `#htmlTPV.txt` no contiene `postMessage` con destino `"*"`.

## Resultado

Las 6 correcciones de la lista están aplicadas y verificadas en código a fecha de este corte. Ninguna de ellas acredita por sí sola aceptación Runtime: siguen pendientes las pruebas autenticadas descritas en `RELEASE-READINESS.md` y `tests/runtime/QA-EXECUTION-MATRIX.md`.
