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


## 7. Actualización de estado — auditoría V1.1 (2026-12-08)

Esta sección prevalece sobre los puntos 1 y 3 del apartado 6, que quedaron desactualizados tras integrar los artefactos y el validador.

- **Completado en código/repositorio:** bundle XSD/WSDL oficial descargado y fijado en `docs/integraciones/aeat-artifacts/2026-12-08/official/`; manifiesto, SHA-256 por artefacto y digest agregado registrados; `aeatSchemaRegistry.js` fija versión y digest.
- **Completado en código/repositorio:** biblioteca aislada `services/aeat_validator/validator.py` con validación contra esquemas locales y parser seguro; la validación offline y los gates asociados constan en CI. No se ha desplegado como servicio HTTP.
- **Pendiente real:** generar XML de negocio `RegistroAlta`, `RegistroAnulacion` y `RegFactuSistemaFacturacion` desde un DTO fiscal canónico y validado. No existe todavía fixture positivo de negocio que pruebe la transformación completa.
- **Bloqueo de integridad:** `eventLog.js` encadena actualmente `hash`/`previousRecordHash` mediante el hash interno del ledger. `payloadFiscal.huella` refleja ese hash interno; no es la huella AEAT de `aeatHash.js`. No se debe mapear a `Huella` XML ni modificar históricos.
- **Bloqueo de clasificación:** `_buildFiscalPayloadSnapshot()` contiene fallbacks F1, régimen 01, calificación S1 y expedición E. Antes de generar XML debe existir un contrato que garantice que cada valor procede de hechos fiscales confirmados y no de un fallback genérico.
- **Bloqueo de rectificaciones/anulaciones:** no está probado el mapping de cada evento de reembolso/rectificación a `RegistroAlta` rectificativo o `RegistroAnulacion`; el tipo de registro no se deduce del signo del importe ni de `movementType`.
- **Siguiente gate técnico:** cerrar el DTO fiscal y el encadenamiento AEAT independiente; después implementar el XML determinista y validarlo contra el bundle fijado. El análisis completo está en `docs/architecture/VERIFACTU-V1-1-XML-CONTRACT-GATE.md`.

**No se ha cambiado** Wix CMS, el singleton `CONFIG_SISTEMA_FISCAL`, los writers, las series históricas, los certificados, el relay ni los endpoints de producción.


## 8. Actualización V1.2 — generador XML aislado (2026-12-08)

- Se añade `src/backend/aeatRecordBuilder.js` como serializador puro y determinista de `RegistroAlta` F1/F2 y `RegistroAnulacion`, con hash AEAT calculado desde los campos explícitos del DTO.
- El módulo genera únicamente artefactos `LOCAL_FIXTURE` marcados `PRUEBA_ONLY` y `submissionAllowed=false`. No accede a CMS, no persiste, no firma y no transmite.
- Se añade una factura sintética de remisión en `services/aeat_validator/tests/fixtures/aeat-reg-factu-prueba.xml`. La prueba Node compara el XML generado con el fixture golden; la suite Python valida el documento completo y el `RegistroAlta` anidado contra los XSD fijados.
- El test Node se incorpora a Layer 1. El workflow Python del validador se amplía para ejecutarse en pull requests hacia `main` y ante cambios del generador/fixtures.
- El generador sigue siendo exclusivamente `LOCAL_FIXTURE/PRUEBA_ONLY`; admite F1/F2 y, tras la Fase 1, R1/R5 por diferencias. No habilita `TEST_EXTERNAL` ni `PRODUCTION`, no acepta R2–R4 y no sustituye validaciones de negocio AEAT. El fixture contiene NIF sintácticos de nueve caracteres que no se declaran válidos; no deben enviarse al portal externo.
- **Pendiente:** integración del DTO con writers y datos de negocio reales, encadenamiento AEAT persistente independiente, relay HTTP/mTLS, pruebas externas autenticadas y QR físico.

El inventario completo de valores PRUEBA y de datos reales a recopilar está en `docs/qa/VERIFACTU-PLACEHOLDER-INVENTORY.md`.

**No se ha cambiado** ningún writer de caja, CMS, `CONFIG_SISTEMA_FISCAL`, serie fiscal, ledger histórico, certificado ni endpoint productivo.


### V1.2 — validación de respuestas AEAT

- Se amplía `services/aeat_validator/validator.py` para compilar y validar también `RESPUESTA_SUMINISTRO` y `RESPUESTA_CONSULTA` con los XSD oficiales ya fijados.
- Se añade `summarize_submission_response()`: valida la respuesta antes de extraer estado global, espera, CSV y estados/códigos/descripciones por línea. Si el número de líneas no coincide con el esperado, devuelve `RESPONSE_RECORD_COUNT_MISMATCH`.
- Se incorpora un fixture sintético de respuesta y test del parser. El estado `ACCEPTED` del fixture es un ejemplo local de contrato, no una respuesta real ni aceptación de AEAT.
- No se cambia `aeatSoap.js` para enviar HTTP ni se persisten respuestas en Wix. El relay y el ledger de remisión siguen pendientes.

## Corrección de paridad de runtime — 2026-12-29

- Se retira `LOCAL_FIXTURE/PRUEBA_ONLY` de `src/backend/aeatRecordBuilder.js`. El builder operativo solo admite `TEST_EXTERNAL` y exige snapshot fiscal canónico reconciliado, identidad fiscal y SIF válidos.
- Se elimina `buildAeatLocalRemittanceXml` del backend. El XML golden de PRUEBA permanece como fixture estático de CI y sigue sujeto a validación XSD; no se genera ni se transmite desde el runtime.
- La capacidad de remisión externa sigue fuera del MVP: no se habilita relay, firma, job, envío AEAT ni producción fiscal. Esta corrección elimina únicamente la rama local de desarrollo del código desplegable.


---

## 9. Addendum de vigencia normativa y plan oficial de pruebas — 2027-01-02

Este addendum prevalece sobre cualquier fecha anterior del documento y remite al plan detallado [AEAT-PLAN-OFICIAL-PRUEBAS-2027-01-02.md](./AEAT-PLAN-OFICIAL-PRUEBAS-2027-01-02.md).

### Calendario actualizado

La FAQ oficial AEAT para desarrolladores, versión 1.4 de 14-12-2026, incorpora el RDL 43/2026 y sitúa el plazo de adaptación de los obligados tributarios del artículo 3.1 del RD 1007/2023 en el 06-10-2028, por remisión al plazo de 24 meses del RD 238/2026 y la entrada en vigor de la Orden HAC/1028/2026 el 06-10-2026. Quedan superadas las fechas 01-01-2027 / 01-07-2027 de versiones previas. La fecha y aplicabilidad concreta deben confirmarse con asesoría. El plazo para productores/comercializadores de SIF es un régimen separado y no se debe confundir con el calendario de usuarios.

Fuentes:
- [FAQ AEAT desarrolladores v1.4 (14-12-2026)](https://sede.agenciatributaria.gob.es/static_files/AEAT_Desarrolladores/EEDD/IVA/VERI-FACTU/FAQs-Desarrolladores.pdf)
- [RDL 43/2026, BOE](https://www.boe.es/eli/es/rdl/2026/11/24/43)
- [RD 238/2026, BOE](https://www.boe.es/buscar/act.php?id=BOE-A-2026-7295)
- [Orden HAC/1028/2026 — noticia AEAT y cómputo de plazos](https://www3.agenciatributaria.gob.es/Sede/todas-noticias/2026/octubre/7/solucion-publica-facturacion-electronica.html)

### Herramientas oficiales y diferenciación de pruebas

La AEAT publica WSDL/XSD de pruebas y producción separados. Para VERI*FACTU, el WSDL de pruebas es `https://prewww2.aeat.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/SistemaFacturacion.wsdl`; sus puertos de prueba dirigen al SOAP `prewww1.aeat.es` (certificado de usuario) o `prewww10.aeat.es` (certificado de sello). Operaciones VERI*FACTU: `RegFactuSistemaFacturacion` y `ConsultaFactuSistemaFacturacion`. No confundir estos servicios con SPFE: el Portal de Pruebas Externas enlazado desde la sede presenta también servicios de Solución Pública de Facturación Electrónica B2B, que no acreditan por sí mismos pruebas VERI*FACTU.

### Estado de implementación / frontera

- El bundle oficial local continúa fijado como `AEAT-TikeV1.0` con digest `56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512`; requiere comparación periódica con el catálogo oficial vigente antes de cada campaña.
- El validador offline, el builder XML, el builder SOAP, el QR URL builder y el gateway/worker constan en código; su presencia no acredita servicio desplegado, mTLS real, Wix Runtime ni aceptación AEAT.
- `src/backend/internalConfig.js` en la base auditada mantiene `TEST_EXTERNAL`, `PRODUCTION_APPROVED=false`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false` y `AEAT_TPV_FISCAL_WRITES_ENABLED=false`.
- El gateway README registra que Render no se desplegó por `need_payment_info`, que no se cargó certificado cliente, que no se probó mTLS, que las colecciones AEAT Wix no estaban disponibles en el corte documentado y que el cron permanece apagado.
- Hay una discrepancia documental que requiere read-back actual: el dossier técnico aportado en esta conversación identifica 45 colecciones e incluye `AeatFiscalLedger`/`AeatFiscalOutbox`, mientras `services/aeat_gateway/README.md` describe una lectura anterior de 42 colecciones sin ellas. No crear colecciones ni ejecutar writers hasta resolverlo mediante API Wix actual, incluyendo revisión, campos, índices y permisos.
- No se ejecutó remisión a AEAT, no se desplegó infraestructura, no se activó cron ni se modificó código AEAT en esta actualización documental.

**Estado:** plan detallado integrado en la rama documental; campaña externa NOT RUN; Release fiscal NO-GO.


### Gate operativo y puente offline TPV → Veri*Factu XML → XSD (2027-01-02)

- `scripts/ops/pre-cutover-gate.mjs` no define una habilitación de escritura AEAT para `TEST_EXTERNAL`. Su condición expresa es la inversa: en cualquier evaluación estricta de cutover exige `AEAT_TPV_FISCAL_WRITES_ENABLED = false` y devuelve `AEAT_TPV_FISCAL_WRITES_NOT_DISABLED` si no se cumple. También exige `PRODUCTION_APPROVED=false` y `DEFAULT_ENVIRONMENT=TEST_EXTERNAL` con `ALLOWED_ENVIRONMENTS=["TEST_EXTERNAL"]`.
- La SSOT operativa vigente mantiene `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false` y `PRODUCTION_APPROVED=false`. Por tanto, no se autoriza habilitar el writer de producción ni el append operativo de Wix CMS en esta fase.
- Para validar el contrato de emisión sin abrir el writer operativo, `createAeatTpvEmissionService()` permite inyectar dependencias únicamente en el test. La prueba CI inyecta `fiscalWritesEnabled=true`, un emisor/SIF sintético de QA y el ledger real ejecutado sobre el adaptador offline Wix Data. No modifica `AEAT_ENVIRONMENT_CONFIG` ni el gate de cutover.
- La prueba invoca el flujo real de emisión TPV, genera `RegistroAlta` mediante `aeatRecordBuilder`, incorpora QR `PREVERIFACTU`, persiste ledger/outbox en memoria y valida los bytes XML contra el bundle XSD AEAT oficial fijado por digest `56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512`.
- El outbox permanece `PENDING` sin intentos de entrega. No se llama a gateway, SOAP, `fetch`, remisión AEAT ni servicios externos. Esta evidencia acredita contrato local + validez XSD, no aceptación por AEAT ni habilitación fiscal de producción.
