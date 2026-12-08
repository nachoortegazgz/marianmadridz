# AI-CONTEXT — Marian Madrid

**Corte:** 2026-12-08.  
**Repositorio:** `nachoortegazgz/marianmadridz` · rama `main`.  
**Merge commit de código PR #1036:** `4f418209eccb9a5e4bcea549b1a16ad6bfba3705`. Los commits documentales posteriores también están en `main`; consultar su HEAD vivo en GitHub.  
**Release:** **NO-GO comercial**.

Esta es la entrada consultiva compacta. El estado vivo, SHA, runs y pendientes se mantienen exclusivamente en [STATE-NOW](STATE-NOW.md); no copiar aquí métricas históricas.

## Autoridad

1. Instrucción explícita más reciente del propietario para alcance y autorización.
2. Documentación oficial vigente Wix/proveedor para contratos técnicos.
3. Normativa oficial española vigente (BOE/AEAT) para obligaciones legales y fiscales.
4. Código y tests del SHA inspeccionado para implementación.
5. Evidencia fechada de CI, Wix/CMS y proveedores para comportamiento observado.
6. Documentación del repositorio como guía derivada, nunca superior a evidencia nueva.

GitHub `main` es SSOT del código versionado, no acredita despliegue Wix. Wix Apps gobierna sus dominios nativos; Wix CMS las entidades propias; SharePoint custodia evidencias, no transacciones.

## Estado actual

- PR #1036 integrada en `main`; merge commit `4f418209eccb9a5e4bcea549b1a16ad6bfba3705`.
- CI del HEAD fusionado previo al merge: Backend quality gates y Gitleaks SUCCESS.
- CI del merge commit: Backend quality gates SUCCESS (123 suites / 1.101 PASS / 0 FAIL; tres verificadores SDK y ESLint SUCCESS) y Gitleaks full-history SUCCESS. Ver [STATE-NOW](STATE-NOW.md) para runs.
- Release NO-GO comercial.
- Wix Runtime, despliegue/sincronización, E2E autenticado, persistencia, hardware, aceptación fiscal y SharePoint real no acreditados en esta intervención.

## Invariantes

- Cero APIs, rutas, colecciones, cifras, estados o resultados inventados. Si no se inspeccionó o ejecutó, marcar `[No comprobado]`.
- Diferenciar `[Verificado en código]`, `[Ejecutado en CI/offline]` y `[Ejecutado en Wix Runtime]`.
- Una sola lógica de dominio para pruebas y operación. Fixtures/adaptadores sustituyen dependencias/efectos externos, nunca reglas.
- Importes en céntimos enteros; idempotencia, locks liberables, correlación y ledgers append-only. No asumir atomicidad multi-documento de Wix Data.
- Wix Apps gobierna Bookings, Stores/Catalog, Orders y Payments; CMS propio conserva correlaciones y proyecciones reconciliables.
- La visibilidad de TPV se rige por permisos nativos Wix; no reintroducir filtros paralelos por rol/MapaStaff contra la decisión del propietario.
- Cierre Z manual, arqueo desglosado por medio de pago y rectificaciones append-only.
- No inferir Runtime PASS, conciliación, conformidad fiscal o GO comercial desde CI offline.
- No habilitar cargos/capturas bancarias reales ni remisiones AEAT no autorizadas. SIF/Veri*Factu separado hasta aceptación aplicable.

## Documentos canónicos

| Necesidad | Documento |
|---|---|
| Estado, SHA, CI y pendientes | [STATE-NOW](STATE-NOW.md) |
| Directrices de ejecución | [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) |
| Arquitectura e invariantes | [PROJECT-CANON](PROJECT-CANON.md) |
| QA y efectos externos | [QA-TESTING-POLICY](QA-TESTING-POLICY.md) |
| Flujo TPV/Cierre Z | [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) |
| Gates GO/NO-GO | [RELEASE-READINESS](RELEASE-READINESS.md) |
| Pendientes | [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) |
| Smoke público | [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md) |
| TPV publicado autenticado | [PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK](PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md) |
| Esquema CMS | [ESQUEMA_CMS](ESQUEMA_CMS.md) |
| Índice y archivo | [INDEX](INDEX.md) · [ARCHIVE-MANIFEST](ARCHIVE-MANIFEST.md) |

## Protocolo

1. Leer AI-CONTEXT y STATE-NOW; consultar estado vivo de PR, ramas, workflows e issues.
2. Identificar archivo, símbolo, causa raíz y certeza.
3. Inspeccionar productor, consumidor, persistencia y tests del contrato.
4. Aplicar cambio mínimo; revisar diff real y ejecutar tests offline disponibles.
5. Separar CI, smoke público, Runtime, integraciones y fiscalidad.
6. Actualizar STATE-NOW y documentos afectados en el mismo cambio.
7. No fusionar PR sin checks requeridos verdes sobre el SHA exacto, diff revisado y conflictos resueltos; una autorización explícita posterior del propietario habilita la fusión.
