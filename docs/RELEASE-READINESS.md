# Release readiness — MVP D — 2026-12-18

**Base de main:** `b1cadecbfc35a41b76e8c0ca172152fa6cd38b46`.  
**Alcance autorizado:** ventas + caja + cierre Z (PR #1475, MERGED).  
**Veredicto:** **NO-GO**. Este estado no autoriza publicación Wix, producción, pagos reales, notificaciones ni escritores fiscales.

## GitHub y CI

| Elemento | Estado |
|---|---|
| PR #1475 — MVP D | MERGED · `2ccc50ac5cba2ae00f1e41c9ab96140af5c7f683` |
| PR #1476 — retirada de latches RAW | MERGED · `6bf1a51c02f5b1d514218177544d2e7a7584455f` |
| PR #1474 | CLOSED, NOT MERGED |
| PR #1480 | OPEN · CI verde · no fusionar sin autorización |
| PR #1482 | OPEN · head actual `d43e4f341819c02806d8a03cf77e2f5fea907e3f`; último CI completado en head anterior `e089c09590ff82d2c7b467e98f3c67e86cb70000`: SUCCESS (`50387693972`, `50387693849`); commit actual de etiqueta workflow pendiente de CI · no fusionar sin autorización |
| Main backend quality | SUCCESS · run `50330522972` |
| Main secret scanning | SUCCESS · run `50330522960` |
| Main documentation quality | SUCCESS · run `50330523071` |

CI offline no demuestra sincronización Wix Editor, Runtime ni persistencia E2E.

## Gates de código y configuración

| Control | Estado verificado en main |
|---|---|
| `RAW_SOURCE_CAPTURE_MODE` | Retirado |
| `EXTERNAL_INTEGRATION_READ_ONLY` | Retirado |
| `rawCaptureWindow.web.js` | Retirado |
| `FISCAL_EXTERNAL_INTEGRATION_READ_ONLY` | `true` |
| `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED` | `false` |
| `AEAT_TPV_FISCAL_WRITES_ENABLED` | `false` |
| `LEGACY_CAJAS_FISCAL_WRITES_ENABLED` | `false` |
| `STAFF_CLOCKING_CONFIG.WRITES_ENABLED` | `false` |
| `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED` | `false` |

No tocar los módulos AEAT ni modificar los gates fiscales.

## Contrato de permisos TPV

[V] En `b1cadecbfc35a41b76e8c0ca172152fa6cd38b46`:

- WebMethods TPV: `Permissions.Anyone` como permiso de transporte.
- Guard operativo: `requireTpvStaffCollaboratorAccess`, directamente o a través de `resolveTpvContext`.
- Guard adicional de gerente: `requireTpvMarianManager` para Cierre Z y migraciones administrativas.
- `getTpvIdentityContext` solo resuelve identidad de atribución.
- `src/backend/security.web.js:87-93` usa `Permissions.SiteMember` para ZONA MARIAN; no es el contrato TPV.
- Member/no-Member en Wix Runtime: **NOT RUN**.

## Gates MVP D

| Gate | Estado |
|---|---|
| Publicación previa y Test Site disponible HTTP 200 | NOT RUN / BLOCKED_OPERATOR |
| Storage state staff y non-staff + Actions Secrets | BLOCKED_OPERATOR |
| Wix Test Site read-only E2E | NOT RUN |
| QA marker obligatorio en todos los writers | FAIL en inspección estática: hay rutas que aceptan marker vacío; requiere fix + regresión |
| Idempotencia/locks/read-back | CODE VERIFIED PARTIAL; Runtime/concurrencia real NOT RUN |
| Bridge `event.origin` + nonce en ambos extremos | PARTIAL: Wix `onMessage` expone `event.data`, no un origen autenticable |
| Céntimos enteros/helpers canónicos | CODE VERIFIED |
| Ausencia de ramas `modoTest` en código TPV | No se localizaron coincidencias en la búsqueda de código; no equivale a test Runtime |
| `WIX_TPV_E2E_MODE` | Selector del workflow/runner presente; ejecución NOT RUN |
| Backend ≤500 LOC / onboarding ≤30 min / README ≤20 líneas | NOT VERIFIED en este SHA |

La lista [Derivado] de diez criterios está en [MVP-TPV](mvp-tpv/MVP-TPV.md); no se encontró una lista canónica previa en QA-TESTING-POLICY, RELEASE-READINESS, WIX-RUNTIME-E2E-RUNBOOK ni qa/. Los estados se actualizan con evidencia, no por inferencia.

## Wix Test Site — precondiciones

- Workflow: `.github/workflows/wix-preview-sandbox-tpv.yml`, manual, `read-only` por defecto.
- URL: `https://www.marianmadrid.es/tpv?rc=test-site`.
- Test Site comparte CMS con Published; no declarar aislamiento físico. Antes de cualquier write, proteger crons, eventos backend, automatizaciones, notificaciones y proveedores externos. El workflow de `main` aún exige `WIX_TPV_ISOLATED_CMS_CONFIRMED=YES`, falso para este Test Site. La PR #1482 incorpora `WIX_TPV_SHARED_CMS_MUTATIONS_GUARDED`; el booleano es una atestación, no ejecuta la protección. B4 exige evidencia de qué jobs programados y mutaciones backend de Published se protegieron/pausaron y read-back del estado real durante toda la ventana.
- [V] 2026-12-19: `www.marianmadrid.es` no está conectado al sitio Wix; la raíz y `/tpv?rc=test-site` muestran “This domain isn't connected to a site”. B3/B4 bloqueados aguas arriba. No generar storage states ni dispatch hasta confirmación del operador.
- Precondiciones ordenadas: conectar dominio → publicar sitio con jobs/mutaciones de Published realmente protegidos o pausados → sincronizar Wix Editor al SHA elegido → generar storage states reales → ejecutar B3.
- B3 read-only exige sesión staff ADMIN con Bookings Staff CONNECTED y sesión non-staff de un miembro Wix sin Bookings Staff conectado para QA-001. El workflow requiere `CLI_API_KEY`, `WIX_TPV_STORAGE_STATE_JSON` y `WIX_TPV_NON_STAFF_STORAGE_STATE_JSON`. El staff de B4 debe ser ADMIN porque `requireTpvMarianManager` protege Cierre Z.
- Cliente QA y secretos `WIX_QA_CUSTOMER_NAME/EMAIL/PHONE` solo son necesarios para el modo e2e; no usar para B3 read-only.

## SharePoint / Power Automate — paralelo, no gating MVP D

- Biblioteca RAW y flujos PA no forman parte del alcance de aceptación del MVP D.
- PR #1480 sigue OPEN. Registra PA-05 QA run `08584039966144063934723146740CU15`; no fusionar sin autorización.
- Los cuatro índices únicos de las listas SharePoint: **NO VERIFICADOS**. La existencia de las listas o sus columnas no acredita que el índice esté configurado; requiere read-back Graph de la definición.
- Particiones 2027/01 corresponden al aprovisionamiento PowerShell del operador; no duplicar.

## Condición de salida

No cambiar a GO hasta que B3 read-only y B4 write QA- pasen con artefactos Runtime, read-back de CMS, concurrencia/idempotencia y permisos Member/no-Member contrastados con el contrato anterior; además de la aceptación operativa/fiscal que aplique y autorización explícita del propietario. No ejecutar B4 antes de B3 PASS y autorización. **RELEASE: NO-GO**.
