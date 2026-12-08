# Estado actual del proyecto — Marian Madrid

**DIRECTRIZ DE ORO:** `www.marianmadrid.es` (Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`) es el único sitio QA accesible por el dominio público, sin clientes reales, sin actividad comercial y sin registros operativos reales. Todos los datos operativos son QA/sintéticos. No añadir cautelas por actividad comercial real ni inferirla del dominio o del estado Published. Solo el propietario puede cambiar esta condición.

**Última revisión GitHub:** 2026-12-09 (rama autorizada; sin cambios en main)
**Repositorio:** `nachoortegazgz/marianmadridz`
**HEAD main observado en remoto:** `d19e47a7313082f51a29b522287782d73720c47e` — solo lectura el 08-12-2026; no se modificó `main`.
**CI histórico verificado:** backend quality gates SUCCESS (run `47392643190`): `119 suites / 1.062 PASS / 0 FAIL`; ESLint SUCCESS; secret scanning SUCCESS (run `47392643122`). No se afirma aquí que ese run corresponda al HEAD actual de `main`.
**Decisión:** **NO-GO comercial**. El código integrado supera CI offline; la aceptación Wix Runtime, la conciliación operativa y la habilitación fiscal no están acreditadas.

## Hito Capa 3 SharePoint — actualización 2026-12-09

- [Verificado en GitHub] La rama autorizada `feat/capa3-sharepoint-auto-sync` incorpora el merge `66562e1297bcaa545b9b64df52e02efa05e5468a`, publicado por fast-forward en `nachoortegazgz/marianmadridz`. El árbol quedó limpio; no se modificó `main`.
- [Pruebas offline ejecutadas] 62/62 pruebas focalizadas con el loader oficial del repositorio; `node --check` de módulos Capa 3 y `git diff --check` correctos.
- [Verificado en Graph Explorer] El GET `lists/{listId}/drive` devuelve el drive específico de `MarianMadrid_RegistroFiscal`, distinto de `Documentos`. La API de secretos de Wix comparó el valor configurado de `MM_GRAPH_DRIVE_ID` con ese ID y confirmó igualdad; no mostró ni modificó el secreto.
- [Verificado en Graph Explorer] Existe un grant de aplicación `Sites.Selected` acotado al sitio objetivo con rol `write` para `wix-marianmadrid-capa3-sync`. La app Wix conserva `Sites.Selected`; no se elevó a permisos amplios.
- [Verificado internamente por Wix Secrets API] GET HTTP 200 y `nonEmpty=true` para los cinco secretos `MM_GRAPH_*`; ningún valor se devolvió ni registró. Esto confirma presencia, no validez del client secret.
- [Intento no concluyente] Dos intentos de token OAuth desde `ExecuteWixAPI` devolvieron `TOKEN_REQUEST_FAILED` sin código HTTP. No permiten atribuir el fallo a las credenciales ni confirmarlas. Graph Explorer en el navegador cloud abrió sin sesión Microsoft autenticada.
- [No comprobado] Token app-only válido, llamada desde Wix Runtime, carga de archivo, PATCH/read-back de metadatos ni prueba E2E. El consentimiento delegado amplio usado en Graph Explorer queda pendiente de verificar/revocar; no es permiso de la app Wix.
- [Esquema Graph leído parcialmente] GET `/lists/{listId}/columns` devolvió HTTP 200. Se observaron columnas personalizadas `FechaOperacion` (dateOnly, indexada), `TipoDocumento` (Choice, indexada; opciones conocidas en el estado Capa 3), `PreviousHash` (texto 64), `NIFEmisor` (texto), `PeriodoFiscal` (texto 7), `BaseImponible` y `CuotaIVA` (Currency es-ES), además de columnas de sistema. Faltan columnas y propiedades al final de la respuesta; no se han escrito metadatos.
- [Histórico, supersedido para el grant] Verificación de 2026-12-08 04:23 CET: `sessionStorage['msal.interaction.status']` no contenía estado activo. La documentación oficial MSAL recomienda esperar la interacción activa y probar una carga/pestaña nueva; tras cargar Graph Explorer de nuevo y confirmar el único scope delegado autorizado, el control Consent devolvió de nuevo `Scope consent failed - interaction_in_progress`. `window.open` a pestaña nueva fue bloqueado. La pantalla mantuvo identidad `Admin Marian Madrid` y tenant `marianmadrid`; no se aplicó consentimiento ni se obtuvo GET de permisos. Inventario de configuración: Wix y GitHub habilitados; Microsoft Learn deshabilitado; no existe conector Microsoft/SharePoint habilitado. Referencia de diagnóstico: [Microsoft Learn — MSAL error handling](https://learn.microsoft.com/entra/identity-platform/msal-error-handling-js).
- [Implementado en código, no en Runtime] Clasificación fail-closed por marcador canónico; transporte solo a `_QA_SINTETICO`, sin sobrescritura, con read-back SHA-256 y outbox append-only. El transporte no implementa aún PATCH/read-back de metadatos.
- Documentación actual: [estado corregido y copia del adjunto](integraciones/CAPA3-SHAREPOINT-IMPLEMENTATION-STATE-2026-12-08.md) y [ADR de permisos y transporte](architecture/ADR-2026-12-08-CAPA3-SHAREPOINT-SITE-GRANT.md). La evidencia por segmentos de columnas está en `/tmp/capa3-graph-columns-evidence.txt` y se consolidará cuando se complete la lectura.

> Este documento es la única fuente de estado resumido. Los informes con fecha, SHA o snapshots anteriores son evidencia histórica, no estado vivo. Revalidar GitHub y Wix antes de cada intervención.

## 1. Estado verificable de GitHub

- [Histórico — revisión anterior] El 2026-12-05 `main` se observó en `48edda3a`; CI SUCCESS: 118 suites / 1.057 PASS / 0 FAIL, ESLint SUCCESS y secret scan SUCCESS. El HEAD actual observado el 2026-12-08 figura arriba.
- [Histórico — revisión anterior] PR [#940](https://github.com/nachoortegazgz/marianmadridz/pull/940) estaba MERGED en `c6fc0fb`; PR [#941](https://github.com/nachoortegazgz/marianmadridz/pull/941) estaba abierta. El HEAD `dc09504a` mostró 118 suites / 1.056 PASS / 0 FAIL, ESLint SUCCESS, contrato TPV estático SUCCESS (14 PASS / 0 FAIL) y Gitleaks SUCCESS. No acredita Wix Runtime.
- [CI ejecutado] Backend quality gates: [run 47392643190](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47392643190) — `completed / success`; log literal: `TOTAL: suites=119 pass=1062 fail=0 failedSuites=0`; `npm run lint` SUCCESS.
- [CI ejecutado] Secret scanning: [run 47392643122](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47392643122) — `completed / success`.
- [No comprobado] Ejecución local de `npm test`/ESLint en un checkout local.

## 2. Avances integrados

### Reservas y sincronización
- [Verificado en historial Git] Writer Bookings V2 elevado unificado para F1/F2.
- [Verificado en historial Git] Reconciliación de cancelación dual condicionada a estados nativos de ambas reservas; pares incompletos permanecen en reparación.
- [Verificado en historial Git] Retirada de helper de duración F2 contradictorio.
- [No comprobado] Aceptación E2E autenticada en Wix Preview/dominio público.

### TPV y caja
- [Verificado en PR #933/#934] Idempotencia de venta y refund, recuperación de replay, locks de sesión y lock CAS global del ledger físico, validación de movimientos, filtro de Ticket Z por sesión y recuperación protegida por estado de pedido PAID.
- [Verificado en PR #934] Reconciliador CajaActual usa `recordSource` canónico, comprueba identidad del singleton y conserva snapshot monetario legado antes de normalizar la proyección.
- [CI ejecutado] Contratos y suite offline verdes en el HEAD revisado.
- [No comprobado] Caja, venta, pago, devolución, X/Z, read-back y conciliación en Wix Runtime.

### Identidad y configuración
- [Verificado en historial Git] Identidad colaborador USER diferenciada de MEMBER; seeder fiscal administrativo con singleton canónico y validación de identidad fiscal.
- [No comprobado] Configuración fiscal real aprobada ni activación SIF.

## 3. Bloqueos abiertos

| Issue | Prioridad | Situación | Criterio pendiente |
|---|---|---|---|
| [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416) | P0 | Abierta | Snapshot read-only 04-12: CajaActual PRUEBA/OPEN/ONLINE sin sesión/metadatos v3; 3 compensaciones PENDING_RECOVERY; 2 CitasF2 PENDING_LEDGER (0 €) vinculadas a Orders POS #10033 FULLY_REFUNDED y #10032 PAID. Writer `reconcileUnverifiedPruebaCajaActual` ya está conectado a `abrirSesionCaja` bajo lock; no se ha ejecutado. Pendientes compensaciones/proyecciones y read-back Runtime |
| [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209) | P0 | Abierta | SIF/Veri*Factu: mapa fiscal, contrato/hash, vectores oficiales, remisión/recuperación y aprobación |
| [#211](https://github.com/nachoortegazgz/marianmadridz/issues/211) | P1 | Abierta | Campaña E2E autenticada Bookings + Payments + agentes, con efectos externos controlados |
| [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164) | P1 | Abierta | Handshake del calendario en navegador/Wix Preview; conservar allowlist y validación de source |

El estado de las issues se ha consultado en GitHub durante esta revisión. Los detalles CMS contenidos en sus cuerpos son históricos salvo que incluyan una lectura fechada posterior.

## 4. Límites de aceptación

- [No comprobado] SHA/fingerprint de código instalado en Wix y sincronización Git↔dominio público. `GetSiteContext` devolvió estado Wix `Draft` el 2026-12-05, mientras la URL pública respondió con la página del sitio; esta discrepancia queda abierta para Hito 1.
- [No comprobado] Wix CLI autenticado (`wix whoami`), Preview y dominio público E2E y Playwright autenticado.
- [Verificado en Wix read-only 2026-12-05] 42 colecciones CMS. `CajaActual`=1 (`PRUEBA/OPEN/ONLINE`, sin `sessionId`, fondo/efectivo/esperado/contado 0 €, `salesCount=0`, última operación `INITIAL_STATE`, referencia `PRUEBA-...-ORDERID`); `ControlOperativo`=119 (3 `COMPENSATION/PENDING_RECOVERY`, 0 intentos; 13 `TPV_TEST_RUN` históricos); `CitasF2`=17 (14 CONFIRMED, 3 PENDING; 2 `PENDING_LEDGER`, ambos importe 0 €); `TransaccionesTPV`=0; `MovimientosCaja`=0. Lectura completa de los 119 registros de `ControlOperativo` y de las 17 proyecciones `CitasF2`. No se han realizado escrituras CMS, pedidos, pagos, reservas ni automatizaciones.
- [No comprobado] Impresión física, cajón, lector, conciliación bancaria y transporte real de Capa 3.
- SIF/Veri*Factu permanece separado y fail-closed. No declarar conformidad ni activar remisiones productivas.

## 5. Plan de cierre — siete hitos restantes

La secuencia y criterios de aceptación están centralizados en [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md). El siguiente trabajo ejecutable es Hito 1: baseline Runtime en dominio público y reconciliación canónica #416. No se consideran completados hitos por documentación o tests offline.

## 6. Documentación rectora

- [Directrices maestras](PROJECT-DIRECTIVES.md)
- [Política QA](QA-TESTING-POLICY.md)
- [Canon de arquitectura](PROJECT-CANON.md)
- [Flujo TPV](TPV-UNIFIED-FLOW.md)
- [Plan de cierre y prompts](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md)
- [Release readiness](RELEASE-READINESS.md)
- [Índice documental](INDEX.md)

## 7. Registro de esta revisión

La lectura Wix de 2026-12-05 enumeró 42 colecciones, leyó los esquemas de cinco colecciones y completó lectura de los 119 registros `ControlOperativo` y las 17 proyecciones `CitasF2`; fue estrictamente read-only. La web pública respondió y mostró su contenido. `GetSiteContext` reportó `Draft`; no se infiere que el dominio y el código servido estén sincronizados.

La intervención elimina seis símbolos muertos y ajusta un contrato offline; actualiza el estado GitHub/CI y registra un snapshot Wix read-only. No modifica CMS, reservas, pedidos, pagos ni ledgers; no ejecuta el cron global ni Wix Runtime.
