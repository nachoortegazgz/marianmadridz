# ESTADO OPERATIVO VIGENTE — 2026-12-29

> **Única fuente de estado operativo.** Este archivo contiene solo el corte vigente. No añadir snapshots antiguos debajo de este estado. La cronología pertenece a [AI-HISTORY](AI-HISTORY.md) y las pruebas fechadas a [audits/](audits/). El contenido anterior de STATE-NOW se conserva íntegro, pero marcado no operativo, en [STATE-NOW-HISTORY-2026-12-29](archive/STATE-NOW-HISTORY-2026-12-29.md).

## 1. Baseline GitHub y CI

- Repositorio: `nachoortegazgz/marianmadridz`; rama: `main`.
- **Baseline funcional de reservas integrado en main:** `c7f1cb26dafb00cc358bd82136be76320c7dcd1f` (squash de PR #2235). Los PRs documentales posteriores pueden mover el HEAD de main sin alterar este baseline funcional; consultar GitHub para el SHA exacto actual. La integración Git no equivale a sincronización o publicación Runtime en Wix.
- **PR #2211:** integrada en `d2245b9b9e305c946e9818a233304cff414f4db1`; incorpora ejecución development-first y gates para efectos reales/compartidos.
- **PR #2213:** integrada en `b86aa43c5a5e6f79770e44df2a4942943b8e6b79`; elimina el bypass local standalone de confirmación, helper query-param huérfano y logs de depuración de widgets; conserva handshake nonce/bridge y warnings operativos.
- **PR #2217:** integrada en `f8fd057f5f592b2a27b38fe50ebd452c338f97ea`; consolida continuidad documental tras #2213. **PR #2221:** integración documental en `6b437d`; **PR #2224:** seguimiento documental en `d14dbdf`; **PR #2226:** reconciliación SharePoint/documentación en `d767dd9`; **PR #2227:** corrección de auditoría en `340a28e`. **PR #2223:** integrada en `7073ab7`; eliminó el gate global de SharePoint. **PR #2239:** integrada en `b19d0991a8eab02591caee538d6e138d27986019`; restaura `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y el early-return fail-closed en el cron y runner. PR #2225 se cerró sin merge por quedar obsoleta tras #2223.
- **CI de PR #2235:** PASS en head `e47622b1cc5be136e3c909874ea7a2256d46dbda`: Backend offline quality gates (Layer 1: 62 suites/853 tests; Layer 2: 42 suites/430 tests; offline total: 202 suites/1.738 tests; ESLint PASS), Wix platform guards PASS y Documentation quality PASS. **CI del merge SHA `c7f1cb26`**: Backend offline quality gates SUCCESS (run [52511670159](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670159)); Wix platform guards SUCCESS (run [52511670148](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670148)); Documentation quality SUCCESS (run [52511670155](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670155)).
- **PR #2176:** OPEN, no Draft; head `6933b7a3321939d49a0bb5ea9d65e8024f9d4c5d`, base `d14dbdfdf6fecd722e106292db689f89e790c8ce`; 8 commits ahead y 3 behind main, `mergeable=true`, `mergeable_state=unstable`. Backend quality gates FAILURE (run [52490116973](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52490116973)); platform-guards SUCCESS (run [52490116997](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52490116997)). Layer 1: 62 suites, 826 tests PASS y 2 suites fallan al cargar módulos. Causa: `crons.js:96` importa `reconcilePendingTpvSaleInternal` desde `backend/tpv/tpvVentas.web`, pero el módulo no exporta ese símbolo; fallan `crons.booking-projection-reconciliation.test.mjs` y `crons.abandoned-checkout-reconciliation.test.mjs`. Actualizar la rama con main y corregir el contrato/import en PR de código; no restaurar el bypass `systemActorId` del core STAFF. No integrar mientras falle CI.
- **PR #2216, #2218, #2219 y #2220:** cerradas sin merge por snapshots/ramas documentales supersedidos. **PR #2221:** integrada por squash en `main@6b437d`; cambios solo documentales. **PR #2222:** abierta, documental y con base anterior. **PR #2235:** integrada por squash en `main@c7f1cb26`; no desplegada en Wix.
- **Branch protection:** `main.protected=false`; issue #210 abierta.
- Consultar GitHub para el inventario vivo de issues y PRs; no reutilizar recuentos históricos.

## 2. Decisiones funcionales vigentes

### Reservas
- Wix Bookings V2 es autoridad de reservas nativas.
- Reserva dual: F1 visible, comercializable y pagada; F2 auxiliar, no reservable por clientes, creada por backend tras F1, mismo recurso e inicio `F1.end + exposiciónDuracion`.
- Política comercial vigente: fianza fija opcional por servicio desde `ServiciosCatalogo.depositType/depositAmount`; importe actual 0 EUR, pago presencial por defecto y online como alternativa. Máximo tres complementos distintos por reserva/servicio.
- Read-back live 2026-12-29: Wix Bookings V2 94 servicios (70 visibles con online=true, inPerson=true, deposit=false; 24 F2 ocultos NO_FEE, online=false, inPerson=true). CMS ServiciosCatalogo 95 registros, todos depositAmount=0; 69 FIXED, 24 FREE y 2 con tipo vacío. El registro adicional sin serviceId es un PRICING_PLAN; los 94 servicios nativos tienen correspondencia CMS.
- El código para esa política está en PR #2235 y no forma parte de main hasta su merge. La vista nativa `/my-bookings` no está comprobada para F2; issue #2236 abierta. La confirmación/ticket/ICS F1-only sí está corregida en la PR, pendiente de CI/merge.

### TPV y caja
- Medios MVP: efectivo, tarjeta externa y Bizum; pagos mixtos secuenciales; devoluciones en efectivo; movimientos, arqueo X y cierre Z.
- `MovimientosCaja` es fuente canónica de movimientos; `tpvCierres.web.js` es responsable único del cierre Z; `HistoricoCierresZ` es histórico read-only.
- Roles de miembro `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; autorización en backend. Runtime autenticado pendiente.
- 300 EUR es referencia de apertura, no orden de inicialización. La última lectura registrada devolvió `CajaActual=0`; no inicializar sin recuento físico y confirmación.

### QA, CMS y efectos externos
- Wix Test Site `?rc=test-site` comparte CMS LIVE con Published; no es sandbox de datos. No ejecutar borrados/escrituras de registros compartidos como si fueran datos aislados.
- PR #2211 permite crear, modificar, resetear y borrar código/documentación/datos sintéticos en entornos realmente aislados. No extiende esa autorización a CMS LIVE compartido ni a efectos reales.
- Nuevos registros sintéticos requieren marcador explícito `PRUEBA-AAAAMMDD-XXXXXXX`; no inferir clasificación QA por fecha, importe, entorno o estado.
- **SharePoint/M365 — código y Runtime (29-12-2026):** PR #2223 retiró el gate global; PR #2239 lo restauró y quedó integrada en `main@b19d0991`. `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; `syncSharePointRegistryJob` está programado (`9 * * * *`) pero retorna `SKIPPED / SHAREPOINT_SYNC_DISABLED` antes del runner. `runSharePointSync()` aplica la misma barrera antes de locks, consultas CMS, uploads Graph, cursores y alertas. Dry-run read-only permanece disponible; `executionTraces` conserva su gate independiente `EXECUTION_TRACES_SYNC_ENABLED=false`.
- **Preflight app-only ejecutado desde Wix Runtime por el operador el 2026-12-29 a las 12:45:43.582Z:** respuesta `ok=true`, `status=OK`, `configured=true`, `identityValid=true`, `reachable=true`, `errorCode=null`. El código inspeccionado en `main@c98660792` (`sharePointPreflight.web.js` y `sharePointPreflightCore.js`) demuestra que `identityValid=true` exige `clientIdMatches=true`, `roles` exactamente `['Sites.Selected']` y `scopes=[]`; `reachable=true` exige además `GET /drives/{canonicalDriveId}/root` accesible. Esto acredita token app-only con rol único `Sites.Selected` y lectura de la raíz de la biblioteca canónica. El preflight es read-only (intercambio OAuth POST, peticiones Graph GET) y registra `writesPerformed: 0`.
- **No acreditado todavía:** grant/ACL efectivo de escritura en el sitio/biblioteca, enumeración de drives del sitio (`siteDriveEnumeration.driveFound` no forma parte del resumen devuelto), carga de archivo QA, read-back y SHA-256 desde Wix, ni conciliación E2E. No se ha ejecutado el writer ni el cron. El código de `main@b19d0991` permanece fail-closed; no habilitar el flag ni despachar el job hasta completar la auditoría de permisos y la prueba canario QA con read-back SHA-256. Wix seguía en Draft según `GetSiteContext` del 2026-12-29. Ver [evidencia de preflight app-only](audits/2026-12-29-sharepoint-app-only-preflight-runtime.md).
- AEAT/Veri*Factu fuera del MVP; runtime limitado a `TEST_EXTERNAL`; producción fiscal y remisiones permanecen bloqueadas.
- No activar cobros/capturas reales, notificaciones a terceros, automatizaciones, jobs, writers externos, remisiones AEAT ni publicación/despliegue sin gates y autorización específicos.

## 3. Estado Wix y aceptación

- GetSiteContext consultado el 2026-12-29 devuelve el sitio **Draft**, Editor clásico, Velo activo, EUR y `Europe/Madrid`, en contradicción con la lectura Published del 2026-12-28. Prevalece la lectura más reciente; no se ha publicado ni desplegado. Ninguna lectura acredita que el HEAD GitHub esté sincronizado con Wix.
- Cinco embeds versionados: `#html1.txt`, `#html2.txt`, `#htmlTPV.txt`, `#htmlAdmin.txt` y `#htmlWidgetCustomService.txt`. Git confirma su contenido; sincronización en Wix Editor y comprobación visual Runtime siguen NOT RUN.
- PR #2213 retiró el modo local standalone de confirmación y logs de depuración; CI contractual pasó, pero no se ejecutó Wix Runtime ni publicación.
- No se ha acreditado aceptación Runtime/E2E de reservas, roles, checkout, persistencia/read-back, conciliación TPV, hardware ni SharePoint Graph.
- **RELEASE: NO-GO.** CI offline verde no equivale a Runtime, tenant, E2E, despliegue ni aceptación comercial.

## 4. Prioridades abiertas

1. Mantener el writer SharePoint fail-closed (`SHAREPOINT_SYNC_CONFIG.ENABLED=false`). Tras la salida de `Audit-M365Capa3.ps1`, verificar grant/ACL y preparar el canario sintético `QA-CANARY-*` con `conflictBehavior=fail`, read-back SHA-256 y limpieza posterior. No activar el flag ni el cron antes de aceptar esa prueba.
2. Diagnosticar Backend quality gates FAILURE de PR #2176 sobre `6933b7a3321939d49a0bb5ea9d65e8024f9d4c5d`; actualizar la rama (3 commits behind) y corregir el import faltante. No restaurar bypass STAFF ni activar escrituras financieras sin autorización específica.
3. Resolver criterios P0/P1 de reservas, TPV, roles, caja, automatizaciones y conciliación con pruebas focalizadas; después ejecutar Runtime autenticado cuando el entorno y los efectos estén contenidos.
4. Sincronizar los cinco embeds con Wix Editor clásico y verificar visualmente en Runtime.
5. Resolver branch protection mediante issue #210.
6. Confirmar CI de push sobre merge SHA `c7f1cb26` y después validar Runtime autenticado de reservas.\n7. Resolver issue #2236: verificar la página nativa /my-bookings y, si muestra F2, sustituirla por lista propia F1-only sin alterar el writer F2.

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