# TPV v3 — mapa técnico vigente

**Ámbito:** TPV personalizada servida por `#htmlTPV.txt` y `src/public/tpvPageController.js`.  
**Estado:** código actualizado en la rama documentada en `docs/STATE-NOW.md`; CI del HEAD candidato pendiente; Wix Runtime no aceptado; release comercial NO-GO.

## 1. Frontera de acceso — decisión vigente del propietario

- La visibilidad de la página TPV se configura exclusivamente en Wix mediante permisos nativos de página: cualquier miembro con cualquier rol asignado puede ver el acceso; los miembros sin rol no deben verlo.
- Los WebMethods de los diez módulos TPV v3 declaran `Permissions.Anyone`, pero cada handler valida en backend `auth.getTokenInfo()`: token activo, `subjectType` USER o MEMBER, `subjectId` y `siteId` exacto.
- Wix no traslada al WebMethod la lista de roles usada por la visibilidad de página. Un MEMBER autenticado sin rol podría invocar directamente un WebMethod si conoce su contrato, aunque no vea la página.
- Por decisión expresa del propietario, no se duplica la regla de roles en backend, HTML ni `MapaStaff`. El filtro USER/MEMBER solo valida tipo de identidad y sitio; no añade RBAC. No añadir `requireCajero`, `isCajero` ni gates de personal a los WebMethods TPV v3.
- `Permissions.Anyone` es necesario para aceptar USER y MEMBER en el mismo endpoint; el backend rechaza VISITOR/APP/UNKNOWN y tokens de otro sitio. La limitación de invocación directa por MEMBER sin rol debe permanecer documentada y aceptada antes de habilitar datos comerciales reales.

### Identidad y atribución

`security.js::getMyCajeroContext()` valida `active === true`, `subjectType` USER/MEMBER, `subjectId` no vacío y `siteId` igual a `TPV_RUNTIME_POLICY.SITE_ID`. Rechaza de forma cerrada token inválido, visitante y cross-site; no usa `WIX_SITE_MEMBER` compartido. `operatorId` incluye prefijo `WIX_USER:` o `WIX_MEMBER:`; `identityKind` distingue el tipo y `isCollaborator` queda null porque USER no prueba por sí solo el rol de colaborador. No consulta MapaStaff ni roles.

`tpvOperatorContext.js` normaliza `operatorId`, `actorId` y `operatorResourceId`; el recurso puede ser null. La atribución no es autorización.

`MapaStaff` conserva funciones de negocio independientes: directorio de profesionales, datos de personal, configuración fiscal o mapeo opcional de recursos Bookings. No es una tabla de autorización TPV.

Los helpers legacy `isCajero()` / `requireCajero()` siguen existiendo para consumidores antiguos ajenos al flujo TPV v3 (por ejemplo, endpoints legacy de `cajas.web.js` y `security.web.js`). No deben confundirse con la autorización de la TPV personalizada ni reutilizarse en sus WebMethods. Su retirada requiere migrar y verificar por separado todos sus consumidores.

## 2. Flujo de interfaz y backend

- `#htmlTPV.txt`: interfaz, validación de interacción y puente HTML Component. No decide autorización por rol.
- `src/public/tpvPageController.js`: valida y normaliza mensajes; enruta exclusivamente a módulos `backend/tpv/*.web.js`.
- `src/public/widgetBridge.js`: transporte, correlación, bridgeId, protocolo, nonce y política de origen para Html Components.
- `src/backend/tpv/tpvPermisos.web.js`: descriptor informativo de capabilities comunes, sin autorización por rol. El controlador TPV actual ya no lo consume; se conserva como contrato de compatibilidad hasta rastrear consumidores externos y decidir su retirada.
- `src/backend/tpv/tpvOperatorContext.js` y `src/backend/security.js`: contexto de atribución/rate limit.
- `tpvRepository.js`: ledger físico, proyección, locks, idempotencia y read-back.
- `tpvVentas.web.js`, `tpvCaja.web.js`, `tpvMovimientos.web.js`, `tpvCierres.web.js`, `tpvRefunds.web.js`, `tpvExport.web.js`, `tpvAuditoria.web.js`, `tpvCatalogo.web.js` y `tpvUtils.web.js`: operaciones de dominio y lectura.

## 3. Contratos operativos vigentes

- Una sola lógica de dominio para QA y producción; fixtures/adaptadores sustituyen únicamente dependencias externas.
- Importes monetarios en céntimos enteros; idempotencia, locks con liberación/reconciliación, errores estructurados con `traceId` y read-back.
- Ledger y cierres append-only; rectificaciones mediante eventos compensatorios trazables.
- Métodos V1: `EFECTIVO`, `TARJETA`, `BIZUM`. Tarjeta/Bizum son pagos externos confirmados por el operador y registrados offline en Wix; no son cobros/capturas ejecutados por Wix.
- Pago dividido, bonos y tarjetas regalo no están soportados por el contrato V1.
- La devolución implementada se limita a efectivo y exige confirmación de entrega física; devoluciones externas de tarjeta/Bizum no están integradas.
- Ticket X es control parcial; Ticket Z es el único cierre físico y exige resolver ventas/devoluciones pendientes según el contrato vigente.
- Catálogo y pedidos nativos se leen/escriben mediante Wix Stores/eCommerce; el TPV no duplica el catálogo ni simula stock paralelo.
- `MapaStaff` puede alimentar el selector de profesionales, pero no concede permisos de uso del TPV.

## 4. Colecciones principales

- `TransaccionesTPV`: intención comercial, estado de venta/pago, referencia externa y conciliación.
- `MovimientosCaja`: ledger físico canónico; no se borra ni se edita para cuadrar.
- `CajaActual`: proyección de sesión.
- `ControlOperativo`: locks, deduplicación y auditoría técnica.
- `HistoricoCierresZ`: cierres con contrato de integridad propio.

## 5. Panel Admin y Cierre Z

- `src/pages/ZONA MARIAN.gn7mx.js` obtiene el estado mediante `obtenerEstadoCaja()` y ejecuta el cierre mediante `generarCierreZ()` de TPV v3. No importa ni invoca `registerZClosing()` ni `getCashierState()` legacy.
- `#htmlAdmin.txt` exige origen HTTPS en allowlist, nonce criptográfico, `bridgeId`, versión, `messageId` y `requestId`; no utiliza `postMessage('*')`.
- El cierre requiere `sessionId`, efectivo contado físicamente (`countedCash`), motivo de diferencia e `idempotencyKey`. Un `confirm: true` sin importe contado ya no constituye un cierre.
- El resumen diferencia `Efectivo neto registrado` de `Efectivo esperado`; el valor de movimientos no se presenta como conteo físico.
- La aceptación de este flujo sigue pendiente de Wix Runtime autenticado y read-back del cierre.

## 5. Límites y aceptación

- Código y CI offline no acreditan permisos reales de página, persistencia online, concurrencia Wix, pagos, Bookings, CMS, automatizaciones, impresión ni hardware.
- La prueba de página debe comprobar dos casos distintos: miembro con cualquier rol asignado (acceso visible) y miembro sin rol (acceso no visible). No debe exigir denegación del WebMethod por rol.
- La aceptación de WebMethods comprueba `Permissions.Anyone` + guard backend USER/MEMBER/siteId y el comportamiento de dominio. La visibilidad por rol de la página se prueba aparte; no se atribuye esa regla a los WebMethods.
- El estado actual, SHA, PR y workflows se mantienen en [docs/STATE-NOW.md](../../../docs/STATE-NOW.md); los criterios de liberación en [docs/RELEASE-READINESS.md](../../../docs/RELEASE-READINESS.md); la política de QA en [docs/QA-TESTING-POLICY.md](../../../docs/QA-TESTING-POLICY.md).

No marcar Runtime PASS ni GO comercial sin ejecución autenticada en Wix, read-back de CMS/Apps, conciliación y evidencia asociada al SHA exacto.
