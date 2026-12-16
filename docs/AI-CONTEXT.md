# AI-CONTEXT — Marian Madrid

**Entrada consultiva compacta.** El comportamiento del agente se define en [AGENTE](../AGENTE.md); las reglas de documentación en [DOCUMENTATION-POLICY](DOCUMENTATION-POLICY.md). El estado, SHA, ejecuciones, Wix CMS y pendientes se mantienen exclusivamente en [STATE-NOW](STATE-NOW.md). No dupliques métricas ni snapshots.

## Autoridad

1. Instrucción explícita más reciente del propietario para alcance y autorización.
2. Documentación oficial vigente Wix/proveedor para contratos técnicos.
3. Normativa oficial española vigente (BOE/AEAT) para obligaciones legales y fiscales.
4. Código y tests del SHA inspeccionado para implementación.
5. Evidencia fechada de CI, Wix/CMS y proveedores para comportamiento observado.
6. Documentación del repositorio como guía derivada, nunca superior a evidencia nueva.

GitHub `main` es SSOT del código versionado, no acredita despliegue Wix. Wix Apps gobierna Bookings, Stores/Catalog, Orders y Payments; CMS propio gobierna ledgers, correlaciones y proyecciones propias. SharePoint es custodia documental/evidencial, no autoridad transaccional.

## Addendum vigente CMS Draft — 2026-12-16

PR #1404/#1405 integran mantenimiento CMS Draft. No exigir backups persistentes ni campos retroactivos `recordNature/testRunId` para editar/borrar registros existentes en Draft. Allowlist: 16 colecciones propias; Wix Apps excluidas. CMS Editor exige `siteOwner`; WebMethods requieren guards staff + `MarianManager`. En `PRODUCTION_LOCKED` se rechaza toda excepción. Runtime y permisos efectivos por usuario/complemento siguen pendientes. Ver [auditoría CMS Draft](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md).

## Invariantes de intervención

- Cero APIs, rutas, colecciones, cifras, estados o resultados inventados. Si no se inspeccionó o ejecutó, marcar `[No comprobado]`.
- Diferenciar `[Verificado en código]`, `[Ejecutado en CI/offline]`, `[Ejecutado en Wix Runtime]`, `[Verificado en tenant]` y `[Desplegado]`.
- Una sola lógica de dominio para pruebas y operación. Fixtures/adaptadores sustituyen dependencias y efectos externos, nunca reglas.
- Importes en céntimos enteros; idempotencia, locks liberables, correlación y ledgers append-only. No asumir atomicidad multi-documento de Wix Data.
- Wix Apps gobierna sus dominios nativos; no duplicar reservas, pedidos, pagos, catálogo o inventario en CMS propio.
- La visibilidad y los roles de la TPV se rigen por permisos nativos Wix. No reintroducir filtros de staff, rol o MapaStaff en el backend TPV.
- La identidad Wix puede utilizarse para atribución y rate limit, separada del control de acceso de página. Los WebMethods no deben convertir MapaStaff en autorización TPV.
- Cierre Z manual; arqueo desglosado por medio de pago y rectificaciones append-only.
- No inferir Runtime PASS, conciliación, conformidad fiscal o GO comercial desde CI offline.
- No habilitar cargos/capturas bancarias reales ni remisiones AEAT no autorizadas. SIF/Veri*Factu separado hasta aceptación aplicable.

## Documentos canónicos

| Necesidad | Documento |
|---|---|
| Rol, expertises y comportamiento del agente | [AGENTE](../AGENTE.md) |
| Política y mantenimiento documental | [DOCUMENTATION-POLICY](DOCUMENTATION-POLICY.md) |
| Estado, SHA, CI, Wix y pendientes | [STATE-NOW](STATE-NOW.md) |
| Directrices de ejecución | [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) |
| Arquitectura e invariantes | [PROJECT-CANON](PROJECT-CANON.md) |
| Flujo TPV/Cierre Z | [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) |
| Backlog de auditoría TPV | [TPV-AUDIT-IMPLEMENTATION-BACKLOG](TPV-AUDIT-IMPLEMENTATION-BACKLOG.md) |
| QA y efectos externos | [QA-TESTING-POLICY](QA-TESTING-POLICY.md) |
| Gates GO/NO-GO | [RELEASE-READINESS](RELEASE-READINESS.md) |
| Pendientes operativos | [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) |
| Smoke público | [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md) |
| TPV publicado autenticado | [PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK](PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md) |
| Esquema CMS | [ESQUEMA_CMS](ESQUEMA_CMS.md) |

## Protocolo de trabajo

1. Leer AGENTE, AI-CONTEXT y STATE-NOW; consultar estado vivo de PR, ramas, workflows e issues.
2. Identificar archivo, símbolo, causa raíz y certeza.
3. Inspeccionar productor, consumidor, persistencia y tests del contrato.
4. Aplicar cambio mínimo; revisar diff real y ejecutar tests offline disponibles.
5. Separar CI, smoke público, Runtime, integraciones y fiscalidad.
6. Actualizar solo documentos rectores afectados; evitar duplicar métricas o listas de tareas.
7. No fusionar PR sin checks requeridos verdes sobre el SHA exacto, diff revisado y autorización explícita posterior del propietario.
