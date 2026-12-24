# Trazabilidad canónica — requisito, código, pruebas y aceptación

**Corte:** 2026-12-24 06:12 (Europe/Madrid) · **Base:** `main@5c6742de8250ea4ee4a23aa6419c8b9de28038b4`  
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
| TPV MEMBER | Rol STAFF por ID Wix exacto `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc` (título visible `STAFF MIEMBROS ROL`); rol PROPIETARIO y sistema Admin | `security.js`, `tpvMemberRolesCore.js`, guard central | `tpv.member-roles.core.test.mjs`, `tpv.member-role-auth.integration.test.mjs`; PR #1637 | CODE + CI PASS; Runtime por identidad NOT RUN |
| TPV USER | Colaborador Bookings Staff y allowlist `ROL_WEBSITE`; USER Admin es manager | `security.js`, `staff.js` | contratos de identidad/WebMethods | CODE + CI PASS; Runtime NOT RUN |
| TPV manager-only | Cierre Z/migraciones solo propietario/Admin | `requireTpvMarianManager` y WebMethods | contratos TPV roles | CODE + CI PASS; Runtime NOT RUN |
| Anotaciones QA | `QAE2ESimulaciones` NATIVE; datos sintéticos allowlisted, sin PII/payloads | `qaE2eAnnotations.web.js`, `qaE2eAnnotationsCore.js`, scope CMS | `qa-e2e-annotations.contract.test.mjs`, `qa-e2e-annotations.core.test.mjs`, [contrato](architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md) | CODE + CI PASS; create/read/cleanup Runtime NOT RUN |
| F1/F2 indivisible | F1 reservable/pagada; F2 interna no reservable; mismo recurso; inicio F1.end + exposiciónDuracion | `bookingSaga.js`, `bookingCore.js`, `citasManager.web.js`, journal/reconciliación | `citasManager.dual-reschedule-journal.test.mjs`, `citasManager.dual-reschedule-locking.test.mjs`, suites duales | CODE + CI PASS; Writer V2/reschedule/cancel Runtime NOT RUN |
| F1/F2 catálogo Wix | F1 online; F2 oculta/no online; reschedule nativo deshabilitado y cancelación 24h preservada | configuración Wix leída/modificada en corte documentado | read-back 48/48 en auditoría PR #1637 | TENANT read-back documentado PASS; lifecycle Runtime NOT RUN |
| TPV venta/pago | Un pedido/venta; parciales secuenciales; efectivo, tarjeta externa, Bizum; sin captura PSP | `tpvVentas.web.js`, `tpvNativeCommerce.js`, cores de preparación/resolución | suites Layer 1/2 y contratos TPV | CODE + CI PASS en head PR #1637; Runtime NOT RUN |
| Caja/Cierre Z | Ledger append-only; CajaActual proyección; único writer Z; HistoricoCierresZ read-only; segundo recuento prevalece | `tpvCaja.web.js`, `tpvCierres.web.js`, `tpvCierresCore.js`, `tpvRepository.js` | `tpv.z-close-session.regression.test.mjs`, contratos ledger/caja | CODE + CI PASS. Tenant read-only 24-12: CajaActual=0; MovimientosCaja=1 QA not-projected; TransaccionesTPV=8 simulated QA; ControlOperativo sin lock TPV/FISCAL. Bootstrap/open 300 EUR, concurrencia/read-back/cierre Runtime NOT RUN |
| CMS Draft | Allowlist y scope server-side durable; hooks por colección | `cmsMaintenance.web.js`, `cmsDraftMaintenancePolicy.js`, `dataAccess.js`, `data.js` | suites CMS Draft/hooks/scope | CODE localizado; lifecycle y permisos Runtime NOT ACCEPTED |
| Graph minimización | No rawPayload ni datos de negocio; QA solo proyección allowlisted | `exports/sharePointSync.js`, `qaE2eAnnotationsCore.js`, config QA | `sharePointSync.test.mjs`, contratos Graph/QA | CODE + CI PASS; ruta/ACL/upload/read-back Runtime NOT RUN |
| Sync general | Motor/cron existen; `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; no activar | `exports/sharePointSync.js`, `crons.js`, config | `sharePointSync.test.mjs` | CODE parcial; worker/cron cerrados; Runtime NOT RUN |
| AEAT/Veri*Factu | Fuera del MVP operativo; solo TEST_EXTERNAL; producción bloqueada | módulos fiscales separados | contratos fiscales y [snapshot](architecture/AEAT-CANONICAL-FISCAL-SNAPSHOT.md) | aislado; aceptación legal/fiscal fuera del MVP |
| Power Automate | Solo alertas/conciliación; no extrae Wix ni escribe archivos/libros | arquitectura externa | [arquitectura Wix→M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) | decisión vigente; tenant/flows no revalidados |

## 3. CI verificado

- HEAD `main@5c6742de8250ea4ee4a23aa6419c8b9de28038b4`: Backend quality gates SUCCESS (run `51513898088`) y Wix platform guards SUCCESS (run `51513898100`). Evidencia limitada a CI del SHA exacto; Runtime y tenant no quedan acreditados.
- Head exacto PR #1637 `531838142dcdc788e0b215611c8295ef9b49080e`: Backend quality gates, Wix platform guards y Documentation quality SUCCESS.
- En ese head: Layer 1 61 suites / 758 PASS; Layer 2 45 suites / 397 PASS; suite offline 189 suites / 1.525 PASS; 0 fallos.
- No afirmar que esos recuentos se ejecutaron localmente sobre el SHA de merge #1638.


### Cambios posteriores y PR pendientes al corte 2026-12-24

- PR #1694 se cerró sin merge por desfase del HEAD comunicado por GitHub; la rama final se presenta en PR #1696. Checks de PR #1696 pendientes sobre su SHA final.

- PR #1671 (eventos Wix nativos/bridge) y #1672 (limpieza de código) están MERGED; PR #1674 (directivas Test Site/CMS LIVE) está MERGED y Documentation quality SUCCESS en su HEAD. El estado actual y sus límites se describen en [STATE-NOW](STATE-NOW.md).
- PR #1690 quedó CERRADA sin merge tras Backend quality gates FAILURE; su propuesta continúa en #1693.
- PR #1693, #1695 y #1698 cerradas sin merge. PR #1699 (HEAD `dfcf8b7933fab8d199d8c7a5a9d2858bc352adcc`) incorpora recuperación EventLog/CajaActual, exclusión de `TPV_LEDGER_SOURCE` en reconciliación y anclas de tests P0 actualizadas. Mantiene payload legacy PRESENCIAL y EventLog ONLINE. Backend quality gates SUCCESS (run `51517696144`) y platform-guards SUCCESS (run `51517696136`) sobre el HEAD exacto; Runtime NOT RUN. La implementación oficial AEAT/SIF permanece separada.
- PR #1700 (HEAD `889ec025d181d61c875c6655b8131ee9bf797e95`) duplica la recuperación EventLog pero elimina el hash legacy presencial y omite excluir `TPV_LEDGER_SOURCE` en reconciliación; bloqueada por comentario de revisión. Preferir #1699, que ya superó CI con ambas protecciones.
- PR #1691 aclara el contrato de pagos en el aviso de interfaz; Backend quality gates SUCCESS.
- PR #1692 corrige wrapper de búsqueda eCommerce y ruta trimestral de paquetes sintéticos SharePoint. Se corrigieron fixture y escape de test; HEAD `16193d8433545d7af2bcf0b52efaf9601c199025`, Backend offline quality gates SUCCESS (run `51516474893`) y platform-guards SUCCESS (run `51516474855`). Graph Runtime NOT RUN. `SHAREPOINT_SYNC_CONFIG.ENABLED=false` permanece como gate.
- No se ha ejecutado Runtime ni E2E nuevo para estos cambios. Una PR abierta y sus tests no constituyen implementación integrada ni aceptación.

## 4. Secuencia obligatoria de cierre

1. Resolver precondiciones Runtime y automatizaciones antes de E2E.
2. Validar TPV RBAC con identidades MEMBER/USER positivas y negativas.
3. Validar create/read/cleanup exacto de anotaciones QA CMS con permisos y read-back.
4. Disponer de entorno Bookings no productivo válido y verificar lifecycle F1/F2, expiración y pago tardío.
5. Validar TPV, caja, concurrencia, arqueo X, cierre Z e histórico con read-back.
6. Validar Graph QA mediante ruta/ACL, upload/read-back/checksum y conciliación; sync general permanece apagado.
7. Cerrar discrepancias CMS Draft y proyecciones CitasF2 sin alterar reservas nativas ni históricos por heurística.
8. Mantener AEAT/Veri*Factu aislado y producción fiscal bloqueada.
9. Actualizar [STATE-NOW](STATE-NOW.md) solo con evidencia observada, SHA, entorno, identidad y resultado.

## 5. Snapshot previo

La matriz anterior se conserva íntegra en [archive/REQUIREMENT-TRACEABILITY-2026-12-23-pre-consolidation.md](archive/REQUIREMENT-TRACEABILITY-2026-12-23-pre-consolidation.md). Las auditorías fechadas conservan su propio SHA y alcance; no gobiernan el estado actual.


## 2. CMS Draft contrato real y discrepancias

> **Ancla de compatibilidad para documentación histórica.** El estado vigente de CMS Draft, scopes, permisos y aceptación Runtime se mantiene en [STATE-NOW](STATE-NOW.md), en la fila CMS Draft de la matriz anterior y en el [contrato QA CMS](architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md). Los diagnósticos de auditorías anteriores se conservan en archive; no implican que la matriz CRUD se haya aceptado en Runtime.

## 6. M365 RAW hallazgo de wiring y bloqueo de persistencia

> **Ancla de compatibilidad para documentación histórica.** RawSourceOutbox y el circuito RAW anterior están retirados y no deben recrearse. El estado vigente del exportador Graph, minimización de datos, flags cerrados y QA annotations está en [STATE-NOW](STATE-NOW.md) y en la [arquitectura Wix→M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md). La ausencia de upload/read-back Runtime sigue siendo un bloqueo de aceptación; no se reactiva ningún writer.
