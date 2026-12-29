# Veri*Factu — inventario de placeholders y datos a recopilar

**Corte:** 2026-12-08  
**Ámbito:** fixtures locales de PRUEBA; no son datos de Marian Madrid ni de un obligado tributario real.  
**Regla:** ningún valor de esta lista se debe copiar a `MapaStaff.CONFIG_SISTEMA_FISCAL`, facturas reales, Wix Live ni peticiones de remisión AEAT.

## 1. Placeholders ya utilizados

### 1.1 Fixture de configuración fiscal `verifactu-prueba-config.json`

Este fixture está en la rama de trabajo de PR #1045 (`feat/verifactu-integration`), no en configuración Live.

| Campo | Placeholder actual | Dato real que habrá que recopilar |
|---|---|---|
| `taxId` | `PRUEBA-NIF-NO-VALIDO` | NIF del obligado a expedir facturas, comprobado |
| `legalName` | `PRUEBA - RAZON SOCIAL PENDIENTE` | Denominación legal exacta del titular |
| `sistemaInformaticoNombre` | `PRUEBA - MARIAN MADRID SIF` | Nombre comercial/técnico del producto SIF conforme al registro |
| `idSistemaInformatico` | `MM` | Identificador de software definitivo de dos caracteres alfanuméricos, asignado por el productor |
| `verifactuVersion` | `PRUEBA-0.0.0` | Versión exacta desplegada del SIF |
| `numeroInstalacion` | `PRUEBA-INSTALACION-001` | Identificador estable de la instalación |
| `tipoUsoPosibleSoloVerifactu` | `true` | Valor declarado por el productor según el uso posible del producto |
| `tipoUsoPosibleMultiOT` | `false` | Valor declarado por el productor según soporte multiobligado |
| `indicadorMultiplesOT` | `false` | Indicador que corresponda a la instalación/uso real |
| `fechaInicioVerifactu` | `PRUEBA-FECHA-INICIO-PENDIENTE` | Fecha real de comienzo en modalidad VERI*FACTU, cuando proceda |
| `productionActivationAt` | `null` | No se cumplimenta hasta la autorización de activación |
| `environment` | `TEST_EXTERNAL` | Entorno seleccionado explícitamente; no implica autorización de envío |
| `mode` | `VERIFACTU` | Modalidad elegida tras confirmación fiscal |
| `fiscalWritersEnabled` | `false` | Habilitación solo tras gates y aprobación |
| `aeatSubmissionEnabled` | `false` | Habilitación solo para pruebas autorizadas/producción según release gate |
| `productionEnabled` | `false` | Debe permanecer apagado hasta aprobación expresa |

Los indicadores booleanos del fixture de configuración no son directamente el XML AEAT. El XML exige valores `S`/`N`; la traducción final debe proceder de la declaración técnica del productor y no de copiar estos ejemplos.

**Validación obligatoria del fixture:** `taxId=PRUEBA-NIF-NO-VALIDO` es deliberadamente inválido y debe ser rechazado por el validador compartido del proyecto. Mantener una prueba que compruebe ese rechazo. Los NIF ficticios de nueve caracteres del fixture XML pueden superar únicamente la restricción léxica del XSD; eso no los convierte en NIF materialmente válidos.

### 1.2 Fixture XML local `aeat-reg-factu-prueba.xml`

Se usa para probar serialización y XSD. Los NIF ficticios tienen nueve caracteres para superar únicamente la restricción léxica del XSD; no se afirma que sean NIF válidos ni deben remitirse a AEAT.

| Campo | Placeholder local |
|---|---|
| NIF del obligado | `B00000001` |
| Razón social del obligado | `PRUEBA - OBLIGADO EMISOR` |
| NIF del destinatario | `C00000001` |
| Nombre del destinatario | `PRUEBA - CLIENTE` |
| Serie/número | `PRUEBA-SERIE-0001` |
| Fecha expedición / operación | `08-12-2026` |
| Tipo de factura | `F1` |
| Descripción | `PRUEBA - SERVICIO DE PELUQUERIA` |
| Base imponible | `100.00` |
| Tipo impositivo | `21.00` |
| Cuota | `21.00` |
| Cuota total | `21.00` |
| Importe total | `121.00` |
| Impuesto / régimen / calificación | `01 / 01 / S1` — ejemplo de estructura, no clasificación tributaria aprobada |
| Productor del SIF | `PRUEBA - PRODUCTOR SIF` |
| NIF productor | `B00000001` |
| Nombre del software | `PRUEBA MM SIF` |
| ID software | `MM` |
| Versión | `PRUEBA-0.0.0` |
| Número instalación | `PRUEBA-INSTALACION-001` |
| Flags XML de uso | `N / N / N` — valores de prueba XSD, no declaración del productor |
| Fecha/hora generación | `2026-12-08T12:00:00+01:00` |
| Cadena | `PrimerRegistro=S` |
| Huella | SHA-256 calculada por el módulo con los valores anteriores |

Las pruebas unitarias generan además un `RegistroAnulacion` enlazado a la huella de la factura sintética. No se crea ni remite ninguna anulación real.

## 2. Datos reales que debe recopilar Marian / asesoría / productor

### Identidad del obligado tributario
- NIF y denominación legal exacta.
- Domicilio fiscal y datos registrales que procedan.
- Forma jurídica y régimen tributario; confirmar si el obligado es contribuyente del Impuesto sobre Sociedades o persona física en IRPF.
- Representante autorizado, si existe, y su NIF/identificación.

### Identidad del productor y del SIF
- Identidad legal del productor/desarrollador y su NIF o identificador extranjero admitido.
- Nombre exacto del sistema, versión liberada, identificador de dos caracteres y número de instalación.
- Declaración documentada del productor para los tres indicadores de uso del SIF.
- Fecha y versión del despliegue que se va a declarar.
- Declaración responsable y evidencia de versión/huella del software.

### Datos de facturación y fiscalidad
- Series y reglas de numeración definitivas.
- Tipos de factura que se emitirán (F1/F2 y, si aplica, F3/R1–R5).
- Identificación del destinatario y reglas para facturas simplificadas.
- Descripción de operaciones.
- Tipos de impuesto, régimen, calificación/exención, bases, cuotas, recargos y retenciones que realmente correspondan.
- Tratamiento de anticipos, descuentos, devoluciones, rectificaciones y anulaciones.
- Ejemplos anonimizados de facturas y asientos aprobados por asesoría para cada caso.

### Cadena y remisión
- Snapshot fiscal aprobado que origina cada registro.
- Huella AEAT anterior, identificador y fecha de factura anterior.
- Fecha/hora de generación con zona horaria.
- Identidad del presentador/representante y certificado electrónico admitido para las pruebas externas.
- Custodia del certificado y clave privada en el servicio externo/HSM; nunca en Wix, CMS, GitHub o frontend.
- Identificador de petición, respuestas globales y por registro, códigos AEAT y política de reintentos.

### QR y soporte físico
- NIF, serie/número, fecha de expedición e importe total de la factura emitida.
- Endpoint QR de modalidad y entorno confirmados en la especificación AEAT vigente.
- Tamaño, nivel de corrección, quiet zone, leyenda y resultado de lectura en la impresora/ticket reales.

## 3. Qué puede validarse con placeholders y qué no

| Validación | Con placeholders | Requiere datos reales |
|---|---:|---:|
| Serialización XML, escaping y orden de campos | Sí | No |
| XSD local fijado, cardinalidad y namespaces | Sí | No |
| Cálculo determinista de hash con vectores sintéticos | Sí | No |
| Rechazo de campos ausentes/desconocidos | Sí | No |
| Rechazo del NIF placeholder por el validador compartido | Sí | No |
| Pruebas de idempotencia/outbox con claves sintéticas | Sí | No |
| Validez material del NIF y coherencia censal | No | Sí |
| Validaciones de negocio y aceptación por AEAT | No | Sí |
| Autenticación del portal externo / SOAP | No | Certificado autorizado |
| QR de una factura real | No | Sí |
| Declaración responsable y habilitación productiva | No | Sí |

## 4. Portal oficial de pruebas externas AEAT

El portal oficial es https://preportal.aeat.es/. La AEAT indica que requiere autenticación mediante certificado electrónico, que los registros presentados quedan en la base de datos de pruebas sin trascendencia tributaria y que el entorno está destinado a pruebas puntuales, no a validaciones masivas ni a procesos integrados de producción.

Por tanto, el sistema queda preparado para validar localmente los fixtures y construir solicitudes en `TEST_EXTERNAL`, pero la prueba externa real queda pendiente de disponer del certificado autorizado y de los datos fiscales reales aprobados. No se enviarán los NIF ficticios de este inventario.

## 5. Restricciones vigentes

- Todos los fixtures están marcados como PRUEBA y fuera de la configuración fiscal activa.
- El backend operativo ya no incluye el modo `LOCAL_FIXTURE` ni un wrapper de remisión local. El builder de runtime admite exclusivamente `TEST_EXTERNAL` y exige snapshot canónico reconciliado; el XML de PRUEBA se conserva como fixture estático para validación XSD.
- El transporte SOAP actual es un constructor de petición, no un cliente HTTP/mTLS desplegado.
- No se permite pasar un fixture local al relay ni usarlo como factura emitida.
- La integración con writers queda pendiente hasta cerrar el DTO fiscal canónico y el encadenamiento AEAT independiente.
- No se modifican los registros históricos ni la cadena interna del TPV.

## 6. Fuentes oficiales

- [AEAT — Información técnica, portal de pruebas, XSD, WSDL, hash, QR y validaciones](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/informacion-tecnica.html).
- [Portal AEAT de preproducción](https://preportal.aeat.es/).
- [Orden HAC/1177/2024 — BOE](https://www.boe.es/buscar/act.php?id=BOE-A-2024-22138).
- [AEAT — Modalidades de cumplimiento](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/cuestiones-generales/modalidades-cumplimiento-obligaciones.html).
- [AEAT FAQ — fechas de entrada en vigor y periodo de pruebas](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/cuestiones-generales-objeto.html).
