# Veri*Factu OSS — compatibilidad previa con Wix Velo

**Integración:** PR #1038 MERGED en `main` por squash; commit `f413ca91cc5db7e75a67571dabcadd30f6af820e`.  
**Estado:** FASE 0 — auditoría de manifiestos y smoke Node CJS en CI.  
**No equivale a compatibilidad certificada con Wix Velo.**

## Resultado de inspección de manifiestos

| Candidato | CJS declarado | Dependencias nativas | Decisión |
|---|---|---|---|
| `@verifactu-js/core@0.2.1` + `validation@0.1.1` + `qr@0.1.2` + `xml@0.1.1` | Cada paquete publica una condición `exports.require` a `.cjs`; `type: module` también está declarado | No aparecen dependencias nativas en los manifiestos inspeccionados. QR declara `qrcode` como peer opcional | Candidato para prueba CJS en Node; no instalar todavía en Velo |
| `@doscientos/verifactu@0.1.26` | Publica `exports.require` a `dist/index.cjs` | Dependencia directa `libxmljs2@0.37.0` | Rechazado para Wix Velo por dependencia nativa |

Fuentes: manifiestos oficiales publicados en los repositorios de los proyectos:
- https://github.com/verifactu-js/verifactu-js
- https://github.com/doscientos-es/verifactu

## Interpretación

1. **Candidato A no es ESM-only.** Sus manifiestos declaran `type: module`, pero también una rama `require` explícita con salida CommonJS `.cjs`. Esto permite probar `require()` en Node. La existencia de esa condición no prueba que el empaquetador/runtime de Wix seleccione esa rama desde código Velo.
2. **Candidato B es dual ESM/CJS**, pero depende de `libxmljs2`, módulo nativo. Wix documenta que los módulos nativos no son compatibles con su runtime. Se descarta aunque el punto de entrada CJS exista.
3. La prueba automatizada verifica carga real mediante `require()` en Node y detecta la dependencia nativa declarada de B. No simula Wix CLI ni Wix Preview.
4. Wix documenta que paquetes npm y todas sus dependencias deben ser compatibles con su runtime; los módulos ES y los módulos nativos no son compatibles. Por tanto, A solo puede pasar a una prueba Velo después de comprobar en el sitio de ensayo cómo resuelve Wix la rama CJS. Si Wix resuelve `import` a la rama ESM, A no se instala.

## Fases de implementación — bloqueadas por contrato

- [x] F0. Inspección de manifests y decisión preliminar de dependencias.
- [x] F0.1. Smoke CJS Node ejecutado en GitHub Actions; PR #1038 run [47957517612](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47957517612) SUCCESS. La compatibilidad comprobada es Node CommonJS, no Wix Velo.
- [ ] F0.2. Prueba real de carga en Wix Preview/CLI aislado, sin writers.
- [ ] F1. Contrato AEAT/XML actualizado contra XSD y documentación técnica oficial vigente.
- [ ] F2. Adaptador de hash/encadenamiento y tests vectoriales AEAT; no recalcular históricos.
- [ ] F3. Outbox idempotente append-only en RegistroIntegracion, sin envío.
- [ ] F4. Integración de altas F1/F2 y anulaciones en writers TPV tras mapear contratos reales.
- [ ] F5. QR tributario conforme a URL oficial y prueba de escaneo/impresión 30–40 mm, nivel M.
- [ ] F6. Auto-chequeo Admin de cadena con permisos en backend, trazabilidad y evidencias.
- [ ] F7. Validación E2E de TPV/reservas, asesoría y declaración responsable del productor.
- [ ] F8. Remisión AEAT mTLS separada, no incluida en esta fase.

## Bloqueos de integración

- `aeatHash.js` declara expresamente que no está conectado a writers; sus comentarios exigen reconciliar los campos fuente inmutables y el contrato XML antes de integrar.
- `eventLog.js` ya falla en cerrado si falta o está incompleta la configuración fiscal singleton. No introducir placeholders en el singleton operativo.
- El QR no debe imprimirse como QR tributario hasta que el documento sea factura emitida y su URL siga la especificación AEAT vigente.
- No se puede afirmar cumplimiento SIF por instalar una librería. La declaración responsable corresponde al productor del sistema final.

## Fuente normativa primaria

La Orden HAC/1177/2024 exige XML UTF-8 para registros de alta/anulación; define los subconjuntos de campos de hash en el artículo 13 y QR de 30–40 mm, ISO/IEC 18004, nivel M en el artículo 21. El dossier y los tests deben fijarse a las versiones vigentes de las especificaciones AEAT, no a README de paquetes.


## Actualización 2026-12-08 — avance AEAT y límites de evidencia

- La modalidad de producto documentada continúa siendo SIF propio en Wix Velo + VERI*FACTU, sujeta a confirmación de aplicabilidad por asesoría. La firma XAdES no es obligatoria para VERI*FACTU; es obligatoria para los registros generados por sistemas NO VERI*FACTU. VERI*FACTU tampoco exige generar registros de evento adicionales. Fuentes: AEAT FAQ Firma y Orden HAC/1177/2024 art. 14.
- La AEAT publica hash v0.1.2 (SHA-256), XAdES v0.1.5, QR v0.5.0, remisión/WSDL 1.0.3 y catálogo de validaciones v1.2.2. El registro de especificaciones y su estado local están en [AEAT-INTEGRATION-SSOT](../integraciones/AEAT-INTEGRATION-SSOT-2026-12-08.md).
- Se ha añadido cálculo contractual de huella RegistroEvento a `aeatHash.js`; no se conecta a writers. Los vectores oficiales disponibles en el PDF hash son de alta/anulación; el test de evento no se etiqueta como vector oficial.
- Se ha añadido `aeatSif.js` como frontera de contrato XAdES fail-closed para NO VERI*FACTU/firma voluntaria. No implementa firma real, XSD ni custodia de claves.
- `aeatQr.js` ahora construye URL de pruebas externa por defecto y separa los endpoints VERI*FACTU / NO VERI*FACTU. Producción permanece deshabilitada; la imagen QR e impresión física siguen pendientes.
- Los XSD/WSDL se han localizado en los dominios oficiales pero todavía no están vendorizados, congelados por SHA-256 ni validados offline. No se declara F1/F2 cerrada ni conformidad AEAT.
- No se ha conectado el hash a writers, no se ha creado/alterado configuración fiscal CMS, no se ha invocado AEAT, no se ha firmado ni se han cargado datos fiscales.

**Estado:** primer lote de contratos puros y tests; pendiente validación CI del PR. No GO fiscal.


## Actualización 2026-12-08 — XSD/WSDL AEAT fijados

- Se descargaron sin modificar seis XSD oficiales TikeV1.0 y `SistemaFacturacion.wsdl`; se añadió el XSD XMLDSig W3C requerido por imports de AEAT.
- Inventario, URLs, fechas Last-Modified, tamaños y SHA-256: `docs/integraciones/aeat-artifacts/2026-12-08/official/manifest.json`.
- Digest de bundle XSD: `56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512`.
- Compilación offline de todos los XSD con lxml 5.4.0: PASS. Resolución de import XMLDSig local, sin red, sin DTD ni entidades externas. El WSDL se parseó y se verificaron las operaciones de remisión/consulta y el endpoint de pruebas.
- `aeatSchemaRegistry.js` hace SSOT del digest del bundle en código; los contratos XAdES/SOAP fallan cerrados si la versión o digest no coinciden.

Esto acredita la compilación de esquemas y la fijación de artefactos, no la validación de XML de negocio, la remisión AEAT, la aceptación de registros ni la firma criptográfica. Sigue NO-GO fiscal.


## Actualización 2026-12-08 — XML fiscal del perfil soportado

- Nuevo `src/backend/aeatXml.js`: construye alta, anulación y lote de remisión VERI*FACTU, con huella AEAT, cadena y namespaces XSD TikeV1.0.
- El workflow `AEAT XML generation and XSD integration` valida los fixtures sintéticos `PRUEBA-*` de alta, anulación y remisión contra los XSD oficiales: PASS.
- El perfil actual es limitado: F1/F2, IVA 01, régimen 01, operación S1; importes explícitos, sin cálculo tributario. Otros supuestos se rechazan.
- No hay lectura/escritura Wix, firma XAdES, transporte mTLS ni envío AEAT. No usar estos fixtures como facturas reales ni activar producción.

## Actualización 2026-12-08 — snapshot, outbox y firma aislada

- `MovimientosCaja.payloadFiscal` es el snapshot de dominio del escritor `eventLog`; sus campos `huella` y `huellaAnterior` y el `hash` del movimiento pertenecen a la cadena interna. Nunca se reutilizan como huella AEAT.
- `aeatSnapshotAdapter.js` requiere decisión de emisión, matriz fiscal aprobada y cadena AEAT separada antes de adaptar el snapshot a `RegistroAlta`; para `RegistroAnulacion` requiere decisión de anulación que vincule la factura original y la cadena AEAT. La ruta legacy de `cajas.web.js` no proporciona por sí sola esos contratos completos.
- `aeatOutbox.js` añade ciclo append-only AEAT para Alta y Anulación en `RegistroIntegracion` sin guardar XML ni datos personales. La política de escritura permite eventos AEAT con allowlist específica.
- `aeatXadesClient.js` usa un adaptador externo HTTPS en `TEST_EXTERNAL`; no custodia claves. El firmador legacy del hash interno no sustituye XAdES.
- El transporte SOAP/mTLS y la respuesta AEAT siguen sin implementación productiva.
