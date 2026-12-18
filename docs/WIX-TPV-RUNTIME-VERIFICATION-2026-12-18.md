# Wix TPV — verificación de entorno y evidencia real

**Corte:** 2026-12-18  
**Sitio:** Marian Madrid Peluquería y Estética  
**Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Resultado:** **NO-GO para E2E write y merge de PR**. Se completó inspección REST autenticada y read-only; no se ejecutó Preview/browser E2E.

## Evidencia obtenida

### Sitio y CMS

- Wix Site Context devuelve el sitio en estado **Draft**, editor clásico y Velo habilitado. El contexto no devuelve URL de Preview ni acredita la selección de Sandbox.
- Inventario REST: **45 colecciones**.
- Colecciones TPV/fiscales verificadas:
  - `CajaActual`: 1 registro. `recordNature=PRUEBA`, `cashRegisterStatus=OPEN`, `traceId=INITIAL_STATE`. No contiene `environment`, `fixtureId`, `testRunId` ni `commitSha` en ese registro.
  - `TransaccionesTPV`: 1 registro. `recordNature=PRUEBA`, `status=SIMULATED`, `traceId=SIM-20261208-NACHO-001`. No contiene `environment`, `fixtureId`, `testRunId` ni `commitSha`.
  - `MovimientosCaja`: 1 registro, `movementType=ENTRADA_SIMULADA`, `traceId=SIM-20261208-NACHO-001`.
  - `AeatFiscalLedger`: 0 registros.
  - `AeatFiscalOutbox`: 0 registros.
- Los esquemas de `CajaActual` y `MovimientosCaja` incluyen campos de marcadores QA; el esquema de `TransaccionesTPV` no incluye `environment`, `fixtureId`, `testRunId` ni `commitSha`. No se debe declarar propagación QA completa a esa colección.
- Las cinco colecciones anteriores devuelven permisos CMS `ADMIN` para read/insert/update/remove. Esto describe los permisos configurados en CMS; no acredita el comportamiento de webMethods para un Member.
- No existe una colección con ID/nombre `ProcessedEvents` en el inventario de 45 colecciones consultado. No crear una colección paralela: revisar el mecanismo de idempotencia existente y su índice/clave real antes de cualquier cambio.

### Pagos

- Wix Site Context enumera la aplicación **Wix Payments** instalada.
- `GET /payments/v2/transactions?limit=100&order=date:desc` devolvió HTTP 200 y **8 transacciones históricas**.
- Una transacción histórica tiene provider `com.wix.wixpay.us`, método `creditCard` y estado `APPROVED` (2026-03-23). Las restantes observadas son POS Cash / Pay in Person.
- Por tanto, **no está acreditado que la pasarela real esté desconectada**. La existencia de una transacción histórica no demuestra por sí sola el estado actual de conexión; impide certificar desconexión sin una comprobación actual en Dashboard.
- No se ejecutó ninguna operación de cobro, reembolso ni escritura de pagos.

## Matriz de aceptación Wix

| Control | Estado | Evidencia / razón |
|---|---|---|
| Identificación del sitio | PASS | Site Context y Site ID confirmados. |
| Estado DRAFT | PASS | Site Context devuelve Draft. |
| URL Preview `?rc=test-site` | BLOCKED | No aparece en Site Context ni se proporcionó URL de Preview. |
| CMS Sandbox seleccionado | NOT VERIFIED | El inventario REST no identifica el selector de entorno. |
| Aislamiento Sandbox/Published | NOT VERIFIED | No se obtuvo read-back comparativo de ambos entornos. |
| Test mode de pagos | NOT VERIFIED | No accesible mediante la evidencia REST obtenida. |
| Pasarela real desconectada | NOT VERIFIED / WRITE BLOCKER | Wix Payments instalado y una transacción histórica Wix Pay; falta estado actual del Dashboard. |
| Sesión autenticada Wix Member | NOT VERIFIED | No se ejecutó navegador Preview autenticado. |
| Member autorizado / no-Staff rechazado | NOT VERIFIED | Sin ejecución de webMethod en Runtime. |
| E2E read-only | NOT RUN | Requiere URL Preview y sesión autenticada. |
| E2E write con `QA-` | NOT RUN | Bloqueado hasta verificar Sandbox aislado y efectos externos protegidos. |
| Write sin `QA-` rechazado | NOT RUN | Requiere ejecución real del backend. |
| Concurrencia/idempotencia | NOT RUN | No se enviaron solicitudes concurrentes. |
| Ticket Z / `cleanup.closed=true` | NOT RUN | No se creó ni cerró ticket de prueba. |
| Puente HTML / handshake | NOT RUN | No se ejecutó el widget en Preview. |

## Restricciones y decisión

1. Solo se realizaron llamadas REST Wix de lectura. No se modificaron colecciones, permisos, secretos, configuración de pagos, editor ni publicación.
2. No se afirma que Sandbox esté aislado, que Test mode esté activo ni que la pasarela esté desconectada.
3. No se ejecuta E2E write mientras no se verifiquen las tres condiciones anteriores. El historial de pagos hace especialmente importante la confirmación de la pasarela.
4. No se fusionan PR #1482 ni #1484 basándose en esta inspección: ambas siguen pendientes de runtime E2E. La CI offline no sustituye la aceptación Wix.
5. La limitación documentada del puente permanece: `HtmlComponent.onMessage` expone `event.data`; el nonce/bridge ID no acredita criptográficamente el origen web.

## Próxima ejecución requerida

- En Wix Dashboard, confirmar DRAFT + Sandbox CMS, aislamiento respecto de Published, Test mode y estado actual de todos los proveedores de pago. Si hay un proveedor live conectado, mantener E2E write bloqueado.
- Abrir el sitio en Preview con `?rc=test-site` y proporcionar la URL exacta junto con una sesión de prueba Wix Member/no-Bookings-Staff.
- Ejecutar primero read-only; después, solo con controles verificados, ejecutar el runner QA existente y exigir read-back CMS, rechazo sin prefijo, rechazo de usuario no autorizado, concurrencia/idempotencia y cierre Ticket Z.


## Aclaración oficial Wix: Editor Preview vs Test Site (2026-12-18)

La documentación oficial distingue dos entornos que el runbook anterior trataba como equivalentes:

- **Editor Preview:** puede utilizar las colecciones Sandbox opcionales cuando están habilitadas. Wix indica que la sesión Preview tiene rol Admin; por tanto, no acredita permisos de Member/no-Staff.
- **Test Site (`?rc=test-site`):** comparte la misma base de colecciones CMS con la revisión publicada. Las escrituras de ambas revisiones afectan a los mismos datos.
- **Colecciones de Wix Apps:** algunas solo tienen versión Live; sus cambios pueden afectar a la revisión publicada incluso desde Preview con Sandbox habilitado.
- Wix Site Context devuelve Draft, pero no identifica la URL de Preview/Test ni confirma Sandbox por colección. La API de inventario REST utilizada en esta sesión no demuestra el selector de entorno.
- En consecuencia, el criterio "aislamiento Sandbox/Published" no puede atribuirse a `?rc=test-site`. Primero debe identificarse si la URL es Editor Preview o Test Site y verificarse el modo de almacenamiento efectivo. No ejecutar writes hasta ese punto y hasta verificar los proveedores de pago.

Fuentes oficiales consultadas:
- https://dev.wix.com/docs/develop-websites-sdk/test-your-site/work-with-test-sites/about-test-sites
- https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/test-sites/test-site-considerations
- https://dev.wix.com/docs/develop-websites/articles/workspace-tools/testing-monitoring/testing-troubleshooting/about-testing-your-code-in-preview-mode
- https://support.wix.com/en/article/cms-about-sandbox-and-live-collections-and-syncing

## Fuentes Wix

- [Site Context](https://dev.wix.com/docs/api-reference)
- [List Data Collections](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-collections/list-data-collections)
- [Query Data Items](https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/query-data-items)
- [Transactions List](https://dev.wix.com/docs/api-reference/business-management/payments/cashier/payments/transaction/transactions-list)

**Conclusión:** inspección CMS y pagos completada; aceptación Runtime no ejecutada. Release TPV permanece **NO-GO**.
