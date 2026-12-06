# AI-ENTRYPOINT — Marian Madrid

**Revisión:** 2026-12-06 · **Repositorio:** `nachoortegazgz/marianmadridz` · **Plataforma:** Wix Editor clásico + Velo + JavaScript SDK V2.

**DIRECTRIZ DE ORO:** `www.marianmadrid.es` es el único sitio QA del proyecto, accesible por su dominio público, sin clientes reales, sin actividad comercial y sin registros operativos reales. Toda actividad y dato operativo del proyecto es QA/sintético. No volver a tratarlo como un negocio activo ni añadir cautelas por actividad comercial. Solo el propietario puede cambiar esta clasificación.  
**Baseline funcional revisado:** `41c3354f75c249fb5d29a07eab356b20a16711f3`; consolidación documental PR #936: `086b7abb3d8e22f947981e9351c5bdede877c78c`. CI offline y secret scanning SUCCESS en el baseline; 0 PR abiertas tras el merge.  
**Release:** NO-GO comercial. Runtime Wix, sincronización Git↔Wix y conciliación CMS actual no comprobados.

## Orden de lectura

1. [STATE-NOW](STATE-NOW.md) — estado resumido, SHA, CI y bloqueadores vigentes; distingue main de PR #966 pendiente de merge.
2. [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) — autoridad y reglas de ejecución.
3. [QA-TESTING-POLICY](QA-TESTING-POLICY.md) — directriz de oro, identidad QA, marcador y efectos externos.
4. [PROJECT-CANON](PROJECT-CANON.md) — arquitectura e invariantes.
5. [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) — contrato TPV.
6. [RELEASE-READINESS](RELEASE-READINESS.md) — gates GO/NO-GO.
7. [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md) — siete hitos restantes y criterios de cierre.
8. [MVP-CLOSEOUT-PLAN](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md) — procedimientos técnicos históricos que sigan vigentes.
9. [GEMINI-AUDIT-TRACKER](GEMINI-AUDIT-TRACKER.md) — contraste de hallazgos de la auditoría original.
10. [INDEX](INDEX.md) — catálogo y archivo histórico.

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

La visibilidad de la página TPV se configura mediante roles nativos Wix. Los WebMethods aplican `Permissions.SiteMember`; no duplicar RBAC por rol en HTML. La visibilidad de página no debe interpretarse como autorización de dominio de los WebMethods. Verificar el contrato vigente en código y documentación antes de cambiarlo.

## Evidencia y certeza

- `[Verificado en código]`: inspección directa del SHA indicado.
- `[CI offline PASS]`: workflow completado y logs asociados al SHA.
- `[Ejecutado en Wix Preview/Runtime]`: ejecución autenticada real con entorno, identidad, caso y read-back.
- `[No comprobado]`: ausencia de evidencia suficiente.

No inventar APIs, rutas, colecciones, cifras ni ejecuciones. No declarar GO comercial por CI offline.
