# Estado actual — Marian Madrid

**Corte documental:** 2026-12-07 · **Rama de código inspeccionada:** `main` · **SHA observado al corte documental:** `9e40f355e57713e45557c7be5e2ed80c74b8eeec` (no equivale a SHA Runtime probado)
**Release:** **NO-GO comercial**.

## Actualización documental — 2026-12-07

**HEAD de `main` confirmado para esta revisión:** `9e40f355e57713e45557c7be5e2ed80c74b8eeec`. El SHA anterior `496bfe0d43f9b4d388a84fce53d186f752c70434` es un baseline histórico de Capa 3 y no debe usarse como HEAD actual. El código de la corrección posterior está en PR #979, no en `main`.

### Capa 3 — SharePoint

- [Verificado en evidencia externa aportada el 2026-12-07] Sitio `Marian Madrid - Archivo de Cumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`, IDs de site/drive/list y árbol de ocho áreas documentados en [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
- [Verificado en evidencia Entra aportada el 2026-12-07] La app `wix-marianmadrid-capa3-sync` tiene `Sites.Selected` Application y se mostró `Grant consent successful`.
- [Pendiente] Grant explícito `write` a la app sobre la site collection `MarianMadridCumplimiento`; el consentimiento `Sites.Selected` no concede por sí solo acceso al sitio.
- [Verificado en SharePoint REST aportado el 2026-12-07] `TipoDocumento` es Choice sin valores libres; opciones: `F1`, `F2`, `R1`, `Albaran`, `CierreZ`, `Paquete`, `Laboral`, `Inventario`, `Otro`. No usar `ACCOUNTING_QUARTERLY` como valor.
- [Verificado en código, main SHA anterior] Hay contrato de exportación, adaptador Graph y outbox C3. Hallazgo abierto: el clasificador actual del manifest solo genera `SYNTHETIC_TEST` (o falla); el adaptador contempla `PRODUCTION_CANDIDATE`, pero el flujo inspeccionado no produce esa clasificación.
- [No comprobado] Secretos Wix correctos, grant efectivo, upload, PATCH de metadatos, read-back, SHA-256 extremo a extremo y Wix Runtime.
- [No ejecutado] No se realizaron escrituras SharePoint ni se activó automatización recurrente.

Detalle y secuencia pendiente: [Capa 3 — estado de integración Wix → SharePoint](integraciones/CAPA3-SHAREPOINT-IMPLEMENTATION-STATE-2026-12-07.md).

## Actualización Capa 3 — creación automática de carpetas — 2026-12-07

- [Verificado en código de la rama de continuidad] `sharePointGraph.js` ahora crea automáticamente todos los segmentos faltantes de las rutas allowlist: `_QA_SINTETICO` y `05_Paquetes_Gestoria_Trimestral/{year}-T{quarter}`. Incluye la raíz productiva, que antes debía existir.
- [Verificado en código de la rama de continuidad] El POST de creación de carpetas envía `@microsoft.graph.conflictBehavior=fail` en la URL (query parameter), no en el body, conforme a la nota oficial del recurso `driveItem` de Microsoft Graph.
- [Verificado en código] `sharePointGraph.contract.test.mjs` incorpora aserciones de regresión para la creación de todos los segmentos y el mantenimiento de `conflictBehavior=fail`.
- [No ejecutado] La prueba no se ha ejecutado en esta intervención; no hay resultado CI ni Runtime asociado al cambio.
- [No comprobado] Grant Graph `write`, secretos Wix correctos, creación real de carpetas, upload y read-back SHA-256.
- [Verificado en GitHub] PR [#979](https://github.com/nachoortegazgz/marianmadridz/pull/979) abierta contra `main`; rama `docs/c3-development-handoff-20261207`. [No fusionado] Los cambios no forman parte de `main` y no se dispone todavía de resultado CI para este HEAD.
- Handoff completo: [CAPA3-SHAREPOINT-TECHNICAL-HANDOFF-2026-12-07](integraciones/CAPA3-SHAREPOINT-TECHNICAL-HANDOFF-2026-12-07.md).

## Revalidación GitHub / Wix Runtime — 2026-12-06

[Verificado en GitHub] El workflow Wix Runtime E2E se ejecutó sobre `e5b2f5939648cd830437582944948fe08d1b7d46`:
- [Secret scanning](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47689709674): SUCCESS.
- [Backend offline quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47689709695): SUCCESS.
- [Wix Runtime E2E — CLI Preview](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47689709687): FAILURE.

[Ejecutado en GitHub Actions] En el run Runtime, checkout, Node, validación del runner/PTy, instalación Wix CLI, `wix login --api-key` y `wix whoami` terminaron SUCCESS. Wix CLI seleccionó `Latest commit from the default branch` después de validar el SHA de main.

[Ejecutado en GitHub Actions] La creación del Preview falló con `PUBLISH_PIPELINE_TASK_NOT_FOUND` (Request ID `1796584223.3188229702211481`). El segundo intento terminó con `TimeoutError` al superar nueve minutos. No se generó URL `wix.to`; Playwright, Chromium, smoke online, bridge y runner TPV quedaron SKIPPED. No se ejecutaron escrituras ni mutaciones CMS desde esta ejecución.

[No comprobado] Existencia/validez de `STORAGE_STATE_B64`, `WIX_QA_CUSTOMER_EMAIL` y `WIX_QA_CUSTOMER_PHONE`; sus pasos no llegaron a ejecutarse.

[Verificado en workflow] El modo `bridge-smoke` está declarado, pero el workflow omite la decodificación del storage state para ese modo y la condición del paso E2E exige que `auth_state` termine SUCCESS. No dar el modo por operativo hasta corregir y probar esa condición.

**Conclusión:** autenticación básica Wix CLI verificada; creación de Preview no verificada y fallida en este run; Playwright y Runtime funcional no ejecutados. No atribuir el fallo a TPV/Playwright. No usar el dominio publicado como fallback.

## Estado de código y CI

- [Verificado en GitHub] PR #976 fusionada; incorpora bootstrap de publicación explícito y workflow CLI Preview, con escrituras TPV manualmente protegidas.
- [Verificado en GitHub] PR #975 cerrada/sustituida por #976; PR #964 de consolidación documental fusionada; PR #966 Capa 3 fusionada; PR #967 Fase 2 fusionada.
- [Verificado en GitHub] El commit `e5b2f5939648cd830437582944948fe08d1b7d46` es el checkout probado por el run Wix Runtime; el workflow confirmó selección remota de la rama por coincidencia SHA.
- [CI offline PASS] Run `47689709695`; ver logs del workflow para suite, SDK y ESLint.
- [Secret scanning PASS] Run `47689709674`.
- [Runtime FAIL] Run `47689709687`, bloqueado al crear Preview; sin ejecución Playwright.

## Estado funcional por dominio

- TPV, pagos parciales, Cierre Z y recuperación de justificantes: implementación versionada; Runtime online sigue [No comprobado].
- Bookings simple/dual, gap y calendario: correcciones Fase 2 integradas; Runtime online sigue [No comprobado].
- Wix CLI: autenticación básica verificada en Actions; servicio Preview bloqueado en el run citado.
- Playwright: runner y smoke versionados; no se ejecutaron en el último run.
- CMS, pedidos, pagos offline, caja, Cierre Z: sin nuevas escrituras derivadas del run Runtime fallido.
- Fiscal/SIF/Veri*Factu, PSP real, impresión, Graph/SharePoint y hardware: no acreditados.

## SharePoint / Capa Externa

- [Verificado mediante Microsoft Graph, 2026-12-07] Sitio `Marian Madrid - Archivo de Cumplimiento` (`/sites/MarianMadridCumplimiento`) y biblioteca `MarianMadrid_RegistroFiscal` existen. El sitio devuelve además la biblioteca `Documentos`; no es el destino de cumplimiento definido.
- [Verificado mediante Microsoft Graph, 2026-12-07] Enumerada la raíz de `MarianMadrid_RegistroFiscal` y recorridas las ocho áreas y sus subcarpetas documentadas en [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md). La estructura coincide con el inventario aportado por el propietario. Preservar el histórico; no migrar ni duplicar.
- [ADR alojado en SharePoint] `ADR-2026-10-04-001-Metadatos-Condicionales.md`: 13 columnas opcionales, siete índices y vista `All Documents`; validación de obligatoriedad por tipo documental. Aplicación provisional, validadores pendientes. La existencia/ubicación/autoría del ADR se recuperó mediante el conector; el contenido textual incorporado al repositorio procede de la transcripción facilitada por el propietario.
- [No activado] Ingesta Wix → SharePoint, creación automática de carpetas, validadores automáticos, Power Automate de ingesta, Purview y DLP.
- [No comprobado] Ejecución real de Graph App-Only, Sites.Selected, permisos efectivos de escritura, read-back y cadena SHA-256 extremo a extremo.
- [Regla] Flujo exclusivamente unidireccional Wix → SharePoint. No escribir desde SharePoint hacia Wix.
- [Esquemas descartados] `MarianMadrid-Administracion`, `MarianMadrid-Evidencias` y las cinco bibliotecas propuestas por dominio no son arquitectura vigente. No crear estructuras paralelas.

## Documentación operativa

- [Runbook Runtime E2E](WIX-RUNTIME-E2E-RUNBOOK.md): secretos, versiones, dispatch, modos, preflight, artefactos y diagnóstico.
- [Diseño del runner autenticado](WIX-PREVIEW-AUTHENTICATED-RUNNER.md).
- [Plan Runtime TPV](../tests/runtime/RUNTIME-TEST-PLAN.md).
- [Matriz QA E2E](../tests/runtime/QA-EXECUTION-MATRIX.md).

El resto de snapshots y ejecuciones descritos más abajo son evidencia histórica. No sustituyen esta revalidación ni deben presentarse como estado actual.

---

## Histórico de estado anterior

Los datos y estados del snapshot previo se conservan únicamente como trazabilidad histórica; no deben usarse como estado vivo.

- Propietario: alcance, prioridades, decisiones funcionales y autorizaciones.
- GitHub `main`: código versionado; no acredita el código instalado en Wix.
- Wix Apps: dominios nativos. Wix CMS: entidades propias y proyecciones.
- Documentación oficial Wix/proveedor: contratos técnicos. BOE/AEAT: normativa fiscal.
- [Directrices](PROJECT-DIRECTIVES.md) · [QA](QA-TESTING-POLICY.md) · [Canon](PROJECT-CANON.md) · [Readiness](RELEASE-READINESS.md).

- [Verificado en GitHub] PR [#949](https://github.com/nachoortegazgz/marianmadridz/pull/949), [#950](https://github.com/nachoortegazgz/marianmadridz/pull/950), [#951](https://github.com/nachoortegazgz/marianmadridz/pull/951), [#954](https://github.com/nachoortegazgz/marianmadridz/pull/954), [#957](https://github.com/nachoortegazgz/marianmadridz/pull/957), [#958](https://github.com/nachoortegazgz/marianmadridz/pull/958), [#959](https://github.com/nachoortegazgz/marianmadridz/pull/959), [#968](https://github.com/nachoortegazgz/marianmadridz/pull/968), [#969](https://github.com/nachoortegazgz/marianmadridz/pull/969) y [#970](https://github.com/nachoortegazgz/marianmadridz/pull/970) fusionadas. #957/#958 implementan pagos parciales; #969 recupera auditoría/justificantes; #968 cierra Z por seis medios y configura reserva de stock; #954 gobierna el acceso de página por Wix nativo.
- [Verificado en GitHub] PR #943, #945, #948, #942 y #946 cerradas. El guard token/siteId que #946 introdujo queda retirado por #954.
- [CI ejecutado] PR #951 backend offline quality gates: [run 47475510914](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47475510914) — `completed / success`; log literal: `TOTAL: suites=118 pass=1062 fail=0 failedSuites=0`; Layer 1 `40/523/0`; Layer 2 `18/291/0`; SDK checks y `npm run lint` SUCCESS.
- [CI ejecutado] PR #951 secret scanning: run `47475510908` SUCCESS. Audit artifact: 13 advisories moderate, 0 high, 0 critical.
- [CI post-merge] PR #954: [backend quality gates](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47581015962) SUCCESS; [secret scanning](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47581015953) SUCCESS. PR #955 documentación: backend quality gates y secret scanning SUCCESS (runs `47581260029`, `47581259954`). Wix Runtime autenticado sigue sin ejecutarse.
- [No comprobado] Wix Runtime/Preview, Playwright autenticado, Graph SharePoint y ejecución local en checkout local.

- [Verificado en GitHub] HEAD `aa2025a8b03397b11913433e9bd2191042cf6b11`, merge de PR [#962](https://github.com/nachoortegazgz/marianmadridz/pull/962).
- [CI ejecutado] Backend offline quality gates: [run 47595445047](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47595445047), SUCCESS.
- [CI ejecutado] Secret scanning: [run 47595445028](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47595445028), SUCCESS.
- [Verificado en diff #962] La reconciliación legacy de `CajaActual` deja de depender de `recordNature`. La elegibilidad se determina por singleton/clave, estado heredado, ausencia de sesión, estado inicial, actividad económica cero y contadores válidos. El writer revalida bajo lock y comprueba todos los ledgers TPV sin marcador QA antes de normalizar y hacer read-back.
- [Verificado en GitHub] PR [#963](https://github.com/nachoortegazgz/marianmadridz/pull/963) abierta: validación de metadatos de writers Capa 3/outbox. No modifica TPV ni reservas. CI offline run `47595600257` SUCCESS y secret scanning `47595600287` SUCCESS; sigue fuera de `main`.
- [Verificado en GitHub] PR [#965](https://github.com/nachoortegazgz/marianmadridz/pull/965) abierta y Draft: autenticación del Wix CLI con `CLI_API_KEY` en `workflow_dispatch`. En el check PR `47598994617`, el contrato estático terminó SUCCESS, pero los pasos de instalación/autenticación CLI, validación de URL y E2E Runtime quedaron SKIPPED; ese run no acredita credencial ni Runtime.
- [Verificado en GitHub] PR [#964](https://github.com/nachoortegazgz/marianmadridz/pull/964) es esta consolidación documental, abierta en Draft y todavía no integrada.

## 3. Estado funcional por dominio

### TPV y caja
- [Verificado en PR #969] Recuperación audit-only de ventas ya pagadas sin repetir `addPayments`, read-back del pedido y justificante individual por parcial.
- [Verificado en PR #968] Cierre Z por EFECTIVO/TARJETA/BIZUM/BONO/TARJETA_REGALO/OTROS; primer conteo discrepante bloquea y exige segundo conteo completo; segundo conteo discrepante exige motivo y queda como declaración definitiva; fondo heredado y recuperación idempotente de movimiento/proyección.
- [Verificado en código + Wix live] Wix Orders Settings está en `ON_ORDER_PLACED`; el writer exige esa política antes de crear pedidos y la cancelación repone stock según el trigger leído. No hay inventario paralelo.
- [Verificado en Wix live] 24 productos, 30 variantes, 30 inventory items rastreados y una ubicación; sin stock cero/negativo.
- [Verificado en Wix CMS] `TransaccionesTPV=0`, `MovimientosCaja=0`, `CajaActual` mantiene un singleton legado `OPEN/ONLINE/PRUEBA` sin sesión v3; `ControlOperativo=123`, 0 locks activos; `HistoricoCierresZ=1` legado simulado sin fondo verificable.
- [Verificado en Wix Payments/Orders] 8 transacciones históricas: 5 POS Cash para #10030–#10034, 2 Pay in Person (pedido #10017 y refund #10033) y 1 tarjeta Wix Payments para #10001; 7 APPROVED, 1 REFUND. #10001 tiene Order Transaction APPROVED pero `order.paymentStatus=NOT_PAID`; #10032/#10033 son QA sintéticos confirmados; #10017/#10030/#10031/#10034 sin clasificar. Ninguna está en el ledger TPV personalizado.
- [Verificado en issue #416] La apertura de caja de 300 EUR fue autorizada previamente, pero no se ejecutó. `SESSION_OPEN` reconcilia el singleton legacy y abre la sesión en una misma operación; no existe una reconciliación independiente que lo deje cerrado.
- [CI ejecutado PR #968] 118 suites / 1.071 PASS / 0 FAIL; Layer 1 40/532; Layer 2 18/293; SDK Wix, ESLint y secret scanning SUCCESS.
- [No comprobado] Preview/Runtime autenticado de apertura, venta, pagos, stock decrement/restock, devolución, Cierre Z, read-back e impresión física.

## 4. Pagos parciales TPV

[Verificado en PR #957/#958 y CI offline] Una venta utiliza un pedido Wix único y admite cobros secuenciales parciales con medios distintos. Cada parcial conserva su intención, referencia, registro de pago, movimiento/auditoría y justificante. La venta permanece abierta con saldo pendiente hasta alcanzar el total. Un lote simultáneo de varios medios se rechaza; no equivale a bloquear los parciales secuenciales.

| Issue | Prioridad | Situación | Criterio pendiente |
|---|---|---|---|
| [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416) | P0 | Abierta | Snapshot read-only 04-12: CajaActual PRUEBA/OPEN/ONLINE sin sesión/metadatos v3; 3 compensaciones PENDING_RECOVERY; 2 CitasF2 PENDING_LEDGER (0 €) vinculadas a Orders POS #10033 FULLY_REFUNDED y #10032 PAID. Writer `reconcileUnverifiedPruebaCajaActual` ya está conectado a `abrirSesionCaja` bajo lock; no se ha ejecutado. Pendientes compensaciones/proyecciones y read-back Runtime |
| [#972](https://github.com/nachoortegazgz/marianmadridz/issues/972) | P1 | Abierta | Clasificar #10017/#10030/#10031/#10034 y resolver #10001 (Wix Payments/Order Transaction APPROVED, order.paymentStatus NOT_PAID); no importar pedidos nativos al ledger TPV. |
| [PR #946](https://github.com/nachoortegazgz/marianmadridz/pull/946) | P0 | Cerrada / fusionada | Introdujo `Permissions.Anyone` + guard token/siteId; ese guard fue retirado por PR #954. |
| [PR #954](https://github.com/nachoortegazgz/marianmadridz/pull/954) | P0 | Fusionada en `d494caff` | Acceso a página TPV gobernado por visibilidad nativa Wix; no hay filtro paralelo `MapaStaff`/rol. Wix Runtime de visibilidad y acceso directo a WebMethods no comprobado; no añadir filtros no solicitados. |
| [PR #957/#958](https://github.com/nachoortegazgz/marianmadridz/pull/958) | P0 | Fusionadas | Pagos parciales secuenciales, idempotencia y recuperación legacy implementados; Runtime pendiente. |
| [PR #968](https://github.com/nachoortegazgz/marianmadridz/pull/968) | P0 | Fusionada en `7cc60e04` | Cierre Z por seis medios, segundo conteo, motivo de diferencia, fondo heredado y reserva de stock Wix `ON_ORDER_PLACED`; CI offline 118/1.071/0. Runtime pendiente. |
| [PR #969](https://github.com/nachoortegazgz/marianmadridz/pull/969) | P0 | Fusionada en `891d0063` | Recuperación audit-only de parciales y justificante individual por pago; Runtime pendiente. |
| [PR #970](https://github.com/nachoortegazgz/marianmadridz/pull/970) | P1 | Fusionada en `3d8a73ec` | Alineación documental de contratos TPV/Wix/CMS. |
| [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209) | P0 | Abierta | SIF/Veri*Factu: mapa fiscal, contrato/hash, vectores oficiales, remisión/recuperación y aprobación |
| [#211](https://github.com/nachoortegazgz/marianmadridz/issues/211) | P1 | Abierta | Campaña E2E autenticada Bookings + Payments + agentes, con efectos externos controlados |
| [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164) | P1 | Abierta | Handshake del calendario en navegador/Wix Preview; conservar allowlist y validación de source |

## 5. Bloqueadores y backlog

- [P0 #416](https://github.com/nachoortegazgz/marianmadridz/issues/416): compensaciones `PENDING_RECOVERY` y reconciliación de caja/proyecciones. No reintentar ni alterar ledgers sin reconstruir el origen y usar el flujo canónico.
- [P0 #209](https://github.com/nachoortegazgz/marianmadridz/issues/209): modelo fiscal, SIF/Veri*Factu y aceptación normativa.
- [P1 #211](https://github.com/nachoortegazgz/marianmadridz/issues/211): campaña E2E Bookings/Payments/agentes.
- [P1 #164](https://github.com/nachoortegazgz/marianmadridz/issues/164): handshake del calendario en navegador/Wix Preview.
- [PR #963](https://github.com/nachoortegazgz/marianmadridz/pull/963): validación de metadatos Capa 3; CI offline y secret scanning SUCCESS, abierta y fuera de `main`.
- [PR #965](https://github.com/nachoortegazgz/marianmadridz/pull/965): autenticación Wix CLI; Draft. Check PR estático SUCCESS, pasos CLI/Runtime SKIPPED.
- [PR #964](https://github.com/nachoortegazgz/marianmadridz/pull/964): consolidación documental; Draft, no integrada.

Las cifras de CMS de revisiones anteriores son snapshots fechados, no estado actual. No se ha realizado una lectura CMS nueva en este corte documental.

## 6. Condiciones de aceptación

- [No comprobado] Fingerprint de código instalado en Wix y sincronización Git↔Wix.
- [No comprobado] E2E autenticado de reservas simples/duales, TPV, pagos parciales, devoluciones, X/Z y read-back CMS/Wix Apps.
- [No comprobado] Reconciliación #416, transporte SharePoint, automatizaciones y hardware.
- [No comprobado] Aceptación fiscal SIF/Veri*Factu y aprobación del titular/asesoría.

CI offline no equivale a Runtime. Runtime no equivale a conformidad fiscal ni a GO comercial. Mantener **NO-GO comercial** hasta cerrar los gates y obtener aprobación expresa del propietario.

## 7. Siguiente secuencia

## 7. Registro de esta revisión

La lectura Wix de 2026-12-05 enumeró 42 colecciones, leyó los esquemas de cinco colecciones y completó lectura de los 119 registros `ControlOperativo` y las 17 proyecciones `CitasF2`; fue estrictamente read-only. La web pública respondió y mostró su contenido. `GetSiteContext` reportó `Draft`; no se infiere que el dominio y el código servido estén sincronizados.

La revisión integra #949 (limpieza de import), #950 (auditoría Bookings), #951 (export C3) y #954 (acceso TPV nativo Wix). #946 quedó cerrada y su guard de token/siteId se retiró. La exposición de WebMethods `Permissions.Anyone` está documentada y aceptada por el propietario. No se han ejecutado escrituras CMS, reservas, pedidos, pagos, crons ni Wix Runtime; el transporte SharePoint no está verificado.


## Addendum vigente — 2026-12-06 — pagos parciales secuenciales

- [Verificado en GitHub] Tras PR #968, `main` avanzó a `7cc60e04b6b203a5df26364d01c0d2b74aeb6cfb`; PR #968, #969 y #970 están fusionadas. La documentación de TPV se ha actualizado con el snapshot Wix live del 06-12-2026.
- [Verificado en código por diff de PR] Una venta conserva un único pedido Wix. Cada cobro parcial se envía de forma secuencial con un paymentIntentId propio y orderTransactions.addPayments; el backend acumula pagos confirmados, calcula amountPaidMinor y pendingBalanceMinor, y solo considera pagada la venta al alcanzar el total.
- [Verificado en diff/tests de PR] La interfaz muestra total, pagado y pendiente; ofrece registro del pago restante, mantiene intent/medio/referencia/importe en reintentos, y evita repetir un cobro externo ya iniciado. El exceso de efectivo se trata como cambio; solo el importe aplicado se añade al pedido.
- [Verificado en GitHub Actions] Backend offline quality gates run [47592715273](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47592715273) SUCCESS; 118 suites, 1.063 PASS, 0 FAIL; Layer 1 40/525/0; Layer 2 18/291/0; SDK y ESLint SUCCESS. Secret scanning [47592715276](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47592715276) SUCCESS.
- [No comprobado] Wix Preview autenticado: venta única, dos o más parciales de medios distintos, Add Payments y read-back del mismo pedido, persistencia de PAGOS/ledger/auditoría, emisión/impresión de cada justificante y saldo pendiente tras cada parcial.
- [No comprobado] El workflow Wix del PR no ejecuta Runtime: su job de PR valida sintaxis/contratos y declara ausencia de credenciales. Para Runtime requiere workflow_dispatch, STORAGE_STATE_B64, URL Preview y autorización explícita de escrituras QA/efectos externos. No se ha despachado.
- [Pendiente P0 #416] Tres compensaciones fiscales PENDING_RECOVERY y la reconciliación del singleton CajaActual; no reintentar, completar, borrar ni fabricar ledgers sin reconstruir el origen.
- [Pendiente P0 #209] Configuración fiscal/SIF y Veri*Factu: identidad emisora, serie, declaración responsable, vectores AEAT, hash, transporte, certificado y autorización de asesoría/titular.
- [Pendiente P1 #211] Campaña E2E Bookings/Payments/webhooks/agentes con sandbox confirmado, datos sintéticos y comunicaciones neutralizadas.
- [Pendiente P1 #164] Validación de MessageEvent.source y handshake del calendario en navegador/Wix Preview; conservar allowlist y rechazo de iframe hermano.
- [No comprobado] El estado de sincronización Git↔Wix y fingerprint del código servido. No se ha desplegado con Wix CLI ni se ha modificado CMS/configuración.

**Criterio de aceptación de pagos parciales:** un único pedido; por ejemplo, 30,00 EUR efectivo + 20,00 EUR tarjeta externa confirmada + resto Bizum confirmado. Después de cada parcial: ticket del importe aplicado, venta abierta y saldo pendiente correcto. Al último parcial: total conciliado, estado PAID/CONFIRMADA y saldo cero. No se acepta una prueba de mocks como evidencia Runtime.


## Addendum vigente — 2026-12-06 — Capa 3 outbox SharePoint

- [Verificado en GitHub] PR [#966](https://github.com/nachoortegazgz/marianmadridz/pull/966) abierta y mergeable; rama `fix/c3-outbox-writer-validation-20261206-main`, commit de código `8bbbb8c2c4c4d00781b73f7c7c7fc4ceddd90238`, HEAD actual de PR `6c3d3fb58c5391dc93587e2d750f8a20e85b5b0e`, base main `aa2025a8b03397b11913433e9bd2191042cf6b11`. PR #963 quedó cerrada como sustituida. La PR #966 no está fusionada: los cambios no forman todavía parte de main.
- [Verificado en código de la rama #966] `src/backend/exports/integrationOutbox.js`: `appendC3PreparedEvent`, `appendC3VerifiedEvent` y `appendC3DeliveryFailureEvent` usan normalización/validación estricta de exportId, artifactId, checksum SHA-256, año, trimestre y recordCount; exigen fileName/itemId y checksum coincidente en read-back; rechazan attemptNumber booleano y nextAttemptAt no textual/inválido. Se mantienen ID determinista, idempotencia, read-back fuerte y append-only.
- [Verificado en tests de la rama #966] `src/backend/tests/integrationOutbox.contract.test.mjs`: regresiones para recordCount inválido, periodo inválido, fileName ausente, attemptNumber booleano y timestamp numérico.
- [CI offline PASS] Backend quality gates run [47600190049](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47600190049): Capa 1 = 40 suites / 525 PASS / 0 FAIL; Capa 2 = 18 suites / 291 PASS / 0 FAIL; suite completa = 118 suites / 1.064 PASS / 0 FAIL; contrato outbox = 8 PASS / 0 FAIL; SDK eCommerce Cart, SDK eCommerce Transactions, SDK TPV y ESLint SUCCESS. Secret scanning run [47600190100](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47600190100) SUCCESS.
- [No comprobado] Wix Runtime/Preview/Published, Microsoft Graph real, permisos efectivos de la biblioteca y read-back real SharePoint. CI offline no acredita transporte ni despliegue.
- [Pendiente de cierre Git] Fusionar PR #966 tras revisión/aceptación y verificar post-merge CI sobre el nuevo SHA de main.
- [Pendiente Runtime Capa 3] Confirmar biblioteca/carpeta y permisos SharePoint; ejecutar entrega controlada y read-back con identidad/traceId/testRunId y sin PII/secrets innecesarios.
- [Alcance de este hilo] No se modifican TPV ni reservas.
