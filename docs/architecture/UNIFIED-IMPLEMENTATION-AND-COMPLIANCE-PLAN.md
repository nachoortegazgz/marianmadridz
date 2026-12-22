> **RECTIFICACIÓN VINCULANTE 2026-12-22 — precedencia arquitectónica:** el contrato [WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22](WIX-SHAREPOINT-ARCHITECTURE-AND-IMPLEMENTATION-CONTRACT-2026-12-22.md) es la fuente de diseño vigente. Wix persiste los hechos y el backend Wix/Graph es el único writer operativo de documentos/libros. Power Automate se limita a observación, alertas y conciliación; no extrae ni escribe registros originales, no actualiza libros y no escribe en Wix. No crear un segundo ledger RAW/outbox de negocio. Las descripciones PA como writer del cuerpo de este documento quedan supersedidas y no son instrucciones ejecutables. Mantener RELEASE NO-GO y gates de activación.

# Plan único de implementación y cumplimiento — Marian Madrid (Zaragoza)

**Versión:** 1.0 · **Corte normativo:** 22-12-2026 · **Estado:** diseño consolidado, pendiente de implementación y validación.
**Titular y propietaria:** **MARIAN MADRID** (persona física; IRPF).
**Establecimiento:** **Zaragoza capital, provincia de Zaragoza, Aragón, España**.
**Actividad:** peluquería de barrio · **Equipo declarado:** propietaria y dos personas trabajadoras.
**Repositorio:** `nachoortegazgz/marianmadridz` · **Wix Site ID:** `188bed94-177c-4bc9-a9f0-35080d874f3e`.
**Inventario CMS:** 45 colecciones/1.230 campos; registro schema 1.4.0 y [linaje de productores/consumidores por campo](WIX-CMS-PRODUCER-CONSUMER-FIELD-LINEAGE-2026-12-22.md).
**Wix:** Editor clásico + Velo + JavaScript SDK V2 · **Archivo externo:** biblioteca SharePoint `MarianMadrid_RegistroFiscal`.

> Este documento consolida y sustituye como plan rector de implementación las propuestas anteriores de matriz Wix→SharePoint, RAW/outbox, libros Excel, TPV, laboral, PGC y SIF. No certifica que el sistema actual cumpla la normativa. Define qué debe implementarse, cómo probarlo y qué evidencia permite declarar PASS. La modalidad fiscal seleccionada es una hipótesis de diseño, no un hecho censal confirmado.

## 1. Identidad, jurisdicción y perfil fiscal

> **Gate de mapping CMS:** siete dominios críticos (481 campos) tienen referencias literales a módulos fuente; 357 aparecen en el barrido y 124 no aparecen en los módulos inspeccionados. Es una ayuda de navegación, no una prueba AST ni de Runtime. Ninguna columna legal Excel está aprobada; no comenzar exportación hasta cerrar productores/consumidores, subesquemas, base jurídica, retención y read-back.

### 1.1 Identidad corregida (dato rector)
- La propietaria/titular es **MARIAN MADRID**. No usar “Admin Marian Madrid” ni el nombre comercial como titular jurídico salvo que el documento fuente lo identifique así.
- El establecimiento está en **Zaragoza capital, Zaragoza, Aragón, España**. No ubicarlo en Bilbao, País Vasco, Navarra ni territorio foral.
- La actividad se analiza inicialmente bajo normativa tributaria estatal común (AEAT), sin perjuicio de obligaciones autonómicas/municipales de Aragón y Zaragoza.
- No se almacenará una dirección postal, NIF, razón social mercantil ni epígrafe censal que no se hayan verificado documentalmente.

### 1.2 Hipótesis base para construir libros y mapping
Para desbloquear el diseño se adopta provisionalmente:
- IRPF: estimación directa simplificada.
- IVA: régimen general.
- Actividad: peluquería (verificar epígrafe IAE y clasificación censal exacta).
- Persona física, no sociedad mercantil.

La elección no se presentará como cierta ante AEAT ni se utilizará para autoliquidaciones. La peluquería puede estar incluida en módulos y el régimen IVA depende del alta/opciones/exclusiones y magnitudes. El régimen anual del RDL 43/2026 es voluntario desde 01-01-2027: exige opción reglamentaria y volumen de operaciones anterior ≤85.000 EUR (elevado a año si la actividad se inició en el año anterior); excluye, entre otros, régimen simplificado, criterio de caja, grupo de entidades, ciertos periodos mensuales y cuenta corriente tributaria. Si se opta, periodo anual con tres pagos a cuenta en abril, julio y octubre. El mismo RDL modifica pagos fraccionados IRPF: 19% en determinadas actividades en estimación directa con cifra de negocios anterior inferior a 250.000 EUR (20% si no se cumple ese umbral, con opciones reglamentarias específicas); la exención de pagos fraccionados para estimación directa exige cifra neta inferior a 85.000 EUR y cuota diferencial negativa que cubra los pagos previos, y para actividades profesionales existe además la regla de al menos 70% de ingresos sometidos a retención. La gestoría debe comprobar cada requisito por separado; no se presume aplicable. Antes de activar plantillas fiscales definitivas, la gestoría debe confirmar modelo 036/037, epígrafe IAE, IRPF, IVA, SII si aplica, opción anual IVA, exclusiones, pagos a cuenta, criterio de imputación y régimen efectivo. Si difiere, se cambia la vista/libro legal, no se destruye la captura común.

### 1.3 Territorialidad y SIF
Zaragoza capital está en territorio común. La exclusión territorial del RRSIF para actividades sujetas a normativa foral vasca/navarra no se aplica por la ubicación comunicada. Debe confirmarse el domicilio fiscal y la competencia de exacción efectiva de MARIAN MADRID, pero no se debe aplicar TicketBAI ni normativa foral por error geográfico.

**Cambio normativo relevante a 22-12-2026:** el RDL 43/2026, de 24 de noviembre, modificó el plazo de adaptación de los SIF usuarios y lo vinculó al calendario de factura electrónica B2B. La AEAT informa que el plazo general de adaptación para usuarios es antes del **6 de octubre de 2028**. Este plazo no elimina la obligación material futura ni justifica diseñar un SIF defectuoso; se debe mantener calendario normativo versionado y revisar cambios oficiales antes de release. No repetir como vigente el calendario anterior 1-1-2027/1-7-2027 sin comprobar su modificación posterior.

## 2. Comparación de los planes anteriores y resolución de contradicciones

| Tema | Planes/estado anterior | Resolución única |
|---|---|---|
| Titular y ubicación | Se describía como persona física, pero sin identidad y geografía inequívocas | MARIAN MADRID; Zaragoza capital, Aragón, territorio común. |
| Régimen IRPF/IVA | Pendiente; después se eligió estimación directa simplificada + IVA general por ser una hipótesis habitual | Mantenerlo solo como perfil provisional de diseño; no declarar que sea hecho. Mantener adaptadores para módulos y otros regímenes hasta recibir dato censal. |
| Registro fuente | Diseños históricos de RAW/outbox paralelo; el propietario indicó que cada acción debe persistir en colecciones CMS actuales | Wix dominio/CMS es SSOT. No añadir segundo ledger de negocio. Revisar y retirar RAW/outbox heredado en PR separado tras grafo de consumidores y pruebas; no borrar datos ni alterar AEAT. |
| SharePoint | RAW folders y rutas heredadas frente a biblioteca documental/legal | Una biblioteca canónica `MarianMadrid_RegistroFiscal`; expediente documental y libros, no autoridad de negocio ni writer de Wix. |
| Excel | Matriz de campos NATIVE hacia envelope/ruta, sin columnas legales completas | Mapping versionado por campo: origen Wix → semántica → destino libro/hoja/columna → transformación → norma → prueba. |
| TPV | Ledgers propios vacíos en el corte auditado; diseño de ticket individual | No afirmar que TPV esté integrado. Instrumentar persistencia íntegra en Wix, y expediente externo por cada ticket emitido. |
| PGC | Se planteó libro diario/PGC como posible destino universal | Separar obligación mercantil/contable del régimen fiscal. Persona física empresaria: verificar alcance del art. 25 CCom con asesoría; no confundir formatos AEAT IRPF con PGC completo. Si se requiere contabilidad PGC, añadir diario, mayor, cuentas, debe/haber y balance; no inferirlos desde signos/importes. |
| Laboral | Registro jornada 4 años, sin registros Wix actuales | Capturar inicio/fin concretos, pausas/ajustes auditados, conservar 4 años y facilitar disponibilidad legal. No exportar perfiles completos. |
| Z | Cierre diario 23:30 completamente automático solicitado; código exige recuento humano | Automatizar preparación/alerta; cierre legal/operativo sólo tras recuento real y validaciones. No simular efectivo contado. |
| VERI*FACTU/SIF/QR | VeriFactu fuera del MVP y producción fiscal bloqueada | Mantener producción bloqueada, pero diseñar compatibilidad futura SIF: alta/anulación, encadenamiento, hash, firma/eventos según modalidad, QR y registros; activar solo con gates y proveedor certificado/declaración responsable. |
| Cumplimiento | Expresiones genéricas “100%” | Matriz requisito→norma vigente→control→test→evidencia; PASS sólo tras pruebas reales de cada capa y validación fiscal/contable/laboral. |

## 3. Arquitectura objetivo y autoridad de datos

### 3.1 Autoridad por dominio
1. **MARIAN MADRID / propietaria:** define requisitos, autoriza efectos, valida decisiones fiscales/contables y aceptación.
2. **Wix Apps y CMS:** autoridad operativa de reservas, pedidos, ventas, pagos, devoluciones, caja, facturación que realmente emita Wix, inventario y fichajes propios. Cada hecho se persiste primero en su colección/dominio autoritativo.
3. **Código Velo:** valida, autoriza y coordina escrituras en Wix; no duplicar lógica de dominio en Power Automate.
4. **SharePoint:** archivo documental externo, copias fieles, libros Excel de trabajo y evidencias de entrega/read-back.
5. **Power Automate:** observación de documentos, alertas y conciliación de manifests/evidencias. No extrae ni escribe registros originales, no actualiza libros, no escribe en Wix, no crea ventas/facturas/asientos, no calcula Z ni remite AEAT.
6. **Gestoría:** confirma régimen, tratamiento fiscal/contable, cuentas y libros exigibles; revisa y presenta declaraciones.
7. **AEAT/BOE y normativa laboral:** autoridad normativa. Wix/SharePoint no sustituyen obligaciones legales.

### 3.2 Principios de captura
- Persistir el evento original en Wix antes de intentar exportar. La indisponibilidad de SharePoint no debe perder ni bloquear una venta válida.
- No crear una colección paralela para replicar cada evento. La colección operativa de cada dominio debe contener el registro completo requerido.
- Si la colección actual no puede preservar un dato exigido, modificar el contrato/código del dominio mediante PR, con migración compatible y prueba; no solventarlo con un segundo ledger.
- Mantener payload original tipado, arrays/objetos, importes exactos en unidad menor, timestamps UTC y zona de negocio, IDs y referencias. Distinguir null, ausente, cero y cadena vacía.
- Los documentos binarios originales (PDF/XML/imagen) se almacenan en Wix/almacenamiento autorizado y/o SharePoint con referencia, hash y retención; no reconstruir originales a posteriori.
- SharePoint y Excel no deben escribir de vuelta en Wix ni cambiar importes, estado de venta, numeración, impuestos o fichajes.

### 3.3 Contrato mínimo de exportación
Cada fila/artefacto externo tendrá:
`sourceSystem`, `sourceCollection`, `sourceRecordId`, `sourceRevision` (si existe), `businessId`, `occurredAt`, `createdAt`, `exportedAtUtc`, `timezone`, `mappingId`, `mappingVersion`, `targetLibrary`, `targetPath`, `targetWorkbook`, `targetSheet`, `targetRowKey`, `payloadHash`, `artifactHash`, `flowRunId`, `deliveryStatus`, `readBackStatus`.
No almacenar secretos, PAN/CVV, tokens, contraseñas ni datos personales no necesarios.

### 3.4 Idempotencia y recuperación
- Clave estable compuesta por sistema + colección + ID Wix + tipo artefacto + versión del mapping.
- Antes de reintentar un timeout, buscar el artefacto/clave destino y comparar hash; no crear duplicado ciegamente.
- Paginación completa, checkpoint durable y cursor por dominio; relectura y reconciliación periódica.
- Errores de esquema, datos fiscales ausentes, documento fuente inexistente o destino no disponible → cuarentena/alerta, no completar con inferencias.
- Correcciones mediante nuevos eventos/versiones vinculadas; no sobrescribir ni borrar el original.
- Conciliación diaria de conteos, importes y hashes origen/destino. Diferencias abiertas bloquean cierre de lote.

## 4. Dominios y libros de destino

### 4.1 Facturación emitida y ventas TPV
Fuente principal: colección Wix de transacciones TPV y la aplicación/documento de facturación realmente emisor. No inferir factura emitida desde pedido o movimiento de caja.
Por cada ticket/justificante emitido:
`01_Facturacion_Emitida/AAAA/MM/Tickets_TPV_Individuales/AAAA-MM-DD_SERIE_NUMERO_IDVENTA/`
Expediente mínimo:
- Documento original emitido por el SIF/TPV (`ticket-original.pdf` o formato original).
- `ticket-source.json`: registro fuente completo, ID, fecha, estado, sesión, operador, líneas, cantidades, precios, descuentos, subtotal, bases, tipos/cuotas IVA, total, moneda y referencias.
- `payments.json`: secuencia de cobros, medio, importe aplicado/entregado/cambio, referencias externas y movimientos de caja.
- `adjustments-refunds.json`: anulaciones, rectificativas, devoluciones y reembolsos, siempre enlazados al original.
- `manifest.json`: IDs, hashes, mapa y versión, exportación, Flow Run ID, resultado read-back.
No copiar perfiles Members completos. Incluir datos del destinatario solo cuando el tipo de factura y norma lo exijan.
No fabricar número/serie, factura, QR, hash fiscal o justificante si el emisor no los generó. Incidencia explícita si falta el original.

### 4.2 Libros IRPF/IVA
Diseñar libros anuales compatibles con los formatos electrónicos oficiales AEAT vigentes en el ejercicio, no hojas inventadas que se presenten como plantilla oficial.
- Perfil de trabajo estimación directa simplificada: ventas/ingresos, compras/gastos, bienes de inversión.
- IVA general provisional: expedidas y recibidas, rectificativas, bienes de inversión y datos requeridos para liquidación; verificar SII y periodicidad.
- Conservar libro anual acumulado y generar paquetes trimestrales como entregas/conciliación, no como sustitutos del libro anual.
- Si gestoría confirma módulos, directa normal, criterio de caja u otro régimen, activar el conjunto de libros/columnas aplicable; no extrapolar la plantilla de simplificada.
- Facturas recibidas: la fuente no es una colección Wix NATIVE acreditada en el inventario; definir carga documental controlada desde proveedor/gestoría con documento original, recepción, hash y aprobación. No inventar OCR como verdad sin revisión.
- Validar NIF, fechas, serie/número, tipo factura, bases/cuotas/tipos, deducibilidad, afectación y claves fiscales con reglas versionadas y revisión humana cuando corresponda.

### 4.3 PGC y contabilidad
El Código de Comercio art. 25 exige contabilidad ordenada al empresario y cita Libro Diario y Libro de Inventarios y Cuentas Anuales. La aplicación concreta a una persona física y la forma de llevanza deben validarse con gestoría; la obligación de libros fiscales IRPF no equivale por sí sola a un libro diario PGC.
Si se decide llevar contabilidad PGC completa:
- plan de cuentas con código y denominación aprobados por gestoría;
- asiento balanceado por operación: líneas de debe/haber, cuenta, importe, moneda, fecha contable, documento, tercero, impuesto, centro de coste y referencia de origen;
- reglas de contabilización documentadas por naturaleza y evento; separación de cobro, ingreso, IVA repercutido, banco/caja, compras, IVA soportado, nóminas, amortizaciones y devoluciones;
- libro diario cronológico, mayor por cuenta, sumas y saldos, balance y cuenta de pérdidas y ganancias según alcance;
- asientos de ajuste/cierre identificados, autorizados y nunca mezclados con registros de venta;
- cuadre debe=haber por asiento y periodo, conciliación con libros AEAT, caja, banco y facturas.
La colección `LibroAsientosContablesDetalle` auditada no contiene campos explícitos suficientes de cuenta PGC y debe/haber; bloquear generación automática del Diario hasta ampliar esquema y aprobar mapping. No derivar cuentas desde texto libre ni `accountingSign`.

### 4.4 Caja, pagos y cierres Z
- `TransaccionesTPV` conserva la venta; `MovimientosCaja` los movimientos; `CajaActual` es snapshot; `HistoricoCierresZ` es histórico de solo lectura.
- Métodos: efectivo, tarjeta externa, Bizum; mixtos secuenciales; devoluciones y ajustes con referencias.
- `tpvCierres.web.js` es el único responsable de generar cierre Z.
- Ventana definida por propietaria: `[D-1 23:30:00, D 23:30:00)`, zona `Europe/Madrid`; inicio inclusivo, fin exclusivo. Persistir límites UTC y zona. Calcular por calendario local, no sumar 24h, para DST.
- Clave idempotente por caja/sesión + periodo local; congelar operaciones elegibles; bloquear pendientes y discrepancias.
- Código auditado requiere recuento real por medio, cashWithdrawn y segundo recuento/motivo si no cuadra. Automatizar a 23:30 la preparación, snapshot esperado y alerta; completar Z sólo tras recuento autorizado. Sin recuento: `CIERRE_PENDIENTE`, nunca declarar Z cerrado.
- SharePoint conserva el Z original emitido y manifiesto, no calcula ni reemplaza el Z. Read-back y conciliación.

### 4.5 Inventario y bienes de inversión
Separar:
- stock comercial: catálogo, variantes, SKU, ubicaciones, unidades y movimientos entrada/salida/ajuste/merma/devolución;
- inventario físico: recuento, diferencias, motivo, aprobador y acta;
- bienes de inversión: activo, coste, fecha, proveedor, factura, ubicación, vida útil, amortización, bajas y criterio.
El snapshot `quantity/inStock` no es ledger histórico ni valoración contable. Inventario de bienes y existencias debe conciliar con compras, ventas y contabilidad.

### 4.6 Laboral
- Registro diario por persona trabajadora con hora concreta de inicio y finalización, pausas/incidencias aplicables, modificaciones auditables, autor, motivo y timestamps.
- Conservar al menos cuatro años según ET art. 34.9, garantizar disponibilidad a persona trabajadora, representación legal e Inspección en los términos legales.
- Política de corrección: no borrar marca original; conservar original, corrección, motivo, quién/cuándo y aprobación.
- Restringir acceso a titular, trabajador correspondiente y roles autorizados; gestoría solo si necesita y tiene base/encargo adecuado.
- Minimización: no exportar perfiles completos de Members, datos de clientes ni datos sensibles no necesarios.
- Verificar convenio colectivo aplicable a peluquería en Zaragoza/Aragón, calendario laboral, descansos, horas extra, contratos y obligaciones de nómina/Seguridad Social con asesoría laboral. No codificar reglas de convenio hasta confirmar el convenio y vigencia.
- La colección `RegistrosHorariosStaff` estaba vacía en el corte de inventario; no declarar el sistema de jornada operativo hasta probar fichaje real controlado y read-back.

## 5. SIF, VERI*FACTU, facturación y QR

### 5.1 Alcance
La ubicación comunicada es Zaragoza, territorio común. Bajo los hechos actuales no se debe aplicar TicketBAI. El alcance del RRSIF depende de que MARIAN MADRID esté dentro del artículo 3 del RD 1007/2023, de cómo emita facturas y de posibles exclusiones (por ejemplo SII u otras condiciones legales); confirmarlo con gestoría.
A 22-12-2026 la AEAT publica que el plazo de adaptación de los SIF usuarios se ha ampliado hasta antes del **6-10-2028** por RDL 43/2026. Mantener proyecto de adaptación y pruebas; no confundir aplazamiento con exención permanente.

### 5.2 Requisitos de arquitectura SIF
El sistema emisor de facturas debe garantizar, según ámbito y modalidad:
- integridad, conservación, accesibilidad, legibilidad, trazabilidad e inalterabilidad;
- registros de alta y anulación con contenido y formato reglamentario;
- encadenamiento de huellas/hash y controles de integridad;
- gestión de eventos del sistema;
- exportación y conservación de registros;
- declaración responsable del productor para el producto/versión que se use;
- separación entre facturación, registro fuente de venta y archivo documental.
No implementar un SIF propio improvisado en SharePoint/Power Automate. La solución preferida es que el software TPV/facturación usado por Marian tenga declaración responsable vigente y cubra el caso de uso; obtener evidencia documental de productor, versión, modalidad y alcance. Si Wix no puede demostrarlo, mantener emisión fiscal bloqueada y seleccionar/contratar un emisor conforme, sin alterar los procesos AEAT oficiales existentes.

### 5.3 Modalidades
- VERI*FACTU: remisión de registros de facturación a AEAT conforme al reglamento; la remisión y su respuesta se registran y concilian.
- NO VERI*FACTU: no remite continuamente, pero tiene obligaciones adicionales de firma, registro de eventos y controles de conservación/integridad.
- QR: cuando el sistema está sujeto al RRSIF y emite factura, incluir QR reglamentario conforme a Orden HAC/1177/2024 y especificaciones AEAT vigentes. QR no equivale a remisión fiscal.
- La mención VERI*FACTU depende de modalidad y reglas de factura; no imprimirla indiscriminadamente.
- No codificar URLs, payload QR, algoritmos de hash, certificados o XML desde ejemplos antiguos: fijar contra la última especificación técnica publicada por AEAT y pruebas oficiales.
- Facturas completas y simplificadas deben respetar RD 1619/2012: series/numeración, fecha, identificación, descripción, bases, tipos/cuotas y menciones obligatorias según supuesto; rectificativas referencian la original.
- Preservar secuencia y no borrar facturas originales. La anulación SIF y la factura rectificativa no son intercambiables: aplicar el mecanismo que corresponda a la naturaleza del documento.

### 5.4 Gates fiscales
Hasta obtener declaración responsable del SIF emisor, clasificación de ámbito, decisión de modalidad y revisión de gestoría:
- `VERIFACTU_PRODUCTION_ENABLED=false`;
- `AEAT_SUBMISSION_ENABLED=false`;
- no remitir registros reales;
- no generar QR fiscal en producción desde código no validado;
- no modificar los módulos oficiales AEAT ya existentes.
Las pruebas son `TEST_EXTERNAL` con datos sintéticos claramente etiquetados y sin remisión real.

## 6. SharePoint y Power Automate

### 6.1 Biblioteca canónica
Usar solo `MarianMadrid_RegistroFiscal` en el sitio de cumplimiento existente. No recrear bibliotecas QA, árboles paralelos ni copias de producción. La estructura de ocho raíces ya inventariada se conserva y se ajusta mediante cambios documentados, no por renombrados improvisados.
Rutas lógicas:
- `01_Facturacion_Emitida`
- `02_Facturacion_Recibida_Proveedores`
- `03_Cierres_Z_Diarios`
- `04_Libros_Registro_AEAT`
- `05_Paquetes_Gestoria_Trimestral`
- `06_Inventario_y_Stock`
- `07_Laboral_RD8_2019`
- `08_Auditoria_y_Trazabilidad`

### 6.2 Flujos previstos (no afirmar que existan/estén configurados)
- PA-01: observación de archivos y manifests creados por Wix/Graph; alerta ante ruta inválida o paquete incompleto.
- PA-02: conciliación read-only entre manifests, IDs fuente, hashes y metadatos Graph.
- PA-03: alertas internas minimizadas para incidencias y dead-letter.
- PA-04: resumen de salud y antigüedad de pendientes.
Los cuatro flujos están OFF por diseño. Pueden registrar solo resultados técnicos en listas ya existentes y aprobadas; no crean/actualizan/mueven/eliminan documentos, no escriben libros, no escriben en Wix y no reintentan el writer.
El backend Wix/Graph es responsable de identidad escritora, mínimo privilegio, paginación, checkpoint, idempotencia, concurrencia, retries, dead-letter, read-back y hash.
Antes de desplegar PA, comprobar licencias, conectores Standard, DLP, environment, owner, connection references, trigger, historial y permisos efectivos. No asumir HTTP premium, gateway o conector de terceros disponible. Excel no es base transaccional: un writer Wix/Graph por workbook y lotes serializados.

### 6.3 Excel y custodia
- Plantillas AEAT oficiales del ejercicio, conservar originales y hash.
- Un workbook anual por obligación/libro, hojas según formato oficial y revisión; no una hoja por día.
- Cada fila incluye ID origen y clave idempotente, no solo número de fila.
- No modificar libros históricos cerrados; rectificar mediante nueva versión/registro y manifest.
- La gestoría recibe acceso mínimo necesario; laboral separado por ACL.
- Retención documental conforme a obligaciones tributarias, mercantiles, laborales y prescripción aplicable; tabla de retención aprobada por asesoría. No fijar un único plazo genérico para todo.

## 7. Seguridad, privacidad y gobierno
- Autorización en servidor y roles Wix existentes; no duplicar control TPV.
- SharePoint: permisos por biblioteca/carpeta con acceso por función; identidad de aplicación/writer auditada y sin credenciales embebidas.
- Separar datos laborales, facturas, clientes y registros de auditoría.
- Minimización y limitación de finalidad RGPD/LOPDGDD; definir base jurídica, información, encargados, subencargados, transferencias, derechos, retención y respuesta a brechas con responsable/asesoría.
- Logs sin secretos ni payloads personales completos; hash no anonimiza por sí solo.
- Cambios de ACL, secretos, conexiones, retención, producción y envío AEAT requieren gate explícito y evidencia de revisión.
- No confiar en nombres de cuenta o display name como prueba de identidad; verificar Object ID/connection owner y permisos efectivos.

## 8. Plan de ejecución por fases (F0–F11)

| Fase | Prioridad | Trabajo y entregable | Criterio PASS |
|---|---|---|---|
| P0 — Gobierno y normativa | P0 | Confirmar identidad, domicilio fiscal, alta censal, IAE, IRPF/IVA/SII, convenio laboral y alcance SIF; registro de normas con vigencia | Evidencia documental y aprobación de gestoría; perfil legal no inferido |
| P1 — Inventario y contratos Wix | P0 | Reconciliar 45 colecciones/1.230 campos; identificar productores/consumidores y colecciones autoritativas; mapa de payloads completos | Cada operación crítica tiene schema, owner, permisos, retención y prueba de persistencia |
| P2 — Integridad CMS | P0 | Asegurar persistencia completa de venta, pago, devolución, factura, caja, Z, jornada, inventario; completar campos faltantes | Escritura y lectura posterior con misma identidad y datos tipados, sin pérdida |
| P3 — Mapping normativo | P1 | Matriz por campo a libro/hoja/columna; reglas de conversión; plantillas AEAT vigentes; plan contable aprobado si aplica | 100% campos exigibles mapeados o declarados no aplicables con fundamento |
| P4 — SharePoint | P1 | Verificar biblioteca/rutas, ACL, naming, versiones, metadatos, retención y documentos | Read-back de carpeta/archivo y permisos, sin bibliotecas duplicadas |
| P5 — Power Automate | P1 | Configurar observadores, alertas y conciliación de metadatos/manifests con conectores Standard verificados | No puede mutar documentos fuente ni libros; alerta deduplicada; diferencias detectadas |
| P6 — TPV y tickets | P0 | Un expediente por ticket, cobros mixtos, devoluciones, factura original, referencias y conciliación | E2E venta PRUEBA→Wix→archivo→read-back con hashes y conciliación exacta |
| P7 — Caja y Z | P0 | Periodos Europe/Madrid, snapshot a 23:30, recuento real, generación Wix única, export Z | Sin huecos/solapes/DST; segundo recuento y pendientes correctos; no Z falso |
| P8 — Fiscal/PGC | P0 | Libros IRPF/IVA y contabilidad aprobada; factura recibida; conciliación y cierre periodo | Validación gestoría, cuadraturas, libros oficiales exportables, sin cuentas inferidas |
| P9 — Laboral/inventario | P1 | Fichajes y movimientos; convenio/retención; ACL | Registros completos, correcciones auditables y disponibilidad legal |
| P10 — SIF/QR | P0 antes de obligación | Seleccionar SIF emisor con declaración responsable, implementar/validar modalidad y QR, hash/encadenamiento/eventos | Test suite oficial y evidencia del productor; pruebas sin AEAT real hasta gate |
| P11 — E2E, release y mantenimiento | P0 | Test offline, CI, Preview, Runtime Wix, tenant, E2E, reconciliación; manual de operación y revisión normativa | PASS separado por capa, SHA exacto, autorización de release y plan de rollback |

Cada lote seguirá el algoritmo F0–F11 del repositorio. Implementar en rama aislada y PR. No editar main, fusionar, publicar ni activar procesos reales sin autorización.

## 9. Pruebas y definición de 100% verificable

No se usará “100% conforme” como etiqueta global hasta que cada requisito tenga:
1. fuente normativa oficial y versión/fecha;
2. decisión de aplicabilidad a MARIAN MADRID;
3. campo Wix productor y consumidor;
4. regla de transformación o preservación;
5. control preventivo/detectivo;
6. prueba automatizada o manual reproducible;
7. evidencia del resultado y SHA;
8. aprobación de gestoría cuando sea interpretación fiscal/contable/laboral.

Pruebas mínimas:
- Contract tests de esquemas y mapping (campo ausente/null/cero/arrays/decimales/DST).
- Test de idempotencia, duplicados, timeout después de escritura, reintento, paginación, checkpoint, throttling y caída SharePoint.
- Prueba de hash de cada documento, lectura posterior byte a byte, cadena SIF y validación QR.
- Venta con pagos mixtos, devolución parcial/total y rectificativa vinculada.
- Z con periodo de 23:30, límites exactos, DST primavera/otoño, ventas/devoluciones pendientes y discrepancia de segundo recuento.
- Fichaje inicio/fin, olvido, corrección autorizada, acceso y exportación.
- Conciliación libros AEAT ↔ facturas ↔ TPV ↔ caja ↔ banco ↔ asientos.
- Seguridad: acceso no autorizado, escalada, fuga de PII, segregación laboral y trazas.
- Repetir E2E con registros identificados `PRUEBA` dentro de biblioteca real solo con gate y reset aprobado.

Capas de evidencia nunca se mezclan: estática ≠ offline ≠ CI ≠ Preview ≠ Runtime Wix ≠ tenant/configuración real ≠ E2E ≠ sitio publicado.

## 10. Criterios de bloqueo y decisiones pendientes

Bloquean la declaración de conformidad:
- Alta censal y régimen IRPF/IVA sin confirmar.
- Domicilio fiscal/competencia tributaria sin verificar, aunque establecimiento esté en Zaragoza capital.
- Aplicabilidad SIF y exclusiones (SII u otras) no confirmadas.
- Productor/versión del software emisor sin declaración responsable/evidencia de conformidad.
- Campos Wix fuente insuficientes para reconstruir operación o documento original.
- Falta de campos PGC (cuenta, debe/haber) si gestoría exige libro PGC.
- Falta de origen de facturas recibidas, nóminas/activos o movimientos inventario.
- Flujos Power Automate no inspeccionados; identidad escritora y permisos efectivos no acreditados.
- Cualquier discrepancia de conciliación o documento sin hash/read-back.
- Ausencia de revisión legal/gestoría y aceptación del propietario.

## 11. Evidencia base disponible al redactar
- Inventario Wix del 22-12-2026: 45 colecciones (16 NATIVE, 29 WIX_APP), 1.230 campos (756 NATIVE, 474 WIX_APP); inventario y muestras limitadas; ledgers propios de TPV/caja/Z/contabilidad/fichajes a cero en el corte.
- Matriz anterior: 756 campos NATIVE cubiertos hacia envelope/ruta, pero no un mapping completo a libro/hoja/columna AEAT/PGC; 474 campos WIX_APP no mapeados indiscriminadamente.
- SharePoint: ocho raíces verificadas; biblioteca canónica; carpeta base de tickets creada y vacía en la ruta examinada.
- Código Z inspeccionado en main SHA `767b736e43161a931ddb619535dbdb2c8bcd4080`: requiere recuento por medio y segundo recuento/motivo cuando no cuadra; no se acreditó job diario a 23:30.
- Power Automate: configuración efectiva no verificada en esta auditoría; no declarar flujos operativos.
- PR #1512 es la rama documental precedente; no está fusionada en la evidencia consultada.

## 12. Normativa y fuentes oficiales de referencia

Las referencias se deben volver a comprobar en cada release. Lista base:
- Ley 58/2003, General Tributaria, art. 29.2.j (integridad de sistemas informáticos).
- RD 1007/2023 (RRSIF), texto consolidado y modificaciones posteriores.
- Orden HAC/1177/2024 (especificaciones SIF, hash, firma, registros, QR).
- RDL 43/2026, de 24-11-2026 (modifica plazo de adaptación de SIF; AEAT informa fecha límite 6-10-2028; introduce régimen voluntario anual de IVA desde 2027 para sujetos elegibles y cambios en pagos fraccionados IRPF).
- RD 1619/2012 (Reglamento de facturación: factura completa/simplificada/rectificativa).
- RD 238/2026 y Orden HAC/1028/2026 (factura electrónica B2B): la Orden se publicó 05-10-2026 y entró en vigor 06-10-2026; plazos de 12 meses (>8 M EUR de volumen de operaciones anterior: 06-10-2027) y 24 meses (resto: 06-10-2028), según ámbito/exclusiones y volumen confirmado.
- Libros de IVA/IRPF: AEAT especificación 2025–2026 V.18.02.2026; XLSX de importación Pre303/Renta WEB ≤4 MB, libros YTD desde 1 de enero, no dividir por trimestre, hojas oficiales exactas (EXPEDIDAS/RECIBIDAS/INGRESOS/GASTOS/BIENES-INVERSIÓN o unificadas). Contrastar diseño y plantilla del ejercicio; el paquete gestoría trimestral no fragmenta el libro legal.
- La obligación B2B no convierte tickets B2C en factura electrónica estructurada; las facturas simplificadas del art. 4 RD 1619/2012 y operaciones del art. 4 RD 238/2026 están excluidas salvo excepciones. Conservar original en sintaxis admitida (UBL/Facturae/EDIFACT/Peppol BIS); la solución pública usa EN16931/UBL y una plataforma privada remite copia fiel UBL simultánea. Para persona física/entidad en atribución IRPF con volumen ≤8 M EUR, la DT tercera concede hasta 12 meses adicionales desde el inicio efectivo para comunicar estados/pagos (previsión 06-10-2029 si inicio 06-10-2028); verificar cómputo.
- Ley 37/1992 IVA y RD 1624/1992 (régimen y libros IVA).
- Ley 35/2006 IRPF y RD 439/2007 (estimación directa/objetiva y libros).
- Orden HAC vigente del método de estimación objetiva del ejercicio, si aplica.
- Código de Comercio art. 25 y RD 1514/2007 PGC, según obligación y alcance confirmado.
- ET art. 34.9 (registro diario de jornada y conservación cuatro años), convenio colectivo aplicable a peluquería en Zaragoza, y normativa de Seguridad Social.
- RGPD (UE) 2016/679 y LO 3/2018 para datos personales.

Fuentes consultadas en este corte:
- AEAT, nota informativa de ampliación SIF: https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/nota-informativa-ampliacion-plazo-adaptacion-facturacion.html
- BOE, RDL 43/2026: https://www.boe.es/eli/es/rdl/2026/11/24/43
- BOE, RD 1007/2023: https://www.boe.es/eli/es/rd/2023/12/05/1007
- BOE, Orden HAC/1177/2024: https://www.boe.es/eli/es/o/2024/10/17/hac1177
- BOE, RD 1619/2012: https://www.boe.es/eli/es/rd/2012/11/30/1619
- BOE, RD 238/2026: https://www.boe.es/eli/es/rd/2026/03/25/238/con
- BOE, Orden HAC/1028/2026: https://www.boe.es/eli/es/o/2026/10/02/hac1028/con
- BOE, Código de Comercio: https://www.boe.es/buscar/act.php?id=BOE-A-1885-6627
- BOE, Estatuto de los Trabajadores: https://www.boe.es/buscar/act.php?id=BOE-A-2015-11430
- AEAT, ámbitos SIF y exclusiones: https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/cuestiones-generales-ambitos-aplicacion.html
- AEAT, modalidades VERI*FACTU/NO VERI*FACTU: https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/cuestiones-generales/modalidades-cumplimiento-obligaciones.html

## 13. Estado de esta entrega
**Documentación de diseño:** creada en rama/PR; pendiente de revisión y checks.
**Implementación:** no realizada por este documento.
**Cumplimiento legal certificado:** NO.
**Release:** NO-GO.
**Siguiente lote autorizado:** reconciliar schemas y productores de los dominios TPV/facturación/caja/Z/laboral/inventario; construir mapping legal completo y lista de campos faltantes; abrir PR de código por dominio tras definir contratos. No activar SIF, AEAT, pagos ni automatizaciones productivas.


## Anexo A. Dossier de implementación detallada (2026-12-22)

La ejecución técnica queda desarrollada en [WIX-SHAREPOINT-IMPLEMENTATION-PLAYBOOK-2026-12-22.md](WIX-SHAREPOINT-IMPLEMENTATION-PLAYBOOK-2026-12-22.md). El registro completo de campos está en [WIX-CMS-FIELD-TO-DESTINATION-REGISTER-2026-12-22.json](WIX-CMS-FIELD-TO-DESTINATION-REGISTER-2026-12-22.json).

El registro contiene 1.230 campos de 45 colecciones (756 NATIVE y 474 WIX_APP). La matriz heredada acredita 756 asignaciones genéricas a envelope/ruta; **no acredita ninguna columna legal/Excel exacta**. Por tanto, el número de campos con columna legal aprobada permanece en cero hasta completar la revisión de régimen, plantilla AEAT, semántica y privacidad. No convertir la existencia de una ruta candidata en permiso de exportación.

La alternativa elegida es Wix-first: Wix persiste el hecho; el backend Wix/Graph realiza la extracción asíncrona y escribe documentos/libros en SharePoint. Power Automate queda limitado a observación, alertas y conciliación read-only sobre manifests/evidencias. El disparador backend y el barrido incremental se validan en Wix Runtime; Excel es una vista reconstruible, no una cola ni un ledger.

Los lotes de implementación Wix/Graph, los flujos auxiliares PA-01…PA-04, criterios PASS/FAIL, recuperación, pruebas de concurrencia, límites Excel Online, mapping por campo y normativa oficial se detallan en el playbook. El estado actual sigue siendo diseño documentado; no se ha configurado ni activado Power Automate ni se ha probado extracción E2E.
