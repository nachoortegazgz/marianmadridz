# CHAT-HANDOFF — continuidad Marian Madrid

**Corte:** 2026-12-29. STATE-NOW es la única fuente del estado operativo global.

## Objetivo activo
Consolidar avances de código y decisiones aprobadas, corregir deuda demostrada y preparar aceptación Runtime. RELEASE sigue NO-GO.

## Último SHA
- Repo: `nachoortegazgz/marianmadridz`, rama `main`.
- HEAD: `783d076337edede9201803ebc714362f46f33cc4`.
- Último cambio de código: `b86aa43c5a5e6f79770e44df2a4942943b8e6b79` (#2213).
- CI en HEAD documental: Backend offline SUCCESS (`52484281149`), Documentation quality SUCCESS (`52484281172`). En SHA de código: Wix platform guards SUCCESS (`52483828438`), Backend offline SUCCESS (`52483828257`), Documentation quality SUCCESS (`52483828265`).
- Branch protection: la lectura de la rama indica `protected=false`; el endpoint de configuración de protección devuelve 403 al integration. Issue #210 sigue abierta.
- Única PR abierta: #2176. Head `acbc70593b5b685b86483206b084a1a966d35689`; Wix platform guards SUCCESS, Backend offline FAILURE por import inexistente `reconcilePendingTpvSaleInternal`. No fusionar por fallo y por job/writer financiero pendiente de autorización.

## Trabajo realizado
- #2151 CitasF2: retención y compatibilidad histórica.
- #2154/#2185: Bizum, cierres Z desde `MovimientosCaja`, histórico Z read-only y exclusión de campos fiscales/laborales de proyección por defecto.
- #2155/#2173: paginación de trazas y lector físico de campos de `MovimientosCaja`.
- #2180: CSV del libro de facturas y allowlist del bridge administrativo.
- #2182/#2195: SharePoint writer default-off/fail-closed y contratos de fuente de cierres Z.
- #2204: generador de marcadores QA aislado en scripts; runtime solo acepta marcador explícito.
- #2205: retirados objetos agregados `__test__` de `eventLog.js` y `fiscalAggregator.web.js`.
- #2206: eliminado `LOCAL_FIXTURE/PRUEBA_ONLY` del builder AEAT runtime; solo `TEST_EXTERNAL`, XML golden estático de CI.
- #2211: autonomía development-first; mutaciones solo en entornos realmente aislados. Test Site `?rc=test-site` comparte CMS LIVE.
- #2213: retirado `__debug_standalone`/`__debug` de `#html2.txt`; handshake nonce/bridgeId obligatorio; eliminados logs `console.info`/`console.debug` de widgets.
- Cinco embeds HTML mantienen Avenir Light, mayúsculas y capa `mm-avenir-light-presentation`; #html1 conserva estilo con proporciones/simetría ajustadas.
- Auditoría: [consolidación vigente](audits/2026-12-29-current-repo-consolidation.md).

## Evidencias

- F1 visible/comercializable/pagada; F2 auxiliar, no reservable por clientes, creada por backend con mismo recurso e inicio `F1.end + exposiciónDuracion`. No Bookings multi-service.
- Hasta 100 EUR inclusive: pago presencial por defecto. Más de 100 EUR: depósito online 30% y saldo en TPV. Configuración efectiva Bookings no revalidada.
- TPV MVP: efectivo, tarjeta externa, Bizum, mixtos secuenciales, devoluciones efectivo, movimientos, arqueo X, cierre Z e histórico.
- Caja 300 EUR es referencia, no orden de inicialización; requiere recuento físico.
- `tpvCierres.web.js` único responsable de Z; `MovimientosCaja` fuente de movimientos; `HistoricoCierresZ` read-only; prevalece segundo recuento.
- Roles TPV Wix: `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`, autorización server-side.
- SharePoint custodia documental; writer Graph OFF por defecto; Power Automate solo alertas/conciliación aprobadas.
- Veri*Factu fuera del MVP; `TEST_EXTERNAL` solo y producción fiscal bloqueada.
- No activar pagos/capturas reales, notificaciones, automatizaciones, jobs, writers externos, remisiones AEAT ni publicación sin autorización/gates específicos.

## Tareas pendientes
- #2176: recovery job horario + writer de conciliación. Head actual tiene Backend offline FAILURE por import de función inexistente; no fusionar. Además requiere autorización específica antes de integrar/activar el job/writer. El log falla al cargar módulos, antes de tests; Layer 1: 826 PASS, dos suites con import failure.
- #2216 documental cerrada sin merge por quedar detrás de main.
- 30 issues abiertas; no cerrar si el criterio requiere Runtime, tenant, seguridad, conciliación o autorización. Inventario y criterios en auditoría vigente.
- #210 branch protection pendiente de propietario/admin; #520 contención de automatizaciones; #525 concurrencia/read-back Caja; #1931 SDK selectivo; #1640 release NO-GO; #209 fiscal fuera del MVP.

## Bloqueos
1. Corregir la exportación interna ausente en #2176 y completar tests de reconciliación sin activar ni integrar job/writer financiero.
2. Mantener #2176 sin merge hasta CI completo y autorización específica del propietario.
3. Revalidar Wix Bookings depósitos read-only y sincronizar/verificar los cinco embeds en Editor/Runtime cuando exista acceso autorizado.
4. Preparar batería Runtime autenticada con efectos externos contenidos.
5. Mantener RELEASE NO-GO hasta roles, caja, F1/F2, checkout, persistencia/read-back, conciliación y hardware aceptados.

## Restricciones
- No se ejecutó Wix Runtime/E2E, CMS, pagos, SharePoint/Graph, jobs ni publicación en esta intervención.
- Test Site `?rc=test-site` comparte CMS LIVE; no es sandbox de escrituras.
- No modificar AEAT oficial, activar Veri*Factu producción, jobs, writers, ACL/secrets, notificaciones ni cobros reales sin autorización.
- No eliminar hooks, validadores, helpers con consumidores ni evidencia histórica sin análisis de callers.

## Siguiente acción
1. Corregir el fallo de import de #2176 sin reintroducir bypass no justificado en el core interactivo; validar idempotencia y evidencia de intención previa.
2. Mantener job/writer sin merge hasta CI completo y autorización específica del propietario.
3. Revalidar Wix Bookings depósitos read-only y sincronizar/verificar los cinco embeds en Editor/Runtime.
4. Preparar batería Runtime autenticada con efectos externos contenidos.
