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
- [x] **1.1.5 Caché `staff.js` / `ControlOperativo`: HALLAZGO NO VIGENTE.** Relectura completa de `staff.js`: usa un LRU en memoria de instancia y consulta Bookings Staff Members / Contacts API; no lee `ControlOperativo` ni `MapaStaff` para el cache miss, por lo que `consistentRead` no aplica a este módulo. La caché se invalida mediante `invalidateStaffCache()`. Si existe otro `staffCache` persistido, es un control separado y debe auditarse en su módulo propietario.

### 1.2 Reservas online, sagas y UI

- [x] **1.2.6 Rate limit de `confirmPayment`: YA CORREGIDO EN `main`.** Relectura actual: primero `_getCurrentMemberInfo()` y valida `sessionMemberId`; después `_rateLimitOrThrow(..., sessionMemberId)`. No existe bucket `anon` ni se consume rate limit antes de autenticar. No requiere parche adicional.
- [ ] **1.2.7 Retorno checkout / Lightbox / HTML: REVALIDAR.** Comprobar navegación por URL y estado del checkout. Revisar los sinks HTML actuales; las limpiezas DOM/`textContent` ya integradas no deben revertirse.
- [ ] **1.2.8 `event.origin === "null"`: DECISIÓN DE SEGURIDAD PENDIENTE.** No permitir origen opaco por conveniencia. Validar handshake en Preview/iframe real y diseñar canal autenticado y acotado antes de cambiar la política.
- [x] **1.2.9 Fallback de revisión de Bookings: FIX EN RAMA.** `_fetchLiveRevision` rechaza IDs inválidos y falla con `DATABASE_ERROR` si `getBooking` falla o no devuelve `revision`; ya no vuelve a `cita.revision`/`writerRevision`. Se añaden pruebas contractuales. Runtime y prueba de recuperación siguen pendientes.
- [x] **1.2.10 Fingerprint fecha/slot: FIX EN RAMA.** `_buildPairFingerprint` ahora rechaza `dateYmd` no válido o distinto de la fecha derivada de `f1Start`; solo deriva cuando el campo no se suministra. Test de regresión añadido.
- [ ] **1.2.11 Interceptores E2E: REVALIDAR.** Asegurar que interceptan Bookings y Web Modules; demostrar que ninguna llamada externa real atraviesa el test.
- [x] **1.2.12 Notificaciones QA: PARCIALMENTE RESUELTO EN `main`.** `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false` existe en `internalConfig.js`; el writer exige bandera explícita, fase F1 y fecha productiva; F2 y confirmación presencial no notifican. Tests offline verifican el gate. Permanece pendiente la limpieza/aislamiento de reservas sintéticas del E2E (se retienen para inspección manual) y la validación real de automatizaciones/notificaciones en Wix Runtime.

### 1.3 TPV, caja y UI Admin

- [ ] **1.3.13 Reconciliación de reembolsos `WIX_REFUND_STARTING`: REVALIDAR.** El cierre Z bloquea devoluciones pendientes, pero falta demostrar reconciliación automática del estado remoto. Añadir lectura idempotente del refund nativo y pruebas de timeout/reintento antes de liberar el lock.
- [x] **1.3.14 Bridge UI `ZONA MARIAN`: FIX EN RAMA.** Los tres `reply()` pasaban `payload` en vez del objeto `message`, rompiendo la correlación. Se corrige a `message`. `mapTpvCashierState` ahora usa `data.openingCash` para sesiones abiertas y recibe `paymentCountByMethod` del resumen real; se conserva `openedBy` desde los campos disponibles. `closedBy` no se inventa: el DTO actual no lo expone. Tests contractuales y de resumen añadidos; runtime pendiente.
- [ ] **1.3.15 Idempotencia de pagos nativos: REVALIDAR.** Separar identidad de pago de `saleId` y no depender de una marca temporal al milisegundo salvo garantía explícita del SDK. Verificar con contrato SDK y pruebas repetidas.
- [ ] **1.3.16 Gate fiscal del escritor legacy: BLOQUEADOR P0 REVALIDADO EN CÓDIGO.** `cajas.web.js::registerManualTransaction` no consulta `AEAT_TPV_FISCAL_WRITES_ENABLED` ni `FISCAL_RUNTIME_POLICY`; tras validar secretos reserva secuencia, calcula hash y llama `_computeSignature()` contra `FISCAL_SIGNER_ENDPOINT`, y después genera QR. Es un contrato legacy separado del gate TPV v3. No se aplica un guard superficial porque `registerBookingPayment` lo usa desde confirmación de reservas y compensaciones; podría dejar pagos sin recuperación. Requiere migración específica, actor server-only para cron y estado fiscal diferido, manteniendo emisión/remisión productiva apagada.
- [ ] **1.3.17 Orígenes opacos / `window.prompt`: REVALIDAR.** Sustituir prompts por diálogo accesible y testeable. No relajar validación de origen sin autenticación y pruebas de mensajes.

### 1.4 AEAT y contabilidad

- [x] **1.4.18 `aeatGatewayBridge.web.js`: FIX EN RAMA.** La importación `backend/aeatGatewayBridge` resuelve al módulo `.js` existente; no estaba rota. Sí estaba expuesto con `Permissions.Anyone` y `getTpvIdentityContext` solo exige USER/MEMBER. Los cuatro WebMethods pasan ahora a `Permissions.Admin` y ejecutan `requireAdmin`; se añade test contractual. Falta CI del HEAD y validación Runtime. El cron interno conserva el actor `system` y no pasa por la superficie pública.
- [x] **1.4.19 Deadline de `_acquireAccountingLedgerLock`: FIX EN RAMA.** Se añadió comprobación del deadline tras fallo de CAS y tras perder la verificación de propiedad del lock. Se incorporó prueba contractual estática. **Pendiente:** ejecutar CI y añadir prueba dinámica de timeout/concurrencia; migrar `_markEntryClaim` a CAS sigue abierto.
- [x] **1.4.20 Desglose `transferencia`: FIX EN RAMA.** El acumulador ya incluía transferencias, pero el DTO trimestral las omitía. Se añade `desgloseFormaPago.transferencia`, prueba de salida con 5 EUR y propagación al paquete C3 en céntimos. El contrato C3 sube de `1.0.0` a `1.1.0`; CI del HEAD nuevo pendiente.

### 1.5 M365 / SharePoint RAW

- [ ] **1.5.21 Transporte binario RAW: PARCIAL / REVALIDAR.** El código y test actual reconocen `RAW_QA_LIBRARY_NAME = TARGET_LIBRARY_NAME`; la afirmación de destino C3 fijo no se da por vigente sin inspeccionar el cuerpo completo. El destino efectivo de secretos no está acreditado. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`.
- [ ] **1.5.22 `rawSourceOutbox.listPending`: REVALIDAR.** Medir paginación, receipts y coste por elemento. No introducir cursor/índice sin contrato físico del CMS y sin prueba de recuperación idempotente.

### 1.6 Wix / entorno

- [ ] **1.6.23 Estado Draft, Preview y crons: BLOQUEADO EXTERNO.** La publicación puede cambiar la superficie de ejecución y activar jobs sobre CMS compartido. No publicar ni activar cron como solución a tests; requiere ventana y aislamiento aprobados.
- [x] **1.6.24 ESLint `no-invalid-backend-import`: DECISIÓN CONSERVADA.** La regla está desactivada porque la versión del plugin aborta al inicializarla. Mantener validadores de frontera propios; reactivar solo cuando la regla pueda ejecutarse correctamente.

---

## Nivel 2 — Duplicidad y lógica paralela

- [ ] **2.1 Serializadores deterministas:** REVISAR equivalencia de bytes, tipos, ciclos y claves; no unificar hasta definir contrato de canonicalización y compatibilidad histórica de hashes.
- [x] **2.2 Configuración fiscal — migración de código en rama.** `eventLog.js`, `fiscalAggregator.web.js` y `events.js` delegan en `getFiscalIssuerConfig` / `MM_FISCAL_ISSUER_CONFIG`; desaparecen las lecturas ejecutables CMS y del secreto escalar en esos consumidores. `cajas.web.js` no contiene referencia ejecutable. Pendiente: CI, pruebas runtime de los handlers y aceptación del secreto real Wix. No borrar el secreto externo sin auditoría de custodia.
- [ ] **2.3 Fechas Madrid/AEAT:** PARCIAL. Capa 0 ya usa `formatToParts`; localizar cálculos manuales restantes y migrar con tests DST y compatibilidad de formatos.
- [x] **2.4 Dinero:** PARCIALMENTE CERRADO EN MAIN. `parseFiniteNumber`, `toMinorUnitsExact` y `roundMoney` se consolidaron; persistencia EUR decimal e históricos se mantienen. No cambiar esquema físico a minor units sin migración coordinada.
- [ ] **2.5 Caché de secretos:** REVISAR TTL y políticas de invalidación. No unificar hasta confirmar todos los consumidores y semántica de rotación.
- [ ] **2.6 Ledgers/cajas legacy y TPV v3:** DEUDA ARQUITECTÓNICA CONFIRMADA. Mantener consumidores vivos; extraer servicios solo con mapa de llamadas, plan de compensación y pruebas de equivalencia.
- [ ] **2.7 Catálogo de errores TPV:** LIMPIEZA BAJA PRIORIDAD. Deduplicar únicamente si no rompe códigos públicos ni compatibilidad UI.
- [ ] **2.8 Hashing `node:crypto` / `securityEngine`: REVALIDAR RUNTIME.** No reemplazar implementaciones hasta verificar disponibilidad, bytes y resultados SHA-256 en Wix Classic y en Node tests.

---

## Nivel 3 — Código muerto, imports y documentación

- [x] **3.1.1 `eventLog.js`: LIMPIEZA PARCIAL.** Eliminado el import sin uso `readFiscalPayload` y la segunda validación idéntica e inalcanzable de NIF. Se conserva `_proyectarSegunTipoEvento`: tiene dos call sites y su comportamiento de rechazo de `CIERRE_Z` afecta al flujo de reconciliación; no se borra hasta resolver la proyección secundaria y sus consumidores.
- [x] **3.1.2 Set de campos duplicado: LIMPIADO.** Eliminada la segunda entrada literal `recordTimestamp` de `CONTROL_OPERATIVO_PHYSICAL_FIELDS`; `Set` ya deduplicaba en runtime, por lo que el cambio es de higiene y no altera el contrato.
- [ ] **3.1.3 WebMethod de configuración TPV:** revisar invocadores en todas las páginas y módulos; eliminar solo con prueba de cero consumidores y revisión del contrato público.
- [x] **3.1.4 `FISCAL_NIF_EMISOR`: REVALIDADO; SE CONSERVA.** La búsqueda encontró consumidores activos en `cajas.web.js` y `events.js`; no se elimina el secreto. Se corrige el comentario obsoleto que atribuía su consumo a `fiscalAggregator`.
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
- [x] **4.2.6 `events.js` y jobs 5–15: INSPECCIÓN ESTÁTICA CERRADA.** Se leyó el archivo completo (`events.js`, 157 KB) y `crons.js` completo (102 KB). Los 8 handlers Wix exportados adquieren claim mediante `_runClaimedWixEvent`; los 15 nombres de `jobs.config` existen como funciones exportadas en `crons.js`. `inspectDualRescheduleJournalsReadOnly` es diagnóstico no programado. La revisión de efectos confirma que varios crons son escritores de reservas/proyecciones/ledger y no deben ejecutarse contra la BD compartida sin aislamiento. Sigue pendiente validar activación y ejecución Runtime. Riesgo conservado: `runPendingCompensationsJob` alcanza un writer que exige contexto `requireCajero`; requiere actor server-only/ADR antes de corregir. No se encontró export Bookings V1 que justifique migración.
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
- [x] **6.1.4 Buckets de rate limit: FIX EN RAMA.** `fiscalAggregator.web.js` limita por `identity.operatorId` después de autorización; prueba contractual añadida. El workflow CI del SHA `a151ce4` pasó; el HEAD con las correcciones posteriores debe volver a validarse.
- [ ] **6.2.5 Graph token/cache/retries:** no cachear tokens ni modificar transporte hasta verificar alcance, expiración, create-only y recuperación 429/503. Todo permanece read-only.
- [ ] **6.2.6 Micro-lotes y Power Automate:** diseño aceptado como desacoplamiento; flows no desplegados. PA no escribe ni transforma RAW.
- [ ] **6.3.7 Renovación de locks/watchdogs:** medir duración real, renovar con fencing token y devolver estado recuperable antes de timeout. No ampliar TTL sin heartbeat y test de expiración.
- [ ] **6.3.8 Promise.all:** paralelizar solo lecturas independientes; preservar orden de locks y dependencias de escritura.

---

## Cambios aplicados en esta rama

1. `src/backend/accountingLedger.js`: deadline verificado tras contención CAS y verificación de propiedad no concluyente.
2. `src/backend/tests/accountingLedger.lock-deadline.contract.test.mjs`: contrato de no-bucle tras expirar el plazo.
3. `src/backend/fiscalAggregator.web.js`: rate limits por `identity.operatorId`, después de autorizar.
4. `src/backend/tests/fiscalAggregator.rate-limit-identity.contract.test.mjs`: contrato de orden autorización → identidad → rate limit.
5. `src/backend/fiscalAggregator.web.js`: añade transferencias al DTO trimestral.
6. `src/backend/exports/exportContract.js`: preserva transferencias en minor units y versiona C3 como `1.1.0`.
7. `src/backend/tests/fiscalAggregator.read.test.mjs` y `tpv.web-modules.contract.test.mjs`: pruebas de transferencia en informe y exportación.
8. `src/backend/eventLog.js`: elimina import sin uso y validación fiscal duplicada.
9. `src/backend/validation.js`: elimina entrada repetida en el Set de campos físicos.
10. `src/backend/mmSecrets.js`: corrige inventario documental del consumidor activo; el secreto no se elimina.
11. `src/pages/ZONA MARIAN.gn7mx.js`: repara correlación de respuestas y mapeo de efectivo/movimientos por medio de pago.
12. `src/backend/tpv/tpvCierresCore.js` y `tpvCaja.web.js`: cuentan pagos por medio y los exponen al DTO de caja.
13. Tests `admin-tpv-zclosing.contract` y `tpv.session-summary.core` amplían cobertura del bridge y recuentos.
14. `src/backend/aeatGatewayBridge.web.js`: los cuatro WebMethods pasan a `Permissions.Admin` + `requireAdmin`; test contractual independiente añadido.
15. `src/backend/booking/bookingUtils.js`: rechaza `dateYmd` discrepante con `f1Start` en el fingerprint dual; test de regresión añadido.
16. `src/backend/citasManager.web.js`: no degrada la revisión live de Bookings a una revisión CMS obsoleta; falla cerrado si Wix no devuelve revisión; test contractual añadido.
17. No se modificaron CMS, datos, Wix Runtime, secretos almacenados, permisos externos, SharePoint, Graph, Power Automate, AEAT ni producción.

## Validación

- [x] Backend offline quality gates en SHA `926ee13ade5963352f8579d15fdd2d9239b4fbd6`: Layer 1 PASS, Layer 2 PASS, suite offline completa PASS, Wix eCommerce Cart SDK PASS, Transactions SDK PASS, TPV SDK PASS y ESLint PASS.
- [x] AEAT XML validator + gateway security tests en el mismo SHA: PASS.
- [x] Gitleaks full-history scan en el mismo SHA: PASS.
- [x] Documentation quality en el mismo SHA: PASS.
- [x] Contratos de regresión añadidos para lock deadline, identidad de rate limit, transferencia fiscal/C3, bridge UI, recuentos por medio de pago, permisos AEAT y reservas duales.
- [ ] Prueba dinámica de timeout/concurrencia del lock con reloj/CAS controlables; la cobertura añadida en esta rama es contractual estática.

**Nota:** `npm audit` fue SKIPPED por la condición del workflow; no se contabiliza como PASS. No se ha ejecutado Wix Runtime ni se han realizado pruebas con datos/efectos reales.

## Gates externos y dictamen

**NO-GO producción.** Se mantienen `EXTERNAL_INTEGRATION_READ_ONLY=true`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, pagos/pasarelas desconectados y sin notificaciones reales. El cambio de lock es offline y no altera los efectos externos.

La secuencia atómica global RAW, el contrato físico de `RawSourceOutbox`, el read-back SHA-256 en Wix/Graph, permisos app-only sobre el sitio canónico, pruebas Runtime, conciliación de históricos y aprobación de gestoría siguen siendo gates independientes. No se consideran resueltos por esta auditoría ni por CI offline.
