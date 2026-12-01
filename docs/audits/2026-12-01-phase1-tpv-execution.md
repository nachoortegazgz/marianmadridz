# Auditoría de ejecución — Fase 1 TPV personalizada

**Fecha:** 01-12-2026  
**Rama principal:** `main`  
**SHA principal verificado:** `dcfd8d193f99808a5a1dcadf7d4d71b252fecd61`  
**Resultado global:** **PARCIAL / NO CERRADA**

## 1. Cambios integrados

| PR | Commit integrado | Resultado |
|---|---|---|
| #838 | `d4f121461a6805fc713b0d1aa178c14d400df9fb` | README TPV alineado con el contrato V1 efectivo; auditoría técnica añadida |
| #839 | `2c0099f01983d023908268d8aeb4790da893291f` | Retirada la escritura automática `CASHIER_BOOTSTRAP` del handshake; el controlador solo abre caja mediante `SESSION_OPEN` |
| #840 | `dcfd8d193f99808a5a1dcadf7d4d71b252fecd61` | Fallback de `randomToken()` genera UUID v4 válido; evita claves de idempotencia rechazadas |

### PR #839 — bootstrap explícito

- Eliminado `CASHIER_BOOTSTRAP` de la allowlist de escrituras del widget.
- Eliminada su invocación automática después de `MM_CONTEXT`.
- Eliminados import, request type y dispatch del controlador.
- `CASHIER_STATE` permanece read-only.
- `abrirSesionCaja()` continúa ejecutando `initializeTpvCaja(traceId)` antes del lock y de la apertura de sesión.
- El WebMethod backend `inicializarCaja` permanece exportado, pero ya no tiene consumidor en el bridge TPV. Su eliminación o conservación como vía de mantenimiento queda pendiente de A06.

### PR #840 — UUID e idempotencia

- `crypto.randomUUID()` continúa siendo la fuente preferente.
- El fallback `crypto.getRandomValues()` fija los bits de versión 4 y variante RFC 4122.
- El último fallback genera 16 bytes y aplica los mismos bits.
- Se añadió test determinista de ambos fallbacks.
- La clave generada conserva el formato que valida `saleUuidV4Key()` antes de llamar a `registrarVenta()`.

## 2. Evidencia CI

| Ejecución | Workflow | Resultado |
|---|---|---|
| `46715450136` | Backend quality gates PR #839 | SUCCESS |
| `46715450415` | Contrato estático TPV PR #839 | SUCCESS |
| `46715236594` | Gitleaks PR #839 | SUCCESS |
| `46715830731` | Backend quality gates PR #840 | SUCCESS |
| `46715830887` | Contrato estático TPV PR #840 | SUCCESS |
| `46715830720` | Gitleaks PR #840 | SUCCESS |
| `46716059840` | Backend quality gates post-merge main | SUCCESS |
| `46716059066` | Gitleaks post-merge main | SUCCESS |

En la suite completa de PR #840: **100 suites / 924 PASS / 0 FAIL**.  
Layer 1: **32 suites / 443 PASS / 0 FAIL**.  
Layer 2: **16 suites / 273 PASS / 0 FAIL**.  
SDK checks de eCommerce cart, eCommerce transactions y TPV: **SUCCESS**. ESLint: **SUCCESS**.

El workflow TPV en PR valida scripts y contrato estático. Sus pasos de Preview URL, autorización E2E, storage state, Playwright autenticado y ejecución E2E aparecen como **SKIPPED**, no como PASS.

## 3. Checklist de Fase 1

Estados:
- **COMPLETADO**: evidencia concreta en código y/o CI.
- **PARCIAL**: parte del alcance verificada, falta cobertura o integración.
- **PENDIENTE**: no ejecutado o no existe evidencia suficiente.

### A — Inventario y trazabilidad

- [x] A01 — Sincronizar SHA remoto de `main` y comprobar PR/estado CI.
- [x] A02 — Enumerar módulos TPV y suites de pruebas existentes.
- [ ] A03 — Auditoría exhaustiva de imports, exports y símbolos no usados.
- [ ] A04 — Inventario y eliminación de funciones duplicadas.
- [ ] A05 — Consolidación completa de enums, estados y constantes.
- [ ] A06 — Inventario de WebMethods sin consumidor real; revisar especialmente `inicializarCaja`, ahora fuera del bridge.
- [ ] A07 — Inventario de consumidores sin WebMethod válido, incluyendo rutas y fallbacks.
- [ ] A08 — Contrastar colecciones/campos de código con esquema y permisos CMS reales.
- [x] A09 — Alinear el README del backend con el contrato V1 implementado.
- [ ] A10 — Completar el mapa Widget → Controller → WebMethod → Repository/CMS para todas las operaciones.

### B — Contratos y modelo de datos

- [x] B03 — Contrato de pagos V1 limitado a efectivo; tarjeta y otros medios no se presentan como integrados.
- [x] B04 — Clave de venta UUID v4 validada en backend; fallback del navegador corregido.
- [x] B05 — Pruebas offline de utilidades monetarias y contratos de importes en céntimos existentes pasan.
- [ ] B01/B02 — Auditoría completa de estados de venta, pago, sesión y conciliación.
- [ ] B06/B07 — Verificación completa de impuestos, movimientos y relaciones de ledger.
- [ ] B08/B09/B10 — Consolidar códigos de error, DTOs y conversiones redundantes sin crear un contrato universal innecesario.

### C — Bridge widget/controlador

- [x] C01/C02 — Handshake MM_READY/MM_CONTEXT y continuidad de nonce cubiertos por pruebas offline.
- [x] C03/C04/C05/C06 — Contratos de bridgeId, origen, source y allowlist cubiertos estáticamente.
- [x] C07/C08/C09/C10 — Refresh, correlación, timeout y reintentos cubiertos por tests de bridge/widget.
- [ ] C-RUNTIME — Verificar iframe real, nonce, primera petición y peticiones posteriores en Preview autenticado.

### D — Controlador y experiencia operativa

- [x] D01/D03/D06/D07 — Inicialización, capacidades y propagación de errores/resultados contrastadas en código y tests.
- [x] D05/D08/D09 — Busy/idempotencia/readback de venta cubiertos por contratos offline.
- [x] D10 — Contexto de operador y sesión contrastado en código y suites de autorización.
- [x] D-BOOTSTRAP — Eliminado el efecto lateral de escritura durante el handshake.
- [ ] D-RUNTIME — Verificar botones, estados, permisos y recuperación ante timeout en Preview.

### E — Ventas y cobros

- [x] E01/E02 — Preparación y registro de venta presentes en backend.
- [x] E03/E11 — Pedido e inventario delegados al flujo nativo Wix.
- [x] E05/E06/E08/E09 — Idempotencia, recuperación y readback cubiertos por código y suites offline.
- [x] E12 — Resultado distingue persistencia, cobro, ledger y conciliación.
- [ ] E-RUNTIME — Venta sin cobro y venta en efectivo con readback real de pedido, pago y ledger.

### F — Caja, sesiones y movimientos

- [x] F01/F03 — `CASHIER_STATE` read-only y previsualización de sesión presentes en backend.
- [x] F02 — Bootstrap vinculado a `SESSION_OPEN`; tests de regresión pasan.
- [x] F04/F05/F06 — WebMethods de movimientos y arqueo parcial cubiertos por contratos offline.
- [x] F08/F09/F10 — Proyección `CajaActual`, ledger `MovimientosCaja` y recuperación tienen implementación y tests estáticos.
- [ ] F-RUNTIME — Verificar concurrencia, lock, persistencia y reconstrucción de proyección en Wix CMS Preview aislado.

### G — Tickets y cierres X/Z

- [x] G01/G02/G06/G07 — Implementación de X/Z y persistencia de evidencia contrastadas en código y suites offline.
- [x] G03/G04/G05 — Resumen fiscal, conciliación y referencias a devoluciones presentes en el modelo.
- [ ] G-RUNTIME — Ejecutar X, Z, reconciliación y readback CMS en un entorno Preview aislado.

### H — Permisos y exportaciones

- [x] H01/H02/H03 — Capabilities UI/backend y autorización de WebMethods contrastadas por tests.
- [x] H05/H06/H07 — Exportación de movimientos/auditoría y filtros presentes en código.
- [ ] H04/H08/H09 — Completar matriz de roles, privacidad y errores de permisos con identidades reales.
- [ ] H-RUNTIME — Verificar denegación/autorización de roles y exportación real desde Preview.

### I — Limpieza transversal

- [x] I05/I06 — Normalización de errores y logs técnicos contrastados en código/tests.
- [x] I10/I11 — CI verifica dependencias, contratos, SDKs y ESLint.
- [x] I12 — Tests contractuales impiden varias regresiones silenciosas.
- [ ] I01/I02/I03/I04/I07/I08/I09 — Auditoría integral de código obsoleto, duplicidades, utilidades, nomenclatura, comentarios y dependencias circulares.

## 4. Runtime, Wix y límites

- Wix GetSiteContext confirma sitio Published, Velo habilitado, Editor, timezone Europe/Madrid y moneda EUR; Stores Catalog V3, Bookings y Payments instalados.
- No se ha desplegado ni sincronizado el SHA de GitHub con Wix durante esta ejecución.
- No se ha ejecutado Preview autenticado ni se ha invocado ningún WebMethod de negocio en Runtime.
- El workflow `wix-tpv-preview.yml` requiere `workflow_dispatch`, URL HTTPS, modo y storage state autenticado para bridge-smoke/read-only. E2E de escrituras exige además autorización explícita y confirmación de aislamiento.
- El entorno de herramientas disponible permite GitHub API y consultas Wix, pero no ofrece un shell local para ejecutar `wix dev`/Playwright ni una acción de dispatch de workflows. No se afirma que `CLI_API_KEY` sustituya a la sesión de navegador.
- No se han realizado ventas, pagos, devoluciones, aperturas/cierres de caja ni escrituras CMS en esta ejecución.

## 5. Siguiente secuencia técnica

1. Cerrar A03–A10 con inventario de símbolos, WebMethods, contratos y CMS.
2. Cerrar B01–B10 con una matriz de campos/estados/errores y pruebas por transición.
3. Ejecutar Hito C/D en Preview autenticado: iframe, handshake, nonce, contexto, permisos y refresh.
4. Ejecutar E/F en CMS Preview aislado: apertura, venta, pago, readback, ledger, proyección, timeout e idempotencia.
5. Ejecutar G/H: X, Z, conciliación, permisos y exportaciones.
6. Cerrar I con eliminación de código realmente obsoleto, sin refactorizaciones cosméticas.
7. Actualizar este documento y `docs/STATE-NOW.md` con SHA y artefactos Runtime. Mantener el proyecto NO-GO hasta obtener evidencia E2E.

**Criterio de aceptación:** CI offline verde no equivale a Runtime PASS. La Fase 1 solo se cierra cuando los flujos críticos quedan correlacionados de extremo a extremo con evidencias de Preview autenticado y sin escrituras Live no aisladas.

## Actualización 02-12-2026 — dossier local y auditoría Wix

- El propietario aporta un dossier de clon local con **99 suites / 898 tests PASS**, ESLint limpio, 3 verificaciones SDK PASS y 0 imports sin resolver en `src`. Se registra como evidencia aportada, no como ejecución independiente de esta sesión.
- PR #848 se ha integrado en main (squash `c948077df982959c01d9ed418ffc17b88caf9e31`). Ticket X expone el recuento de devoluciones pendientes y estados de conciliación/integridad sin efectos de escritura. CI de PR y post-merge SUCCESS; Wix Runtime sigue sin ejecutar.
- La auditoría Wix confirmó que los perfiles Bookings Marian, Andrea y Alba están `DISCONNECTED`. `security.js` resuelve el operador comparando Contact ID, Member ID y perfil conectado. No se sustituye por email, nombre ni ID enviado desde cliente. Acción manual pendiente: conectar cada profesional desde Wix Bookings > Personal.
- La colección publicada `ControlOperativo` contiene `recordNature` y `recordTimestamp`; el contrato de campos físicos del repositorio no los incluía y el hook no convertía `recordTimestamp` a Date. Se corrige en PR separada. No se han modificado datos CMS.
- La auditoría Wix informó nueve anotaciones en `ControlOperativo` y un evento de agenda. Esto implica escrituras externas a la auditoría denominada de solo lectura; no se han podido recuperar aún los nueve registros por API en esta sesión. No borrar ni modificar esos registros sin inspección individual.

### Evidencia y límites

- [Verificado en código] `security.js`, `staff.js`, `tpvOperatorContext.js`: autorización TPV depende de la identidad Bookings conectada y del rol del perfil.
- [Verificado en código] `ControlOperativo_beforeInsert` y `beforeUpdate` normalizan fechas, y `assertCanonicalControlFields` compara claves contra la allowlist física.
- [Ejecutado en GitHub Actions] PR #848 y main post-merge con checks de calidad, contrato estático TPV y Gitleaks SUCCESS.
- [Aportado por el propietario] 99/898 tests, ESLint, SDK checks e imports del clon local.
- [No comprobado] Wix Preview autenticado, conexión de los tres profesionales, paridad del código desplegado con main, escritura/lectura CMS desde hooks corregidos y E2E TPV.

## Actualización 02-12-2026 — PR #850 y metadatos de Ticket X

- PR #850 integrada en main: commit `25ac4995f030fafe7b38eb7df504ab8121d077ef`. Alinea la allowlist física de `ControlOperativo` con `recordNature` y `recordTimestamp`, y normaliza la fecha en beforeInsert/beforeUpdate. CI Layer 1/2, suite offline, SDK checks, ESLint y Gitleaks SUCCESS en HEAD `1dbaeddaccf5a8255b664e1bfc06ff7edc1545ca`.
- PR #851 (esta rama) añade a Ticket X `totalOperations` y `truncated:false`. El contrato de `queryTpvRecords` pagina hasta agotar resultados y lanza `TPV_QUERY_LIMIT_EXCEEDED` al alcanzar el límite sin permitir truncamiento por defecto. Por tanto, si Ticket X devuelve SUCCESS, las colecciones consultadas no se han truncado; si exceden el límite, Ticket X devuelve error explícito y no un informe incompleto.
- `integrityStatus` se denomina `NO_KNOWN_INCIDENTS`, no `CHECKS_PASSED`: no afirma una integridad global que dependa de la cobertura Runtime o de sistemas externos.
- No se añade `TEST_INCOMPLETE`: no existe todavía aislamiento de Preview ni un contexto de prueba backend fiable. Ese estado no debe inventarse ni inferirse desde el HTML.

### Validación y límites

- [Verificado en código] `queryTpvRecords` recorre páginas y lanza `TPV_QUERY_LIMIT_EXCEEDED` si quedan páginas pendientes y `allowTruncated` no se habilita.
- [Verificado en código] Ticket X sigue siendo read-only; `totalOperations` conserva la semántica de `nOperaciones` existente (tickets + ventas pendientes + movimientos de caja).
- [No comprobado] visualización del nuevo metadato en el HTML publicado y Wix Preview autenticado.

## Actualización 02-12-2026 — diagnóstico explícito de identidad Bookings

- PR #851 integrada en main (`c9c1efd0f9f4a7b8be4b6a3d02da18608f7de813`): Ticket X añade `totalOperations`, `truncated:false` y `NO_KNOWN_INCIDENTS`. La consulta agota páginas y lanza `TPV_QUERY_LIMIT_EXCEEDED` si supera el hard cap.
- PR #852 (esta rama) expone `identityStatus` en la normalización interna de staff y devuelve `STAFF_IDENTITY_NOT_CONNECTED` si todos los perfiles Bookings están explícitamente desconectados. No autoriza usuarios ni acepta identidad desde cliente; el backend sigue exigiendo coincidencia de Member ID y Contact ID.
- El mensaje de TPV indica la acción exacta: conectar Marian, Andrea y Alba desde Wix > Bookings > Personal.
- [No comprobado] conexión manual de los perfiles, refresco de caché en Preview, autenticación de cada usuario y E2E posterior.

## Actualización 02-12-2026 — adaptador nativo de reembolso manual Wix

- PR #852 integrada (`90e2fdb611b58f57d66816a688d397034cfaee40`): diagnóstico `STAFF_IDENTITY_NOT_CONNECTED` sin relajar autorización.
- PR #853 (esta rama) añade los métodos oficiales `orderBilling.getOrderRefundability`, `orderBilling.calculateRefund` y `orderBilling.refundPayments` del SDK `@wix/ecom` con `auth.elevate`.
- La preparación de reembolso exige pago offline y `manuallyRefundable.reason === OFFLINE`, calcula el importe desde `refundItems.lineItems` mediante Wix y compara contra `paymentsSummary.monetary.maxRefund`.
- La confirmación usa `externalRefund:true`: Wix registra el reembolso manual sin llamar al proveedor. El adapter verifica `refundId`, `paymentId`, importe, `externalRefund` y estado `SUCCEEDED` en la respuesta. Añade lectura de refund transactions para reconciliación.
- No se activa `requestRefund`, no se conecta el dispatch `REFUND`, no se devuelve dinero ni se escriben colecciones. Falta la orquestación TPV idempotente (intent + payment compensation + cash movement + confirmation), detección de intent pendiente y reconciliación de timeout. Producto stock restock aún no se decide.
- [Verificado en documentación oficial Wix] `@wix/ecom` Order Billing: `getOrderRefundability`, `calculateRefund`, `refundPayments`; `externalRefund:true` marca el reembolso externo sin invocar proveedor.
- [No comprobado] comportamiento de estos métodos en el sitio Runtime y permisos/scope del sitio conectado.

## Actualización 02-12-2026 — detección de intents de devolución

- PR #853 integrada en main (`4c44f9f9158dfd7768ad6258c0d138248fa39239`): adaptador Order Billing de Wix valida el pago offline, calcula el importe desde líneas Wix y marca reembolso manual con `externalRefund:true`; no invoca proveedor ni mueve dinero.
- PR #854 se ha rebasado sobre el main actualizado para evitar conflicto documental con #853. La rama nueva (esta PR) extrae la conciliación a `tpvRefundCore.js` y modifica `getPendingTpvRefunds` para consultar todos los registros de `REEMBOLSOS`, incluidos intents `PENDIENTE`.
- Una devolución pendiente sin eventos compensatorios bloquea Cierre Z y aparece en Ticket X. Una devolución confirmada solo se considera reconciliada cuando coinciden allocations, pagos negativos `REEMBOLSO_CONFIRMADO` y movimientos `DEVOLUCION_EFECTIVO`.
- El orden append-only usa `sequenceNumber` cuando existe; si no, exige timestamps válidos y no ambiguos. Duplicados confirmados, allocations inválidas o importes distintos permanecen pendientes.
- Tests offline cubren intent pendiente, rechazo, compensación completa, falta de movimiento, importe discordante, duplicados y orden temporal.
- [No comprobado] writer real, lectura CMS runtime, integración completa con Order Billing, cierre Z Runtime.
