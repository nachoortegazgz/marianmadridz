# Estado actual — Marian Madrid

**Corte:** 2026-12-07 13:18 Europe/Madrid  
**Repositorio:** `nachoortegazgz/marianmadridz` · `main`  
**HEAD observado:** `cd6088e0ff37f6d0ce47d8bb3c62cb63f5aadfff`  
**Release:** **NO-GO comercial**.

Este documento es el registro operativo único. No reutilizar snapshots o resultados anteriores a este corte como estado actual.

## 1. GitHub main y CI

[Verificado en GitHub] Los checks asociados al HEAD `cd6088e0ff37f6d0ce47d8bb3c62cb63f5aadfff` son:

| Check | Run | Resultado |
|---|---:|---|
| Backend quality gates | [47818608276](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47818608276) | SUCCESS |
| Gitleaks full-history scan | [47818608270](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47818608270) | SUCCESS |

No se ha inspeccionado aquí el log detallado de cada job de estos dos runs; el estado anterior refleja los checks devueltos por GitHub.

## 2. PR abiertas — corte observado

| PR | Alcance declarado | Estado | Acción |
|---|---|---|---|
| [#999](https://github.com/nachoortegazgz/marianmadridz/pull/999) | Smoke público read-only, guard de recuperación fiscal POS, SharePoint y documentación | Abierta | Revisar diff y checks del HEAD exacto antes de fusionar |
| [#996](https://github.com/nachoortegazgz/marianmadridz/pull/996) | Validación offline | Abierta | Comprobar solapamiento con #999 y conservar solo cambios no duplicados |
| [#979](https://github.com/nachoortegazgz/marianmadridz/pull/979) | Creación de carpetas SharePoint y contrato Graph | Abierta | Comparar con main; no duplicar código ya incorporado |
| [#982](https://github.com/nachoortegazgz/marianmadridz/pull/982) | Alineación documental y registro de evidencia | Abierta | Reconciliar con esta fuente de estado; retirar snapshots obsoletos |
| [#983](https://github.com/nachoortegazgz/marianmadridz/pull/983) | Configuración fiscal P0 | Abierta | Revisar código, pruebas y dependencia fiscal antes de integrar |

[Verificado en GitHub] Las cinco PR aparecen abiertas en la búsqueda del repositorio. La descripción de #999 declara un run con 120 suites / 1.085 PASS / 0 FAIL sobre SHA `25e5cae00d74a48756815b14df0fe3bb5af719cf`; ese dato no se atribuye al HEAD de una PR distinta ni sustituye la comprobación de checks del HEAD actual. No se ha fusionado ninguna PR durante este corte.

[Verificado en código] El archivo `src/backend/crons.js` de `main` no contiene la comprobación de canal nativo `currentOrder.channelInfo.type === WEB` descrita por #999. La rama `fix/published-site-runtime-against-main` sí contiene el guard y su test; el estado de checks de su HEAD consultado no devolvió checks. No fusionar hasta ejecutar/obtener CI para el SHA exacto y revisar la PR real.

[Verificado en código] `main` contiene `src/backend/exports/sharePointGraph.js` con `conflictBehavior=fail` en la URL. La PR #979 debe tratarse como posible duplicado de código y revisarse por su aportación documental pendiente antes de decidir.

## 3. Pruebas y alcance Runtime

- **CI offline en main:** checks SUCCESS indicados arriba.
- **Smoke web público:** existe el workflow `.github/workflows/wix-published-site-runtime.yml`. El smoke previsto debe limitarse a HTTPS público, allowlist de dominios, navegación read-only, sin credenciales, storage state ni acciones de negocio. La presencia del workflow no acredita que el último smoke se haya ejecutado correctamente.
- **Wix CLI Preview:** no es el método acordado para esta fase. No reintroducir Preview como requisito ni como fallback. La web publicada se usa solo para smoke público read-only.
- **Wix Runtime autenticado / persistencia:** no acreditado en este corte. Runner `scripts/wix-published-site-tpv-e2e.mjs` y runbook disponibles; no ejecutados. `read-only` requiere sesión QA privada; modos de escritura están protegidos por flags y no se han autorizado/ejecutado.
- **Bookings simple/dual, gap y reconciliación:** implementación previa en el repositorio; E2E Runtime y read-back no acreditados.
- **TPV / caja / Cierre Z:** contratos y código existen; ciclo completo con persistencia Runtime, conciliación y hardware no acreditado.
- **SharePoint:** el contrato Graph y las rutas de carpeta están en código; permiso efectivo Graph write, escritura real, metadatos, read-back y checksum no acreditados.
- **Fiscal / SIF / Veri*Factu:** no aceptado ni habilitado como flujo productivo.
- **Hardware:** impresora, cajón y terminal físico no comprobados.

## 4. Issues y datos operativos pendientes

- [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416): reconciliación auditable de compensaciones y proyecciones pendientes. Releer CMS antes de cualquier writer.
- [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164): bridge/calendario; comprobar estado y prueba navegador antes de cerrar.
- [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209): SIF/Veri*Factu; gate fiscal independiente.
- [#972](https://github.com/nachoortegazgz/marianmadridz/issues/972): clasificación de pedidos POS históricos y discrepancias; no importar pedidos nativos directamente al ledger TPV.

Los datos CMS descritos en checklists y snapshots anteriores son históricos, no lectura actual. No ejecutar reconciliaciones ni editar CMS a partir de ellos.

## 5. Decisiones operativas vigentes

1. El sitio `https://www.marianmadrid.es` es el sitio QA designado por el propietario. La clasificación QA solo cambia por instrucción expresa.
2. El smoke sobre la web publicada es read-only. No hacer login, reservar, vender, pagar, cancelar, escribir CMS ni disparar notificaciones.
3. No usar Wix Preview en esta fase. No crear un workflow paralelo que repita las pruebas de dominio.
4. Una sola lógica de dominio. Fixtures/adaptadores solo sustituyen dependencias o efectos externos; no alteran reglas de negocio.
5. No borrar ledgers ni cierres append-only. Rectificar con eventos trazables.
6. Cierre Z manual, con arqueo por cada medio de pago y conciliación separada.
7. No convertir ausencia de PSP, SharePoint write o configuración fiscal productiva en bloqueo de tests offline.
8. No declarar GO comercial por CI offline, smoke público ni análisis estático.

## 6. Orden de cierre

1. Revisar #999/#996/#979/#982/#983 por diff real, SHA, checks y solapamientos; fusionar solo los cambios únicos que estén verificados.
2. Reconciliar #416 con lectura CMS actual antes de cualquier writer.
3. Ejecutar E2E funcional con adaptadores/fixtures y pruebas offline de contratos; separar el smoke público read-only.
4. Verificar SharePoint Runtime solo cuando permisos y secretos estén efectivamente disponibles.
5. Completar fiscalidad y hardware antes de aceptación comercial.

## 7. Etiquetas obligatorias

- `[Verificado en código]`: archivo y SHA inspeccionados.
- `[Ejecutado en CI/offline]`: run y SHA exactos, con salida.
- `[Ejecutado en web pública]`: smoke HTTPS read-only.
- `[Ejecutado en Wix Runtime]`: ejecución real con caso, identidad técnica, respuesta y read-back.
- `[No comprobado]`: sin evidencia suficiente.

**Decisión vigente: NO-GO comercial.**
