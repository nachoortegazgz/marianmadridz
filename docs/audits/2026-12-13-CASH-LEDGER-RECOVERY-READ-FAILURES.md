# Limpieza de recuperación fiscal ante fallos de lectura DAL

Fecha: 2026-12-13  
Repositorio: `nachoortegazgz/marianmadridz`  
Base: `main` (`57c9b487f94bc8c9720e514a419f9240e1a609af`)  
Rama: `fix/cash-ledger-recovery-read-failures-20261213`

## Diagnóstico

En `src/backend/cajas.web.js` se encontraron tres lecturas de recuperación con degradación peligrosa:

1. `_queueCompensation()`: tras fallar el insert, una lectura fallida del registro de deduplicación se convertía en `null`, ocultando que el resultado de inserción era desconocido.
2. `_matchesManualTransactionReplay()`: un fallo al leer el claim de idempotencia se trataba como ausencia del claim, habilitando el fingerprint calculado desde el movimiento como si la lectura hubiese concluido.
3. `registerManualTransaction()`: tras fallar la creación del claim, errores al consultar movimiento y claim se convertían en colecciones vacías/ausencia. La ruta podía clasificar incorrectamente la transacción y además omitía verificar el fingerprint en la recuperación de duplicado.

## Corrección

- Se propagan los errores de lectura en `_matchesManualTransactionReplay()`.
- `_queueCompensation()` devuelve error explícito `COMPENSATION_RESULT_UNKNOWN` si falla la lectura de confirmación después de un insert incierto; no declara duplicado sin read-back.
- La recuperación del claim fiscal distingue: movimiento único, movimiento ambiguo, claim existente, ausencia confirmada y lectura fallida.
- Fallos de lectura o duplicidad ambigua retienen el lock y devuelven `LEDGER_RESULT_UNKNOWN` / `LEDGER_REPAIR_REQUIRED`.
- En la recuperación de movimiento existente se comprueba el fingerprint de la petición antes de aceptar idempotencia.
- La secuencia reservada se revierte tras confirmar que no existe movimiento ni claim; si el rollback falla, se retiene el lock y se requiere reparación.
- Se añade un test de contrato offline para evitar la regresión.

## Impacto

- No se cambia el esquema CMS ni el tipo de los registros `ControlOperativo` / `MovimientosCaja`.
- No se cambia la firma pública de `registerManualTransaction`, `registerBookingPayment` ni `queueFiscalRecovery`.
- No se modifica la cadena/hash fiscal, la firma externa, el QR ni la política de writers.
- No se habilitan integraciones externas, remisiones AEAT ni efectos productivos.
- El comportamiento pasa a fail-closed ante incertidumbre de lectura; puede dejar el ledger bloqueado para reparación manual, de forma intencionada y auditable.

## Verificación

- [Verificado en código] lecturas y ramas de recuperación inspeccionadas; los catches silenciosos se sustituyen por errores estructurados y estados de reparación.
- [Verificado en código] diff limitado a `cajas.web.js`, test de contrato y esta auditoría.
- [No comprobado] ejecución del test, suite offline, ESLint, CI, Wix Preview/Runtime y pruebas E2E con CMS.
- No fusionar hasta obtener CI y revisión del comportamiento de rollback bajo fixtures.
- Release permanece NO-GO.
