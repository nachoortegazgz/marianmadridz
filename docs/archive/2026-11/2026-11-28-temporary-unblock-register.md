# Consolidación de avances y registro de mantenimiento — 2026-11-28

> **HISTÓRICO — no usar como estado operativo actual.** Este documento refleja la rama y evidencia del 28-11-2026. Para estado vigente consultar [STATE-NOW](../../STATE-NOW.md), [DEPLOYMENT-PENDING-CHECKLIST](../../DEPLOYMENT-PENDING-CHECKLIST.md) y la auditoría Wix QA del 03-12-2026. Las decisiones de roles, autorización QA, datos sintéticos, workflows y runner E2E han cambiado desde este corte.


**Proyecto:** Marian Madrid · Wix Classic + Velo  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama base:** `main`  
**HEAD de main verificado:** `796e8eaf8317d35d02744f40d0504e9a00d29c20` (merge PR #706)  
**Rama de consolidación:** `maintenance/temporary-unblock-register-2026-11-28`  
**Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Fecha de consolidación:** 2026-11-28

## 1. Dictamen ejecutivo

Se consolida la evidencia disponible en GitHub y la auditoría de lectura Wix CMS del 2026-11-28. Esta consolidación incluye un cambio acotado de autorización TPV aprobado por el propietario del proyecto: incorpora ESTILISTA a ventas y movimientos ordinarios de caja. No modifica flags de pagos, hardware, notificaciones, fiscalidad, CMS ni configuración de Wix.

Estado global: **IMPLEMENTACIÓN PARCIAL · LECTURA CMS EJECUTADA · E2E/RUNTIME NO ACREDITADO · PRODUCCIÓN NO VERIFICADA**.

No se declara un desbloqueo global ni se eliminan salvaguardas. Sí se incorpora un cambio funcional acotado y autorizado: los tres roles TPV pueden registrar ventas y movimientos ordinarios de caja; las operaciones administrativas y los efectos externos mantienen sus guards específicos.

## 2. Avances de código incorporados en main

Los siguientes cambios constan en el historial de GitHub anterior o igual al HEAD indicado:

| Commit | Avance documentado | Alcance / límite |
|---|---|---|
| `981c4f80c0574922f4ae6759d109cab77cffed0e` | Handshake del widget TPV: allowlist exacta para dominio y Preview; sin comodín ni fallback silencioso | Cambio de origen permitido; no acredita conexión Runtime |
| `e3b9f28c1f7e9f675a01225da0719e446e0bd51c` | Separación entre validación de desglose y confirmación de pago | Un pago no se considera cobrado por estar asignado |
| `d12ae15a892af4e62df13db7fcc8a2f2c3f070ae` | Retirada de la dependencia de `SIMULATED_SUCCESS` para reconocer una proyección legacy de caja | Compatibilidad histórica de lectura; no autoriza escrituras |
| `40b6cca1d37444720e69b46f562c634cc82d1c2c` | Corrección del guard de ledger y retirada del filtro `SMOKE_TEST` en reconciliación | No se ha acreditado reconciliación Runtime |
| `a6a99d54023145b0701b3d3542c3142645ef54b7` | Validación estricta de año y trimestre en vista previa del paquete de gestoría | Validación estática de entrada |
| `63fd62ed726a822482fa73db0b2dae148cfc2837` | Incorporación de runner Playwright para Preview autenticado | Runner añadido; no equivale a E2E ejecutado ni aprobado |
| `556293171db8bf0a241e99fca65fecd6cfdcc7bd` | Exportación de movimientos incluye `transactionId`, secuencia, hash, hash previo, timestamp y traceId | Expone identidad/integridad para comprobación; no demuestra que todos los registros existentes sean válidos |
| `cf78af1041a0fd46dd2a64bc68acb89fd64c318a` | Refuerzo de validación de venta, impuestos, reembolsos y estado de caja; auditoría idempotente de reembolso bloqueado | Mantiene explícita la diferencia entre pago asignado y pago confirmado |
| `8a08a1b627d961f0f6a6ab1dc1db45341eb68dfa` | Ajustes del módulo de catálogo TPV y normalización de consultas/errores | No se atribuye prueba Runtime |
| `796e8eaf8317d35d02744f40d0504e9a00d29c20` | Merge de PR #706, runner E2E autenticado de Preview | HEAD actual verificado en la consulta del 2026-11-28 |

## 3. Controles y permisos en la rama propuesta

Los controles generales se contrastaron con `main`; la matriz de permisos refleja además los cambios incluidos en esta rama del PR #708. No debe confundirse con el estado desplegado en Wix ni con el `main` todavía sin fusionar:

| Control | Valor observado | Consecuencia |
|---|---:|---|
| `STAFF_CLOCKING_CONFIG.WRITES_ENABLED` | `false` | `registrarFichaje` devuelve `CLOCKING_WRITES_DISABLED` antes de insertar |
| `STAFF_CLOCKING_CONFIG.ADJUSTMENTS_ENABLED` | `false` | `registrarAjusteHorario` devuelve `CLOCKING_ADJUSTMENTS_DISABLED` |
| TPV `acceptPayment` | `false` | No se confirma ni captura un pago mediante esta capacidad |
| TPV `registerCashMovement` | `true` en esta rama para ADMIN, GESTION y ESTILISTA autenticados | El guard backend `requireTpvOperator` resuelve identidad y rol; no está aún en `main` ni desplegado |
| TPV `printReceipt` | `false` | Impresión física deshabilitada |
| TPV `requestRefund` | `false` | Reembolso TPV deshabilitado |
| TPV `issueTicketZ` | `false` | Cierre Z TPV deshabilitado |
| TPV `exportAudit` | `false` | Exportación de auditoría deshabilitada |
| `TPV_RUNTIME_POLICY.CUSTOMER_NOTIFICATIONS_ENABLED` | `false` | Notificaciones externas deshabilitadas |
| `TPV_RUNTIME_POLICY.HARDWARE_ENABLED` | `false` | Hardware físico deshabilitado |
| `SDK_CONFIG.EMAIL.ACCOUNTANT_SEND_ENABLED` | `false` | Envío externo a gestoría deshabilitado |

En la rama propuesta, `tpvPermisos.web.js` expone las capacidades de lectura del catálogo, venta, resumen de caja y anotación ordinaria de movimientos a los tres roles TPV autenticados (ADMIN, GESTION y ESTILISTA). La lectura de auditoría permanece restringida para ESTILISTA. El guard genérico `requireCajero` no se amplía; los WebMethods TPV de este flujo usan `requireTpvOperator`. Las operaciones de apertura/cierre de sesión, arqueo parcial, Ticket X, exportación de movimientos y otras operaciones administrativas conservan autorización ADMIN. La confirmación de pago, reembolso, Ticket Z, impresión física, hardware y notificaciones permanecen deshabilitados.

No se ha encontrado ni aplicado un interruptor global de escritura CMS. Las escrituras se gobiernan por writer, permisos, validación, hooks físicos, contrato de colección, locks e idempotencia.

## 4. Salvaguardas que no deben desconectarse como si fueran bloqueos de mantenimiento

- Autorización en backend y comprobación de identidad/rol.
- Validación de esquema y campos required reales de CMS.
- `transactionId` obligatorio y unicidad/idempotencia por operación.
- Locks, fencing y control de concurrencia.
- Secuencia, hash y encadenamiento de registros del ledger.
- Append-only de registros contables, fiscales y laborales; rectificaciones mediante nuevos registros trazables.
- Validación de pago confirmado antes de afirmar una venta como cobrada.
- Protección contra reembolsos duplicados y efectos externos no autorizados.
- Validación del origen del widget mediante allowlist exacta.

La inmutabilidad no impide insertar nuevos registros válidos; impide editar o borrar los existentes.

## 5. Hallazgo prioritario en el runner E2E incorporado por PR #706

El archivo de prueba añadido en `63fd62ed726a822482fa73db0b2dae148cfc2837` no es una prueba exclusivamente de lectura. Su flujo puede:

1. Cerrar una sesión que ya estuviera abierta.
2. Abrir una sesión nueva.
3. Insertar una entrada de efectivo de 1,00 EUR.
4. Generar Ticket X.
5. Cerrar la sesión.
6. Consultar movimientos y auditoría para verificar persistencia.

Además, el runner incorpora el literal `dataEnvironment: "SANDBOX_EXPECTED_CMS_SANDBOX_MUST_BE_ENABLED"`. Esto contradice la directriz vigente del proyecto: un único flujo/runtime sin ramas ni etiquetas operativas real/sintético/sandbox; los datos anteriores a 2027 se identifican por fecha y cliente de prueba.

**Estado: NO EJECUTAR el runner tal como está.** Antes de usarlo hay que corregir, como mínimo:
- Eliminar la clasificación/condición `dataEnvironment` y cualquier requisito de runtime sandbox.
- Eliminar el cierre automático de una sesión preexistente. Una prueba no puede cerrar una caja que no haya creado ella misma.
- Asegurar que la prueba solo opera sobre la sesión y el cliente de prueba expresamente seleccionados.
- Mantener `transactionId`, idempotencia, locks, validaciones y comprobación de lectura posterior.
- Probar que la limpieza/reversión no edita ni borra registros append-only; si se necesita compensación, crear un nuevo movimiento trazable.

La presencia del runner en GitHub **no** significa que se haya ejecutado. No se ha encontrado evidencia de ejecución en esta intervención.

## 6. Auditoría de persistencia CMS — evidencia y límites

La auditoría `docs/audits/2026-11-28-operational-persistence-audit.md` documenta una lectura Wix del 2026-11-28, solo lectura y sin mutaciones. El documento registra:
- Sitio en estado Draft en el momento de la lectura.
- Lectura de 12 colecciones propias NATIVE y contraste con fuentes nativas de Bookings V2 y eCommerce.
- `CajaActual` con proyección abierta divergente frente a los movimientos observados.
- `MovimientosCaja` con 5 registros y campos required ausentes en esos registros históricos.
- `HistoricoCierresZ` con un registro incompleto.
- `TransaccionesTPV` con 0 registros.
- 3 elementos de recuperación pendientes en `ControlOperativo`.
- 6 de 12 proyecciones `CitasF2` con estado divergente respecto a Bookings V2.
- `RegistrosHorariosStaff` con 0 fichajes.
- `LibroAsientosContablesDetalle` sin asientos PGC completos.
- Ausencia observada de configuración fiscal singleton `CONFIG_SISTEMA_FISCAL`.

**Precisión temporal:** esa auditoría es una fotografía de datos/implementación del momento de su lectura y cita un HEAD anterior. Los commits posteriores de la tabla anterior corrigen algunos contratos de código, pero no se ha repetido la lectura CMS ni se han verificado nuevas inserciones. No se deben presentar los conteos de la auditoría como estado actualizado del CMS sin repetir la consulta.

## 7. Estado de validación

| Nivel | Estado | Evidencia disponible |
|---|---|---|
| Estático | PARCIAL | Archivos y commits inspeccionados en GitHub |
| Unitario | PENDIENTE DE REEJECUCIÓN | Hay suites/contratos en el repositorio; no se ejecutaron en esta intervención |
| Integración | PENDIENTE | No se ejecutó prueba integrada |
| Regresión | PENDIENTE | No se ejecutó suite completa |
| E2E Preview | PENDIENTE | Runner añadido por PR #706, sin resultado de ejecución aportado |
| Runtime Wix | PENDIENTE | No se abrió ni probó el sitio desde esta intervención |
| Producción | NO VERIFICADO | No se ha desplegado ni comprobado sitio publicado |

La consulta de estado combinado de GitHub para `796e8eaf8317d35d02744f40d0504e9a00d29c20` devolvió una lista de estados vacía; esto no acredita CI PASS ni CI FAIL.

## 8. Plan de continuación priorizado

1. **P0 — Corregir el runner E2E:** retirar la etiqueta sandbox y evitar cerrar sesiones preexistentes. Mantener el único runtime y los controles de integridad.
2. **P0 — Revalidar contratos CMS físicos:** comparar required fields/hooks con el payload TPV actual y ejecutar insert/read-back controlado sobre la colección permitida.
3. **P1 — Caja/ledger:** verificar reconciliación entre `CajaActual` y `MovimientosCaja`; no sobrescribir históricos.
4. **P1 — Venta y pago:** separar intención comercial, asignación de medio de pago y confirmación del proveedor. No marcar cobrada sin confirmación.
5. **P1 — Reservas duales:** reconciliar `CitasF2` desde Bookings V2 y comprobar entrega de cancelaciones; no editar proyecciones a mano.
6. **P1 — Jornada:** implementar idempotencia, secuencia y concurrencia antes de habilitar los writers; ajustes append-only.
7. **P2 — Integración/Capa 3:** recuperar los elementos pendientes mediante outbox/reintentos idempotentes y evidencia de entrega/read-back.
8. **P2 — Documentación:** actualizar Dossier Técnico Consolidado y Dossier E2E solo después de disponer de resultados reproducibles.

## 9. Registro de cambios de esta intervención

- Se actualiza este documento en la rama `maintenance/temporary-unblock-register-2026-11-28`.
- `src/backend/security.js`: incorpora ESTILISTA exclusivamente a `getMyCajeroContext` y al nuevo guard `requireTpvOperator`. `isCajero`/`requireCajero` conservan ADMIN y GESTION, por lo que no se amplían los permisos genéricos de caja ni de otros módulos.
- `src/backend/tpv/tpvPermisos.web.js`: habilita `registerCashMovement` para operadores TPV ya autorizados; no amplía apertura, arqueo, cierre, Ticket X/Z ni exportaciones.
- `src/backend/tpv/tpvCaja.web.js`, `tpvCatalogo.web.js`, `tpvCierres.web.js`, `tpvPagos.web.js`, `tpvUtils.web.js` y `tpvVentas.web.js`: cambian las lecturas/preparaciones requeridas por el flujo de venta y caja al guard específico `requireTpvOperator`.
- `src/backend/tpv/tpvAuditoria.web.js` y `tpvGiftCards.web.js` mantienen `requireCajero`; la lectura de auditoría se desactiva en capacidades para ESTILISTA.
- `src/backend/tpv/tpvMovimientos.web.js`: `registrarMovimientoCaja` y la lectura ordinaria de movimientos usan `requireTpvOperator`; las exportaciones mantienen sus guards administrativos.
- Se actualizan los contratos estáticos `tpv.native-reconciliation.contract.test.mjs`, `tpv.web-modules.contract.test.mjs`, `tpv.qa.persistence.policy.test.mjs`, `tpv-widget.contract.test.mjs` y `tpv-ui.qa-source.test.mjs` para reflejar el nuevo guard, las capacidades por rol y el formato real del contrato de catálogo.
- No se realizan escrituras CMS, pagos, reembolsos, fichajes, cierres, comunicaciones ni operaciones físicas.
- No se despliega a Wix.
- GitHub Actions `Backend offline quality gates`: **PASS** en el commit de código `b176ee1606e9d2dcb60770559465979e5cb57371`: Layer 1, 29 suites / 398 pruebas; Layer 2, 16 suites / 263 pruebas; suite offline completa, 92 suites / 843 pruebas; verificaciones SDK Wix eCommerce cart/transactions/TPV y ESLint, todas PASS.
- GitHub Actions `Secret scanning`: **PASS** en el mismo commit.
- La validación anterior acredita el código y los tests del commit indicado. No acredita runtime Wix, sesión de miembro real, escritura CMS desde el navegador ni despliegue; esos controles siguen PENDIENTES.
- La rama se propone mediante el PR existente #708; no se fusiona automáticamente.

## 10. Fuentes internas

- Auditoría CMS: `docs/audits/2026-11-28-operational-persistence-audit.md`.
- Commits enumerados en la sección 2 del repositorio GitHub.
- Código inspeccionado: `src/backend/internalConfig.js`, `src/backend/tpv/tpvPermisos.web.js`, `src/backend/horario.web.js`, `src/backend/tpv/tpvVentas.web.js` y runner E2E incorporado por PR #706.


## Addendum de supersedencia — 2026-12-03

Este registro se conserva como evidencia histórica de la propuesta de mantenimiento del 28-11-2026. No describe la configuración vigente de `main` ni debe usarse para decidir permisos o ejecutar pruebas.

- La política QA vigente es la del SSOT actualizado: el sitio actual es el QA único; inventario y cantidades en caja son ficticios y se autorizan pruebas persistentes realistas mediante WebMethods canónicos. No se exige un segundo sitio ni CMS SANDBOX como condición genérica.
- La política de acceso TPV debe consultarse en `src/backend/security.js`, `src/backend/tpv/tpvPermisos.web.js` y `docs/TPV-UNIFIED-FLOW.md` en el SHA actual; la tabla de capacidades de esta fotografía pertenece a una rama propuesta del 28-11.
- El runner `scripts/wix-preview-tpv-e2e.mjs` ha evolucionado: incluye modo read-only por defecto, autorización explícita de escrituras, preflight que no adopta ni cierra sesiones preexistentes y comprobaciones de apertura/venta/caja/cierre en sesión creada por la prueba. El literal histórico `SANDBOX_EXPECTED_CMS_SANDBOX_MUST_BE_ENABLED` ya no aparece; el informe identifica `WIX_EDITOR_PREVIEW_SITE_DATA`. Esto verifica el código fuente actual, no una ejecución Runtime.
- El runner aún debe ejecutarse con URL y sesión autenticada; los pasos E2E autenticados del workflow PR se omiten cuando no se suministran credenciales. No marcar aceptación Runtime por la validación estática.
- Las referencias de este documento a PR #708, HEAD `796e8eaf...` y CI del 28-11 son históricas. No trasladar esos resultados al HEAD actual.

**Fuente de estado actual:** `docs/STATE-NOW.md` y `docs/DEPLOYMENT-PENDING-CHECKLIST.md`.


## Addendum de supersedencia de acceso TPV — 2026-12-04

Las referencias de este registro a guards TPV por rol, `requireTpvOperator`, `isCajero` o capacidades diferenciadas son históricas y no describen la TPV v3 vigente. El propietario decidió que la página TPV use visibilidad nativa Wix para cualquier rol asignado y que los WebMethods TPV v3 usen `Permissions.SiteMember`, sin un segundo filtro por rol en código. `MapaStaff` no autoriza el TPV. El límite de invocación directa de un WebMethod por cualquier miembro autenticado queda documentado en [TPV-UNIFIED-FLOW](../../TPV-UNIFIED-FLOW.md). No reutilizar esta propuesta del 28-11 como especificación de autorización actual.
