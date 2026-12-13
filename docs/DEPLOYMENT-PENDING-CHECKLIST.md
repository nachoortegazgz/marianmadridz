> **Plan operativo vigente:** [MVP-DEPLOYMENT-MASTER-PLAN](MVP-DEPLOYMENT-MASTER-PLAN.md). Esta checklist conserva contexto e hitos históricos; no usar sus casillas antiguas como estado vivo cuando contradigan el plan maestro. El plan consolida MVP-01..34, corrige estados ya superados y separa Post-MVP.

# Checklist de despliegue y aceptación — Marian Madrid

**Estado rector:** [STATE-NOW](STATE-NOW.md).  
**Estado live de capa externa (2026-12-13):** [LIVE-EXTERNAL-CONFIGURATION-STATUS](audits/2026-12-13-LIVE-EXTERNAL-CONFIGURATION-STATUS.md). Registra la alineación aditiva de `RawSourceOutbox` y los bloqueos reales de ACL, rutas QA, app-only, publicación y Power Automate.  
**Gates de liberación:** [RELEASE-READINESS](RELEASE-READINESS.md).  
**Arquitectura externa:** [SHAREPOINT-REAL-ARCHITECTURE](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).  
**Auditoría vigente:** [Read-only ecosystem gate](audits/2026-12-12-READONLY-ECOSYSTEM-RELEASE-GATE.md).

**Preflight histórico (2026-12-12):** [SESSION-PREFLIGHT-M365-REPO](audits/2026-12-12-SESSION-PREFLIGHT-M365-REPO.md). Describe las herramientas disponibles en aquella ejecución; no debe interpretarse como estado actual de las conexiones.

## 1. Código y control de cambios

- [x] PR #1158 fusionada: barrera Capa 3, cuatro pruebas de contrato e informe de auditoría.
- [x] PR #1161 fusionada: estado consolidado, checklist/release gates actualizados e inconsistencias documentales de cron corregidas.
- [x] CI offline y Gitleaks SUCCESS para PR #1158 (runs 48900587989 y 48900588112).
- [x] CI offline y Gitleaks SUCCESS para PR #1161 (runs 48902029243 y 48902029259); suite completa, capas 1/2, validadores SDK y ESLint.
- [x] PR #1162 fusionada: fijación final del baseline y estado documental.
- [x] CI offline y Gitleaks SUCCESS para PR #1162 (runs 48902540161 y 48902540322); suite completa, capas 1/2, validadores SDK y ESLint.
- [x] PR #1163 fusionada: writer AEAT TPV fail-closed por defecto; el gate se ejecuta antes de cualquier lectura CMS/escritura ledger.
- [x] CI offline y Gitleaks SUCCESS para PR #1163 (runs 48903443433 y 48903443533).
- [x] Push final de main SUCCESS [run 48904127727](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48904127727), incluyendo npm audit, Layer 1/2, suite completa, SDK verifiers y ESLint; Gitleaks [run 48904127749](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48904127749) SUCCESS.
- [x] `EXTERNAL_INTEGRATION_READ_ONLY=true` y `AEAT_TPV_FISCAL_WRITES_ENABLED=false` permanecen activos.
- [x] PR #1165 fusionada en `f6f9a9eb8425d60676f5a043ba5dac9ce4bf2589`; CI offline y Gitleaks de PR SUCCESS (runs 48906666168 y 48906666170).\n- [x] CI post-merge de `main` en SHA `19b13bc4e3a2fccb97927d8da7cee7aa94ff0ea4`: backend SUCCESS [run 48906964825](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48906964825), con npm audit, Layer 1/2, suite completa, verificadores SDK y ESLint; Gitleaks SUCCESS [run 48906964789](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48906964789).
- [x] Revisar diff y checks del SHA exacto de PR #1165 antes de integrar.\n- [x] PR #1164 cerrada sin merge por supersesión; rama 81 commits detrás y contratos offline eliminados en su diff. La validación de duración F1 y sus pruebas ya están en `main`.
- [x] Mantener fuera de `main` ramas divergentes sin contrato/pruebas; PR #1164 no se fusionó.\n- [ ] Mantener fuera de main ramas fiscales divergentes o cambios sin contrato oficial y pruebas suficientes.

## 2. Wix Runtime, CMS y publicación

- [x] Reintento de conexión Wix y sondeo GET-only: sitio correcto resuelto, inventario de 42 colecciones y esquemas/permisos consultados sin leer datos personales ni escribir.
- [x] Revalidación Bookings V2 vs `ServiciosCatalogo`: 94/94 servicios enlazados y 94/94 duraciones coincidentes; 0 discrepancias. La matriz completa de permisos por identidad sigue pendiente.

- [ ] Confirmar en Wix Dashboard el estado de publicación y asociación del dominio; el sitio consultado figura Draft y el smoke público previo devolvió HTTP 404.
- [ ] Acreditar el SHA/versión Velo sincronizado con Wix Preview.
- [ ] Ejecutar workflows manuales read-only con sesión QA privada; comprobar que se abren jobs reales y no se exponen storage state.
- [ ] Reconciliar permisos de las colecciones CMS frente a Data Permissions API, con matriz por identidad/operación.
- [ ] Ejecutar E2E simple y dual de Bookings, reprogramación/cancelación y read-back; no habilitar escrituras sin aislamiento de notificaciones/automatizaciones.
- [ ] Ejecutar E2E TPV autenticado y aislado; verificar sesión, venta, pago, devolución, movimientos, arqueo y Cierre Z manual con read-back.
- [ ] Diseñar la migración del writer de pagos de reservas a TPV v3: idempotencia booking/order, ausencia de sesión física, locks, recuperación y equivalencia fiscal. No cambiar lógica económica hasta aprobar contrato.

## 3. M365 / SharePoint

**Diseño Power Automate:** [POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN](architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md). Define solución y flujos PA-01..PA-05; no equivale a configuración en tenant. La confirmación de conexiones del 2026-12-13 está registrada en [auditoría de estado de conexiones](audits/2026-12-13-POWER-AUTOMATE-CONNECTION-STATUS.md); inventario y configuración de flujos siguen sin comprobarse.

- [x] Estudiar documentación oficial de HTTP triggers OAuth, SharePoint connector, solution-aware flows, connection references, environment variables, secure inputs/outputs, retries y error handling.
- [x] Estudiar eventos/webhooks y HTTP functions/endpoints oficiales Wix; diseñar frontera autenticada/gateway y contrato raw.
- [x] Documentar arquitectura, responsabilidades, flujos, idempotencia, seguridad, recuperación, pruebas T01–T15 y bloqueos.
- [x] Obtener acceso de lectura al Power Platform admin center y confirmar el entorno `marianmadrid (default)` preparado, administrado, con Dataverse y región Europa.
- [x] Confirmar que `marian@marianmadrid.onmicrosoft.com` está habilitado en el entorno y conserva `Environment Maker` y `Basic User`.
- [x] Obtener una ruta de escritura autorizada para asignar roles: el propietario confirmó la asignación administrativa en Entra para `marian@` y `admin@`; la lectura posterior de la tabla de roles de marian@ mostró temporalmente error de recuperación y requiere relectura nominal.
- [x] Asignar `Power Platform Administrator` a `marian@` y `admin@` sin retirar `Global Administrator` (confirmado por el propietario; read-back nominal pendiente).
- [ ] Asignar y verificar `Environment Admin` o el rol de seguridad Dataverse equivalente para administración completa del entorno.
- [ ] Crear solución `MM_RawSource_Integration` en Dev/QA y connection references.
- [ ] Verificar autenticación Wix→trigger mediante service principal/audiencia Flow o desplegar gateway autenticado; no usar trigger “Anyone”.
- [ ] Confirmar lista técnica con EventKey único/indexado, columnas, biblioteca QA y ACL efectiva.
- [ ] Implementar capturador raw/outbox Wix y gateway; no usar `sharePointGraph.js` trimestral como raw.
- [ ] Configurar PA-01..PA-05, Secure Inputs/Outputs, scopes TRY/CATCH/FINALLY, reintentos, dead-letter y alertas.
- [ ] Ejecutar pruebas T01–T15 y E2E sintético con read-back/hash; exportar solución y adjuntar evidencias.
- [ ] Mantener recurrencias, producción y escrituras reales deshabilitadas hasta autorización expresa.


**Corte M365 read-only 2026-12-12 (histórico):** acceso delegado y estructura de biblioteca verificados; presencia de nombres de secretos verificada sin leer valores. El 2026-12-13 el propietario confirmó conexiones autenticadas de Power Automate Management, Power Platform Admin V2 y SharePoint; esta confirmación no acredita inventario, permisos efectivos ni configuración de flujos. No marcar como completados app-only, grant al sitio, ACL, flujos, esquema de columnas, retención, capturador raw ni E2E. Evidencia: [auditoría fechada](audits/2026-12-12-M365-READONLY-REVALIDATION.md). El conector disponible no ofrece administración de Entra/Power Automate/Purview; requiere acceso administrativo apropiado fuera de esta sesión.


- [x] Revalidación online GET-only: identidad delegada ADMIN, sitio, dos bibliotecas, Drive ID canónico y ocho carpetas raíz; evidencia en [M365 revalidation](audits/2026-12-12-M365-READONLY-REVALIDATION.md).
- [x] Verificar nombres de secretos Wix sin valores: 5/5 Graph presentes y `MM_GRAPH_FOLDER_PATH`; bandera `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` ausente.
- [ ] Confirmar identidad efectiva app-only y grant `Sites.Selected` con rol site-specific mínimo; el consentimiento de tenant histórico no acredita grant al sitio.
- [ ] Resolver ACL efectiva por grupo/usuario/carpeta y principal de aplicación; Graph devolvió `roles: []` para Integrantes, resultado no interpretable.
- [ ] Inspeccionar/confirmar columnas, tipos e índices reales de la biblioteca; el conector no expone schema de columnas en esta sesión.
- [ ] Completar matriz evento/campo-origen Wix → destino SharePoint conforme ADR raw-source; no reutilizar el exportador trimestral agregado.
- [ ] Diseñar e implementar JSON Schemas raw versionados, capturador por dominio, idempotencia, minimización y pruebas round-trip.
- [ ] Verificar versionado, auditoría, retención, Records Management, DLP y protección de eliminación con evidencia del tenant/licencias.
- [ ] Configurar flujos Power Automate/alternativa solo tras disponer de conector y revisión de todos los flujos existentes; limitar a recepción/validación/alertas/estado auxiliar, sin mutar fuentes ni Wix.
- [ ] Ejecutar E2E sintético Wix Runtime → Graph app-only → SharePoint → read-back SHA-256 en ruta QA con ACL aislada y autorización específica.
- [ ] No crear carpetas QA, habilitar bandera, subir archivos ni mover/fusionar/borrar histórico antes de ACL y retención verificadas.

## 4. Fiscalidad y AEAT

- [ ] Tratar las especificaciones oficiales de cada elemento AEAT como SSOT.
- [ ] Validar esquemas, algoritmos, hash, firma, QR, XML, numeración y trazabilidad contra las especificaciones vigentes.
- [ ] Completar el mapeo de campos obligatorios desde productores Wix reales; un campo existente no demuestra captura ni completitud.
- [x] Mantener `AEAT_TPV_FISCAL_WRITES_ENABLED=false`: writer TPV local ledger/outbox bloqueado antes de lectura CMS y escritura.
- [ ] Mantener `TEST_EXTERNAL` separado de `PRODUCTION`; producción y remisiones AEAT continúan deshabilitadas.
- [ ] Auditar callers y efectos de `cajas.web.registerBookingPayment` (legacy reservas/compensaciones), incluidos signer y QR TEST_EXTERNAL; diseñar migración sin romper recuperación/idempotencia.
- [ ] No crear colecciones, secretos, certificados o writers fiscales en CMS Live sin contrato aprobado y autorización.

## 5. Automatizaciones y continuidad

- [x] Inventario estático de los 15 jobs: `docs/audits/2026-12-12-CRON-EFFECTS-AND-FISCAL-PREFLIGHT.md`.
- [x] Clasificación de jobs: escritores comerciales/fiscales, escritores de mantenimiento, reconciliadores, alertas y dos scans observacionales.
- [ ] Confirmar en Wix Runtime el mecanismo soportado para aislar/pausar jobs solo en QA, con plan de reanudación. No desactivar procesos del sitio conectado.
- [ ] Completar inventario de Wix Automations, webhooks, apps nativas, notificaciones y rutas de escritura.
- [ ] Definir ventana de pruebas y demostrar aislamiento de datos/notificaciones antes de cualquier prueba con efectos.
- [x] `cleanAuditLogs` y `cleanExpiredBookingControl` son scans observacionales; los jobs `cleanExpired*` restantes sí retiran lógicamente filas.

## 6. Aceptación final

- [ ] Runtime y persistencia demostrados en entorno aislado con evidencia sanitizada.
- [ ] SharePoint/Graph probado con ACL efectiva y read-back.
- [ ] Gates fiscales y sectoriales validados por responsables competentes.
- [ ] Hardware y notificaciones comprobados en el entorno previsto.
- [ ] Aprobación expresa del propietario antes de publicación, escrituras comerciales, cargos o remisiones fiscales.

**Estado vigente: NO-GO comercial y fiscal.** El merge de GitHub no publica ni sincroniza Velo en Wix. CI offline no acredita Runtime, persistencia Live, permisos efectivos ni conformidad fiscal.

## M365 / Power Automate — detalle complementario 2026-12-13

### Revalidación de ejecución — 2026-12-13 (posterior al inventario anterior)
- [x] Reconsultar Wix CMS: `RawSourceOutbox` revisión 16, 31 campos, 0 registros; la cifra anterior de 35 campos queda supersedida. No se insertaron fixtures.
- [x] Revisar referencias estáticas al writer: no hay consumidores de dominio conectados a `writeRawSourceEvent`; webhooks Wix y jobs no lo invocan. La existencia de wrapper/core/outbox/tests no equivale a captura activa.
- [x] Revisar CI de PR #1313: backend SUCCESS; Documentation quality SUCCESS; Gitleaks bloqueado antes del escaneo porque el historial PR contiene merge commits. No es un hallazgo de secreto confirmado, pero el gate requerido falla.
- [ ] Reconciliar contrato físico de 31 campos con `rawSourceOutbox.js` y sus recibos, con matriz de tipos, nulabilidad, obligatoriedad, inmutabilidad e índices; añadir prueba contractual del esquema real.
- [ ] Implementar wiring por productor de dominio solo después de cerrar contratos originales, empezando por Bookings V2, pagos y devoluciones; no activar eventos reales.
- [ ] Corregir/recrear la rama documental con historial lineal desde `main` y volver a ejecutar Gitleaks antes de solicitar merge.

- [x] Análisis documental de la propuesta PA-01..PA-05 y contraste con arquitectura RAW, licencias inventariadas, rutas y contratos; anexo: [POWER-AUTOMATE-PA01-PA05-DETAILS](architecture/POWER-AUTOMATE-PA01-PA05-DETAILS.md).
- [x] Resolver la frontera de escritura: Wix/Graph es el único escritor RAW; Power Automate no crea ni modifica originales. El diseño anterior queda actualizado con esta decisión.
- [ ] Inspeccionar en vivo todos los flujos existentes, propietarios, triggers, acciones, conexiones y estados antes de crear o modificar automatizaciones.
- [ ] Validar en tenant el derecho de uso de cada conector y cada identidad propietaria; no inferirlo solo por nombre comercial de licencia.
- [ ] PA-OPS-01..05 siguen como candidatas separadas, no configuradas ni aprobadas. No reutilizar IDs PA-01..05 del canal raw-source.
- [ ] No implementar CSV, Cierre Z emitter, provisionado programado ni scripts de despliegue hasta contratos, pruebas offline y gates indicados en el anexo.
