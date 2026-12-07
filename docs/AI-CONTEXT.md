# AI-CONTEXT — Fuente consultiva del proyecto Marian Madrid

**Corte:** 2026-12-07 (post-merge #1016; CajaActual reconciliation integrada)  
**Repositorio:** `nachoortegazgz/marianmadridz` · rama `main`  
**Rama viva:** `main` (consultar HEAD en GitHub antes de intervenir).  
**Último SHA de código/workflow con CI SUCCESS:** `5980539089d58962e21cc5587c078416a9d047cc`  
**Release:** **NO-GO comercial**.

Este archivo es la entrada compacta para modelos IA. No duplica contratos detallados ni snapshots históricos: indica autoridad, estado verificado, invariantes y qué fuente consultar.

## 1. Orden de autoridad

1. Instrucción explícita más reciente del propietario: alcance, prioridades, criterios y autorización.
2. Documentación oficial vigente de Wix/proveedor: contratos y límites de APIs.
3. Normativa oficial española vigente (BOE/AEAT): obligaciones fiscales y legales.
4. Código y tests del SHA inspeccionado: implementación.
5. Evidencia fechada de GitHub Actions, Wix/CMS y proveedores: comportamiento observado.
6. Documentación del repositorio: guía derivada; nunca prevalece sobre evidencia nueva.

GitHub `main` es SSOT del código versionado, no acredita despliegue/sincronización en Wix. Wix Apps gobierna sus dominios nativos; Wix CMS las entidades propias; SharePoint custodia evidencias, no transacciones.

## 2. Estado verificado

- `main` es la referencia viva; HEAD verificado tras merge #1012: `d62f458288c76d8c22507ea112c025875779ab17`. El push de ese SHA ejecutó workflow offline y Gitleaks con SUCCESS; código, tests y documentación quedan integrados.
- Backend offline quality gates en main tras merge #1016: [run 47832101574](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47832101574) SUCCESS. 121 suites / 1.093 PASS / 0 FAIL; Layer 1: 40 suites / 541 PASS; Layer 2: 20 suites / 275 PASS; SDK checks, ESLint y npm audit SUCCESS. Gitleaks [47832101294](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47832101294) SUCCESS.
- Gitleaks full-history scan: [run 47823327590](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47823327590) SUCCESS.
- CI PR head #1009: [run 47824220570](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47824220570) SUCCESS; 120 suites / 1.086 PASS / 0 FAIL, syntax checks for public smoke, authenticated TPV runner and URL guard, SDK checks and ESLint SUCCESS. npm audit was skipped on pull_request.
- CI PR #1012: [run 47827517805](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47827517805) SUCCESS; Layer 1 40/538/0, Layer 2 20/303/0, suite completa 121/1.089/0. Gitleaks [47827517830](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47827517830) SUCCESS.
- Merge #1016 en `5980539`; push CI [47832101574](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47832101574) SUCCESS con los recuentos anteriores. Gitleaks [47832101294](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47832101294) SUCCESS.
- PR revisadas hasta #1012: #1010 y #1012 integradas en main; #1011 cerrada como supersedida y no fusionada. Consultar GitHub para el estado vivo de PR abiertas.
- Release **NO-GO comercial**.

## 3. Implementación relevante

- Recuperación fiscal POS: el backend revalida el pedido Wix y su canal nativo; solo `WEB` permite recuperación automática. POS/unknown requiere conciliación manual. Test `CRON-FISCAL-RECOVERY-05`.
- SharePoint Graph: `ensureTargetFolder()` crea los segmentos de las rutas allowlist; `conflictBehavior=fail` está en la query URL de creación de carpetas. Tests contractuales y prueba conductual offline de upload/read-back, conflicto y checksum integradas en main; ejecución real Graph aún no acreditada.
- Smoke público: workflow sin trigger `pull_request`; HTTPS, allowlist y navegación anónima read-only. Comprobación manual web read-only: homepage devolvió contenido público; `/tpv` devolvió solo shell nav/footer. El crawler Playwright automatizado aún no se ha ejecutado. La homepage muestra un bloque `Members / Invite / Bobby Fitness Studio` que debe revisarse.
- TPV publicado autenticado: `scripts/wix-published-site-tpv-e2e.mjs`, modo `read-only` por defecto. No ejecutado en Runtime. Modos de escritura requieren flags explícitos, secretos privados y verificación efectiva de automatizaciones/efectos externos.
- Identidad QA (nombre/email/teléfono) solo en secretos `WIX_QA_CUSTOMER_NAME`, `WIX_QA_CUSTOMER_EMAIL`, `WIX_QA_CUSTOMER_PHONE`; nunca hardcoded ni en informes.
- Wix CLI Preview, workflow Preview, PTY y runner TPV Preview retirados del árbol activo.

## 4. Invariantes técnicas

- Una sola lógica de dominio para pruebas y operación. Fixtures/adaptadores sustituyen dependencias/efectos externos, nunca reglas, validaciones o persistencia.
- Cero APIs, rutas, colecciones, cifras, estados o resultados inventados. Si no se inspeccionó o ejecutó, marcar `[No comprobado]`.
- Importes en céntimos enteros. Locks liberables en error, idempotencia, correlación y ledgers append-only. No asumir atomicidad multi-documento de Wix Data.
- Wix Apps gobierna Bookings, catálogo/inventario, Orders y pagos nativos; CMS propio conserva correlaciones y proyecciones reconciliables.
- La visibilidad de TPV se rige por permisos nativos Wix y las decisiones actuales en PROJECT-CANON/TPV-UNIFIED-FLOW; no reintroducir filtros paralelos por rol/MapaStaff.
- Cierre Z manual en flujo de negocio; arqueo desglosado por medio de pago; rectificaciones append-only.
- Issue #416: PR #1016 añade reconciliación legacy de CajaActual independiente de SESSION_OPEN, con actorId, auditoría append-only idempotente, lock, ledger gate, bootstrap cerrado y read-back; WebMethod autenticada/rate-limited y UI confirmatoria. No ejecutada en Runtime. Las tres compensaciones fiscales siguen PENDING_RECOVERY; no reintentar ni fabricar ledger, movimiento o rectificativa. La clasificación QA del titular no resuelve la falta de asiento original, canal POS/payload histórico, composición mixta ni discrepancia Bookings/CitasF2.
- No habilitar cargos/capturas bancarias reales ni remisiones AEAT no autorizadas. SIF/Veri*Factu permanece separado hasta aceptación aplicable.

## 5. Pruebas y evidencia

- Main `5980539`: Backend offline quality gates [47832101574] SUCCESS, 121 suites / 1.093 PASS / 0 FAIL; Gitleaks [47832101294] SUCCESS.

- `[Verificado en código]`: SHA y archivos inspeccionados.
- `[Ejecutado en CI/offline]`: run, SHA, suites y salida.
- `[Ejecutado en web pública]`: smoke HTTPS read-only; no acredita backend autenticado.
- `[Ejecutado en Wix Runtime]`: ejecución real identificada, request/response y read-back.
- `[No comprobado]`: sin evidencia suficiente.

No convertir CI offline en Runtime PASS. Smoke público no acredita persistencia ni identidad. La existencia de un runner no significa que se haya ejecutado. CI main `5980539`: 121 suites / 1.093 PASS / 0 FAIL; Gitleaks SUCCESS. #416 sigue abierto hasta ejecutar la reconciliación de caja en Runtime y resolver las tres compensaciones con evidencia.

## 6. Documentos canónicos

| Necesidad | Fuente |
|---|---|
| Estado, SHA, CI, PR/issues | [STATE-NOW](STATE-NOW.md) |
| Directrices de ejecución y entrega | [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) |
| QA, efectos externos y runner | [QA-TESTING-POLICY](QA-TESTING-POLICY.md) |
| Arquitectura, SSOT e invariantes | [PROJECT-CANON](PROJECT-CANON.md) |
| Flujo TPV, pagos, caja y Cierre Z | [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) |
| GO/NO-GO | [RELEASE-READINESS](RELEASE-READINESS.md) |
| Secuencia de cierre | [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md) |
| Tareas pendientes | [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) |
| Smoke público read-only | [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md) |
| TPV publicado autenticado | [PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK](PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md) |
| SharePoint | [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md) |
| Esquema CMS | [ESQUEMA_CMS](ESQUEMA_CMS.md) |
| Índice y archivo | [INDEX](INDEX.md) · [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) |

## 7. Protocolo por intervención

1. Leer este archivo y STATE-NOW; consultar PR/issues/workflows actuales.
2. Identificar archivo, símbolo, causa raíz y certeza.
3. Inspeccionar productor, consumidor, persistencia y tests del contrato.
4. Aplicar cambio mínimo, revisar diff real y ejecutar tests offline disponibles.
5. Separar CI, smoke público, Runtime, integraciones y fiscalidad.
6. Actualizar STATE-NOW y documentos afectados en el mismo cambio; no replicar snapshots.
7. No fusionar PR si el SHA exacto no tiene checks requeridos verdes, diff revisado y conflictos resueltos.
