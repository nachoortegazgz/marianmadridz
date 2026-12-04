# Estado actual del proyecto — Marian Madrid

**Corte verificado:** 2026-12-04 04:35 UTC  
**Repositorio:** `nachoortegazgz/marianmadridz` · rama `main`  
**Código funcional base verificado:** `c796a9dfdb10455b8e222546d6a3b2d8472069a2`  
**Consolidación documental:** PR #911 · merge commit `7da0d15611ffa94e3980522777a02dc763aabbe5`  
**Release:** NO-GO comercial  
**QA:** sitio único `https://www.marianmadrid.es`, Published y sin actividad comercial real, según confirmación expresa del propietario y [QA-TESTING-POLICY](QA-TESTING-POLICY.md), revisión 2.

## 1. Resumen ejecutivo

- [Verificado en GitHub] PR #909, #910 y #911 están integradas en `main`. #909 corrigió expectativas obsoletas de clasificación temporal/marcador y autorización de DTO/caja en tests; no cambió las reglas de autorización productiva. #910 alineó documentación. #911 consolidó el estado, directrices, índice, readiness y archivo documental, y creó la matriz Gemini.
- [Verificado en GitHub Actions] En el HEAD actual, Backend offline quality gates SUCCESS (run [47265830685](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47265830685)) y Secret scanning SUCCESS (run [47265830663](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47265830663)).
- [Verificado en logs del workflow] Layer 1: 40 suites / 492 PASS / 0 FAIL. Layer 2: 18 suites / 291 PASS / 0 FAIL. Suite completa: 110 suites / 996 PASS / 0 FAIL. Verificaciones Wix SDK y ESLint SUCCESS.
- [Verificado en GitHub Actions, post-merge PR #911] Backend offline quality gates SUCCESS (run [47267549945](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47267549945)); Secret scanning SUCCESS (run [47267549941](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47267549941)). Los logs del backend registran Layer 1: 40/492/0; Layer 2: 18/291/0; suite completa: 110/996/0.
- [Verificado en GitHub] PR #911 está MERGED. El merge commit de la consolidación documental es `7da0d15611ffa94e3980522777a02dc763aabbe5`.
- [No comprobado en este corte] No se ejecutó Wix Preview/Runtime autenticado después de los cambios de documentación/tests #909/#910. No se hicieron escrituras Wix, reservas, pagos, devoluciones ni cierres en esta intervención.
- [No comprobado] La sincronización del SHA de GitHub con el código cargado/publicado en Wix no está acreditada. Published describe el sitio QA, no demuestra que este HEAD esté desplegado.

**Conclusión:** repositorio y CI offline en verde; aceptación E2E en Wix y GO comercial pendientes. No confundir CI PASS con Runtime PASS.

## 2. Últimas correcciones integradas

| Elemento | Estado y evidencia |
|---|---|
| PR #909 | MERGED; corrección de tests de marcador explícito, DTO seguro y roles TPV. SHA de PR `c383e8427944ace6eb883f8f9674deaf91484314`; merge `be882cea778697d571f3e18c8966ef948f975684`. |
| PR #910 | MERGED; actualización de estado tras PR #909. SHA de PR `d6a325c02a5c5e500a7e9bfc3d47a72809d3d245`. |
| PR #911 | MERGED; consolidación documental, archivo de snapshots obsoletos y matriz Gemini. Merge `7da0d15611ffa94e3980522777a02dc763aabbe5`; workflows post-merge Backend y Secret scanning SUCCESS. |
| PR #907/#908 | Fallaron Layer 1 por tests que aún esperaban el corte UTC 2027 y `operationTimestamp`; no era un fallo de Runtime. PR #907 Runtime E2E SUCCESS es evidencia histórica de ese run, no aceptación de HEAD actual. |
| Código productivo | Los PR #909/#910 no modificaron lógica productiva TPV; #909 actualizó tests y #910 documentación. |

## 3. Contratos vigentes

- Clasificación sintético/real: solo marcador `PRUEBA-AAAAMMDD-0000XXX` mediante helper compartido. La fecha no clasifica.
- Código único de dominio; no introducir ramas paralelas de negocio para QA.
- QA revisión 2: sitio Published designado, pasarela real bloqueada/simulada, un único contacto autorizado gestionado por secretos, revisión de automatizaciones y ciclo completo por writers canónicos.
- Métodos de pago V1 presentes en el contrato de código: `EFECTIVO`, `TARJETA`, `BIZUM`. Tarjeta/Bizum se registran como medios presenciales externos; no equivale a integración/captura PSP. Pago dividido, bonos y tarjetas regalo requieren contrato propio antes de habilitarse.
- Ticket Z bloquea si quedan ventas pendientes; debe conciliar Ticket Z, CajaActual, ledger/movimientos y cierre.
- Mantener permisos server-side, origen permitido + nonce, idempotencia, locks y liberación, errores estructurados con `traceId`, append-only en registros contabilizados/cierres.
- Wix Apps gobierna Bookings, Stores y Orders nativos; CMS gobierna entidades propias/proyecciones; GitHub gobierna código versionado.

## 4. Pendientes priorizados

### P0 — análisis y cierre de riesgos funcionales
1. Analizar **todos y cada uno** de los puntos de [GEMINI-AUDIT-TRACKER](GEMINI-AUDIT-TRACKER.md) contra HEAD `c796a9d`. La auditoría original en raíz se conserva como fuente; sus diagnósticos son hipótesis históricas hasta reproducirlos.
2. Revisar primero seguridad/handshake, permisos, writers duplicados, vínculo TPV↔Bookings, recuperación de pedidos, cierres/ledger, clasificación por marcador y efectos externos.
3. Para cada punto: inspeccionar productores/consumidores actuales, comprobar tests, buscar regresiones o correcciones ya integradas y decidir **CORREGIDO / PENDIENTE / NO REPRODUCIBLE / OBSOLETO / DESCARTADO**, con SHA y evidencia. No aplicar el parche Gemini sin validar su contrato contra código y documentación oficial Wix.

### P0 — aceptación Runtime
4. Ejecutar flujo autenticado de caja: apertura → venta → pago externo confirmado/manual registrado → Ticket X → devolución/rectificación permitida → Ticket Z → read-back y conciliación.
5. Ejecutar reservas simples y duales con gap: disponibilidad, creación de ambas fases, confirmación, cancelación/reprogramación y recuperación ante fallo parcial.
6. Verificar en Wix Runtime la frontera de WebMethods `Permissions.SiteMember`: solo miembros autenticados pueden invocarlos; la visibilidad de la página TPV en Wix debe permitir cualquier rol asignado y ocultar la entrada a miembros sin rol. Verificar ambos controles por separado. No probar roles TPV ni mapeos de autorización en `MapaStaff`.
7. Confirmar destino de datos, sincronización Git↔Wix y estado real de CMS, Bookings, Orders, inventario y automatizaciones. Registrar evidencia por `testRunId`, `traceId`, SHA y entorno.
8. Completar ciclo de devoluciones, conciliación de pedidos pendientes, exportaciones y cierres con read-back de CMS/Orders.

### P1 — integraciones y cumplimiento
9. Validar transporte Capa 3 / SharePoint y automatizaciones sin efectos a terceros.
10. Definir proveedor/terminal de tarjeta si se requiere integración de captura; el registro manual no es captura.
11. Completar diseño y verificación fiscal/SIF/Veri*Factu con BOE/AEAT y asesoría profesional antes de activar remisiones o firma productiva.
12. Confirmar impresión térmica y hardware en entorno real; la existencia de CSS/print no demuestra impresora instalada.

## 5. Criterio de aceptación

Un punto no se cierra por lectura de auditoría, test unitario aislado ni CI. Cada cierre identifica archivo/símbolo, SHA, causa, parche o razón de descarte, pruebas y evidencia Runtime cuando el comportamiento dependa de Wix. El proyecto solo pasa a GO tras completar [RELEASE-READINESS](RELEASE-READINESS.md) y aprobación expresa del propietario.


## 6. Continuidad de intervención e informe adjunto — 2026-12-04

**Rama de trabajo:** `fix/tpv-native-wix-admin-access-2026-12-04` · **PR:** #927 · **HEAD de esta actualización:** `7028de44775c39721873d59d11c376b55453d91c`. La rama no está integrada en `main`.

- Se mantiene la decisión SSOT del propietario: acceso a la página TPV por permisos nativos de Wix para cualquier rol asignado; miembros sin rol no ven la entrada. Los WebMethods TPV usan `Permissions.SiteMember` y no duplican autorización por rol, `MapaStaff`, tipo de sujeto o condición de colaborador.
- Límite Wix documentado: `Permissions.SiteMember` admite cualquier miembro autenticado. La visibilidad nativa de la página no se hereda como autorización de WebMethod; un miembro autenticado sin rol podría invocar directamente un método si conoce su contrato. No se ha añadido filtro de rol en backend por decisión expresa del propietario.
- **CORR-01:** no reproducible en el `#htmlTPV.txt` actual; `callRaw` no usa `options.skipAccessRefresh`.
- **CORR-03:** corregido en la rama; la proyección de `CajaActual` recibe el `ledgerLock` ya adquirido por `registrarEventoEconomico`. Cobertura contractual añadida; CI del HEAD final pendiente de resultado.
- **CORR-02, CORR-04, CORR-05 y CORR-07:** permanecen pendientes con prioridad y alcance en [GEMINI-AUDIT-TRACKER](GEMINI-AUDIT-TRACKER.md). **CORR-06 y CORR-08** están corregidos en esta rama (renderizado F1-only y placeholder neutral); CI offline PASS, Runtime pendiente.
- Las cifras del informe sobre `CitasF2` (6/17), automatizaciones ACTIVE (8) y efectos de inventario son datos históricos del informe; no se han revalidado contra Wix CMS/Dashboard en esta intervención.
- El informe es un *dry-run* estático; no equivale a Preview/Runtime. La aceptación Runtime, el SHA desplegado en Wix y la configuración de visibilidad de la página siguen sin comprobarse.

### Nuevas tareas pendientes derivadas del informe

13. **P0 — CORR-02:** diseñar y probar la separación entre registro económico operativo y asiento fiscal/SIF. Mantener el fail-closed fiscal; garantizar persistencia/recuperación económica trazable y nunca devolver éxito fiscal sin asiento.
14. **P0 — CORR-04:** auditar `#htmlAdmin.txt` → controlador/bridge → `cajas.web.js`/TPV; verificar allowlist, nonce, tipo de mensaje y payload de Cierre Z.
15. **P0 — CORR-07:** probar persistencia, recálculo y transporte de add-ons en reservas simples/duales al cambiar día y desmarcar selecciones.
16. **P0 — conciliación:** revisar en Runtime la paridad Bookings V2 ↔ `CitasF2` y el estado de las automatizaciones antes de provocar cancelaciones o checkouts.
17. **P1 — CORR-05:** corregir o retirar el export legacy solo tras comprobar consumidores, paginación y filtros; preservar el export keyset vigente.
18. **P1 — tienda/TPV:** verificar impacto de Test Mode en Orders e inventario, y completar la matriz de pagos, devoluciones, pendientes, Ticket X/Z y read-back.
19. **P1 — CORR-06:** CORREGIDO EN RAMA + CI OFFLINE PASS; Runtime pendiente. El botón de slot muestra F1 y conserva F2 en el payload.
20. **P1 — Runtime:** recuperar ejecución Playwright autenticada y verificar el fingerprint del código publicado, sin confundir los checks sin credenciales con E2E.
21. **P2 — CORR-08:** CORREGIDO EN RAMA + CI OFFLINE PASS; Runtime pendiente. Placeholder neutral, sin prometer elección de profesional.



### Verificación CI del HEAD `aa5ba8bdb0f959eaf8e7a30a4970c8155827d49f`

- **Backend offline quality gates:** SUCCESS · run `47313007054`.
- **Layer 1:** 40 suites · 504 PASS · 0 FAIL.
- **Layer 2:** 18 suites · 292 PASS · 0 FAIL.
- **Suite completa:** 114 suites · 1.021 PASS · 0 FAIL.
- **Secret scanning:** SUCCESS · run `47313006987`.
- **Workflow Preview/Published QA:** validación estática SUCCESS · run `47313006995`. Los pasos que requieren Wix Runtime URL, autorización E2E, browser state y Playwright autenticado figuran como SKIPPED. No es Runtime PASS.
- **Wix Preview/Published, CMS vivo, configuración de roles de página y despliegue:** NO COMPROBADO.
