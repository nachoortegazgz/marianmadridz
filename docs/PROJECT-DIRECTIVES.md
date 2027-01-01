# Directrices maestras del proyecto — Marian Madrid

**Revisión:** 2026-12-30.  
**Autoridad:** instrucción más reciente del propietario, [AGENTE](../AGENTE.md) y [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md).  
**Función:** decisiones de negocio e invariantes transversales. No sustituye contratos técnicos, QA, runbooks ni [STATE-NOW](STATE-NOW.md).

> Las instrucciones detalladas anteriores de este archivo se han consolidado en estas directrices. El historial Git conserva la versión previa. Para decisiones de negocio vigentes, prevalece este documento; para el estado observado, solo STATE-NOW.

## 1. Autoridad y sistemas propietarios
- El propietario define objetivos, alcance, prioridades, aceptación y autorizaciones. Su instrucción explícita más reciente prevalece sobre decisiones anteriores del mismo nivel.
- Documentación oficial Wix y versiones SDK instaladas gobiernan APIs, permisos y comportamiento Wix. Microsoft y demás proveedores gobiernan sus productos. BOE/AEAT gobiernan los requisitos fiscales aplicables.
- GitHub `main` y SHA identifican el código versionado; no demuestran sincronización/publicación Wix.
- Wix Apps gobierna sus dominios nativos (Bookings, Members, Stores, eCommerce, Payments e Invoices).
- Wix CMS y writers canónicos gobiernan entidades y proyecciones propias.
- SharePoint es custodia documental, no ledger ni autoridad transaccional.
- [STATE-NOW](STATE-NOW.md) es la única fuente de estado vivo. Auditorías, AI-HISTORY, snapshots y handoffs antiguos son evidencia histórica/contexto, no instrucciones actuales.

## 2. Decisiones de negocio vigentes
- **Reservas duales:** F1 es visible, comercializable y pagada. F2 es auxiliar, no reservable por clientes, creada por backend tras F1, con el mismo recurso e inicio `F1.end + exposiciónDuracion`. No sustituir por Bookings multi-service.
- **Precio y fianza:** cada servicio define una fianza fija opcional en `ServiciosCatalogo.depositType/depositAmount`; el valor actual es 0 EUR en todos los registros verificados. El pago presencial es la opción predeterminada y el online es alternativo. Si se configura una fianza positiva, solo se permite online cuando importe, moneda y opciones nativas Bookings coinciden exactamente con CMS; si no, se bloquea online y se conserva presencial cuando esté habilitado. Máximo tres complementos distintos por reserva/servicio. Véase [auditoría de reservas vigente](audits/2026-12-29-bookings-zero-deposit-and-addon-limit.md).
- **TPV MVP:** efectivo, tarjeta externa, Bizum, pagos mixtos secuenciales, devoluciones en efectivo, movimientos, arqueo X y cierre Z. No convertir pagos mixtos en batch atómico.
- **Caja:** 300 EUR es referencia de apertura, no autorización para inicializar. Requiere recuento físico y confirmación del efectivo real.
- **Cierre Z:** `tpvCierres.web.js` es responsable único; `MovimientosCaja` es fuente canónica de movimientos; `HistoricoCierresZ` es read-only. Ante discrepancia prevalece el segundo recuento.
- **Roles TPV:** la ACL de página usa roles nativos Wix Members `STAFF MIEMBROS ROL` y `PROPIETARIO MIEMBROS ROL`. En backend, MEMBER STAFF se identifica por el ID Wix inmutable `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc`; MEMBER propietario por el ID Wix inmutable `3a929562-bc31-46ac-8799-6daec4be5db2` (resuelve a ADMIN); USER colaborador por Bookings Staff con `wixUserId` exacto y rol website allowlisted, sin filtro de estado de conexión. No confiar en roles enviados por cliente ni duplicar guards.

## 3. Desarrollo, QA y clasificación de datos
- Una sola lógica de negocio para simulacros y operación real. Fixtures/adaptadores aíslan dependencias y efectos externos; no sustituyen reglas, validaciones, permisos, persistencia, idempotencia, auditoría ni conciliación.
- En desarrollo, CI y entornos de prueba realmente aislados se permite crear, editar, sobrescribir, resetear y borrar código, documentación, fixtures y datos sintéticos necesarios para implementar y probar. No exigir autorizaciones repetidas para esas operaciones dentro del alcance.
- **Wix Test Site `?rc=test-site` comparte CMS LIVE:** no es sandbox de datos. No ejecutar escrituras/borrados de registros compartidos como si fueran datos sintéticos aislados. Identificar el destino real antes de mutar.
- **SharePoint/M365 — estado y gates:** el estado operativo se toma de [STATE-NOW](STATE-NOW.md). `SHAREPOINT_SYNC_CONFIG.ENABLED=false` es el gate global default-off; `runSharePointSync()` retorna `SKIPPED/SHAREPOINT_SYNC_DISABLED` antes de cualquier efecto si no se habilita expresamente. `dryRun` es solo lectura y `EXECUTION_TRACES_SYNC_ENABLED` permanece como gate independiente. El cron horario puede invocar el runner, pero no escribe con el gate cerrado. No habilitar writers, cambiar ACL ni ejecutar Graph sin autorización y aceptación Runtime. Mantener el flujo unidireccional Wix → Microsoft Graph → SharePoint, sin write-back a Wix.
- Los registros sintéticos nuevos requieren el marcador explícito `PRUEBA-AAAAMMDD-XXXXXXX`; conservar lectura compatible de marcadores históricos `QA-`. Fecha, importe, entorno o estado no clasifican un registro como QA.
- No crear colecciones, ledgers, writers, readers, roles ni fuentes de verdad paralelos sin causa demostrada.
- Código muerto y documentación operativa obsoleta deben retirarse cuando se demuestre que no tienen consumidores ni valor probatorio; conservar ADR, auditorías y evidencias históricas en archivo.

## 4. Efectos reales y controles
Mantener gates específicos para:
- Datos comerciales reales o CMS/SharePoint compartidos/productivos.
- Cargos/capturas reales, notificaciones a terceros y comunicaciones externas.
- Activación de jobs, cron, writers o automatizaciones con efectos reales.
- ACL, roles, permisos, secretos, publicación/despliegue y remisiones AEAT.
- Operaciones irreversibles fuera de un entorno aislado.

La restricción aplica al efecto real, no a su simulación. Se deben probar éxito, rechazo, error, timeout, reintento, idempotencia y compensación mediante fixtures/adaptadores cuando el proveedor real no esté autorizado o disponible. Si un efecto real requiere autorización no concedida, detener solo ese efecto y continuar las tareas independientes.

## 5. Invariantes técnicos
- Validación y autorización en backend; no confiar en el navegador.
- En `postMessage`, validar origen, source, nonce, esquema y correlación.
- Dinero en unidades menores enteras; redondeo explícito.
- No asumir transacciones multi-documento Wix Data; usar idempotencia, locks recuperables, saga/compensación y conciliación según contrato.
- Ledgers, movimientos contabilizados y cierres finalizados son append-only; rectificar mediante nuevos registros relacionados.
- No ocultar fallos con catch vacío, fallback ambiguo, colección vacía por error o éxito por defecto.
- No almacenar secretos, tokens, datos de tarjetas ni PII innecesaria en código, logs o fixtures.
- AEAT/Veri*Factu permanece fuera del MVP; runtime fiscal limitado a `TEST_EXTERNAL`; producción y remisiones bloqueadas salvo decisión expresa y gates específicos.
- La sincronización SharePoint general está habilitada en código y el cron horario invoca el runner. Los controles de privacidad, permisos Graph, lock, idempotencia y cursores CAS siguen siendo obligatorios; el gate independiente `EXECUTION_TRACES_SYNC_ENABLED=false` mantiene cerrado ese dominio. La habilitación del runner no acredita despliegue/Runtime, ACL efectiva, Graph upload/read-back ni conciliación E2E.

## 6. Ejecución e integración
- Aplicar [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md), único procedimiento F0–F12.
- No editar `main` directamente. Trabajar en ramas y PRs pequeñas con tests focalizados y regresiones pertinentes.
- Merge Git autorizado permanentemente por el propietario cuando el SHA final esté probado, todos los checks requeridos SUCCESS, rama actualizada con main y `mergeable_state=clean`. Esta autorización no cubre publicación Wix ni efectos productivos.
- Distinguir código inspeccionado, CI, Runtime, tenant, read-back, conciliación y despliegue. No declarar aceptación superior a la evidencia disponible.
- Tras cada lote, actualizar la fuente canónica afectada y el handoff cuando cambie el punto de reentrada. No replicar estados en documentos secundarios.

## 7. Referencias canónicas
[AGENTE](../AGENTE.md) · [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) · [STATE-NOW](STATE-NOW.md) · [PROJECT-CANON](PROJECT-CANON.md) · [QA-TESTING-POLICY](QA-TESTING-POLICY.md) · [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) · [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md) · [RELEASE-READINESS](RELEASE-READINESS.md).