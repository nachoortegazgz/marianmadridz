# AI-ENTRYPOINT — Marian Madrid

**Vigencia:** 2026-12-04 · **Repositorio:** `nachoortegazgz/marianmadridz` · **Rama principal:** `main` · **HEAD main al abrir PR #930:** `517615e178287001b883a63448f08d174cf31908` (docs-only PR #929) · **Baseline funcional:** `fa4d457c384e8f617865badce6260cf911c4cd7d` · **PR #927:** MERGED.  
**Plataforma:** Wix Editor clásico + Velo + JavaScript SDK V2.  
**Estado:** CI offline 116 suites / 1.028 PASS / 0 FAIL; Runtime no acreditado; #416/#209/#211/#164 abiertos; release comercial NO-GO.  
**Plan vigente:** [MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md).

## Decisión TPV vigente

La página TPV usa visibilidad nativa Wix: cualquier miembro con cualquier rol asignado puede verla; miembros sin rol no ven la entrada. Los diez WebMethods TPV v3 usan `Permissions.SiteMember`; no añadir RBAC por rol/MapaStaff en HTML o backend. Wix no propaga los roles de página a WebMethods: cualquier miembro autenticado puede invocar directamente un método si conoce su contrato. Ver `STATE-NOW.md` y `TPV-UNIFIED-FLOW.md`.

## Lectura obligatoria
1. [STATE-NOW](STATE-NOW.md) — estado y pendientes vigentes.
2. [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) — reglas operativas maestras.
3. [QA-TESTING-POLICY](QA-TESTING-POLICY.md) — sitio QA, marcador, trazabilidad y efectos externos.
4. [PROJECT-CANON](PROJECT-CANON.md) — autoridad y arquitectura.
5. [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) — contrato TPV.
6. [RELEASE-READINESS](RELEASE-READINESS.md) — gates GO/NO-GO.
7. [GEMINI-AUDIT-TRACKER](GEMINI-AUDIT-TRACKER.md) — análisis punto a punto de la auditoría raíz.
8. [INDEX](INDEX.md) — catálogo y archivo documental.

## Autoridad
- El propietario es SSOT para alcance, prioridades, decisiones funcionales y autorización.
- Documentación oficial Wix gobierna contratos de Wix; BOE/AEAT gobiernan fiscalidad; inspección del código gobierna lo implementado.
- GitHub es SSOT del código versionado, no de lo desplegado en Wix. Un workflow PASS no demuestra Runtime.
- Los documentos históricos conservan contexto, no directrices actuales. Si hay conflicto, prevalecen PROJECT-DIRECTIVES, QA-TESTING-POLICY y el STATE-NOW vigente, según su dominio.

## Arquitectura resumida
- Capa 0: seguridad, configuración, validación, normalización, errores, DAL y persistencia.
- Capa 1: Wix Bookings V2 como autoridad de reservas; CMS propio como correlación/proyección.
- Capa 2: TPV, Orders, pagos, ledger, caja, cierres y fiscalidad; hechos separados y conciliables.
- Capa 3: auditoría, exportación y custodia de evidencia.
- Wix Apps gobierna entidades nativas; Wix CMS entidades propias; GitHub código; SharePoint evidencia.

## Método
Consultar HEAD, PRs y workflows actuales antes de intervenir. Inspeccionar código productor y consumidor. Corregir causas raíz con cambios mínimos. Ejecutar pruebas proporcionales y revisar diff/checks del SHA final. No inventar APIs, rutas, colecciones, métricas o resultados. Etiquetar evidencia como código, CI/offline, Wix Runtime o no comprobada. No declarar GO por CI offline.
