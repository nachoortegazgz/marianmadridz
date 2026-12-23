# Auditoría de anotaciones QA TPV y continuidad Runtime — 2026-12-23

**Objeto:** hacer que el runner E2E invoque el writer Velo canónico de anotaciones y conservar evidencias QA sin tocar datos comerciales reales.

## 1. Baseline y certeza

- Site ID: `188bed94-177c-4bc9-a9f0-35080d874f3e`; Wix Editor clásico + Velo.
- GitHub API identificó `main` en `e2109539bedf04236ff7701cd4d065e1118b9188` al crear PR #1643. Hay una contradicción documental: el `docs/STATE-NOW.md` leído en ese mismo repositorio declara `4b4b6c3013cd3f357fde81d01c8fdfc2e43d165c`. Reconciliar antes de usar cualquiera de los dos como SHA instalado en Wix.
- El sitio está documentado como Draft; la revisión efectivamente cargada en Wix Editor no está acreditada.
- No se ejecutó Wix Runtime, Preview E2E, pago, reembolso, movimiento de caja, arqueo ni cierre Z en esta intervención.

## 2. Implementación de marcadores y evidencia

**Verificado en código del commit base e2109539:**
- `src/backend/qaRecordMarker.js` valida `QA-AAAAMMDD-XXXXXXX`, crea marcadores deterministas por clave idempotente y rechaza nuevos marcadores `PRUEBA-`.
- `src/backend/tpv/tpvVentas.web.js` acepta `recordMarker` explícito incluso con la generación automática desactivada; el marcador se incorpora a los conceptos de venta y auditoría.
- `src/backend/tpv/tpvCierres.web.js` acepta y persiste `recordMarker` en arqueos/cierre Z.
- `src/backend/tpv/tpvRepository.js` propaga el marcador a la descripción del ledger físico y a la auditoría.
- `src/backend/qaE2eAnnotations.web.js` ofrece `createQaE2eAnnotation`: guard backend de STAFF/colaborador, validación de esquema, idempotencia y lectura fuerte tras escritura en `QAE2ESimulaciones`.
- Hueco localizado: el runner `scripts/wix-published-site-tpv-e2e.mjs` marcaba las operaciones TPV, pero no invocaba ese writer para conservar el estado E2E en la colección de anotaciones.

**Cambio propuesto en PR #1643:**
- Expone `QA_ANNOTATION_CREATE` por el bridge de TPV, delegando exclusivamente en el WebMethod existente.
- El runner crea anotación `STARTED` y estado terminal `PASS/FAIL/BLOCKED` mediante el writer Velo.
- Conserva `testRunId`, marcador QA, SHA inmutable, `traceId` y evidencia allowlisted sin PII.
- Exige SHA de 40 caracteres en modo de escritura.
- No cambia los writers financieros ni llama a CMS REST para crear anotaciones.

PR: https://github.com/nachoortegazgz/marianmadridz/pull/1643  
Head de código validado: `05a578f343edf93f5dc73634146da4d1aa317193`  
Estado: abierta, Draft, mergeable; no integrada ni desplegada.

### CI sobre el head de código

- Backend offline quality gates — [run 51454794046](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51454794046): **SUCCESS**. Layer 1: 61 suites / 759 PASS; Layer 2: 45 suites / 397 PASS; suite offline completa: 189 suites / 1.526 PASS; 0 fallos. Sintaxis runner, dependencias críticas, Wix SDK checks y ESLint también SUCCESS.
- Wix platform guards — [run 51454794102](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51454794102): **SUCCESS**.
- Documentation quality — [run 51454794029](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51454794029): **SUCCESS**.
- Primer intento Backend Quality [run 51454480505](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51454480505) falló en Layer 1 porque el HTML no admitía el nuevo mensaje auxiliar. Se corrigió separando `AUXILIARY_WRITE_OPERATIONS` de las operaciones sincronizadas con caja; el head posterior pasó todas las suites.

Estos checks son offline/estáticos. No acreditan Wix Preview/Runtime ni persistencia en Sandbox.

## 3. Read-back Wix CMS

Lectura actual de las colecciones nativas mediante Wix Data API. No se hicieron escrituras en estas colecciones durante esta auditoría.

| Colección | Recuento | Observación |
|---|---:|---|
| `QAE2ESimulaciones` | 10 | 2 anotaciones canónicas nuevas de lectura, 8 heredadas no conformes |
| `TransaccionesTPV` | 8 | registros sintéticos históricos de `TPV-1797976047595`, sin marcador QA canónico |
| `MovimientosCaja` | 1 | registro sintético histórico no conforme |
| `CajaActual` | 0 | sin singleton/sesión canónica visible en esta lectura |
| `ControlOperativo` | 1 | `RATE_LIMIT/ACTIVE`, no identificado como lock TPV |
| `HistoricoCierresZ` | 0 | sin cierre histórico en esta lectura |

Las dos anotaciones canónicas insertadas previamente son:
- `TPV-CMS-READONLY-AUDIT / PASS`
- `TPV-RUNTIME-ACCEPTANCE / BLOCKED`

Ambas usan `QA-20261223-MMTPV01`, `testRunId=8d7f0b20-4e31-4f2c-9a65-1c2a8b7e5d90` y commit `e2109539bedf04236ff7701cd4d065e1118b9188`. Se releen con éxito desde Wix. Se insertaron directamente en CMS para dejar constancia de la auditoría; **no** a través del WebMethod Velo. Por ello no acreditan el guard ni el writer Runtime.

Los ocho registros heredados de `TPV-1797976047595` se conservan intactos. Sus campos `qaMarker`, `recordNature`, `environment`, `status`, `commitSha` y `evidenceJson` no cumplen el contrato canónico actual. No deben presentarse como E2E verificado ni eliminarse por heurística.

La lectura muestra datos de `WIX_LIVE_CMS`; no se ha probado que una llamada backend desde Preview escriba exclusivamente en Sandbox. Las colecciones Wix Apps (Orders/Bookings/Payments) permanecen en LIVE incluso desde Preview.

## 4. Bloqueos de aceptación

### P0 — impiden habilitar escritura E2E/GO

1. **#520 — automatizaciones Wix.** Siete automatizaciones PREINSTALLED siguen ACTIVE con `disableStatusChange=true`. Tres overrides configurables quedaron INACTIVE y verificados; las siete protegidas pueden producir correos/notificaciones ante sus triggers. Historial de ejecuciones y contención global no acreditados.
2. **#525 — concurrencia CajaActual.** El código de lock/CAS se integró en PR #528; falta demostrar concurrencia real, read-back y recuperación en Wix Runtime.
3. **#1212 — entorno no productivo de Bookings.** No está acreditado un entorno soportado que permita checkout Bookings con pago simulado sin fondos reales. Test Purchase de Stores no cubre Bookings.
4. **#1210 — ciclo F2.** No se ha demostrado el estado nativo de F2 después del pago único de F1 mediante Cart V2. No confirmar F2 manualmente con métodos que Wix prohíbe para checkout eCommerce.
5. **#1204 — expiración Cart V2.** No está demostrada la cancelación segura ni el rechazo de pagos tardíos tras expirar el hold de 10 minutos.
6. **#1403 — mantenimiento CMS Draft.** La aceptación Runtime de permisos/identidades y el binding server-side al Site ID QA siguen pendientes. No ampliar permisos ni tocar Wix Apps.

### P1 — impiden certificar operatividad completa

7. **#1616 — RBAC Runtime.** MEMBER STAFF, MEMBER PROPIETARIO, miembro sin rol y USER colaborador no se han probado en Runtime. STAFF debe quedar excluido de operaciones manager-only.
8. **#471 y #435 — aislamiento Sandbox/Live.** No existe prueba E2E de que Preview escriba en Sandbox y deje LIVE sin cambios. No se puede inferir aislamiento por el nombre de colección ni por un marcador QA.

## 5. Seguridad y decisiones

- No borrar, actualizar ni reclasificar las 8 anotaciones heredadas ni los registros históricos de transacciones/movimientos.
- No insertar ventas, pagos, devoluciones, movimientos, sesiones ni cierres por REST/CMS directo.
- Los ledgers y movimientos se anotan a través de los writers TPV canónicos; las evidencias resumen se escriben por `createQaE2eAnnotation`.
- No ejecutar el workflow de escritura mientras Sandbox no esté confirmado visualmente y los efectos de automatizaciones/notificaciones no estén contenidos.
- No usar Wix Payments real, PSP, notificaciones, inventario externo, AEAT, Veri*Factu, SIF, firma ni hardware.
- AEAT/Veri*Factu permanecen fuera del MVP y aislados.

## 6. Siguiente secuencia segura

1. Revisar y obtener CI de PR #1643 sobre su SHA final.
2. Integrar la PR solo tras revisión humana y autorización expresa.
3. Confirmar visualmente CMS Sandbox en Wix Editor Advanced Settings.
4. Resolver #520, #471/#435 y las guardas de notificaciones/efectos externos.
5. Ejecutar el runner en Preview con identidad QA STAFF, anotaciones STARTED y terminal por WebMethod Velo, y read-back de las colecciones.
6. Verificar que LIVE permanece inalterado; después ejecutar pruebas separadas de RBAC y concurrencia.
7. Mantener el release comercial NO-GO hasta cerrar los gates P0 y aceptación Runtime.

**Resultado de esta auditoría:** el mecanismo de anotación Runtime queda propuesto en PR #1643; la persistencia directa de las dos anotaciones de auditoría está verificada por read-back Wix. La anotación a través del writer Velo y el E2E de operaciones TPV siguen NOT RUN.
