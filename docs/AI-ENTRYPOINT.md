# AI-ENTRYPOINT — Marian Madrid

**Revisión:** 2026-12-07 · **Repositorio:** `nachoortegazgz/marianmadridz` · **Plataforma:** Wix Editor clásico + Velo + JavaScript SDK V2.

**DIRECTRIZ DE ORO:** `www.marianmadrid.es` es el único sitio QA designado por el propietario; los datos/operaciones de prueba son sintéticos. Wix CLI Preview y su workflow han sido retirados. Las PR ejecutan gates offline; el smoke del sitio publicado es read-only y no se ejecuta en PR. La clasificación QA solo cambia por orden expresa del propietario.

**HEAD observado en main:** `8806d0e394e42757923159a8f7b64637a8734ed1`. La candidata #999 pasó 120 suites / 1.085 PASS / 0 FAIL en run 47818064216 (SHA `25e5cae...`), Layer 1 538/0, Layer 2 296/0, tres verificadores SDK y ESLint SUCCESS. El guard POS y `CRON-FISCAL-RECOVERY-05` están incluidos en esa ejecución. **Release: NO-GO comercial.** GitHub main no acredita código instalado en Wix.

## Orden de lectura

1. [STATE-NOW](STATE-NOW.md) — HEAD, runs actuales, bloqueadores y certeza.
2. [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md) — tareas operativas pendientes.
3. [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) — autoridad y reglas de ejecución.
4. [QA-TESTING-POLICY](QA-TESTING-POLICY.md) — sitio QA, identidad, marcador y efectos externos.
5. [PROJECT-CANON](PROJECT-CANON.md) — arquitectura e invariantes.
6. [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) — contrato TPV.
7. [RELEASE-READINESS](RELEASE-READINESS.md) — gates GO/NO-GO.
8. [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md) — secuencia y criterios de cierre.
9. [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md) — smoke público read-only y límites de aceptación.
10. [PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK](PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md) — runner TPV autenticado; read-only por defecto y escrituras protegidas.
10. [INDEX](INDEX.md) — catálogo y archivo histórico.

## Autoridad

- El propietario es SSOT para alcance, prioridades, decisiones funcionales y autorización.
- Documentación oficial Wix gobierna contratos Wix; BOE/AEAT gobiernan fiscalidad; inspección del código y pruebas gobiernan lo implementado.
- GitHub es SSOT del código versionado, no de lo desplegado en Wix.
- Wix Apps gobierna sus entidades nativas; Wix CMS las entidades propias; SharePoint custodia evidencias cuando transporte y permisos estén configurados y probados.
- Los documentos históricos conservan contexto, no instrucciones operativas. Ante conflicto, prevalecen las directrices y políticas vigentes por dominio y el estado actual.

## Arquitectura resumida

- Capa 0: seguridad, configuración, validación, normalización, errores, DAL y persistencia.
- Capa 1: Bookings V2 como autoridad nativa de reservas; CMS propio como correlación/proyección reconciliable.
- Capa 2: TPV, Orders, pagos, ledger, caja, cierres y fiscalidad; hechos separados y conciliables.
- Capa 3: auditoría, exportación y custodia de evidencia.

## Método de intervención

1. Consultar main, PR, issues y workflows actuales; no reutilizar SHA o métricas de documentos antiguos.
2. Inspeccionar productor, consumidor, persistencia y tests del contrato afectado.
3. Corregir causa raíz con parche mínimo y tests contractuales.
4. Revisar diff y CI offline del SHA final; el smoke público solo se ejecuta fuera de PR. No confundir CI offline, smoke read-only y Runtime E2E.
5. Antes de mutar CMS, obtener snapshot read-only actual, correlacionar origen y definir read-back/compensación.
6. Actualizar STATE-NOW, RELEASE-READINESS y DEPLOYMENT-PENDING-CHECKLIST solo con evidencia comprobada.

## Decisión TPV de seguridad

La página TPV usa visibilidad nativa Wix. Los WebMethods TPV v3 declaran `Permissions.Anyone` y no aplican guards de identidad, token, siteId, rol o `MapaStaff`. `auth.getTokenInfo()` solo se usa para atribución opcional. La invocación directa de WebMethods fuera de la página es técnicamente posible y está aceptada expresamente por el propietario. No reintroducir filtros paralelos.

## Evidencia y certeza

- `[Verificado en código]`: inspección directa del SHA indicado.
- `[Ejecutado en GitHub Actions]`: log de workflow y SHA exactos.
- `[Ejecutado en sitio publicado/Runtime]`: ejecución real con entorno, identidad QA, caso y read-back. Wix Preview queda retirado.
- `[No comprobado]`: ausencia de evidencia suficiente.

No inventar APIs, rutas, colecciones, cifras ni ejecuciones. No declarar GO comercial por CI offline.
