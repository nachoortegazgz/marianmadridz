# Estado actual — Marian Madrid

## Actualización — interruptor transversal y precedencia AEAT (2026-12-11)

- Se conectó `DATA_LIFECYCLE_MODE` a la política DAL y hooks CMS para colecciones propias: `MovimientosCaja`, `LibroAsientosContablesDetalle`, `HistoricoCierresZ`, `RegistrosHorariosStaff`, `TransaccionesTPV` y `CitasF2`.
- La naturaleza se contrasta con el registro previo y no puede cambiarse durante update. El modo sintético no desactiva append-only de caja, contabilidad, cierres, jornada ni outbox; las pruebas completas se hacen insertando filas sintéticas nuevas por los mismos writers. Borrado/reset de fixtures requiere un servicio separado con comprobación de referencias y cadena, aún pendiente.
- Registros `OPERATIONAL`, no clasificados y `RegistroIntegracion` permanecen protegidos. Wix Bookings y otras Wix Apps conservan sus APIs nativas; el interruptor no concede borrado de colecciones internas.
- Se añadieron pruebas contractuales de stamping sintético, bloqueo append-only incluso en QA, prohibición de borrado de reservas/TPV e inmutabilidad de `recordNature`.
- CI SUCCESS en HEAD `8d39a5821c799aa8db5dd5b0f1094c5611f687ed`: Backend offline quality gates [48694745126](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48694745126), 41 suites / 558 PASS en Layer 1, 24 suites / 291 PASS en Layer 2 y 137 suites / 1.198 PASS / 0 FAIL en suite completa; SDK Cart, Transactions y TPV y ESLint SUCCESS. AEAT XML/XSD [48694745029](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48694745029) SUCCESS. Secret scanning [48694745145](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48694745145) SUCCESS. `npm audit` y carga del informe quedaron SKIPPED.
- Se añadió [AEAT-WIX-ADAPTER-BOUNDARY-2026-12-11](integraciones/AEAT-WIX-ADAPTER-BOUNDARY-2026-12-11.md): BOE/AEAT prevalecen; los artefactos oficiales fijados por digest no se alteran. Los conflictos se resuelven en adaptadores.
- Conflictos identificados: hash interno de caja distinto de huella AEAT; QR TPV previo sin equivalencia física demostrada; Outbox técnico no equivale a RegistroEvento SIF; Wix Invoices no acredita SIF; eventos SIF dependen de modalidad; runtime Wix aún pendiente de E2E fiscal.
- No se han modificado XSD/WSDL oficiales, algoritmo AEAT, generador QR fiscal ni módulos XML AEAT para acomodar Wix. No se han migrado/borrado históricos, cambiado permisos, publicado Wix ni fusionado PR.
- Estado permanece **NO-GO productivo** hasta superar CI, Runtime Wix, matriz fiscal, QR físico, firma/transporte cuando proceda y evidencia AEAT.


**Corte vivo actualizado:** 2026-12-09.  
**Repositorio:** `nachoortegazgz/marianmadridz`.  
**Rama de integración AEAT:** `aeat-mainline-integration-20261209`, HEAD anterior a esta actualización `11fda82e71ae4436e2a84fc2f64ec9794c6041ff`; esta rama contiene 37 commits por delante de `main`, 0 por detrás.  
**PR:** [#1052](https://github.com/nachoortegazgz/marianmadridz/pull/1052), abierta en Draft, sin merge.  
**Wix:** `www.marianmadrid.es`, site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`, estado **Draft**, Velo habilitado.  
**Release:** **NO-GO operativo, fiscal y comercial**.

> Este encabezado prevalece sobre snapshots/addenda históricos que siguen debajo. Para el estado actualizado de integración operativa, decisiones y checklist, consultar [INTEGRACION-OPERATIVA-CIERRE-2026-12-09](integraciones/INTEGRACION-OPERATIVA-CIERRE-2026-12-09.md). La documentación histórica se conserva como evidencia; no se debe interpretar como estado actual si contradice este encabezado.

## Puente TPV → Outbox AEAT — actualización 2026-12-09
- Validación final de código sobre `90c9b23`: backend quality gates SUCCESS (Layer 1/2, suite completa, SDK eCommerce/TPV y ESLint), AEAT XML/XSD SUCCESS y secret scanning SUCCESS. npm audit quedó SKIPPED. Informe con enlaces y alcance: [conciliación fiscal Wix ↔ AEAT](integraciones/INTEGRACION-FISCAL-WIX-AEAT-RECONCILIACION-2026-12-09.md).


- `registerManualTransaction` ahora intenta añadir el evento idempotente `AEAT_MOVEMENT_PENDING_CLASSIFICATION` a `RegistroIntegracion` tras persistir el movimiento; reintentos idempotentes vuelven a intentar el append.
- El evento contiene solo IDs, hashes, secuencia y estado de clasificación; no almacena datos personales, XML, certificados ni información de pago.
- Cuando no hay `payloadFiscal`, el evento queda en `PENDING` con `FISCAL_SNAPSHOT_MISSING`. No se emite ni se remite un RegistroAlta inventado.
- CI del commit puente `c35cf7a`: Secret scanning SUCCESS; backend y AEAT/XSD seguían ejecutándose al registrar el informe.
- Wix documenta su backend como Node.js; `node:crypto` no es incompatibilidad demostrada. Sigue pendiente validación real de runtime.
- Informe ampliado: [Conciliación fiscal Wix ↔ AEAT](integraciones/INTEGRACION-FISCAL-WIX-AEAT-RECONCILIACION-2026-12-09.md).
- No desplegado en Wix ni activado en producción. La remisión AEAT, aprobación de IVA, payload fiscal completo, modalidad SIF y prueba externa siguen pendientes.

## Addendum de conciliación fiscal Wix/AEAT — 2026-12-09

- Corrección de import de `verifySharePointAppOnlyConnection` en `exportService.web.js` y test contractual asociado. Commits: `ac1f27f`, `3b6c4f4`.
- Auditoría del acoplamiento TPV: `cajas.web.js` mantiene el ledger, QR y hash interno; los nuevos módulos `aeatSnapshotAdapter`/`aeatOutbox`/`aeatXml` todavía no están invocados por el writer existente.
- `aeatSnapshotAdapter.js` utiliza `node:crypto`; no se importa directamente desde Wix Velo Runtime. Hace falta un bridge Velo compatible y mapping aprobado.
- Informe detallado: [INTEGRACION-FISCAL-WIX-AEAT-RECONCILIACION-2026-12-09](integraciones/INTEGRACION-FISCAL-WIX-AEAT-RECONCILIACION-2026-12-09.md).
- No se modificaron colecciones/datos, secretos, permisos, TPV, pedidos, pagos, reservas ni cierres; no se desplegó ni publicó Wix. Estado productivo sigue NO-GO.

## Resumen ejecutivo vigente — 2026-12-09

### Completado y comprobado
- Rama AEAT limpia basada en el HEAD de `main`; no se importó el historial divergente de la rama experimental anterior.
- Workflows SUCCESS sobre HEAD `11fda82e`: Backend offline quality gates [48201973352](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48201973352), AEAT XML/XSD [48201973343](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48201973343), Secret scanning [48201973332](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48201973332).
- Código AEAT de XML/eventos, snapshot adapter, Outbox, XAdES aislado, fixtures sintéticos y validación offline con bundle XSD/WSDL fijado se encuentra en la rama #1052.
- Evidencia anterior del lote: 135 suites / 1.174 pruebas / 0 fallos; seis XSD compilados offline; digest bundle `56D33F23B948216D3158ACC29F495EBE498747D9FAA4DC658E421EF0FDF40512`.
- Entra/Graph: `Sites.Selected` Application y grant `write` al sitio destino comprobados por lecturas administrativas. No se ampliaron permisos globales.
- SharePoint: biblioteca `MarianMadrid_RegistroFiscal` y ocho carpetas canónicas visibles por lectura delegada. `_QA_SINTETICO` todavía no existe.
- Wix: contexto del sitio leído; Draft, Wix Classic, Velo habilitado. No se ha publicado ni desplegado en esta ejecución.

### Pendiente / no acreditado
- PR #1052 requiere revisión final y merge explícito.
- No se ha ejecutado desde Wix Runtime el flujo client-credentials app-only. La presencia por nombre de secretos no prueba que sus valores sean correctos ni que coincidan con el secreto activo de Entra.
- No hay E2E Wix → Graph → SharePoint → read-back → SHA-256 → Outbox `C3_PACKAGE_VERIFIED`.
- La lectura SharePoint se hizo con identidad delegada y no acredita permisos efectivos de la app Wix.
- No se ha creado `_QA_SINTETICO` ni subido ningún paquete desde Wix.
- No hay certificado real ni firma XAdES operativa, prueba física QR, transporte SOAP/mTLS, respuesta ni envío al entorno AEAT.
- La modalidad VERI*FACTU/NO VERI*FACTU, identidad fiscal, series, IVA, datos SIF y aceptación de asesoría siguen pendientes.
- No se ha publicado Wix, activado cron ni conectado exportación fiscal productiva.

### Invariantes de arquitectura vigentes
- Wix es SSOT operativo. SharePoint es custodia, trazabilidad y consulta externa; no gobierna ni modifica operaciones originales.
- Microsoft Graph transporta; Wix Velo ejecuta. SharePoint no contiene colas/logs paralelos.
- Outbox append-only única en Wix `RegistroIntegracion`; ciclo PREPARE → DELIVER → VERIFY y hash de read-back obligatorio.
- Fallos SharePoint/Graph no deben bloquear caja, TPV, reservas ni operaciones Wix.
- Graph app Wix mantiene `Sites.Selected` + grant `write` al sitio concreto. No añadir `Sites.ReadWrite.All` ni `Sites.FullControl.All` a la app.
- QA solo con fixtures/datos sintéticos identificados; nunca inferir que registros LIVE son de prueba.
- No activar publicación, cron, writers fiscales ni remisión AEAT hasta superar E2E, validación fiscal y autorización escrita.

### Siguiente sesión
1. Leer [cierre operativo](integraciones/INTEGRACION-OPERATIVA-CIERRE-2026-12-09.md), esta sección y PR #1052.
2. Revisar checks y diff del HEAD exacto; resolver comentarios y decidir merge.
3. Ejecutar diagnóstico seguro desde Wix Runtime que solo devuelva estados booleanos.
4. Ejecutar una única prueba QA app-only desde Wix: PREPARE, DELIVER sin sobrescritura, read-back, SHA-256 y VERIFY en Outbox.
5. Probar idempotencia y fallo de Graph sin bloquear operaciones Wix.
6. Confirmar modalidad AEAT y datos fiscales con asesoría; solo después completar signer/QR/transporte y pruebas externas.
7. Mantener NO-GO hasta aprobación de producción y publicación controlada.

---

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

1. **TPV v3 y autorización:** corregido en PR #1039, ya integrada en `main`. `security.js::getTpvIdentityContext()` exige token Wix activo `USER`/`MEMBER` para autenticación y atribución, sin consultar ficha staff ni exigir rol/MapaStaff. Los WebMethods siguen usando `Permissions.Anyone`; la visibilidad/rol de la página es nativa Wix. [Verificado en código] La ejecución Runtime para colaboradores USER y miembros MEMBER todavía no está acreditada.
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


## Addendum 2026-12-09 — AEAT / Capa 3 workstream

- La integración AEAT se está rebasando de forma selectiva sobre una rama creada desde el `main` actual (`aeat-mainline-integration-20261209`); no se está incorporando el historial divergente completo de la rama experimental.
- Se han transplantado los módulos AEAT, los contratos, los workflows de validación y fixtures sintéticos. Se han añadido allowlists AEAT en `dataAccessPolicy.js` y nombres de secretos separados para el adaptador XAdES.
- La validación CI anterior de la rama experimental no sustituye al CI de esta rama de integración; el merge permanece bloqueado hasta que terminen los nuevos workflows.
- SharePoint `Sites.Selected` + grant `write` es el patrón de permisos documentado para la app Wix. No se ha ejecutado todavía la prueba app-only desde Wix Runtime ni la entrega QA.
- Estado fiscal: NO-GO producción; modo VERI*FACTU/NO VERI*FACTU, identidad fiscal y signer/certificado siguen sujetos a decisión y pruebas específicas.


## Addendum 2026-12-10 — conciliación operativa Wix / Apps / TPV
- Auditoría de solo lectura del sitio: 42 colecciones (13 nativas y 29 de Wix Apps). Inventario crítico y resultados detallados en \`docs/integraciones/CONCILIACION-OPERATIVA-WIX-TPV-2026-12-10.md\`.
- Wix Bookings: 365 registros; los 17 \`CitasF2.bookingId\` tienen correspondencia. Los 348 bookings no reflejados en \`CitasF2\` se consideran cobertura fuera del espejo custom, no errores.
- eCommerce: 34 pedidos, 34 registros de transacción; 8 pagos y 1 reembolso. Dos orderId de \`CitasF2\` se encuentran en eCommerce y permanecen \`PENDING_LEDGER\`, sin cashMovementId.
- Colecciones TPV/caja/contabilidad/Outbox leídas: el conjunto observado está marcado como prueba/simulado; no se ha acreditado ledger productivo ni snapshot fiscal.
- No existe \`CONFIG_SISTEMA_FISCAL\` en \`MapaStaff\`. La nueva Invoices API devuelve HTTP 428; el sitio conserva servicio legacy. Se añadió lectura opcional de asociaciones factura-pedido por \`@wix/ecom\`, pendiente de Runtime.
- Añadidos \`operationalReconciliationCore.js\`, \`operationalReconciliation.web.js\` y catorce contratos. El endpoint es SiteMember + requireMarianManager + rate limit; lecturas fuertes, sin escrituras ni PII en el DTO. No está desplegado ni ejecutado en Wix Runtime.
- La suite de conciliación (14 contratos) se añadió a Layer 2; incluye cruces de movimientos con Bookings/eCommerce y controles de POS/cierre Z. PR #1052 sigue Draft; CI del HEAD final pendiente.
- No se han cambiado CMS, reservas, pedidos, pagos, facturas, cierres, secretos, permisos, SharePoint, cron ni publicación. Estado: NO-GO producción.


## 12. Revisión M365 / AEAT — 2026-12-11

- PR #1052 permanece abierta y Draft; HEAD `a63760e2c22914f5f9bf360cd76293f420e09379`.
- CI del HEAD: Backend offline quality gates, AEAT XML/XSD y Gitleaks SUCCESS. En los quality gates, npm audit y publicación del informe quedaron SKIPPED.
- SharePoint delegado responde; sitio y bibliotecas `Documentos` y `MarianMadrid_RegistroFiscal` confirmados. La raíz de la biblioteca fiscal tiene ocho carpetas.
- Permisos observados en la raíz de la biblioteca: Propietarios `owner`, Integrantes `write`, Visitantes `read`. Revisar grupos y aislar documentación laboral/sensible antes de ingesta amplia.
- El catálogo de etiquetas de confidencialidad consultado devolvió cero etiquetas; no es prueba de ausencia de licencia/configuración Purview en el tenant.
- La app Wix mantiene la decisión documentada `Sites.Selected` + grant `write` al sitio. La verificación Graph administrativa fue correcta el 2026-12-09; no se ha repetido en esta sesión. El diagnóstico app-only ya existe en código de la PR, pero no está desplegado ni ejecutado en Wix Runtime.
- No hay evidencia de retención/records management, DLP, versionado/restauración, auditoría unificada ni automatizaciones Power Automate activas para este flujo.
- El RDL 43/2026, publicado 25-11-2026, modificó el calendario SIF: adaptación de obligados del artículo 3.1 vinculada al plazo de 24 meses de la letra b) de la DF4 del RD 238/2026. Orden HAC/1028/2026 entró en vigor el 06-10-2026; fecha resultante 06-10-2028, sujeta a validación del ámbito del obligado.
- La factura electrónica B2B (RD 238/2026 / Orden HAC/1028/2026) es un flujo separado de SIF/VERI*FACTU y requiere EN16931/UBL, copias fieles, estados y pagos. No está implementado por los XSD SIF actuales.
- Mantener NO-GO producción hasta prueba app-only Wix → SharePoint sintética, control de accesos/retención, modalidad y configuración fiscal aprobadas, pruebas externas AEAT y aceptación profesional.


## Clasificación unificada de registros — 2026-12-11

- Se establece `recordNature` como único clasificador funcional: `SYNTHETIC_TEST` / `OPERATIONAL`.
- Interruptor backend central: `DATA_LIFECYCLE_MODE = "FASE_DESARROLLO"` en `src/backend/internalConfig.js`. Las inserciones nuevas en CitasF2, TransaccionesTPV, MovimientosCaja, LibroAsientosContablesDetalle, HistoricoCierresZ y RegistrosHorariosStaff reciben el valor derivado del modo, sin aceptar una clasificación impuesta por el cliente.
- Los hooks CMS repiten el mismo stamping para escrituras que no atraviesen el DAL. Los registros sintéticos siguen pasando validaciones estructurales y de integridad; el marcador evita su clasificación como operación real y su entrada en el Outbox AEAT.
- TPV adopta el mismo marcador; se renombra el helper de timestamp a `tpvRecordTimestamp.js`.
- La verificación de cadena usa el mismo algoritmo para todos los movimientos; el Outbox AEAT admite solo `OPERATIONAL` y C3 solo lotes homogéneos `SYNTHETIC_TEST`. Los registros históricos sin marca permanecen sin clasificar.
- Los movimientos sintéticos no generan eventos de clasificación AEAT en el Outbox.
- Eliminados `qaRecordMarker.js`, su suite, los prefijos `PRUEBA-...` en escritores de reservas/TPV y los marcadores textuales del E2E. `hasPruebaMarker` deja de ser un clasificador.
- Los discriminadores técnicos `recordSource=TPV_LEDGER`, entornos de transporte AEAT y correlación `testRunId/traceId` permanecen porque no representan naturaleza. Alias históricos `SIMULATED_TPV_*` y el valor antiguo `PRUEBA` se conservan solo para lectura/migración acotada; no autorizan escrituras nuevas.
- Se verificó y añadió el campo opcional `recordNature:TEXT` en CitasF2, LibroAsientosContablesDetalle, HistoricoCierresZ y RegistrosHorariosStaff; MovimientosCaja y TransaccionesTPV ya lo tenían. No se modificaron items ni permisos CMS.
- No se migraron ni borraron registros históricos, no se reseteó CajaActual y no se cambió ningún permiso. El modo ACTIVIDAD_REAL, sus bloqueos de edición/borrado y el gate de publicación aún requieren implementación y validación específica.
- La rama PR #1052 continúa Draft. No hay CI asociado al HEAD de estos cambios; no se declara PASS.

- Inventario Wix de naturaleza (solo lectura, 2026-12-11): MovimientosCaja 1 sin marca (`SIMULACRO-1`); TransaccionesTPV 1 con valor antiguo `PRUEBA`; CitasF2 17 sin marca; LibroAsientosContablesDetalle 3 sin marca (`TPV-QA-1`); HistoricoCierresZ 1 sin marca; RegistrosHorariosStaff 0. No se migraron ni editaron filas históricas.


## Validación final de clasificación unificada — 2026-12-11

- Último HEAD funcional validado en CI: `ea7f56c3d422959f9d679b60aff616b56cfc5c5a`; después solo se añadieron notas/documentación. PR #1052 sigue abierta en Draft, sin merge ni despliegue.
- Backend offline quality gates: SUCCESS — 137 suites / 1.194 tests / 0 fallos; Layer 1: 41 suites / 555 tests; Layer 2: 24 suites / 291 tests.
- AEAT XML/XSD: SUCCESS. Gitleaks: SUCCESS. npm audit y publicación del informe siguen SKIPPED por configuración del workflow.
- El campo `recordNature:TEXT` opcional está verificado en las seis colecciones nativas clasificadas. Cuatro campos se añadieron en Wix; no se modificaron items ni permisos.
- Se retiraron los clasificadores por prefijo y los módulos auxiliares duplicados. Los alias `SIMULATED_TPV_*` y el valor histórico `PRUEBA` se conservan solo para lectura/migración; no son clasificadores de nuevas escrituras.
- No se migraron registros antiguos, no se borró ni reinició CajaActual, no se modificaron permisos ni se publicó Wix.
- `DATA_LIFECYCLE_MODE` permanece en `FASE_DESARROLLO`. La activación de bloqueos CRUD en `ACTIVIDAD_REAL`, el procedimiento de limpieza selectiva y el gate de publicación son trabajo separado y siguen pendientes.


## Addendum — verificación M365 y CI offline — 2026-12-11 03:23 CET

- Relectura en vivo de SharePoint con `admin@marianmadrid.es`: sitio `MarianMadridCumplimiento` accesible y bibliotecas `Documentos` / `MarianMadrid_RegistroFiscal` presentes. El drive fiscal coincide con el ID fijado en `PLAN-EJECUCION-M365-CAPA-EXTERNA-2026-12-11.md`.
- La raíz fiscal contiene las ocho carpetas funcionales. En `08_Auditoria_y_Trazabilidad` se observan `ADRs_Decisiones_Arquitectura`, `Alertas_Sistema` y `Logs_Integridad_HashChain`; Alertas y Logs están vacías.
- Permisos leídos en la raíz: Propietarios `owner`, Integrantes `write`, Visitantes `read`. No se modificaron permisos ni se comprobó membresía individual.
- PR #1052 sigue abierta Draft, HEAD observado `a0b94c27dfb063f6c3139f3e4de30981a81aed94`. Para ese HEAD: Backend offline quality gates SUCCESS, AEAT XML/XSD SUCCESS y Secret scanning SUCCESS. `npm audit` y el upload del informe permanecen SKIPPED.
- No hay ejecución de app-only Wix Runtime, carga sintética ni read-back SHA-256 acreditados. El conector disponible es delegado y no prueba la identidad de aplicación Wix.
- No se encontró herramienta conectada para administrar Power Automate; PA-C3-01/02 siguen sin crear/verificar. No se ha escrito ningún archivo en SharePoint en esta sesión.
- Se actualiza el plan de ejecución M365 con la evidencia, límites y secuencia pendiente. No se fusionó PR, no se desplegó Wix, no se alteraron datos ni permisos y el estado productivo continúa NO-GO.


## Addendum — endurecimiento preventivo de Capa 3 — 2026-12-11

- En PR #1052 se restringió `uploadAndVerifySharePointPackage` a manifiestos `SYNTHETIC_TEST / ACCOUNTING_REVIEW_DRAFT / INTERNAL_DRAFT_ONLY`; el control se ejecuta antes de recuperar credenciales o llamar a Graph. Se eliminó la ruta de escritura a `05_Paquetes_Gestoria_Trimestral` para `PRODUCTION_CANDIDATE`. La única ruta de escritura permitida en C3 es `_QA_SINTETICO`.
- El diagnóstico Graph diferencia correctamente token adquirido y sitio accesible si falla una fase posterior. Contratos estáticos añadidos para estas reglas.
- Commits `69bf7fe3704c0fd9ecf9d94a5489952db3db73f4` y `48274e8dd0a86fd9fc141e0ec4a871d50a95a692`. PR #1052 continúa Draft/no merge.
- La lectura posterior confirma los archivos actualizados, pero no hay todavía workflow CI en el nuevo HEAD; no declarar los nuevos cambios validados. CI del HEAD anterior no los cubre.
- Sin cambios en Wix Runtime, SharePoint, secretos, permisos, datos, Power Automate o producción. La entrega E2E app-only y los flujos siguen pendientes.


## Addendum C3 — endurecimiento Graph y pruebas HTTP simuladas — 2026-12-11

- Se incorporan límites de paquete (4 MiB), reintentos acotados solo para GET idempotentes y respeto de Retry-After; no se reejecutan POST/PUT por ambigüedad de resultado.
- Se amplían pruebas de HTTP simulado Graph y consistencia Outbox PENDING/VERIFIED. Se mantienen los tres marcadores obligatorios de manifiesto sintético y la ruta exclusiva _QA_SINTETICO.
- La validación CI debe asociarse al nuevo SHA; el estado previo no cubre este cambio.
- Sin cambios en AEAT writers, Snapshot Fiscal, TPV/Online writers, permisos Entra, SharePoint real, Wix Runtime ni publicación.


## Addendum CI — validador AEAT conectado a PR — 2026-12-11

- Se amplía el workflow AEAT XML validator tests para ejecutarse en pull_request contra main y en workflow_dispatch, además de su push de la rama de validación.
- Objetivo: que la suite Python/XSD del validador oficial también se ejecute en la PR de integración, no solo el workflow combinado XML/XSD.
- La ejecución se considera acreditada únicamente si aparece asociada al HEAD final de PR #1052.


## Addendum C3 — ajuste final de autorización y test pagination — 2026-12-11

- Se corrige el test de paginación para excluir el POST OAuth de login.microsoftonline.com al contar los POST de Graph; la prueba debe verificar que la búsqueda paginada no crea la carpeta si ya existe en la página siguiente.
- Los cuatro webMethods de administración C3 (preparación, lectura Outbox, entrega manual y diagnóstico Graph) quedan restringidos por Permissions.Admin además de mantener requireMarianManager y rate limit.
- Se añade contrato estático para asegurar el nivel Wix Admin en los cuatro métodos.
- La validación CI debe repetirse sobre el nuevo HEAD; no se atribuye SUCCESS a ejecuciones previas.


## Addendum CI final gate — 2026-12-11

- Se corrigió el contrato estático de permisos para comparar el salto de línea real en el código de los cuatro webMethods C3.
- La última ejecución del commit previo detectó una única aserción errónea en el test de paginación (contaba el POST de OAuth como si fuera POST Graph); se corrigió para contar únicamente llamadas a graph.microsoft.com.
- El HEAD actual debe obtener ejecuciones nuevas; los resultados previos de c92c94f no se atribuyen al commit final.


## Nota de seguimiento de CI — 2026-12-11

- En la ejecución del commit 517006c, las nueve pruebas Graph offline pasaron; falló una aserción estática nueva por el literal de salto de línea del test. El contrato se ha corregido en el HEAD posterior.
- El test de paginación también quedó corregido para contar exclusivamente los POST a Graph, no la solicitud POST de OAuth.
- Revalidar todos los workflows sobre el commit que resulte de este cambio documental.


## M365 — revalidación posterior del 2026-12-11

- SharePoint delegado autenticado como `admin@marianmadrid.es`; sitio y drive fiscal confirmados. Esto no sustituye la prueba app-only desde Wix Runtime.
- ACL efectivas observadas en 05, 07 y 08: grupo Integrantes con `write`, Visitantes con `read`, Propietarios con `owner`. No se modificaron ni se auditaron miembros individuales. Bloquear datos laborales/reales hasta revisión de grupos y aislamiento.
- `_QA_SINTETICO` no existe y no se creó: la acción disponible de creación no garantiza seleccionar el drive fiscal exacto. No se escribieron archivos ni carpetas.
- Purview: catálogo de etiquetas accesible devolvió cero; licencias, retención y Records Management no quedan demostrados. Power Automate: no se encontró conector administrable; flujos PA-C3-01/02 pendientes de creación en portal.
- PR #1052 sigue abierta Draft/no merge, HEAD `8e1eba8b548235f357bf62ffdb100839f0220cfc`; GitHub reporta `mergeable=false`. Cuatro workflows de ese HEAD: SUCCESS. No equivale a validación Runtime ni conformidad AEAT.
- Sin cambios en Wix, Entra, secretos, permisos, datos ni producción. NO-GO para ingesta real.
