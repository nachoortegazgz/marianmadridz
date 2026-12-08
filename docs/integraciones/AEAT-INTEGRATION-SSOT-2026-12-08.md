# AEAT / VERI*FACTU — Registro SSOT de especificaciones e integración

**Corte:** 2026-12-08  
**Integrado en `main`:** contratos iniciales PR #1040 y XSD/validador PR #1041; último commit `b0bd055412e3173a10dbdbd5f1222251e85500b6`  
**Estado:** contratos, XSD/WSDL fijados y biblioteca validadora integrados; CI offline SUCCESS; NO-GO fiscal / no desplegado / no remitido.  
**Fuentes:** BOE, sede electrónica AEAT y especificaciones oficiales enlazadas abajo. El ADR XAdES aportado por el propietario se ha usado como propuesta de arquitectura, no como prueba de implementación ni como autoridad normativa.

> Este documento fija qué fuente es SSOT para cada elemento, qué está implementado y qué evidencia falta. No declara certificación ni cumplimiento normativo del 100 %.

## 1. Jerarquía SSOT

1. **Normativa legal SSOT:** texto consolidado publicado en BOE. La Orden HAC/1177/2024 y el RD 1007/2023 gobiernan obligaciones, contenido, conservación, modalidades y representación. La asesoría debe confirmar aplicabilidad, territorio, régimen y emisor.
2. **Especificación técnica SSOT por elemento:** para cada artefacto técnico AEAT, la versión publicada por AEAT en su sede/desarrolladores es la única fuente de verdad de su ámbito (XSD/WSDL, hash, firma, QR, validaciones y respuestas). Los contratos del proyecto adaptan estas reglas; nunca las sustituyen.
3. **SSOT del hecho económico:** Wix Apps gobierna sus entidades nativas; Wix CMS/DAL y los writers canónicos del proyecto gobiernan las entidades propias. El registro fiscal debe derivarse de un snapshot inmutable de los hechos aprobados, no de datos del navegador ni de proyecciones.
4. **SSOT del código y del mapping de integración:** GitHub `main` gobierna el código integrado. Este documento y los contratos `src/backend/aeat*.js` gobiernan el mapping técnico del proyecto, versionado y trazabilidad, subordinados a BOE/AEAT.
5. **Capa 3 SharePoint:** custodia evidencias minimizadas después de su validación. Nunca genera, firma, remite ni modifica registros AEAT.

## 2. Modalidad fiscal decidida y efecto sobre la firma

El dossier de producto `docs/architecture/VERIFACTU-QR-IMPLEMENTATION-DOSSIER.md` documenta la decisión de producto: **SIF propio en Wix Velo, modalidad VERI*FACTU**, condicionada a la confirmación de aplicabilidad y al cumplimiento de los gates.

La AEAT distingue:
- **VERI*FACTU:** remisión inmediata de los registros de facturación; no exige firma XAdES individual de cada registro ni obliga a generar registros de evento adicionales.
- **NO VERI*FACTU:** conservación sin remisión ordinaria, con obligaciones adicionales; debe firmar todos los registros que genere (alta, anulación y evento) mediante XAdES Enveloped y conservar el registro de eventos.

Por tanto, el adaptador XAdES del ADR aportado queda como capacidad aislada para NO VERI*FACTU o firma voluntaria expresa. No se convierte en requisito de la modalidad VERI*FACTU elegida. No se custodiarán claves privadas en Wix CMS, frontend, repositorio, fixtures ni logs.

Fuentes:
- [AEAT FAQ — Firma](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/firma.html)
- [AEAT — Modalidades de cumplimiento](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/cuestiones-generales/modalidades-cumplimiento-obligaciones.html)
- [Orden HAC/1177/2024, art. 14](https://www.boe.es/buscar/act.php?id=BOE-A-2024-22138)

## 3. Registro de especificaciones oficiales por elemento

| Elemento | Fuente técnica AEAT SSOT | Versión / identificación comprobada | Estado local |
|---|---|---|---|
| XML de remisión y operaciones | [Descripción de servicios de remisión](https://www.agenciatributaria.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/Veri-Factu_Descripcion_SWeb.pdf) | 1.0.3 · 28-07-2025 | Leído; no implementado |
| WSDL | [SistemaFacturacion.wsdl](https://prewww2.aeat.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/SistemaFacturacion.wsdl) | Namespace TikeV1.0 | Vendorizado; SHA-256 fijado |
| XSD envío | [SuministroLR.xsd](https://prewww2.aeat.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/SuministroLR.xsd) | Namespace TikeV1.0; hasta 1.000 registros por lote | Vendorizado; SHA-256 fijado |
| XSD tipos comunes | [SuministroInformacion.xsd](https://prewww2.aeat.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/SuministroInformacion.xsd) | Namespace TikeV1.0; importa XMLDSig | Vendorizado; SHA-256 fijado |
| XSD respuesta | [RespuestaSuministro.xsd](https://prewww2.aeat.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/RespuestaSuministro.xsd) | Namespace TikeV1.0 | Vendorizado; SHA-256 fijado |
| XSD consulta | [ConsultaLR.xsd](https://prewww2.aeat.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/ConsultaLR.xsd) | Namespace TikeV1.0 | Vendorizado; SHA-256 fijado |
| XSD respuesta consulta | [RespuestaConsultaLR.xsd](https://prewww2.aeat.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/RespuestaConsultaLR.xsd) | Namespace TikeV1.0 | Vendorizado; SHA-256 fijado |
| XSD eventos SIF | [EventosSIF.xsd](https://prewww2.aeat.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/EventosSIF.xsd) | Namespace TikeV1.0; NO VERI*FACTU | Vendorizado; SHA-256 fijado |
| XSD validación de registro no verificable | [RespuestaValRegistNoVeriFactu.xsd](https://prewww2.aeat.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/RespuestaValRegistNoVeriFactu.xsd) | Namespace TikeV1.0 | Pendiente de verificar URL/artefacto; no incluido en el bundle fijado |
| Hash de facturación y eventos | [Especificación hash AEAT](https://www.agenciatributaria.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/Veri-Factu_especificaciones_huella_hash_registros.pdf) | 0.1.2 · 27-08-2024 · SHA-256 | Alta/anulación con vectores oficiales; evento implementado con test contractual propio |
| Firma XAdES | [Especificación de firma AEAT](https://www.agenciatributaria.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/Espec-Tecnicas/EspecTecGenerFirmaElectRfact.pdf) | 0.1.5 · 06-03-2025 | Contrato de hand-off; no firma real |
| QR y URL | [Especificación QR AEAT](https://www.agenciatributaria.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/DetalleEspecificacTecnCodigoQRfactura.pdf) | 0.5.0 · 10-12-2025 | URL modo/entorno; QR gráfico/impresión pendientes |
| Validaciones y errores | [Documento de validaciones y errores](https://www.agenciatributaria.es/AEAT.desarrolladores/Desarrolladores/_menu_/Documentacion/Sistemas_Informaticos_de_Facturacion_y_Sistemas_VERI_FACTU/Validaciones_y_errores/Validaciones_y_errores.html) | 1.2.2 (enlace AEAT consultado) | Pendiente incorporar catálogo y mapping |
| Normativa | [RD 1007/2023 consolidado](https://www.boe.es/eli/es/rd/2023/12/05/1007/con) · [Orden HAC/1177/2024](https://www.boe.es/buscar/act.php?id=BOE-A-2024-22138) | Texto BOE vigente | SSOT legal |

**Control de integridad completado para el bundle indicado:** los XSD/WSDL se descargaron directamente desde los dominios oficiales el 2026-12-08 y se guardaron sin modificar en `docs/integraciones/aeat-artifacts/2026-12-08/official/`. Cada fichero tiene SHA-256, tamaño, URL de origen y Last-Modified en `manifest.json`; `SHA256SUMS` permite repetir la comprobación. El WSDL se parseó y se verificaron las operaciones y el endpoint externo de pruebas. Los seis XSD AEAT y el XSD XMLDSig W3C se compilaron con lxml 5.4.0 en modo offline, con `no_network=True`, `load_dtd=False` y `resolve_entities=False`; el único import externo W3C se resolvió al fichero local. El XSD W3C conserva su DOCTYPE original, pero no se carga ni se resuelve. El digest del bundle XSD (orden de nombres + hashes SHA-256, UTF-8/LF) es `56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512`. Esto acredita compilación de esquemas, no validación de XML de negocio ni aceptación AEAT.

## 4. Contratos técnicos que deben cumplirse

### 4.1 Hash
- SHA-256 sobre UTF-8 de la cadena exacta de campos, nombres y orden publicados por AEAT.
- Salida hexadecimal mayúscula de 64 caracteres.
- Alta, anulación y evento usan subconjuntos distintos.
- El hash AEAT no es el hash interno de `securityEngine`; no recalcular ni migrar históricos.
- Para un primer registro, la cadena incluye `Huella=` / `HuellaEvento=` vacío, según el caso.

### 4.2 XML / SOAP
- Usar los namespaces, secuencias, tipos, enumeraciones y límites de los XSD fijados.
- El WSDL 1.0.3 publica SOAP 1.1 document/literal; el endpoint de pruebas VERI*FACTU es `https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP`. La operación usa `SOAPAction` vacío y `Content-Type: text/xml; charset=utf-8`.
- El contrato del proyecto admite como máximo 1.000 registros de remisión por solicitud, conforme a `SuministroLR.xsd`.
- El WSDL define SOAP 1.1 document/literal y operaciones `RegFactuSistemaFacturacion` y `ConsultaFactuSistemaFacturacion` para el servicio VERI*FACTU.
- Límite del esquema de envío: máximo 1.000 registros por mensaje.
- Procesar respuesta global y respuesta por registro; estados globales `Correcto`, `ParcialmenteCorrecto`, `Incorrecto`; estados por registro `Correcto`, `AceptadoConErrores`, `Incorrecto`.
- El servicio de remisión requiere certificado/autenticación y transporte HTTPS según los contratos AEAT. La autenticación mTLS debe quedar en un adaptador aislado si Wix Runtime no puede demostrar soporte suficiente.
- El intervalo/control de flujo se toma de la respuesta y de la especificación vigente; no fijar un cron independiente que ignore `TiempoEsperaEnvio`.

### 4.3 Firma
- XAdES Enveloped, clase básica con política EPES AGE según especificación AEAT 0.1.5.
- OID `urn:oid:2.16.724.1.3.1.1.2.1.9`; RSA/SHA-256 preferente; SHA-256 para digest del registro. El SHA-1 documentado se aplica al digest de la política AGE, no al registro.
- Firmar solo el nodo `RegistroAlta`, `RegistroAnulacion` o `RegistroEvento`, nunca los contenedores superiores.
- Canonicalización C14N 1.0: `http://www.w3.org/TR/2001/REC-xml-c14n-20010315`.
- `SignatureMethod`: `http://www.w3.org/2001/04/xmldsig-more#rsa-sha256`.
- `DigestMethod`: `http://www.w3.org/2001/04/xmlenc#sha256`; transform Enveloped: `http://www.w3.org/2000/09/xmldsig#enveloped-signature`.
- Namespace XAdES del ejemplo AEAT: `http://uri.etsi.org/01903/v1.3.2#`.
- Certificado cualificado de prestador de confianza admitido, vigente y no revocado en la fecha del registro; titular obligado emisor o representante autorizado. La especificación AEAT indica RSA con clave mínima de 1.024 bits; el proyecto puede fijar una política de seguridad más estricta, pero nunca inferior.
- La respuesta del firmador debe aportar evidencia verificable de validación XSD, firma, política, cadena/TSL, vigencia/revocación, titularidad y tamaño de clave. La aserción del proveedor no sustituye un validador independiente.
- Clave no exportable en HSM/KMS/TSP; Wix no recibe clave privada ni PFX.
- La firma no equivale a remisión ni a aceptación AEAT.

### 4.4 QR
- URL con exactamente cuatro parámetros obligatorios: `nif`, `numserie`, `fecha`, `importe`; UTF-8 URL encoding.
- VERI*FACTU y NO VERI*FACTU usan endpoints distintos.
- Símbolo ISO/IEC 18004:2015, nivel M, 30–40 mm; quiet zone mínimo 2 mm (recomendado 6 mm), texto «QR tributario:» y leyenda VERI*FACTU solo en la modalidad verificable.
- El parámetro opcional `formato=json` nunca se incluye en el QR impreso.

## 5. Implementación presente en la rama de trabajo

- `aeatHash.js`: mantiene los builders Alta/Anulación con vectores oficiales AEAT v0.1.2 y añade la cadena/hash de RegistroEvento siguiendo los campos/orden oficiales. No se ha conectado a writers ni recalculado históricos. El documento hash AEAT no publica un vector golden de evento; su test actual es contractual propio, no vector oficial.
- `aeatSchemaRegistry.js`: fija versión `AEAT-TikeV1.0`, digest de bundle XSD `56D33F...` y hashes por fichero; el código rechaza versiones/digests no fijados.
- `aeatSif.js`: contrato de selección de modalidad y hand-off XAdES fail-closed; exige el bundle fijado. No genera XML, no valida XSD, no custodia certificado y no firma.
- `aeatSoap.js`: construye el sobre SOAP 1.1 document/literal para el endpoint externo de pruebas, exige atestación XSD y digest del bundle fijado, y limita la remisión a 1.000 registros. No envía HTTP, no usa mTLS ni interpreta respuestas.
- `services/aeat_validator/validator.py`: biblioteca aislada que valida XML exacto contra `REG_FACTU`, `CONSULTA`, `REGISTRO_ALTA`, `REGISTRO_ANULACION` y `REGISTRO_EVENTO`, devolviendo atestación compatible con `aeatSoap.js`. Verifica hashes del bundle y WSDL, bloquea DTD/entidades/red, resuelve XMLDSig local y sanitiza errores.
- `scripts/validate_aeat_xsd_bundle.py`: recompila localmente los XSD y comprueba hashes/WSDL sin red.
- CI: compilación de los seis XSD y pruebas de integridad, errores XML, raíz/namespace, DTD y ausencia de fuga de valores. Aún no hay fixture fiscal positivo real ni servicio HTTP desplegado; no se ha validado ningún XML fiscal de producción.
- `aeatQr.js`: selecciona endpoint VERI*FACTU/NO VERI*FACTU y entorno de pruebas; el entorno predeterminado es `TEST_EXTERNAL`. La generación de URLs de producción permanece deshabilitada. El builder comprueba longitud y forma alfanumérica del NIF, pero aún no calcula su dígito/control ni sustituye la validación AEAT del NIF.
- Tests: contratos para hash de evento, modalidad de firma, correlación/digest de hand-off y URL QR por modalidad/entorno.
- La rama se ha creado desde el HEAD actual de `main`, sin arrastrar commits ajenos de ramas divergentes.

## 6. Pendientes para completar el objetivo

1. Descargar y congelar los XSD/WSDL oficiales; calcular SHA-256; resolver todos los imports localmente y crear un registry versionado.
2. Implementar generación XML desde snapshots fiscales aprobados, respetando secuencia XSD y sin defaults fiscales inventados.
3. Añadir validador XML/XSD externo aislado, parser seguro y tests negativos (XXE/DTD, namespace, orden, cardinalidad, wrapping y límites).
4. Implementar adaptador SOAP/mTLS VERI*FACTU separado de Wix, con certificado cualificado en custodia adecuada, consulta, control de flujo, respuestas y recuperación idempotente.
5. Incorporar el catálogo oficial de validaciones/errores y mapping estable con códigos originales preservados.
6. Completar outbox/ledger fiscal append-only, dedupe, timeout incierto, reintentos ordenados e integración con writers tras mapear los campos fuente reales.
7. Generar QR gráfico ISO/IEC 18004 nivel M y probar tamaño/quiet zone/lectura/impresión en la Epson física.
8. Para NO VERI*FACTU o firma voluntaria: seleccionar proveedor/HSM, desplegar adaptador XAdES, validar certificados/política/nodo y superar vectores oficiales de firma.
9. Ejecutar Portal de Pruebas Externas AEAT y E2E controlado; validar configuración real y modalidad con asesoría.
10. Completar declaración responsable, revisión profesional y gates de propietario antes de cualquier activación productiva.

**No GO:** ninguna remisión AEAT, firma real, QR de producción ni activación fiscal está habilitada por esta rama. El objetivo de «100 % normativo» solo puede cerrarse cuando cada requisito legal/técnico tenga fuente vigente, artefacto fijado, test oficial/externo y evidencia Runtime, además de aprobación profesional y declaración responsable cuando proceda.


## 6. XML de alta, anulación y remisión — lote sintético validado

### Implementación
- `src/backend/aeatXml.js` construye `RegistroAlta`, `RegistroAnulacion` y `RegFactuSistemaFacturacion` con namespaces y secuencia del XSD TikeV1.0.
- Usa `computeAeatAltaHash` y `computeAeatAnulacionHash`; la huella se calcula con el contrato AEAT existente y el encadenamiento exige registro previo coherente.
- La remisión conserva orden, exige 1–1.000 registros, cabecera del obligado y coherencia de hashes entre elementos del mismo lote.
- Los XML se serializan de forma determinista, con escape XML, SHA-256 de payload y versión/digest del bundle fijado.
- No se firma el XML en modalidad VERI*FACTU; el builder rechaza explícitamente `NO_VERIFACTU`. La firma XAdES para modalidad NO VERI*FACTU continúa siendo una frontera externa fail-closed.

### Perfil funcional admitido actualmente
El builder es deliberadamente un subconjunto, no un motor fiscal universal:
- `TipoFactura`: solo F1 y F2.
- Impuesto: solo IVA (`01`), régimen general (`ClaveRegimen=01`) y operación sujeta no exenta S1.
- Desglose: 1–12 líneas; base, cuota y totales deben venir como importes explícitos con dos decimales. Se comprueba la suma; **no se calcula el impuesto ni se decide el tipo impositivo**.
- NIF: se comprueba forma de nueve caracteres; el dígito de control y la identidad jurídica requieren validación independiente.
- Sistema informático: nombre, NIF, código, versión, instalación y declaraciones S/N son obligatorios; el builder no inventa esos valores.

Se rechazan otros regímenes, S2/inversión del sujeto pasivo, exenciones, no sujeción, recargo de equivalencia, IGIC/IPSI, facturas rectificativas, IDs extranjeros, múltiples destinatarios y campos fiscales no implementados. No se descartan silenciosamente.

### Evidencia de prueba
- Fixtures sintéticos inmutables: `docs/integraciones/aeat-artifacts/2026-12-08/fixtures/`.
- Prefijo de factura: `PRUEBA-`; manifest declara `synthetic=true` y `productionEligible=false`.
- El workflow `AEAT XML generation and XSD integration` ejecutó el harness backend completo, verificó bundle/WSDL y validó los tres fixtures contra XSD oficiales: **SUCCESS**.
- Alta, anulación y remisión de dos registros pasan el XSD. No se ha llamado a AEAT ni usado datos de producción.

### Pendiente para ampliar el perfil y conectar Wix
1. Obtener la matriz fiscal aprobada por gestoría (regímenes, tipos, exenciones, inversión del sujeto pasivo, recargo, rectificativas, destinatarios y supuestos especiales).
2. Confirmar NIF/razón social del obligado y los datos/declaraciones reales del productor SIF: `IdSistemaInformatico`, instalación, versión y flags.
3. Identificar el snapshot de factura canónico en Wix y su contrato de datos; hoy el builder recibe un snapshot explícito y no lee ni modifica colecciones.
4. Implementar los perfiles fiscales adicionales con pruebas XSD positivas/negativas por cada tipo.
5. Conectar PREPARE/Outbox/idempotencia en Wix; servicio validador HTTP autenticado; SOAP/mTLS y parsing/respuesta/reintentos.
6. Ejecutar validación externa en entorno de pruebas AEAT con certificado habilitado antes de plantear producción.

**Estado:** generación XML del subconjunto F1/F2 IVA S1 y validación offline XSD implementadas. Integración de negocio, perfiles fiscales restantes y remisión real pendientes. NO-GO productivo.

## 7. SSOT del ecosistema y separación de huellas

### Autoridad de las especificaciones
- **SSOT normativa externa:** el bundle oficial fijado en `docs/integraciones/aeat-artifacts/2026-12-08/official/`, con `manifest.json`, XSD y WSDL. `aeatSchemaRegistry.js` fija versión y digest. Un cambio oficial exige nueva versión del bundle, revisión de diferencias y actualización de fixtures; nunca se editan los XSD para hacer pasar un XML.
- **SSOT de hechos económicos:** los registros originales Wix `MovimientosCaja` y sus snapshots inmutables. `payloadFiscal` es un snapshot de dominio; no equivale por sí solo a una factura legal emitida ni autoriza un RegistroAlta.
- **SSOT de decisiones AEAT derivadas:** eventos append-only en `RegistroIntegracion` para decisión de emisión, aprobación de clasificación fiscal, asignación de cadena AEAT, preparación, validación, firma y remisión. No se crea una segunda cola ni se altera el ledger.
- **SSOT de custodia externa:** SharePoint solo recibe evidencia aprobada y minimizada después de validación; nunca decide clasificación, firma ni aceptación AEAT.

### Adaptador al ledger existente
- `aeatSnapshotAdapter.js` adapta `MovimientosCaja.payloadFiscal` de la ruta `eventLog` al XML. Para Alta consume `desgloseDetallado[{base,tipo,cuota,...}]`, convierte el tipo fraccional a porcentaje y exige conciliación de base, cuota e importe total.
- Para `RegistroAlta` requiere tres evidencias separadas y vinculadas al `_id` y hash interno del movimiento: `documentDecision` (decisión explícita de emitir factura), `classificationEvidence` (matriz fiscal aprobada) y `aeatChain` (cadena/hash AEAT asignados).
- Para `RegistroAnulacion` requiere `cancellationDecision` aprobada que vincula el movimiento de anulación con el movimiento de la factura original, más una cadena AEAT independiente. La anulación usa el emisor, número y fecha de la factura original; el motivo queda en la decisión auditada, no se inventa un campo XML.
- No infiere que una venta, pago, devolución o movimiento de caja sea una factura. Un reembolso o una factura rectificativa no se convierten automáticamente en `RegistroAnulacion`.
- **Separación crítica:** `payloadFiscal.huella`, `payloadFiscal.huellaAnterior` y `MovimientosCaja.hash` son huellas internas del ledger. No son la huella AEAT. El adaptador solo toma el registro anterior del objeto `aeatChain`; rechaza el hash interno como huella anterior AEAT.
- `F1` exige NIF, razón social y CP del destinatario según las reglas internas del proyecto. El CP se usa como gate de elegibilidad; el XSD de registro no lo serializa en `Destinatarios`.
- La ruta antigua `cajas.web.js::registerManualTransaction` firma el hash interno del movimiento y construye `fiscalChainPayload`; no genera XML AEAT ni XAdES. Su `aeatPayload` no es el contrato estructurado `payloadFiscal` del adaptador. No reutilizar su `digitalSignature` como firma fiscal.

### Outbox AEAT
- `aeatOutbox.js` escribe eventos append-only en `RegistroIntegracion` para Alta y Anulación: `AEAT_RECORD_PREPARED`, `AEAT_XML_VALIDATED`, `AEAT_SIGNING_REQUESTED`, `AEAT_SIGNED_VALIDATED`, respuesta de remisión y fallos/reintentos. El evento de anulación conserva la referencia al movimiento de la factura original.
- El payload solo contiene IDs opacos, hashes, versiones, códigos y estados. No guarda XML, XML firmado, NIF, direcciones, importes, certificados ni respuestas completas.
- `dataAccessPolicy.js` permite eventos `AEAT_*` con allowlist separada de Capa 3 y rechaza campos no permitidos/PII. La política append-only se mantiene.
- El registro preparado exige el digest XSD fijado y vuelve a calcular SHA-256 del XML en memoria; el XML no se persiste en la cola.
- La firma XAdES se solicita solo si el modo la exige o existe petición voluntaria explícita. VERI*FACTU no requiere firma por registro; NO VERI*FACTU sí.

### Firma XAdES y transporte
- `aeatSif.js` fija XAdES-EPES Enveloped, RSA-SHA256, política AGE y valida correlación, digest, nodo, perfil, certificado, revocación y evidencias del validador.
- `aeatXadesClient.js` llama por HTTPS a un servicio aislado usando `AEAT_XADES_ADAPTER_ENDPOINT` y `AEAT_XADES_ADAPTER_BEARER`. Solo está habilitado `TEST_EXTERNAL`; las claves privadas/certificados no entran en Wix. Las credenciales aún no están configuradas y no se ha realizado una firma real.
- Los secretos `FISCAL_SIGNER_ENDPOINT` y `FISCAL_SIGNER_BEARER` pertenecen al firmador legacy de la huella interna; **no** son las credenciales del adaptador XAdES.
- `aeatSoap.js` construye un envelope SOAP 1.1 tras una atestación XSD PASS, pero no implementa transporte mTLS, parsing de respuesta, recuperación ni envío. No se ha llamado a AEAT.
- `services/aeat_validator` es actualmente una librería local/offline, no un servicio HTTP desplegado.

### Cobertura real y NO-GO
- Implementado y validado en pruebas: XML de Alta y Anulación, lote VERI*FACTU en el subconjunto F1/F2 + IVA 01 + régimen 01 + S1; hash AEAT de Alta/Anulación; XSD oficial; adaptadores de snapshot con decisión y cadena separadas; outbox AEAT privacy-safe; cliente XAdES TEST_EXTERNAL y contratos.
- Pendiente: eventos/servicios que emitan las decisiones aprobadas, asignador serializado de cadena AEAT, adaptación de la ruta legacy de TPV, builder de `RegistroEvento`, perfiles fiscales restantes, XAdES real contrastado con vectores y certificado de laboratorio, servicio validador desplegado, transporte mTLS SOAP, parser/consulta/respuesta AEAT, certificados y pruebas oficiales externas.
- **NO-GO productivo.** No se afirma 100 % de cobertura normativa hasta validar cada perfil, algoritmo, firma, respuesta y caso de negocio contra la especificación vigente y pruebas oficiales.
