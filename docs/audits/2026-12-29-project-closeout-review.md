# Auditoría de cierre e inventario vivo — 2026-12-29

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Baseline GitHub al corte inicial:** `main@ebf7b2aead098c819e2ccd3568abf7b89ffedacc`; PR #2202 quedó integrada después como `dffaa55dfae2d7a8ae7cfb3b1f431bd8af31737f`.  
**Alcance:** revisión de PRs abiertas/recientes, issues abiertas, limpieza de código, CI y bloqueos de aceptación.  
**Método:** consultas GitHub de solo lectura y lectura de documentos/auditorías del SHA actual. No se ejecutó Wix Runtime ni se modificaron sistemas externos.

## Resultado ejecutivo

- Main integra los avances PR2/PR3, correcciones TPV/lectores, cierres Z, exportaciones, gobierno IA y cierre documental. PR #2195 añadió una prueba contractual que fija `MovimientosCaja` como fuente de cierres Z y excluye `HistoricoCierresZ` del sync por defecto; no modifica código de producción ni ejecuta Graph.
- PR #2195: head probado `e071182f40e572025dc6ddc0756172210dde056e`; Backend offline quality gates SUCCESS (run `52473166140`) y Wix platform guards SUCCESS (run `52473165997`). Post-merge en `main@ebf7b2aead098c819e2ccd3568abf7b89ffedacc`: Wix platform guards SUCCESS (run `52473382268`) y Backend offline quality gates SUCCESS (run `52473382271`).
- Única PR abierta observada: #2176, Draft. Su head `60e05042e12c06a80344d42d669a009b608e2d54` tiene los workflows requeridos SUCCESS, pero está basada en `ae13d30033ad1a02d01d34c7ac7cef2b3ae27763`, no actualizada con main y GitHub la marca `mergeable=false`. Añade cron horario y escrituras automáticas TPV; no fusionar/activar sin autorización específica.
- Búsqueda GitHub devolvió 30 issues abiertas. Se conservan abiertas porque sus criterios incluyen Runtime/tenant, seguridad, aprobación, conciliación o alcance futuro. No se cierran por CI offline ni por tener partes de código integradas.
- API de branch `main`: `protected=false`, `protection.enabled=false`. Issue #210 continúa abierta; no se cambiaron rulesets ni permisos.
- RELEASE permanece **NO-GO**. No se ha acreditado aceptación Wix Runtime/E2E, sincronización Git→Editor, conciliación comercial completa ni hardware.

## Limpieza de código y deuda

La auditoría [code-debt-history-review](2026-12-29-code-debt-history-review.md) documenta la limpieza integrada: rama DAL de inserción inalcanzable de `HistoricoCierresZ`, JSDoc huérfano de la API de recuperación TPV retirada en #2168, textos de tests obsoletos y fixture de reader corregida a `TPV_LEDGER_SOURCE`. PR #2177 integró la limpieza; #2173 integró el reader físico común.

Se conservaron correctamente los hooks/validadores CMS, helpers con consumidores, ledgers append-only, evidencia histórica y mocks cuya ausencia de consumidores no pudo demostrarse. No se encontró una base verificable para una purga global adicional. La propuesta #2176 no está en main y no se debe confundir con código activo.

PR #2195 añadió solo cuatro aserciones al test `sharePointSync.test.mjs`: no consultar `HistoricoCierresZ`, consultar `MovimientosCaja`, mantener fuera `RegistrosHorariosStaff` y no producir uploads en el test. No se añade writer, dominio, carpeta, colección ni efecto externo.

## PRs

| PR | Estado | Dictamen |
|---|---|---|
| #2195 | MERGED | Test contractual; CI pre-merge y post-merge SUCCESS. |
| #2197 | CLOSED, sin merge | Rama desactualizada y supersedida por la actualización de estado publicada en main; no contiene cambios funcionales. |
| #2176 | OPEN, Draft | No integrar: job horario y writer TPV requieren autorización específica; base obsoleta y mergeable=false. |

## Issues abiertas — inventario de 30

### P0 — integridad y release
- **#525** — Unificar serialización/CAS de CajaActual; falta concurrencia, read-back y recuperación en Wix Runtime.
- **#1640** — Backlog maestro RELEASE NO-GO B1–B4/C1–C4; depende de gates Runtime/tenant, datos y autorizaciones.
- **#441** — POS order webhook guard; Runtime E2E y recuperación histórica pendientes.
- **#1204** — Cart V2: expiración y carrera de pago tardío antes de liberar reserva dual.
- **#520** — Contener/auditar automatizaciones Wix ACTIVE antes de QA E2E.
- **#1210** — Lifecycle nativo F2 para venta dual pagada por Cart V2.
- **#1212** — Entorno Wix no productivo válido para checkout Bookings.
- **#416** — Compensaciones fiscales pendientes y singleton de caja abierto.
- **#290** — Claims atómicos de eventos nativos antes de side effects.

### P1 — seguridad, persistencia e integración
- **#210** — Proteger main y exigir CI; la API actual devuelve `protected=false`.
- **#522** — Conciliar flags de pago de ServiciosCatalogo con Bookings V2 en servicios internos/F2/TPV; no actualizar flags sin decisión.
- **#173** — ACL y upload/read-back Graph de anotaciones QA; writer externo sigue deshabilitado.
- **#1616** — Validar autorización TPV por roles MEMBER en Wix Runtime.
- **#291** — Verificar `controlType` persistido antes de `removeById` y evitar TOCTOU.
- **#1918** — No atribuir cobro offline de saldo de reserva a WIX_PAYMENTS.
- **#261** — Restringir inserciones manuales en ledgers financieros/laborales.
- **#1792** — Rectificaciones AEAT y Runtime del calendario simple.
- **#523** — Reconciliar CitasF2 con cancelaciones nativas Bookings V2.
- **#188** — QA E2E del área cliente y acciones individuales F1/F2.
- **#211** — Campaña E2E Bookings + Payments + agentes externos.
- **#164** — Validar `MessageEvent.source` en el bridge del calendario.
- **#159** — Emisión de display-token idempotente y segura ante concurrencia.
- **#162** — Recuperación de reprogramación dual más allá del TTL del lock.

### P2 — web, catálogo y evolución diferida
- **#1902** — Bloque público Members Area y promesas de confirmación/recordatorio.
- **#1931** — Auditar y actualizar selectivamente versiones Wix JavaScript SDK V2.
- **#415** — Consolidación MapaStaff y ausencia de DatosFiscales en CMS.
- **#237** — Retirar inventario personalizado y delegar en Wix Stores nativo.
- **#224** — Conectar ZONA STAFF a WebMethods canónicos de fichajes/caja.
- **#972** — Clasificar órdenes POS históricas y conciliar pedido Wix Payments #10001.
- **#209** — Preparar SIF/Veri*Factu fuera del MVP; producción fiscal sigue bloqueada.

## Límites y decisión de cierre

No se ejecutaron cobros/capturas, reservas, reembolsos, notificaciones, automatizaciones, jobs, escrituras CMS/SharePoint, Graph uploads, cambios ACL/secretos, remisiones AEAT ni publicación Wix. El Test Site comparte CMS LIVE y no se trata como sandbox de escrituras.

**Cierre alcanzable en este corte:** integración Git de los lotes autorizados, limpieza focalizada demostrada, PR #2195 integrada y estado de issues inventariado. **No alcanzado:** proyecto sin pendientes, RELEASE GO ni aceptación operativa. El bloqueo depende de acciones Runtime/tenant/propietario y gates de efectos externos; no debe maquillarse cerrando issues.

## Próxima acción verificable

1. Backend offline quality gates y Wix platform guards de `main@ebf7b2a` reconsultados: SUCCESS. No se repite la batería sin nuevo SHA/cambio.
2. Mantener #2176 Draft hasta autorización específica y, si se autoriza, actualizar su rama a main y repetir todos los checks sobre el SHA final.
3. Resolver los gates P0 de Runtime/tenant y seguridad de #1640 sin activar efectos reales no autorizados.
