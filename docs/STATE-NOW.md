# ESTADO OPERATIVO VIGENTE — 2026-12-29

> **Única fuente de estado operativo.** Este archivo contiene solo el corte vigente. No añadir snapshots antiguos debajo de este estado. La cronología pertenece a [AI-HISTORY](AI-HISTORY.md) y las pruebas fechadas a [audits/](audits/). El contenido anterior de STATE-NOW se conserva íntegro, pero marcado no operativo, en [STATE-NOW-HISTORY-2026-12-29](archive/STATE-NOW-HISTORY-2026-12-29.md).

## 1. Baseline GitHub y CI

- Repositorio: `nachoortegazgz/marianmadridz`; rama: `main`.
- **HEAD de main verificado el 2026-12-29:** `3794e18d27fe2f0cbbb5e1c7ecfb3aa1b90c5238`. Baseline funcional de reservas integrado por PR #2235 en `c7f1cb26`; actualización documental integrada por PR #2237 en `c9866079`. La integración Git no acredita sincronización ni publicación Runtime en Wix.
- **PR #2211:** integrada en `d2245b9b9e305c946e9818a233304cff414f4db1`; incorpora ejecución development-first y gates para efectos reales/compartidos.
- **PR #2213:** integrada en `b86aa43c5a5e6f79770e44df2a4942943b8e6b79`; elimina el bypass local standalone de confirmación, helper query-param huérfano y logs de depuración de widgets; conserva handshake nonce/bridge y warnings operativos.
- **PR #2217:** integrada en `f8fd057f5f592b2a27b38fe50ebd452c338f97ea`; consolida continuidad documental tras #2213. **PR #2221:** integración documental en `6b437d`; **PR #2224:** seguimiento documental en `d14dbdf`; **PR #2226:** reconciliación SharePoint/documentación en `d767dd9`; **PR #2227:** corrección de auditoría en `340a28e`. **PR #2223:** integrada en `7073ab7`; eliminó el gate global de SharePoint. **PR #2239:** integrada en `b19d0991a8eab02591caee538d6e138d27986019`; restaura `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y el early-return fail-closed en el cron y runner. PR #2225 se cerró sin merge por quedar obsoleta tras #2223.
- **CI de PR #2235:** PASS en head `e47622b1cc5be136e3c909874ea7a2256d46dbda`: 1.738 tests offline (853 Layer 1, 430 Layer 2, 202 suites), ESLint, Wix platform guards y Documentation quality. **CI del merge SHA `c7f1cb26`**: Backend PASS [52511670159](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670159), Wix platform guards PASS [52511670148](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670148), Documentation quality PASS [52511670155](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670155). PR #2237 también quedó integrada en `c9866079`; CI de push PASS: Backend [52512387337](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52512387337) y Documentation [52512387316](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52512387316).
- **PR #2176:** cerrada sin merge el 2026-12-29. Su fallo de CI y la rama antigua no son estado operativo actual; no reabrir sin reproducir el problema contra main.
- **PRs al corte:** #2235 y #2237 integradas; #2241 cerrada sin merge (runner E2E temporal detenido antes de escribir); no había PRs abiertas en la consulta GitHub del 2026-12-29.
- **Branch protection:** `main.protected=false`; issue #210 abierta.
- Consultar GitHub para el inventario vivo de issues y PRs; no reutilizar recuentos históricos.

## 2. Decisiones funcionales vigentes

### Reservas
- Wix Bookings V2 es autoridad de reservas nativas.
- Reserva dual: F1 visible, comercializable y pagada; F2 auxiliar, no reservable por clientes, creada por backend tras F1, mismo recurso e inicio `F1.end + exposiciónDuracion`.
- Política comercial vigente: fianza fija opcional por servicio desde `ServiciosCatalogo.depositType/depositAmount`; importe actual 0 EUR, pago presencial por defecto y online como alternativa. Máximo tres complementos distintos por reserva/servicio.
- Read-back Wix 2026-12-29: 34 prompts de grupos con tres opciones corregidos de «hasta 2» a «hasta 3»; inventario posterior de 94 servicios/68 grupos confirma cero límites superiores a tres y cero textos «hasta 2».
- Read-back live 2026-12-29: Wix Bookings V2 94 servicios (70 visibles con online=true, inPerson=true, deposit=false; 24 F2 ocultos NO_FEE, online=false, inPerson=true). CMS ServiciosCatalogo 95 registros, todos depositAmount=0; 69 FIXED, 24 FREE y 2 con tipo vacío. El registro adicional sin serviceId es un PRICING_PLAN; los 94 servicios nativos tienen correspondencia CMS.
- El código de fianza opcional, pago presencial por defecto, máximo tres complementos, ventana móvil de 15 días y confirmación F1-only está integrado en main por PR #2235; CI de PR y merge PASS. La vista nativa `/my-bookings` sigue sin E2E: issue #2236 abierta. El intento autenticado de 29-12-2026 se detuvo antes de escribir porque la ruta Test Site no fue accesible mientras Wix estaba Draft (código HTTP exacto no registrado).

### TPV y caja
- Medios MVP: efectivo, tarjeta externa y Bizum; pagos mixtos secuenciales; devoluciones en efectivo; movimientos, arqueo X y cierre Z.
- `MovimientosCaja` es fuente canónica de movimientos; `tpvCierres.web.js` es responsable único del cierre Z; `HistoricoCierresZ` es histórico read-only.
- Roles de miembro `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; autorización en backend. Runtime autenticado pendiente.
- 300 EUR es referencia de apertura, no orden de inicialización. La última lectura registrada devolvió `CajaActual=0`; no inicializar sin recuento físico y confirmación.

### QA, CMS y efectos externos
- Wix Test Site `?rc=test-site` comparte CMS LIVE con Published; no es sandbox de datos. No ejecutar borrados/escrituras de registros compartidos como si fueran datos aislados.
- PR #2211 permite crear, modificar, resetear y borrar código/documentación/datos sintéticos en entornos realmente aislados. No extiende esa autorización a CMS LIVE compartido ni a efectos reales.
- Nuevos registros sintéticos requieren marcador explícito `PRUEBA-AAAAMMDD-XXXXXXX`; no inferir clasificación QA por fecha, importe, entorno o estado.
- El propietario autorizó un E2E sintético anotado y sin efectos externos; el intento 2026-12-29 quedó bloqueado antes de cualquier escritura por HTTP 404. Esa autorización no convierte el Test Site compartido en sandbox.
- **SharePoint/M365 — código y Runtime (29-12-2026):** PR #2223 retiró el gate global; PR #2239 lo restauró y quedó integrada en `main@b19d0991`. `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; `syncSharePointRegistryJob` está programado (`9 * * * *`) pero retorna `SKIPPED / SHAREPOINT_SYNC_DISABLED` antes del runner. `runSharePointSync()` aplica la misma barrera antes de locks, consultas CMS, uploads Graph, cursores y alertas. Dry-run read-only permanece disponible; `executionTraces` conserva su gate independiente `EXECUTION_TRACES_SYNC_ENABLED=false`.
- **Preflight app-only ejecutado desde Wix Runtime por el operador el 2026-12-29 a las 12:45:43.582Z:** respuesta `ok=true`, `status=OK`, `configured=true`, `identityValid=true`, `reachable=true`, `errorCode=null`. El código inspeccionado en `main@c98660792` (`sharePointPreflight.web.js` y `sharePointPreflightCore.js`) demuestra que `identityValid=true` exige `clientIdMatches=true`, `roles` exactamente `['Sites.Selected']` y `scopes=[]`; `reachable=true` exige además `GET /drives/{canonicalDriveId}/root` accesible. Esto acredita token app-only con rol único `Sites.Selected` y lectura de la raíz de la biblioteca canónica. El preflight es read-only (intercambio OAuth POST, peticiones Graph GET) y registra `writesPerformed: 0`.
- **No acreditado todavía:** grant/ACL efectivo de escritura en el sitio/biblioteca, enumeración de drives del sitio (`siteDriveEnumeration.driveFound` no forma parte del resumen devuelto), carga de archivo QA, read-back y SHA-256 desde Wix, ni conciliación E2E. No se ha ejecutado el writer ni el cron. El código de `main@b19d0991` permanece fail-closed; no habilitar el flag ni despachar el job hasta completar la auditoría de permisos y la prueba canario QA con read-back SHA-256. Wix seguía en Draft según `GetSiteContext` del 2026-12-29. Ver [evidencia de preflight app-only](audits/2026-12-29-sharepoint-app-only-preflight-runtime.md).
- AEAT/Veri*Factu fuera del MVP; runtime limitado a `TEST_EXTERNAL`; producción fiscal y remisiones permanecen bloqueadas.
- No activar cobros/capturas reales, notificaciones a terceros, automatizaciones, jobs, writers externos, remisiones AEAT ni publicación/despliegue sin gates y autorización específicos.

## 3. Estado Wix y aceptación

- GetSiteContext consultado el 2026-12-29 devuelve el sitio **Draft**, Editor clásico, Velo activo, EUR y `Europe/Madrid`, en contradicción con la lectura Published del 2026-12-28. El endpoint oficial `GET /ricos/v1/site-context/site-url` devuelve `published=false`. El Test Site `/reserva-online?rc=test-site` no descubrió rutas de reserva. `GET /editor-urls` devuelve el Preview vigente en `editor.wix.com`; la sesión autenticada abre el Editor, pero Preview responde HTTP 200 con shell vacío, sin texto, enlaces ni componente Bookings. Evidencia de la sonda [52622256036](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52622256036). No se publicó ni desplegó. Ninguna lectura acredita que el HEAD GitHub esté sincronizado con Wix.
- Cinco embeds versionados: `#html1.txt`, `#html2.txt`, `#htmlTPV.txt`, `#htmlAdmin.txt` y `#htmlWidgetCustomService.txt`. Git confirma su contenido; sincronización en Wix Editor y comprobación visual Runtime siguen NOT RUN.
- PR #2213 retiró el modo local standalone de confirmación y logs de depuración; CI contractual pasó, pero no se ejecutó Wix Runtime ni publicación.
- E2E de reservas/Members Area: el propietario ha autorizado el entorno QA, CMS/biblioteca y el cliente Nacho Ortega. El runner autenticado valida la sesión y la identidad, pero no encuentra una página de reserva accesible: Test Site sin rutas y Editor Preview autenticado con shell vacío. `bookingSubmissionAttempted=false`, `businessWritesInvoked=false`, `externalPaymentsObserved=false`; no se crearon reservas ni marcadores y no hubo cambios CMS. La notificación de participantes y SMS sigue desactivada en código. QA runner offline previo CI PASS (1.738 tests, ESLint PASS) en run [52542193430](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52542193430). Siguen NOT RUN la persistencia/read-back de una nueva reserva y la visibilidad F1/F2 en Members Area. Roles, checkout, conciliación TPV, hardware y SharePoint Graph tampoco están aceptados en Runtime. Detalle: [matriz E2E](E2E-RESERVAS-MATRIZ.md).
- **RELEASE: NO-GO.** CI offline verde no equivale a Runtime, tenant, E2E, despliegue ni aceptación comercial.

## 4. Prioridades abiertas

1. Mantener el writer SharePoint fail-closed (`SHAREPOINT_SYNC_CONFIG.ENABLED=false`). Tras la salida de `Audit-M365Capa3.ps1`, verificar grant/ACL y preparar el canario sintético `QA-CANARY-*` con `conflictBehavior=fail`, read-back SHA-256 y limpieza posterior. No activar el flag ni el cron antes de aceptar esa prueba.
2. PR #2176 y #2222 quedaron cerradas sin merge; sus fallos/ramas antiguas no son estado operativo. Revalidar cualquier sospecha contra main antes de reabrir trabajo.
3. Resolver criterios P0/P1 de reservas, TPV, roles, caja, automatizaciones y conciliación con pruebas focalizadas; después ejecutar Runtime autenticado cuando el entorno y los efectos estén contenidos.
4. Sincronizar los cinco embeds con Wix Editor clásico y verificar visualmente en Runtime.
5. Resolver branch protection mediante issue #210.
6. Resolver la carga del contenido de Editor Preview o disponer de una ruta de reservas accesible en Test Site; la URL oficial ya se obtiene mediante `Get Editor URLs`, pero el shell Preview no renderiza el componente Bookings. Repetir E2E anotado de reserva dual, lectura CMS/Bookings y vista /my-bookings. No publicar el sitio para sortear el bloqueo de acceso.
7. Resolver issue #2236: si Members Area muestra F2, sustituir la lista por una vista propia F1-only sin alterar el writer F2.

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