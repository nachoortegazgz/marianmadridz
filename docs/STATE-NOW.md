# ESTADO OPERATIVO VIGENTE — 2026-12-29

> **Única fuente de estado operativo.** Este archivo contiene solo el corte vigente. No añadir snapshots antiguos debajo de este estado. La cronología pertenece a [AI-HISTORY](AI-HISTORY.md) y las pruebas fechadas a [audits/](audits/). El contenido anterior de STATE-NOW se conserva íntegro, pero marcado no operativo, en [STATE-NOW-HISTORY-2026-12-29](archive/STATE-NOW-HISTORY-2026-12-29.md).

## 1. Baseline GitHub y CI

- Repositorio: `nachoortegazgz/marianmadridz`; rama: `main`.
- **Baseline funcional verificado en main:** `6b437d2d0c5936efe6e6ceecda9630f7833032a4` (PR #2221). El HEAD posterior `d14dbdfdf6fecd722e106292db689f89e790c8ce` corresponde al seguimiento documental PR #2224; no altera el código funcional.
- **PR #2211:** integrada en `d2245b9b9e305c946e9818a233304cff414f4db1`; incorpora ejecución development-first y gates para efectos reales/compartidos.
- **PR #2213:** integrada en `b86aa43c5a5e6f79770e44df2a4942943b8e6b79`; elimina el bypass local standalone de confirmación, helper query-param huérfano y logs de depuración de widgets; conserva handshake nonce/bridge y warnings operativos.
- **PR #2217:** integrada en `f8fd057f5f592b2a27b38fe50ebd452c338f97ea`; consolida continuidad documental tras #2213. El HEAD actual `98906b8` es un revert posterior que conserva el mismo árbol de archivos.
- **CI de main HEAD:** Backend quality gates SUCCESS (run [52489730763](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52489730763)); Markdown local links SUCCESS (run [52489730805](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52489730805)). Wix platform guards SUCCESS en el SHA funcional inmediatamente anterior `b86aa43` (run `52483828438`).
- **PR #2176:** OPEN, no Draft; head `acbc70593b5b685b86483206b084a1a966d35689`, base `d2245b9b9e305c946e9818a233304cff414f4db1`; GitHub informa `mergeable=true`, `mergeable_state=unstable`. En el head: Backend quality gates FAILURE (run [52483452690](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52483452690)); platform-guards SUCCESS (run [52483452860](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52483452860)). Causa de código confirmada: `crons.js` importa `reconcilePendingTpvSaleInternal` desde `backend/tpv/tpvVentas.web`, pero el módulo no exporta ese símbolo. No integrar: corregir el contrato/import, actualizar con main y repetir CI; la activación del job/cron y sus escrituras financieras requiere autorización específica.
- **PR #2216, #2218, #2219 y #2220:** cerradas sin merge por snapshots/ramas documentales supersedidos. **PR #2221:** integrada por squash en `main@6b437d`; cambios solo documentales, sin cambios funcionales.
- **Branch protection:** `main.protected=false`; issue #210 abierta.
- Consultar GitHub para el inventario vivo de issues y PRs; no reutilizar recuentos históricos.

## 2. Decisiones funcionales vigentes

### Reservas
- Wix Bookings V2 es autoridad de reservas nativas.
- Reserva dual: F1 visible, comercializable y pagada; F2 auxiliar, no reservable por clientes, creada por backend tras F1, mismo recurso e inicio `F1.end + exposiciónDuracion`.
- Política comercial: hasta 100 EUR inclusive, pago presencial por defecto; por encima de 100 EUR, depósito online del 30% y saldo restante en TPV.
- La política no demuestra la configuración efectiva de Bookings. Los depósitos de los servicios no están revalidados en el tenant en este corte; no afirmar que están aplicados ni editar servicios por inferencia.

### TPV y caja
- Medios MVP: efectivo, tarjeta externa y Bizum; pagos mixtos secuenciales; devoluciones en efectivo; movimientos, arqueo X y cierre Z.
- `MovimientosCaja` es fuente canónica de movimientos; `tpvCierres.web.js` es responsable único del cierre Z; `HistoricoCierresZ` es histórico read-only.
- Roles de miembro `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; autorización en backend. Runtime autenticado pendiente.
- 300 EUR es referencia de apertura, no orden de inicialización. La última lectura registrada devolvió `CajaActual=0`; no inicializar sin recuento físico y confirmación.

### QA, CMS y efectos externos
- Wix Test Site `?rc=test-site` comparte CMS LIVE con Published; no es sandbox de datos. No ejecutar borrados/escrituras de registros compartidos como si fueran datos aislados.
- PR #2211 permite crear, modificar, resetear y borrar código/documentación/datos sintéticos en entornos realmente aislados. No extiende esa autorización a CMS LIVE compartido ni a efectos reales.
- Nuevos registros sintéticos requieren marcador explícito `PRUEBA-AAAAMMDD-XXXXXXX`; no inferir clasificación QA por fecha, importe, entorno o estado.
- **M365/SharePoint Capa Externa está fuera del alcance del MVP Fase 1.** Los dossiers, runbooks y diseños M365/Graph/Power Automate se conservan como referencia histórica/futura, no como órdenes activas. No provisionar particiones, cambiar ACL/secrets, crear flujos, ejecutar jobs, subir archivos ni activar writers. El writer permanece default-off y el job horario es no-op.
- AEAT/Veri*Factu fuera del MVP; runtime limitado a `TEST_EXTERNAL`; producción fiscal y remisiones permanecen bloqueadas.
- No activar cobros/capturas reales, notificaciones a terceros, automatizaciones, jobs, writers externos, remisiones AEAT ni publicación/despliegue sin gates y autorización específicos.

## 3. Estado Wix y aceptación

- GetSiteContext consultado el 2026-12-28 registró el sitio como **Published**, Editor clásico, Velo activo, EUR y `Europe/Madrid`. Esta lectura no demuestra que el HEAD GitHub esté sincronizado con Wix.
- Cinco embeds versionados: `#html1.txt`, `#html2.txt`, `#htmlTPV.txt`, `#htmlAdmin.txt` y `#htmlWidgetCustomService.txt`. Git confirma su contenido; sincronización en Wix Editor y comprobación visual Runtime siguen NOT RUN.
- PR #2213 retiró el modo local standalone de confirmación y logs de depuración; CI contractual pasó, pero no se ejecutó Wix Runtime ni publicación.
- No se ha acreditado aceptación Runtime/E2E de reservas, roles, checkout, persistencia/read-back, conciliación TPV, hardware ni SharePoint Graph.
- **RELEASE: NO-GO.** CI offline verde no equivale a Runtime, tenant, E2E, despliegue ni aceptación comercial.

## 4. Prioridades abiertas

1. Diagnosticar Backend quality gates FAILURE de PR #2176 sobre `acbc70593b5b685b86483206b084a1a966d35689`; actualizar con main y repetir checks. No fusionar ni activar el cron/escrituras financieras sin autorización específica.
2. Resolver criterios P0/P1 de reservas, TPV, roles, caja, automatizaciones y conciliación con pruebas focalizadas; después ejecutar Runtime autenticado cuando el entorno y los efectos estén contenidos.
3. Sincronizar los cinco embeds con Wix Editor clásico y verificar visualmente en Runtime.
4. Resolver branch protection mediante issue #210.
5. Revalidar read-only la configuración Bookings de depósitos antes de afirmar su aplicación.

## 5. Invariantes contractuales de referencia

- **Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Es una referencia histórica contractual requerida por los tests de workflow; no es HEAD actual ni evidencia de publicación/runtime.
- TPV y lectores operan sobre la **misma colección física `MovimientosCaja`**. **No hay dos colecciones físicas ni una caja unificada**; distinguir ledger físico, proyecciones y fuentes nativas por contrato.
- Release comercial permanece **NO-GO** hasta completar aceptación Runtime/E2E, conciliación y criterios del propietario.

## 6. Fuentes canónicas

- Gobierno del agente: [AGENTE](../AGENTE.md), [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md).
- Procedimiento único: [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md).
- Autocorrección: [AGENT-SELF-CORRECTION-PROTOCOL](AGENT-SELF-CORRECTION-PROTOCOL.md).
- Continuidad: [CHAT-HANDOFF](CHAT-HANDOFF.md).
- Arquitectura: [PROJECT-CANON](PROJECT-CANON.md); decisiones operativas: [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md).
- Aceptación: [RELEASE-READINESS](RELEASE-READINESS.md), [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md).
- Evidencia: [consolidación vigente 2026-12-29](audits/2026-12-29-current-repo-consolidation.md), [retirada de depuración local frontend](audits/2026-12-29-frontend-local-debug-removal.md).

**Regla de mantenimiento:** cada actualización sustituye este corte completo por otro revalidado. No añadir un segundo estado debajo ni copiar snapshots de otros días.