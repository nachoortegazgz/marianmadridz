# Plan oficial de integración y pruebas AEAT / VERI*FACTU — Marian Madrid

**Fecha de revisión:** 2027-01-02  
**Repositorio/base auditada:** `main@20ddf63a51c9f772a0d1661ba084e2c2af387a22`  
**Rama documental:** `docs/aeat-official-test-plan-2027-01-02-v2`  
**Sitio:** Wix Classic / Velo · `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Estado de salida:** PLAN DOCUMENTADO · NO-GO FISCAL · SIN REMISIONES

> Este documento planifica la validación. No es una certificación, dictamen fiscal ni prueba de que el servicio AEAT haya aceptado registros. Ningún test externo, despliegue, cobro, escritura fiscal o remisión se ha ejecutado por crear este plan.

## 1. Decisión ejecutiva

Mantener el producto configurado como **SIF VERI*FACTU**, con Wix como fuente de verdad fiscal y un gateway externo aislado como transporte SOAP/mTLS. La remisión se debe validar primero en el entorno de pruebas AEAT y no habilitar producción hasta completar los gates de este documento.

La arquitectura de varios componentes es admisible según las aclaraciones oficiales de AEAT, pero la conexión entre ellos debe ser indefectible, inmediata y no permitir alteración de la información. Por tanto, Wix, el gateway y su cola técnica no pueden comportarse como sistemas fiscales independientes ni permitir que una factura se emita evitando el registro/flujo obligatorio. La declaración responsable debe describir la composición real del SIF y sus componentes.

**No elegir NO VERI*FACTU como fallback dinámico.** La modalidad debe quedar fijada para la instalación/obligado y no cambiar por factura, sesión o fallo de red. El módulo XAdES y el registro de eventos se mantienen fuera del flujo VERI*FACTU salvo decisión jurídica/arquitectónica posterior y expresa.

## 2. Normativa y calendario vigentes a fecha de revisión

### 2.1 Fuentes normativas

1. [RD 1007/2023, texto consolidado BOE](https://www.boe.es/buscar/act.php?id=BOE-A-2023-24840), modificado, entre otras, por el RD 254/2025, el RDL 15/2025 y el RDL 43/2026.
2. [Orden HAC/1177/2024, BOE](https://www.boe.es/buscar/act.php?id=BOE-A-2024-22138): requisitos técnicos, funcionales y de contenido.
3. [RDL 43/2026, BOE-A-2026-24701](https://www.boe.es/eli/es/rdl/2026/11/24/43), publicado el 25-11-2026; convalidación publicada por [BOE-A-2026-27040](https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-27040) el 24-12-2026.
4. [FAQ oficiales AEAT para desarrolladores, versión 1.4, 14-12-2026](https://sede.agenciatributaria.gob.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/FAQs-Desarrolladores.pdf).
5. [Información técnica AEAT de SIF / VERI*FACTU](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/informacion-tecnica.html).

### 2.2 Calendario: corrección obligatoria de documentación anterior

El RDL 43/2026 modifica la disposición final cuarta del RD 1007/2023: para los obligados tributarios del artículo 3.1, la fecha de adaptación queda vinculada al plazo de la letra b) del apartado 1 de la disposición final cuarta del RD 238/2026 (24 meses desde la entrada en vigor de la orden de desarrollo de la factura electrónica). La Orden HAC/1028/2026 entró en vigor el 06-10-2026. La FAQ AEAT de desarrolladores v1.4 expresa el resultado como **06-10-2028**.

- La fecha anterior 01-01-2027 / 01-07-2027 queda superada para los usuarios afectados por el artículo 3.1.
- La FAQ v1.4 mantiene separadamente el plazo de los productores/comercializadores de SIF: nueve meses desde la entrada en vigor de la Orden HAC/1177/2024, con el tratamiento específico de los contratos de mantenimiento plurianual.
- La fecha 06-10-2028 no debe confundirse con la obligación B2B de factura electrónica ni con las obligaciones de información sobre estados de factura/pago, que tienen su propio calendario.

**Acción jurídica pendiente:** asesoría debe confirmar que Marian Madrid está dentro del artículo 3.1, que no concurre exclusión (por ejemplo, régimen SII u otro supuesto legal), territorio fiscal aplicable, identidad exacta del obligado a expedir, modalidad elegida y si el proyecto actúa solo como SIF de uso propio o también como productor/comercializador. No inferir el régimen fiscal del nombre comercial, dirección pública o ubicación del operador.

### 2.3 Principios sustantivos a convertir en pruebas

- Integridad, conservación, accesibilidad, legibilidad, trazabilidad e inalterabilidad de los registros.
- Encadenamiento correcto y consecutivo de registros; sin borrado ni sustitución silenciosa.
- Separación entre factura/registro fiscal y eventos de pago, caja, reserva o inventario. Un cobro no debe convertirse por sí solo en una factura si no se ha determinado la obligación de facturar y su momento de expedición.
- Alta, subsanación, anulación y rectificación según el Reglamento de facturación y las reglas AEAT. No inferir anulación/rectificación solo por un importe negativo o un reembolso.
- QR tributario y leyenda VERI*FACTU cuando corresponda a la modalidad.
- Certificado electrónico cualificado válido/admitido y facultades de representación para el envío.
- Declaración responsable del productor del SIF. AEAT ofrece especificaciones y pruebas; no sustituye la declaración responsable ni certifica el software por el mero hecho de aceptar un mensaje de prueba.

## 3. Fuentes técnicas oficiales y herramientas de prueba

### 3.1 Índice oficial AEAT

La página [Información técnica](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/informacion-tecnica.html) agrupa los artefactos que se deben controlar por versión:

- Portal de Pruebas externas.
- Diseños de registro.
- WSDL de servicios web.
- Esquemas XSD.
- Documento de validaciones y errores.
- Especificación de remisión voluntaria y sus validaciones.
- Algoritmo de huella/hash.
- Firma electrónica de registros y eventos.
- QR y servicio de cotejo.
- Ejemplos de declaración responsable.

El documento AEAT [Especificaciones de los servicios de remisión voluntaria y validaciones, versión 1.0.3 de 28-07-2025](https://sede.agenciatributaria.gob.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/Veri-Factu_Descripcion_SWeb.pdf) contiene un anexo específico de entorno de pruebas (WSDL/XSD) y otro de producción. Define SOAP 1.1/XML, respuesta síncrona, operaciones, validaciones y un máximo de 1.000 registros por envío.

### 3.2 Endpoints de pruebas VERI*FACTU

- WSDL de pruebas publicado por AEAT:  
  `https://prewww2.aeat.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/SistemaFacturacion.wsdl`
- Endpoint SOAP de pruebas VERI*FACTU con certificado de usuario:  
  `https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP`
- Endpoint SOAP de pruebas con certificado de sello:  
  `https://prewww10.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP`

El WSDL identifica los puertos de pruebas y producción de forma separada. No derivar el endpoint desde el frontend ni aceptarlo como parámetro libre. La versión actual del gateway fija el endpoint de pruebas `prewww1`; la elección entre certificado de usuario y sello requiere confirmar la modalidad de certificado y representación con asesoría/AEAT.

Operaciones VERI*FACTU:
- `RegFactuSistemaFacturacion`: remisión de altas/anulaciones.
- `ConsultaFactuSistemaFacturacion`: consulta de registros presentados, disponible para la remisión voluntaria VERI*FACTU.

Contrato de transporte descrito en el WSDL: SOAP 1.1, document/literal y `SOAPAction=""`. Las respuestas deben validarse y leerse a nivel global y por registro. Los estados globales documentados son `Correcto`, `ParcialmenteCorrecto`, `Incorrecto`; los estados por registro incluyen `Correcto`, `AceptadoConErrores`, `Incorrecto`. No equiparar HTTP 200 con aceptación fiscal.

### 3.3 Portal de Pruebas Externas: alcance y cautela

La página técnica AEAT enlaza el [Portal de Pruebas Externas](https://preportal.aeat.es/PRE-Exteriores/Inicio/Inicio.html). La navegación visible del portal presenta el menú **SPFE — Solución Pública de Facturación Electrónica**, con cliente de servicios web y validación de factura electrónica.

**No confundir SPFE (factura electrónica B2B) con el endpoint SOAP de pruebas VERI*FACTU.** El portal SPFE no sustituye las pruebas de `RegFactuSistemaFacturacion`/ConsultaLR descritas en el WSDL VERI*FACTU. Utilizar el portal solo si el alcance incluye pruebas de factura electrónica B2B/SPFE; no declarar VERI*FACTU validado por haber entrado en SPFE.

Para este proyecto, el ensayo de remisión VERI*FACTU se ejecutará contra el endpoint SOAP de pruebas indicado en el apartado 3.2, con certificado admitido y datos de prueba. La documentación oficial consultada no permite afirmar que el mero acceso al portal SPFE certifique el SIF VERI*FACTU.

### 3.4 Herramientas locales oficiales y del repositorio

- XSD/WSDL AEAT fijados en `docs/integraciones/aeat-artifacts/2026-12-08/official/`, con manifiesto y SHA-256.
- Registry: `src/backend/aeatSchemaRegistry.js`, versión `AEAT-TikeV1.0`.
- Validador offline: `services/aeat_validator/validator.py`, basado en `lxml==5.4.0`, resolución local de imports, `no_network=True`, DTD/entidades deshabilitados y digest del bundle comprobado.
- Generador XML: `src/backend/aeatRecordBuilder.js`.
- SOAP envelope builder: `src/backend/aeatSoap.js`; construye el sobre y exige atestación XSD, pero no realiza HTTP/mTLS.
- QR URL builder: `src/backend/aeatQr.js`; no acredita por sí mismo el encoder gráfico, impresión o lectura física.
- Gateway/worker: `services/aeat_gateway/`; integración Wix en `src/backend/aeatGatewayBridge.js` y `src/backend/aeatGatewayBridge.web.js`.
- CI: `.github/workflows/aeat-validator-tests.yml`; compila bundle XSD, ejecuta tests del validador y gateway y compila Python.

Los tests offline prueban contratos y seguridad local; no son una respuesta real de AEAT ni prueban certificado, mTLS, DNS, despliegue, Wix Runtime o conciliación fiscal.

## 4. Arquitectura objetivo y fronteras

### 4.1 Flujo canónico

```text
Wix TPV / Wix Bookings / Wix Apps
        |
        v
Writer backend autorizado (hechos económicos confirmados)
        |
        v
Snapshot fiscal canónico + clasificación fiscal validada
        |
        v
AeatFiscalLedger (append-only) + AeatFiscalOutbox (idempotente)
        |
        v
aeatGatewayBridge (HMAC, digest, actor, correlation)
        |
        v
Gateway externo TEST_EXTERNAL (Postgres: cola técnica cifrada)
        |
        v
AEAT SOAP preproducción (mTLS / certificado admitido)
        |
        v
Respuesta AEAT -> XSD -> resumen/CSV -> gateway
        |
        v
Wix outbox/ledger: estado, CSV, hash, trazabilidad y conciliación
        |
        v
ConsultaLR si el resultado de envío es incierto
```

Wix mantiene la SSOT fiscal. Postgres del gateway es una cola técnica, no un segundo ledger ni un sistema de decisión fiscal. SharePoint es custodia documental/evidencia posterior y no genera, modifica, firma ni remite registros AEAT.

### 4.2 Controles obligatorios

- Generación de registro solo en backend, desde snapshot fiscal aprobado; nunca confiar en importes, NIF, impuestos, serie o hashes enviados por navegador.
- Ledger append-only; claves deterministas; secuencia fiscal serializada; no recalcular hashes históricos.
- Outbox idempotente y separada del ledger; cada envío vinculado a `ledgerRecordId`, `transactionId`, hash XML y entorno.
- HMAC sobre método/ruta/timestamp/nonce/body digest entre Wix y gateway; anti-replay; TLS; limitación de tamaño/concurrencia; cifrado de payload/CSV en reposo.
- Certificado cliente y clave privada solo en Secret Files/secret manager del worker o HSM; nunca CMS, Wix frontend, GitHub, fixtures o logs.
- Gateway sin endpoint seleccionable por petición; TEST endpoint fijo y arranque fail-closed.
- No reintentar un envío AEAT con resultado ambiguo. Marcar `OUTCOME_UNKNOWN`, realizar ConsultaLR conforme al contrato y pasar a revisión manual si no hay coincidencia concluyente. Nunca enviar otra vez a ciegas.
- Respuesta validada XSD; persistir respuesta global y estados individuales, CSV cuando exista, fecha/hora, hash exacto, versión de esquema y correlation IDs.
- Enviar respetando máximo de 1.000 registros y el control de flujo/tiempo de espera AEAT; no programar un cron que ignore `TiempoEsperaEnvio`.
- El sistema no debe ofrecer un camino alternativo que permita expedir una factura sin el flujo fiscal requerido. Las colas/contingencias deben respetar las instrucciones AEAT y quedar documentadas.
- La identidad del obligado, el NIF, la razón social, el régimen, la serie y los datos de desglose fiscal deben corresponder al emisor real, no al productor del software ni al titular de la cuenta técnica.

## 5. Situación de código y bloqueos observados en el repositorio

### 5.1 Implementado en código (no equivale a Runtime)

- Bundle oficial AEAT/W3C fijado y con SHA-256.
- Validador local XSD con parser seguro.
- Contrato de hash y generador XML de alta/anulación.
- Constructor SOAP 1.1 con comprobación de digest y atestación XSD.
- Builder de URL QR por modalidad/entorno.
- Gateway FastAPI, worker y puente Wix con HMAC, anti-replay, cifrado, cola técnica, control de flujo, respuestas y ConsultaLR.
- Workflow de CI offline para XSD, tests de validador y gateway.

### 5.2 Estado fail-closed verificado en código

`src/backend/internalConfig.js` en la base auditada declara:
- `ENVIRONMENT_MODE=TEST_EXTERNAL`.
- `DEFAULT_ENVIRONMENT=TEST_EXTERNAL`.
- `PRODUCTION_APPROVED=false`.
- `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false`.
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.
- Único entorno permitido: `TEST_EXTERNAL`.

El gateway también requiere explícitamente `AEAT_GATEWAY_ENVIRONMENT=TEST_EXTERNAL`; su API rechaza la remisión si `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED` no está activado en el propio servicio.

### 5.3 Bloqueos que impiden declarar operación

1. **Tenant CMS en conflicto documental:** `services/aeat_gateway/README.md` indica que la lectura Wix usada en Fase 3 devolvió 42 colecciones y no encontró `AeatFiscalLedger`/`AeatFiscalOutbox`. El dossier técnico aportado en esta conversación describe 45 colecciones e incluye ambas. Son cortes distintos y no se deben reconciliar por suposición. Antes de provisionar o ejecutar, realizar read-back actual de Wix: ID/nombre de colección, revisión, campos, índices, permisos y recuento. No crear duplicados ni escribir hasta resolverlo.
2. **Infraestructura no desplegada:** el README del gateway registra que el Blueprint Render falló con `need_payment_info`; no se crearon Postgres/API/worker ni se aceptaron costes.
3. **Certificado y mTLS no probados:** no se acredita un certificado de prueba aceptado por AEAT ni su uso real desde el worker.
4. **Secrets Wix no acreditados:** `MM_AEAT_GATEWAY_URL` y `MM_AEAT_GATEWAY_HMAC_SECRET` requieren configuración tras despliegue y read-back de presencia (sin revelar valores).
5. **Cron desactivado:** no activar hasta que las colecciones y el esquema real estén verificados.
6. **Fiscal mapping pendiente:** la clasificación tributaria, la identidad fiscal, series, desglose, destinatarios y tratamiento de rectificaciones/anulaciones deben proceder de datos confirmados y revisión profesional; no completar con defaults.
7. **QR físico pendiente:** el URL builder no demuestra QR gráfico conforme, lectura, tamaño, quiet zone, impresión ni cotejo.
8. **Wix Runtime y Editor sync no acreditados:** CI verde no acredita sincronización GitHub→Editor ni E2E Wix.
9. **Declaración responsable y revisión legal:** no se ha acreditado la declaración responsable aplicable a la composición/versión real del SIF.

## 6. Plan de pruebas por fases

Las pruebas remotas del apartado 6.5 no se ejecutan sin autorización específica para remitir registros al entorno de pruebas AEAT. Ninguna fase autoriza producción.

### F0 — Congelar baseline y fuentes

- Registrar SHA de `main`, PR abiertas, checks del SHA, versiones de `package.json`, bundle WSDL/XSD y hashes.
- Descargar de nuevo los artefactos oficiales AEAT y comparar SHA/Last-Modified con `manifest.json`. Si cambian, crear versión nueva del bundle; nunca sobrescribir artefactos históricos.
- Confirmar que el WSDL descargado es el de pruebas y distinguir endpoint SOAP `prewww1` de `prewww10`.
- Registrar versiones de FAQ, diseño de registros, validaciones/errores, hash, QR y firma.
- Criterio PASS: manifest reproducible y especificación vigente identificada; FAIL: discrepancia no resuelta o imports externos sin pin.

### F1 — Aplicabilidad y contrato fiscal (asesoría)

Obtener aprobación escrita de:
- Identidad legal y NIF del obligado emisor, domicilio fiscal y territorio.
- Aplicabilidad del RD 1007/2023, exclusiones y relación con SII u obligaciones forales.
- Modalidad VERI*FACTU fijada.
- Identificación del producto SIF, instalación y componentes; responsable de la declaración responsable.
- Series, zona horaria, numeración, fechas, tipo de factura, destinatarios, desglose IVA/otros impuestos, exenciones, facturas simplificadas, rectificaciones y anulaciones.
- Tratamiento de anticipos, pagos parciales, devoluciones, cancelaciones de reservas y ventas TPV.
- Certificado admitido, titularidad, representación y alcance del certificado.
- Criterio de facturación de servicios de peluquería/estética y venta de productos.

Criterio PASS: matriz fiscal aprobada y firmada por asesoría/propietario. No generar XML de negocio antes.

### F2 — Pruebas offline de esquema y seguridad

Ejecutar workflow `AEAT XML validator and gateway tests` en el SHA de la PR, y verificar:
- Integridad del bundle y compilación XSD/WSDL.
- XML válido para RegistroAlta, RegistroAnulacion y sobre RegFactu.
- XML de respuesta de remisión y ConsultaLR.
- Golden fixture y hash AEAT de alta/anulación contra vectores oficiales disponibles.
- Orden, namespaces, cardinalidad, obligatoriedad, límites y UTF-8.
- Negativos: XML mal formado, raíz/namespace incorrecto, DTD/XXE, import remoto, fichero de esquema alterado, digest incorrecto, payload sobredimensionado, NIF inválido, hash previo incorrecto y registros duplicados.
- Parser: estados globales e individuales, CSV, error admisible/no admisible, número de líneas discordante y respuesta malformada.
- Gateway: HMAC incorrecto, nonce repetido, timestamp fuera de ventana, clave ausente, cifrado, replay, idempotencia, conflicto de clave, timeout y `OUTCOME_UNKNOWN`.
- Límite máximo 1.000 registros y espera AEAT.

No marcar PASS hasta tener run ID, SHA exacto, conclusión `success` y logs/artifact del run. Estos tests solo prueban offline.

### F3 — Mapping de negocio y ledger

Con fixtures sintéticos etiquetados `PRUEBA`:
1. Crear snapshot fiscal canónico desde una operación previamente clasificada.
2. Generar XML de alta y verificar que cada campo procede de una fuente de verdad identificada.
3. Comparar hash AEAT con los campos exactos y el registro anterior.
4. Verificar secuencia, lock, idempotencia y ausencia de mutación histórica.
5. Modelar una factura simplificada y una completa solo si la asesoría aprueba las condiciones.
6. Modelar rectificación/anulación con causa y referencia normativa; no usar importe negativo como heurística.
7. Reconciliar importe bruto, bases, cuotas, total y moneda con el documento/fuente económica.
8. Verificar que un error fiscal no genera asiento/registro corregido silenciosamente ni revierte una venta/pago ya confirmado.

PASS: XML, snapshot, hash y ledger coinciden; cada dato tiene procedencia; replay no duplica; FAIL: default fiscal, diferencia de céntimos, hueco de secuencia o cambio retroactivo.

### F4 — Gateway local sin AEAT

- Levantar API/worker en entorno local de CI con base Postgres efímera y certificados de prueba simulados solo para pruebas unitarias del transporte.
- Verificar autenticación Wix→API, anti-replay, cifrado y estados de trabajo.
- Confirmar que sin certificado mTLS el worker no reclama ni envía.
- Confirmar que endpoint productivo no es configurable ni alcanzable desde la configuración de pruebas.
- Simular respuesta de éxito, parcial, rechazo, SOAP Fault, timeout antes/después de enviar, respuesta no parseable, caída de DB y lease expirado.
- Verificar que solo se reenvía el POST Wix→gateway con la misma idempotency key; nunca se reenvía ciegamente el SOAP AEAT incierto.
- Verificar ConsultaLR y revisión manual en `SinDatos`/conflicto.

PASS: recuperación determinista y cero duplicados; sin conexión real a AEAT.

### F5 — Infraestructura aislada y tenant readiness

Antes de desplegar:
- Read-back Wix actual de `AeatFiscalLedger` y `AeatFiscalOutbox`, esquema completo, permisos, índices, hooks y writers; resolver la contradicción del apartado 5.3.
- Provisionar solo si no existen y con contrato revisado; no alterar datos ni permisos de otras colecciones.
- Desplegar API, Postgres y worker en proyecto/entorno dedicado, región aprobada, acceso mínimo y auto-deploy apagado.
- Confirmar que no hay URL de producción ni configuración de producción en env vars.
- Cargar certificado de pruebas y clave privada como secret files exclusivos del worker; comprobar permisos, vigencia, cadena y titularidad.
- Configurar HMAC/URL en Wix Secrets Manager; read-back solo de presencia y metadatos, nunca del valor.
- Mantener cron/job apagado hasta superar el test manual y el read-back.
- No reutilizar Postgres ni servicios de otra aplicación.

PASS: health check, configuración, certificado y mTLS verificados sin remitir registros; coste/recursos aprobados por propietario.

### F6 — Pruebas oficiales AEAT TEST_EXTERNAL (requiere autorización separada)

Precondiciones:
- F1–F5 PASS.
- Autorización explícita para enviar registros de prueba a AEAT TEST_EXTERNAL.
- Certificado electrónico cualificado/admitido y representación válidos para el entorno de pruebas.
- Datos fiscales sintéticos y series identificadas como prueba, sin PII real de clientes.
- Un único operador supervisando la campaña; cron y lotes automáticos desactivados.

Orden de ejecución:
1. Conectividad TLS/mTLS y operación SOAP con payload de prueba mínimo.
2. Un RegistroAlta de prueba válido; guardar respuesta íntegra de forma protegida, estado global/individual y CSV.
3. ConsultaLR del registro recién presentado; verificar coincidencia exacta de NIF, número, fecha y huella cuando corresponda.
4. Un RegistroAnulacion de prueba correctamente relacionado; verificar la respuesta y consulta posterior.
5. Casos negativos en el entorno de pruebas: XSD incorrecto, campo obligatorio ausente, fecha/importe inválido, huella errónea y duplicado, usando solo los casos autorizados y evitando saturar el servicio.
6. Respuesta parcial y `AceptadoConErrores`; confirmar que se detecta el error por línea y no se interpreta como aceptación completa.
7. Simular timeout de cliente después de transmitir; marcar `OUTCOME_UNKNOWN`, ejecutar ConsultaLR y resolver sin segundo envío automático.
8. Confirmar que las pruebas no alcanzan ningún endpoint de producción.

La AEAT especifica un máximo de 1.000 registros por envío; la campaña inicial debe usar un registro por envío para facilitar trazabilidad y diagnóstico. No hacer pruebas masivas contra el portal/servicio de pruebas.

PASS: aceptación AEAT por registro, consulta posterior consistente y conciliación Wix↔gateway↔AEAT. La aceptación en pruebas no equivale a certificación ni a GO productivo.

### F7 — QR y documento físico

- Generar URL con los cuatro parámetros exactos: `nif`, `numserie`, `fecha`, `importe`, codificados conforme a la especificación AEAT.
- Confirmar endpoint según modalidad y entorno; no imprimir parámetro opcional de depuración.
- Generar símbolo QR según especificación AEAT/ISO aplicable; validar nivel de corrección, quiet zone y tamaño físico.
- Probar impresión real en el hardware definitivo, contraste y lectura con varios lectores/dispositivos.
- Abrir el QR contra servicio oficial de cotejo de pruebas; verificar que NIF, número, fecha e importe identifican el registro esperado.
- No utilizar datos reales de cliente ni QR de producción.

PASS: lectura fiable del artefacto impreso y cotejo oficial de prueba; URL correcta sin filtración a terceros.

### F8 — Wix Runtime y reconciliación E2E

Solo tras demostrar aislamiento real de datos, contención de automatizaciones/notificaciones y autorización de escrituras QA:
- Operación de prueba desde un writer autorizado.
- Read-back del snapshot, ledger y outbox por ID.
- Envío al gateway y read-back del job.
- Respuesta AEAT validada y read-back en Wix.
- ConsultaLR y conciliación por identidad fiscal, serie, fecha, huella y CSV.
- Repetición idempotente de la misma operación.
- Verificar que una misma factura no genera dos registros ni que un reembolso crea una factura incorrecta.
- Evidencia correlacionada por `operationId`, `traceId`, `ledgerRecordId`, `transactionId` y hash. No registrar XML completo, NIF, certificado, tokens o PII en logs.

PASS: persistencia, entrega, lectura posterior y conciliación en cada salto. Si el Wix Draft comparte CMS LIVE, esta fase queda BLOCKED; no usarlo como sandbox.

### F9 — Release fiscal y operación

No habilitar hasta:
- Aplicabilidad y mapping fiscal aprobados.
- Declaración responsable del SIF y de los componentes/versión real, con datos del productor y descripción funcional.
- WSDL/XSD/validaciones/hash/QR actualizados y fijados.
- Suite offline y campaña externa PASS sobre el mismo SHA/versión.
- Certificado, mTLS, representación, rotación y revocación probados.
- CMS, permisos, índices, locks, outbox, conciliación y observabilidad aceptados.
- QR/documento físico aprobado.
- Política de contingencia, retención, exportación y soporte aprobada.
- Revisión legal/asesoría y autorización del propietario para activar cada efecto.

Producción requiere un cambio separado, revisado y autorizado. No habilitar endpoint productivo, certificado productivo, flags, cron o jobs en esta PR documental.

## 7. Matriz de pruebas y evidencia mínima

| ID | Prueba | Herramienta | Evidencia obligatoria | Estado actual |
|---|---|---|---|---|
| AEAT-01 | SHA/compilación bundle XSD/WSDL | `validate_aeat_xsd_bundle.py` / CI | Run ID + SHA + manifest | CI workflow existe; nuevo run no ejecutado aquí |
| AEAT-02 | XML de alta/anulación válido y negativo | `services/aeat_validator` | Tests + fixtures + logs sanitizados | Implementado en repo; ejecución actual pendiente |
| AEAT-03 | Hash oficial alta/anulación | Tests Node | Vectores oficiales y SHA | Implementado según SSOT; reejecución pendiente |
| AEAT-04 | SOAP envelope/response XSD | Validador + gateway tests | Request digest + response digest | Contratos implementados; test externo pendiente |
| AEAT-05 | HMAC/anti-replay/idempotencia | Gateway tests | Casos PASS/FAIL + logs sanitizados | Tests implementados; ejecución actual pendiente |
| AEAT-06 | mTLS real | Worker + AEAT test endpoint | Cert metadata no sensible + handshake | NOT RUN |
| AEAT-07 | Remisión VERI*FACTU prueba | AEAT preproducción | Respuesta AEAT + CSV cifrado + correlación | NOT RUN |
| AEAT-08 | ConsultaLR | AEAT preproducción | Respuesta consulta y coincidencia | NOT RUN |
| AEAT-09 | QR/cotejo/impresión | Encoder + impresora + AEAT | Imagen/medidas/lectura/cotejo | URL builder; físico NOT RUN |
| AEAT-10 | Wix ledger/outbox E2E | Wix Runtime | Insert/read-back y conciliación | BLOCKED/NOT RUN |
| AEAT-11 | Declaración responsable y release | Asesoría/propietario | Documento aprobado por versión | NOT RUN |

Cada ejecución debe etiquetarse como PASS, FAIL, BLOCKED o NOT RUN. No sustituir pruebas faltantes por mocks, simulaciones locales o declaraciones de intención.

## 8. Criterios de parada inmediata

Detener la campaña y mantener NO-GO ante cualquiera de estos supuestos:
- Certificado no admitido, expirado, revocado o titular/representación no acreditados.
- Endpoint de producción, dominio desconocido o modo no TEST_EXTERNAL.
- Falta de snapshot fiscal completo o de mapeo tributario aprobado.
- Diferencia entre hash local y AEAT, registro previo desconocido o hueco de secuencia.
- Timeout/resultado incierto sin ConsultaLR y reconciliación concluyente.
- Respuesta XSD inválida, CSV ausente cuando proceda, estados globales/individuales discordantes.
- Duplicidad de ledger/outbox, falta de índices o permisos más amplios de lo previsto.
- PII/secretos en logs, artefactos o repositorio.
- CMS compartido con datos reales o automatizaciones que puedan notificar clientes.
- Cualquier intento de modificar registros históricos, borrar evidencia o convertir una prueba en factura real.

## 9. Acciones priorizadas y definición de terminado

**P0 — antes de cualquier envío externo**
1. Corregir el calendario legal en la documentación canónica (este documento).
2. Resolver aplicabilidad fiscal, identidad emisor y modalidad con asesoría.
3. Read-back Wix de colecciones y permisos; resolver conflicto 42 vs 45 y confirmar ledger/outbox sin duplicar.
4. Completar mapping fiscal y validar DTO/XML con fuentes de negocio confirmadas.

**P1 — antes de campaña AEAT**
5. Ejecutar CI AEAT sobre el SHA exacto y revisar artefactos.
6. Desplegar gateway/Postgres aislados tras aprobación de coste.
7. Certificado admitido, mTLS, secretos y read-back.
8. Prueba SOAP de un registro en TEST_EXTERNAL con autorización específica.

**P2 — antes de aceptación MVP fiscal**
9. ConsultaLR, recuperación de incertidumbre y conciliación end-to-end.
10. QR físico y cotejo.
11. Declaración responsable, aceptación legal y release gates.

**Definición de terminado:** todos los AEAT-01…AEAT-11 en PASS con evidencias identificables, sin flags productivos activados por defecto, sin cambios de históricos, con declaración responsable/revisión fiscal y autorización expresa de activación. Hasta entonces: **NO-GO fiscal**.

## 10. Fuentes oficiales de consulta

- [AEAT — Información técnica SIF/VERI*FACTU](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/informacion-tecnica.html)
- [AEAT — FAQ desarrolladores v1.4, 14-12-2026](https://sede.agenciatributaria.gob.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/FAQs-Desarrolladores.pdf)
- [AEAT — Especificación remisión voluntaria, versión 1.0.3, 28-07-2025](https://sede.agenciatributaria.gob.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/Veri-Factu_Descripcion_SWeb.pdf)
- [AEAT — WSDL de pruebas TikeV1.0](https://prewww2.aeat.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/SistemaFacturacion.wsdl)
- [AEAT — Portal de Pruebas Externas](https://preportal.aeat.es/PRE-Exteriores/Inicio/Inicio.html)
- [BOE — RD 1007/2023 consolidado](https://www.boe.es/buscar/act.php?id=BOE-A-2023-24840)
- [BOE — Orden HAC/1177/2024](https://www.boe.es/buscar/act.php?id=BOE-A-2024-22138)
- [BOE — RDL 43/2026](https://www.boe.es/eli/es/rdl/2026/11/24/43)
- [BOE — RD 238/2026](https://www.boe.es/buscar/act.php?id=BOE-A-2026-7295)
- [AEAT — SPFE y calendario B2B](https://www3.agenciatributaria.gob.es/Sede/todas-noticias/2026/octubre/7/solucion-publica-facturacion-electronica.html)

---
**Historial:** 2027-01-02 — primera versión del plan, elaborada desde documentación oficial AEAT/BOE y lectura de `main`. No se ejecutó ningún test remoto ni se habilitó comunicación externa.
