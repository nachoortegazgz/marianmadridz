# Business Coach — tarjetas didácticas para dirección de peluquería

**Fecha:** 2027-01-02  
**Rama:** `feat/business-coach-learning-cards-20270102-v2`  
**Base verificada:** `main@d2facaade7f419e315b9f6090d1a4ff2b36462c8`  
**Alcance:** widget `#htmlAdmin.txt` y contrato de pruebas de componentes HTML.  
**Estado:** implementado en rama; CI y Runtime pendientes.

## Objetivo

Hacer que ZONA MARIAN enseñe gestión empresarial desde nivel principiante y convierta datos en decisiones. Cada tarjeta debe explicar qué mide, qué significa, qué beneficio aporta y qué decisión puede orientar.

## Cambios realizados

- Se amplió el menú del Business Coach: Resumen, TOPS, Finanzas, Marketing, Actualidad, Aprende, Ideas y Fuentes. Caja, fiscalidad y documentos siguen separados como operaciones.
- Se añadió una gráfica de barras accesible para comparar ventas TPV brutas de los últimos 30 días con el periodo anterior. Usa únicamente `current` y `previous` del backend; no inventa valores ni presenta ventas como beneficio.
- Se añadieron tarjetas de TOP servicios, recurrencia de clientela, productos, horarios, campañas y oportunidades. Todas indican explícitamente que la fuente está pendiente o que no existe atribución suficiente; no se muestran rankings ficticios.
- Se añadieron tarjetas de finanzas para margen, punto de equilibrio, tesorería y rentabilidad por hora. Se mantienen como no calculables o pendientes hasta validar costes, gastos y fuentes.
- Se añadieron tarjetas de marketing para embudo, coste de captación y reputación, sin atribuir conversiones o ROI sin trazabilidad.
- Se amplió el módulo de aprendizaje con seis lecciones breves: ticket medio, ventas frente a beneficio, ocupación, recurrencia, conversión y caja frente a rentabilidad.
- La gráfica y los datos dinámicos se insertan mediante propiedades DOM (`textContent` y estilos numéricos acotados); no se usa `innerHTML` para contenido variable.

## Fuentes y límites de datos

El backend actual `getBusinessCoachOverview` proporciona ventas TPV confirmadas, tickets, ticket medio y comparación de dos periodos. No incluye reservas online, ventas de Wix Stores ajenas al TPV, coste de producto, coste laboral, gastos fijos, atribución de campañas ni una vista histórica unificada de clientela.

Por tanto:
- Los rankings permanecen pendientes de lectores y conciliación adecuados.
- Margen, beneficio neto, punto muerto, CAC y ROI no se estiman.
- La ocupación requiere capacidad ofertada verificable y Bookings V2, contando F1 como unidad comercial y nunca F2 como una segunda cita.
- Las métricas de clientela deben ser agregadas y no exponer datos personales.
- No se ejecutan campañas, cambios de precio, notificaciones, automatizaciones, escrituras CMS, pagos ni remisiones AEAT.

## Pruebas y aceptación

- Añadido test de contrato en `src/backend/tests/htmlComponents.source-contract.test.mjs` para verificar secciones, TOPS, estados de disponibilidad, gráfica y renderizado sin `innerHTML`.
- El test de parseo JavaScript de todos los componentes HTML existente incluye `#htmlAdmin.txt`.
- **CI:** pendiente de ejecución sobre el SHA final de la PR.
- **Runtime Wix / inspección visual:** NOT RUN. El sitio sigue en Draft y la sincronización GitHub → Editor Wix no está acreditada. No publicar ni pegar el componente sin comparar el contenido y aprobar el cambio en Editor.
- **Datos tenant:** no consultados ni modificados en este cambio.

## Próximo paso

Ejecutar los checks de PR sobre el SHA final, corregir fallos y revisar el widget en Wix Preview autenticado cuando exista una ruta segura de sincronización. Mantener RELEASE NO-GO hasta completar las verificaciones Runtime y de aislamiento documentadas en `docs/STATE-NOW.md`.
