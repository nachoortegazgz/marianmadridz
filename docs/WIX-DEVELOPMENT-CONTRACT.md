> **Directriz vigente 2026-12-24 — CMS propio:** usar exclusivamente el DAL ordinario, validaciones y hooks de dominio. No implementar ni reintroducir mantenimiento Draft, CRUD administrativo paralelo, scopes temporales ni bypass de hooks. La autorización se apoya en permisos nativos Wix y en el contrato de cada colección. Las restricciones append-only, singleton y AEAT permanecen.

# Contratos técnicos Wix — Marian Madrid

**Tipo:** referencia de plataforma y reglas de integración. **Revisión:** 2026-12-21.
**Ámbito:** Wix Editor clásico, Velo y JavaScript SDK en el sitio Marian Madrid.
**Regla de vigencia:** los enlaces oficiales son la autoridad del proveedor. Verificar de nuevo el artículo y la versión SDK instalada antes de implementar o cambiar una API. **Corte de verificación documental:** 2026-12-21. La versión declarada en `package.json` es evidencia del repositorio, no prueba de compatibilidad Runtime.

## 1. Regla de selección tecnológica

Para extender un sitio Wix, priorizar el JavaScript SDK y las Velo APIs compatibles con el entorno del sitio. Wix indica expresamente que las REST APIs no están destinadas a extender sitios Wix. La transición de Velo al SDK es gradual; cuando el SDK aún no cubre una capacidad Velo, se puede seguir usando Velo junto al SDK. Reservar REST para contextos externos/administrativos cuando el contrato oficial de esa operación lo documente; no usarlo como sustituto por comodidad.

Fuentes oficiales:
- [About Extending Wix Sites](https://dev.wix.com/docs/api-reference/articles/platform-overview/about-wix-site-development)
- [Develop with the SDK](https://dev.wix.com/docs/api-reference/articles/sdk-setup-and-usage/develop-with-the-sdk)
- [Git integration with Wix CLI](https://dev.wix.com/docs/develop-websites-sdk/code-your-site/developer-environments/ides/git-integration/about-git-integration-with-wix-cli)

**Instrucción al agente:** antes de escribir una llamada:
1. Identificar si el código se ejecuta en frontend de sitio, backend Velo, extensión Wix App o servicio externo.
2. Buscar el módulo SDK/Velo compatible con ese contexto.
3. Verificar el paquete y versión realmente instalados en el repositorio.
4. Abrir la documentación oficial del método concreto y revisar parámetros, retorno, errores, permisos y contexto de identidad.
5. Añadir prueba contractual y manejo de errores.
6. Usar REST solo cuando el contrato oficial y el contexto de ejecución lo justifiquen; no sustituir una API de sitio por REST por comodidad.

No copiar firmas desde blogs, respuestas IA, ejemplos parciales ni versiones anteriores.

## 2. Identidad, autorización y elevación

- La identidad que llama y los permisos requeridos dependen del contexto de ejecución y del método SDK. No asumir que frontend, miembro, colaborador, app y API key son identidades intercambiables.
- La elevación de permisos es una capacidad explícita del SDK para operaciones restringidas; no es una autorización genérica ni sustituye una política de acceso del negocio.
- El backend debe validar autorización de negocio antes de mutar datos o ejecutar operaciones privilegiadas. La UI puede ocultar o mostrar controles, pero nunca constituye el control de acceso.
- En el código actual inspeccionado, `src/backend/reservas.web.js` importa `webMethod` y `Permissions` desde `wix-web-module`. `package.json` declara `@wix/sdk` y módulos de dominio, pero no declara `@wix/web-methods`. Por tanto, no documentar `@wix/web-methods` como dependencia instalada ni cambiar imports por analogía. Antes de crear o migrar un WebMethod, verificar la API oficial aplicable a Wix Editor clásico, la versión disponible y el paquete realmente declarado; si se propone migración, añadir dependencia explícita y prueba de compatibilidad en un cambio separado.
- `Permissions.Anyone`, `Permissions.Admin` y `Permissions.SiteMember` son permisos de exposición del WebMethod, no autorización de negocio. La referencia SDK `webMethod()` define los permisos y debe leerse junto con la documentación de Web Modules aplicable al entorno. Las páginas oficiales consultadas no son completamente uniformes al describir el alcance de `Admin`: la referencia SDK lo describe como site admins, mientras que la guía de Web Modules describe site owners y collaborators. No resolver esa diferencia por inferencia: probar el comportamiento en Wix Runtime para la identidad y contexto concretos.
- No asumir que `Permissions.SiteMember` incluye colaboradores del sitio: la referencia define Site Member como miembros del sitio. Wix indica que un colaborador puede actuar como Wix user en dashboard/editor y aparecer como Member cuando navega el sitio. La identidad depende del contexto de ejecución; documentar y probar el contexto real antes de aceptar o rechazarla.
- Para cada WebMethod documentar: permiso de plataforma, identidad admitida, guard backend, recurso/acción permitidos, rechazo esperado y test negativo.
- No concluir que `Permissions.Anyone` es seguro por sí solo; solo puede existir si el contrato del método incorpora un guard backend comprobado y pruebas de acceso no autorizado.
- No usar un campo CMS, rol visual o valor enviado por HTML como prueba de identidad.

Fuentes oficiales:
- [webMethod()](https://dev.wix.com/docs/sdk/core-modules/web-methods/web-method)
- [Web Methods API introduction](https://dev.wix.com/docs/sdk/core-modules/web-methods/introduction)
- [About Web Modules — permisos y contexto Wix Editor](https://dev.wix.com/docs/develop-websites-sdk/code-your-site/build-a-custom-backend/web-modules/about-web-modules)
- [About Wix APIs — SDK y rutas de desarrollo](https://dev.wix.com/docs/overview/platform-overview/about-wix-apis)
- [Develop with the SDK](https://dev.wix.com/docs/api-reference/articles/sdk-setup-and-usage/develop-with-the-sdk)
- [Wix identities](https://dev.wix.com/docs/overview/auth-permissions/identities)
- [Permission elevation](https://dev.wix.com/docs/overview/auth-permissions/elevation)

## 3. Wix CMS y permisos

- Separar colecciones propias (NATIVE) de colecciones administradas por Wix Apps. No cambiar esquema o datos de Wix Apps desde lógica propia sin contrato explícito.
- Antes de usar una colección: consultar su definición física live, permisos, hooks, índices, referencias, revisión y entorno. El snapshot [ESQUEMA_CMS](ESQUEMA_CMS.md) es histórico y no sustituye esa lectura.
- Las reglas de acceso de colección y permisos especiales son controles distintos. La documentación oficial de Wix Data Permissions describe permisos por acción a nivel colección y permisos especiales para usuarios/roles concretos.
- Para comprobar permisos, distinguir configuración de colección de permisos efectivos del usuario actual. Una lectura de configuración no prueba por sí sola el acceso efectivo en Runtime.
- Todas las escrituras propias deben pasar por el writer/DAL canónico y hooks aplicables. No eludirlos mediante llamada directa a otra API.
- No asumir transacciones multi-documento. Diseñar idempotencia, locks, outbox, compensación y read-back según el flujo.
- Ledgers, movimientos contabilizados y cierres finalizados no se borran ni reescriben; rectificar mediante nuevos registros relacionados, conforme al contrato de dominio.

Fuentes oficiales:
- [Wix Data Permissions — introduction](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/introduction)
- [Get My Permissions](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/get-my-permissions)
- [Update Permissions](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/update-permissions)

## 4. Wix Apps: autoridad de dominio

Bookings, Stores/Catalog, eCommerce/Orders, Payments, Members e Invoices son dominios gobernados por sus respectivas apps y APIs. Antes de diseñar persistencia propia:
1. Identificar la app y versión/API realmente instalada.
2. Localizar la entidad nativa y método oficial que representa la operación.
3. Determinar qué dato se conserva en Wix App y qué correlación/proyección propia necesita el negocio.
4. No duplicar reservas, pedidos, pagos, catálogo o inventario en colecciones propias.
5. Si se requiere un proceso multi-sistema, modelar saga, idempotencia, compensación y reconciliación; no asumir transacción distribuida.

### Reservas simples y duales

- Wix Bookings es la autoridad de disponibilidad y reservas nativas.
- Las dos fases de un servicio dual deben representarse con operaciones de Bookings conforme al contrato V2 disponible en el tenant; el GAP es una regla de coordinación propia, no una razón para inventar un tipo de servicio nativo.
- Para servicios appointment, consultar disponibilidad con [List Availability Time Slots V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/time-slots/time-slots-v2/list-availability-time-slots?apiView=SDK); el método solo cubre appointment-based services y puede devolver slots bookable y unbookable. Evaluar la disponibilidad real y restricciones de booking policy antes de ofrecer un slot.
- Obtener detalle del slot con [Get Availability Time Slot V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/time-slots/time-slots-v2/get-availability-time-slot?apiView=SDK) cuando el flujo necesite validar recursos y capacidad del slot seleccionado.
- Crear cada fase mediante [Create Booking V2](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking?apiView=SDK), con el slot correcto en `booking.bookedEntity.slot` y los datos requeridos de participantes/servicio.
- Importante: `createBooking` crea por defecto `status=CREATED`, que no aparece en Booking Calendar. Solo identidades con permiso `Manage Bookings` pueden establecer `status=CONFIRMED`. No interpretar creación como confirmación.
- Si se especifica `resource`, Wix realiza comprobación de disponibilidad durante la creación; si se omite, la asignación y validación se difieren a la confirmación. Elegir explícitamente el comportamiento y probar su concurrencia.
- El estado de pago de la reserva se crea como `UNDEFINED`; no confiar en un `paymentStatus` suministrado. En checkout Wix eCommerce el estado se sincroniza desde el pedido; en checkout personalizado se debe seguir el método oficial de confirmación/declinación aplicable.
- `participantNotification.notifyParticipants=true` puede enviar un mensaje inmediatamente. Mantener notificaciones desactivadas en pruebas salvo autorización y guardas demostradas.
- Definir estados, claves de idempotencia, correlación entre fases, compensación ante fallo parcial, reprogramación concurrente y reconciliación.
- No declarar reserva completa hasta leer de vuelta ambas fases y validar la ventana GAP y la consistencia de sus referencias.

Las firmas y tipos completos se verifican contra el SDK instalado y la documentación enlazada antes de codificar; estos enlaces no sustituyen esa verificación.

### TPV, pagos y caja

- El frontend HTML presenta y envía comandos; el backend decide autorización, valida importes/estados y persiste.
- Mantener separado el registro de venta, cobro, movimiento de caja, devolución, cierre y asiento.
- Usar unidades menores enteras para importes; definir moneda y reglas de redondeo en el contrato de cada operación.
- No guardar PAN, CVV ni secretos de pago. Usar tokens/referencias del PSP y métodos oficiales.
- No declarar un pago capturado por la creación de una venta o por una respuesta de UI: verificar estado del proveedor y read-back.
- Cierre Z manual y append-only conforme al [contrato TPV](TPV-UNIFIED-FLOW.md).

## 5. HTML Components y mensajería

Para cada puente HTML:
- Definir un esquema versionado de mensajes request/response, nombres de operación y tipos de payload.
- Validar `event.origin` contra allowlist exacta, `event.source` esperado, nonce de sesión, correlación y versión de protocolo.
- Validar payload en backend; el HTML no puede decidir permisos ni modificar directamente CMS.
- Rechazar mensajes inesperados con error estructurado; no ejecutar comandos desconocidos.
- Evitar secretos, PII y datos de tarjeta en mensajes, consola o almacenamiento local.
- Probar origen válido, origen no permitido, nonce incorrecto, replay, mensaje malformado, timeout y respuesta fuera de orden.

La allowlist y el origen deben derivarse del despliegue/Preview real; no usar comodines ni inventar dominios.

## 6. Preview, Test Site y publicación

No confundir:
- **Editor Preview:** modo de previsualización del editor; su identidad y almacenamiento dependen del modo configurado.
- **Test Site:** revisión de pruebas de Wix; no asumir aislamiento de CMS respecto a Published.
- **Published:** versión publicada que recibe tráfico y puede ejecutar efectos programados según las reglas Wix.

Antes de cualquier test:
1. Confirmar con Wix el estado del sitio y la disponibilidad real del modo.
2. Identificar qué base CMS, colecciones de apps, jobs, automatizaciones y proveedores afecta el destino.
3. Comprobar identidad real de sesión y rol; no inferirlo de la URL.
4. Mantener el procedimiento permitido por [QA-TESTING-POLICY](QA-TESTING-POLICY.md). La política vigente de este proyecto restringe los workflows documentados a read-only salvo autorización específica para el procedimiento de escritura aplicable.
5. No ejecutar cargos, notificaciones, jobs, escritores externos ni borrados por el mero hecho de estar en Preview/Test Site.

No declarar Sandbox aislado por la presencia de `?rc=test-site`. No usar Wix CLI Preview si la política del proyecto lo prohíbe.

## 7. Contrato de cambio Wix

Antes de integrar un cambio que toque Wix, registrar:

| Elemento | Evidencia exigida |
|---|---|
| Contexto | Editor Classic, Velo, frontend/backend, Preview/Test Site/Published |
| SDK | Paquete y versión del lockfile |
| API | URL oficial, método y fecha de consulta |
| Identidad | Tipo de identidad y claims observados; sin tokens |
| Permiso | Permiso de plataforma y guard de negocio |
| Datos | Colección/app propietaria, esquema live y permisos |
| Efectos | CMS, Bookings, Payments, email, jobs, Graph, AEAT |
| Consistencia | Idempotencia, concurrencia, compensación y reconciliación |
| Pruebas | Unitarias/contrato/CI/Runtime/E2E |
| Read-back | Evidencia correlacionada desde el sistema propietario |
| Reversión | Acción compensatoria y límite de irreversibilidad |

Si falta un elemento crítico, etiquetar BLOCKED/NOT RUN y explicar el dato que falta. No rellenar huecos con supuestos.

## 8. Fuentes oficiales de referencia

- [About Extending Wix Sites](https://dev.wix.com/docs/api-reference/articles/platform-overview/about-wix-site-development)
- [Develop with the SDK](https://dev.wix.com/docs/api-reference/articles/sdk-setup-and-usage/develop-with-the-sdk)
- [webMethod()](https://dev.wix.com/docs/sdk/core-modules/web-methods/web-method)
- [Bookings V2 — List Availability Time Slots](https://dev.wix.com/docs/api-reference/business-solutions/bookings/time-slots/time-slots-v2/list-availability-time-slots?apiView=SDK)
- [Bookings V2 — Create Booking](https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/create-booking?apiView=SDK)
- [Identities](https://dev.wix.com/docs/overview/auth-permissions/identities)
- [Permission elevation](https://dev.wix.com/docs/overview/auth-permissions/elevation)
- [Wix Data Permissions](https://dev.wix.com/docs/api-reference/business-solutions/cms/collection-management/data-permissions/introduction)
- [Wix CLI Git integration](https://dev.wix.com/docs/develop-websites-sdk/code-your-site/developer-environments/ides/git-integration/about-git-integration-with-wix-cli)

**Límite:** los enlaces anteriores acreditan principios generales. No sustituyen la consulta del método SDK V2, versión de paquete, esquema live, identidad o permiso concreto usado por cada implementación.


## Addendum — Data Hooks, identidades y mantenimiento CMS (2026-12-21)

- Wix Data Hooks se ejecutan en servidor. La API SDK `@wix/data` Items documenta que `items.insert()` y `items.remove()` disparan los hooks definidos. El DAL actual importa `items` desde `@wix/data` y usa `auth.elevate(items.insert/update/remove)` sin pasar una opción `suppressHooks`; por tanto, el análisis de mantenimiento debe incluir los hooks `data.js` como parte de la ruta.
- La API Velo `wix-data` documenta `WixDataOptions.suppressHooks=true` para omitir hooks en una operación backend. No extrapolar ese parámetro a la API SDK `@wix/data` sin verificar el schema exacto de la opción del método instalado; tampoco añadirlo como atajo para evitar las validaciones del proyecto.
- El contexto documentado de hooks incluye identidad/contexto de ejecución; el mismo colaborador puede actuar como Wix user en Dashboard/Editor y como Member al navegar el sitio. No inferir identidad por correo, contactId o rol visual.
- `Permissions.Anyone` es un permiso de transporte del WebMethod. Para operaciones sensibles, mantener guardas de negocio en servidor y elevar únicamente la llamada de plataforma estrictamente necesaria.
- Una variable de módulo, `Map` o `Set` en memoria no acredita coordinación distribuida ni persistencia entre instancias Runtime. Si un hook depende de una concesión temporal de ese tipo, exigir prueba Runtime de la llamada y de concurrencia; si no se acredita, sustituirla por un mecanismo soportado y durable.
- El estado Draft/Published del sitio no debe inferirse de una bandera interna de negocio. Un flag de mantenimiento es un gate adicional; el procedimiento de publicación debe demostrar que queda desactivado y que las operaciones de mantenimiento fallan cerradas en el sitio publicado.

Fuentes oficiales:
- [About Data Hooks (Velo)](https://dev.wix.com/docs/develop-websites/articles/databases/wix-data/hooks/about-data-hooks)
- [About Data Hooks (SDK)](https://dev.wix.com/docs/develop-websites-sdk/code-your-site/work-with-data/data-api/about-data-hooks)
- [@wix/data — items.remove](https://dev.wix.com/docs/sdk/data-items-sdk/data/items/remove)
- [Velo wix-data — Working with the Data API](https://dev.wix.com/docs/develop-websites/articles/databases/wix-data/data-api/working-with-the-data-api)
- [Wix Data Hooks — Introduction](https://dev.wix.com/docs/velo/events-service-plugins/data/hooks/wix-data-hooks/before-insert)
- [Identities](https://dev.wix.com/docs/overview/auth-permissions/identities)
- [Elevation](https://dev.wix.com/docs/overview/auth-permissions/elevation)
- [About Web Modules](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/web-modules/about-web-modules)


## Addendum — roles de miembro Wix en backend (2026-12-23)

- Wix Security Best Practices recomienda validar roles personalizados en servidor con `wix-members-backend.currentMember.getRoles()`; la respuesta contiene `title`. Fuente oficial: https://dev.wix.com/docs/velo/apis/wix-members-backend/current-member/get-roles y https://dev.wix.com/docs/develop-websites/articles/best-practices/security-best-practices
- `@wix/members` SDK V2 proporciona identidad del miembro, pero no publica un equivalente backend para leer sus roles personalizados. `@wix/site-members.getRoles()` es frontend y no es una frontera de autorización. Wix marca `wix-members-backend` como API con una versión nueva disponible, pero declara expresamente que el uso existente continúa funcionando; no está retirada.
- Para TPV MEMBER, backend compara el subject ID del token activo con el miembro actual. `currentMember.getRoles()` autoriza STAFF por ID Wix `a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc`, propietario por título exacto `ROL MIEMBROS PROPIETARIO` y Admin de sistema como manager. No acepta claims del navegador.
- Para TPV USER, `currentMember.getRoles()` no se usa: se requiere el desarrollador allowlisted para el Site ID exacto o un Bookings Staff `CONNECTED` con `wixUserId` exacto, `resourceId` y rol website configurado. Bookings Staff no es atribución opcional en esta rama; es el vínculo de autorización del USER colaborador.
- La ACL nativa de página Wix no protege WebMethods. `Permissions.Anyone` es transporte; cada WebMethod TPV ejecuta `requireTpvStaffCollaboratorAccess()` o el guard manager correspondiente. La UI consume capacidades server-derived solo para presentación.


## Addendum — Bookings V2 F1/F2 indivisibles (2026-12-23)

- Wix Bookings Validation service plugin y Booking Policy service plugin aparecen como **N/A** para Wix Studio y Wix Editor; el sitio Marian Madrid es Wix Editor clásico. Fuente: https://dev.wix.com/docs/backend-extensions/service-plugins/available-service-plugins
- La política Wix dedicada `bac104b4-3723-4217-a2ef-e6a9d3fe500e` está asignada a las 24 F1 y 24 F2. Desactiva reprogramación nativa individual y conserva cancelación 24h, early booking 15 días y late booking 8h. Read-back de las 48 asignaciones: PASS.
- Read-back Wix LIVE 2027-01-02: las 24 F2 quedan `hidden=true`, `payment.options.online=false`, `payment.rateType=NO_FEE` y CMS `clientHidden=true`; F1 sigue visible y online-bookable. Wix devuelve `onlineBooking.enabled=true` también para F2; no se usa ese flag como barrera de exposición. `hidden=true` los oculta de páginas/widgets de Bookings y los métodos públicos backend rechazan `clientHidden`; el Writer V2 custom debe seguir creando F2 desde backend. La creación F2, cancelación de pareja y reprogramación dual siguen pendientes de Runtime.
- El Writer V2 `rescheduleBooking` admite `flowControlSettings.ignoreReschedulePolicy=true`, que también omite proveedores externos de validación. En Wix Editor no existe ese plugin; el código custom lo usa solo tras validar la ventana de 24h y reconsultar el slot exacto. No usar `skipAvailabilityValidation`. Fuente: https://dev.wix.com/docs/api-reference/business-solutions/bookings/bookings/bookings-writer-v2/reschedule-booking
- La cancelación nativa permanece permitida; el handler de evento cancela también la fase hermana. Runtime E2E de ambas fases sigue siendo requisito antes de publicar.
