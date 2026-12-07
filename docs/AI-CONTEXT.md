# AI-CONTEXT — Fuente consultiva del proyecto Marian Madrid

**Corte verificado:** 2026-12-07 13:18 Europe/Madrid  
**Repositorio:** `nachoortegazgz/marianmadridz` · rama `main`  
**HEAD:** `cd6088e0ff37f6d0ce47d8bb3c62cb63f5aadfff`  
**Plataforma:** Wix Editor clásico · Velo · JavaScript SDK V2  
**Release:** **NO-GO comercial**.

Este archivo es la entrada compacta para modelos IA. No duplica contratos detallados ni snapshots históricos: indica qué fuente consultar, qué autoridad prevalece y qué está probado. Si una tarea requiere detalle, abrir solo el documento referenciado.

## 1. Orden de autoridad

1. Instrucción explícita más reciente del propietario: alcance, prioridades, criterios y autorización.
2. Documentación oficial vigente de Wix/proveedor: contratos y límites de APIs.
3. Normativa oficial española vigente (BOE/AEAT): obligaciones fiscales y legales.
4. Código y tests del SHA inspeccionado: implementación.
5. Evidencia fechada de GitHub Actions, Wix/CMS y proveedores: comportamiento observado.
6. Documentación del repositorio: guía derivada; nunca prevalece sobre evidencia nueva.

GitHub `main` es SSOT del código versionado, no acredita despliegue/sincronización en Wix. Wix Apps gobierna sus dominios nativos; Wix CMS las entidades propias; SharePoint custodia evidencias, no transacciones.

## 2. Estado actual verificado

- `main@cd6088e0ff37f6d0ce47d8bb3c62cb63f5aadfff`.
- Checks del HEAD: Backend quality gates **SUCCESS** (run [47818608276](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47818608276)); Gitleaks full-history scan **SUCCESS** (run [47818608270](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47818608270)).
- Candidata de código `25e5cae00d74a48756815b14df0fe3bb5af719cf`: run [47818064216](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47818064216), 120 suites / 1.085 PASS / 0 FAIL; ESLint y verificadores SDK indicados SUCCESS. Los seis commits posteriores hasta el HEAD actual modifican únicamente documentación (comparación GitHub verificada).
- PR abiertas observadas: [#999](https://github.com/nachoortegazgz/marianmadridz/pull/999), [#996](https://github.com/nachoortegazgz/marianmadridz/pull/996), [#979](https://github.com/nachoortegazgz/marianmadridz/pull/979), [#982](https://github.com/nachoortegazgz/marianmadridz/pull/982), [#983](https://github.com/nachoortegazgz/marianmadridz/pull/983). No declarar fusionadas por sus descripciones ni por checks de otro SHA.
- Wix Preview ya no es el método de prueba acordado para esta fase. El smoke web del dominio publicado es exclusivamente público, HTTPS, read-only y sin credenciales/storage state. No ejecutar flujos de negocio, login, reservas, pagos, escrituras CMS ni acciones destructivas en ese smoke.
- Runner E2E TPV autenticado sobre el sitio publicado añadido en `scripts/wix-published-site-tpv-e2e.mjs`; modo `read-only` por defecto. No ejecutado en Runtime. Modos de escritura requieren flags explícitos, secretos privados y verificación efectiva de automatizaciones/efectos externos.
- Wix Runtime autenticado, Bookings/TPV E2E con persistencia, SharePoint write/read-back, hardware y aceptación fiscal **no acreditados**.
- Issues operativas relevantes: #416 (reconciliación auditable de compensaciones/proyecciones); #164 (bridge/calendario); #209 (SIF/Veri*Factu); #972 (pedidos POS históricos). Releer cada issue antes de intervenir.
- Decisión: **NO-GO comercial**. CI offline verde no equivale a Runtime, conciliación, aceptación fiscal ni hardware.

## 3. Reglas técnicas no negociables

- Una sola lógica de dominio para pruebas y operación real. Fixtures/adaptadores sustituyen dependencias/efectos externos, nunca reglas, validaciones o persistencia.
- Cero APIs, rutas, colecciones, cifras, estados o resultados inventados. Si no se inspeccionó o ejecutó, marcar `[No comprobado]`.
- Entregar archivos completos o diff aplicable; nada de pseudoparches ni «resto igual».
- Cero bloqueos silenciosos: error estructurado, código estable, causa accionable y `traceId`; conservar recuperación/idempotencia.
- Importes en céntimos enteros. Locks liberables en error, idempotencia, correlación y ledgers append-only. No asumir atomicidad multi-documento de Wix Data.
- Wix Apps gobierna Bookings, catálogo/inventario, Orders y pagos nativos; CMS propio conserva correlaciones y proyecciones reconciliables.
- TPV: visibilidad de página según permisos nativos Wix; respetar la decisión vigente documentada en PROJECT-CANON y TPV-UNIFIED-FLOW. No reintroducir filtros paralelos por rol/MapaStaff.
- Cierre Z manual y desglosado por medios de pago; nunca editar/borrar cierres ni ledgers finalizados. Rectificar con eventos trazables.
- No ejecutar writers sobre #416 ni históricos hasta releer el CMS y reconstruir cada origen; los snapshots anteriores son históricos.
- No habilitar cargos/capturas bancarias reales ni remisiones AEAT no autorizadas. Veri*Factu/SIF permanece separado del TPV hasta su integración y aceptación aplicables.

## 4. Pruebas y etiquetas de evidencia

- `[Verificado en código]`: inspección directa del SHA y archivos indicados.
- `[Ejecutado en CI/offline]`: run, SHA, suites y salida verificables.
- `[Ejecutado en web pública]`: navegación pública read-only; no acredita backend autenticado.
- `[Ejecutado en Wix Runtime]`: ejecución real identificada, caso, request/response y read-back.
- `[No comprobado]`: sin evidencia suficiente.

No convertir CI offline en Runtime PASS. El smoke público no sustituye pruebas de persistencia ni de identidad.

## 5. Documentos canónicos: abrir solo lo necesario

| Necesidad | Fuente única |
|---|---|
| Estado, SHA, CI, PR e issues | [STATE-NOW](STATE-NOW.md) |
| Autoridad, reglas de ejecución y entrega | [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) |
| Política de pruebas y efectos externos | [QA-TESTING-POLICY](QA-TESTING-POLICY.md) |
| Arquitectura, SSOT e invariantes | [PROJECT-CANON](PROJECT-CANON.md) |
| Flujo TPV, pagos, caja y Cierre Z | [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) |
| Secuencia de hitos pendientes | [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md) |
| Smoke público read-only | [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md) |
| TPV publicado autenticado | [PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK](PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md) |
| Criterios GO/NO-GO | [RELEASE-READINESS](RELEASE-READINESS.md) |
| Tareas ejecutables | [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) |
| Integración SharePoint | [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md) |
| Esquema CMS de referencia | [ESQUEMA_CMS](ESQUEMA_CMS.md) |
| Navegación documental | [INDEX](INDEX.md) · [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) |

## 6. Protocolo para cada intervención

1. Leer este archivo y STATE-NOW; consultar PR/issues/workflows actuales.
2. Identificar archivo, símbolo, causa raíz y certeza.
3. Inspeccionar productor, consumidor, persistencia y pruebas del contrato.
4. Aplicar el cambio mínimo, revisar diff real y ejecutar tests offline disponibles.
5. Separar explícitamente CI, smoke público, Runtime, integraciones y fiscalidad.
6. Actualizar STATE-NOW y los documentos afectados en el mismo cambio; no replicar snapshots en múltiples documentos.
7. No fusionar PR si el SHA exacto no tiene checks requeridos verdes, diff revisado y conflictos resueltos. No cerrar PR sin comprobar que sus cambios están integrados o descartados explícitamente.


<!-- CI verification branch only; do not merge this marker into main. -->
