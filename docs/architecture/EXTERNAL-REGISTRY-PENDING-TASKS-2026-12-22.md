> **BACKLOG HISTÓRICO / NO OPERATIVO:** PR #2223 retiró el gate global; el cron horario y el runner con dominios por defecto están activos en código y pueden intentar Graph writes si se publica. Este backlog no autoriza provisión, ACL, flujos, uploads ni dispatch. Runtime/ACL/read-back siguen sin verificar. Prevalecen [Integraciones — alcance y vigencia](../integraciones/README.md), [STATE-NOW](../STATE-NOW.md) y [PROJECT-DIRECTIVES](../PROJECT-DIRECTIVES.md).

# Backlog histórico pausado — Capa Externa (corte 2026-12-28)

> El [Dossier consolidado de Capa Externa](CAPA-EXTERNA-DOSSIER-CONSOLIDADO-2026-12-28.md) añade las decisiones de negocio, la separación RAW/Gestoría, el estado real de los exportadores CSV y los datos faltantes. Esta sección prevalece sobre estados históricos de tareas de Fase 2/3 que contradigan el estado operativo de [STATE-NOW](../STATE-NOW.md).

- **Fase 1:** diseño y destino canónico identificados; evidencias de aprovisionamiento y preflight son parciales/históricas. No afirmar que las ACL, retención, versionado, NoCrawl o upload/read-back desde Wix estén certificados.
- **Fase 2:** pendiente. El generador de facturas y el generador/exportador mensual de cierres Z ya existen parcialmente en código. Pendientes: mapping CMS exacto, nombre/campos de `LibroAsientosContablesDetalle`, semántica fiscal/contable aprobada, layout Z aprobado, paginación sin límite silencioso, hardening real de ACL y biblioteca Gestoría con Drive ID propio.
- **Fase 3:** runner y cron horario habilitados en código tras PR #2074. La aceptación Runtime sigue pendiente: canario sintético controlado, grant app-only/ACL efectiva, upload/read-back/hash desde Wix Runtime, conciliación y monitorización. Las proyecciones de datos restringidos permanecen fail-closed hasta completar revisión de finalidad/privacidad.
- **Seguridad:** el rol `Wix_AppendOnly_SinBorrado` no debe concederse a `Integrantes`. Revisar el script actual antes de Apply: el runbook histórico advierte que no crea ese rol y que su interfaz no coincide con los comandos descritos. Mantener las restricciones de 05/07 y 08.
- **Power Automate:** no crear PA-01..PA-05 como writers ni como extractores. Solo alertas/conciliación auxiliar; confirmar conexiones/licencias antes de diseñar notificaciones.
- **No reconstruir RawSourceOutbox ni circuitos equivalentes.**

---

## Reconciliación histórica F1-T5 — 2026-12-22 (PR #1597 integrada)

## Reconciliación histórica — 2026-12-23 (supersedida)

> Esta sección inicial es la única reconciliación vigente del backlog. Las secciones históricas posteriores conservan análisis y criterios de origen, pero sus estados de código/PR/CI no se reutilizan. Prevalece [STATE-NOW](../STATE-NOW.md).

- `src/backend/exports/sharePointSync.js::buildArtifact` ya no incluye `rawPayload`. Los ocho dominios operativos emiten solo sobre de metadatos técnicos y una referencia SHA-256 opaca; no exportan campos de negocio, PII ni payloads completos.
- Se añade `qaAnnotations`, alimentado exclusivamente desde `QAE2ESimulaciones`. La proyección permite únicamente metadatos sintéticos y evidencia escalar validada; los registros heredados/no conformes se omiten.
- La ruta lógica es `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/QA_Annotations/{año}/{mes}`. El resolver es lógico; la existencia física y ACL por ruta siguen requiriendo preflight.
- La bandera global del sync general fue retirada en PR #2074; el cron horario invoca el runner incremental. `QA_ANNOTATIONS_SYNC_ENABLED=false` mantiene deshabilitado el WebMethod manual de escritura QA, que es un flujo independiente.
- `preflightQaE2eAnnotationsToSharePoint` verifica ruta/hash sin upload, lock ni cursor. `syncQaE2eAnnotationsToSharePoint` permanece bloqueado por el flag false; solo podrá habilitarse tras preflight Runtime de carpeta/ACL y autorización expresa.
- No se ha ejecutado aún Wix Runtime Graph preflight ni upload/read-back. CI offline no acredita permisos efectivos, carpeta física ni E2E.
- C3 fiscal y módulos AEAT permanecen separados y sin cambios. Power Automate sigue limitado a alertas y conciliación.

**Reclasificación de gates:** F12-03 (eliminación de rawPayload del worker Graph) está implementado en código y cubierto offline; F12-04 (exportación de datos de negocio) queda fuera del alcance porque no se exportan datos de negocio. La validación Graph por ruta/ACL, Runtime, conciliación y reset de la biblioteca de QA siguen pendientes. Release NO-GO hasta superar los gates de TPV, reservas, privacidad operativa y Runtime.

---


La fotografía histórica de la baseline `08f10400...` y las listas antiguas de PR no representan el estado actual. Prevalece [STATE-NOW](../STATE-NOW.md).

- PR #1597 está MERGED en main, merge SHA `f1168c5d30e2d399ebec744bfd20137b3abc81ed`. Follow-up `3e54bcb748d0418eabf8ffdcd9ffaeafe75c0fca` elimina escrituras CMS durante dry-run; Backend offline y Wix platform guards SUCCESS en ese SHA (`51104371970`, `51104372116`).
- El motor `sharePointSync.js` y el WebMethod Admin-only `runSharePointSyncDryRun` están integrados. El motor procesa ocho dominios y usa `_updatedDate`, solapamiento/retraso de seguridad, paginación, lock `ControlOperativo` y cursor CAS.
- **P1-06: PARCIALMENTE IMPLEMENTADA EN CÓDIGO.** Se implementaron ventana incremental, paginación y checkpoint CAS. No se han probado en Runtime late-arrival, replay, duplicados, ordenación, límites por origen ni recuperación tras timeout; no declarar cierre.
- **P3-07: PARCIALMENTE IMPLEMENTADA EN CÓDIGO (corte histórico supersedido).** La referencia `ENABLED=false` quedó obsoleta al retirar la bandera global en PR #2074. El runner y cron están habilitados en código; no se acredita ejecución Runtime, retry/backoff operacional ni reanudación.
- PR #1599 elimina el lock del dry-run: lee las fuentes Wix, calcula SHA-256 y verifica carpetas canónicas con Graph GET, sin escrituras Wix CMS/`ControlOperativo`, locks, uploads, cursores ni alertas. El lock CAS permanece solo en el worker normal.
- El cron `syncSharePointRegistryJob` está declarado (`9 * * * *`, timeout 180) e invoca el worker sin bandera global. El despliegue/ejecución en Wix Runtime y el grant Graph app-only siguen sin verificarse; CI no sustituye esta aceptación.
- En el corte histórico de esta sección, los artefactos eran JSON con `rawPayload`, no XLSX legal. El estado actual del payload debe leerse en la reconciliación vigente al inicio del documento. El registro tiene 1.230 campos inventariados y 0 columnas legales aprobadas. Mapping, finalidad/base jurídica/retención, generador XLSX, aceptación profesional, upload/read-back Runtime y conciliación E2E siguen pendientes.
- Runtime Wix/Graph: NOT RUN. No se ha tocado tenant, secretos, ACL, jobs ni datos transaccionales. RELEASE permanece NO-GO.

---

## Addendum prioritario — retirada del Outbox heredado — 2026-12-22

El propietario confirmó que RawSourceOutbox y sus flujos de código se eliminan; no se construye un sustituto Outbox. La fuente son las colecciones Wix personalizadas originales. PR #1584 está integrada en main (merge SHA 27d3caf68f48d573fcf0e44f3162aeb931566ea4): retira sidecars de eventos/reservas/fichajes, módulos, endpoint, WebMethods, panel, política CMS y cron, preservando los escritores nativos y el C3 separado.

Evidencia Wix: Get Collection pre-borrado HTTP 200 (NATIVE, revisión 19, 35 campos); Count HTTP 200 (totalCount=0); DELETE HTTP 200; GET posterior HTTP 404 WDE0025. P0-11 (retirada CMS) queda COMPLETADA. El exportador general Wix→Graph, mapping campo a campo, revisión/idempotencia y read-back no están implementados. Power Automate no será extractor ni writer; solo alertas y conciliación.

P0-01, P0-02 y P0-05..P0-10 quedan resueltas/supersedidas por PR #1584 integrada en main. P0-03 (auditoría completa de Z) y P0-04 (trazabilidad TPV/ledger) siguen como tareas independientes. P0-11 está COMPLETADA. Release sigue NO-GO.

# Backlog atómico — cierre técnico de la capa externa Wix → Microsoft 365

**Corte de verificación:** 2026-12-22  
**Repo:** nachoortegazgz/marianmadridz  
**Main leído:** 08f10400eb97ab723bb98e960511ce885b8792bd  
**Estado de la baseline histórica:** DISEÑO DOCUMENTADO PARCIAL · IMPLEMENTACIÓN NO CERTIFICADA · RELEASE NO-GO. Para el estado vigente, consultar el addendum F1-T5 al inicio y STATE-NOW.

> **Límite temporal:** este backlog conserva un corte de código anterior (`08f10400...`) y sus addenda históricas. No es fuente del estado actual de PRs, checks, SHA ni configuración tenant. Para el estado vigente, usar `docs/STATE-NOW.md` y revalidar GitHub/Wix/M365. Ninguna tarea marcada completada en el cuerpo histórico autoriza efectos externos.

Este backlog convierte los hallazgos y decisiones verificadas en tareas atómicas. La prioridad expresa dependencias y riesgo; no es autorización para publicar, activar writers/jobs, modificar ACL, realizar operaciones fiscales o tocar datos productivos.

## 1. Estado consolidado

### 1.1 Arquitectura vigente

1. Wix Apps y CMS son el origen de los hechos operativos según el dominio que cada aplicación gobierna.
2. La escritura de negocio ocurre primero en Wix. La exportación externa no confirma ni altera ventas, pagos, reservas, devoluciones, cierres ni fichajes.
3. No se crea ni alimenta una segunda colección RAW/Outbox. RawSourceOutbox fue eliminada de CMS (DELETE 200; GET 404 WDE0025) tras confirmar cero registros. No recrear.
4. SharePoint MarianMadrid_RegistroFiscal es el repositorio externo documental, con ocho raíces canónicas ya identificadas. Los Excel son derivados reconstruibles, no ledgers ni fuentes de verdad.
5. El diseño reserva el único writer externo al backend Wix mediante Microsoft Graph v1.0. Power Automate se limita a observación de metadatos/manifests, alertas internas y conciliación auxiliar; no lee Wix, no escribe archivos/libros, no reintenta el writer ni hace write-back.
6. La ruta Graph app-only + generación XLSX todavía no está implementada ni probada en Wix Runtime. Los endpoints Excel Workbook revisados no aceptan Application permissions para las operaciones consideradas; el diseño contempla generar el XLSX en backend y cargar el binario con Drive API, sujeto a spike de compatibilidad Velo.
7. No se ha certificado el cumplimiento legal total. Las columnas Excel, transformaciones, finalidades, bases jurídicas y retenciones no tienen aprobación final.

### 1.2 Inventario y linaje

- Snapshot CMS versionado: 45 colecciones, 16 NATIVE, 29 WIX_APP, 1.230 campos; fecha del inventario 2026-12-17. No es una lectura live del esquema a fecha de este corte.
- Registro canónico: docs/architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json.
- 0 columnas legales Excel aprobadas.
- Linaje estático cubierto para siete colecciones críticas: TransaccionesTPV, CajaActual, MovimientosCaja, HistoricoCierresZ, LibroAsientosContablesDetalle, RegistrosHorariosStaff y CitasF2: 481 campos; 357 con referencias literales y 124 sin coincidencia en los módulos inspeccionados. Los 749 campos restantes no tienen linaje inspeccionado en ese lote.
- Las 9.758 referencias contabilizadas son coincidencias textuales/heurísticas, no una prueba AST, semántica, de ejecución o de valores persistidos.
- Se compararon 18 módulos críticos de la baseline 767b736e43161a931ddb619535dbdb2c8bcd4080 con main 08f10400eb97ab723bb98e960511ce885b8792bd; los contenidos de esos módulos fueron byte-idénticos. Esto solo valida correspondencia estática de los archivos comparados.

### 1.3 Código y pruebas

- **Snapshot histórico superado:** las observaciones siguientes describían la baseline anterior a PR #1584. PR #1584 retiró e integró el circuito RAW/Outbox completo; no atribuir aquellos callsites, cron o estados de PR #1522/#1523 a main actual.
- No hay evidencia Runtime Wix, app-only Graph, SharePoint write/read-back, Power Automate tenant actual, E2E, publicación o remisión AEAT en este corte.

## 2. Estado de PRs y CI

El estado de PRs, SHA y checks es dinámico y se mantiene exclusivamente en [STATE-NOW](../STATE-NOW.md). Las listas de PR incluidas en addenda posteriores de este backlog son fotografías históricas: no deben usarse para decidir integraciones. Antes de fusionar, consultar el HEAD actual, comparar con `main`, revisar el diff completo y exigir PASS en el SHA exacto.

## 3. Tareas atómicas pendientes

### P0 — Integridad del negocio y corrección de la retirada RAW

| ID | Tarea atómica | Criterio PASS / evidencia requerida | Dependencia |
|---|---|---|---|
| P0-01 | Revisar diff y contrato de PR #1522 | RESUELTA/SUPERSEDIDA por PR #1584: sidecars retirados; persistencia nativa conservada; Layer 1/2 y suite offline PASS | PR #1584 |
| P0-02 | Diagnosticar PR #1523 | RESUELTA por PR #1584: contratos de eventos/Graph actualizados con regresión de persistencia nativa; suites offline PASS | PR #1584 |
| P0-03 | Verificar flujo de cierre Z completo | Trazar llamada → validación → autorización → segundo recuento → persistencia → histórico → respuesta; preservar tpvCierres.web.js como único responsable de Z y el segundo recuento como prevalente | P0-02 |
| P0-04 | Inspeccionar venta TPV y ledger de caja | Seguir cada medio de pago, pago mixto secuencial, cambio, movimiento, devolución y referencias de idempotencia hasta persistencia; comprobar que no se pierde información al retirar sidecar | P0-01 |
| P0-05 | Retirar sidecar RAW de reservas | COMPLETADA: retirado de events.js y bookingSaga.js; ciclo de reservas y reconciliaciones nativas conservados; PR #1584 | PR #1584 |
| P0-06 | Retirar sidecar RAW de fichaje/laboral | COMPLETADA: dispatch retirado; persistencia RegistrosHorariosStaff intacta; contratos offline PASS; PR #1584 | PR #1584 |
| P0-07 | Retirar sidecars RAW de eCommerce y Wix Apps | COMPLETADA: captura lateral eliminada; eventos Wix y procesamiento de Order Transactions nativos preservados; tests PASS; PR #1584 | PR #1584 |
| P0-08 | Retirar handlers RAW de events.js | COMPLETADA: imports y sidecars RAW retirados; handlers Wix y replay/refund guards preservados; tests PASS; PR #1584 | PR #1584 |
| P0-09 | Retirar cron recoverRawSourceOutboxJob | COMPLETADA: cron y worker retirados; jobs.config parity 16/16 y suites PASS; PR #1584 | PR #1584 |
| P0-10 | Eliminar módulos RAW huérfanos | COMPLETADA: módulos de Outbox, endpoint, recovery, writer y suites exclusivas eliminadas; rawSharePointRouting.js preservado como resolver puro; C3 Graph conservado; PR #1584 | PR #1584 |
| P0-11 | Retirada física de RawSourceOutbox | COMPLETADA: count 0, DELETE 200, GET 404 WDE0025; código de consumidores en PR de retirada | P0-10 |

### P1 — Contrato de persistencia e integración Wix

| ID | Tarea atómica | Criterio PASS / evidencia requerida |
|---|---|---|
| P1-01 | Releer esquema live de las 45 colecciones | Snapshot nuevo con fecha, IDs, revisiones, permisos, campos anidados y propietario Wix App; reconciliado con el snapshot 2026-12-17 |
| P1-02 | Inspeccionar los 749 campos restantes | Productor, consumidor, símbolo/archivo, tipo real, semántica, nulabilidad, origen de verdad y prueba; no inferir por nombre |
| P1-03 | Completar subesquemas críticos | Campos anidados y arrays de líneas, pagos, desglose fiscal, contacto, devoluciones, movimientos, fichajes y referencias; fixtures QA con placeholders explícitos |
| P1-04 | Verificar persistencia íntegra en CMS | Para cada operación, comparar payload de entrada con registro persistido y lectura posterior; identificar campos perdidos, normalizados o derivados |
| P1-05 | Definir contrato de registro técnico de integración | Verificar primero si RegistroIntegracion existe y su uso real; definir ID origen, dominio, evento, versión, estado, checkpoint, intento, hash, timestamps, correlación, error y retención; no crear colección duplicada ni Outbox |
| P1-06 | Diseñar cursor y recuperación incremental | **PARCIAL EN CÓDIGO (PR #1597):** `_updatedDate`, overlap/safety lag, paginación CMS/eCommerce y cursor CAS. Runtime: late-arrival, replay, duplicados, concurrencia, timeout y ausencia de huecos por origen NOT RUN; completar pruebas antes de cerrar |
| P1-07 | Formalizar idempotencia por dominio | Claves deterministas para venta, pago, devolución, reserva, cierre Z, fichaje y documento; pruebas de duplicado, orden invertido y retry |
| P1-08 | Revisar identidad/permisos Wix backend | Confirmar SDK V2, webMethods, roles y elevación mínima; autorización servidor y manejo de eventos sin identidad de caller |
| P1-09 | Definir manejo de errores | Clasificación retryable/permanent, backoff, dead-letter técnico sin segundo writer, alertas, replay autorizado y read-back |

### P2 — Mapeo normativo y libros derivados

| ID | Tarea atómica | Criterio PASS / evidencia requerida |
|---|---|---|
| P2-01 | Completar registro campo→destino de 1.230 campos | Para cada campo: productor, consumidor, significado, finalidad, base jurídica, categoría privacidad, workbook/hoja/columna, transformación, regla de validación y retención |
| P2-02 | Clasificar los 474 campos WIX_APP | Determinar si son datos exportables, metadatos, duplicados o propiedad exclusiva de Wix App; documentar API autorizada |
| P2-03 | Aprobar mapping TPV y pagos | Separar venta, líneas, cobros, medios mixtos, cambio, devoluciones y factura; aprobación contable/fiscal antes de columna legal |
| P2-04 | Aprobar mapping caja y cierre Z | Distinguir CajaActual (proyección), MovimientosCaja (ledger), sesión, arqueo X, cierre Z e histórico; evitar doble conteo |
| P2-05 | Aprobar mapping contable | Revisar LibroAsientosContablesDetalle, cuentas, debe/haber, plan contable y obligación real; no inferir Diario PGC |
| P2-06 | Aprobar mapping reservas | Separar Bookings nativo, F1 comercial, F2 auxiliar, depósitos/pagos, cancelaciones y exposición; no exportar perfiles completos |
| P2-07 | Aprobar mapping laboral | Jornada inicio/fin, zona horaria, rectificaciones, actor, conservación y acceso restringido; convenio aplicable |
| P2-08 | Confirmar régimen fiscal real | Modelo censal 036/037, IAE, IRPF, IVA, SII, periodicidad, exenciones y elegibilidad del régimen anual; aprobación gestoría |
| P2-09 | Confirmar alcance SIF/Veri*Factu | Productor del software, declaración responsable, modalidad aplicable, calendario vigente y QR; no implementar ni activar envío AEAT en esta fase |
| P2-10 | Aprobar catálogo de libros Excel | Nombre, propósito, autoridad, propietario, hojas, columnas, tipos, fórmulas, versionado, periodo, archivo y reconstrucción |
| P2-11 | Aprobar política de privacidad/retención | Minimización, categorías, bases, acceso, conservación, bloqueo, borrado y evidencias por clase documental |

### P3 — Writer Microsoft Graph y SharePoint

| ID | Tarea atómica | Criterio PASS / evidencia requerida |
|---|---|---|
| P3-01 | Verificar identidad de aplicación Graph | App ID/tenant, certificado o secreto custodiado, expiración, rotación, principal de servicio y propietario; no exponer secretos |
| P3-02 | Diseñar permisos mínimos Graph | Preferir Sites.Selected y grants específicos cuando sean compatibles; justificar scopes y validar token/roles efectivos |
| P3-03 | Spike de compatibilidad XLSX en Velo | Elegir librería npm compatible con Wix Editor clásico/Node runtime; generar, abrir, modificar y leer XLSX en Runtime; revisar licencia, SCA, memoria y límites |
| P3-04 | Implementar generador XLSX determinista | Plantillas versionadas, tipos, fórmulas, fechas, decimales, encoding, hojas y pruebas reproducibles |
| P3-05 | Implementar carga binaria Graph | **JSON create-only implementado en código** mediante Graph Drive API; XLSX/large-file y Runtime siguen pendientes. No habilitar sin mapping aprobado y autorización |
| P3-06 | Implementar manifiesto y hash | **Parcial en código:** artefacto JSON versionado, ID determinista por dominio/registro/revisión y SHA-256; faltan manifest legal/mapping aprobado y evidencia Runtime/read-back para el flujo F1-T5 |
| P3-07 | Implementar recuperación incremental | **PARCIAL EN CÓDIGO (PR #1597):** lock `ControlOperativo`, cursor persistente/CAS, overlap y paginación. Retry/backoff/reanudación y recuperación Runtime con late-arrival/replay/concurrencia pendientes |
| P3-08 | Verificar SharePoint read-back | **Implementado en código para writer JSON C3** con GET posterior y SHA-256; prueba Runtime Wix→Graph y read-back del motor incremental aún NOT RUN |
| P3-09 | Revalidar biblioteca y ocho raíces | Lectura live de estructura, ACL heredadas/rotas, miembros, principals, versionado, retención, NoCrawl y auditoría; no cambiar ACL sin autorización |
| P3-10 | Probar writer en entorno controlado | Datos PRUEBA, rutas aprobadas en biblioteca real, rollback y read-back; no crear biblioteca QA paralela ni usar registros reales sin aprobación |

### P4 — Power Automate, pruebas y operación

| ID | Tarea atómica | Criterio PASS / evidencia requerida |
|---|---|---|
| P4-01 | Releer inventario Power Automate tenant | Environment, flows, owners, connections, run history y solutions; no asumir el estado de la lectura 2026-12-18 |
| P4-02 | Definir flows estrictamente observadores | Solo metadatos/manifests ya exportados, alertas internas y conciliación auxiliar; sin triggers de Wix, escritura de libros o reintentos writer |
| P4-03 | Verificar licencias y conectores | Confirmar Business Standard/Free, conectores estándar y ausencia de HTTP/Premium no autorizado |
| P4-04 | Probar alertas internas | Destinatarios internos, datos minimizados, throttling, dedupe y pruebas PRUEBA; no notificar clientes |
| P4-05 | Diseñar conciliación auxiliar | Comparar manifest/read-back, reportar deltas sin modificar datos fuente ni volver a ejecutar writer |
| P4-06 | Pruebas unitarias/contractuales | Cobertura de productores, consumidores, mappings, idempotencia, concurrencia, errores y datos límite |
| P4-07 | Pruebas offline integración | Wix/Graph/SharePoint sustituidos por adaptadores contractuales; no confundir con Runtime |
| P4-08 | Wix Preview controlado | WebMethods, permisos, CMS y frontend; no usar Preview como prueba de backend events |
| P4-09 | Wix backend events E2E | Solo con revisión publicada controlada: eventos at-least-once, duplicados, orden y ausencia de identidad de caller; requiere autorización específica de publicación |
| P4-10 | E2E SharePoint real | Writer app-only, read-back, hash, ACL, idempotencia y conciliación sobre datos PRUEBA; autorización explícita |
| P4-11 | Cierre Z 23:30 Europe/Madrid | Ventana local [D-1 23:30, D 23:30), DST, freeze, pendientes, segundo recuento, read-back y exportación; no cerrar si falta recuento o conciliación |
| P4-12 | Verificar reservas duales | F1 visible/pagada; F2 backend auxiliar no reservable, mismo recurso e inicio F1.end + exposición; rollback/reconciliación |
| P4-13 | Verificar jornada laboral | Inicio/fin concretos, conservación 4 años, acceso empleado/representación/Inspección y correcciones auditables |
| P4-14 | Seguridad y privacidad E2E | RBAC, mínimo privilegio, secretos, PII, logs, retención, backup y recuperación |
| P4-15 | CI de SHA final y revisión | Todos los workflows obligatorios SUCCESS sobre el SHA exacto; diff revisado y PR aprobada |
| P4-16 | Aceptación y release gates | Gestoría fiscal/laboral, privacidad, propietaria; GO explícito separado para merge, tenant, publicación y efectos reales |

## 4. Secuencia recomendada

1. Primero cerrar PR #1522 y #1523: revisión de diff/tests, resolver fallo Z y asegurar persistencia de dominio.
2. Después retirar RAW por dominios, una PR por productor/consumidor, sin borrar módulos compartidos prematuramente.
3. Completar inventario y linaje de CMS, empezando por subesquemas críticos y luego los 749 campos restantes.
4. Cerrar el contrato de integración y el mapping legal antes de construir libros.
5. Hacer spike XLSX/Graph y demostrar writer/read-back en Wix Runtime con datos PRUEBA.
6. Revalidar SharePoint y PA tenant, manteniendo PA observador y sin cambios de ACL.
7. Ejecutar pruebas Runtime/E2E con autorización, luego aceptación profesional y gates de release.

## 5. Bloqueos y límites vigentes

- No declarar conformidad legal global ni mapping aprobado.
- No activar pagos/capturas reales, facturación fiscal, Veri*Factu, remisiones AEAT, notificaciones a clientes, jobs ni automatizaciones productivas.
- No publicar Wix ni probar backend events en Preview: Wix documenta que backend events requieren sitio publicado.
- No cambiar ACL, secretos, conexiones o permisos de Graph/SharePoint sin autorización específica.
- RawSourceOutbox está eliminada y no debe recrearse. La rama de retirada de código sigue pendiente de integración/sync Runtime; no ejecutar código heredado.
- No considerar SUCCESS de CI como Runtime, tenant, E2E o despliegue.

## 6. Registro de lote obligatorio

Cada tarea/PR debe registrar: objetivo y prioridad, causa raíz y certeza, archivos, productores/consumidores, criterios PASS/FAIL, tests realmente ejecutados, SHA exacto, riesgos, rollback, autorizaciones requeridas y siguiente tarea.


## Reconciliación posterior — 2026-12-22 (GitHub HEAD consultado)

La tabla histórica de PRs de la sección 2 queda supersedida por esta lectura posterior. No usar sus estados antiguos:

| PR | HEAD observado | Estado actual observado | Check observado |
|---|---|---|---|
| #1522 retirada sidecar ventas TPV | `db987a484853717345b42ba5d3fa92e99f55373d` | Open, Draft | Backend quality gates SUCCESS |
| #1523 retirada sidecar cierre Z | `32fd2661051ab03bad1d732b16d2a2fcdbf123d0` | Open, Draft | Backend quality gates SUCCESS; el fallo citado arriba corresponde a un SHA anterior |
| #1524 checklist/backlog y estado | `5767264b9946dda0e91528224ee5f8330c224b14` | Open, Draft | Backend quality gates SUCCESS; Markdown local links SUCCESS |
| #1525 correcciones P0 TPV/caja/reservas | `404f97b0f7cae82ed20be39956c0c21659d77ddb` | Open, Draft | Backend quality gates SUCCESS |
| #1526 correcciones widgets | `c4472008dfbbd8bb2d6fd617cccaa8d94783877a` | Open, Draft | Backend quality gates SUCCESS |
| #1527 borradores legales | `b380faea24397dbe130ae2987d2cf5ab66dff942` | Open, Ready for review | CI declarado SUCCESS en descripción; no equivale a publicación Wix |
| #1528 guardrails y script SharePoint | `b2fa6626cc590cd39e2fd316b5fad3917a2a62c9` | Open, Ready for review | Verificar checks sobre este HEAD antes de integrar |
| #1529 auditoría Pages/Stores | `41c3f81f8e20a4362f0123b5c98a6d7a6137aa95` | Open, Ready for review | CI declarado SUCCESS en descripción |
| #1530 política laboral pura | `1e5024d354b81ffe9eb37c05585ae1a70e9d3add` | Open, Ready for review | Backend offline quality gates SUCCESS |
| #1531 series R1-R5 y builder UBL | `75250f884accf6eec30400864ae7a9f92ae15be1` | Open, Ready for review | Backend offline quality gates SUCCESS |

La consulta de PRs abiertas devolvió 19 PRs (#1513–#1531). Las PRs #1513–#1521 siguen abiertas y Draft en la lectura efectuada; no se cierran automáticamente: primero hay que comparar diffs y dependencias con la serie nueva. Los checks SUCCESS solo acreditan el SHA indicado y los jobs ejecutados. Ninguna de estas PRs prueba Wix Runtime, SharePoint write/read-back, aceptación fiscal, hardware ni despliegue.

## Orden de ejecución revisado

1. **P0-01/P0-02:** revisar los diffs completos y tests de #1522 y #1523. Ambos checks de backend están SUCCESS en sus HEAD actuales; no fusionar hasta comprobar que las aserciones protegen persistencia de negocio y no solo ausencia de RAW.
2. **P0-03/P0-04:** revisar #1525 junto a #1522 porque ambas ramas modifican `tpvVentas.web.js`; confirmar orden de integración/rebase y que los tests cubren lectura fuerte, pagos mixtos, caja y catálogo.
3. **Widgets:** revisar #1526; no exigir `event.origin` en `wix-html-component` si el callback Wix no expone ese dato autenticable. Mantener el contrato de peer bridge ID/nonce documentado.
4. **Guardrails:** verificar el HEAD final de #1528 y su ejecución; no usar CI de un SHA anterior como evidencia.
5. **Higiene documental:** resolver solapamientos #1513–#1521 contra #1524 antes de integrar. No crear un segundo backlog.
6. **Fiscal/laboral:** mantener #1530/#1531 como módulos puros no conectados a escrituras ni comunicación externa; revisión semántica y CI exacta antes de merge.
7. **Runtime/tenant:** cualquier tarea que dependa de Wix Dashboard, aislamiento CMS, permisos, automatizaciones, secretos, Graph app-only o hardware queda bloqueada hasta evidencia/confirmación del operador. No inferirla desde GitHub.

**Regla de cierre por tarea:** diff revisado + test relevante SUCCESS sobre HEAD exacto + dependencias/solapamientos resueltos + evidencia enlazada. Si falta uno, permanece abierta. RELEASE sigue NO-GO.


## Ejecución registrada — lote P0 TPV (2026-12-22)

| Tarea | Resultado | Evidencia |
|---|---|---|
| P0-01 · Revisión retirada RAW ventas (#1522) | **PASS estático** | Diff elimina solo dispatch RAW posterior a la persistencia; permanecen `TransaccionesTPV` e `insertTpvEvent`. Tests genéricos del dispatcher siguen en `rawSourceDispatch.test.mjs` y `rawSourceDispatchRouting.contract.test.mjs`. Backend quality gates SUCCESS en HEAD `db987a484853717345b42ba5d3fa92e99f55373d`. Review comment #6454748822. |
| P0-02 · Diagnóstico retirada RAW cierre Z (#1523) | **PASS estático** | El contrato RAW esperaba el sidecar eliminado y la colección histórica incorrecta; permanecen Ticket Z, persistencia de cierre y auditoría. Backend quality gates SUCCESS en HEAD `32fd2661051ab03bad1d732b16d2a2fcdbf123d0`. Review comment #6454751021. |
| P0-03 · Trazado flujo completo Z | **PASS estático/offline** | Guard staff + identidad, lock de sesión, guards de reembolsos/ventas pendientes, seis medios, segundo conteo, Ticket Z idempotente, movimiento CIERRE, proyección CajaActual, auditoría y respuesta. Contratos en `tpv.z-close-session.regression.test.mjs`; review comment #6454757605. |

**No integrado:** #1522 y #1523 permanecen Open/Draft. No se ha ejecutado Wix Runtime ni E2E; estos PASS no autorizan merge ni release. Siguiente tarea: P0-04, inspección de venta TPV/pagos/ledger y resolución del solapamiento #1522 ↔ #1525 antes de integrar.


### P0-04 — avance de inspección de venta/pagos (2026-12-22)

- **PARCIAL**: verificada la firma real de `dataAccess`: `getItem(collection,id,consistency)` y `insertItem/updateItem(collection,item)`. El cambio propuesto en #1525 usa `CONSISTENCY.STRONG` en la lectura idempotente y elimina argumentos de escritura ignorados.
- Verificado estáticamente el flujo de parciales secuenciales: intent persistido → Wix Add Payments/read-back → ledger `PAGOS` → `ledgerMovementId` → conciliación y auditoría. El cambio en efectivo se separa del importe aplicado; el exceso no se añade al pago.
- **Contrato corregido**: V1 rechaza varios medios en un único array (`TPV_PAYMENT_BATCH_UNSUPPORTED`). No se añadirá un test de batch efectivo+tarjeta. El escenario válido mixto es una secuencia de parciales de un medio cada uno.
- Pendiente para cerrar P0-04: revisar en su flujo propio devolución/ledger de caja y resolver el solapamiento de `tpvVentas.web.js` entre #1522 y #1525 antes de integrar. Review comment #6454769844; Backend quality gates SUCCESS en HEAD `404f97b0f7cae82ed20be39956c0c21659d77ddb`.


### P0-04 — devolución y ledger TPV V1 (2026-12-22)

- **PASS estático/offline**: inspeccionados `tpvRefunds.web.js`, `tpvNativeCommerce.js` y `tpv.refund-reconciliation.test.mjs`. La V1 solo acepta EFECTIVO; exige venta/pago original confirmados, sesión abierta, motivo, confirmación de entrega física e idempotencyKey. Wix calcula refund amount/lineItems; se comprueba importe en céntimos y refundId; se exige exactamente una transacción SUCCEEDED del payment original con importe exacto antes de persistir pago negativo, `DEVOLUCION_EFECTIVO`, auditoría y evento final. La reconciliación exige compensaciones completas y conserva pending ante secuencias ambiguas/duplicadas. Review #6454873205; Backend quality gates SUCCESS en #1525 HEAD `404f97b0f7cae82ed20be39956c0c21659d77ddb`.
- **Límite**: no hay prueba Wix Runtime en esta revisión; reembolsos tarjeta/Bizum permanecen no soportados. P0-04 queda cerrado solo para revisión estática/offline, no para aceptación Runtime.

### P1 — revisión PR #1528 (2026-12-22)

- **Hallazgo abierto**: `Provision-SharePointMonthlyPartitions.ps1` repite todo el bloque de conexión y recorrido Graph después del primer `Disconnect-MgGraph`; eliminar duplicación ejecutable.
- **Regresión de checker**: `check-markdown-links.mjs` deja de revisar HTML `href`/`src`, `.mdx` y anchors; el filtro de archivo solo cubre `docs/archive/` y `decodeURIComponent` no captura URIError. El test añadido valida sintaxis, no paridad funcional.
- Review comment #6454865530. El conector no permite solicitar cambios en PR propia; comentario publicado. No integrar #1528 hasta corregir y ejecutar CI sobre nuevo HEAD. Checks del HEAD inspeccionado: platform-guards SUCCESS, parse SUCCESS, Markdown local links SUCCESS, Backend quality gates SUCCESS; estos checks no resuelven los hallazgos.


### P0-05 — widgets TPV/admin y dirección de confirmación (2026-12-22)

- **PASS estático/offline**: revisado #1526. Ticket/ICS pasan a la dirección presente en auditoría histórica de configuración Wix; se retira la identidad fija de propietaria; queda un único listener de refresco; el panel de diagnóstico TPV queda oculto por defecto y requiere `?__dev=1`. El panel solo ofrece diagnóstico/handshake/copia, no operaciones de cobro. `widgets.priority-fixes.contract.test.mjs` cubre los tres contratos. Review #6454880255; Backend quality gates SUCCESS en HEAD `c4472008dfbbd8bb2d6fd617cccaa8d94783877a`.
- **Límite**: no se ha ejecutado Preview/Runtime ni prueba de impresión/calendario en dispositivo real.

### Estado de la secuencia

- P0-01 a P0-05: revisiones estáticas/offline registradas; P0-04 y P0-05 no equivalen a aceptación Runtime.
- #1522, #1523, #1525 y #1526 siguen abiertas; las PRs que comparten `tpvVentas.web.js` requieren orden/rebase y CI sobre HEAD final antes de merge.
- #1528 mantiene hallazgos P1 documentados y no debe integrarse hasta eliminar el bloque duplicado de Graph y recuperar la cobertura del checker Markdown.
- Siguiente trabajo sin duplicar la retirada RAW que ya está en #1522/#1523: revisar solapamientos de documentación #1513–#1521 contra #1524, y validar #1529 mapping Pages/Stores con sus consumidores concretos. No abrir una segunda limpieza ni tocar `main` directamente.


### P0-06 — auditoría Pages/Stores y solapamientos PR (2026-12-22)

- **PASS estático/offline**: #1529 inspecciona 34 archivos de `src/pages/` (recuento contrastado con GitHub), identifica uso de Stores Catalog V3 en `tpvCatalogo.web.js`/`tpvSalePreparation.js`, discrepancia `wix.lock` frente a manifests y cinco páginas/seis IDs HtmlComponent. No declara versión de catálogo activa ni IDs instalados en Editor; esos gates quedan pendientes de Wix Runtime/operador. Review #6454884452; Backend quality gates y Markdown local links SUCCESS en HEAD `41c3f81f8e20a4362f0123b5c98a6d7a6137aa95`.
- **Solapamiento documental confirmado**: #1515 y #1524 modifican `README.md`, `docs/AI-CONTEXT.md`, `docs/INDEX.md` y `docs/STATE-NOW.md`; #1517 y #1519 modifican ambos `src/backend/tests/powerAutomateRoutingDesign.contract.test.mjs`. Review comment #6454888829 en #1524. Ordenar/rebasar antes de merge; no integrar en paralelo ni cerrar PRs ajenas automáticamente.
- `#1514` es roadmap y no reemplaza el registro único de tareas #1524. #1524 mantiene la checklist consolidada.


### P0-07 — política laboral pura (PR #1530) (2026-12-22)

- **PASS estático/offline**: `clockingPolicy.js` es módulo puro, sin dependencias Wix/CMS/Graph/red/filesystem; valida `Europe/Madrid`, DST inexistente/ambiguo, intervalos y pausas, rechaza claves biométricas y representa rectificaciones append-only; exporta JSON/CSV deterministas. `tests/unit/clockingPolicy.test.mjs` cubre estos contratos. Backend quality gates SUCCESS en HEAD `1e5024d354b81ffe9eb37c05585ae1a70e9d3add`; review #6454893917.
- **Límite**: no persiste fichajes, no autentica trabajadores, no integra Wix ni acredita cumplimiento laboral/aceptación legal. Mantener módulo desconectado hasta aprobación de contrato y autorización de integración.


### P0-08 — series fiscales / builder UBL (PR #1531) (2026-12-22)

- **CI offline PASS**: Backend quality gates y `validator-and-gateway-tests` SUCCESS en HEAD `75250f884accf6eec30400864ae7a9f92ae15be1`.
- **Revisión con límites**: el config acepta series opcionales R1–R5 preservando F1/F2; el builder UBL es puro y solo tiene consumidor de test. Review #6454901072 registra gaps: builder solo admite F1/R1 aunque config admite R1–R5; `taxIdentifier()` fuerza prefijo ES pese a aceptar `countryCode` internacional; no hay validación de XML generado contra UBL 2.1 XSD/EN16931. Mantener el builder aislado como spike, sin call site productivo ni conexión con `aeatSif.js`, `aeatSoap.js`, secuenciadores, emisión o red AEAT.
- **No aceptación fiscal**: CI no certifica conformidad UBL/EN16931, AEAT ni régimen fiscal. RELEASE y gates AEAT siguen NO-GO.


### P0-09 — borradores legales y API de consentimiento (PR #1527) (2026-12-22)

- **PASS documental/técnico, solo borradores**: cinco documentos incorporan placeholders y bloqueos explícitos de publicación; no se ha rellenado identidad jurídica, política de cancelación, reglas de tarjetas regalo ni inventario de cookies. Review #6454908846.
- Contrastadas referencias principales en BOE: RD 238/2026 (BOE-A-2026-7295), Orden HAC/1028/2026 (BOE-A-2026-20587) y RDL 43/2026 (BOE-A-2026-24701). La API de consentimiento `consentPolicyManager` en `@wix/site` y el comportamiento de refresco concuerdan con la documentación Wix consultada. Esto no es dictamen legal ni valida la aplicabilidad al negocio.
- Backend quality gates y Markdown local links SUCCESS en HEAD `65ee2f1b52c28da4cae0f050130907306dd33a81`. No publicar ni convertir los borradores en política activa sin confirmación del titular y asesoría.


### P1-01 — corrección de hallazgos de PR #1528 (2026-12-22)

- **Corrección aplicada en la misma rama de #1528** (`parallel/hilo2-platform-guards-2026-12-22`): eliminado el segundo bloque ejecutable de Graph; `Connect-MgGraph` y `Disconnect-MgGraph` quedan una vez cada uno. `check-markdown-links.mjs` vuelve a cubrir `.mdx`, HTML `href`/`src`, anchors intra/interarchivo, y exclusión de cualquier segmento `archive`; el decode de path/fragment captura URIError y reporta el enlace inválido.
- Añadidas regresiones: conteo de conexión/desconexión Graph y fixture temporal `.mdx` con anchors, HTML href/src, fragmento roto y encoding inválido.
- **Checks sobre HEAD `df53a019f8ac78bf57544fd30e66e5668e2383e6`**: Wix platform guards SUCCESS (incluye los tests nuevos, syntax check y checker completo); SharePoint PowerShell syntax SUCCESS; Documentation quality SUCCESS. Backend offline quality gates seguía `in_progress` al registrar esta línea.
- El hallazgo P1 de #1528 queda **corregido en código**, pendiente de Backend offline quality gates SUCCESS sobre el mismo HEAD para cerrar el lote completo. No se ha ejecutado aprovisionamiento Graph ni se han modificado bibliotecas/ACL/tenant.


### Cierre P1-01 — PR #1528 corregida y CI completo (2026-12-22)

- **PASS sobre HEAD `df53a019f8ac78bf57544fd30e66e5668e2383e6`**: Wix platform guards SUCCESS; SharePoint PowerShell syntax SUCCESS; Documentation quality SUCCESS; Backend offline quality gates SUCCESS. Los tests nuevos de paridad Markdown y de ciclo único Graph se ejecutaron dentro de Wix platform guards.
- Hallazgos P1 de duplicación Graph y pérdida de cobertura del checker quedan corregidos en la rama de #1528. No se ejecutó el script de aprovisionamiento Graph ni se modificó SharePoint/tenant. La corrección del código no es autorización para `Mode=Apply`.

### P0-10 — catálogo público de reservas / rate-limit (PR #1525) (2026-12-22)

- **PASS estático del defecto de bucket compartido**: el código anterior derivaba una clave anónima idéntica (`anon:noip:reservas`) para visitantes sin memberId; el cambio evita que todos compartan ese bucket aplicando el límite solo cuando hay `memberId`.
- **Límite explícito**: los métodos anónimos `getServiceBySlugOrId` y `resolveServiceId` quedan sin rate-limit; el flujo revisado es read-only. No afirmar que existe limitación por visitante anónimo. Review #6454948106. No introducir una clave global compartida; una futura limitación anónima requiere identidad/IP fiable disponible en contexto Wix.


### Integración verificada — PR #1528 (2026-12-22)

- **MERGED** por squash tras CI completo: PR #1528 → `main`, commit `1a1d5529a7892f74db63815b33ff9a5ed266eb0a`.
- Relectura posterior confirma `main` en ese SHA y PR #1528 `closed/merged=true`. La fusión solo incorpora guardrails estáticos, checker de Markdown y corrección del script; no ejecuta Graph ni cambia tenant/SharePoint.
- Las PRs restantes creadas desde `08f10400eb97ab723bb98e960511ce885b8792bd` deben revalidar base/mergeability tras este avance de `main`; no asumir que sus checks previos cubren el nuevo commit.


### Estado de integración TPV Z — PR #1523 (2026-12-22)

- PR #1523 marcada Ready for review; mergeable=true, Backend quality gates SUCCESS sobre HEAD `32fd2661051ab03bad1d732b16d2a2fcdbf123d0`.
- Descripción actualizada para reflejar exactamente el estado: revisión estática/offline PASS; Wix Test Site E2E read-only/write NOT RUN. **No fusionar** hasta ejecutar E2E requerido o documentar un bloqueo real del entorno. No se ha disparado ni ejecutado un workflow Runtime desde las herramientas disponibles.


### Gate Runtime — capacidad de ejecución comprobada (2026-12-22)

- Los workflows de Preview existentes son manuales (`workflow_dispatch`): `wix-booking-preview-readonly-runtime.yml`, `wix-booking-preview-authenticated-readonly-runtime.yml`, `wix-preview-readonly-battery.yml` y `wix-preview-sandbox-tpv.yml`.
- La integración GitHub disponible en esta sesión permite consultar runs/checks y modificar PR/archivos, pero no expone una acción de `workflow_dispatch`. Por tanto, no se puede afirmar ni ejecutar aquí un Wix Preview E2E; queda pendiente de lanzamiento desde GitHub Actions por el operador.
- Primero lanzar los dos workflows de Bookings read-only; para TPV lanzar `wix-preview-sandbox-tpv.yml` con `execution_mode=read-only`. No lanzar `e2e`/`sandbox-write` hasta que el operador confirme el estado del toggle CMS Sandbox, colecciones Wix App LIVE, caja reservada, automatizaciones y notificaciones restringidas a QA, y ausencia de efectos externos.


## Reconciliación de código Wix→Graph — 2026-12-23 (main @ d2b9a592d82fa395d77ddf4fd005fb9e35108ba3)

La afirmación histórica del bloque P0-11 de que el exportador general no está implementado queda supersedida por la inspección de código actual. Existe `src/backend/exports/sharePointSync.js::runSharePointSync`, `sharePointPreflight.web.js::runSharePointSyncDryRun` y el cron `syncSharePointRegistryJob`. El worker recorre bookings, orders, payments, refunds, tpv, cash (movimientos y cierres), invoices y labor; usa paginación, overlap de 15 min, safety lag de 60 s, presupuesto de 120 s, lock TTL 240 s, cursor CAS y el transporte Graph canónico. La bandera global fue retirada en PR #2074; el cron horario invoca el worker incremental. La ejecución Wix Runtime sigue sin acreditarse. Dry-run es read-only (sin upload, lock ni cursor).

**Bloqueo P0 de privacidad confirmado en código:** `buildArtifact()` escribe `rawPayload: record` sin allowlist por dominio. El pipeline está implementado parcialmente, pero no es apto para activación. Requiere DTO versionado y minimización/aceptación campo a campo antes de cualquier upload real. Las pruebas `sharePointSync.test.mjs` son offline con adaptadores; no acreditan Wix Runtime, Graph app-only upload/read-back ni ACL efectiva. No ejecutar writer ni forzar flags. C3 fiscal permanece separado y fuera de este lote.


## Reconciliación — 2026-12-23 (rama PR #1637)

- El hallazgo `rawPayload: record` del worker general `sharePointSync.js` se corrige en la rama: los ocho dominios de negocio ahora exportan solo metadatos técnicos + SHA-256 opaco del registro, sin PII ni payload de negocio.
- Se añade `qaAnnotations` como dominio manual, no incluido en defaults ni cron. Solo exporta proyección allowlisted y sintética de `QAE2ESimulaciones`, con gate `QA_ANNOTATIONS_SYNC_ENABLED=false`, WebMethods owner-only y ruta separada en biblioteca existente.
- La colección CMS mantiene permisos no públicos; el insert pasa por scope de mantenimiento exclusivo para QAE2ESimulaciones y rol Wix TPV; read/cleanup y sync Graph requieren propietario/Admin.
- El cron general está habilitado en código, pero no se declara aceptada la exportación de bookings, pagos, TPV, laboral ni ledgers hasta validar proyecciones, finalidad/privacidad y Graph app-only en Wix Runtime.
- PR #1637 está integrada en main (`2a90e642b62fb6ff51247cd896934d6d24792b7e`); CI final sobre el head de PR SUCCESS. Wix Runtime/Graph read-back y ACL/ruta siguen NOT RUN.
- El contrato RAW/C3 fiscal sigue separado y no se modifica; su rawPayload cifrado no se proyecta al worker general.
