> **DOSSIER HISTÓRICO — 2026-12-22:** las afirmaciones de SharePoint gate default-off quedaron supersedidas por PR #2223 (`main@7073ab7`). El cron actual puede intentar Graph writes si se publica; Runtime/Graph/ACL/read-back no verificados. No usar este dossier como autorización de despliegue ni como estado operativo actual.

# Dossier técnico de estado y checklist de despliegue — Marian Madrid

> **Estado y orden de ejecución supersedidos:** este documento conserva el detalle y las decisiones del corte original, pero sus estados de tareas, SHA, PR y prioridades no son actuales. No ejecutar su secuencia sin reconciliarla con [STATE-NOW](STATE-NOW.md) y [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md). La documentación histórica se conserva para no perder el razonamiento ni la evidencia.


**Corte:** 22-12-2026, Europe/Madrid  
**Repositorio:** nachoortegazgz/marianmadridz · **main:** f64d7af4a1a8603df6c88f1128ff4f2eb2943cb4  
**Wix:** Marian Madrid · Site ID 188bed94-177c-4bc9-a9f0-35080d874f3e · https://www.marianmadrid.es  
**Plataforma:** Wix Editor clásico + Velo + JavaScript SDK V2  
**Veredicto:** **NO-GO para publicación/despliegue productivo y para activar operaciones económicas/fiscales.**

> Este dossier es una fotografía técnica de GitHub, documentación versionada e issues consultadas en la fecha indicada. En esta intervención no se ha hecho una lectura nueva de Wix Runtime/CMS/Bookings/Payments/Automations, SharePoint/Entra ni AEAT. Los datos del tenant se identifican como evidencia documental fechada, no como estado live recién verificado.

---

## 1. Resumen ejecutivo

La base de código está activa y contiene implementaciones para reservas, TPV/caja, CMS, seguridad e integración documental. Dos cambios recientes de TPV/QA están integrados en main. Los workflows post-merge consultados para el HEAD actual finalizaron SUCCESS. Esto acredita CI dentro del alcance de esos workflows; no acredita sincronización con Wix, permisos efectivos, persistencia Runtime, conciliación E2E ni aceptación de producción.

Los bloqueos de release son principalmente de aceptación, integración y operación:

1. **P0 TPV roles (#1616):** el requisito de autorización con roles Wix ROL MIEMBROS STAFF y ROL MIEMBROS PROPIETARIO no coincide con el modelo backend documentado, que se basa en identidad vinculada a Bookings Staff y roles internos ADMIN/GESTION/ESTILISTA. No se ha demostrado una vulnerabilidad explotable; sí una discrepancia de contrato que impide certificar acceso. No retirar la guardia backend ni aceptar roles enviados por el navegador.
2. **P0 CMS Draft (#1403):** mantenimiento CMS administrativo implementado parcialmente; faltan binding server-side al Site ID, prueba de cierre fail-closed al publicar y aceptación Runtime por identidad.
3. **P0 automatizaciones (#520):** última evidencia de issue: tres overrides configurables INACTIVE con read-back; siete automatizaciones preinstaladas permanecían ACTIVE y protegidas por Wix. No está demostrada la contención completa de efectos ni revisado todo el historial.
4. **P0 reservas duales (#1204, #1210, #1212):** no está acreditado un entorno no productivo que permita checkout real de Bookings con pago simulado; tampoco lifecycle nativo de F2 tras pago F1 ni la carrera de pago tardío al expirar Cart V2.
5. **P0 CajaActual (#525):** lock común integrado históricamente y CI PASS; falta concurrencia real en Wix Runtime con read-back.
6. **Fiscalidad/AEAT:** Veri*Factu/SIF queda fuera del MVP operativo y bloqueado para producción. No habilitar writers, certificados, transporte ni remisiones.
7. **M365/SharePoint:** Wix es autoridad transaccional. Sync deshabilitado; faltan mapping aprobado, permisos efectivos, Graph Runtime, upload/read-back y conciliación.

La actuación segura es cerrar P0, validar por capas y no publicar el sitio, generar cargos reales, enviar notificaciones externas ni habilitar escrituras fiscales.

## 2. Evidencia y alcance

### Fuentes consultadas

- GitHub live: commits, PR abiertas, issues abiertas, cambios de PR, checks y ejecuciones del SHA main.
- Documentación de main: AGENTE.md, docs/INDEX.md, docs/AI-CONTEXT.md, docs/AGENT-EXECUTION-ALGORITHM.md, docs/STATE-NOW.md, docs/RELEASE-READINESS.md, docs/DEPLOYMENT-PENDING-CHECKLIST.md, docs/TPV-UNIFIED-FLOW.md, docs/AI-DOMAIN-ACCEPTANCE.md, docs/QA-TESTING-POLICY.md, docs/PROJECT-CANON.md, docs/E2E-RESERVAS-MATRIZ.md y contrato QA CMS.
- Issues abiertas: #1616, #1403, #520, #525, #523, #1204, #1210, #1212, #209, #173, #210, #415, #416 y #441, entre otras.

### Etiquetas

- **GITHUB:** estado leído directamente en GitHub con SHA/PR/run.
- **DOC:** contrato o estado registrado en archivos; no prueba tenant actual.
- **CI PASS:** workflow completado en el SHA indicado.
- **RUNTIME NOT RUN:** no ejecutado en Wix Runtime.
- **TENANT NO REVALIDADO:** no consultado en vivo en esta intervención.
- **BLOCKED / NO-GO:** falta una precondición o aceptación necesaria.

Un nivel no acredita el siguiente: CI ≠ Runtime ≠ tenant ≠ E2E ≠ despliegue.

## 3. Repositorio, PR y CI

### Main

HEAD observado: **f64d7af4a1a8603df6c88f1128ff4f2eb2943cb4**.

- 78c5515dba21beba96f9957b7a7edb1012da2601: integración PR #1614.
- f64d7af4a1a8603df6c88f1128ff4f2eb2943cb4: integración PR #1615.

Ejecuciones post-merge consultadas para el HEAD:
- Wix platform guards — run **51186061864** — SUCCESS.
- Backend offline quality gates (push/main) — run **51186062163** — SUCCESS.

No acreditan Runtime Wix, permisos efectivos, Bookings, Payments, persistencia E2E ni despliegue.

### Pull requests

| PR | Estado | Alcance |
|---|---|---|
| #1614 | MERGED | Writer/contratos/pruebas de anotaciones QA aisladas |
| #1615 | MERGED | Recuperación de segundo recuento en cierre Z |
| #1610 | CLOSED sin merge | Sustituida por #1614 |
| #1617 | OPEN | Actualización documental STATE-NOW |
| #1618 | OPEN, DRAFT | Actualización documental STATE-NOW; incluye #1616 y checks post-merge |

#1617 y #1618 modifican el mismo archivo STATE-NOW. Deben reconciliarse en una sola PR; no fusionar ambas independientemente ni dejar dos estados canónicos. Volver a consultar SHA y checks antes de integrar.

### Issues abiertas relevantes

La búsqueda GitHub del corte devuelve 28 issues abiertas. Las de mayor impacto para release son:

| Prioridad | Issue | Tema | Situación |
|---|---:|---|---|
| P0 | #1616 | Roles TPV | Discrepancia de contrato de autorización backend |
| P0 | #1403 | CMS Draft | Binding Site ID y Runtime pendientes |
| P0 | #520 | Automatizaciones | Siete preinstaladas ACTIVE según última evidencia de issue |
| P0 | #525 | CajaActual | Concurrencia Runtime pendiente |
| P0 | #1204 | Cart V2 | Pago tardío/expiración no demostrados |
| P0 | #1210 | F2 | Lifecycle nativo tras pago F1 no demostrado |
| P0 | #1212 | Bookings QA | Entorno checkout no productivo no acreditado |
| P0 | #209 | SIF/Veri*Factu | Preparación fiscal futura; no activar producción |
| P0 | #415/#416/#441 | Fiscal y compensaciones | Reconciliación/Runtime pendientes |
| P1 | #523 | CitasF2 | Reconciliar proyección con Bookings nativo |
| P1 | #210 | Protección main | Ruleset/required checks no acreditados |
| P1 | #211 | E2E Bookings/Payments | Campaña integrada pendiente |
| P2 | #173 | Wix → M365 | Graph Runtime, read-back y conciliación pendientes |

La prioridad P0 indica bloqueo de aceptación/riesgo, no necesariamente vulnerabilidad explotable. Consultar el historial completo antes de ejecutar acciones.

## 4. Arquitectura y autoridad

- Wix Apps gobierna sus entidades nativas: Bookings, Stores/eCommerce, Orders, Payments y Members.
- Wix CMS gobierna entidades y proyecciones propias.
- GitHub es SSOT del código; no prueba qué revisión está instalada en Wix.
- SharePoint custodia documentos/evidencias; no es ledger ni fuente transaccional.
- Power Automate se limita a alertas y conciliación auxiliar.
- Plataforma: Wix Editor clásico, Velo y SDK JavaScript V2. No usar Wix Studio ni APIs legacy como sustitución improvisada.
- No asumir transacciones multi-documento Wix Data.
- Dinero en unidades menores enteras; idempotencia, correlación, locks recuperables y errores explícitos.
- Ledgers, movimientos contabilizados y cierres finalizados son append-only.
- No corregir históricos sobrescribiéndolos ni clasificar registros por fecha/entorno; usar marcadores QA explícitos.
- No guardar PII innecesaria, PAN, CVV, tokens, cookies ni storage states en código o documentación.

### Sitio y entornos

Site ID: 188bed94-177c-4bc9-a9f0-35080d874f3e.

La documentación contiene observaciones del sitio en Draft; no se ha revalidado hoy. Antes de operar, confirmar estado Draft/Published, revisión activa, dominio, interruptor CMS Sandbox, colecciones incluidas, Wix App collections, automatizaciones, jobs y eventos.

**Test Site no equivale a Sandbox.** La documentación indica que Test Site comparte CMS con Published. Editor Preview puede aislar CMS propio mediante Sandbox si está activado; las Wix App collections permanecen LIVE. Un write de Bookings/Orders/Payments puede afectar al plano LIVE aunque el CMS propio esté aislado.

La política versionada limita workflows Preview a read-only salvo autorización y precondiciones adicionales. Wix CLI Preview no es un fallback aceptado.

## 5. TPV y caja

### MVP definido

- Efectivo.
- Tarjeta externa (datáfono), con referencia y confirmación de aprobación del operador.
- Bizum, con referencia y confirmación externa.
- Pagos mixtos secuenciales acumulados en una sola venta/pedido.
- Devoluciones en efectivo.
- Movimientos de caja, arqueo X, cierre Z e histórico.

Wix Add Payments registra un pago en el pedido; no ejecuta el cargo ni verifica por sí mismo el datáfono/Bizum.

### Autorización

Contrato versionado:
- WebMethods usan Permissions.Anyone como permiso de transporte, no como autorización de negocio.
- Backend aplica requireTpvStaffCollaboratorAccess() directamente o vía resolveTpvContext().
- Cierre Z y operaciones administrativas añaden requireTpvMarianManager().
- Issue #1616 documenta discrepancia con el requisito de roles Wix ROL MIEMBROS STAFF y ROL MIEMBROS PROPIETARIO.
- No confiar en rol enviado por frontend, HTML, postMessage o permiso visual de página.
- No retirar guardia existente hasta documentar API server-side oficial compatible con Wix Classic/SDK V2 o decisión arquitectónica explícita.

**Aceptación pendiente:** pruebas positivas de staff/propietario y negativas de member sin rol y usuario no autenticado, en Runtime.

### Datos y responsabilidades

| Recurso | Responsabilidad |
|---|---|
| TransaccionesTPV | Intención/estado comercial; no demuestra cobro |
| MovimientosCaja | Ledger físico canónico |
| ControlOperativo | Locks, idempotencia técnica y auditoría |
| CajaActual | Proyección de sesión |
| HistoricoCierresZ | Histórico de solo lectura |
| tpvCierres.web.js | Único writer de cierre Z |

Fondo de apertura de referencia: **300 EUR**. Validar sesión real y contrato antes de operar; no recrear singleton por inferencia.

### Cierre Z integrado

PR #1615 permite recuperar segundo recuento cuando el primer recuento coincidente quedó obsoleto; conserva auditoría previa y exige recuento completo. Regresión y CI PR PASS; CI post-merge del HEAD PASS. No se ha ejecutado cierre Z en Runtime en esta intervención.

### Concurrencia

Issue #525 sigue abierta para aceptación Runtime. La solución de lock común está integrada históricamente, pero falta demostrar dos escritores concurrentes, ausencia de lost update, proyección única, replay, timeout incierto, expiración/liberación del lock y read-back. No probar sobre datos económicos LIVE sin ventana autorizada.

**Gate TPV:** resolver #1616, validar #525, read-back de venta/pago/ledger/auditoría y cierre X/Z con identidades reales.

## 6. Reservas simples y duales

### Invariante dual

- F1 visible, comercializable y pagada.
- F2 auxiliar y no reservable por clientes.
- F2 creada por backend tras F1.
- Mismo recurso/profesional.
- Inicio F2 = F1.end + exposiciónDuracion.
- No sustituir por Bookings multi-service ni segundo checkout.

### Bloqueos

- **#1210:** F2 no es línea del pedido eCommerce; no está probado que pase a CONFIRMED/bloquee disponibilidad tras el pago de F1. No usar Confirm Booking/Confirm Or Decline Booking para corregir checkout eCommerce si el contrato Wix prohíbe ese uso.
- **#1204:** no se ha probado que borrar Cart V2 invalide un pago ya iniciado ni impida pago tardío. Ante ambigüedad, no cancelar automáticamente; mantener revisión.
- **#1212:** no está acreditado un entorno no productivo con checkout Bookings y pago simulado sin fondos reales.
- **#523:** existe historial de divergencias entre Bookings nativo y CitasF2; datos históricos no son inventario actual. Reconciliar read-only antes de corregir; no recrear/cancelar reservas para reparar proyecciones.

**Gate reservas:** probar F1/F2, disponibilidad/recurso/GAP, lifecycle nativo, expiración, pago tardío, reintentos, cancelación, notificaciones y read-back correlacionado en entorno válido.

## 7. CMS, QA y mantenimiento Draft

### QAE2ESimulaciones

Contrato: docs/architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md.

Colección NATIVE dedicada a evidencia técnica sintética; separada de CitasF2, ControlOperativo, RegistroIntegracion, TPV, caja, pedidos, pagos y ledgers.

Campos documentados: testRunId, qaMarker, scenarioId, status, recordNature, environment, commitSha, traceId, schemaVersion, createdAt y evidenceJson. No guardar bookingId, contactId, memberId, nombre, email, teléfono, dirección, tokens, cookies, payment IDs ni payloads crudos.

Permisos documentados: colección ADMIN; elemento PRIVILEGED; sin acceso público ni Site Member. Writer previsto mediante WebMethods Permissions.Admin y requireMarianManager. Escritura append-only/idempotente; limpieza selectiva por testRunId exacto, naturaleza sintética, marcador QA y versión; read-back obligatorio.

La colección fue provisionada y sus permisos re-leídos según el contrato. El recuento documentado era 0. PR #1614 integra writer/contratos, pero no se ha ejecutado create → read-back → cleanup → read-back en Runtime. No declarar anotación E2E PASS.

### Mantenimiento CMS

Issue #1403 sigue abierta. Los WebMethods administrativos y política de alcance están integrados, pero falta binding server-side al Site ID, comprobación fiable del estado de publicación y pruebas Runtime por identidad, scope, concurrencia y rechazo PRODUCTION_LOCKED. No modificar Wix App collections.

### Automatizaciones

Issue #520 sigue abierta. Último addendum: tres overrides configurables INACTIVE con read-back; siete automatizaciones PREINSTALLED ACTIVE con disableStatusChange=true. No sortear protecciones Wix. No está inspeccionado todo el historial ni demostrada la contención de cada efecto. Revalidar triggers, acciones, destinatarios y estado antes de E2E; no disparar eventos con posibles emails/SMS a terceros.

## 8. Fiscalidad y AEAT

- Veri*Factu/SIF propio queda fuera del MVP TPV operativo.
- No activar producción fiscal, remisiones ni comunicaciones AEAT.
- Mantener writers fiscales y legacy de caja/fiscal deshabilitados.
- No crear configuración fiscal ni certificados ficticios.
- No recalcular hashes ni alterar históricos.
- No reintentar compensaciones pendientes sin evidencia de origen, pago y movimiento.
- TEST_EXTERNAL es el único entorno externo permitido si existen configuración y autorización específicas; no equivale a producción.

Issues:
- **#209:** SIF, vectores oficiales, XSD, hash, transporte, respuestas, recuperación y anticipos; aceptación profesional pendiente.
- **#415:** configuración fiscal real y credenciales de firma pendientes; no crear secretos ficticios.
- **#416:** compensaciones/caja/ledger pendientes; no inventar movimientos.
- **#441:** guardia canal POS/WEB integrada, Runtime y recuperación histórica pendientes.

**Gate fiscal:** aceptación profesional/legal, configuración real, pruebas externas permitidas, persistencia/read-back y autorización escrita. Producción fiscal NO-GO.

## 9. Microsoft 365 / SharePoint / Power Automate

Arquitectura vigente:
- Wix CMS/Wix Apps como autoridad transaccional.
- Backend Wix + Graph como vía prevista de escritura documental externa.
- SharePoint como custodia.
- Power Automate solo alertas/conciliación.
- No reintroducir RawSourceOutbox, dispatcher RAW, snapshots laterales ni recovery/parity endpoints retirados.
- No ejecutar diseños PA-01..PA-05 del modelo RAW histórico.

Estado documentado: motor incremental/preflight y writer Graph parcial; SHAREPOINT_SYNC_CONFIG.ENABLED=false. Dry-run lee Wix, calcula SHA-256 y verifica rutas mediante Graph GET; no debe escribir CMS, adquirir locks, subir archivos ni avanzar cursores. No hay evidencia en este corte de Graph Runtime, upload/read-back desde Wix ni conciliación E2E.

Issue #173 sigue abierta: mapping, linaje, idempotencia por versión, permisos, Graph Runtime, read-back y conciliación pendientes.

**Gate M365:** mapping aprobado, finalidad/minimización/retención, permisos efectivos, rutas, idempotencia/hash, upload/read-back, conciliación y aceptación. Power Automate no será writer de negocio.

## 10. Limpieza de código y deuda

Completado en este corte:
- PR #1614 y #1615 integradas.
- PR #1610 cerrada sin merge, sustituida por #1614.
- CI post-merge SUCCESS en main HEAD para Backend offline quality gates y Wix platform guards.
- Identificada duplicidad documental #1617/#1618.

No dar por completado:
- auditoría global de módulos huérfanos/exports sin consumidores;
- limpieza global de dead code;
- protección main/required checks (#210);
- sustitución completa de docs/DEPLOYMENT-PENDING-CHECKLIST.md, que se declara supersedida y conserva pasos RAW/Outbox/PA antiguos;
- limpieza de snapshots históricos de RELEASE-READINESS;
- auditoría de referencias Velo, imports dinámicos, exports, webMethods, eventos, jobs, páginas Wix, HTML y consumidores externos.

No eliminar append-only, autorización, CAS, idempotencia, auditoría, read-back ni aislamiento fiscal bajo la etiqueta de fricción. Eliminar solo duplicidad demostrada y dead code sin consumidores.

## 11. Prioridades

### P0 — seguridad e integridad

1. **#1616:** contrato de roles TPV server-side, pruebas positivas/negativas y Runtime.
2. **#525:** concurrencia CajaActual, fencing/lock, read-back, replay y recuperación.
3. **#1403:** binding Site ID/publicación y aceptación Runtime de mantenimiento sintético.
4. **#520:** revalidar automatizaciones y efectos; no sortear controles Wix.
5. **#1212/#1210/#1204:** entorno Bookings no productivo, lifecycle F2 y pago tardío.
6. **#415/#416/#441:** reconciliar solo lectura; no reintentar ni modificar sin evidencia.
7. Mantener AEAT producción y comunicaciones cerradas.

### P1 — aceptación operativa

1. **#523:** reconciliar Bookings V2 vs CitasF2; corregir proyección por writer permitido.
2. **#211:** campaña E2E Bookings/Payments con proveedor sandbox confirmado.
3. **#210:** verificar y, con autorización, configurar ruleset de main/required checks.
4. Validar permisos nominales staff/propietario.
5. Conciliar compensaciones e históricos sin generar movimientos artificiales.

### P2 — integración y deuda

1. **#173:** exportación Wix → SharePoint con mapping, Graph Runtime, hash/read-back y conciliación.
2. Reescribir checklist de despliegue supersedida.
3. Consolidar #1617/#1618 en una PR documental.
4. Auditoría de dead code, exports, workflows y documentación por micro-lotes.
5. Revisar secretos huérfanos contra consumidores externos antes de revocar.

### P3/P4 — optimización posterior

Rendimiento solo con métricas; refactor cosmético tras cerrar seguridad, integridad, Runtime y release. Hardware y funciones post-MVP fuera del gate mínimo salvo dependencia demostrada.

## 12. Checklist de despliegue

Registrar cada punto como PASS/FAIL/NOT RUN/BLOCKED, con responsable, fecha, SHA, entorno y enlace a evidencia. No reutilizar casillas históricas.

### A. Gobierno y preparación

- [ ] Confirmar alcance, propietario y ventana.
- [ ] Confirmar main HEAD/SHA, PR e issues.
- [ ] Consolidar PR #1617/#1618 en una sola STATE-NOW.
- [ ] Verificar ruleset/branch protection y required checks por API.
- [ ] Preservar cambios concurrentes.
- [ ] Definir versión objetivo y rollback.
- [ ] Asignar aceptación de TPV, reservas, fiscal y M365.

**Salida:** baseline y alcance identificados por SHA.

### B. Código y CI

- [ ] Revisar diff completo.
- [ ] npm test completo.
- [ ] Layer 1 y Layer 2.
- [ ] ESLint.
- [ ] Wix SDK/platform guards.
- [ ] Contratos Cart V2 y Bookings Reader V2.
- [ ] Regresiones TPV Z, acceso, caja, eventos e idempotencia.
- [ ] Secret scanning vigente; si no existe workflow activo, documentar y cubrir la carencia.
- [ ] Documentation quality/Markdown links.
- [ ] Checks SUCCESS sobre SHA exacto de rama.
- [ ] CI post-merge SUCCESS sobre SHA final de main.
- [ ] Sin skips ni assertions debilitadas.

**Salida:** CI PASS del SHA final; no equivale a Runtime.

### C. Seguridad y autorización

- [ ] Resolver #1616 con API oficial compatible y validación server-side.
- [ ] Staff autorizado accede y ejecuta operaciones permitidas.
- [ ] Propietario autorizado ejecuta funciones administrativas/cierre Z.
- [ ] Member sin rol rechazado.
- [ ] Usuario no autenticado rechazado.
- [ ] Alterar parámetros/IDs en navegador no cambia permisos.
- [ ] Cada WebMethod aplica guard backend; visibilidad de página no sustituye autorización.
- [ ] Permisos efectivos de colecciones y roles nominales comprobados.
- [ ] Secretos verificados por nombre/scope/consumidor, sin revelar valores.
- [ ] Logs y artefactos sin PII, tokens, cookies ni storage state.

**Salida:** matriz de acceso positiva/negativa PASS en Runtime.

### D. Wix entorno y efectos

- [ ] Leer Site Context y confirmar Site ID.
- [ ] Confirmar Draft/Published y revisión activa.
- [ ] Confirmar visualmente Sandbox en CMS Advanced Settings si se utiliza.
- [ ] Clasificar colecciones NATIVE/WIX_APP.
- [ ] Reconocer Wix App collections LIVE en Preview.
- [ ] Revalidar automatizaciones, triggers, acciones, destinatarios y overrides.
- [ ] Inspeccionar historial de ejecución.
- [ ] Confirmar aislamiento de email/SMS/notificaciones.
- [ ] Revisar crons, jobs y eventos que arrancarían al publicar.
- [ ] Confirmar proveedor de pagos y ausencia de cargos reales.
- [ ] Workflows de escritura manuales y deshabilitados por defecto.

**Salida:** entorno y efectos externos contenidos; si no se demuestra, BLOCKED.

### E. CMS y anotaciones QA

- [ ] Confirmar QAE2ESimulaciones, esquema y permisos.
- [ ] Confirmar writer desplegado en revisión Wix a probar.
- [ ] Probar identidad autorizada y denegación no autorizada.
- [ ] Insertar STARTED y resultado final con testRunId/qaMarker sintéticos.
- [ ] Read-back por testRunId y commitSha.
- [ ] evidenceJson sin PII ni payload crudo.
- [ ] Limpiar solo testRunId aprobado.
- [ ] Read-back final confirma cero registros de ese testRunId.
- [ ] Ningún write a Wix Apps, ledgers ni datos de negocio.
- [ ] Probar cierre fail-closed al pasar a producción.

**Salida:** create → read-back → cleanup → read-back PASS.

### F. TPV y caja

- [ ] Resolver #1616.
- [ ] Resolver aceptación Runtime #525.
- [ ] Verificar CajaActual y fondo de referencia 300 EUR; no recrear singleton por defecto.
- [ ] Efectivo: importe, cambio y movimiento.
- [ ] Tarjeta externa: referencia/confirmación; sin cargo real en QA.
- [ ] Bizum: referencia/confirmación; sin cargo real en QA.
- [ ] Pagos mixtos secuenciales en la misma venta/pedido.
- [ ] Pago ≠ movimiento ≠ venta ≠ registro fiscal.
- [ ] Devolución solo efectivo para MVP; confirmar devolución física.
- [ ] Arqueo X: desglose, esperado, contado y diferencia.
- [ ] Cierre Z: primer recuento y segundo recuento completo cuando corresponda.
- [ ] Replay/reintento no duplica ledger ni pago.
- [ ] Read-back pedido, pago, MovimientosCaja, CajaActual, ControlOperativo y cierre.
- [ ] HistoricoCierresZ solo lectura; writer único tpvCierres.web.js.
- [ ] Ningún asiento/remisión AEAT generado.

**Salida:** conciliación exacta y aprobación del responsable TPV.

### G. Reservas simples y duales

- [ ] Discovery/read-only de rutas y disponibilidad.
- [ ] Entorno Bookings no productivo válido (#1212).
- [ ] Reserva simple con identidad QA y read-back nativo.
- [ ] F1/F2: F1 visible/pagada; F2 auxiliar, oculta/no reservable.
- [ ] Mismo recurso y F2.start = F1.end + exposiciónDuracion.
- [ ] Una sola operación de pago para F1.
- [ ] Estado nativo de ambas reservas antes/después del pago.
- [ ] Lifecycle F2 (#1210) demostrado sin métodos no permitidos.
- [ ] Expiración Cart V2 y pago tardío (#1204).
- [ ] Reintento, duplicado, evento fuera de orden, cancelación y compensación.
- [ ] Bookings V2 ↔ CitasF2 conciliados.
- [ ] Sin notificaciones a clientes/staff reales.
- [ ] Sin reservas huérfanas, locks o proyecciones pendientes.

**Salida:** ambas fases y pedido reconciliados en sistema nativo y proyecciones.

### H. Fiscalidad y AEAT

- [ ] Writers/remisiones productivas bloqueadas.
- [ ] Flags AEAT revalidados en código y tenant.
- [ ] TEST_EXTERNAL no puede apuntar a producción.
- [ ] Series, identidad SIF, certificado y presentador aprobados.
- [ ] Vectores oficiales, XSD, hash, alta/anulación, concurrencia y replay.
- [ ] Anticipos Bookings con tratamiento fiscal aceptado.
- [ ] Compensaciones pendientes reconciliadas sin inventar ledger.
- [ ] Aceptación fiscal escrita antes de futura activación.

**Salida del MVP:** AEAT producción sigue NO-GO.

### I. SharePoint/M365

- [ ] SHAREPOINT_SYNC_CONFIG.ENABLED=false hasta aceptación.
- [ ] Mapping colección/campo, finalidad, minimización, base jurídica y retención aprobados.
- [ ] Identidad app-only, scopes, ACL, biblioteca y rutas comprobados.
- [ ] PA solo observación/alerta/conciliación.
- [ ] Dry-run confirma cero escrituras/locks/cursor changes.
- [ ] Upload sintético solo en ventana autorizada.
- [ ] Read-back del objeto y SHA-256.
- [ ] Conciliar población origen/destino, duplicados, retries y fallos.
- [ ] Evidencia sin PII ni secretos.

**Salida:** Graph Runtime + read-back + conciliación PASS; de lo contrario, sync desactivado.

### J. Aprobación y publicación

- [ ] P0 que afecta al alcance cerrado con evidencia.
- [ ] Pruebas aplicables PASS en entorno correcto.
- [ ] Sin checks fallidos/omitidos sin justificación.
- [ ] Backup y rollback verificados.
- [ ] Revisión Wix objetivo reconciliada con código/artefactos aceptados.
- [ ] Restricciones de mantenimiento CMS restauradas; PRODUCTION_LOCKED verificado.
- [ ] AEAT, pagos, notificaciones, crons y writers externos en estado aprobado/cerrado.
- [ ] Aprobación explícita del propietario para publicar.
- [ ] Publicación manual en ventana aprobada; merge GitHub no publica Wix.
- [ ] Smoke read-only de dominio, páginas críticas, autenticación, TPV y reservas.
- [ ] Logs y automatizaciones revisados tras publicar.
- [ ] No habilitar cobros, remisiones, notificaciones ni jobs adicionales por el mero hecho de publicar.

**Salida:** publicación confirmada por Wix, versión identificada, smoke PASS y aceptación del propietario.

### K. Post-despliegue

- [ ] Smoke HTTPS anónimo/read-only.
- [ ] Smoke autenticado por rol.
- [ ] TPV/reservas sin operaciones económicas reales.
- [ ] Logs/traceIds sin errores críticos.
- [ ] Conciliar registros contra inventario previo.
- [ ] Confirmar ausencia de automatizaciones no autorizadas.
- [ ] Verificar AEAT y SharePoint en estado esperado.
- [ ] Registrar SHA, versión Wix, fecha, responsables, artefactos y resultados.
- [ ] Mantener observación reforzada y criterio de rollback.

## 13. GO / NO-GO

**GO limitado** solo para un dominio expresamente aceptado si código integrado, CI del SHA final, autorización Runtime, persistencia/read-back, control de efectos externos y rollback están demostrados. GO de un dominio no implica GO global.

**NO-GO global** mientras haya discrepancia de autorización TPV, concurrencia CajaActual no validada, lifecycle F2/checkout sin entorno de prueba, automatizaciones sin contención, anotaciones QA sin read-back Runtime, AEAT sin aceptación, M365 sin mapping/read-back o versión Wix no reconciliada.

**Veredicto del corte: NO-GO.**

## 14. Registro y mantenimiento

Este dossier no modifica código, Wix, CMS, permisos, secretos, automatizaciones, pagos, reservas, SharePoint ni AEAT.

Toda actualización debe partir de main/SHA vivo, revalidar issues/PR/checks y separar código, CI, Runtime, tenant y aceptación. Actualizar dossier y STATE-NOW en una única PR coherente. Conservar evidencia histórica sin presentarla como estado actual.

## 15. Referencias canónicas

AGENTE.md; docs/INDEX.md; docs/AI-CONTEXT.md; docs/AGENT-EXECUTION-ALGORITHM.md; docs/STATE-NOW.md; docs/AI-DOMAIN-ACCEPTANCE.md; docs/REQUIREMENT-TRACEABILITY.md; docs/PROJECT-CANON.md; docs/QA-TESTING-POLICY.md; docs/TPV-UNIFIED-FLOW.md; docs/TPV-DEVELOPMENT-GUIDE.md; docs/E2E-RESERVAS-MATRIZ.md; docs/RELEASE-READINESS.md; docs/architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md; arquitectura Wix→M365 y backlog externo; GitHub issues #1616, #1403, #520, #525, #1204, #1210, #1212, #523, #209, #415, #416, #441, #173, #210 y #211.
