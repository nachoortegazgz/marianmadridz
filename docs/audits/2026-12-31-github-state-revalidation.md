# Consolidación GitHub, limpieza de deuda y continuidad — 2026-12-31

## Corte verificado

- Repositorio: `nachoortegazgz/marianmadridz`.
- Rama: `main`.
- Último HEAD documental: `3375b4aaf5ecd2023f79608843df71c7775c5593`.
- Último baseline de código funcional: `7cf91d12ffbc0f9c5c18e036eff501a7c1f2afc2`.
- PR abiertas: **0** (consulta GitHub API `GET /pulls?state=open`).
- Issues abiertas: **32** (consulta GitHub API `GET /issues?state=open`, excluyendo PR).
- Último commit de código: `fix(tpv): improve modal accessibility and verify Wix Apps contracts`; los commits #2292, #2293 y #2294 posteriores solo modifican documentación.
- RELEASE: **NO-GO**.

## CI del código y del HEAD documental

- Baseline de código `7cf91d12ffbc0f9c5c18e036eff501a7c1f2afc2`: Backend [52893779226](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779226), Documentation [52893779190](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779190) y Wix platform guards [52893779283](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52893779283): SUCCESS.
- HEAD documental `3375b4aaf5ecd2023f79608843df71c7775c5593`: Backend [52897665837](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52897665837) y Documentation [52897665876](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52897665876): SUCCESS. Wix platform guards no se reejecutó porque los commits posteriores solo modifican documentación.

Estos runs acreditan validación offline/documental y guardas de plataforma en el SHA funcional indicado; no acreditan sincronización Wix, publicación, Runtime autenticado ni E2E.

## Integraciones recientes confirmadas

| PR | Resultado | Merge SHA |
|---|---|---|
| #2279 — retirar generación de marcadores QA de runners E2E | MERGED | `7953b32627ab17558e38f2d091b1a636ed1e1800` |
| #2280 — ventana 15 días y pago NO_FEE | MERGED | `6fe9029a1ea6034a17d904818fc0d51b6d5594f3` |
| #2281 — retirar Pricing Plans del flujo público de reservas | MERGED | `8a827dabedbcc07c12312708dc97e7d544fa4454` |
| #2282 — contrato TPV V1 de medios de pago | MERGED | `961a029fa4cf6e558e4fc8cfe43bc66984e545cb` |
| #2285 — contratos Capa 1, trazas y retirada de generación automática QA | MERGED | `855dee45b0151dfb150d1a435d7b697109989865` |
| #2288 — capacidades explícitas de interfaz TPV | MERGED | `12495ad222f637987e48ce63c731685bba47663e` |
| #2289 — actualización documental post-Capa 1 | MERGED | `b5900b38386850d2f7b1e0261669c51ef2a0006b` |
| #2293 — consolidación documental y deuda | MERGED | `75a065040a33759c3993ecd241a49e50e8a68b45` |
| #2292 — retirada de contratos QA obsoletos y alineación de canon/trazabilidad | MERGED | `b82e90f14de7989912c5fb930a6990121fe1dd4f` |
| #2294 — consolidación de STATE-NOW sin snapshots duplicados | MERGED | `629cb96bb0ffa4799b304bd5293b9e55e35ecd4e` |
| #2295 — actualización final de README/REALITY/CHAT-HANDOFF/auditoría | MERGED | `59e2ae255076f025fb8c0940555434ab01b1e868` |
| #2297 — reconciliación de handoff y auditoría post #2294 | MERGED | `3375b4aaf5ecd2023f79608843df71c7775c5593` |

Las PR documentales #2292/#2293/#2294/#2295/#2297 están integradas. Las PR #2296 y #2298 se cerraron sin merge por quedar duplicadas/obsoletas tras los merges concurrentes. La última consulta de PR abiertas está vacía.

## Revisión de código y deuda

### Reservas

- Ventana pública: `SLOT_SEARCH.DIAS_LIMITE=15` en `src/backend/internalConfig.js`; el backend usa fallback 15 y filtra desde mañana hasta hoy +15 inclusive.
- La prueba `RES-15` comprueba hoy rechazado, +1 y +15 aceptados, +16 rechazado y fechas inválidas rechazadas.
- Add-ons: `BOOKINGS_ADDON_CONFIG.MAX_POR_RESERVA=3`; `normalizeAddOnIds` toma `DEFAULT_MAX_ADDONS` de esa constante. La prueba unitaria verifica el rechazo de cuatro elementos por defecto.
- `NO_FEE`: el mapeo habilita ONLINE solo si la opción nativa `online` es true; la matriz de pruebas cubre online true y false.
- El flujo público de la página de servicio ya no tiene import, handler, CTA ni checkout de Pricing Plans.

### Pricing Plans — deuda residual delimitada

- No se encontraron imports ni llamadas de Pricing Plans en la página de servicio ni en el backend de reservas público.
- `@wix/site-pricing-plans` sigue declarado en `package.json` y `package-lock.json`, y aparece en el `wix.lock` generado. No se elimina manualmente en esta intervención: ese lock representa también módulos Wix instalados y no se ha ejecutado una operación Wix CLI para reconciliar el paquete ni una desinstalación de la app del tenant.
- `CATALOG_ENTRY_TYPE.PRICING_PLAN` y su validación de identidad permanecen en `src/backend/data.js`. No forman parte del checkout público; conservan la validación del registro legado de catálogo. Retirarlos sin read-back CMS y migración del registro sería un cambio de datos no justificado.
- Decisión: deuda identificada y acotada; no alterar dependencias generadas ni datos CMS por limpieza cosmética.

### Acceso CMS y límites de cambio

- `src/backend/dataAccess.js` importa `items` de `@wix/data` y eleva las operaciones mediante `auth.elevate`. No se añade acceso directo a CMS.
- AEAT permanece bloqueado: `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `PRODUCTION_APPROVED=false`, único entorno permitido `TEST_EXTERNAL`.
- SharePoint: `SHAREPOINT_SYNC_CONFIG.ENABLED=false`; el gate separado `EXECUTION_TRACES_SYNC_ENABLED=false`.
- Control horario: `STAFF_CLOCKING_CONFIG.WRITES_ENABLED=false`.
- No se cambian secretos, ACL, roles, permisos, tenant Wix, datos CMS, pagos, automatizaciones, jobs, writers externos ni publicación.

### Deuda y riesgos que permanecen

- 32 issues abiertas; PR=0 no equivale a backlog cerrado.
- #1212, #1210 y #1204: checkout Bookings de prueba y lifecycle online F2/Cart V2.
- #416 y #525: CajaActual, conciliación y serialización de escritores.
- #290: claims de webhooks fallidos y recuperación segura.
- #520: historial/efectos de automatizaciones Wix.
- #2254 y #2255: privacidad Members y reconciliación visual GitHub–Wix Editor.
- #1616: autorización TPV por roles en Runtime.
- #210: branch protection; el último registro disponible indica que la integración no pudo leer el endpoint de protección (HTTP 403). No se afirma que main esté protegido.
- #1931: actualización compatible del SDK y dependencias moderadas; no se fuerzan overrides fuera de rangos soportados.

## Evidencia externa y alcance

En esta intervención se revalidó GitHub, no el tenant Wix ni Microsoft 365. Se conserva como última evidencia documentada, sin elevarla a lectura actual:
- Wix GetSiteContext: Draft / Editor clásico / Velo activo en los cortes previos.
- Test Site `?rc=test-site` comparte CMS LIVE; no es aislamiento de datos.
- No hay aceptación demostrada de Runtime autenticado, checkout, roles efectivos, TPV físico, sincronización GitHub–Wix ni publicación.
- SharePoint writer y trazas permanecen deshabilitados; la anotación delegada documentada no prueba el writer app-only Wix.

## Resultado y siguiente paso

- GitHub: **limpio de PR abiertas**, CI post-merge verde en el HEAD observado.
- Código: cambios recientes de Capa 1 y TPV integrados; Pricing Plans retirado del flujo de reservas. No se encontraron candidatos adicionales de borrado seguro en los módulos inspeccionados; las referencias residuales conservan función de compatibilidad o proceden de lockfiles Wix generados.
- Documentación: este informe, `STATE-NOW.md`, `CHAT-HANDOFF.md`, `REALITY.md` y `README.md` se actualizan en una PR documental independiente.
- Próximo trabajo: priorizar P0 Runtime/tenant, no añadir más abstracciones ni eliminar datos/compatibilidad sin read-back.
