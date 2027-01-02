# HTMLAdmin — mapa de datos y arquitectura de Business Coach

**Estado:** auditoría de diseño basada en código versionado; no implementa ni habilita lecturas Runtime.  
**Baseline inspeccionado:** `main@1b1743e2f9e8508bab3d16029e87a0c2f42f0ecd` (2026-12-28).  
**Widget:** `#htmlAdmin` / `#htmlAdministracion`; fuente HTML `#htmlAdmin.txt`; controlador Velo `src/pages/ZONA MARIAN.gn7mx.js`.

## 1. Objetivo funcional

Convertir HTMLAdmin en **Marian Madrid Business Coach & Intelligence**: un centro de dirección empresarial que transforma datos comerciales, operativos y económicos verificables en explicaciones didácticas, oportunidades y acciones medibles para mejorar facturación, rentabilidad, productividad, fidelización y crecimiento sostenible.

No será un panel de gráficas sin contexto. Cada bloque seguirá el ciclo:

**Dato → calidad y cobertura → interpretación → diagnóstico → lección → oportunidad → acción propuesta → medición posterior.**

El sistema debe enseñar a Marian a dirigir mejor el negocio, no sustituir su criterio. Toda recomendación debe explicar qué dato la sustenta, qué limitaciones tiene y qué resultado permitiría comprobarla.

## 2. Estado actual verificado en código

- `#htmlAdmin.txt` contiene cuatro secciones operativas: Caja, modal Cierre Z, Resumen fiscal y Capa externa/Registro de integración. No contiene todavía bloques de inteligencia comercial, clientes, productividad ni plan de crecimiento.
- `src/pages/ZONA MARIAN.gn7mx.js` localiza `#htmlAdministracion` y usa `#htmlAdmin` como fallback; autentica miembro, comprueba `checkStaffCollaboratorAccess` y exige `isMarianManager === true` antes de crear el bridge.
- El bridge actual expone acciones de caja, cierre Z, exportación Z, resumen/libro fiscal y registro externo. No expone un contrato de Business Coach.
- `src/backend/tpv/tpvVentas.web.js` persiste intenciones comerciales en `TransaccionesTPV`, distingue `PENDING_PAYMENT` y `CONFIRMADA`, conserva `totalVentaMinor`, `lineas`, `customerContactId`, `paymentSelection` y el estado de conciliación. La venta solo se considera completada cuando el pago queda confirmado, el ledger está persistido y la reconciliación se ha despejado.
- `src/backend/tpv/tpvRepository.js` implementa `queryTpvRecords`: las ventas se leen de `TransaccionesTPV`; los eventos físicos de TPV se leen de `MovimientosCaja` y se validan mediante el envelope del ledger. No se debe consultar directamente la proyección `CajaActual` como fuente de ventas históricas.
- `src/backend/reservas.web.js` y `src/backend/booking/bookingCore.js` usan Wix Bookings Reader V2 (`extendedBookings.queryExtendedBookings`) para consultas acotadas de reservas. La implementación actual no es un servicio de reporting global del negocio.
- `ServiciosCatalogo` contiene campos versionados para precio, duración, fases y coste base; la semántica y calidad de `precioCosteBase` y `margin` deben validarse antes de presentar márgenes como reales.
- `tpvCatalogo.web.js` consulta servicios de Wix Bookings y productos de Wix Stores Catalog V3. Su interfaz pública no constituye por sí misma un contrato de reporting de negocio.
- `fiscalAggregator.web.js` es un módulo de reporting fiscal. No se reutilizará como motor de P&L, margen comercial o rentabilidad del coach.

## 3. Mapa de fuentes y autoridad

| Dominio | Fuente de autoridad | Evidencia en código/esquema | Uso permitido en el Coach | Límite actual |
|---|---|---|---|---|
| Ventas TPV | `TransaccionesTPV` y lector canónico `queryTpvRecords(TPV_COLLECTIONS.VENTAS)` | `tpvVentas.web.js`, `tpvRepository.js`, `internalConfig.js` | Ventas confirmadas, número de tickets, ticket medio y tendencia TPV | Cobertura TPV presencial; no equivale automáticamente a toda la facturación de Bookings online |
| Cobros TPV | `MovimientosCaja` mediante `queryTpvRecords` y ledger validado | `tpvRepository.js` | Conciliar pagos y devoluciones con ventas; evitar duplicidades | No sumar ventas y cobros como si fueran dos ingresos |
| Devoluciones TPV | Evento lógico `TPV_LOGICAL_REEMBOLSOS`, almacenado en el ledger físico | `internalConfig.js`, `tpvRepository.js` | Restar reembolsos confirmados del ingreso neto | Debe comprobarse relación, estado e idempotencia antes de agregar |
| Reservas y ocupación | Wix Bookings V2 Reader; `CitasF2` solo como registro auxiliar de fases F2 | `reservas.web.js`, `bookingCore.js`, `ESQUEMA_CMS.md` | Conteo de reservas F1, duración y ocupación, cuando exista lector de reporting específico | No usar `CitasF2` como recuento de clientes/citas: F2 no es una cita comercial adicional |
| Catálogo de servicios | Wix Bookings Services V2 para servicio/precio nativo; `ServiciosCatalogo` para atributos propios | `reservas.web.js`, `tpvCatalogo.web.js`, `internalConfig.js` | Mix de servicios, precio configurado, duración, fases y profesional asociado | Alinear IDs y precio efectivo; no inferir ventas a partir del catálogo |
| Complementos | `ComplementosCatalogo` y líneas persistidas de venta | `ESQUEMA_CMS.md`, preparación TPV | Mix y aceptación de complementos si la línea de venta los identifica | El esquema documentado no contiene coste unitario |
| Productos e inventario | Wix Stores Catalog V3 y Wix eCommerce Orders | `tpvCatalogo.web.js`, `tpvNativeCommerce.js` | Catálogo y ventas de producto cuando el pedido y su línea estén conciliados | No hay contrato acreditado de coste de adquisición/COGS ni reporting integral de stock |
| Clientes | Wix Contacts/Bookings; `customerContactId` en venta TPV y `contactId` en datos nativos de reserva | `tpvVentas.web.js`, `bookingCore.js`, `tpvCatalogo.web.js` | Métricas agregadas y seudonimizadas de recurrencia, solo tras crear lector autorizado | No existe todavía una vista histórica unificada y validada de clientes |
| Profesionales | Wix Bookings Staff Members V2 y `MapaStaff` | `staff.js`, `tpvOperatorContext.js`, `ESQUEMA_CMS.md` | Agrupación agregada por profesional cuando la identidad esté resuelta | No atribuir operaciones si el mapeo es ambiguo/no disponible |
| Horas laborales | `RegistrosHorariosStaff` | `ESQUEMA_CMS.md` | Horas efectivamente trabajadas, una vez validada la cobertura | Snapshot documentado de 0 registros; no asumir que hay datos actuales ni usar agenda como nómina |
| Costes de servicio | `ServiciosCatalogo.precioCosteBase` y `margin` | `ESQUEMA_CMS.md` | Solo simulación/estimación etiquetada hasta validar semántica y actualización | No se acredita coste variable real por servicio |
| Gastos generales | No se identifica una colección normalizada y validada de gastos operativos en el esquema auditado | Inventario `BUSINESS_COLLECTIONS` e `ESQUEMA_CMS.md` | No calcular beneficio neto ni punto muerto todavía | Faltan alquiler, suministros, gestoría, seguros, marketing, etc. |
| Caja y cierres | `CajaActual`, `MovimientosCaja`, `HistoricoCierresZ` | `tpvRepository.js`, `tpvCierres.web.js` | Contexto de liquidez/caja y control de sesión, separado de ventas y beneficio | La caja es una proyección operativa, no una cuenta de resultados |
| Fiscalidad | Módulos fiscales y ledger fiscal separados | `fiscalAggregator.web.js`, `aeatFiscalLedger.js` | Mantener acceso y presentación fiscal en su área operativa independiente | Excluido como fuente del Coach; no modificar AEAT/Veri*Factu |

### Advertencia sobre vigencia CMS

`docs/ESQUEMA_CMS.md` conserva lecturas físicas fechadas y snapshots históricos. Por ejemplo, registra `ServiciosCatalogo` con revisión 204 y 95 items, `TransaccionesTPV` con 0 items y `RegistrosHorariosStaff` con 0 items en el corte documentado. Esos recuentos no son una lectura live del tenant a este baseline y no se utilizarán como estado actual. Antes de activar cada indicador se debe volver a leer el esquema, permisos, datos y cobertura del entorno Wix concreto. No se debe inferir la naturaleza PRUEBA/real por fecha o heurística.

## 4. Indicadores: fórmulas, disponibilidad y restricciones

| Indicador | Definición propuesta | Estado de preparación |
|---|---|---|
| Facturación TPV bruta | Suma de `totalVentaMinor` de ventas `CONFIRMADA`, con pagos y ledger conciliados, dividida entre 100 | Fuente identificada; requiere lector de reporting y prueba de cobertura |
| Devoluciones TPV | Suma de importes de reembolsos confirmados y conciliados, en unidades menores | Fuente identificada; falta fijar contrato exacto de relación y estado |
| Ingreso neto TPV | Ventas TPV confirmadas menos devoluciones TPV confirmadas, sin sumar movimientos de cobro por segunda vez | Derivable tras contrato de conciliación |
| Número de tickets | Recuento de ventas TPV confirmadas y únicas | Derivable tras idempotencia y filtros de calidad |
| Ticket medio TPV | Ventas TPV brutas confirmadas / número de tickets confirmados | Derivable; mostrar por separado del ingreso neto tras devoluciones |
| Tendencia | Comparación de periodos equivalentes, misma zona horaria Europe/Madrid y misma cobertura | Derivable cuando existan ventanas completas |
| Mix de servicios/productos | Agregación de líneas de venta confirmadas por identificador y tipo de línea | Pendiente validar DTO histórico de `lineas` y correspondencia catálogo |
| Ocupación de agenda | Minutos reservados F1 válidos / minutos de capacidad ofertada en el mismo periodo | Bloqueado hasta definir capacidad ofertada y lector Bookings V2 completo |
| Cancelación/no-show | Reservas canceladas/no presentadas / reservas válidas del periodo, con estados nativos conciliados | Bloqueado hasta mapear estados y política de cancelación |
| Recurrencia | Clientes con más de una visita completada / clientes identificables con visitas completadas | Bloqueado hasta lector histórico unificado y deduplicación de identidad |
| Retención/cohortes | Clientes de una cohorte que vuelven en la ventana definida / cohorte inicial elegible | Bloqueado; definir ventana y tratamiento de privacidad |
| Margen de contribución | Ingreso neto del servicio menos costes variables atribuibles | Bloqueado hasta validar coste de producto/consumible y tiempo/coste profesional |
| Rentabilidad por hora | Margen de contribución / horas de capacidad consumidas o trabajadas, definiendo denominador | Bloqueado; no sustituir horas trabajadas por duración teórica sin etiquetarlo |
| Punto muerto | Costes fijos del periodo / margen de contribución porcentual | No calculable: falta registro validado de gastos y costes variables |
| ROI de marketing / CAC | Coste atribuible de campaña / nuevos clientes atribuibles; retorno sobre margen incremental | No calculable: falta origen de lead/campaña y coste de adquisición |
| Valor de vida del cliente | Margen acumulado o estimado del cliente durante una ventana explícita | No calculable de forma fiable hasta validar recurrencia y costes |

**Reglas matemáticas:** almacenar/calcular dinero en unidades menores enteras; convertir a EUR solo en el borde de presentación. No redondear antes de agregar. Comparar ventanas equivalentes y exponer denominador, número de registros incluidos, registros excluidos, fecha de corte y cobertura. Si falta denominador o una fuente está incompleta, devolver `NOT_AVAILABLE` y explicar por qué; nunca convertirlo en cero.

## 5. Arquitectura funcional propuesta del widget

### Navegación superior
1. **Coach / Resumen:** diagnóstico ejecutivo, salud de datos, 3 prioridades y oportunidades.
2. **Especialidades:** bloques analíticos independientes con el mismo patrón didáctico.
3. **Plan de acción:** acciones sugeridas, impacto potencial, esfuerzo, responsable, plazo y KPI de seguimiento.
4. **Operaciones:** conservar Caja y Cierre Z actuales.
5. **Fiscal y documentos:** conservar las funciones actuales separadas y sus gates.

### Bloques de especialidad
1. Dirección y visión empresarial.
2. Inteligencia comercial y facturación.
3. Rentabilidad y control económico.
4. Productividad y capacidad.
5. Clientes, fidelización y recurrencia.
6. Catálogo, precios y oportunidades.
7. Marketing y crecimiento.
8. Escuela empresarial y plan de acción.

### Plantilla didáctica obligatoria por bloque
- **Qué muestran los datos:** periodo, valor, variación, fuente y cobertura.
- **Qué significa:** explicación sencilla del indicador y de su contexto.
- **Diagnóstico:** hecho verificado separado de hipótesis.
- **Lección empresarial:** concepto aplicable con ejemplo del negocio.
- **Oportunidad:** hipótesis cuantificada solo si hay base suficiente.
- **Acción recomendada:** paso concreto, impacto esperado, coste/esfuerzo y riesgo.
- **Cómo medir:** KPI, línea base, ventana de evaluación y criterio de éxito.

### Resumen ejecutivo
Mostrar como máximo tres prioridades, ordenadas por impacto económico demostrado, viabilidad y esfuerzo. No generar alertas por variaciones pequeñas sin umbral o relevancia estadística/contextual. Incluir una sección visible de calidad de datos y cobertura.

## 6. Contrato técnico recomendado para la siguiente implementación

- Crear un módulo de solo lectura dedicado, por ejemplo `src/backend/businessCoach.web.js`; no reutilizar ni ampliar los escritores de TPV, reservas, fiscalidad o SharePoint.
- Proteger cada método en servidor con `webMethod(Permissions.SiteMember)` y autorización manager explícita mediante el guard canónico `requireMarianManager`. La ocultación del widget y la autorización del controlador de página no sustituyen el control de cada método backend.
- Usar `queryTpvRecords` como lector canónico para TPV; no duplicar el acceso al ledger físico ni consultar `CajaActual` como histórico comercial.
- Para reservas, añadir un lector de reporting Bookings V2 acotado por periodo, con paginación completa, clasificación de estados, F1 como unidad comercial y exclusión de F2 para evitar doble recuento. No reutilizar consultas de disponibilidad como sustituto del histórico.
- Devolver DTO agregados, sin nombres, emails, teléfonos, direcciones, NIF ni identificadores personales. La vinculación de clientes se resolverá en servidor y solo se expondrán agregados con umbrales de privacidad adecuados.
- Cada respuesta incluirá `asOf`, `period`, `sourceCoverage`, `includedCount`, `excludedCount`, `dataQuality`, `status` y `traceId`.
- Aplicar ventanas temporales máximas, paginación acotada, timeout, rate limit, caché corta invalidable y errores accionables. Si no se completa la paginación, la respuesta no puede presentarse como total.
- No introducir escrituras CMS, modificaciones de reservas, cambios de precio, cobros, notificaciones, automatizaciones, jobs ni envíos externos.
- No conectar datos personales a un proveedor de IA externo en esta fase. El MVP debe empezar con interpretaciones deterministas y plantillas didácticas; cualquier generación externa requerirá revisión de privacidad, minimización y autorización independiente.

## 7. Secuencia de implementación priorizada

### P0 — Integridad y seguridad
1. Confirmar autorización backend de manager en el nuevo módulo.
2. Definir filtros de ventas completadas, pagos conciliados, devoluciones y exclusión de registros PRUEBA según marcadores explícitos.
3. Evitar doble conteo entre venta, pago, movimiento de caja y pedido nativo.
4. Probar paginación, límites, ventanas, errores, ausencia de datos y lectura posterior.

### P1 — MVP útil con datos disponibles
1. Resumen ejecutivo de ventas TPV confirmadas.
2. Tendencia por periodos comparables.
3. Número de tickets y ticket medio.
4. Mix de líneas por servicio/producto cuando el DTO y catálogo estén reconciliados.
5. Lecciones y acciones deterministas con cobertura explícita.

### P2 — Capacidad y clientes
1. Reporting histórico de Bookings V2 con F1/F2 correctamente diferenciados.
2. Ocupación sobre capacidad ofertada verificable.
3. Recurrencia y retención mediante agregados seudonimizados.
4. Segmentación sin exponer PII en el navegador.

### P3 — Beneficio y escalado
1. Validar coste base y consumibles por servicio/producto.
2. Incorporar gastos fijos/variables con origen y aprobación contable.
3. Definir coste laboral y horas productivas reales.
4. Calcular margen, punto muerto, rentabilidad por hora y escenarios de precio.
5. Incorporar atribución de campañas y CAC solo cuando exista trazabilidad.

## 8. Criterios de aceptación

- Ninguna cifra sin fuente, fecha, periodo, unidad, denominador y cobertura.
- Ningún indicador no disponible representado como cero.
- Ventas pendientes, parcialmente pagadas, canceladas o sin conciliación excluidas del ingreso confirmado y mostradas en calidad de datos.
- Devoluciones no duplicadas ni mezcladas con pagos.
- F1 cuenta como reserva comercial; F2 es auxiliar y nunca se suma como segunda visita.
- El catálogo informa precios y duraciones configurados, no ventas realizadas.
- Margen/beneficio/punto muerto permanecen deshabilitados hasta validar costes.
- El navegador recibe agregados mínimos, nunca datos personales.
- Caja, Cierre Z, fiscalidad y documentos conservan su comportamiento y autorización.
- Tests offline/CI, Runtime Wix, tenant y E2E se informan como niveles distintos. Sin Runtime no declarar aceptación productiva.

## 9. Límites y decisión

Esta auditoría es estática sobre el código del baseline indicado. No se consultó Wix Runtime, CMS LIVE, Bookings LIVE, permisos efectivos ni datos transaccionales del tenant en esta intervención. El estado del CMS descrito en `docs/ESQUEMA_CMS.md` contiene snapshots fechados, no prueba de datos actuales. El endpoint de estado combinado de GitHub para el baseline devolvió una lista de checks vacía; no se interpreta como CI verde.

No se modifica el estado fiscal, AEAT/Veri*Factu, SharePoint, roles, datos CMS, reservas, precios, cobros, notificaciones, automatizaciones ni publicación Wix.

**Decisión:** aprobar esta arquitectura de consulta como base del siguiente lote. Implementar primero el lector de ventas TPV reconciliadas y los indicadores comerciales básicos. Mantener beneficio, retención, ocupación completa y marketing como no disponibles hasta resolver sus fuentes y contratos.


## 10. Dirección visual y experiencia editorial — referencia MSN

**Requisito de producto añadido por el propietario:** la página tendrá una experiencia de portal editorial tipo MSN España: dashboard visual, modular y fácil de leer, que combine inteligencia del negocio con aprendizaje y actualidad profesional. La referencia es el patrón de organización editorial (portada, jerarquía, tarjetas, secciones y feed), no una copia de marca, logotipo, contenidos ni diseño propietario de MSN.

### Estructura de portada

1. **Cabecera fija y limpia:** identidad Marian Madrid, fecha, saludo contextual discreto y navegación principal. No saturar la cabecera con métricas.
2. **Navegación por áreas:** Inicio, Mi negocio, Clientes, Servicios y precios, Equipo y agenda, Marketing, Escuela y Actualidad. Caja/Cierre Z, Fiscal y Documentos permanecen accesibles en Operaciones, separados de la inteligencia.
3. **Bloque principal editorial:** una noticia/idea principal del día o una oportunidad de negocio destacada, con imagen editorial, titular claro, resumen breve, fuente y fecha. Debe quedar identificada como noticia externa, aprendizaje o recomendación propia.
4. **Dashboard de cifras clave:** tarjetas compactas con facturación TPV confirmada, tickets, ticket medio y tendencia, solo cuando el lector comercial esté implementado y la cobertura sea válida. Cada tarjeta explica el indicador al pulsar/abrir detalle; no usar gráficos sin interpretación.
5. **Feed modular:** tarjetas de análisis, lecciones, ideas de mejora, actualidad del sector, marketing, tendencias de belleza, gestión de salón y experiencia de cliente. La portada mezcla bloques cortos con enlaces a vistas completas.
6. **Panel “Aprende en 5 minutos”:** una lección por entrega, lenguaje llano, ejemplo aplicado al salón, error frecuente y una acción para practicar.
7. **Panel “Ideas para probar”:** propuestas priorizadas con objetivo, evidencia, esfuerzo, coste/riesgo, métrica y estado. En primera versión son recomendaciones; no cambian precios, agenda, clientes ni campañas.
8. **Plan de la semana:** máximo tres objetivos medibles, progreso y próximo paso. Las acciones no se ejecutan automáticamente.
9. **Actualidad profesional:** feed de artículos externos de peluquería, estética, cosmética, tendencias, tecnología, marketing, gestión y normativa sectorial. Cada elemento muestra titular, extracto propio breve, medio/autor, fecha de publicación, enlace a fuente y categoría. Priorizar fuentes profesionales, fabricantes y distribuidores con documentación técnica, asociaciones sectoriales, publicaciones reconocidas y fuentes oficiales cuando el tema sea normativo.
10. **Pie de transparencia:** fecha de actualización de los datos internos, fuentes utilizadas, cobertura, última actualización editorial y aviso cuando una sección no tenga datos suficientes.

### Reglas editoriales y didácticas

- Escribir en español claro, frases cortas, jerga explicada y lectura por niveles: titular, resumen, explicación y detalle opcional.
- Cada tarjeta responde a una pregunta útil: “¿Qué ha pasado?”, “¿Por qué importa al salón?”, “¿Qué puedo aprender?” y “¿Qué puedo hacer?”.
- Separar visualmente **dato del negocio**, **noticia externa**, **lección**, **hipótesis** y **recomendación**. Nunca presentar una hipótesis como hecho.
- Los artículos externos se resumen sin copiar texto protegido; se conserva enlace y atribución al medio original. No publicar contenido sin fuente, fecha y URL verificable.
- No usar titulares alarmistas, contadores vacíos, rankings sin metodología ni recomendaciones genéricas de IA.
- La actualidad se ordena por relevancia para un salón de peluquería y estética, calidad de fuente y fecha; no solo por popularidad.
- Para noticias regulatorias o fiscales, enlazar primero a BOE/AEAT u organismo competente y mantener el contenido fuera de la operativa fiscal del widget.
- No utilizar datos personales de clientes o empleados para personalizar el feed. La personalización inicial se basa en secciones elegidas y datos agregados.
- La primera versión no requiere IA generativa externa: el contenido didáctico puede ser editorial y las recomendaciones comerciales deterministas. Un editor humano valida los artículos y las propuestas antes de destacarlos.

### Sistema visual y responsive

- Diseño editorial de alta legibilidad: fondo neutro, tipografía sans-serif clara, jerarquía fuerte de titulares, espacios generosos y tarjetas con bordes sutiles.
- Portada en cuadrícula responsive: escritorio con columna principal y columna secundaria; tablet con dos columnas; móvil en una columna, con tarjetas apiladas y navegación simplificada.
- Imágenes solo cuando aporten contexto; evitar imágenes de stock repetitivas o decorativas. Las tarjetas de noticia deben incluir imagen relacionada y fuente.
- Gráficos sencillos, con unidades y periodos visibles, leyenda clara y una frase de interpretación. Evitar dashboards densos.
- Mantener contraste accesible, navegación por teclado, estados de foco, controles táctiles cómodos, etiquetas legibles y no depender solo del color.
- La portada debe priorizar contenido; las funciones de caja/cierre/fiscal no se rediseñan ni se ocultan dentro de tarjetas editoriales.

### Contrato del feed de actualidad

Cada artículo debe tener como mínimo: `articleId`, `title`, `summary`, `publisher`, `author` (si existe), `publishedAt`, `canonicalUrl`, `category`, `imageUrl` (opcional), `sourceType` y `editorialStatus`.

- Los contenidos editoriales propios o destacados requieren estado aprobado por revisión humana. Los titulares RSS de organismos oficiales pueden mostrarse únicamente como `SOURCE_FEED`, con atribución y enlace original, sin presentarlos como análisis editorial.
- Deduplicar por URL canónica y similitud de título; conservar fecha original de publicación.
- No inferir actualidad a partir de la fecha de importación.
- Los enlaces externos se abren en contexto seguro y muestran claramente el medio de origen.
- El feed no debe requerir scraping no autorizado. Preferir API/RSS oficial o incorporación editorial manual, respetando términos, atribución, licencias y derechos de imagen.
- Si no hay una integración de noticias autorizada y mantenible, comenzar con una selección editorial manual. No crear automatizaciones, jobs ni escritores externos en esta fase.

### Criterios adicionales de aceptación visual

- En una primera pantalla se entiende qué está pasando en el negocio y qué merece atención hoy.
- Una lectora no técnica puede comprender cada cifra y cada lección sin conocer contabilidad o marketing.
- En menos de tres interacciones se llega al análisis detallado de una sección.
- La portada distingue contenido interno y externo y siempre muestra fecha/fuente.
- El diseño es utilizable en móvil, tablet y escritorio.
- El portal no sacrifica los controles actuales de caja, cierre, fiscalidad, autorización ni trazabilidad.


## 11. Implementación inicial del portal y conectores

**Rama de implementación:** `feat/htmladmin-business-coach-widget-latest`  
**Base Git sincronizada:** `main@b8e3d088171762121529ea4d1d4d35a7d856d440`  
**Alcance del lote:** portada editorial `#htmlAdmin`, bridge de página, lectura agregada TPV y feeds RSS oficiales. No incluye publicación Wix ni escritura CMS.

### 11.1 Widget editorial

Se ha incorporado una portada responsive con navegación por secciones, dashboard comercial, radar de actualidad, fuentes profesionales, lección de gestión, ideas reversibles y búsqueda de noticias en Internet. Las áreas operativas existentes (Caja, Cierre Z, Fiscal y Documentos) permanecen debajo de la portada y conservan sus identificadores y handlers originales.

El dashboard distingue indicadores disponibles de los no implementados. En esta versión muestra ventas TPV brutas confirmadas, número de tickets, ticket medio y tendencia comparada. Rentabilidad, ocupación, devoluciones netas, clientes, retención y rendimiento de equipo siguen deshabilitados hasta validar sus fuentes.

### 11.2 Lector comercial interno

Nuevo método `getBusinessCoachOverview` en `src/backend/businessCoach.web.js`. El guard reutiliza `isMarianManagerIdentity`, predicado canónico compartido con `security.web.js`, para evitar dos implementaciones de la identidad de Marian:

- Acceso `Permissions.SiteMember` y comprobación server-side de identidad exacta de Marian mediante `requireMarianManagerIdentity`.
- Lectura mediante `queryTpvRecords(TPV_COLLECTIONS.VENTAS)`, con filtro de fechas `createdAt`, consistencia del repositorio y límite de 5.000 registros.
- Ventana móvil actual de 30 días y ventana anterior de 30 días.
- Una venta se incluye solo si `status=CONFIRMADA`, `orderPaymentStatus=PAID`, `requiresReconciliation !== true`, cada pago está confirmado, tiene `ledgerMovementId`, suma correctamente `amountMinor` (con fallback monetario validado a `importeAplicado`, alineado con el helper de TPV) y coincide con `totalVentaMinor`.
- Exclusión de marcadores `PRUEBA` explícitos mediante `hasPruebaMarker`.
- La salida contiene agregados mínimos y cobertura; no expone clientes, líneas de venta ni identificadores transaccionales.
- La métrica se denomina **ventas TPV brutas**. No resta devoluciones, no incorpora reservas online y no equivale a beneficio ni caja disponible.
- Si la consulta falla, excede el límite o no puede garantizar cobertura completa, el método responde con error y la UI no muestra cifras parciales.

### 11.3 Fuentes de Internet

Feeds conectados desde backend mediante la API Fetch nativa disponible en Wix; no se importa el módulo Velo legacy `wix-fetch`:

| Fuente | Endpoint | Uso |
|---|---|---|
| BOE · Sección I | `https://www.boe.es/rss/boe.php?s=1` | Disposiciones generales y legislación |\n| BOE · Sección III | `https://www.boe.es/rss/boe.php?s=3` | Otras disposiciones, incluidos convenios y anuncios normativos |
| AEAT | `https://sede.agenciatributaria.gob.es/Sede/todas-noticias.xml` | RSS oficial de novedades destacadas |

Los endpoints se enlazan desde las páginas oficiales de sus respectivos canales RSS. El lector aplica un timeout lógico de 9 segundos y rechaza payloads XML superiores a 1 MB tras su lectura; procesa un máximo de 20 entradas por feed, valida HTTPS y dominio de destino, elimina HTML, acota los textos usados para filtrar relevancia y expone únicamente titular, fuente, fecha y URL canónica. Un feed descargado correctamente con cero coincidencias se distingue de un feed no disponible. No persiste los titulares ni ejecuta scraping.

Fuentes profesionales enlazadas para consulta directa, sin extracción automatizada en esta versión: BeautyMarket Peluquería y Estética, Professional Beauty, Cosmetics Business y Salon Today. Sus páginas de actualidad están disponibles como enlaces; no se ha verificado un feed RSS reutilizable para cada una y no se presume que exista.

La UI muestra únicamente los titulares oficiales como **titulares de fuente original** (`SOURCE_FEED`), con atribución, fecha y enlace canónico; no republica extractos ni los presenta como análisis editorial de Marian. La AEAT exige citar la fuente, indicar la fecha disponible y no desnaturalizar el contenido; la UI remite siempre a la publicación original. Las noticias destacadas, resúmenes propios y recomendaciones editoriales futuras requerirán revisión humana.

El buscador abre una consulta de noticias de Google en una pestaña nueva. No existe API key, cuenta de proveedor ni scraping de resultados.

### 11.4 Seguridad y límites

- Nuevo guard `requireMarianManagerIdentity`: exige miembro autenticado, colaborador autorizado y coincidencia exacta de `memberId` + `contactId` con la ficha canónica de Marian en Bookings Staff.
- El método web está limitado a miembros y repite la autorización en backend; ocultar el widget no es el control de seguridad.
- Solo GET HTTPS a dos hosts oficiales; el enlace de cada noticia vuelve a validarse por allowlist antes de entregarlo al navegador.
- No se realizan escrituras, pagos, notificaciones, automatizaciones, jobs, publicaciones, remisiones AEAT ni cambios de roles.
- No se toca el agregador fiscal ni se deriva rentabilidad desde datos fiscales.
- El conector de noticias no realiza resúmenes generativos ni envía datos de Marian a terceros.

### 11.5 Validación pendiente

La implementación está en rama Git aislada. Aún no se ha ejecutado el test unitario nuevo, lint, CI para el SHA final, Preview, Runtime Wix, lectura del tenant ni E2E. La existencia del código no demuestra que los endpoints RSS respondan desde el Runtime Wix ni que el esquema live de TransaccionesTPV coincida con todos los registros históricos. El primer paso de aceptación es ejecutar CI/offline y después verificar en Preview/Runtime autorizado con el miembro Marian, sin escribir datos ni activar pagos.

### 11.6 Ajuste del contrato editorial

Los elementos RSS de fuentes oficiales pueden mostrarse en el bloque de titulares con estado `SOURCE_FEED`, atribución y enlace a la fuente original; no son artículos editoriales aprobados ni resúmenes propios. El estado `APPROVED` se reserva para contenidos propios o destacados que hayan pasado revisión humana.

## 11. Ciclo de actualidad, caducidad y conservación

La sección Radar oficial de `#htmlAdmin` aplica una política de actualización y retención en el navegador:

- Consulta inicial al activar Business Coach y actualización manual bajo demanda.
- Reconsulta automática cada 60 minutos mientras el widget está abierto y visible. Si la pestaña queda oculta, no se realizan peticiones periódicas; al volver a primer plano se consulta si el intervalo ya venció.
- Los titulares con fecha de publicación caducan a los 14 días. Los titulares sin fecha fiable caducan a los 7 días desde su primera observación. Los elementos con fecha futura anómala no se muestran.
- El usuario puede marcar cualquier titular como importante. Los importantes no vistos se conservan aunque superen la caducidad ordinaria y se muestran destacados hasta que se marquen como vistos.
- Marcar como vista elimina el elemento del radar y evita su reaparición durante 90 días si el feed vuelve a incluirlo.
- Los elementos ordinarios recientes se conservan en caché local hasta su caducidad, aunque una consulta posterior del RSS ya no los devuelva.
- La caché se guarda en `localStorage`, con un máximo de 100 noticias ordinarias recientes más todas las importantes no vistas. No contiene datos personales ni datos transaccionales.
- La conservación es por navegador/origen y dispositivo; no se sincroniza entre miembros ni equipos. Borrar los datos del sitio o usar otro navegador elimina esa selección local.
- No se crea una colección CMS ni se habilita un job Wix. La periodicidad depende de que el widget esté abierto; no se ejecuta en segundo plano cuando el sitio está cerrado.

**Criterios de aceptación:** sin duplicados por URL canónica; caducidad ordinaria efectiva; importantes pendientes visibles tras caducar; acción accesible para marcar como vista; refresco no solapado; pausa en pestaña oculta; recuperación automática al volver; fallo de red sin borrar la caché local.

## 11. Implementación de tarjetas didácticas — 2027-01-02

La rama `feat/business-coach-learning-cards-20270102` incorpora la primera capa visual de la arquitectura descrita:

- `#htmlAdmin.txt`: navegación a TOPS, Finanzas y Marketing; comparativa gráfica de ventas TPV; tarjetas de ranking y de finanzas/marketing con estado explícito de fuente pendiente; seis lecciones introductorias.
- `src/backend/tests/htmlComponents.source-contract.test.mjs`: contrato para las nuevas secciones, estados no disponibles, gráfica y renderizado seguro.
- `docs/audits/2027-01-02-business-coach-educational-cards.md`: detalle de alcance, fuentes y límites.

Esta capa visual reutiliza el DTO comercial existente (`current`, `previous`, `changePercent`, `includedCount`, `excludedCount`). No añade nuevos lectores de reservas, clientes, campañas, productos o costes. Los TOPS que carecen de fuente se presentan como objetivos de análisis, nunca como rankings reales.

**Estado de aceptación:** cambio de código en rama; CI pendiente sobre el SHA final; Wix Runtime/Preview NOT RUN; ninguna escritura o cambio de configuración del tenant. La arquitectura sigue sujeta a los criterios de privacidad, cobertura, F1/F2, costes y no duplicidad descritos en las secciones anteriores.
