# AI-ENTRYPOINT — Marian Madrid

**Revisión:** 2026-12-06 · **Repositorio:** `nachoortegazgz/marianmadridz` · **Plataforma:** Wix Editor clásico + Velo + JavaScript SDK V2.

**DIRECTRIZ DE ORO:** `www.marianmadrid.es` es el único sitio QA del proyecto, accesible por su dominio público, sin clientes reales, sin actividad comercial y sin registros operativos reales. Toda actividad y dato operativo del proyecto es QA/sintético. No volver a tratarlo como un negocio activo ni añadir cautelas por actividad comercial. Solo el propietario puede cambiar esta clasificación.  
**HEAD main:** `aa2025a8b03397b11913433e9bd2191042cf6b11` (PR #962, 2026-12-06). CI post-merge: backend offline quality gates run `47595445047` SUCCESS; secret scanning run `47595445028` SUCCESS. PR #963 está abierta y limitada a Capa 3/outbox (CI offline y secret scanning SUCCESS); no forma parte de main. PR #964 es la consolidación documental Draft. PR #965 es Draft para autenticación Wix CLI: su check PR pasó el contrato estático, pero omitió los pasos CLI y Runtime.  
**Release:** NO-GO comercial. Wix Runtime, sincronización Git↔Wix y conciliación CMS actual no comprobados.

## Orden de lectura

1. [STATE-NOW](STATE-NOW.md) — estado resumido, SHA, CI y bloqueadores vigentes; distingue main de PR #966 pendiente de merge.
2. [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) — autoridad y reglas de ejecución.
3. [QA-TESTING-POLICY](QA-TESTING-POLICY.md) — directriz de oro, identidad QA, marcador y efectos externos.
4. [PROJECT-CANON](PROJECT-CANON.md) — arquitectura e invariantes.
5. [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) — contrato TPV.
6. [RELEASE-READINESS](RELEASE-READINESS.md) — gates GO/NO-GO.
7. [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md) — siete hitos restantes y criterios de cierre.
8. [GEMINI-AUDIT-TRACKER](GEMINI-AUDIT-TRACKER.md) — contraste de hallazgos de la auditoría original.
9. [INDEX](INDEX.md) — catálogo y archivo histórico.

## Autoridad

- El propietario es SSOT para alcance, prioridades, decisiones funcionales y autorización.
- Documentación oficial Wix gobierna contratos Wix; BOE/AEAT gobiernan fiscalidad; inspección del código y pruebas gobiernan lo implementado.
- GitHub es SSOT del código versionado, no de lo desplegado en Wix.
- Wix Apps gobierna sus entidades nativas; Wix CMS las entidades propias; SharePoint custodia evidencias cuando el transporte esté configurado y probado.
- Los documentos históricos conservan contexto, no instrucciones operativas. Ante conflicto, prevalecen las directrices y políticas vigentes por dominio y el estado actual.

## Arquitectura resumida

- Capa 0: seguridad, configuración, validación, normalización, errores, DAL y persistencia.
- Capa 1: Bookings V2 como autoridad nativa de reservas; CMS propio como correlación/proyección reconciliable.
- Capa 2: TPV, Orders, pagos, ledger, caja, cierres y fiscalidad; hechos separados y conciliables.
- Capa 3: auditoría, exportación y custodia de evidencia.
- Una sola lógica de dominio para QA y producción; fixtures/adaptadores solo sustituyen efectos externos.

## Método de intervención

1. Consultar main, PR, issues y workflows actuales; no reutilizar SHA o métricas de documentos antiguos.
2. Inspeccionar productor, consumidor, persistencia y tests del contrato afectado.
3. Corregir causa raíz con parche mínimo y tests contractuales.
4. Revisar diff y CI del SHA final; no confundir análisis estático, CI offline, Preview y Runtime.
5. Antes de mutar CMS, obtener snapshot read-only actual, correlacionar origen y definir read-back/compensación.
6. Actualizar STATE-NOW, RELEASE-READINESS y el checklist del hito afectado solo con evidencia comprobada; separar estado de main, PR y Runtime.

## Decisión TPV de seguridad

La página TPV usa visibilidad nativa Wix. Los WebMethods TPV v3 declaran `Permissions.Anyone` y no aplican guards de identidad, token, siteId, rol o `MapaStaff`. `auth.getTokenInfo()` solo se usa para atribución opcional. La invocación directa de WebMethods fuera de la página es técnicamente posible y está aceptada expresamente por el propietario. No reintroducir filtros paralelos.

## Evidencia y certeza

- `[Verificado en código]`: inspección directa del SHA indicado.
- `[CI offline PASS]`: workflow completado y logs asociados al SHA.
- `[Ejecutado en Wix Preview/Runtime]`: ejecución autenticada real con entorno, identidad, caso y read-back.
- `[No comprobado]`: ausencia de evidencia suficiente.

No inventar APIs, rutas, colecciones, cifras ni ejecuciones. No declarar GO comercial por CI offline.
