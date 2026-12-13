# Triage de auditoría integral — seis niveles

**Fecha:** 2026-12-13  
**Base revisada:** `main`, HEAD observado `1ee59d11d561bdcdd21ff5c9df9c0eddfbf9c799`  
**Rama de ejecución:** `fix/audit-six-level-triage-20261213`  
**Regla de evidencia:** un hallazgo del informe original no se considera vigente hasta comprobarlo contra el código de la base indicada. Los elementos no inspeccionados se mantienen abiertos; no se convierten en defectos confirmados por repetición.

## Criterio de estado

- **FIX EN RAMA:** corrección aplicada; falta CI y revisión final.
- **CONFIRMADO / PENDIENTE:** hallazgo revalidado; requiere cambio adicional o evidencia.
- **REVALIDAR:** no se ha inspeccionado el tramo completo o el hallazgo puede haber cambiado.
- **NO VIGENTE / RECTIFICADO:** la evidencia actual contradice el informe original.
- **DECISIÓN CONSERVADA:** comportamiento deliberado por arquitectura; no cambiar sin ADR.
- **BLOQUEADO EXTERNO:** requiere Wix Runtime, CMS, tenant, Graph, Power Platform o decisión de tercero.

---

## Nivel 1 — Bugs, lógica, concurrencia y seguridad

### 1.1 Núcleo transversal

- [x] **1.1.1 `audit.js::logAudit` / esquema `LogsAuditoria`: NO VIGENTE / RECTIFICADO.** La implementación actual persiste auditoría general en `ControlOperativo` mediante el contrato de `OPERATIONAL_COLLECTIONS`; no debe restaurarse el antiguo campo `usuario` ni inventarse una colección `LogsAuditoria`. La persistencia general es best-effort por decisión documentada; alertas operativas tienen ruta propia.
- [x] **1.1.2 Inmutabilidad `AeatFiscalLedger` / `LogsAuditoria`: PARCIAL / RECTIFICADO.** `STATE-NOW.md` registra hooks `beforeUpdate` y `beforeRemove` para `AeatFiscalLedger`. `LogsAuditoria` no existe como colección del sitio; la auditoría vive en `ControlOperativo`. Revalidar protección real de CMS y pruebas de hooks, sin añadir hooks a una entidad inexistente.
- [ ] **1.1.3 Atomicidad de locks/claims: CONFIRMADO PARCIAL.** `webhookEventClaims.js` ya usa lectura fuerte y CAS condicional por estado/trace/version. Booking tiene operaciones condicionales. Revisar por separado `fiscalLedgerLock.js`, `accountingLedger.js` y cada transición; no afirmar atomicidad transaccional de Wix Data ni sustituir CAS por `updateItem`.
- [x] **1.1.4 Rate limit fiscal con buckets compartidos: FIX EN RAMA.** Los dos WebMethods autorizan primero (`requireCajero`/`requireAdmin`), resuelven `getTpvIdentityContext` y usan `identity.operatorId` como clave. Se añadió prueba contractual de orden de autorización/identidad/rate-limit y ausencia de buckets globales. Pendiente CI y prueba funcional de dos identidades distintas.
- [ ] **1.1.5 Caché `staff.js` / `ControlOperativo`: REVALIDAR.** La caché LRU y límites ya existen. Comprobar consistencia del origen y la invalidación; no asumir que la ausencia de `consistentRead` se resuelve añadiéndolo a todas las lecturas.

### 1.2 Reservas online, sagas y UI

- [ ] **1.2.6 Rate limit antes de autenticación en `confirmPayment`: REVALIDAR.** Revisar orden de autenticación, clave de identidad y protección contra UUID arbitrarios. No usar bucket global `anon`.
- [ ] **1.2.7 Retorno checkout / Lightbox / HTML: REVALIDAR.** Comprobar navegación por URL y estado del checkout. Revisar los sinks HTML actuales; las limpiezas DOM/`textContent` ya integradas no deben revertirse.
- [ ] **1.2.8 `event.origin === "null"`: DECISIÓN DE SEGURIDAD PENDIENTE.** No permitir origen opaco por conveniencia. Validar handshake en Preview/iframe real y diseñar canal autenticado y acotado antes de cambiar la política.
- [ ] **1.2.9 Fallback de revisión de Bookings: REVALIDAR.** Ante fallo transitorio de API no degradar silenciosamente a una revisión obsoleta. Definir error recuperable y compensación.
- [ ] **1.2.10 Fingerprint fecha/slot: REVALIDAR.** Rechazar discrepancia entre fecha declarada y comienzo real; no corregir entrada silenciosamente.
- [ ] **1.2.11 Interceptores E2E: REVALIDAR.** Asegurar que interceptan Bookings y Web Modules; demostrar que ninguna llamada externa real atraviesa el test.
- [ ] **1.2.12 Aislamiento de notificaciones QA: CONFIRMADO COMO GATE PENDIENTE.** Separar flag de QA de fecha de producción. Ningún test debe enviar SMS/email ni dejar citas sintéticas residuales en un dataset compartido.

### 1.3 TPV, caja y UI Admin

- [ ] **1.3.13 Reconciliación de reembolsos `WIX_REFUND_STARTING`: REVALIDAR.** El cierre Z bloquea devoluciones pendientes, pero falta demostrar reconciliación automática del estado remoto. Añadir lectura idempotente del refund nativo y pruebas de timeout/reintento antes de liberar el lock.
- [ ] **1.3.14 Bridge UI `ZONA MARIAN`: REVALIDAR.** Comprobar correlación `messageId/requestId` y DTO real de caja con pruebas de contrato. No asumir nombres de campos a partir del informe.
- [ ] **1.3.15 Idempotencia de pagos nativos: REVALIDAR.** Separar identidad de pago de `saleId` y no depender de una marca temporal al milisegundo salvo garantía explícita del SDK. Verificar con contrato SDK y pruebas repetidas.
- [ ] **1.3.16 Gate fiscal del escritor legacy: CONFIRMADO EN ESTADO DOCUMENTAL.** `registerManualTransaction` conserva un camino fiscal legacy fuera del gate TPV v3. No habilitarlo ni retirarlo de forma aislada: requiere migración del escritor y de sus consumidores/compensaciones, con fiscalidad real apagada.
- [ ] **1.3.17 Orígenes opacos / `window.prompt`: REVALIDAR.** Sustituir prompts por diálogo accesible y testeable. No relajar validación de origen sin autenticación y pruebas de mensajes.

### 1.4 AEAT y contabilidad

- [x] **1.4.18 `aeatGatewayBridge.web.js`: RECTIFICADO PARCIALMENTE.** La afirmación de import inexistente queda contradicha por documentación actual que registra `aeatGatewayBridge.js`. Sigue pendiente revisar sus cuatro WebMethods y autorización efectiva; no cambiar permisos sin verificar consumidores y contrato.
- [x] **1.4.19 Deadline de `_acquireAccountingLedgerLock`: FIX EN RAMA.** Se añadió comprobación del deadline tras fallo de CAS y tras perder la verificación de propiedad del lock. Se incorporó prueba contractual estática. **Pendiente:** ejecutar CI y añadir prueba dinámica de timeout/concurrencia; migrar `_markEntryClaim` a CAS sigue abierto.
- [ ] **1.4.20 Desglose `transferencia`: REVALIDAR.** Comparar acumulador y DTO público; añadir prueba de conservación de todas las formas de pago.

### 1.5 M365 / SharePoint RAW

- [ ] **1.5.21 Transporte binario RAW: PARCIAL / REVALIDAR.** El código y test actual reconocen `RAW_QA_LIBRARY_NAME = TARGET_LIBRARY_NAME`; la afirmación de destino C3 fijo no se da por vigente sin inspeccionar el cuerpo completo. El destino efectivo de secretos no está acreditado. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`.
- [ ] **1.5.22 `rawSourceOutbox.listPending`: REVALIDAR.** Medir paginación, receipts y coste por elemento. No introducir cursor/índice sin contrato físico del CMS y sin prueba de recuperación idempotente.

### 1.6 Wix / entorno

- [ ] **1.6.23 Estado Draft, Preview y crons: BLOQUEADO EXTERNO.** La publicación puede cambiar la superficie de ejecución y activar jobs sobre CMS compartido. No publicar ni activar cron como solución a tests; requiere ventana y aislamiento aprobados.
- [x] **1.6.24 ESLint `no-invalid-backend-import`: DECISIÓN CONSERVADA.** La regla está desactivada porque la versión del plugin aborta al inicializarla. Mantener validadores de frontera propios; reactivar solo cuando la regla pueda ejecutarse correctamente.

---

## Nivel 2 — Duplicidad y lógica paralela

- [ ] **2.1 Serializadores deterministas:** REVISAR equivalencia de bytes, tipos, ciclos y claves; no unificar hasta definir contrato de canonicalización y compatibilidad histórica de hashes.
- [ ] **2.2 Configuración fiscal:** el resolver canónico ya está en uso en consumidores principales; revisar `events.js` y retirar secretos antiguos solo tras búsqueda completa de referencias.
- [ ] **2.3 Fechas Madrid/AEAT:** PARCIAL. Capa 0 ya usa `formatToParts`; localizar cálculos manuales restantes y migrar con tests DST y compatibilidad de formatos.
- [x] **2.4 Dinero:** PARCIALMENTE CERRADO EN MAIN. `parseFiniteNumber`, `toMinorUnitsExact` y `roundMoney` se consolidaron; persistencia EUR decimal e históricos se mantienen. No cambiar esquema físico a minor units sin migración coordinada.
- [ ] **2.5 Caché de secretos:** REVISAR TTL y políticas de invalidación. No unificar hasta confirmar todos los consumidores y semántica de rotación.
- [ ] **2.6 Ledgers/cajas legacy y TPV v3:** DEUDA ARQUITECTÓNICA CONFIRMADA. Mantener consumidores vivos; extraer servicios solo con mapa de llamadas, plan de compensación y pruebas de equivalencia.
- [ ] **2.7 Catálogo de errores TPV:** LIMPIEZA BAJA PRIORIDAD. Deduplicar únicamente si no rompe códigos públicos ni compatibilidad UI.
- [ ] **2.8 Hashing `node:crypto` / `securityEngine`: REVALIDAR RUNTIME.** No reemplazar implementaciones hasta verificar disponibilidad, bytes y resultados SHA-256 en Wix Classic y en Node tests.

---

## Nivel 3 — Código muerto, imports y documentación

- [ ] **3.1.1 `eventLog.js`:** comprobar import sin uso, validación repetida y stub de proyección con grafo de referencias y tests.
- [ ] **3.1.2 Set de campos duplicado:** limpieza mecánica de `recordTimestamp` solo tras confirmar archivo/HEAD y mantener tests de esquema.
- [ ] **3.1.3 WebMethod de configuración TPV:** revisar invocadores en todas las páginas y módulos; eliminar solo con prueba de cero consumidores y revisión del contrato público.
- [ ] **3.1.4 `FISCAL_NIF_EMISOR`:** buscar en el repositorio completo y documentación; retirar constante/comentario solo si no existe consumidor activo ni contrato de despliegue.
- [ ] **3.1.5 Páginas Wix legacy/stubs:** no borrar desde Git por inferencia; verificar visibilidad, rutas, SEO y estado del Editor.
- [ ] **3.1.6 Texto `TPV_AUTHENTICATION_REQUIRED`:** corregir mensaje solo tras verificar el mecanismo real de identidad de todos los endpoints.
- [ ] **3.1.7 Comentario de `security.web.js`:** corrección documental simple, pendiente de verificar el encabezado actual.
- [ ] **3.1.8 Cadena laboral `previousRecordHash`:** REVISAR contrato de secuencia y concurrencia; no firmar una cadena ficticia con predecesor siempre nulo.

### Deriva documental

- [ ] **3.2.9 Estado del dominio público vs Draft:** resolver con evidencia Wix actual; prevalece el estado fechado de Runtime/proveedor sobre frases generales.
- [ ] **3.2.10 Esquema CMS:** refrescar inventario desde snapshot real y distinguir colección inexistente, no provisionada y no leída. No inferir creación por presencia de código.
- [ ] **3.2.11 Dossiers RAW:** alinear estados de outbox, transporte, secuencia atómica y gates; no declarar RAW listo por crear la colección.
- [ ] **3.2.12 SHA de cabecera STATE-NOW:** regenerar el identificador de base al cerrar el documento, evitando autorreferencias y hashes de commits anteriores.

---

## Nivel 4 — Deuda técnica y contratos legacy

- [ ] **4.1.1 Writers legacy de caja:** mapear todos los callers, efectos y compensaciones. Migración planificada; no retirar `cajas.web.js` mientras reservas/eventos/jobs dependan de él.
- [ ] **4.1.2 Históricos CMS incompletos y singleton fiscal:** no modificar históricos. Preparar informe de calidad y plan de saneamiento reversible; no poblar configuración fiscal real.
- [ ] **4.1.3 Compensaciones y transacciones antiguas:** reconciliación manual/controlada; no borrar ni reintentar efectos económicos reales desde CI.
- [ ] **4.1.4 `ControlOperativo` heterogénea:** estudiar volumen, índices y cuotas antes de separar colecciones; requiere decisión de esquema CMS y migración.
- [ ] **4.1.5 `RawSourceOutbox` / ledgers CMS:** verificar definición física actual, tipos, permisos y campos contra el adaptador; discrepancia bloquea writers.
- [ ] **4.2.6 `events.js` y jobs 5–15:** cerrar lectura completa y call graph. La ausencia de verificación previa no acredita bug.
- [ ] **4.2.7 E2E ONLINE y notificaciones:** ampliar tests con QA aislado, limpieza y no envío real; Runtime externo pendiente.
- [ ] **4.3.8 Alcance TPV V1:** documentar límites de devoluciones, descuentos, bonos, pagos mixtos y anticipos. No habilitar capacidades sin contratos de cobro/contabilidad.
- [ ] **4.3.9 UX de cierre Z:** sustituir prompts por modal accesible; pruebas de doble recuento y teclado.
- [ ] **4.4.10 Fiscalidad / gateway / multi-IVA:** gateway fuera del MVP hasta autorización y seguridad; paquetes Veri*Factu/AEAT requieren Runtime y aceptación oficial.
- [ ] **4.4.11 Jornada laboral:** mantener escrituras apagadas. Implementación requiere secuencia/hash, lock, UI, permisos y revisión normativa.
- [ ] **4.4.12 M365, Power Automate y testing:** inventario y gates externos pendientes; no crear/activar flows ni alterar ACL desde esta rama.

---

## Nivel 5 — Refactorización estructural

- [ ] **5.1.1 Serialización + SHA-256:** ADR y vector de compatibilidad antes de consolidar.
- [ ] **5.1.2 Fechas Madrid:** completar extracción después de localizar duplicados y fijar formato canónico.
- [ ] **5.1.3 Unidades monetarias:** mantener cálculos exactos en minor units y persistencia/contratos actuales; migración física diferida.
- [ ] **5.1.4 Resolver fiscal:** consolidar solo si el resolver actual no cubre todos los consumidores; retirar secretos tras búsqueda exhaustiva.
- [ ] **5.1.5 Desacoplar caja/eventLog:** cambio estructural con call graph, pruebas de proyección y rollback.
- [ ] **5.2.6 CAS compartido:** diseño común para locks/claims; no abstraer antes de tener invariantes comunes y tests de contención. El deadline de accounting queda corregido en esta rama.
- [ ] **5.2.7 ControlOperativo / cursor RAW:** bloqueado por esquema físico e índices; no alterar datos históricos.
- [ ] **5.2.8 Secretos:** unificar caché tras verificar TTL, invalidación y lecturas elevadas.
- [ ] **5.3.9 Bridge UI y modal Z:** ejecutar por contratos y pruebas de accesibilidad; evitar migración masiva simultánea.
- [ ] **5.3.10 Refunds / Graph / AEAT bridge:** reconciliación refunds es prioritaria; Graph queda bloqueado por gate read-only; bridge fiscal se restringe o retira solo tras resolver consumidores.

---

## Nivel 6 — Rendimiento, cuotas y concurrencia

- [ ] **6.1.1 Rate limiter LRU local:** medir antes; una caché local solo puede ser rechazo anticipado conservador y nunca sustituir la autoridad durable ni permitir bypass distribuido.
- [ ] **6.1.2 Outbox O(N):** priorizar tras verificar esquema y cursor. Evitar lecturas individuales y barridos desde cero; preservar orden y recuperación.
- [ ] **6.1.3 Consultas TPV/fiscal:** medir ventanas de Orders y filtros/índices antes de optimizar. No cambiar paginación sin prueba de cobertura.
- [x] **6.1.4 Buckets de rate limit: FIX EN RAMA.** `fiscalAggregator.web.js` limita por `identity.operatorId` tras autorizar; prueba contractual añadida. Pendiente CI y test con dos identidades en el harness.
- [ ] **6.2.5 Graph token/cache/retries:** no cachear tokens ni modificar transporte hasta verificar alcance, expiración, create-only y recuperación 429/503. Todo permanece read-only.
- [ ] **6.2.6 Micro-lotes y Power Automate:** diseño aceptado como desacoplamiento; flows no desplegados. PA no escribe ni transforma RAW.
- [ ] **6.3.7 Renovación de locks/watchdogs:** medir duración real, renovar con fencing token y devolver estado recuperable antes de timeout. No ampliar TTL sin heartbeat y test de expiración.
- [ ] **6.3.8 Promise.all:** paralelizar solo lecturas independientes; preservar orden de locks y dependencias de escritura.

---

## Cambios aplicados en esta rama

1. `src/backend/accountingLedger.js`: se comprueba `Date.now() >= deadline` después de que falle el CAS de robo de lock expirado y después de que la lectura fuerte no confirme la propiedad.
2. `src/backend/tests/accountingLedger.lock-deadline.contract.test.mjs`: prueba contractual estática que exige ambos chequeos.
3. `src/backend/fiscalAggregator.web.js`: los rate limits de resumen trimestral y libro de facturas se aíslan por identidad autenticada (`operatorId`), después de autorizar al cajero/admin.
4. `src/backend/tests/fiscalAggregator.rate-limit-identity.contract.test.mjs`: prueba contractual de orden y clave por operador.
5. No se han modificado datos, CMS, Wix Runtime, secretos, permisos, SharePoint, Graph, Power Automate, AEAT ni producción.

## Validación pendiente de esta rama

- [ ] Ejecutar test contractual nuevo mediante `npm test`.
- [ ] Ejecutar suite offline completa, Layer 1/2 y ESLint.
- [ ] Revisar diff y resultado de CI sobre el HEAD final de la rama.
- [ ] Añadir prueba dinámica de timeout/concurrencia del lock si el harness permite controlar reloj y CAS.
- [ ] Actualizar este documento con resultados exactos; no marcar PASS antes de tener run/SHA.

## Gates externos y dictamen

**NO-GO producción.** Se mantienen `EXTERNAL_INTEGRATION_READ_ONLY=true`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, pagos/pasarelas desconectados y sin notificaciones reales. El cambio de lock es offline y no altera los efectos externos.

La secuencia atómica global RAW, el contrato físico de `RawSourceOutbox`, el read-back SHA-256 en Wix/Graph, permisos app-only sobre el sitio canónico, pruebas Runtime, conciliación de históricos y aprobación de gestoría siguen siendo gates independientes. No se consideran resueltos por esta auditoría ni por CI offline.
