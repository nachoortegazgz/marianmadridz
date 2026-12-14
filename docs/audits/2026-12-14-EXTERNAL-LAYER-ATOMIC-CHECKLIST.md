# Capa externa — checklist atómico y plan de ejecución

Fecha: 2026-12-14
Rama: `feat/raw-source-recovery-transport-20261214`
PR: #1352
Base: `ed43e466643e82ba1f1db8b8a7f7b84fa35ebd25`

## Criterio de estado

- **DONE**: código y evidencia requerida comprobados.
- **PARTIAL**: implementación parcial o evidencia insuficiente.
- **BLOCKED**: existe un impedimento técnico/administrativo concreto.
- **PENDING**: no implementado.
- Una prueba offline no acredita Wix Runtime, persistencia CMS ni SharePoint real.

## Checklist atómico

| ID | Tarea | Estado | Evidencia / condición de salida |
|---|---|---|---|
| EXT-01 | Separar captura local RAW del transporte Graph | DONE | PR #1351 integrada; captura sintética no invoca Graph. |
| EXT-02 | Mantener captura deshabilitada por defecto | DONE | `RAW_SOURCE_CAPTURE_MODE="disabled"`. |
| EXT-03 | Mantener gate de entrega externa | DONE | `EXTERNAL_INTEGRATION_READ_ONLY=true`; no se autoriza escritura externa. |
| EXT-04 | Política acotada 401/429/5xx/red | DONE (offline CI) | Todas las peticiones Graph RAW —descubrimiento de drive, resolución de carpetas, reconciliación 409/412, PUT y read-back— usan `rawGraphRequest`/`rawGraphFetch` con retry policy. Backend run 8236 SUCCESS; Runtime no probado. |
| EXT-05 | Renovación real de token tras 401 | DONE (offline CI) | Todas las peticiones Graph RAW comparten token getter y refresh callback; un 401 provoca un único refresh. C3 conserva el requester previo. Backend run 8236 SUCCESS; Runtime no probado. |
| EXT-06 | Reintentos en PUT RAW | DONE (código/offline CI) | Integrado en rawGraphFetch; Backend quality gates run 8205 SUCCESS en SHA 845dd7560e70aeddf4e9e5b955ec1e7a007d833d. |
| EXT-07 | Reintentos en read-back RAW | DONE (offline CI) | RAW read-back usa rawGraphFetch y verifica SHA-256; Backend run 8227 SUCCESS. Wix Runtime no probado. |
| EXT-08 | Preservar el transporte C3 | DONE (offline CI) | C3 read-back conserva el flujo previo; regresión corregida y suite offline del SHA 1ff54baaa5b39a027e42bb41b9a771a498596b61 SUCCESS (Backend run 8227). |
| EXT-09 | SHA-256 read-back antes de confirmar | DONE (código) | `verifyRawSourceReadBackChecksum`; no hay evidencia de Graph Runtime. |
| EXT-10 | Registro inmutable por intento | DONE (offline CI) | appendRecoveryEvent añade ATTEMPT_STARTED, DELIVERY_VERIFIED, DELIVERY_FAILED, DELIVERY_UNCERTAIN y RECEIPT_UNCONFIRMED como filas independientes e idempotentes. Backend run 8227 SUCCESS en SHA 1ff54baaa5b39a027e42bb41b9a771a498596b61. Runtime CMS sigue sin probar. |
| EXT-11 | Recibo de entrega separado e inmutable | PARTIAL | Recibo independiente ya existente; la nueva secuencia registra DELIVERY_VERIFIED antes del recibo y RECEIPT_UNCONFIRMED si falla. Runtime/concurrencia CMS siguen sin probar. |
| EXT-12 | Clasificar outcome incierto sin duplicar | PARTIAL | Agotamiento de red registra DELIVERY_UNCERTAIN; la repetición conserva la ruta/nombre deterministas y Graph resuelve el conflicto mediante read-back/checksum. Falta prueba integrada Graph de duplicado/outcome ambiguo. |
| EXT-13 | Cuarentena auditable bajo RAW canónico | DONE (offline CI) | Evento QUARANTINED append-only, idempotente entre run IDs, con referencia al eventKey/checksum original; listPending excluye el original sin mutarlo. Solo synthetic-qa; Backend run 8227 SUCCESS. CMS Runtime pendiente. No se crea raíz nueva. |
| EXT-14 | Reproceso manual idempotente | PARTIAL | WebMethod `runManualRawSourceRecovery` limitado a Admin y lote máximo 25; bloqueado antes de cualquier acceso mientras `EXTERNAL_INTEGRATION_READ_ONLY=true`. Ejecución Runtime no autorizada. |
| EXT-15 | Lock distribuido con CAS en ControlOperativo | DONE (offline) | Lock global con claim CAS, owner `traceId`, fencing `version`, lease `expiresAt`, renovación y liberación condicionada. Backend run 8227 SUCCESS en SHA `1ff54baaa5b39a027e42bb41b9a771a498596b61`; Runtime CAS físico no probado. |
| EXT-16 | Pruebas de lock concurrente/expiración | DONE (offline CI) | Tests cubren exclusión mutua, BUSY, renovación, expiración/takeover, fencing y fallo de almacenamiento; Layer 2 run 8227 SUCCESS. |
| EXT-17 | Cron de recuperación con gate | PENDING | Solo tras EXT-10..16; no activar antes. |
| EXT-18 | Tests integrados de refresh, PUT, read-back y duplicados | PARTIAL | Tests helper existentes; falta contrato del transporte completo. |
| EXT-19 | CI completo del SHA final | DONE | SHA `1ff54baaa5b39a027e42bb41b9a771a498596b61`: Backend run 8227 SUCCESS; Documentation quality run 1001 SUCCESS; Secret scanning run 7480 SUCCESS. Layer 1/2, suite offline, P0, Wix SDK checks y ESLint SUCCESS. npm audit SKIPPED por configuración del workflow. |
| EXT-20 | Verificar permisos Graph y ACL del sitio canónico | PARTIAL | Site/Drive IDs coinciden con código; ADMIN enumera ocho raíces y Primary seis (05/07 restringidas). ACL: 05/07 owner-only; 08 RAW owners=owner, members=read, service identity=owner. No se verifican app roles/Sites.Selected. El subárbol `_QA_SINTETICO` no existe en 05/06/07/08; no hay uploads. Evidencia: audits/2026-12-14-SHAREPOINT-RAW-TARGET-READONLY-VERIFICATION.md. |
| EXT-21 | Verificar esquema y permisos efectivos RawSourceOutbox en Runtime | PARTIAL | Lectura Wix autenticada: revision 19, 35 campos, serialized cifrado e inmutable; permisos efectivos PRIVILEGED para read/insert/update/remove; 0 elementos. No se hicieron inserts ni prueba de escritura/read-back. Evidencia: audits/2026-12-14-WIX-RAWSOURCEOUTBOX-READONLY-VERIFICATION.md. |
| EXT-22 | Round-trip sintético Wix→RAW→Graph→read-back | BLOCKED | Requiere aprobación separada y retirada explícita del gate; no ejecutar ahora. |
| EXT-23 | Inventario y validación PA-01…PA-05 | BLOCKED | Requiere export del entorno Power Platform; no afirmar flujos desplegados. |
| EXT-24 | Aprobación independiente de producción | PENDING | Revisión de seguridad, gestoría y responsable de datos; fuera de esta PR. |

## Hitos de ejecución

### Hito 1 — Transporte confiable y no regresivo

**Estado: DONE en offline CI.** PR #1352 fusionada en `main` como `a028f98eab650cae2d2cffa66b90b2a42cffa330`; Backend run 8235 SUCCESS, Documentation run 1009 SUCCESS y Secret scanning run 7488 SUCCESS. PR #1353 amplió refresh 401 a todas las peticiones RAW y se fusionó como `a894cacb157caaa4772e87a8d9f78f7a13115fd5`; Backend run 8236 SUCCESS y Secret scanning run 7489 SUCCESS. npm audit SKIPPED por configuración.
1. Corregir separación C3/RAW en read-back.
2. Cubrir PUT/read-back con retry policy.
3. Probar 401, 429, 5xx, red incierta, 409/412 y checksum divergente.
4. Obtener CI verde en el SHA final.
Salida: transporte offline consistente; sin escrituras externas.

### Hito 2 — Evidencia append-only y cuarentena
1. Definir tipos y campos de eventos de intento, fallo, resultado incierto y cuarentena.
2. Insertar eventos por clave idempotente, sin update del evento reservado.
3. Definir referencias al evento origen y checksum; evitar copiar payload sensible.
4. Añadir tests de colisión, replay y receipt ya existente.
Salida: trazabilidad inmutable en código y tests.

### Hito 3 — Recuperación concurrente

**Estado: DONE EN CÓDIGO Y OFFLINE CI; RUNTIME FÍSICO PENDIENTE.**
1. `rawSourceRecoveryLock.js` adquiere un claim global determinista en ControlOperativo mediante CAS existente; `traceId` identifica al propietario, `version` cerca generaciones, `expiresAt` limita el lease y `renewRawSourceRecoveryLock` renueva mediante CAS antes de cada entrega.
2. La liberación es CAS condicionado por estado, propietario y versión; un worker antiguo no puede liberar el lock adquirido por un takeover.
3. `rawSourceRecoveryLock.test.mjs` cubre dos workers, BUSY, renovación, expiración/takeover, fencing y fallo de almacenamiento.
4. `rawSourceRecoveryAdmin.web.js` expone reproceso manual solo a `Permissions.Admin`, con lote máximo 25. Comprueba el gate `EXTERNAL_INTEGRATION_READ_ONLY` antes de acceder al outbox o al lock.
Salida: exclusión mutua, takeover y fencing validados en tests offline y CI final verde; no acredita CAS real ni persistencia Wix Runtime.

### Hito 4 — Automatización controlada
1. Añadir cron apagado por feature gate, no por mera presencia del job.
2. Lock obligatorio, lote acotado, trazabilidad y alertas.
3. Pruebas de configuración, gate cerrado y ejecución simulada.
Salida: job implementado, pero externo aún cerrado.

### Hito 5 — Validación administrativa y Runtime
1. Verificar Sites.Selected, ACL efectiva y destino canónico.
2. Leer esquema/permisos reales de RawSourceOutbox.
3. Inventariar Power Automate y conexiones existentes.
4. Solicitar aprobación explícita para round-trip sintético aislado.
Salida: evidencia Runtime y decisión GO/NO-GO separada.

## Restricciones no negociables

- No cambiar `EXTERNAL_INTEGRATION_READ_ONLY=true`.
- No cambiar `RAW_SOURCE_CAPTURE_MODE="disabled"`.
- No escribir en SharePoint, CMS o Power Automate.
- No modificar `RawSourceOutbox` con update/patch; solo inserts de eventos/recibos separados.
- No crear una novena raíz SharePoint; cuarentena permanece dentro de RAW canónico.
- No tocar el núcleo oficial AEAT (`src/backend/aeat*.js`, `services/aeat_validator/`).
- No activar cron hasta cerrar los hitos 2 y 3.
- No declarar CI, Runtime ni permisos como verificados sin evidencia directa.

## Evidencia CI observada

- PR #1352, SHA `3ca4df627be605b09760391d3cc6a2b2a9058793`.
- Secret scanning run 7440: SUCCESS.
- Backend offline quality gates run 8187: FAILURE en Layer 2.
- Fallos: `sharePointGraph.offline.integration.test.mjs`, 3 casos; el read-back de C3 había quedado conectado accidentalmente al helper RAW y devolvía `C3_GRAPH_READBACK_FAILED`.
- Corregido en `e74ab8f3e121116a91b13918d09a14dd002a9848`: C3 vuelve a usar su transporte previo y RAW usa `rawGraphFetch` para read-back.
- El SHA corregido aún debe pasar CI; no atribuir PASS al commit anterior.

\n\n## Implementación Hito 3 — 2026-12-14\n\n- `src/backend/exports/rawSourceRecoveryLock.js`: lock global con claim CAS existente y fencing por versión/owner. No añade campos ni enums CMS, no cambia el esquema ControlOperativo y no usa `ownerToken` retirado.\n- `src/backend/exports/rawSourceRecoveryAdmin.web.js`: WebMethod Admin para recuperación manual acotada; devuelve `BLOCKED` inmediatamente mientras el gate externo siga cerrado.\n- `src/backend/tests/rawSourceRecoveryLock.test.mjs`: pruebas de exclusión mutua, takeover por lease, fencing del owner anterior y fallo de almacenamiento. Incluida en Layer 2.\n- No se activa cron ni se ejecutan escrituras Runtime. CI final SHA `2825ad5a7f1517c6ca8b7bd410c59e4f00e9b1d1`: Backend quality gates run 8197 SUCCESS (Layer 1, Layer 2, suite offline completa, P0, Wix SDK checks y ESLint); Documentation quality run 971 SUCCESS; Secret scanning run 7450 SUCCESS. EXT-15/16 quedan DONE offline; Runtime físico sigue sin comprobar.\n
- Endurecimiento adicional: renovación del lease por CAS owner+version antes de cada evento. Si se pierde el fencing token, la recuperación detiene nuevas entregas; la liberación del worker obsoleto no puede modificar el claim tomado por otro worker. CI de este endurecimiento pendiente.

## Verificación Wix CMS de solo lectura — 2026-12-14

- Cuenta Wix conectada: sitio Marian Madrid Peluquería y Estética, site ID 188bed94-177c-4bc9-a9f0-35080d874f3e.
- RawSourceOutbox leído mediante Data Collections API: colección nativa, revision 19, 35 campos incluyendo campos de sistema; serialized está configurado como encrypted=true e immutable=true. Los campos de negocio están declarados inmutables.
- Permisos efectivos consultados por Data Permissions API: itemRead, itemInsert, itemUpdate e itemRemove = PRIVILEGED. No se modificaron.
- Query de solo lectura con consistentRead=true: 0 elementos en la colección en el momento de la consulta. No hay evidencia de registros reales de captura o recuperación.
- No se hicieron inserts, updates, deletes, cambios de esquema, cambios de permisos ni escrituras Graph. Esta comprobación acredita el esquema y la configuración de permisos leídos en Wix, no el funcionamiento de escrituras CMS, CAS real, Graph ni un round-trip.
- Hito 2 está implementado y validado en offline CI: eventos append-only de intento/resultado incierto/fallo y cuarentena. Hito 4 sigue pendiente: automatización desactivada. No activar cron.

## Hito 2 — implementación append-only (2026-12-14; CI validado)

- El adaptador añade appendRecoveryEvent: evento determinista por evento original, recoveryRunId y fase; QUARANTINED usa clave estable para que el mismo evento no se duplique entre ejecuciones.
- Se registran ATTEMPT_STARTED antes de Graph; DELIVERY_VERIFIED antes del recibo; DELIVERY_FAILED o DELIVERY_UNCERTAIN según el error; RECEIPT_UNCONFIRMED cuando el transporte se verificó pero no se confirmó el recibo.
- Los eventos guardan solo metadatos técnicos mínimos (eventKey/checksum/run/phase/errorCode). No copian rawPayload. El campo serialized de Wix está cifrado e inmutable según lectura viva revision 19.
- Si no se puede insertar ATTEMPT_STARTED, se bloquea el contacto con Graph. Si no se puede registrar un resultado, la reserva original queda pendiente para reconciliación.
- Cuarentena solo para reservas sintéticas direccionables; el evento QUARANTINED es inmutable y hace que listPending omita la reserva original sin actualizarla.
- Añadidas pruebas offline de idempotencia del evento, no exposición de payload, secuencia de intento/resultado, fallo de auditoría, outcome incierto y exclusión de cuarentena. CI SHA 1ff54baaa5b39a027e42bb41b9a771a498596b61: Backend run 8227 SUCCESS (Layer 1, Layer 2, suite offline completa, P0, SDK checks y ESLint); Documentation run 1001 SUCCESS; Secret scanning run 7480 SUCCESS. npm audit SKIPPED por configuración del workflow.
- No se ha ejecutado ningún insert real en Wix ni operación Graph; los gates permanecen cerrados.

## Hito 2 — verificación CI final

- SHA de código append-only: `1ff54baaa5b39a027e42bb41b9a771a498596b61`.
- Backend offline quality gates run 8227 SUCCESS: Layer 1, Layer 2, suite offline completa, P0, Wix Cart/Transactions/TPV SDK y ESLint SUCCESS.
- Documentation quality run 1001 SUCCESS; Markdown local links SUCCESS.
- Secret scanning run 7480 SUCCESS.
- npm audit y upload del informe SKIPPED por configuración del workflow; no se declara audit PASS.
- La primera ejecución del Hito 2 (run 8223) detectó un fixture de cuarentena incompleto; se corrigió añadiendo identidad de evento/dominio/fecha. El run 8224 validó el SHA de corrección y el run 8227 validó el endurecimiento de idempotencia de cuarentena entre run IDs. No se oculta el fallo intermedio.
- Fix adicional de refresh Graph para todas las peticiones RAW fusionado en PR #1353; CI de esa PR: Backend run 8236 SUCCESS y Secret scanning run 7489 SUCCESS.
- Runtime CMS/Graph, CAS físico, ACL Graph, automatización y round-trip siguen sin validarse.

## Verificación SharePoint canónica de solo lectura — 2026-12-14

- El sitio `MarianMadridCumplimiento` y la biblioteca `MarianMadrid_RegistroFiscal` se resolvieron por Microsoft Graph. Site ID y Drive ID coinciden exactamente con las constantes canónicas de `sharePointGraph.js`.
- La ruta `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` existe y contiene ocho carpetas de dominio (01_Reservas a 08_Documentos). Las ocho estaban vacías al consultarlas.
- No existe `_QA_SINTETICO` bajo la raíz RAW; `02_Pedidos` está vacía. La implementación actual exige carpetas preexistentes y fallará de forma cerrada hasta provisionamiento autorizado de `_QA_SINTETICO` y year/month.
- ACL leída con identidad ADMIN: grupo Propietarios=owner, Integrantes=read, service identity MarianMadridCumplimiento=owner. La lectura no prueba app roles Graph/Sites.Selected.
- No se hicieron escrituras, uploads, cambios ACL ni creación de carpetas. Gate externo intacto. Informe: `audits/2026-12-14-SHAREPOINT-RAW-TARGET-READONLY-VERIFICATION.md`.

## Reconciliación de ACL y provisionamiento SharePoint — 2026-12-14

- La lectura anterior con identidad Primary enumeraba seis raíces; la lectura ADMIN posterior enumera las ocho. Las consultas directas confirman 05 y 07 existentes y restringidas: Primary recibe 404 y ADMIN puede listarlas. No se trata de raíces ausentes.
- ACL ADMIN: 05/07 muestran Propietarios=owner y service identity=owner, sin grupo Integrantes en la respuesta; 08 RAW muestra Propietarios=owner, Integrantes=read y service identity=owner.
- El writer RAW transforma una ruta canónica 08/01/... en 08/_QA_SINTETICO/01/... según syntheticQaPath. Se consultó ese destino exacto y los QA roots de 05/06/07/08: no existen actualmente. La estructura dinámica year/month tampoco está provisionada.
- Esta lectura actualiza el estado de provisionamiento: la existencia de las ocho raíces oficiales sí está confirmada; el subárbol QA y las rutas temporales siguen ausentes. No crear carpetas bajo el gate read-only.
- Informe actualizado: audits/2026-12-14-SHAREPOINT-RAW-TARGET-READONLY-VERIFICATION.md.

## PR #1353 — refresh 401 en todas las peticiones RAW (2026-12-14)

- El requester RAW inyectable se usa en enumeración de drives, root, resolución de todos los segmentos, lectura del elemento existente al reconciliar 409/412, PUT y read-back.
- Todas las peticiones RAW pasan por la misma política retry/refresh 401/429/5xx; C3 mantiene el requester existente.
- PR #1353 fusionada en `main` como `a894cacb157caaa4772e87a8d9f78f7a13115fd5` tras Backend quality gates run 8236 SUCCESS y Secret scanning run 7489 SUCCESS.
- No acredita token/Graph Runtime real; no se ejecutaron escrituras ni se abrió el gate.
