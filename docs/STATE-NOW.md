# Estado actual — Marian Madrid

**Corte:** 2026-12-08.  
**Repositorio:** `nachoortegazgz/marianmadridz`.  
**Rama de referencia:** `main`.  
**Merge commit de código PR #1036:** `4f418209eccb9a5e4bcea549b1a16ad6bfba3705`. Después se añadieron commits documentales a `main`; consultar el HEAD vivo en GitHub.  
**Release:** **NO-GO comercial**.

Este documento es la única fuente del estado vivo. Las métricas, SHA, ejecuciones y estados de PR anteriores quedan obsoletos salvo que se citen expresamente como evidencia histórica.

## 1. Integración más reciente

**PR #1036 — mvp: release preparation — Bookings, TPV and fiscal configuration**

- URL: https://github.com/nachoortegazgz/marianmadridz/pull/1036
- Estado: MERGED.
- Rama origen: `mvp/release-prep`.
- HEAD esperado al fusionar: `c620cbdba888afeafacb1108d1e8a0049e74c194`.
- Método: merge commit.
- Commit resultante: `4f418209eccb9a5e4bcea549b1a16ad6bfba3705`.
- Resultado literal de GitHub: `Pull Request successfully merged`.

Alcance integrado: correcciones de reservas duales y TPV, endurecimiento de writers/seguridad, separación entre pago confirmado y recuperación fiscal, seeder de configuración SIF opcional y validaciones contractuales. El workflow `.github/workflows/backend-offline-quality.yml` no contiene comandos `wix uninstall/install`; el trigger push específico de `mvp/release-prep` fue retirado.

## 2. CI del merge

Ejecuciones asociadas al push de merge commit:

| Control | Run | Estado observado |
|---|---:|---|
| Backend offline quality gates | [47951407518](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47951407518) | SUCCESS |
| Secret scanning / Gitleaks full-history | [47951407556](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47951407556) | SUCCESS |

Checks previos sobre el HEAD exacto de la rama fusionada `c620cbdba888afeafacb1108d1e8a0049e74c194`:
- Backend quality gates [47950468270](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47950468270): SUCCESS.
- Gitleaks full-history scan [47950468289](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47950468289): SUCCESS.

**Salida literal del run 47951407518:** suite offline completa = 123 suites / 1.101 PASS / 0 FAIL; los tres verificadores SDK (eCommerce cart, eCommerce order transactions y TPV native SDK) finalizaron SUCCESS; ESLint finalizó SUCCESS. El job Backend quality gates y Gitleaks full-history del merge commit finalizaron SUCCESS.

## 3. Estado técnico y límites

- [Verificado en código] El cambio está integrado en `main` en el SHA indicado.
- [Ejecutado en CI/offline] Los dos workflows previos del HEAD fusionado finalizaron SUCCESS; la ejecución Backend quality gates del merge estaba IN_PROGRESS en la última lectura.
- [No comprobado] No se ha ejecutado Wix Preview ni Wix Runtime como parte de esta fusión.
- [No comprobado] No se acredita que el código de `main` esté sincronizado/desplegado en el sitio publicado.
- [No comprobado] No se ha ejecutado E2E autenticado TPV, reserva simple/dual, ciclo de caja/Cierre Z ni read-back de persistencia en Wix Runtime.
- [Verificado en Wix CMS, 2026-12-08] MapaStaff revision 144 contiene 52 campos; los cinco campos SIF ausentes se añadieron y se confirmaron mediante read-back consistente.
- [Verificado en Wix CMS, 2026-12-08] Consulta consistente de MapaStaff: 7 items, ninguno con `recordType=CONFIG_SISTEMA` (proyección limitada a IDs, recordType y schemaVersion; sin leer datos fiscales personales).
- [No comprobado / pendiente] No se ha creado CONFIG_SISTEMA_FISCAL; no se han persistido placeholders, no se han habilitado writers fiscales ni Veri*Factu.
- [No comprobado] No se ha completado el permiso site-specific Graph, configuración de secretos ni upload/read-back real de SharePoint.
- [No comprobado] Hardware TPV y aceptación operativa no verificados.

## 4. Pendientes rectores

1. Consultar el resultado final del run [47951407518](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47951407518) y registrar sus jobs/salidas literales.
2. Completar la verificación Runtime read-only publicada y el E2E autenticado según los runbooks vigentes, sin confundir presencia del runner con ejecución.
3. Cerrar discrepancias y recuperaciones TPV/Orders/Bookings solo con correlación de origen y evidencia; no reintentar compensaciones históricas a ciegas ni modificar ledgers/cierres append-only.
4. Completar la configuración SIF según DEPLOYMENT-PENDING-CHECKLIST: obtener NIF/razón social validados y declaración responsable del productor; confirmar los indicadores y fecha real; ejecutar el seeder Admin y read-back consistente. Los cinco campos físicos de MapaStaff ya están creados (revision 144). No admitir NIF/fechas ficticios ni activar Veri*Factu por el alta del registro.
5. Completar permisos Graph site-specific, secretos Wix y prueba controlada de SharePoint.
6. Validar fiscalidad, facturación, obligaciones laborales y hardware con evidencia y responsables competentes antes de cualquier GO comercial.

## 5. Invariantes operativas

- Wix Apps gobierna sus dominios nativos; Wix CMS gobierna entidades y proyecciones propias; GitHub gobierna el código versionado.
- No inferir despliegue Wix desde GitHub.
- No inferir Runtime PASS, conciliación, conformidad fiscal o GO comercial desde CI offline.
- Una sola lógica de dominio para pruebas y operación; fixtures/adaptadores sustituyen dependencias externas, no reglas.
- No añadir filtros paralelos de usuario/rol al TPV contra la decisión vigente del propietario.
- Cierre Z manual y arqueo separado por medio de pago.
- No borrar ni sobrescribir ledgers, movimientos contabilizados o cierres finalizados; corregir mediante eventos trazables append-only.
- No autorizar cargos bancarios reales ni remisiones AEAT no aprobadas.

**Decisión vigente: NO-GO comercial.**

## 6. Documentación rectora

- [AI-CONTEXT](AI-CONTEXT.md): entrada consultiva compacta.
- [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md): reglas de intervención.
- [PROJECT-CANON](PROJECT-CANON.md): arquitectura e invariantes.
- [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md): contrato TPV y Cierre Z.
- [QA-TESTING-POLICY](QA-TESTING-POLICY.md): QA y efectos externos.
- [RELEASE-READINESS](RELEASE-READINESS.md): gates GO/NO-GO.
- [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md): tareas pendientes.
- [PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK](PUBLISHED-SITE-READONLY-SMOKE-RUNBOOK.md): smoke público read-only.
- [PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK](PUBLISHED-SITE-AUTHENTICATED-TPV-RUNBOOK.md): TPV autenticado.
- [ESQUEMA_CMS](ESQUEMA_CMS.md): referencia de esquema; no sustituye lectura CMS actual.
