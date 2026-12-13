# Capa 0 — proveedores, identidad y DAL — 28-11-2026

Estado: PR #675 integrada en `main` mediante squash commit `910ad3faa6e543c23e81b2902726d4d8cd43087f`. CI offline PASS en el HEAD validado de PR #675. Sin modificaciones de CMS, publicación, cobros ni operaciones fiscales.

## Diagnóstico confirmado

### Data Access Layer

- getItem(collection, id) devolvía null si collection o id eran vacíos. Eso confundía argumentos inválidos con un registro inexistente.
- queryReferencedItems() no tenía consumidores activos en el repositorio. La implementación normalizaba respuestas sin items/results a [], ocultando respuestas SDK incompatibles.
- Se ha endurecido getItem para exigir collection e id de tipo string no vacíos. Solo el error real de ausencia WDE0073 devuelve null.
- Se ha retirado queryReferencedItems() y su binding elevado/mocks tras búsqueda de consumidores en todo el repo.

### Bookings Staff y Members

La documentación oficial de Query Staff Members v1 declara:
- Respuesta: staffMembers[] y pagingMetadata con count, cursors y hasNext.
- cursorPaging.limit máximo 100.
- Solo devuelve staff que son service providers.
- resourceId admite filtro $eq.
- fields RESOURCE_DETAILS y ASSOCIATED_IDENTITY_STATUS están declarados.

Defectos confirmados en el código:
- _queryStaffMembers convertía una respuesta sin staffMembers a [].
- _fetchStaffByResourceId convertía errores de proveedor a null.
- _fetchAllStaff convertía errores de proveedor a [].
- getSiteMemberIdByContactId convertía errores de CRM a cadena vacía.
- security.js convertía errores de identidad y de consulta de staff a false/null.
- security.web.js y horario.web.js ocultaban errores de proveedor como denegación o NOT_STAFF.
- horario.web.js mantenía una resolución de identidad propia basada en contactId, en vez de delegar en security.js, que además verifica el memberId asociado y re-resuelve el resourceId.
- citasManager.web.js ocultaba errores de consulta de staff en la comprobación de rol administrador; además consultaba staff antes de comprobar si el miembro era propietario de la reserva.

## Cambios integrados en PR #675

- DAL: argumentos inválidos generan DATA_COLLECTION_REQUIRED o DATA_ITEM_ID_REQUIRED; ausencia real sigue siendo null.
- Código muerto: eliminado queryReferencedItems() al no existir consumidores.
- Staff: errores de proveedor se convierten en STAFF_PROVIDER_UNAVAILABLE; respuesta inválida en STAFF_PROVIDER_RESPONSE_INVALID; paginación incompleta en STAFF_PAGINATION_LIMIT_EXCEEDED. No se devuelve un subconjunto como si estuviera completo.
- Identidad Members: errores de proveedor distinguidos mediante MEMBER_IDENTITY_PROVIDER_UNAVAILABLE y respuesta inválida mediante MEMBER_IDENTITY_RESPONSE_INVALID.
- security.js: los errores técnicos ya no se convierten en no autorizado/no encontrado.
- horario.web.js: delega en getMyStaffContext de security.js; elimina la segunda implementación de identidad.
- citasManager.web.js: preserva errores de identidad y staff; primero valida la propiedad por memberId y solo consulta el directorio staff si necesita autorizar un administrador.
- Las funciones de display-only en cajas.web.js/reservas.web.js conservan fallback visual; no autorizan ni escriben datos.

## Pruebas añadidas/actualizadas

- getItem rechaza colección/ID vacíos o ID no string.
- La API muerta queryReferencedItems no se exporta.
- Paginación Bookings con cursor pendiente al llegar al límite lanza error, no devuelve resultados parciales.
- Fallos y respuestas inválidas de Bookings/CRM se propagan con código estable.
- security.isAdmin distingue proveedor no disponible de miembro no autenticado.
- horario.getMyStaffContext usa la identidad central y conserva error de proveedor.
- getBookingMemberProfile distingue fallo del proveedor Members de AUTH_REQUIRED.
- Contrato estático de propiedad en citasManager confirma que los errores de staff no se absorben.

## Pendientes/riesgos

1. Query Staff Members v1 solo devuelve service providers. Verificar que todos los resourceId de roles de sitio pertenecen a service providers. Si existe personal no proveedor, evaluar Query Staff Members v2 con contrato oficial; no asumir que v1 cubre a todo el personal.
2. secretAccess.js fue corregido en la fase siguiente: ahora distingue nombre inválido, respuesta inválida, valor vacío y error del proveedor. La API oficial Get Secret Value documenta respuesta {value:string}, pero no errores específicos; no inventar distinción NOT_FOUND vs provider outage. Próxima fase.
3. events.js _getEmisorFiscal aún captura error de secreto y construye NIF vacío. Debe revisarse junto con secretAccess.
4. mmUtils._roundMoney ahora rechaza valores inválidos; permanecen pendientes _readPositiveAmount y los normalizadores numéricos locales de caja/fiscalidad.
5. TPV_RUNTIME_POLICY ya no duplica CURRENCY/CURRENCY_CODE/TIME_ZONE; el TPV usa SDK_CONFIG.CURRENCY_CODE y SDK_CONFIG.TZ.
6. Runtime Wix y E2E siguen pendientes; no hay publicación autorizada ni fixture aislado configurado.

## Fuentes oficiales

- Query Staff Members v1: https://dev.wix.com/docs/api-reference/business-solutions/bookings/staff-members/staff-members/query-staff-members
- Query Staff Members v2: https://dev.wix.com/docs/api-reference/business-solutions/bookings/staff-members/staff-members/query-staff-members-v-2
- API Query Language: https://dev.wix.com/docs/api-reference/articles/work-with-wix-apis/data-retrieval/about-the-wix-api-query-language
- Wix Data Query Items: https://dev.wix.com/docs/api-reference/business-solutions/cms/data-items/query-data-items
- Get Secret Value: https://dev.wix.com/docs/api-reference/business-management/secrets/get-secret-value

## Validación

- PR #675 integrada en `main`: squash commit `910ad3faa6e543c23e81b2902726d4d8cd43087f`.
- HEAD de PR validado: `7073d3de` (SHA corto documentado en el PR).
- Layer 1: 29 suites / 390 tests PASS.
- Layer 2: 16 suites / 250 tests PASS.
- Suite offline completa: 89 suites / 804 tests PASS.
- Wix eCommerce Cart, Transactions y TPV SDK: PASS.
- ESLint, npm audit y Gitleaks: PASS.
- Backend quality gates run `46083433335`; secret scanning run `46083433301`.
- No se ejecutaron npm ci/lint/test local en este entorno.
- Wix Local Editor/Preview/Runtime y E2E siguen pendientes; sin escrituras económicas o fiscales reales.


## Reconciliación final — 2026-12-13

Los defectos de propagación descritos en el diagnóstico histórico están corregidos en el HEAD actual:
- `secretAccess.js` propaga errores tipados y no devuelve cadena vacía ante fallo de proveedor.
- `staff.js` propaga errores de Bookings/CRM y valida estructura/paginación; los consumidores de autorización no los convierten en ausencia.
- `dataAccess.getItem` separa argumentos inválidos de ausencia real; `queryReferencedItems` se eliminó por no tener consumidores.
- `events.js::_getEmisorFiscal` propaga el fallo de secreto en lugar de fabricar NIF vacío.
- Los límites financieros usan `parseFiniteNumber` y conversiones exactas a minor units; el adaptador `_readPositiveAmount` se retiró tras migrar sus consumidores.

La cobertura y los commits concretos se consolidan en la auditoría Capa 0 de 2026-12-13. Queda fuera de este cierre la verificación Wix Runtime/Preview y la comprobación de que todos los perfiles funcionales sean service providers en el tenant real; no se infiere esa cobertura a partir de tests offline.
