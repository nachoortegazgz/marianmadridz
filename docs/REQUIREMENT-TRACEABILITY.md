# Trazabilidad canónica — requisito, código, pruebas y aceptación

**Corte:** 2026-12-28 · **Base funcional revisada:** `main@3812332c97e9810f96fdc609f5ac766590b0aa7d`  
**Fuente única del estado:** [STATE-NOW](STATE-NOW.md).

## 1. Reglas de lectura

- **CODE:** implementación localizada en el SHA indicado.
- **OFFLINE/CI:** pruebas automatizadas ejecutadas en el SHA indicado.
- **TENANT:** configuración o permisos leídos en proveedor/tenant en fecha concreta.
- **RUNTIME:** ejecución real de código en Wix.
- **E2E/READ-BACK:** entrada, autorización, persistencia, lectura posterior y conciliación verificadas.
- **NOT RUN / BLOCKED:** no existe evidencia suficiente o falta una precondición.
- Implementado en código no equivale a aceptado en Runtime.

## 2. Matriz de requisitos

| Dominio | Decisión vinculante | Implementación principal | Pruebas / contrato | Estado |
|---|---|---|---|---|
| TPV MEMBER | Roles exactos `ROL MIEMBROS STAFF` / `ROL MIEMBROS PROPIETARIO`; sistema Admin | `security.js`, `tpvMemberRolesCore.js`, guard central | `tpv.member-roles.core.test.mjs`, `tpv.member-role-auth.integration.test.mjs`; PR #1637 | CODE + CI PASS; Runtime por identidad NOT RUN |
| TPV USER | Autorización mediante `currentMember.getRoles()`; Wix devuelve roles de miembro + Admin a propietarios/colaboradores con permisos administrativos y rechaza otras identidades USER. Precedencia `ADMIN > PROPIETARIO > STAFF`; Bookings Staff solo atribución | `security.js`, `tpvMemberRolesCore.js`, `tpvOperatorContext.js` | `tpv.member-roles.core.test.mjs`, `tpv.member-role-auth.integration.test.mjs`, contratos de identidad/WebMethods | CODE + CI; Runtime NOT RUN |
| TPV manager-only | Cierre Z/migraciones solo propietario/Admin | `requireTpvMarianManager` y WebMethods | contratos TPV roles | CODE + CI PASS; Runtime NOT RUN |
| Anotaciones QA | `QAE2ESimulaciones` NATIVE; datos sintéticos allowlisted, sin PII/payloads; sin modo Draft ni bypass de hooks | `qaE2eAnnotations.web.js`, `qaE2eAnnotationsCore.js`, `dataAccess.js::insertItem/removeQaE2eAnnotation`, política CMS ordinaria | `qa-e2e-annotations.contract.test.mjs`, `qa-e2e-annotations.core.test.mjs`, [contrato](architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md) | CODE en PR de refactor; CI y Runtime pendientes |
| F1/F2 indivisible | F1 reservable/pagada; F2 interna no reservable; mismo recurso; inicio F1.end + exposiciónDuracion | `bookingSaga.js`, `bookingCore.js`, `citasManager.web.js`, journal/reconciliación | `citasManager.dual-reschedule-journal.test.mjs`, `citasManager.dual-reschedule-locking.test.mjs`, suites duales | CODE + CI PASS; Writer V2/reschedule/cancel Runtime NOT RUN |
| F1/F2 catálogo Wix | F1 online; F2 oculta/no online; reschedule nativo deshabilitado y cancelación 24h preservada | configuración Wix leída/modificada en corte documentado | read-back 48/48 en auditoría PR #1637 | TENANT read-back documentado PASS; lifecycle Runtime NOT RUN |
| TPV venta/pago | Un pedido/venta; parciales secuenciales; efectivo, tarjeta externa, Bizum; sin captura PSP | `tpvVentas.web.js`, `tpvNativeCommerce.js`, cores de preparación/resolución | suites Layer 1/2 y contratos TPV | CODE + CI PASS en head PR #1637; Runtime NOT RUN |
| Caja/Cierre Z | Ledger append-only; CajaActual proyección; único writer Z; HistoricoCierresZ read-only; segundo recuento prevalece | `tpvCaja.web.js`, `tpvCierres.web.js`, `tpvCierresCore.js`, `tpvRepository.js` | `tpv.z-close-session.regression.test.mjs`, contratos ledger/caja | CODE + CI PASS. Tenant read-only 24-12: CajaActual=0; MovimientosCaja=1 QA not-projected; TransaccionesTPV=8 simulated QA; ControlOperativo sin lock TPV/FISCAL. Bootstrap/open 300 EUR, concurrencia/read-back/cierre Runtime NOT RUN |
| CMS propio ordinario | DAL único, validaciones y hooks de dominio; sin modo Draft ni CRUD administrativo paralelo | `dataAccess.js`, `dataAccessPolicy.js`, `data.js`; writer QA específico `qaE2eAnnotations.web.js` | contratos CMS ordinarios, singleton, append-only y anotaciones QA | CODE + CI; Runtime de permisos y operaciones específicas NOT RUN |
| Graph minimización | No rawPayload; proyección allowlisted y fallo cerrado para campos restringidos pendientes de revisión | `exports/sharePointSync.js`, proyecciones Wix CMS/native, `sharePointGraph.js` | `sharePointSync.test.mjs`, contratos Graph/QA | CODE + CI PR #2074 PASS; ruta/ACL app-only, upload/read-back SHA desde Wix Runtime y conciliación E2E NOT RUN |
| Sync general | Runner incremental sin bandera global; cron horario invoca `runSharePointSync`; configuración de límites/locks permanece | `exports/sharePointSync.js`, `crons.js`, `jobs.config` | `sharePointSync.test.mjs`; PR #2074 | CODE + CI PR #2074 PASS; ejecución Wix Runtime, Graph app-only write/read-back SHA y conciliación E2E NOT RUN |
| AEAT/Veri*Factu | Fuera del MVP operativo; solo TEST_EXTERNAL; producción bloqueada | módulos fiscales separados | contratos fiscales y [snapshot](architecture/AEAT-CANONICAL-FISCAL-SNAPSHOT.md) | aislado; aceptación legal/fiscal fuera del MVP |
| Power Automate | Solo alertas/conciliación; no extrae Wix ni escribe archivos/libros | arquitectura externa | [arquitectura Wix→M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) | decisión vigente; tenant/flows no revalidados |

## 3. CI verificado

- HEAD `main@4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c`: Backend quality gates SUCCESS y Markdown local links SUCCESS.
- Head exacto PR #1637 `531838142dcdc788e0b215611c8295ef9b49080e`: Backend quality gates, Wix platform guards y Documentation quality SUCCESS.
- En ese head: Layer 1 61 suites / 758 PASS; Layer 2 45 suites / 397 PASS; suite offline 189 suites / 1.525 PASS; 0 fallos.
- No afirmar que esos recuentos se ejecutaron localmente sobre el SHA de merge #1638.

## 4. Secuencia obligatoria de cierre

1. Resolver precondiciones Runtime y automatizaciones antes de E2E.
2. Validar TPV RBAC con identidades MEMBER/USER positivas y negativas.
3. Validar create/read/cleanup exacto de anotaciones QA CMS con permisos y read-back.
4. Disponer de entorno Bookings no productivo válido y verificar lifecycle F1/F2, expiración y pago tardío.
5. Validar TPV, caja, concurrencia, arqueo X, cierre Z e histórico con read-back.
6. Validar Graph desde Wix Runtime mediante ruta/ACL app-only, upload/read-back/checksum y conciliación; el cron general ya no depende de la antigua bandera global.
7. Verificar operaciones CMS ordinarias y proyecciones CitasF2 sin alterar reservas nativas ni históricos por heurística.
8. Mantener AEAT/Veri*Factu aislado y producción fiscal bloqueada.
9. Actualizar [STATE-NOW](STATE-NOW.md) solo con evidencia observada, SHA, entorno, identidad y resultado.

## 5. Snapshot previo

La matriz anterior se conserva íntegra en [archive/REQUIREMENT-TRACEABILITY-2026-12-23-pre-consolidation.md](archive/REQUIREMENT-TRACEABILITY-2026-12-23-pre-consolidation.md). Las auditorías fechadas conservan su propio SHA y alcance; no gobiernan el estado actual.


## 2. CMS ordinario y discrepancias historicas

La implementación vigente no incluye mantenimiento Draft, scopes durables ni CRUD administrativo paralelo. Los documentos/auditorías Draft fechados se conservan únicamente como historial y no son contratos operativos. Las operaciones CMS se rigen por el DAL ordinario, validaciones, hooks, políticas de colección y permisos Wix. La aceptación Runtime de permisos y operaciones sigue pendiente.


## 6. M365 RAW hallazgo de wiring y bloqueo de persistencia

> **Ancla de compatibilidad para documentación histórica.** RawSourceOutbox y el circuito RAW anterior están retirados y no deben recrearse. El estado vigente del exportador Graph, minimización de datos, flags cerrados y QA annotations está en [STATE-NOW](STATE-NOW.md) y en la [arquitectura Wix→M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md). La ausencia de upload/read-back Runtime sigue siendo un bloqueo de aceptación; no se reactiva ningún writer.
