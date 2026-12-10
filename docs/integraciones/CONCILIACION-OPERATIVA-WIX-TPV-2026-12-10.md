# Conciliación operativa Wix / Apps / TPV / colecciones

**Fecha:** 2026-12-10  
**Rama:** \`aeat-mainline-integration-20261209\`  
**PR:** [#1052 — Draft](https://github.com/nachoortegazgz/marianmadridz/pull/1052)  
**Sitio:** Marian Madrid Peluquería y Estética — \`188bed94-177c-4bc9-a9f0-35080d874f3e\`  
**Modo de auditoría:** lecturas API y CMS; cero mutaciones.

## 1. Dictamen

**Integración de conciliación añadida al código de la rama; ejecución en Wix Runtime pendiente. NO-GO para producción.**

Se ha inspeccionado el inventario real de colecciones y se ha leído el estado de Wix eCommerce, Bookings y las colecciones propias. Los datos encontrados en las colecciones TPV/caja/contabilidad y Outbox son de prueba o simulados; no constituyen una muestra operativa productiva.

Se ha añadido un motor puro de conciliación y un web method administrativo de solo lectura que consulta las APIs nativas y las colecciones actuales, minimiza los datos devueltos y no escribe en ninguna de ellas. El endpoint está en la rama GitHub y **no se ha desplegado ni ejecutado en el Runtime del sitio**.

## 2. Inventario de colecciones

El inventario Wix devolvió **42 colecciones: 13 nativas y 29 pertenecientes a Wix Apps**.

| Colección propia | Registros actuales | Observación |
|---|---:|---|
| \`CajaActual\` | 1 | Registro marcado \`PRUEBA\`, estado \`OPEN\`; integración POS \`NOT_CONFIGURED\`. |
| \`TransaccionesTPV\` | 1 | \`PRUEBA / SIMULATED / SANDBOX\`; ID de pedido de simulacro, no un pedido eCommerce real. |
| \`MovimientosCaja\` | 1 | \`ENTRADA_SIMULADA\`; hash y transactionId sintéticos; sin \`payloadFiscal\`. |
| \`LibroAsientosContablesDetalle\` | 3 | Todos con \`SIMULATED_ONLY\`; no se encontró enlace \`sourceMovementId\`. |
| \`HistoricoCierresZ\` | 1 | Cierre \`SIMULATED\`, dominio \`TPV_CUSTOM_QA\`; no es un cierre fiscal productivo. |
| \`RegistroIntegracion\` | 2 | Eventos \`TPV_CUSTOM_QA\`, ambos \`NOT_SENT\`; no se encontró entrega productiva. |
| \`CitasF2\` | 17 | Los 17 bookingId tienen correspondencia en Wix Bookings. |
| \`MapaStaff\` | 7 | No existe registro \`CONFIG_SISTEMA_FISCAL\` con configuración del emisor/SIF. |

No se creó ninguna colección nueva. Se mantiene \`RegistroIntegracion\` como única Outbox.

## 3. Wix Apps: lecturas y cruces

### Bookings

- Registros consultados: **365**.
- Estados: 352 \`CANCELED\`, 2 \`CREATED\`, 11 \`CONFIRMED\`.
- Estado de pago: 19 \`PAID\`, 4 \`EXEMPT\`, 174 \`NOT_PAID\`, 168 \`UNDEFINED\`.
- Cruce \`CitasF2.bookingId → Wix Bookings\`: **17/17 encontrados**.
- 348 registros de Bookings no tienen espejo en \`CitasF2\`. Esto se informa como cobertura, no como error: Bookings contiene reservas nativas y de aplicaciones que no tienen por qué pertenecer al subconjunto gestionado por el espejo \`CitasF2\`.

Dos registros \`CitasF2\` contienen orderId; ambos existen en eCommerce y figuran con \`PENDING_LEDGER\`, sin \`cashMovementId\`. Requieren conciliación del ledger antes de considerarlos cobrados o contabilizados.

### eCommerce / Orders / Payments

- Pedidos devueltos por búsqueda: **34**.
- Estado de pedido: 32 \`APPROVED\`, 2 \`CANCELED\`.
- Estado de pago: 6 \`PAID\`, 1 \`FULLY_REFUNDED\`, 27 \`NOT_PAID\`.
- Registros de transacciones de pedido: 34.
- Evidencia de pagos: 8 registros de pago y 1 registro de reembolso.
- Los pedidos enlazados desde \`CitasF2\` se encontraron en eCommerce.
- El simulacro TPV no coincide con un pedido eCommerce porque usa un identificador explícito de simulacro; no debe corregirse creando un pedido real.

La búsqueda de pedidos se implementará incluyendo estados pendientes/rechazados y recuperando por ID los pedidos enlazados que no aparezcan en Search Orders (incluidos los que puedan estar \`INITIALIZED\`).

### Invoices

La consulta de la nueva Invoices API devolvió **HTTP 428 / INVOICES_API_UNAVAILABLE**: este sitio aún usa el servicio legacy de facturas, accesible desde Velo; Wix no ha habilitado todavía la nueva API Invoices V4 para este sitio. La lectura separada de asociaciones eCommerce sí funcionó: **5 de los 34 pedidos** tienen factura asociada (5 asociaciones).

La conciliación de código incluye la API eCommerce \`orderInvoices.listInvoicesForMultipleOrders\`, que devuelve IDs de facturas asociadas a pedidos. Esto solo acredita asociación pedido-factura; no sustituye la lectura de la factura legacy, ni aporta por sí solo estado, fecha, numeración o validez fiscal. La llamada de esta API dentro del nuevo web method está pendiente de ejecución en Wix Runtime.

## 4. Hallazgos de conciliación

1. **Bookings ↔ CitasF2:** integridad de referencias observada 17/17.
2. **CitasF2 ↔ eCommerce:** dos enlaces de pedido encontrados; ambos mantienen \`PENDING_LEDGER\` y no tienen enlace a movimiento de caja.
3. **TPV ↔ eCommerce:** el único registro TPV actual es de sandbox/simulacro y no representa un pedido real.
4. **MovimientosCaja ↔ TPV:** el único movimiento es sintético; no hay evidencia de un enlace transaccional productivo.
5. **Caja ↔ fiscal:** el movimiento actual carece de snapshot \`payloadFiscal\`; no debe generarse RegistroAlta ni una factura a partir de él.
6. **Contabilidad ↔ movimientos:** los tres asientos son \`SIMULATED_ONLY\` y carecen de enlace a movimiento fuente.
7. **Outbox:** los dos eventos son de QA, no enviados; no se ha creado una segunda cola.
8. **Configuración fiscal:** no existe \`CONFIG_SISTEMA_FISCAL\`; los registros de staff/terceros/gestoría no sustituyen al registro canónico del obligado y del SIF.

## 5. Código añadido

- \`src/backend/operationalReconciliationCore.js\`
  - Motor puro y determinista.
  - Comprueba referencias Booking, pedidos, pagos, movimientos, TPV, asientos, Outbox y enlaces de cierre.
  - Compara importes en céntimos y detecta enlaces ausentes, duplicidades e idempotency conflicts.
  - Distingue marcadores sintéticos/QA de incidencias operativas; comprueba el estado de integración POS y la integridad/hash de cierres Z productivos.
  - No considera que todas las reservas de Wix deban copiarse a \`CitasF2\`.
  - Devuelve solo códigos, estados, contadores e IDs técnicos; no devuelve PII.
  - Mantiene \`productionEligible: false\`; bloquea el estado fiscal si falta la configuración o snapshot productivo.

- \`src/backend/operationalReconciliation.web.js\`
  - Exporta \`getOperationalReconciliationReport\`.
  - Web method \`Permissions.SiteMember\`, más comprobación interna \`requireMarianManager\` y rate limiter.
  - Lecturas fuertes de las ocho colecciones existentes.
  - Consulta paginada de Wix Bookings y eCommerce Orders.
  - Consulta transacciones/pagos y asociaciones de facturas eCommerce.
  - Usa Get Order por ID para pedidos enlazados que no aparecen en Search Orders.
  - Si falla la lectura opcional de asociaciones de facturas, informa \`invoiceSourceStatus: UNAVAILABLE\` sin perder el resto del diagnóstico.
  - No incluye writers, creación/actualización/borrado, remisión AEAT, entrega SharePoint ni acceso a secretos.

- \`src/backend/tests/operationalReconciliation.contract.test.mjs\`
  - Diez pruebas contractuales para cruces, IDs ausentes, diferencias de importes, QA, idempotencia, configuración fiscal, facturas asociadas y perímetro read-only.
- Añadida la suite a \`src/backend/tests/run-layer2.mjs\`.

## 6. Seguridad y límites

- No se ha escrito en Wix CMS.
- No se han creado ni modificado pedidos, reservas, pagos, reembolsos, facturas, movimientos TPV, asientos, cierres ni eventos Outbox.
- No se han modificado secretos Wix, certificados, permisos Entra, grants Graph, SharePoint ni bibliotecas.
- No se ha publicado ni sincronizado código con el sitio.
- No se ha activado ningún cron ni automatización productiva.
- El usuario identifica \`?rc=test-site\` como URL Preview; no se ha asumido que el parámetro garantice aislamiento de datos. No se han hecho pruebas con efectos laterales.
- El nuevo endpoint permanece sin ejecutar hasta que se sincronice en un entorno de prueba realmente aislado y se compruebe su identidad/alcance.

## 7. Aceptación

| Control | Estado |
|---|---|
| Inventario de 42 colecciones | Lectura completada |
| Wix Bookings / CitasF2 | 17/17 referencias encontradas |
| Wix eCommerce / pagos | Lectura completada; 34 pedidos |
| Facturas asociadas a pedidos | Código añadido; runtime pendiente |
| Facturas legacy V1 / detalle y estado | PENDIENTE: nueva API devuelve 428 |
| Motor de conciliación puro | Código añadido |
| Web method administrativo read-only | Código añadido; runtime pendiente |
| Pruebas de contrato | 14 añadidas; OPS-REC-01..11 pasan Layer 2 en run 48645883035; OPS-REC-12..14 y cambios contables/POS/cierre posteriores aún sin CI final |
| Prueba E2E aislada | PENDIENTE |
| Snapshot fiscal y configuración canónica | BLOQUEADO |
| Integración SharePoint app-only E2E | PENDIENTE |
| Envío/validación AEAT real | PENDIENTE |
| Publicación y producción | NO-GO |

## 8. Próximos pasos

1. Esperar y comprobar los workflows del HEAD final de PR #1052; corregir cualquier fallo antes de revisar/mergear.
2. Sincronizar el código solo a un entorno Wix Preview cuyo aislamiento de datos y operaciones se haya verificado.
3. Ejecutar \`getOperationalReconciliationReport\` en ese Runtime y comparar los contadores con esta auditoría.
4. Verificar la API de asociaciones de facturas y determinar la ruta Velo compatible para el servicio legacy Invoices V1.
5. Conciliar los dos \`PENDING_LEDGER\` de \`CitasF2\` y definir sus enlaces a cobros/movimientos sin crear duplicados.
6. Completar la configuración fiscal canónica, matriz IVA y decisiones documentales aprobadas.
7. Solo después, ejecutar QA sintético controlado de TPV → ledger → Outbox → SharePoint con read-back/hash.
8. Mantener sin publicación, cron, firma o envío AEAT hasta aceptación fiscal y autorización de producción.

**Conclusión:** existe ya un contrato de conciliación seguro en código, alineado con los procesos nativos y con las colecciones actuales. La evidencia actual es de datos sintéticos y lecturas; no acredita un flujo productivo ni cumplimiento fiscal completo.


## 9. Estado CI de esta entrega
- Backend offline quality gates [run 48645883035](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48645883035): SUCCESS sobre el commit `95c5e047eecb6d8cb6e78441fcb75225ecb25d53`. Layer 1: 41 suites / 555 tests; Layer 2: 24 suites / 288 tests, incluida la suite de conciliación OPS-REC-01..11 (11/11); suite offline completa: 137 suites / 1.189 tests / 0 fallos. Verificadores SDK eCommerce cart/transactions/TPV y ESLint finalizaron SUCCESS. `npm audit` y upload del informe quedaron SKIPPED.
- AEAT XML/XSD [run 48645883044](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48645883044): SUCCESS.
- Secret scanning [run 48645883043](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48645883043): SUCCESS.
- Después de ese commit se añadieron el mapeo contable al `transactionId` real, los cruces `MovimientosCaja.bookingId/orderId`, los controles POS/cierre Z y los contratos OPS-REC-12..14. El commit funcional que incorpora esos cambios es `b607efccde15dc6a1f7a5eecc856f84fdcf22132`; el HEAD actual de la rama es `bb9e72e55e1041834e32f1d0ec23d6f8dc7a5dbb` e incluye después solo documentación. No hay todavía una ejecución CI final sobre el commit funcional `b607...`. No atribuir el SUCCESS anterior a esos cambios posteriores.
