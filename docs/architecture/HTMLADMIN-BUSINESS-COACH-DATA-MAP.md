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
