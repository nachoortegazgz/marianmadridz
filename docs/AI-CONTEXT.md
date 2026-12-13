# AI-CONTEXT — Marian Madrid

**Entrada consultiva compacta.** Para el rol y comportamiento del agente, leer [AGENTE](../AGENTE.md). Para mantener documentación, aplicar [DOCUMENTATION-POLICY](DOCUMENTATION-POLICY.md). El estado, SHA, ejecuciones, Wix CMS y pendientes se mantienen en [STATE-NOW](STATE-NOW.md); revalidar antes de actuar.

## Autoridad

1. Instrucción explícita más reciente del propietario para alcance y autorización.
2. Documentación oficial vigente Wix/proveedor para contratos técnicos.
3. Normativa oficial española vigente (BOE/AEAT) para obligaciones legales y fiscales.
4. Código y tests del SHA inspeccionado para implementación.
5. Evidencia fechada de CI, Wix/CMS y proveedores para comportamiento observado.
6. Documentación del repositorio como guía derivada, nunca superior a evidencia nueva.

GitHub `main` es SSOT del código versionado, no acredita despliegue Wix. Wix Apps gobierna Bookings, Stores/Catalog, Orders y Payments; CMS propio gobierna entidades, ledgers y proyecciones propias. SharePoint es custodia documental/evidencia, no origen transaccional ni canal de retorno a Wix.

## Invariantes de intervención

- Cero APIs, rutas, colecciones, cifras, estados o resultados inventados. Si no se inspeccionó o ejecutó, marcar `[No comprobado]`.
- Diferenciar `[Verificado en código]`, `[Ejecutado en CI/offline]`, `[Ejecutado en Wix Runtime/tenant]`, `[Confirmado por el propietario]` y `[Diseñado/propuesto]`.
- Una sola lógica de dominio para pruebas y operación. Fixtures/adaptadores sustituyen dependencias y efectos externos, nunca reglas.
- Importes en céntimos enteros; idempotencia, locks liberables, correlación y ledgers append-only. No asumir atomicidad multi-documento de Wix Data.
- No duplicar en CMS reservas, pedidos, pagos, catálogo o inventario gobernados por Wix Apps.
- No habilitar cargos/capturas bancarias reales ni remisiones AEAT no autorizadas. SIF/Veri*Factu separado hasta aceptación aplicable.
- Toda escritura externa incierta requiere read-back/reconciliación; nunca retry ciego.
- No afirmar despliegue, Runtime, permiso efectivo, configuración Power Automate o E2E por la mera existencia de código, workflow, conexión o secreto.

## Documentos canónicos

| Necesidad | Documento |
|---|---|
| Rol y comportamiento del agente | [AGENTE](../AGENTE.md) |
| Política documental | [DOCUMENTATION-POLICY](DOCUMENTATION-POLICY.md) |
| Estado, SHA, CI, Wix y pendientes | [STATE-NOW](STATE-NOW.md) |
| Directrices de ejecución | [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) |
| Arquitectura e invariantes | [PROJECT-CANON](PROJECT-CANON.md) |
| TPV/Cierre Z | [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) |
| QA y efectos externos | [QA-TESTING-POLICY](QA-TESTING-POLICY.md) |
| Gates GO/NO-GO | [RELEASE-READINESS](RELEASE-READINESS.md) |
| Pendientes operativos | [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) |
| Índice por materia | [INDEX](INDEX.md) |

## Protocolo de trabajo

1. Leer AGENTE, AI-CONTEXT y STATE-NOW; consultar estado vivo de PR, ramas y workflows.
2. Identificar productor, consumidor, persistencia, efectos externos, tests y contrato afectado.
3. Formular diagnóstico con archivo, símbolo, causa raíz y nivel de certeza.
4. Aplicar cambio mínimo; revisar diff real y ejecutar tests offline disponibles.
5. Separar CI, smoke público, Preview, Runtime, integraciones y fiscalidad.
6. Actualizar solo fuentes rectoras afectadas; no duplicar métricas ni listas de tareas.
7. No fusionar PR sin checks requeridos verdes sobre el SHA exacto, diff revisado y autorización explícita del propietario.
