# Revalidación de pendientes y ejecución segura — 2026-12-30

## Baseline verificada
- Repositorio: `nachoortegazgz/marianmadridz`
- `main`: `85d818a54a3632dce1523e08c9c206906705bfa6`
- PR abiertas: 0.
- Backend offline quality gates: run [52846818369](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52846818369), SUCCESS.
- Documentation quality: run [52846818339](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52846818339), SUCCESS.
- Wix platform guards: run [52846018873](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52846018873), SUCCESS sobre el último SHA con cambios de código `4f64c41c094efee2933c540b662a187f2fe69b15`. El cambio posterior #2261 es documental.
- Backend run: Layer 1 62 suites / 854 PASS / 0 FAIL; Layer 2 42 suites / 431 PASS / 0 FAIL; tests adicionales 63/63 y 114/114. El log confirma `npm ci`, `node src/backend/tests/run-all.mjs` y ESLint.

## Wix actual
Lectura de Wix GetSiteContext:
- Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`
- Estado **Draft**, Editor clásico, Velo enabled, plan Premium, EUR, Europe/Madrid.
- `wix.config.json` coincide con Site ID y `uiVersion=15941`.
- El árbol Git no contiene `src/velo.dependencies.json`.
- No se puede observar el panel GitHub Integration ni el commit sincronizado desde esta conexión. No se conectó/desconectó GitHub, no se creó otro repo ni se publicó.

## Hallazgos y resolución

### P1 #2255 — GitHub Integration y HTML Components
**Verificado:** configuración local apunta al Site ID correcto; falta `src/velo.dependencies.json`; no se ha demostrado el repo/rama/commit del panel Editor.
**Contrato oficial:** Wix documenta que `velo.dependencies.json` se crea automáticamente al instalar el primer paquete npm y no debe editarse manualmente. La conexión GitHub se inicia desde el Editor y su flujo crea un repositorio nuevo; por eso no se debe pulsar Connect ni desconectar hasta verificar si la integración existente apunta al repo canónico.
**Acción posible ahora:** ninguna mutación remota segura desde API. Pendiente lectura del panel Wix Editor y comparación byte a byte de cinco HTML Components. Los cuatro Custom Embeds están inventariados en el issue #2255; no se alteraron.

Fuentes:
- https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/git-hub-repository-file-structure
- https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/setting-up-git-integration-wix-cli-for-sites
- https://dev.wix.com/docs/develop-websites/articles/workspace-tools/developer-tools/git-integration-wix-cli-for-sites/changes-to-the-editor-when-your-site-is-integrated

### P1 #2254 — privacidad Members
El último inventario documentado de esquemas muestra Members/FullData y Members/PublicData con lectura ANYONE y campos personalizados sensibles (dirección, cumpleaños, alergias/medicación, check-in ID y email). No se leyeron valores ni registros personales. Las colecciones de sistema tienen permisos fijos; la corrección documentada es revisar la privacidad de campos del perfil desde Dashboard → Site Members → Manage Member Info, sin borrar custom fields maestros de Contacts ni registros. No hay control equivalente confirmado por API en esta intervención. Requiere sesión Wix propietaria/admin y prueba anónima de lectura.

### P1 #1918 — tender offline/mixed
**Verificado en código actual:** `events.js` lee la composición de transacciones aprobadas antes del writer. Si hay pagos offline, mezcla o composición no conciliable, enruta a `MANUAL_REVIEW_REQUIRED`, alerta operativa y no crea movimiento fiscal/contable automático.
- Test `EVENT-PAYMENT-13`: pago cash offline no se atribuye a WIX_PAYMENTS; cero filas nuevas en MovimientosCaja.
- Test `EVENT-PAYMENT-14`: depósito online + saldo Bizum offline se enruta a revisión manual; conserva proyección de pago y no crea movimiento.
- CI Backend del HEAD actual SUCCESS.
**Pendiente:** read-after-write/reintento incierto y conciliación end-to-end en Wix Runtime. No ejecutar cobros.

### P0/P1 con corrección de código y aceptación Runtime pendiente
- #290/#291: claim de eventos con lease/CAS y removeById con condición por controlType presentes; Runtime Wix pendiente.
- #164: bridge comprueba `event.source === window.parent` y origen allowlisted; navegador/Preview pendiente.
- #159: token anónimo idempotente; concurrencia real Runtime pendiente.
- #162: lock/journal/fencing de reprogramación dual; reconciliación Runtime pendiente.
- #441: canal POS/WEB separado antes del writer; eventos reales y conciliación histórica #416 pendientes.
- #525: serialización CajaActual y CAS de reconciliación presentes; concurrencia/read-back Runtime pendiente.
- #1616: autorización TPV por roles integrada; prueba autenticada con identidades Runtime pendiente.
- #2236/#188: presentación My Bookings F1-only y controles de acciones F1/F2 requieren Test Site y usuario autenticado.

### P0 bloqueados por entorno o datos LIVE compartidos
- #1212: no se ha acreditado un checkout de prueba Wix Bookings con transacción simulada.
- #1210: lifecycle nativo de F2 tras pago F1 no probado; no marcar F2 CONFIRMED/PAID por inferencia.
- #1204: Wix no garantiza que borrar el cart invalide un pago en vuelo; no cancelar F1/F2 ante estado ambiguo.
- #416: compensaciones históricas y CajaActual requieren correlación de origen; no reintentar ni cerrar caja sin evidencia.
- #520: el inventario documentado muestra automatizaciones PREINSTALLED activas protegidas; no disparar ni eludir protecciones. Historial de ejecuciones pendiente.
- El Test Site `?rc=test-site` comparte CMS LIVE; no es sandbox de datos. El sitio actual está Draft.

### P1 #210 — protección main
- `GET /rulesets` y `?includes_parents=true` devolvieron `[]`.
- `GET /branches/main/protection` devolvió HTTP 403 `Resource not accessible by integration`.
- No se modificó protección ni se puede certificar el estado. Se necesita token/sesión con administración de rulesets/branch protection para exigir PR, impedir force-push/borrado y requerir Backend, Wix platform guards y Documentation quality.

### P2 #1931 — Wix SDK
Las versiones fijadas son inferiores a publicaciones recientes reportadas por Wix. No se hizo upgrade masivo: se requiere changelog por paquete y pruebas de compatibilidad; la antigüedad no demuestra un defecto y una actualización puede cambiar contratos runtime. No forma parte de una corrección segura sin pruebas.

## Invariantes revalidados en main
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`
- `ALLOWED_ENVIRONMENTS=["TEST_EXTERNAL"]`
- `SHAREPOINT_SYNC_CONFIG.ENABLED=false`
- `EXECUTION_TRACES_SYNC_ENABLED=false`
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`
- RELEASE **NO-GO**

## Acciones ejecutadas en esta revalidación
- Consultados HEAD, PR abiertas, issues abiertas, workflows y logs de CI.
- Leído Wix GetSiteContext y documentación oficial Wix de Git Integration y `velo.dependencies.json`.
- Verificados código y tests de clasificación de pagos offline/mixtos.
- Verificados flags de sellado AEAT/M365/fichajes.
- Reconciliación documental de estado/handoff preparada en PR; no se realizaron escrituras en Wix, CMS LIVE, pagos, automatizaciones, SharePoint ni configuración de seguridad de GitHub.


## Revalidación posterior y contención #520 — 2026-12-30
- Query Automations V2 filtrada por ACTIVE: 14 antes de contención; 12 después.
- Dos automatizaciones APPLICATION programadas Agent Maker se desactivaron con Update Automation, preservando todos los campos salvo `configuration.status`. Read-back: `6b25a524-3d7e-4d73-b23d-2a779b77802d` revision 4→5 INACTIVE; `d52ce79b-b26f-46db-8708-383a986c3815` revision 3→4 INACTIVE. Trigger, actions y taskId sin cambios.
- Quedan 12 activas: 10 PREINSTALLED (7 con disableStatusChange=true) y 2 APPLICATION de formularios de contacto que envían correo a colaboradores. No se ejecutaron triggers ni tareas.
- Wix no expone en la API consultada las instrucciones completas Agent Maker ni el historial de ejecución. Issue #520 sigue abierta.
- PR #2262 integrada en main por squash: `df83789e12e84a5dfd30dbbb02a3fb533bc65f4b`. Documentation quality SUCCESS `52850755155`.
