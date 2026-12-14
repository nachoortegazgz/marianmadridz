# Preflight Wix READ-ONLY — E3.3 — 2026-12-14

## Alcance y método

Sitio consultado: **Marian Madrid Peluquería y Estética**  
Site ID: 188bed94-177c-4bc9-a9f0-35080d874f3e  
Editor: Wix Classic Editor · Velo habilitado · plan Premium.  
Estado comunicado por Wix: **Draft / no publicado**.

La inspección se ejecutó exclusivamente mediante métodos GET/POST de lectura de Wix:
- Ricos Site Context: lista de páginas estáticas y dinámicas.
- Secrets Vault: lista de metadatos de secretos (nombre/metadata); **no** se llamó a Get Secret Value.
- Wix Data: lista de colecciones; no se consultaron ítems ni datos de clientes.

No se editaron páginas, colecciones, permisos, secretos, automatizaciones ni código. No se publicó el sitio.

## Páginas y rutas que Wix devuelve

### Estáticas (9)

| Título Wix | Ruta |
|---|---|
| BLOG | /blog |
| CATALOGO | /reserva-online |
| INICIO | /inicio |
| MUY PRONTO | /muy-pronto |
| PROMOCIONES | /promociones |
| Privacidad y Cookies | /politica-privacidad-texto |
| Página del carrito | /cart-page |
| TPV | /tpv |
| ZONA MARIAN | /zona-marian |

### Dinámicas (2)

| Título Wix | Ruta | Genera páginas de elemento |
|---|---|---|
| Calendario de reservas 2 | /booking-calendar | Sí |
| Pagina de servicio 2 | /service-page | Sí |

Ambas respuestas de Site Context indican published=false. Las rutas se inventariaron desde el Editor, no se verificó su disponibilidad pública.

### Lightboxes

La API pública consultada de Site Context devuelve páginas estáticas y dinámicas, pero no ofrece un inventario de Lightboxes. Por tanto, **no se certifica el inventario real de Lightboxes del Editor**.

El código del repositorio contiene una llamada a openLightbox("ConfirmacionReserva") desde src/pages/Calendario de reservas 2.q39h6.js. Es una referencia de código, no una confirmación API de que el Lightbox siga creado/activo en el Editor. El módulo src/pages/ConfirmacionReserva.q5vps.js también admite contexto fuera de Lightbox mediante query.

## Secretos visibles en Wix Secrets Manager

El método de listado no devuelve valores secretos. Se enumeran aquí **solo nombres**:

- ADMIN_EMAILS
- BOOKING_AUTH_SECRET
- BOOKINGS_API_TOKEN
- CAJERO_EMAILS
- CLI_API_KEY
- FISCAL_NIF_EMISOR
- M365_POWER_AUTOMATE_ENDPOINT
- MM_GRAPH_CLIENT_ID
- MM_GRAPH_CLIENT_SECRET
- MM_GRAPH_DRIVE_ID
- MM_GRAPH_FOLDER_PATH
- MM_GRAPH_SITE_ID
- MM_GRAPH_TENANT_ID
- POWER_AUTOMATE_TOKEN
- SECRET_AUTH_JWT_KEY
- SECRET_FISCALKEY
- SENDGRID_API_KEY
- STORAGE_STATE_B64
- TOKEN_GRANOFINO_GITHUB
- TOTAL_TOKEN

**Resultado Graph:** los cinco secretos de conexión Graph requeridos (TENANT_ID, CLIENT_ID, CLIENT_SECRET, SITE_ID, DRIVE_ID) aparecen por nombre. MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY **no aparece**; mantenerlo ausente/desactivado. MM_GRAPH_FOLDER_PATH aparece como secreto heredado, pero no debe sustituir el enrutamiento canónico explícito del código.

No se recuperó, imprimió ni copió ningún valor de estos secretos. Los nombres de secretos de GitHub Actions son un almacén distinto y no aparecen en este listado Wix.

## Colecciones CMS visibles (45)

Los resultados incluyen tanto colecciones nativas como colecciones de aplicaciones Wix:

1. AeatFiscalLedger
2. AeatFiscalOutbox
3. Blog/Categories
4. Blog/Posts
5. Blog/Tags
6. Bookings/Schedule
7. Bookings/Services
8. Bookings/Staff
9. CajaActual
10. CampaignManager/campaigns
11. CampaignManager/userConfig
12. CitasF2
13. ComplementosCatalogo
14. ConfigRegistroJornada
15. ControlOperativo
16. eCommerce/Orders
17. Forms/subscribers03
18. HistoricoCierresZ
19. LibroAsientosContablesDetalle
20. Locations/Locations
21. MapaStaff
22. Marketing/Coupons
23. Members/Badges
24. Members/FullData
25. Members/PrivateMembersData
26. Members/PublicData
27. MovimientosCaja
28. RawSourceOutbox
29. RegistroIntegracion
30. RegistrosHorariosStaff
31. ServiciosCatalogo
32. StoreCatalog/Brands
33. StoreCatalog/Categories
34. StoreCatalog/Info sections
35. StoreCatalog/Inventory
36. StoreCatalog/Product options & modifiers
37. StoreCatalog/Products
38. StoreCatalog/Ribbons
39. StoreCatalog/Variants
40. Stores/Collections
41. Stores/InventoryItems
42. Stores/Orders
43. Stores/Products
44. Stores/Variants
45. TransaccionesTPV

La presencia de una colección no acredita permisos efectivos, contenido, integridad, uso activo ni sincronización con el código. No se leyeron registros.

## Elemento administrativo

La fuente src/pages/ZONA MARIAN.gn7mx.js confirma el selector Velo $w("#htmlAdmin") como fallback del widget administrativo principal. El ID real a verificar en Wix Editor es **#htmlAdmin**, no inferirlo del nombre de fichero #htmlAdmin.txt.

## Limitaciones y siguiente paso del operador

1. Confirmar visualmente en Wix Editor los Lightboxes existentes y si ConfirmacionReserva sigue creado. El API público consultado no permite certificarlo.
2. Verificar los nombres de secretos de GitHub Actions en el repositorio, separados de Wix Secrets Manager, sin imprimir sus valores.
3. Revisar ACL de colecciones y automatizaciones por separado. Esta inspección no las valida.
4. Mantener el sitio en Draft y todas las escrituras/entregas externas deshabilitadas.

**Resultado:** preflight de inventario READ-ONLY completado; no equivale a aprobación de despliegue. RELEASE: NO-GO.
