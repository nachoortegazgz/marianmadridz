# Auditoría Capa 0 — conciliación y endurecimiento — 2026-11-28

## Estado y alcance

Estado de Capa 0: **EN EJECUCIÓN**. Esta auditoría registra las correcciones integradas en PR #662–#667 y #670, junto con deuda pendiente. La PR #670 está integrada en `main` mediante squash commit `5a1c84e34c2112de1a3f4874ca0eb070bbf4845b`.

Se revisó código, consumidores y pruebas disponibles en GitHub. No se ejecutó Wix Local Editor, Wix Runtime, Preview E2E ni producción. No se modificaron CMS, datos, secretos, pagos ni configuración del sitio.

## Hallazgos corregidos

| ID | Área | Corrección | Evidencia |
|---|---|---|---|
| C0-01 | Fingerprints TPV | Serialización canónica estricta; rechaza estructuras no representables, ciclos, arrays dispersos, fechas inválidas, getters y objetos no planos. | PR #662; `tpv.utils.serialization.test.mjs`. |
| C0-02 | Cierre fiscal / DAL | Errores de Wix Data ya no se interpretan como cierre inexistente; ausencia solo para el código de item inexistente reconocido. | PR #663; `operational-writers.fail-closed.contract.test.mjs`. |
| C0-03 | Configuración | Timeouts, cachés, TTL y paginación fiscal centralizados en `SDK_CONFIG`, con límites STAFF/SERVICES diferenciados. | PR #664; `sdk-config.consumers.contract.test.mjs`. |
| C0-04 | Criptografía | SHA-256/HMAC rechazan entrada vacía; genesis hash explícito conservado. | PR #665; `security.rateLimiter.test.mjs`. |
| C0-05 | Booking type | No se inventa SIMPLE cuando falta `bookingType`; nuevas inserciones lo exigen y se conserva compatibilidad acotada de actualizaciones legacy. | PR #666; `booking-type.normalization.test.mjs`. |
| C0-06 | Identidad económica | `registrarEventoEconomico()` exige `transactionId` y lo usa para dedupe/recuperación; sin IDs sustitutos por secuencia/traceId. | PR #667; `eventLog.transaction-id.required.test.mjs`. |
| C0-07 | DAL paging y operadores | Límites/offsets inválidos rechazados; offset 0 permitido; eliminada heurística `contains`; `hasSome`/`hasAll` explícitos. | PR #670; `dataAccess.query-validation.test.mjs`. |
| C0-08 | Identidad laboral | `resourceId` y `memberId` deben ser GUID válidos en RegistrosHorariosStaff. | PR #670; `validation.shared.helpers.test.mjs`. |
| C0-09 | Errores públicos | Mensajes de objetos no string no producen `[object Object]`; fallback genérico seguro. | PR #670; `responseUtils.contract.test.mjs`. |
| C0-10 | Logging | Redacción recursiva de secretos, tokens, credenciales URL, emails, PII y stacks; pruebas de fuga añadidas. | PR #670; `logger.sanitize.contract.test.mjs`. |
| C0-11 | Paridad frontend/backend | Eliminado `PAYMENT_METHOD.OTRO` del espejo público; paridad con enum backend probada. | PR #670; `config.public-parity.contract.test.mjs`. |

## CI — evidencia del HEAD de PR #670

- Layer 1: 29 suites / 384 tests; 0 fallos.
- Layer 2: 16 suites / 250 tests; 0 fallos.
- Suite completa: 88 suites / 794 tests; 0 fallos.
- Wix eCommerce Cart SDK: PASS.
- Wix eCommerce Transactions SDK: PASS.
- Wix TPV SDK: PASS.
- ESLint: PASS.
- Gitleaks full-history scan: PASS.
- npm audit: paso completado correctamente.
- Workflow backend quality gates: run `46081642075`, job `140781735934`, conclusión success.
- Secret scanning: run `46081642097`, conclusión success.

No se atribuye a estos resultados capacidad de probar Wix Runtime o datos reales.

## Conciliación de bugs

El inventario BUG-001 a BUG-020 queda registrado en `2026-11-28-capa0-bug-reconciliation.md`. Hallazgos descartados o ya corregidos no deben reabrirse sin evidencia nueva. Se preservan aliases históricos y contratos existentes cuando no hay prueba de que estén muertos.

## Deuda pendiente y plan técnico

1. **Secretos:** `secretAccess.js` convierte cualquier fallo del proveedor en `""`. La documentación Velo `getSecretValue()` indica elevación y uso backend, pero no define errores personalizados. No se puede asumir qué código distingue ausencia de indisponibilidad. Inspeccionar todos los consumidores (`securityEngine.js`, `events.js`, `horario.web.js`, `cajas.web.js`) y diseñar propagación de error técnico seguro con fail-closed; no exponer el secreto ni mensajes brutos.
2. **Staff:** `_fetchStaffByResourceId` captura errores y retorna null; `_fetchAllStaff` retorna []; `getSiteMemberIdByContactId` retorna cadena vacía. Revisar contratos de consumidores en `security.web.js`, `security.js`, `horario.web.js`, `cajas.web.js`, `reservas.web.js`, `citasManager.web.js`. Separar NOT_FOUND de indisponibilidad sin debilitar autorización. La API documenta cursor paging con `staffMembers` y `pagingMetadata.cursors.next`.
3. **DAL ausencia/contrato:** `getItem()` retorna null ante colección/ID vacío. `queryReferencedItems()` retorna [] para respuesta no reconocida. Inventariar consumidores y SDK response contract antes de cambiar.
4. **Dinero:** `toFiniteNumber` conserva fallback y `_readPositiveAmount` conserva 0 como adaptador legacy. Corrección: `_roundMoney` ya lanza `TypeError` con `code=INVALID_MONEY_AMOUNT`; no devuelve cero ante un importe inválido. Sus defectos residuales (precisión coaccionada/clamp silencioso, notación numérica string no restringida y EPSILON sin garantía) se corrigen en la revisión 2026-12-13. El retorno sigue en EUR decimal por compatibilidad; `accountingLedger.js` ya delega el parsing estricto en `parseFiniteNumber()` y elimina su duplicado con `Number.EPSILON`, manteniendo su contrato `NaN` ante inválidos. Migrar a céntimos enteros requiere clasificar y actualizar consumidores de `fiscalAggregator.web.js`, `cajas.web.js`, `booking/bookingCore.js` y `src/public/mmUtils.js` con pruebas por dominio.
5. **Configuración TPV:** duplicidad semántica entre `TPV_RUNTIME_POLICY.CURRENCY` y `CURRENCY_CODE`; inspeccionar consumidores y mantener una sola clave canónica cuando no rompa interfaces.
6. **Idempotencia:** completar matriz de writers económicos y operativos: identidad primaria, transactionId requerido, idempotency key, append-only, comportamiento ante timeout/inserción incierta y call sites.
7. **Dead code/dependencias:** revisar imports/exports, consumidores, tests y dependencias con evidencia; no borrar por tamaño, antigüedad o sospecha.
8. **Runtime:** ejecutar Local Editor/Preview E2E aislado, sin CajaActual ABIERTA preexistente y sin movimientos económicos reales. Confirmar sincronización Wix-Git con read-back de sitio.

## Referencias oficiales contrastadas

- Velo Secrets API v2 — Get Secret Value: https://dev.wix.com/docs/velo/apis/wix-secrets-backend-v2/secrets/get-secret-value
- Bookings — Query Staff Members: https://dev.wix.com/docs/api-reference/business-solutions/bookings/staff-members/staff-members/query-staff-members
- Bookings — Query Staff Members V2 (Developer Preview; no adoptar sin decisión explícita): https://dev.wix.com/docs/api-reference/business-solutions/bookings/staff-members/staff-members/query-staff-members-v-2
- Velo Wix Data Query: https://dev.wix.com/docs/velo/apis/wix-data/query
- Velo Wix Data Get: https://dev.wix.com/docs/velo/apis/wix-data/get

## Criterio de cierre

Capa 0 solo podrá declararse COMPLETADA cuando:
- Los contratos anteriores estén resueltos con cambios mínimos o justificados como no aplicables.
- Todos los consumidores afectados estén inventariados y cubiertos por pruebas.
- La suite offline pase en el HEAD final.
- Los flujos pertinentes se ejecuten en Wix Local Editor/Runtime con evidencia verificable.
- No queden errores silenciosos que puedan confundirse con ausencia legítima.
- El sitio continúe Draft/NO-GO hasta autorización independiente de publicación.

**No certificar como completada solo por CI verde.**


## Revisión correctiva mmUtils — 2026-12-13

- Añadido `parseFiniteNumber()`: número finito o `null`; strings solo aceptan notación decimal simple.
- Los adaptadores numéricos existentes usan el parser común, conservando explícitamente sus políticas legacy (fallback, cero o null) hasta migración por dominio.
- `_readDate` llama a `isDateYmd`; las fechas de calendario imposibles se rechazan.
- `_normalizeLocalIsoStr` valida el día calendario.
- La conversión Madrid-local calcula offsets con `formatToParts` y acepta solo una correspondencia única. Rechaza horas inexistentes de primavera y ambiguas de otoño.
- `_roundMoney` valida importe y precisión (tipo number entero entre 0 y 15) sin coerción silenciosa; conserva retorno EUR decimal para compatibilidad con reservas, caja y fiscalidad. No se convierte a céntimos en este cambio.
- Pruebas añadidas para calendario, DST, parsing numérico y precisión monetaria.
- Pendiente: política unificada de ausencia/error en todos los adaptadores y migración de importes a céntimos enteros con actualización coordinada de consumidores.
- Validación CI de PR #1298 completada: suite offline, Layer 1/2, validadores SDK, ESLint, Gitleaks y calidad documental PASS. PR #1298 fusionada en `main` (`d31f9e300878a3d42ab260318fdf17e8e2c688ba`).


## Unificación del parser contable local — 2026-12-13

- `accountingLedger.js::_roundMoney` deja de duplicar validación mediante `Number()` y el idiom `Number.EPSILON`.
- Usa `parseFiniteNumber()` compartido y mantiene el contrato local de retorno `NaN` para valores inválidos, que el writer convierte en `ACCOUNTING_LINE_INVALID`.
- `ACC-LEDGER-13` amplía casos inválidos con notación hexadecimal y exponencial.
- No se cambia unidad ni escala del ledger: sigue almacenando importes EUR decimales a dos posiciones. La migración a céntimos enteros queda separada por su impacto en contratos, hash-chain y lectores.


## Ampliación de parsing estricto en writers monetarios — 2026-12-13

- `bookingCore.js` valida `totalAmount` con `parseFiniteNumber()` antes de redondear; los strings hexadecimales/exponenciales no se convierten silenciosamente en importes.
- `fiscalAggregator.web.js::_num` usa el parser compartido y mantiene su error tipado `FISCAL_LEDGER_NUMERIC_FIELD_INVALID`.
- `cajas.web.js` usa el parser compartido para importes de ledger obligatorios, desglose fiscal, tipo impositivo, retenciones/recargos y monto de recuperación. Los campos opcionales ausentes conservan el default de dominio 0; los valores presentes no decimales se rechazan.
- `accountingLedger.js::_roundMoney` usa el parser compartido, conserva `NaN` como señal inválida del writer y elimina el duplicado `Number.EPSILON`.
- Regresiones añadidas: booking total hexadecimal/exponente; IVA hexadecimal/exponente; fiscal aggregator taxBase/taxAmount hex/exponente; accounting ledger amount hex/exponente.
- No se cambia la unidad monetaria almacenada: EUR decimal a dos posiciones. La migración a céntimos enteros sigue abierta y exige contrato versionado de hashes, replays, ledger y lectores.
- Las políticas de frontera siguen siendo deliberadamente distintas donde el dominio las requiere (fallback para presentación/timeout, cero para campo opcional ausente, null/error para campo inválido); el parser primitivo es único y estricto.

- Validación PR #1302: CI completa PASS (Layer 1/2, suite offline, validadores SDK, ESLint, Gitleaks y calidad documental). PR fusionada en `main` mediante squash `e3f803e854b04cb7be43c8752b36c35b6aa123d8`.


## Reconciliación y cierre de deuda de código — 2026-12-13

Esta sección supersede los estados pendientes de la lista histórica anterior cuando el código y los tests actuales ya demuestran la corrección.

### Contratos de proveedor y DAL

- **Secretos — RESUELTO EN CÓDIGO:** `secretAccess.js` eleva `secrets.getSecretValue` y distingue nombre inválido, error de proveedor, respuesta inválida y valor vacío mediante errores tipados. `events.js::_getEmisorFiscal` ya no fabrica NIF vacío ni oculta la indisponibilidad.
- **Staff — RESUELTO EN CÓDIGO:** `staff.js` valida forma de respuesta, cursores y límite de páginas; Bookings/CRM provider failures se propagan como `STAFF_PROVIDER_UNAVAILABLE` o `STAFF_PROVIDER_RESPONSE_INVALID`. No se confunden con staff ausente. La autorización propaga esos errores.
- **DAL — RESUELTO EN CÓDIGO:** `getItem` rechaza colección/ID inválidos y solo devuelve null ante ausencia real reconocida. `queryReferencedItems` fue eliminado tras confirmar cero consumidores.

### Configuración y dinero

- **TPV currency/timezone — RESUELTO:** la configuración canónica es `SDK_CONFIG.CURRENCY_CODE` y `SDK_CONFIG.TZ`; los alias duplicados de `TPV_RUNTIME_POLICY` no existen y los tests lo exigen.
- **Parsing y redondeo — RESUELTO EN CÓDIGO:** `parseFiniteNumber` es la primitiva estricta; `toMinorUnitsExact` convierte decimales a unidades menores mediante aritmética decimal entera, con límites de precisión y rango seguro. `roundMoney` y `_roundMoney` comparten esa aritmética, sin `Number.EPSILON`.
- Se han extendido contratos a `refundTransactions.js`, `fiscalOrderData.js`, `data.js`, `eventLog.js`, `fiscalHashPayload.js`, `events.js`, `booking/bookingUtils.js`, `tpvUtils.js`, `tpvRepository.js`, `tpvCajaReconciliationCore.js`, `tpvCierresCore.js` y `tpvPageController.js`.
- Los writers de caja y confirmación de pago ya no usan `_readPositiveAmount`; el adaptador de fallback a cero se eliminó después de migrar sus dos consumidores. Los valores ausentes/invalidos se rechazan antes de persistir.
- **Unidad persistida:** se conserva el contrato EUR decimal en CMS y en los DTO de Wix. No se migra el esquema físico a céntimos: la conversión exacta a unidades menores se aplica a cálculos, comparaciones, conciliaciones y límites; una migración física rompería lectores, hashes, replays y contratos de Wix sin aportar una mejora de exactitud adicional. Esta decisión reemplaza la propuesta histórica de migración a céntimos como deuda abierta.

### Limpieza

- Eliminados `_readPositiveAmount` y `_isFiniteNonNegative` tras confirmar que no quedaban consumidores.
- Eliminadas ramas duplicadas de coerción `Number(...)` en los límites financieros modificados.
- Eliminado el último uso live de `Number.EPSILON` en los módulos financieros revisados.
- La conversión de fecha/hora de hash fiscal usa `Intl.DateTimeFormat.formatToParts` y cálculo UTC; no analiza cadenas localizadas con `toLocaleString`.
- Se conservan helpers de presentación con fallback explícito (`toFiniteNumber`) y utilidades de duración; no son writers ni autorizan operaciones financieras.
- No se elimina ningún módulo, WebMethod, evento, job, dependencia o página Wix sin grafo de consumidores completo y contraste de Velo/Editor. No se ha demostrado más código ejecutable muerto que los helpers indicados.

### Gates externos que no son deuda de código

- Wix Local Editor/Preview Runtime E2E, read-back del sitio y verificación de sincronización Git/Wix siguen pendientes de ejecución autenticada. CI offline no los sustituye.
- La aprobación de formatos derivados, asientos y mapeos PGC corresponde a gestoría/contabilidad. No se activa automatización contable ni se inventan reglas.
- Producción permanece NO-GO hasta completar esos gates y obtener autorización independiente.

### Pruebas incorporadas en esta revisión

- Casos de decimal exacto, empates positivos/negativos, precisión sub-céntimo, hex/exponente y overflow.
- Rechazo de importes inválidos en reservas, pedidos, IVA, movimientos de caja, devoluciones y cierres TPV.
- Regresión de fechas Madrid invierno/verano y eliminación del parseo de offsets mediante strings localizadas.
- CI del HEAD `5a17319809669f602cf1a3f2b28c9bd73b1f8424`: Layer 1 53 suites/687 PASS; Layer 2 33 suites/427 PASS; suite offline completa 153 suites/1.433 PASS; Wix Cart/Transactions/TPV SDK y ESLint SUCCESS; Gitleaks y Documentation quality SUCCESS. npm audit SKIPPED por las condiciones del workflow pull_request. El workflow finalizó SUCCESS.
