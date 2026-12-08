# Estado actual — Marian Madrid

**Corte de evidencia:** 2026-12-08.  
**Repositorio:** `nachoortegazgz/marianmadridz`.  
**Código funcional baseline tras integrar PR #1038:** `f413ca91cc5db7e75a67571dabcadd30f6af820e`. La documentación rectora se consolidó en commits posteriores de `main`; consultar el HEAD vivo de GitHub para la última revisión documental.  
**Sitio Wix:** `www.marianmadrid.es` · **MetaSite:** `188bed94-177c-4bc9-a9f0-35080d874f3e`.  
**Release:** **NO-GO comercial**.

Este archivo registra el último estado comprobado de GitHub y Wix. No deducir despliegue, Runtime, persistencia ni aceptación operativa a partir de CI offline. Los snapshots anteriores se conservan como evidencia histórica, no como estado actual.

## 1. GitHub y CI

- PR #1036: MERGED en `main`; merge commit `4f418209eccb9a5e4bcea549b1a16ad6bfba3705`.
- PR #1037: MERGED en `main`; merge commit `924c5d6ff2b01275e5f6bd2fb1e9b58a655448d0`.
- PR #1039 [doble pasada de limpieza TPV/documentación](https://github.com/nachoortegazgz/marianmadridz/pull/1039): MERGED por squash; commit `bddfbbea906bd914f7785668d64b97c91120b4e2`. El diff integrado: 23 archivos, 279 adiciones y 495 eliminaciones. Elimina el filtro duplicado de staff/rol para `MEMBER` en la identidad TPV v3, conserva token activo `USER`/`MEMBER`, elimina `requireTpvOperator` y los dos errores exclusivos de ese filtro, alinea tests y documentación. No modifica Wix/CMS.
- PR #1038 [Veri*Factu OSS / compatibilidad previa Velo](https://github.com/nachoortegazgz/marianmadridz/pull/1038): MERGED por squash; commit `f413ca91cc5db7e75a67571dabcadd30f6af820e`. Añade el verificador Node CommonJS y el dossier de compatibilidad; no integra librerías en Velo ni conecta writers fiscales.
- CI pre-merge de #1039, SHA `aabc1470d5eaf1359382683cd20aca182cfe35d7`: Backend offline quality gates [47963041383](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963041383) SUCCESS: 123 suites / 1.101 PASS / 0 FAIL; Layer 1 40/548/0, Layer 2 21/271/0; tres verificadores SDK y ESLint SUCCESS. Gitleaks [47963041600](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963041600) SUCCESS. En la ejecución, `npm audit` y carga del informe SKIPPED.
- CI pre-merge de #1038, SHA `6435e8016b1998ea8963db9035ea9f86bf8c3eac`: Backend offline quality gates [47957517612](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47957517612) SUCCESS; Gitleaks [47957517571](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47957517571) SUCCESS. Candidato `@verifactu-js/*` carga en Node CJS; candidato `@doscientos/verifactu` se rechaza por dependencia nativa `libxmljs2`. Esto no demuestra Wix Velo Runtime.
- CI post-merge combinado en el commit funcional final `f413ca91...` (incluye los cambios de #1039 y #1038): Backend offline quality gates [47963507991](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963507991) SUCCESS. Salida literal: Layer 1 40 suites / 548 PASS / 0 FAIL; Layer 2 21 suites / 271 PASS / 0 FAIL; total 123 suites / 1.101 PASS / 0 FAIL; verificadores Wix eCommerce Cart, Order Transactions y TPV SUCCESS; ESLint SUCCESS. El smoke Node CJS informó Candidate A `ok:true` con los cuatro paquetes cargados y Candidate B con dependencia nativa `libxmljs2`. Los pasos Audit dependencies y Upload npm audit report SUCCESS. Gitleaks post-merge #1038 [47963507847](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963507847) SUCCESS; Gitleaks post-merge #1039 [47963457192](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963457192) SUCCESS. El workflow backend individual del commit #1039 [47963457256](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963457256) quedó CANCELLED por el push posterior; el run SUCCESS de #1038 prueba el código combinado porque su commit incorpora #1039 como antecedente.
- El compare GitHub de `f413ca91...` contra `main` devolvió `identical`; el HEAD observado de main es el commit de squash de #1038.
## 2. Wix y CMS — lectura real

- [Verificado en Wix] Sitio en estado **Draft**, Editor Clásico y Velo habilitado. Wix Bookings, Wix Payments, Wix Stores Catalog V3 y Wix Invoices V1 instalados.
- [Verificado en Wix] Inventario: 42 colecciones, 13 NATIVE y 29 WIX_APP. La API de uso de datos informó 290 items LIVE en colecciones NATIVE y 7 items SANDBOX.
- [Verificado en Wix] `MapaStaff`: colección NATIVE, revisión 144, 52 campos; 7 items LIVE y 5 SANDBOX. Los cinco campos SIF añadidos existen con los tipos correctos: `sistemaInformaticoNombre:TEXT`, `idSistemaInformatico:TEXT`, `numeroInstalacion:TEXT`, `tipoUsoPosibleSoloVerifactu:BOOLEAN` e `indicadorMultiplesOT:BOOLEAN`.
- [Verificado en Wix] Las 13 colecciones NATIVE tienen permisos ADMIN para read/insert/update/remove. Incluyen `ConfigRegistroJornada`, ausente del snapshot antiguo del esquema.
- [Verificado en Wix] Consulta de `MapaStaff` para `CONFIG_SISTEMA_FISCAL`: cero items. El singleton fiscal no está creado.
- [Verificado en Wix] Sitio y CMS no se modificaron durante la auditoría de solo lectura ni durante la preparación de la rama Veri*Factu.

## 3. Secretos e integraciones

La consulta de Secrets Manager fue de metadatos; no se leyeron ni mostraron valores.

- Presentes: `SECRET_FISCALKEY`, `FISCAL_NIF_EMISOR`, `MM_GRAPH_TENANT_ID`, `MM_GRAPH_CLIENT_ID`, `MM_GRAPH_CLIENT_SECRET`, `MM_GRAPH_SITE_ID`, `MM_GRAPH_DRIVE_ID`.
- Ausentes: `FISCAL_SIGNER_ENDPOINT` y `FISCAL_SIGNER_BEARER`.
- Graph: los cinco nombres de secretos esperados están presentes; permiso site-specific efectivo y upload/read-back SharePoint no comprobados.

## 4. Hallazgos de código pendientes en main

1. **TPV v3 y autorización:** corregido en PR #1039, ya integrada en `main`. `security.js::getMyCajeroContext()` exige token Wix activo `USER`/`MEMBER` para autenticación y atribución, sin consultar ficha staff ni exigir rol/MapaStaff. Los WebMethods siguen usando `Permissions.Anyone`; la visibilidad/rol de la página es nativa Wix. [Verificado en código] La ejecución Runtime para colaboradores USER y miembros MEMBER todavía no está acreditada.
2. **Ruta legacy de caja/fiscal:** `cajas.web.js::registerManualTransaction()` conserva `requireCajero()` y una consulta de staff para operaciones presenciales. No confundirla con los WebMethods TPV v3; debe revisarse su uso y su contrato antes de retirarla.
3. **Writers fiscales:** `eventLog.js::registrarEventoEconomico()` requiere `CONFIG_SISTEMA_FISCAL` y falla de forma cerrada si falta. `cajas.web.js::registerManualTransaction()` mantiene otra ruta fiscal que valida clave/NIF y depende de un firmador externo. Al faltar los dos secretos de firmador, la ruta no completa la firma y deriva a recuperación.
4. **Hash/QR:** la cadena SHA-256 interna se utiliza en writers; `aeatHash.js` (especificación AEAT 0.1.2) no está conectada a esos writers. `aeatQr.js` construye URL QR y lo llama la ruta legacy; la impresión física/lectura del QR no está verificada. XML AEAT, outbox completo y mTLS no están acreditados.
5. **Lint:** `.eslintrc.json` desactiva `@wix/cli/no-invalid-backend-import`; por tanto, ESLint SUCCESS no cubre esa regla.
6. **Documentación CMS:** el snapshot detallado de `ESQUEMA_CMS.md` conserva revisiones y recuentos históricos del 27-11; solo MapaStaff se refrescó el 08-12. No tratar sus agregados como inventario live completo.

## 5. Runtime y aceptación

- [No comprobado] Sincronización de `main` con Wix Draft/Preview y publicación.
- [No comprobado] Smoke público del sitio.
- [No comprobado] E2E autenticado de reservas simples/duales, TPV, devoluciones, caja, Ticket X y Cierre Z en Wix Runtime.
- [No comprobado] Persistencia/read-back de operaciones TPV en Runtime.
- [No comprobado] SharePoint real, hardware (impresora, cajón, datáfono) y aceptación operativa.
- [No comprobado] Alta de `CONFIG_SISTEMA_FISCAL`, firma real, conformidad fiscal y activación Veri*Factu.

## 6. Decisiones e invariantes

- GitHub `main` gobierna el código versionado; no acredita despliegue Wix.
- Wix Apps gobierna Bookings, Orders, Payments y catálogo nativo; CMS propio conserva ledgers y proyecciones propias.
- Wix controla la visibilidad/rol de la página TPV. No duplicar esa decisión con roles, staff o MapaStaff en el backend TPV.
- Mantener autenticación/atribución técnica separada de autorización de negocio; no aceptar visitantes anónimos como identidad de operador.
- Importes en céntimos enteros; idempotencia, locks liberables, trazabilidad y ledgers append-only.
- Cierre Z manual, arqueo desglosado por medio y segundo conteo cuando corresponda.
- No borrar ni sobrescribir movimientos, asientos o cierres finalizados.
- No activar firmador, cargos externos ni remisiones AEAT sin configuración y autorización reales.

## 8. Punto de partida para la próxima sesión

**Baseline de código:** `main` contiene los merges de PR #1039 y #1038; commit funcional final `f413ca91cc5db7e75a67571dabcadd30f6af820e`. La documentación rectora se consolidó en `main` después de los merges; consultar el historial de `main` para el HEAD documental vigente.

### Verificación CI post-merge cerrada
- Código combinado de #1039 + #1038: Backend offline quality gates [47963507991](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963507991) SUCCESS sobre el commit funcional final `f413ca91...`.
- Salida: Layer 1 40 suites / 548 PASS / 0 FAIL; Layer 2 21 suites / 271 PASS / 0 FAIL; total 123 suites / 1.101 PASS / 0 FAIL.
- Wix eCommerce Cart, Order Transactions y TPV SDK verifiers SUCCESS; ESLint SUCCESS; Audit dependencies y Upload npm audit report SUCCESS.
- Node CJS: candidato A `@verifactu-js/*` cargó los cuatro paquetes con `ok:true`; candidato B `@doscientos/verifactu` presenta dependencia nativa `libxmljs2` y queda descartado para Velo.
- Gitleaks post-merge #1038 [47963507847](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963507847) y #1039 [47963457192](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963457192): SUCCESS.
- El backend post-merge individual de #1039 [47963457256](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47963457256) fue CANCELLED por el siguiente push; el run SUCCESS de #1038 se ejecutó sobre un commit descendiente que incluye también el merge de #1039, por lo que valida el código combinado.
- Limitación: `.eslintrc.json` mantiene desactivada `@wix/cli/no-invalid-backend-import`; ESLint SUCCESS no cubre esa regla.
- F0.1 Node CJS está probado. F0.2 Wix Preview/CLI real continúa pendiente.
 
### Incidencias abiertas conocidas
- [#416 P0 — compensaciones fiscales y singleton de caja](https://github.com/nachoortegazgz/marianmadridz/issues/416): tres compensaciones `PENDING_RECOVERY`; no reintentar, completar, borrar ni crear ledgers/cierres sin correlación de origen y autorización.
- [#209 P0 — SIF propio / Veri*Factu](https://github.com/nachoortegazgz/marianmadridz/issues/209): identidad del SIF, ámbito, declaración responsable, contratos XML/hash, remisión y pruebas AEAT pendientes. La fecha límite indicada en el issue debe revalidarse con BOE/AEAT antes de usarla como decisión legal.
- [#211 P1 — campaña E2E Bookings/Payments](https://github.com/nachoortegazgz/marianmadridz/issues/211): no ejecutar cobros/refunds reales ni escribir ledger QA en CMS LIVE; confirmar aislamiento y sandbox primero.
- [#164 P1 — bridge calendario](https://github.com/nachoortegazgz/marianmadridz/issues/164): validación de `MessageEvent.source` está en código; falta prueba navegador real/Wix Preview.
- [#972 P1 — conciliación de pedidos Wix POS/Payments](https://github.com/nachoortegazgz/marianmadridz/issues/972): clasificar operaciones históricas y resolver discrepancia del pedido #10001 sin modificar pagos ni crear ledger por inferencia.

### Secuencia recomendada de reanudación
1. **Wix Draft/Preview:** confirmar qué código está sincronizado con el sitio (GitHub no acredita sincronización). Validar el cambio TPV v3 con colaborador `USER` y miembro `MEMBER`, atribución y operaciones read-only. No publicar sin autorización expresa.
2. **Operación/caja:** abordar #416 con consultas read-only y correlación de las compensaciones y el singleton. No reintentar writers, crear movimientos, reconstruir ledgers ni cerrar caja sin evidencia y autorización.
3. **Veri*Factu:** abordar #209 y F0.2 con fuentes BOE/AEAT vigentes; probar carga CJS del candidato A en Wix Preview/CLI aislado, sin writers. No activar configuración fiscal, firmador ni remisión real sin identidad SIF, pruebas y autorización.

Después, ejecutar la campaña E2E de #211 únicamente con sandbox/aislamiento de efectos externos confirmado. Resolver #164 con navegador real y #972 con clasificación documentada del propietario.

**Estado de salida:** código de limpieza y compatibilidad preliminar integrados en GitHub; Wix Runtime, E2E, CMS write/read-back, hardware y aceptación comercial no acreditados. NO-GO comercial.

## 9. Documentación rectora

- [AI-CONTEXT](AI-CONTEXT.md): contexto compacto y autoridad.
- [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md): reglas de intervención.
- [PROJECT-CANON](PROJECT-CANON.md): arquitectura e invariantes.
- [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md): contrato TPV y Cierre Z.
- [TPV-AUDIT-IMPLEMENTATION-BACKLOG](TPV-AUDIT-IMPLEMENTATION-BACKLOG.md): backlog detallado de hallazgos TPV.
- [QA-TESTING-POLICY](QA-TESTING-POLICY.md): QA y efectos externos.
- [RELEASE-READINESS](RELEASE-READINESS.md): gates GO/NO-GO.
- [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md): ejecución de gates pendientes.
- [ESQUEMA_CMS](ESQUEMA_CMS.md): esquema histórico con alcance explícito.


## 10. Cierre de sesión — 2026-12-08 03:38 CET

**Comprobación adicional del cierre:**
- El HEAD de `main` se ha verificado al cerrar esta consolidación. Los workflows SUCCESS citados corresponden al commit `86a66011cd3004fa641c44777421904a0079881b`, anterior a los commits de esta actualización documental; no se ha observado CI asociada a los commits documentales finales.
- PRs abiertas: búsqueda GitHub `is:open` en este repositorio devolvió cero resultados. No quedan PRs abiertas detectadas que fusionar. Las PR #1038 y #1039 siguen integradas.
- CI del commit anterior `86a66011...`, mediante evento `push`: Backend offline quality gates run [47964050066](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47964050066) SUCCESS; Secret scanning/Gitleaks run [47964050083](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47964050083) SUCCESS. Los cambios posteriores son únicamente documentación de cierre y no tienen ejecución CI observada.
- Log del backend: suites completas `123`, tests `1101 pass`, `0 fail`; Layer 1, Layer 2 y suite completa completadas; verificadores SDK Cart V2, Order Transactions y TPV SUCCESS; ESLint SUCCESS; auditoría de dependencias, subida del informe y smoke de compatibilidad CommonJS ejecutados con éxito según los pasos del workflow.
- Alcance de esa evidencia: CI offline de GitHub Actions. No equivale a Wix Preview/Runtime, E2E real, escritura/read-back CMS, publicación ni validación de hardware. Sigue pendiente revisar la regla ESLint `@wix/cli/no-invalid-backend-import`, desactivada según el estado anterior.
- No se hicieron cambios de Wix, CMS, Secrets Manager, pagos, reservas ni publicación durante este cierre.

**Inicio recomendado de la próxima sesión:** leer este documento desde `main` y continuar por el orden P0/runtime ya definido en la sección 8. No repetir auditorías offline ya acreditadas salvo que cambie el código; priorizar la validación Wix Draft/Preview y el análisis read-only de #416. Mantener **NO-GO comercial** hasta cerrar los gates de Runtime, E2E, CMS, hardware y aceptación operativa.


## 11. Nuevo objetivo prioritario — completar integración AEAT / VERI*FACTU (2026-12-08)

**Objetivo definido por el propietario:** completar los elementos AEAT desde el estado existente, usando las especificaciones oficiales por elemento como SSOT técnico y el BOE como SSOT legal. La modalidad de producto documentada es SIF propio en Wix Velo + VERI*FACTU, pendiente de confirmación de aplicabilidad fiscal. Seguimiento detallado: [AEAT-INTEGRATION-SSOT](integraciones/AEAT-INTEGRATION-SSOT-2026-12-08.md).

### Lote inicial implementado en rama separada
Rama: `fix/mvp-hardening-aeat-20261208`, creada directamente desde HEAD `main` `552cac99dc7179c6c7bf15f471182c0e98a64315`. Commits de implementación:
- `b468ebb` — añade cálculo contractual de hash RegistroEvento a `aeatHash.js`, conservando los vectores oficiales de alta/anulación.
- `e3a5f49` — pruebas del hash RegistroEvento; test propio de cadena/cálculo, no golden vector oficial AEAT.
- `988afb4` — añade `aeatSif.js`, contrato de modalidad y hand-off XAdES fail-closed.
- `7c33db1` — pruebas del contrato SIF/XAdES.
- `adda7f7` — actualiza alcance documental del módulo de hash.
- `c6a0666` — compatibilidad de validación de propiedad para runtime.
- `78f9bc5` — QR por modalidad y entorno; TEST_EXTERNAL por defecto y producción deshabilitada.
- `38990a4` — pruebas de QR VERI*FACTU/NO VERI*FACTU y entorno de pruebas.

**Límites:** no se ha ejecutado CI sobre esta rama todavía. El lote no genera XML, no valida XSD, no firma criptográficamente, no custodia certificados, no conecta writers, no crea configuración fiscal CMS y no remite a AEAT. No hay despliegue Wix.

### Hallazgos normativos relevantes
- VERI*FACTU no requiere firma XAdES individual ni registros de evento adicionales. NO VERI*FACTU sí requiere XAdES Enveloped en cada registro generado (alta, anulación y evento).
- Hash AEAT v0.1.2 usa SHA-256 y define campos/orden específicos para alta, anulación y evento. El hash interno de proyecto no se reutiliza.
- QR AEAT v0.5.0: 30–40 mm, ISO/IEC 18004:2015, nivel M, URL con cuatro parámetros; el endpoint depende de modalidad y entorno.
- WSDL/XSD y documentos de remisión/validación se han localizado en AEAT. Aún no están vendorizados, fijados por digest ni validados localmente.

### Próximos gates
1. Abrir PR de la rama y esperar CI; corregir cualquier regresión.
2. Fijar en repo los XSD/WSDL oficiales y sus SHA-256, con imports locales cerrados.
3. Implementar XML/validación XSD y contrato SOAP/mTLS aislado.
4. Outbox/ledger fiscal y conexión de writers solo después de reconciliar campos fuente y contrato.
5. QR gráfico/impresión física; pruebas externas AEAT.
6. Revisión asesoría, configuración fiscal, declaración responsable y GO explícito antes de producción.

**Estado AEAT:** avance parcial en código puro; NO-GO fiscal. No afirmar cumplimiento 100 % ni certificación.


### Refinamientos del lote AEAT
- `1b7a9de` / `c0f5ffc`: el QR rechaza importes con más de dos decimales en lugar de redondearlos silenciosamente.
- `b88737e` / `509486b`: corrección de expresiones regulares para validar el formato decimal del importe.
- `22e6b0d` / `fb7bde8`: validación de forma alfanumérica y longitud del NIF; no se afirma validar el dígito de control.
- `f5da691` / `cb01151`: fija URIs de canonicalización, SignatureMethod, DigestMethod, transform Enveloped y namespace XAdES; exige evidencia de certificado cualificado, vigente, no revocado, clave RSA de al menos 1.024 bits y titularidad/representación admitida.


### Lote AEAT — contrato SOAP
- `f8d9d44`: añade `aeatSoap.js`, builder SOAP 1.1 document/literal para el endpoint VERI*FACTU de pruebas del WSDL AEAT 1.0.3.
- `16189b8`: pruebas de digest, atestación XSD, namespaces, DTD/XXE, límite de 1.000 registros y transporte mTLS separado.
- El builder no envía solicitudes ni parsea respuestas. Sigue pendiente incorporar y fijar XSD/WSDL, desplegar validador real y transporte SOAP/mTLS con certificado cualificado.


### Integración AEAT — primer lote fusionado en main (2026-12-08)
- PR [#1040](https://github.com/nachoortegazgz/marianmadridz/pull/1040) fusionada por squash.
- Commit integrado: `ecc36ba46c3df4493e2de3eab4a0f4b1f4ff27b7`.
- Verificación GitHub Actions sobre el HEAD final del PR: Backend offline quality gates SUCCESS (Layer 1, Layer 2, suite offline completa, ESLint y verificaciones SDK Wix); Gitleaks full-history scan SUCCESS.
- El lote integrado contiene hash RegistroEvento, contrato XAdES fail-closed, URL QR por modalidad/entorno, builder SOAP 1.1 para endpoint de pruebas, tests y registro SSOT de especificaciones AEAT.
- **No** contiene todavía XSD/WSDL vendorizados, validador XSD real, generación XML fiscal, transporte SOAP/mTLS, firma criptográfica, parsing de respuestas AEAT, integración con writers/ledgers ni pruebas externas AEAT. El estado continúa NO-GO fiscal.

**Siguiente micro-lote:** congelar artefactos XSD/WSDL oficiales con SHA-256, imports locales cerrados y validador XSD seguro aislado. No habilitar producción.


### AEAT — XSD/WSDL oficiales fijados y compilados (2026-12-08)
- Rama: `fix/aeat-xsd-validation-20261208`.
- El workflow de pinning descargó de AEAT los seis XSD TikeV1.0 y el WSDL; además fijó el XSD XMLDSig de W3C importado por AEAT.
- Manifiesto y SHA-256: `docs/integraciones/aeat-artifacts/2026-12-08/official/manifest.json` y `SHA256SUMS`.
- Digest determinista del bundle XSD: `56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512`.
- El validador CI compiló los seis XSD AEAT con lxml 5.4.0 en modo offline y resolvió el import XMLDSig localmente; verificó operaciones WSDL y endpoint de pruebas. Workflow SUCCESS.
- Se añadió `aeatSchemaRegistry.js` y pruebas; `aeatSif.js` y `aeatSoap.js` ahora rechazan cualquier versión/digest que no coincida con el bundle fijado.

**Límites:** la compilación XSD no equivale a validar registros fiscales reales. Sigue pendiente el servicio validador runtime, generación XML desde snapshots fiscales aprobados, mTLS SOAP, respuesta AEAT, firma XAdES real para NO VERI*FACTU, integración writers/ledgers y pruebas Portal AEAT.


### AEAT — validador XML/XSD aislado
- Añadida biblioteca `services/aeat_validator/validator.py` para cinco clases de payload: remisión, consulta, RegistroAlta, RegistroAnulacion y RegistroEvento.
- Verifica cada artefacto y el digest de bundle/WSDL, compila esquemas locales y bloquea DTD, entidades, imports externos y red. Errores sanitizados sin valores XML.
- La salida contiene SHA-256 exacto del payload, versión/digest de esquema, raíz/namespace, número de registros (remisión) y versión del validador; es compatible con el contrato SOAP de Wix.
- Tests Python y compilación XSD ejecutados por GitHub Actions; sin servicio HTTP ni despliegue. No se ha remitido ni firmado ningún registro.


### AEAT — XSD oficiales y validador aislado fusionados en main (2026-12-08)
- PR [#1041](https://github.com/nachoortegazgz/marianmadridz/pull/1041) fusionada por squash.
- Commit integrado: `b0bd055412e3173a10dbdbd5f1222251e85500b6`.
- Backend offline quality gates SUCCESS (Layer 1, Layer 2, suite completa, SDK Wix y ESLint); Gitleaks SUCCESS.
- Workflow `AEAT XML validator tests` SUCCESS: integridad de artefactos, compilación offline de XSD, pruebas de seguridad/errores/root/namespace e imports remotos.
- Se incorporaron los XSD/WSDL oficiales sin modificar, manifiesto SHA-256, registry JS/Python y `services/aeat_validator/validator.py`.
- Digest XSD: `56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512`.

**Siguiente objetivo técnico:** implementar XML de alta/anulación y remisión desde snapshots fiscales canónicos, validar con los XSD fijados y probar el flujo completo de respuesta/recuperación. Aún no se ha conectado a writers ni a AEAT. No GO productivo.


### AEAT — generación XML y validación oficial offline (2026-12-08)
- `src/backend/aeatXml.js` genera `RegistroAlta`, `RegistroAnulacion` y `RegFactuSistemaFacturacion` en el perfil VERI*FACTU.
- Integra las huellas AEAT existentes, cadena de registros, control de importes/totales, serialización determinista, cabecera y límite de 1.000 registros.
- Fixtures sintéticos `PRUEBA-*` generados desde el builder y guardados con manifest; no son elegibles para producción.
- Workflow `AEAT XML generation and XSD integration`: Backend contract tests SUCCESS, bundle/WSDL SUCCESS y XSD validation SUCCESS para alta, anulación y remisión de dos registros.
- El builder solo soporta F1/F2 + IVA 01 + régimen 01 + operación S1. Rechaza explícitamente perfiles no implementados; no calcula impuestos ni decide clasificación fiscal.
- No lee ni escribe colecciones Wix, no firma, no envía SOAP y no llama a AEAT.

**Siguiente dependencia de negocio:** localizar el snapshot canónico de factura en Wix y aprobar la matriz fiscal con gestoría; después ampliar los perfiles y conectar el builder al Outbox sin alterar los hechos originales.

### AEAT — adaptación al SSOT Wix y outbox (2026-12-08)
- Añadido `aeatSnapshotAdapter.js`: adapta Alta con decisión de emisión + matriz fiscal + cadena AEAT separada, y Anulación con decisión aprobada que vincula el movimiento de anulación con la factura original. No infiere facturas desde pagos/ventas ni usa las huellas internas como hash AEAT.
- Añadido `aeatOutbox.js`: ciclo append-only en `RegistroIntegracion` para Alta/Anulación, validación XSD, solicitud/resultado XAdES, respuesta y fallos. Solo guarda metadatos y hashes; XML y XML firmado no se persisten en la cola.
- Ampliada `dataAccessPolicy.js` con eventos `AEAT_*`, allowlist independiente y estados de firma/remisión, manteniendo prohibición de PII y escritura/borrado append-only.
- Añadido `aeatXadesClient.js` para invocar un firmador externo HTTPS con `AEAT_XADES_ADAPTER_ENDPOINT` y `AEAT_XADES_ADAPTER_BEARER`; solo TEST_EXTERNAL. No hay claves privadas en Wix.
- La firma legacy de `cajas.web.js` opera sobre el hash interno del ledger y no es XAdES. No reutilizar sus secretos ni su `digitalSignature` como firma AEAT.
- `aeatSoap.js` solo construye el envelope; no hay transporte mTLS ni envío. El validador Python es offline, no un servicio HTTP.
- Pendiente producir y persistir las evidencias de decisión, clasificación y cadena AEAT, y conectar el worker/servicios. Sin esas evidencias, el adaptador falla cerrado.
- **NO-GO productivo** hasta completar perfiles fiscales, RegistroEvento, firma real, remisión/consulta y pruebas externas AEAT.
