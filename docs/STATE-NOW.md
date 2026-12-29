# ESTADO OPERATIVO VIGENTE — 2026-12-29

> **Única fuente de estado operativo.** Este archivo contiene solo el corte vigente. La cronología pertenece a [AI-HISTORY](AI-HISTORY.md) y las pruebas fechadas a [audits/](audits/). El estado anterior se conserva íntegro, marcado NO OPERATIVO, en [STATE-NOW-HISTORY-2026-12-29](archive/STATE-NOW-HISTORY-2026-12-29.md).

## 1. Baseline GitHub y CI

- Repositorio: `nachoortegazgz/marianmadridz`; rama: `main`.
- **HEAD verificado en main:** `f8fd057f5f592b2a27b38fe50ebd452c338f97ea` (2026-12-29). Es una consolidación documental posterior al baseline funcional `b86aa43c5a5e6f79770e44df2a4942943b8e6b79`.
- **PR #2211:** integrada; execution policy development-first, autonomía técnica y mutaciones sintéticas solo en destinos realmente aislados. Los efectos reales/compartidos mantienen sus gates.
- **PR #2213:** integrada en `b86aa43`; eliminó el bypass local standalone de confirmación, helper query-param huérfano y logs debug de widgets; conserva handshake nonce/bridge y warnings operativos.
- **PR #2217:** integrada en `f8fd057`; actualización documental del estado y continuidad tras #2213.
- **CI main HEAD al corte:** Documentation quality IN_PROGRESS (run [52485062555](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52485062555)); Backend offline quality gates QUEUED (run [52485062535](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52485062535)). Wix platform guards SUCCESS en el último SHA funcional `b86aa43` (run `52483828438`). No atribuir los checks en curso/queued a PASS.
- **PR #2176:** OPEN, no Draft; head `acbc70593b5b685b86483206b084a1a966d35689`, base antigua `d2245b9b9e305c946e9818a233304cff414f4db1`; GitHub informa `mergeable=true`, `mergeable_state=unstable`. Backend quality gates FAILURE (run [52483452690](https://github.com/nachoortegazgz/marianmadridz/actions/runs/52483452690)); Wix platform guards SUCCESS (`52483452860`). Causa reproducida: `crons.js` y tests importan `reconcilePendingTpvSaleInternal` desde `backend/tpv/tpvVentas.web`, pero ese módulo no exporta ese símbolo. No fusionar: corregir el contrato/import, actualizar con main y repetir CI. Además, cron horario y escrituras financieras automáticas requieren autorización específica.
- **PR #2218:** consolidación documental amplia en revisión; reduce STATE-NOW a un único corte, conserva el histórico completo en archive y reconcilia documentos operativos. Su primer CI de documentación falló por faltar encabezados obligatorios del handoff y un SHA de main de 40 caracteres; esta revisión corrige ambos. No fusionar hasta CI verde sobre el head final y base actualizada.
- PR #2219, #2217 anterior? no: #2219 cerrada sin merge por duplicidad; #2216, #2212, #2210 y #2207 cerradas sin merge por supersedidas. #2217 integrada.
- **Issues abiertas:** 30. Inventario: `#210, #525, #1902, #522, #1931, #1640, #173, #441, #1204, #520, #1616, #291, #1918, #261, #1210, #1212, #416, #415, #237, #224, #972, #209, #1792, #523, #188, #290, #211, #164, #159, #162`. No cerrar sin demostrar su criterio de aceptación.
- **Branch protection:** `main.protected=false`; issue #210 abierta.

## 2. Decisiones funcionales vigentes

### Reservas y depósitos
- Wix Bookings V2 es autoridad de reservas nativas.
- Reserva dual: F1 visible, comercializable y pagada; F2 auxiliar, no reservable por clientes, creada por backend tras F1, mismo recurso e inicio `F1.end + exposiciónDuracion`. No sustituir por Bookings multi-service.
- Política comercial: hasta 100 EUR inclusive, pago presencial por defecto; por encima de 100 EUR, depósito online del 30% y saldo restante en TPV.
- La política no demuestra la configuración efectiva de Bookings. Los depósitos de los servicios no están revalidados en el tenant en este corte; no afirmar que están aplicados ni editar servicios por inferencia.

### TPV y caja
- Medios MVP: efectivo, tarjeta externa y Bizum; pagos mixtos secuenciales; devoluciones en efectivo; movimientos, arqueo X y cierre Z.
- `MovimientosCaja` es fuente canónica de movimientos; `tpvCierres.web.js` es responsable único del cierre Z; `HistoricoCierresZ` es histórico read-only.
- Roles Wix `ROL MIEMBROS STAFF` y `ROL MIEMBROS PROPIETARIO`; autorización en backend. Runtime autenticado pendiente.
- 300 EUR es referencia de apertura, no orden de inicialización. Última lectura registrada: `CajaActual=0`; no inicializar sin recuento físico y confirmación.

### QA, CMS y efectos externos
- Wix Test Site `?rc=test-site` comparte CMS LIVE con Published; no es sandbox de datos. No ejecutar borrados/escrituras de registros compartidos como si fueran aislados.
- #2211 permite crear, modificar, resetear y borrar código/documentación/datos sintéticos en entornos realmente aislados. No extiende esa autorización a CMS LIVE compartido ni a efectos reales.
- Nuevos registros sintéticos requieren marcador explícito `PRUEBA-AAAAMMDD-XXXXXXX`; no inferir clasificación QA por fecha, importe, entorno o estado.
- SharePoint/Graph writer deshabilitado por defecto; no activar ACL, secrets, uploads ni writers por inferencia.
- AEAT/Veri*Factu fuera del MVP; runtime limitado a `TEST_EXTERNAL`; producción fiscal y remisiones permanecen bloqueadas.
- No activar cobros/capturas reales, notificaciones a terceros, automatizaciones, jobs, writers externos, remisiones AEAT ni publicación/despliegue sin gates y autorización específicos.

## 3. Estado Wix y aceptación

- GetSiteContext consultado el 2026-12-28 registró el sitio como Published, Editor clásico, Velo activo, EUR y `Europe/Madrid`. Esta lectura no demuestra que HEAD GitHub esté sincronizado con Wix.
- Cinco embeds versionados: `#html1.txt`, `#html2.txt`, `#htmlTPV.txt`, `#htmlAdmin.txt` y `#htmlWidgetCustomService.txt`. Git confirma Avenir Light/mayúsculas y cambios de proporción en #html1; sincronización en Wix Editor y comprobación visual Runtime siguen NOT RUN.
- #2213 retiró el modo local standalone de confirmación y logs debug; CI contractual pasó, pero no se ejecutó Wix Runtime ni publicación.
- No se ha acreditado aceptación Runtime/E2E de reservas, roles, checkout, persistencia/read-back, conciliación TPV, hardware ni SharePoint Graph.
- **RELEASE: NO-GO.** CI offline verde no equivale a Runtime, tenant, E2E, despliegue ni aceptación comercial.

## 4. Prioridades abiertas

1. Corregir el fallo Backend de #2176 (export/import inexistente `reconcilePendingTpvSaleInternal`); actualizar con main y repetir checks. No fusionar ni activar el job/writer financiero sin autorización específica.
2. Esperar resultado terminal de Backend/Documentation sobre main HEAD `f8fd057`; no declarar el SHA validado en todas las capas hasta entonces.
3. Completar la reconciliación documental de #2218, preservando historia y corrigiendo validadores; integrar solo tras checks SUCCESS y base actualizada.
4. Resolver criterios P0/P1 de reservas, TPV, roles, caja, automatizaciones y conciliación con pruebas focalizadas y después Runtime autenticado cuando el entorno y los efectos estén contenidos.
5. Sincronizar los cinco embeds con Wix Editor clásico y verificar visualmente en Runtime.
6. Resolver branch protection mediante issue #210.
7. Revalidar read-only la configuración Bookings de depósitos antes de afirmar su aplicación.

## 5. Invariantes contractuales de referencia

- **Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Es una referencia histórica contractual requerida por los tests de workflow; no es HEAD actual ni evidencia de publicación/runtime.
- TPV y lectores operan sobre la **misma colección física `MovimientosCaja`**. **No hay dos colecciones físicas ni una caja unificada**; distinguir ledger físico, proyecciones y fuentes nativas por contrato.
- **Release comercial permanece **NO-GO**** hasta completar aceptación Runtime/E2E, conciliación y criterios del propietario.

## 6. Fuentes canónicas

- Gobierno del agente: [AGENTE](../AGENTE.md), [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md).
- Procedimiento único: [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md).
- Autocorrección: [AGENT-SELF-CORRECTION-PROTOCOL](AGENT-SELF-CORRECTION-PROTOCOL.md).
- Continuidad: [CHAT-HANDOFF](CHAT-HANDOFF.md).
- Arquitectura: [PROJECT-CANON](PROJECT-CANON.md); decisiones operativas: [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md).
- Aceptación: [RELEASE-READINESS](RELEASE-READINESS.md), [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md).
- Evidencia: [consolidación vigente 2026-12-29](audits/2026-12-29-current-repo-consolidation.md), [retirada de depuración local frontend](audits/2026-12-29-frontend-local-debug-removal.md), [reconciliación de documentos obsoletos](audits/2026-12-29-obsolete-docs-reconciliation.md).

**Regla de mantenimiento:** cada actualización sustituye este corte completo por otro revalidado. No añadir un segundo estado debajo ni copiar snapshots de otros días.
