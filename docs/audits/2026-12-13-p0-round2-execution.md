# Cierre de ejecución P0 — Ronda 2

**Fecha:** 2026-12-13  
**PR:** [#1295](https://github.com/nachoortegazgz/marianmadridz/pull/1295)  
**Rama:** `fix/p0-error-propagation-time-locks-20261213`  
**Base sincronizada:** `5f2190d65d2cc0e35701ecc6f2ade87cb2d75a58` (`main`) más los cambios de esta PR.  
**Alcance:** correcciones offline, reversibles y aisladas. `main` no se modifica.

## 1. Correcciones aplicadas

| Ítem | Evidencia y cambio | Tests |
|---|---|---|
| C6.1 — auditoría | `src/backend/audit.js:99-113`: payload primitivo inválido genera `AUDIT_DATA_INVALID`; fallo de clonación genera `AUDIT_DATA_CLONE_FAILED`. `src/backend/audit.js:191-213`: `_persistAuditRecord` registra contexto técnico y propaga `AUDIT_PERSISTENCE_FAILED` con `cause` y `traceId`. | `audit.alert.notifier.contract.test.mjs:42,55,66`: DAL write failure, payload cíclico y payload primitivo. |
| C6.1 — saga | `src/backend/booking/bookingSaga.js:1023-1104`: `execute()` conserva el error original y adjunta estado de recuperación; `_compensate()` devuelve fallos estructurados. `executeBookingSaga` expone estado saneado al consumidor en torno a la línea 2500. | `booking.availability.saga.test.mjs:526,547,733`: compensación parcial, recuperación y devolución de fallos estructurados. |
| C2.1 — fechas | `src/public/mmUtils.js:256-331`: valida fecha calendárica, hora y offset; no parsea una cadena sin offset mediante `new Date(string)`; los wall-clock Europe/Madrid se resuelven solo si existe exactamente un instante. | `mmUtils.date.contract.test.mjs`: año bisiesto/no bisiesto, DST gap/fold, offset explícito, medianoche y límite de año. |
| C1.1 — locks | **Resuelto en la base `main`**, commit `5f2190d`. `bookingCore.js:886-893` propaga fallos DAL; los consumidores distinguen infraestructura de ausencia: adquisición 1010, desbloqueo 1101 y renovación 1171. | `booking.core.concurrency.test.mjs` (`BCORE-LOCK-07`) y `booking.availability.saga.test.mjs:721` (`BOOKING-LOCK-02`). Esta PR conserva la corrección de `main` y no vuelve a modificar el mutex. |
| C1.2 — cola de compensación | **Resuelto en la base `main`**, commit `5f2190d`: el fallo best-effort al actualizar `writerIntent` no impide intentar la escritura durable `COMPENSATION/PENDING`. Evidencia adicional: `docs/audits/2026-12-13-booking-lock-read-failure.md`. No se afirma entrega exactamente-una-vez ni atomicidad multi-documento. | Regresión estructural `COMPENSATION-QUEUE-02` documentada en el informe de base. |\n| C4.3 — TPV, alcance parcial | `#htmlTPV.txt`: las listas de clientes, catálogo, pagos, devoluciones y resolución de venta pendiente usan nodos DOM y `textContent`, no interpolación de datos en `innerHTML`. Los sinks de modal siguen existiendo y se mantienen explícitamente abiertos para auditoría completa. | `htmlComponents.source-contract.test.mjs`: contratos DOM y comprobación de builders de recibos; `tpv-ui.qa-source.test.mjs`: contrato de catálogo actualizado a `className`. |

### Límite C4.3

No se declara «cero sinks». Permanecen asignaciones de `modalBody.innerHTML` en `#htmlTPV.txt` líneas 1143, 1763, 2722, 2735, 2883 y 3444. El primer sink recibe `bodyHtml` de `openModal`; los demás reciben HTML construido por funciones de recibos o una plantilla inline. Las listas dinámicas citadas se migraron, pero los seis caminos de modal requieren una revisión de flujo completa antes de cerrar C4.3.

## 2. Correcciones del informe previo (E1–E5)

- **E1 — QR SVG:** inspección completa de `services/aeat_validator/qr.py` (SHA `4a52dbd1842d8f227803bdad28bf6c7377e79b42`). El entorno `TEST_EXTERNAL`, host/path HTTPS, credenciales, puerto, fragmento, query y longitud se validan antes de construir el QR. El tamaño físico se limita a 30–40 mm y rechaza bool. El SVG interpola tamaño validado, dimensión de matriz generada y un path de comandos numéricos; el path se escapa con `xml.sax.saxutils.escape`. No se identifica una vía de inyección SVG desde el payload. `services/aeat_validator/tests/test_qr.py` contiene pruebas negativas de host, esquema, credenciales, puerto, path, producción y tamaño; **no se ejecutaron en el workflow Node**.
- **E2 — `dependencies-metadata.json`:** existe en raíz. Su contenido es metadata de instalación Wix (`version`, `nodeModulesSymlinkTargetFolderName`, flags de instalación). La búsqueda de referencias en código, scripts y workflows no devuelve consumidores. Dictamen: **sin consumidor referenciado dentro del repositorio; artefacto huérfano para el código versionado**, pero no eliminado porque no se ha probado que Wix no lo consuma fuera del árbol Git.
- **E3 — ramas/tags:** búsqueda paginada en vivo devuelve **593 ramas** (100 + 100 + 100 + 100 + 100 + 93) y **0 tags** (`git/matching-refs/tags/` devuelve `[]`). El dato histórico de 588 ramas queda supersedido.
- **E4 — `wix.lock`:** no es un lockfile npm convencional. La cabecera declara un archivo autogenerado, no editable, y el contenido implementa un loader Yarn Plug'n'Play con estado de resolución de dependencias. `package-lock.json` es un lockfile npm v3 independiente. No se deben comparar sus formatos ni editar `wix.lock` manualmente.
- **E5 — `_cloneDeep()`:** contrato correcto: **preservar** `__proto__`, `constructor` y `prototype` como propiedades propias sin alterar el prototipo del clon. El código sincronizado usa `Object.defineProperty()` y el test de PR #1292 exige `Object.hasOwn` y prototipo intacto. Consumidor directo localizado: `src/backend/audit.js::_normalizeData()`. La política de `responseUtils` que omite claves especiales pertenece a otro sanitizador y no es consumidor de `_cloneDeep`. No se deben omitir estas claves del clon profundo.

## 3. CI y validación

Workflow: [Backend offline quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49127704654)  
Head SHA: `3398c1cfaac02a8f0e5362f6be6cbe12ab04e9c7`  
SHA de resumen del runner PR: `71c48894c400f11218cf5aebdc4e12d289db9969`

```text
LAYER 1 TOTAL: suites=51 pass=674 fail=0 failedSuites=0
LAYER 2 TOTAL: suites=33 pass=419 fail=0 failedSuites=0
TOTAL: suites=153 pass=1419 fail=0 failedSuites=0
ℹ tests 86
ℹ pass 86
ℹ fail 0
ℹ skipped 0
> eslint .
JOB_RESULT: success
AUDIT_RESULT: skipped
```

npm audit fue SKIPPED por condición del workflow; no se contabiliza como PASS. La validación no equivale a Wix Runtime ni a tenant.

## 3. C3.1 — matriz de fronteras monetarias (añadido)

| Frontera / consumidor | Campo | Unidad de transporte | Unidad interna / política |
|---|---|---|---|
| `cajas.registerManualTransaction` | `payload.totalAmount` | EUR decimal (`number` o string decimal no vacío) | Obligatorio, finito y > 0. `_readPositiveAmount` rechaza con `INVALID_POSITIVE_AMOUNT`; el adaptador devuelve `INVALID_AMOUNT`. Cálculos posteriores usan `_roundMoney` a 2 decimales. |
| `citasManager.confirmPayment` | `payload.amount` | EUR decimal (`number` o string decimal no vacío) | Obligatorio, finito y > 0. Mapea a `INVALID_AMOUNT`; se compara con el total EUR del pedido Wix. Se elimina el fallback `requestedAmount || 0`. |
| `bookingCore` | `totalAmount` | EUR decimal (`number` o string decimal no vacío) | Obligatorio, finito y >= 0 (cero sigue permitido por el contrato de reservas); `_roundMoney` fija 2 decimales. |
| `fiscalAggregator` / `accountingLedger` | base, cuota, total, debe/haber | EUR decimal del ledger | Lectores finitos estrictos; invalidación explícita. No se convierte error en cero. Redondeo monetario a 2 decimales en el agregador/libro. |
| TPV interno | `amountMinor`, `totalMinor` | céntimos enteros | `Number.isSafeInteger`, límites y signo validados; conversión a EUR decimal solo en el adaptador del proveedor mediante `fromMinorUnits`. |

**Decisión de transporte:** los contratos Wix/AEAT existentes que expresan importes en EUR mantienen `number` decimal (y aceptan strings decimales en fronteras históricas donde ya estaban admitidos); no se cambia a string ni se reescriben ledgers en esta PR. Los contratos TPV internos permanecen en enteros de céntimos. La migración general de campos históricos EUR a céntimos requiere versión de contrato y migración separada.

**Política de precisión y redondeo vigente:** `_readPositiveAmount` no redondea: exige precisión EUR de hasta 2 decimales, comprueba que los céntimos resultantes sean `Number.isSafeInteger` y devuelve el decimal recibido sin alterarlo. `_roundMoney` mantiene la política explícita de 2 decimales con `Math.round((parsed + Number.EPSILON) * factor) / factor` en consumidores que requieren redondeo. Porcentajes/tipos impositivos siguen siendo tasas decimales entre 0 y 1 en los contratos fiscales; no se convierten en céntimos.

**Cambio aplicado:** `_readPositiveAmount` ya no devuelve 0 para ausentes, booleanos, objetos, vacíos, no finitos, cero o negativos; lanza `INVALID_POSITIVE_AMOUNT`. Los dos consumidores obligatorios convierten ese error al código de respuesta existente `INVALID_AMOUNT`. El valor ausente deja de poder confundirse con un importe cero. Test `MONEY-03` cubre positivos numéricos/string y todos los casos rechazados; `site.flows.offline.test.mjs` mantiene la aserción de respuesta `INVALID_AMOUNT` en la frontera de caja.

## 4. No ejecutado / no cerrado

- **C3.1:** matriz y rechazo tipado de importes obligatorios ejecutados en esta rama; los contratos EUR decimal y TPV céntimos se mantienen separados.
- **C4.3:** migración de listas aplicada, pero los seis sinks de modal anteriores siguen abiertos.
- **C7.1:** regla `@wix/cli/no-invalid-backend-import` permanece `off`. La documentación oficial consultada describe Editor/Velo, Git Integration y la estructura backend/public, pero no documenta el alcance específico de esa regla en Editor clásico ni la compatibilidad de `@wix/eslint-plugin-cli@1.0.2`. No se activó a ciegas ni se sustituyó por un gate no equivalente.
- **E1:** tests Python de QR no ejecutados en este workflow.
- **E2:** no se elimina el metadata mientras no se descarte el consumidor externo Wix.
- **E3:** no se podan ramas ni se crea tag.
- **E4:** no se edita ni regenera `wix.lock`.

## 5. Efectos externos

No se ejecutaron reservas, ventas, pagos, capturas, notificaciones, escrituras productivas, remisiones AEAT, operaciones SharePoint ni publicación Wix. No se reanudó RAW, no se activaron cron/webhook/writer/flags y no se cambió el contrato TPV v3. No se modificó `main`, datos CMS, históricos, ledgers ni cierres.
