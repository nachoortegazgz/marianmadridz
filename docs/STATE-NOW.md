# ESTADO OPERATIVO VIGENTE — 2026-12-30

> **Única fuente de estado operativo.** Este archivo contiene solo el corte vigente. No añadir snapshots antiguos debajo de este estado. La cronología pertenece a [AI-HISTORY](AI-HISTORY.md) y las pruebas fechadas a [audits/](audits/). El contenido anterior de STATE-NOW se conserva íntegro, pero marcado no operativo, en [STATE-NOW-HISTORY-2026-12-29](archive/STATE-NOW-HISTORY-2026-12-29.md).

## 1. Baseline GitHub y CI

- Repositorio: `nachoortegazgz/marianmadridz`; rama: `main`.
- **HEAD de main tras el squash merge de PR #2248:** `f88b62729da4c7252957d47fa1e13ee92d9f33a3` (2026-12-30). PR #2248 documental integrada; CI del head de PR: Documentation quality SUCCESS (run `52663336463`) y Backend offline quality gates SUCCESS (run `52663336550`). PR #2247 integrada previamente en `c563d6ea5650d0354b9f3c4b3d35e9f7050b765b`. La integración Git no acredita sincronización ni publicación Runtime en Wix. Baseline funcional de reservas integrado por PR #2235 en `c7f1cb26`; actualización documental integrada por PR #2237 en `c9866079`.
- **PR #2211:** integrada en `d2245b9b9e305c946e9818a233304cff414f4db1`; incorpora ejecución development-first y gates para efectos reales/compartidos.
- **PR #2213:** integrada en `b86aa43c5a5e6f79770e44df2a4942943b8e6b79`; elimina el bypass local standalone de confirmación, helper query-param huérfano y logs de depuración de widgets; conserva handshake nonce/bridge y warnings operativos.
- **PR #2217:** integrada en `f8fd057f5f592b2a27b38fe50ebd452c338f97ea`; consolida continuidad documental tras #2213. **PR #2221:** integración documental en `6b437d`; **PR #2224:** seguimiento documental en `d14dbdf`; **PR #2226:** reconciliación SharePoint/documentación en `d767dd9`; **PR #2227:** corrección de auditoría en `340a28e`. **PR #2223:** integrada en `7073ab7`; eliminó el gate global de SharePoint. **PR #2239:** integrada en `b19d0991a8eab02591caee538d6e138d27986019`; restaura `SHAREPOINT_SYNC_CONFIG.ENABLED=false` y el early-return fail-closed en el cron y runner. PR #2225 se cerró sin merge por quedar obsoleta tras #2223.
- **CI de PR #2235:** PASS en head `e47622b1cc5be136e3c909874ea7a2256d46dbda`: 1.738 tests offline (853 Layer 1, 430 Layer 2, 202 suites), ESLint, Wix platform guards y Documentation quality. **CI del merge SHA `c7f1cb26`**: Backend PASS [52511670159](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670159), Wix platform guards PASS [52511670148](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670148), Documentation quality PASS [52511670155](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52511670155). PR #2237 también quedó integrada en `c9866079`; CI de push PASS: Backend [52512387337](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52512387337) y Documentation [52512387316](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52512387316).
- **PR #2176:** cerrada sin merge el 2026-12-29. Su fallo de CI y la rama antigua no son estado operativo actual; no reabrir sin reproducir el problema contra main.
- **PRs al corte 2026-12-30:** #2243, #2244, #2247 y #2248 integradas; PR #2248 fusionada en `f88b62729da4c7252957d47fa1e13ee92d9f33a3`. Inventario abierto consultado tras el merge: 0 PR abiertas.
- **Branch protection:** `main.protected=false`; issue #210 abierta.
- Consultar GitHub para el inventario vivo de issues y PRs; no reutilizar recuentos históricos.

## 2. Decisiones funcionales vigentes

### Reservas
- Wix Bookings V2 es autoridad de reservas nativas.
- Reserva dual: F1 visible, comercializable y pagada; F2 auxiliar, no reservable por clientes, creada por backend tras F1, mismo recurso e inicio `F1.end + exposiciónDuracion`.
- Política comercial comunicada por el operador el 2026-12-30: canales `PRESENCIAL` y `ONLINE` habilitados para el catálogo; depósito/fianza 0 EUR; presencial confirma sin pasarela y online usa Checkout Wix. La política en Runtime requiere read-back autenticado posterior; no inferir aceptación E2E de la configuración declarada. Máximo tres complementos distintos por reserva/servicio.
- Read-back Wix 2026-12-29: 34 prompts de grupos con tres opciones corregidos de «hasta 2» a «hasta 3»; inventario posterior de 94 servicios/68 grupos confirma cero límites superiores a tres y cero textos «hasta 2».
- Read-back live 2026-12-29: Wix Bookings V2 94 servicios (70 visibles con online=true, inPerson=true, deposit=false; 24 F2 ocultos NO_FEE, online=false, inPerson=true). CMS ServiciosCatalogo 95 registros, todos depositAmount=0; 69 FIXED, 24 FREE y 2 con tipo vacío. El registro adicional sin serviceId es un PRICING_PLAN; los 94 servicios nativos tienen correspondencia CMS.
- El código de fianza opcional, pago presencial por defecto, máximo tres complementos, ventana móvil de 15 días y confirmación F1-only está integrado en main por PR #2235; CI de PR y merge PASS. La vista nativa `/my-bookings` sigue sin E2E: issue #2236 abierta. El intento autenticado de 29-12-2026 se detuvo antes de escribir porque la ruta Test Site no fue accesible mientras Wix estaba Draft (código HTTP exacto no registrado).
- **Regla 8 F2 directa:** PR #2247 integrada. La saga rechaza `clientHidden=true` antes de disponibilidad, locks o escrituras; el flujo dual interno sigue creando F2 desde F1. Esto corrige el bypass por GUID en la saga, pero no acredita todavía E2E autenticado ni la presentación F1-only en `/my-bookings`.

### TPV y caja
- Medios MVP: efectivo, tarjeta externa y Bizum; pagos mixtos secuenciales; devoluciones en efectivo; movimientos, arqueo X y cierre Z.
- `MovimientosCaja` es fuente canónica de movimientos; `tpvCierres.web.js` es responsable único del cierre Z; `HistoricoCierresZ` es histórico read-only.
- Roles de miembro `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; autorización en backend. Runtime autenticado pendiente.
- 300 EUR es referencia de apertura, no orden de inicialización. La última lectura registrada devolvió `CajaActual=0`; no inicializar sin recuento físico y confirmación.
- [VERIFICADO EN API GITHUB] PR #2145 mergeada en `25baf472776c08080f756a0b24f16aeee959e08a` (cobro POS de reservas offline sin `orderId` previo); PR #2144 en `ee5b78a73523983a9a811730de8c9062916b2658` (limpieza de modales al revocar Dirección); PR #2133 en `8ccb46c30d4f259e59d81a79fa5d5b9089ee8158` y PR #1868 en `14f571869f16294df1a7bc2f06aa10dee007aa24` (exportaciones CSV). La aceptación Runtime autenticada sigue pendiente. Bootstrap de `CAJA_PRINCIPAL` en `CajaActual` (0→1) es tarea de operador tras arqueo y autorización.

### QA, CMS y efectos externos
- **Wix Automations V2 (consulta autenticada read-only 2026-12-30):** 14 automatizaciones `ACTIVE` (10 `PREINSTALLED`, 4 `APPLICATION`). Dos `APPLICATION` usan trigger `wix_form_app-form_submitted` y dos `wix_automations-scheduled_trigger` con acción `agent_maker-delegate_to_llm`. Definición de las dos tareas LLM e historial de ejecuciones no inspeccionados; no se ejecutó ni modificó ninguna automatización. El sitio está Draft. Issue #520 permanece abierta.
- Wix Test Site `?rc=test-site` comparte CMS LIVE con Published; no es sandbox de datos. No ejecutar borrados/escrituras de registros compartidos como si fueran datos aislados.
- PR #2211 permite crear, modificar, resetear y borrar código/documentación/datos sintéticos en entornos realmente aislados. No extiende esa autorización a CMS LIVE compartido ni a efectos reales.
- Nuevos registros sintéticos requieren marcador explícito `PRUEBA-AAAAMMDD-XXXXXXX`; no inferir clasificación QA por fecha, importe, entorno o estado.
- El propietario autorizó un E2E sintético anotado y sin efectos externos. [VERIFICADO EN API GITHUB] PR #2244 quedó mergeada en `e2a10c2595a286cc91966624ba4dcd4039c57637`. En su última ejecución (`52656317240`) el runner llegó al servicio desde `/reserva-online`, pero terminó `FAIL / BOOKING_QA_WRONG_SERVICE`: el título del widget de reserva no correspondió al servicio F1 esperado. `bookingSubmissionAttempted=false`, `businessWritesInvoked=false`, `bookingResult=NOT_STARTED`, `participantNotificationsRequested=false`, `cleanupRequired=false`. No se creó cita ni se inició pago. El Test Site comparte CMS LIVE y no es sandbox.
- **SharePoint/M365 — Capa 3 (corte 2026-12-30):** [VERIFICADO EN CÓDIGO] `src/backend/internalConfig.js` conserva `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false` y `ALLOWED_ENVIRONMENTS=["TEST_EXTERNAL"]`. [OPERADOR — EVIDENCIA EXTERNA APORTADA] app Entra `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`, rol `Sites.Selected` único, grant del sitio `write` (`SiteWriteGrantVerified=true`) y preflight Wix Runtime (`identityValid=true`, `reachable=true`, HTTP 200). ChatGPT no dispone de lectura de Entra ni de logs originales del script; se registran como atestación del operador, no como consulta API independiente.
- **Particiones Capa 3:** [OPERADOR — EVIDENCIA EXTERNA APORTADA] `Provision-SharePointMonthlyPartitions.ps1 -Mode Apply` creó `03_Cierres_Z_Diarios/2026/12` y `2027/01` y reportó 28 rutas requeridas PRESENT para ambos periodos. [VERIFICADO EN API M365 en read-back anterior] existen y son legibles esas dos carpetas de cierres Z, `07_Facturas/2026/12` y `07_Facturas/2027/01`, y `08_Documentos/Ejecuciones/2026/12` y `2027/01`; diciembre de Facturas contenía el archivo QA de ruta observado y enero estaba vacío. No se inspeccionó en esta sesión el JSON completo del aprovisionador ni cada una de las 28 rutas.
- **Routing canónico:** [VERIFICADO EN CÓDIGO] `rawSharePointRouting.js` enruta `invoices` a `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/{YYYY}/{MM}`, cierres a `03_Cierres_Z_Diarios` y documentos/ejecuciones bajo `08_Documentos`. Las facturas recibidas de proveedores sin emisor Wix se custodian en `02_Documentacion_Gestoria/{YYYY}/{MM}/01_Facturas_Recibidas` según decisión de arquitectura del propietario. Las carpetas manuales `01_Facturacion_Emitida` y `02_Facturacion_Recibida_Proveedores` no son rutas de backend para el dominio invoices.
- **Read-back SharePoint 2026-12-30 (conector Microsoft Graph delegado, cuenta Primary, solo lectura):** el sitio `MarianMadridCumplimiento` existe y expone la biblioteca `MarianMadrid_RegistroFiscal` (Drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`). El listado de raíz devuelve nueve carpetas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019`, `08_Auditoria_y_Trazabilidad` y `2026`. Esto actualiza el inventario histórico que indicaba ausencia de `05`/`07`; no acredita inventario recursivo, ACL efectiva, retención ni writer app-only. No se crearon, movieron ni eliminaron elementos.
- **Estado operativo Capa 3:** standby seguro; no habilitar writer, cron, Power Automate HTTP Premium ni canarios. PA-01..PA-05 y controles Entra/Security Defaults/Break Glass no expuestos en los conectores usados; requieren evidencia de consola humana. El inventario de limpieza previo al Go-Live contiene carpeta vacía `2026/T4` en raíz de biblioteca, dos sondas `MM_QA_PERMISSION_PROBE_*.txt` y `QA-RAW-ROUTE-20261218-documentos.json`. No borrar desde ChatGPT ni alterar ACL de Auditoría; ejecutar solo procedimiento de cutover aprobado que preserve retención/auditoría.
- AEAT/Veri*Factu fuera del MVP; runtime limitado a `TEST_EXTERNAL`; producción fiscal y remisiones permanecen bloqueadas.
- No activar cobros/capturas reales, notificaciones a terceros, automatizaciones, jobs, writers externos, remisiones AEAT ni publicación/despliegue sin gates y autorización específicos.

## 3. Estado Wix y aceptación

- GetSiteContext consultado el 2026-12-30 devuelve el sitio **Draft**, Editor clásico, Velo activo, EUR y `Europe/Madrid`, en contradicción con la lectura Published del 2026-12-28. La ruta autenticada `?rc=test-site` no fue accesible en el E2E run (código HTTP exacto no registrado) [52542193545](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52542193545); no se publicó ni desplegó. Ninguna lectura acredita que el HEAD GitHub esté sincronizado con Wix.
- Cinco embeds versionados: `#html1.txt`, `#html2.txt`, `#htmlTPV.txt`, `#htmlAdmin.txt` y `#htmlWidgetCustomService.txt`. Git confirma su contenido; sincronización en Wix Editor y comprobación visual Runtime siguen NOT RUN. El operador debe pegar la versión actualizada de `#htmlTPV.txt` en Wix Editor `/tpv` y publicar el widget/página solo cuando la autorización de release lo permita.
- PR #2213 retiró el modo local standalone de confirmación y logs de depuración; CI contractual pasó, pero no se ejecutó Wix Runtime ni publicación.
- E2E de reservas/Members Area: intento autenticado bloqueado por error de acceso antes del submit (código HTTP exacto no registrado); bookingSubmissionAttempted=false, businessWritesInvoked=false, sin reservas ni cambios CMS. QA runner offline CI PASS (1.738 tests, ESLint PASS) en run [52542193430](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52542193430). Siguen NOT RUN la persistencia/read-back de una nueva reserva y la visibilidad F1/F2 en Members Area. Roles, checkout, conciliación TPV, hardware y SharePoint Graph tampoco están aceptados en Runtime. La corrección de rechazo F2 directo está integrada en `c563d6ea`; el fallo visual `BOOKING_QA_WRONG_SERVICE` sigue pendiente de binding/consulta del widget en Wix Editor.
- **RELEASE: NO-GO.** CI offline verde no equivale a Runtime, tenant, E2E, despliegue ni aceptación comercial.

## 4. Prioridades abiertas

1. Mantener el writer SharePoint fail-closed (`SHAREPOINT_SYNC_CONFIG.ENABLED=false`); la infraestructura/identidad se declara provisionada pero no habilita sincronización ni writer.
2. PR #2176 y #2222 quedaron cerradas sin merge; sus fallos/ramas antiguas no son estado operativo. Revalidar cualquier sospecha contra main antes de reabrir trabajo.
3. Resolver criterios P0/P1 de reservas, TPV, roles, caja, automatizaciones y conciliación con pruebas focalizadas; después ejecutar Runtime autenticado cuando el entorno y los efectos estén contenidos.
4. Inspeccionar tareas e historial de las automatizaciones activas #520 sin dispararlas ni modificarlas.
5. Sincronizar los cinco embeds con Wix Editor clásico y verificar visualmente en Runtime.
6. Resolver branch protection mediante issue #210.
7. Resolver el binding del widget/calendario de la página de servicio en Wix Editor: el último E2E encuentra el servicio, pero el `#heroServiceTitle` no coincide con `Balayage Signature (Degradado Natural)` (`BOOKING_QA_WRONG_SERVICE`). Tras corregirlo, repetir E2E F1/F2 y My Bookings con marcador PRUEBA; no se ha enviado ninguna reserva.
8. Resolver issue #2236: si Members Area muestra F2, sustituir la lista por una vista propia F1-only sin alterar el writer F2.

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