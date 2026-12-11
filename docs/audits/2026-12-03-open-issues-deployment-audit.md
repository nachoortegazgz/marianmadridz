# Auditoría individual de las 22 issues abiertas — 2026-12-03

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama/HEAD auditado:** `main` / `34053155d35466bcc535d7d3ce08b436b8693381`  
**Inventario:** 22 issues abiertas; 0 PR abiertas en la consulta realizada.  
**Alcance:** lectura de issue bodies, historial/comentarios disponibles, PR referenciadas, código puntual de main y workflows CI. No se cerró, editó, etiquetó ni cambió prioridad de ninguna issue.

## Criterio de clasificación

- **Corregida en código / pendiente Runtime:** evidencia de implementación integrada, pero criterio de aceptación exige Wix Runtime.
- **Parcial:** existe parte de la implementación o documentación; quedan requisitos funcionales o de aceptación.
- **Pendiente:** el problema descrito no se acredita resuelto en main.
- **Bloqueada por decisión/dato externo:** requiere información del titular, gestoría, Wix o proveedor.

Las prioridades que aparecen a continuación son las registradas en el contenido de cada issue o una indicación de bloqueo operativo. No se modificaron las etiquetas ni prioridades reales de GitHub.

## Matriz individual

| Issue | Estado auditado en main | Evidencia y riesgo | Acción siguiente |
|---|---|---|---|
| [#523](https://github.com/nachoortegazgz/marianmadridz/issues/523) — CitasF2 y cancelaciones Bookings | **Parcial: reconciliación de proyección presente; Runtime y recuperación financiera pendientes** | `src/backend/crons.js` contiene lectura de bookings nativos CANCELED y contadores `canceledNativeRead` / `canceledProjectionReconciled`. La issue mantiene compensaciones de reservas pagadas y ausencia histórica de markers. PR #753 y #754 constan cerradas sin merge; no atribuirles la integración. | Ejecutar reconciliación en QA controlado y read-back por bookingId; resolver pagos/compensaciones por #416 sin reinyectar eventos ni alterar Bookings nativo. |
| [#435](https://github.com/nachoortegazgz/marianmadridz/issues/435) — entorno QA y E2E TPV | **Parcial: entorno autorizado; aceptación Runtime pendiente** | El propietario confirma que el sitio actual es el QA único, que el inventario y las cantidades de caja son ficticios y que se autorizan pruebas funcionales realistas con escrituras/lecturas. LIVE es el almacén CMS del sitio QA; SANDBOX vacío no lo convierte en producción ni bloquea el test. La selección de data plane de una invocación Preview sigue siendo un dato técnico a registrar, no una condición genérica para impedir QA en el sitio designado. | Ejecutar flujos sintéticos por WebMethods canónicos, con SHA, identidad/rol, `testRunId`, before/after y read-back. Verificar permisos/locks/idempotencia. No escribir directamente por CMS REST ni activar efectos externos reales. |
| [#442](https://github.com/nachoortegazgz/marianmadridz/issues/442) — auditoría permanente del backlog | **Parcial: inventario inicial documentado en esta auditoría; rutina aún no formalizada en issue** | La issue exige las 22 issues, PRs, dependencias, prioridades, criterios y evidencia. Se generó esta matriz documental, pero no se ha comentado ni actualizado la issue y no se cambia su estado. | En una intervención posterior, aportar comentario con enlace a este informe y acordar cadencia; mantener abierta hasta aceptar su criterio completo. |
| [#416](https://github.com/nachoortegazgz/marianmadridz/issues/416) — compensaciones fiscales y singleton de caja | **Pendiente P0** | Tres registros `FISCAL_LEDGER/PENDING_RECOVERY` documentados; falta correlación definitiva de eventos/ledgers fuente. `CajaActual` presenta histórico de estados/valores que no se deben corregir creando movimientos artificiales. | Reconciliar cada compensación por traceId, orderId, paymentId/bookingId y ledger origen; mantener writers fiscales cerrados y caja no operativa hasta evidencia. |
| [#525](https://github.com/nachoortegazgz/marianmadridz/issues/525) — serialización/CAS de CajaActual | **Corregida en código; pendiente concurrencia Runtime** | PR #528 integrada en main, merge commit `7461dd5998c87379680128117194b0cb40dc6c79`; el contrato implementa lock fiscal común. La issue exige demostrar dos writers concurrentes y recuperación real. | Probar en entorno QA aislado dos writers, retry, timeout, lock expiry, read-back y ausencia de lost update. No reimplementar sin fallo reproducible. |
| [#520](https://github.com/nachoortegazgz/marianmadridz/issues/520) — automatizaciones Wix | **Parcial / bloqueo previo a E2E con triggers externos** | Historial: 8 ACTIVE inicialmente; la automatización APPLICATION “Configuración de control laboral” fue desactivada y read-back INACTIVE. Siete PREINSTALLED siguen ACTIVE con `disableStatusChange=true`. No hay prueba de historial/efectos de ejecución ni vía soportada para desactivarlas. | Inventariar trigger/acción/destinatarios e historial. Ejecutar solo casos que no disparen efectos externos; no eludir bloqueos nativos ni desinstalar apps para neutralizarlas. |
| [#261](https://github.com/nachoortegazgz/marianmadridz/issues/261) — permisos de ledgers | **Pendiente de validación/configuración efectiva** | Evidencia issue: `CMS_EDITOR` tenía permisos de insert/update/remove en colecciones sensibles; hooks append-only cubren update/remove, pero no demuestran bloqueo de inserción manual. | Verificar permisos efectivos por identidad en QA; impedir inserciones CMS no autorizadas y probar que writers backend autorizados siguen operativos. No cambiar permisos LIVE sin plan y read-back. |
| [#290](https://github.com/nachoortegazgz/marianmadridz/issues/290) — claims atómicos de webhooks | **Corregida en código; pendiente Runtime** | PR #289 integrada (merge commit `4efa85021bef253eb522e2290da6c18a8a59e485`). Claim determinista, estados, lease, CAS/fencing y markers separados; los tests offline cubren concurrencia. No garantiza exactly-once de efectos externos ante todo crash. | Validar en QA operación CMS condicional, claims concurrentes, lease expirado, stale owner y recuperación; probar idempotencia de cada efecto de dominio. |
| [#434](https://github.com/nachoortegazgz/marianmadridz/issues/434) — informe predespliegue y NO-GO | **Parcial: baseline histórica; requiere reconciliación con main y este plan** | El cuerpo contiene baseline del 19/11 y tareas B1–C16; varias cifras/configuraciones son snapshots históricos y no deben considerarse estado actual. | Mantener como issue maestra del release; contrastar cada hallazgo con estado actual, enlazar issues específicas y evitar duplicar criterios. |
| [#188](https://github.com/nachoortegazgz/marianmadridz/issues/188) — área privada de cliente | **Parcial: handlers/guards integrados; E2E autenticado pendiente** | Código de reservas y handler de reprogramación existen; pedidos observados carecían de `buyerInfo.memberId` y no se acreditó su aparición en Mis pedidos. El archivo Velo de Mis reservas fue descrito como stub y la página puede ser nativa Wix. | Probar con miembros QA: ownership, Mis reservas, Mis pedidos, reservas duales, cancelar/reprogramar y read-back. |
| [#211](https://github.com/nachoortegazgz/marianmadridz/issues/211) — campaña E2E Bookings/Payments | **Pendiente** | Los fixtures offline no ejecutan transacción de proveedor ni webhook Runtime. La propia issue prohíbe cargos reales, tarjetas reales, correos/SMS a clientes y ledger fiscal de prueba en CMS publicado. | Confirmar modo sandbox oficial del proveedor y destino aislado de comunicaciones; ejecutar matriz E2E sin transacciones ni comunicaciones reales. |
| [#209](https://github.com/nachoortegazgz/marianmadridz/issues/209) — SIF/VERI*FACTU | **Pendiente P0 fiscal** | Tests y documentación no acreditan conformidad. Faltan decisiones de emisor/SIF, vectores oficiales, XML, firma/certificado, remisión/respuesta, recovery y validación profesional. También existe cuestión fiscal de anticipos Bookings. | Completar mapa legal y técnico con AEAT/asesoría; no activar remisión, QR/leyenda de conformidad ni writer productivo hasta aceptación formal. |
| [#415](https://github.com/nachoortegazgz/marianmadridz/issues/415) — MapaStaff/DatosFiscales | **Pendiente P0 fiscal** | Evidencia de issue: colección `DatosFiscales` ausente en CMS; `MapaStaff` consolidada con recordType; consumidores de código aún referenciaban la colección ausente; no existe `CONFIG_SISTEMA`. | Aprobar modelo canónico, inventariar consumidores, migrar código mínimo y validar read-back sin inventar identidad fiscal ni crear datos placeholder. |
| [#521](https://github.com/nachoortegazgz/marianmadridz/issues/521) — accesibilidad Wix | **Pendiente / herramienta no concluyente** | Los scans documentados fallaron en las 121 páginas (0 procesadas); un scan individual por pageId también falló. Cero findings no significa cero problemas. | Diagnosticar elegibilidad/soporte con Wix y ejecutar revisión manual/alternativa de páginas críticas. |
| [#441](https://github.com/nachoortegazgz/marianmadridz/issues/441) — guard de webhook POS | **Corregida en código; Runtime e histórico pendientes** | PR #445 integrada, merge commit `6e34ba0e501e6b11fbc17921b10c9cf231d6b82a`. Canal POS/no verificable se desvía de writers online. No resuelve compensaciones históricas que pertenecen a #416. | E2E POS PAID/REFUNDED y WEB PAID/REFUNDED en QA; confirmar alerta/revisión, no escritura fiscal POS y replay idempotente. |
| [#159](https://github.com/nachoortegazgz/marianmadridz/issues/159) — token anónimo idempotente | **Corregida en código; concurrencia Wix pendiente** | PR #178 y pruebas offline documentadas; reutilización del token anónimo validado, TTL y límite de intentos. Falta prueba Runtime de consumo concurrente y auditoría de consumidores no versionados. | Validar concurrencia/consumo en QA y revisar HTML/consumidores externos. |
| [#164](https://github.com/nachoortegazgz/marianmadridz/issues/164) — bridge calendario | **Corregida en código; Runtime pendiente** | El cuerpo registra validación `event.source === window.parent`, allowlist y ausencia de wildcard. El contrato offline pasó; falta navegador Wix/Preview con iframe real. | Probar mensajes legítimos, origen no confiable, iframe hermano y payload inválido; no relajar allowlist. |
| [#291](https://github.com/nachoortegazgz/marianmadridz/issues/291) — controlType antes de removeById | **Corregida en código; Runtime pendiente** | PR #289 integrada; strong read y bulkRemove condicionado por controlType, con tests de cambio concurrente. | Verificar en QA semántica real de bulkRemove condicional y confirmar que ledgers/WEBHOOK_EVENT quedan fuera de allowlist. |
| [#162](https://github.com/nachoortegazgz/marianmadridz/issues/162) — reprogramación dual recuperable | **Parcial: journal/locks integrados; reconciliación Runtime pendiente** | PR #175/#176/#180 descritas como integradas; lock CAS/fencing y journal determinista. La propia issue indica que no existe reconciliación Runtime completa del journal contra Bookings Reader V2 y que `operationId` requiere auditoría de consumidores. | Probar F1/F2, interrupción entre fases, expiración/reclamación, CAS y reconciliación solo cuando ambas fases estén inequívocamente en destino. |
| [#237](https://github.com/nachoortegazgz/marianmadridz/issues/237) — retirar inventario personalizado | **Pendiente de implementación/decisión final de retirada** | La issue identifica consumidores en eventos, panel y `inventario.web.js`; retirar sin inventario completo podría romper reservas/restock o dejar webhooks fallando. | Buscar consumidores estáticos/dinámicos; delegar stock a Wix Stores con tests de eventos y conservar históricos. No borrar colecciones. |
| [#223](https://github.com/nachoortegazgz/marianmadridz/issues/223) — snapshot antes de envío gestoría | **Pendiente P1** | El cuerpo identifica CSV generado en memoria y envío Resend sin snapshot persistido; identidad mensual/trimestral puede colisionar. | Persistir snapshot inmutable antes del envío; enviar solo desde snapshot; probar idempotencia y fallos sin correos reales en QA. |
| [#173](https://github.com/nachoortegazgz/marianmadridz/issues/173) — pipeline SharePoint | **Pendiente P2 / integración no acreditada** | Dossier histórico describe pipeline, pero issue no encuentra implementación versionada suficiente bajo `src/`; no se han probado conectores, permisos, destinos ni checksum. | Inventariar jobs/código y verificar SharePoint/Power Automate con tenant QA; no afirmar automatización sin read-back y evidencia. |

## Hallazgos cruzados y correcciones documentales

1. **Conteo de automatizaciones:** #520 documenta ocho ACTIVE iniciales; una automatización APPLICATION se desactivó con read-back, siete PREINSTALLED siguen ACTIVE con cambio de estado bloqueado por Wix. No describirlas como ocho activas actualmente.
2. **PR #753 y #754:** GitHub devuelve ambas cerradas sin merge. No son evidencia de integración. El código actual de `src/backend/crons.js` sí contiene reconciliación de cancelaciones nativas a proyección; la recuperación financiera de pagos cancelados sigue separada y pendiente.
3. **PR #528:** integrada; #525 no necesita reimplementar el lock. Su aceptación pendiente es Runtime/concurrencia.
4. **PR #445:** integrada; #441 queda como Runtime E2E e histórico.
5. **PR #289:** integrada; cubre claims de webhook y `removeById`; #290/#291 permanecen abiertas por Runtime.
6. **TPV-31:** exportación paginada conectada en main y CI offline; no repetirla como implementación pendiente.
7. **TPV-3:** el estado anterior del checklist estaba desactualizado frente al avance de ventas pendientes. Mantener el foco en read-back y aceptación Runtime, no reabrir como tarea de código sin reproducir defecto.
8. **Autorización QA del propietario (03/12/2026):** permite realizar pruebas controladas; no acredita Sandbox ni autoriza cobros reales, remisiones AEAT, comunicaciones a clientes o modificación de ledgers históricos. La issue #211 y las invariantes financieras siguen siendo aplicables.
9. **Gobernanza:** la consulta de GitHub devolvió 0 PR abiertas y 22 issues abiertas. La rama `main` aparece sin protección en la consulta anterior; se recomienda configurar checks/review antes de releases, pero no se cambió configuración.

## Evidencia CI del SHA auditado

- HEAD: `34053155d35466bcc535d7d3ce08b436b8693381`.
- Backend offline quality gates: SUCCESS, run [47042372723](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47042372723).
- Secret scanning: SUCCESS, run [47042372666](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47042372666).
- Resultado reportado por el workflow: 107 suites / 967 PASS / 0 FAIL.
- Este resultado no es ejecución Wix Runtime.

## Restricciones de esta auditoría

- Ninguna issue se cerró, editó, etiquetó ni repriorizó.
- No se ejecutaron writers Wix, reservas, pagos, refunds, cierres, remisiones fiscales ni cambios de stock en esta intervención.
- No se declara Sandbox acreditado.
- No se declara GO de producción.

## Revalidación GitHub y código — 2026-12-03 21:15 UTC

La matriz anterior refleja el baseline `34053155d35466bcc535d7d3ce08b436b8693381`. Se revalidó el backlog tras actualizarse `main`:

- **HEAD actual:** `4a72c2cc5293376d0bd761de656ff5bfea18c07d`; PR #898–#902 fusionadas.
- **CI del SHA actual:** Backend offline quality gates SUCCESS ([run 47203703742](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47203703742)); Secret scanning SUCCESS ([run 47203703557](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47203703557)).
- **Inventario:** 22 issues abiertas, 0 PR abiertas. No se cerró ninguna; las que tienen código corregido aún requieren aceptación Runtime, conciliación o evidencia externa. #791 ya estaba cerrada.
- Se añadió el resultado de revisión en [#442](https://github.com/nachoortegazgz/marianmadridz/issues/442).
- Se actualizó [#173](https://github.com/nachoortegazgz/marianmadridz/issues/173): la afirmación de que no existe implementación en `src/` está supersedida. `exportService.web.js`, `sharePointGraph.js` e `integrationOutbox.js` están presentes; la configuración de tenant, permisos, entrega efectiva y read-back en SharePoint/Power Automate siguen pendientes de acreditación. No se invocó Microsoft Graph.
- Las correcciones rápidas #898–#902 están integradas. Esto no sustituye los gates Runtime asociados a #291, #164, #159, #525, #290, #441 y #237.
- Wix CLI publicó el SHA `4a72c2cc`, con advertencia de cambios de diseño más recientes en Editor. La publicación no acredita sincronización del widget en Editor ni Runtime.

Esta revalidación actualiza el estado de #173 y #442; no cambia el criterio de cierre de las demás issues ni autoriza cerrar por el mero hecho de que una corrección de código esté fusionada.


## Addendum de evidencia Wix — 2026-12-03

La revalidación autenticada de solo lectura está desarrollada en [Auditoría Wix Runtime de solo lectura](2026-12-03-wix-readonly-qa-baseline.md). Esta evidencia posterior actualiza los estados descritos en la matriz inicial:

- **#435 — QA:** el sitio está Published y no se ha demostrado Sandbox. Hay 13 registros TPV_TEST_RUN (9 OPEN, 3 COMPLETED, 1 READY); solo uno tiene testRunId y ninguno contiene SHA, fixture o entorno. No se encontró TpvSandboxIdentities entre las 42 colecciones.
- **#416 — compensaciones:** existen tres FISCAL_LEDGER/PENDING_RECOVERY con attempts=0. Los pedidos #10032 y #10033 son POS; uno está PAID y el otro FULLY_REFUNDED. Los payloads históricos declaran ONLINE/WIX_PAYMENTS y carecen de sourceChannelType=WEB. No son aptos para replay automático; #10032 está marcado MANUAL/UNSUPPORTED_ORDER_COMPOSITION.
- **#523 — reservas:** 17 CitasF2 se correlacionan con 17 Bookings nativos; seis proyecciones no reflejan CANCELED (cinco CONFIRMED y una PENDING). Dos están pagadas y cuatro no pagadas. Todos los serviceId coinciden.
- **#520 — automatizaciones:** Query Automations devuelve 160 registros API-visibles: ocho ACTIVE y 152 INACTIVE. Get Automation confirmó las ocho activas como PREINSTALLED. No se dispararon triggers ni se comprobó historial.
- **#261 — permisos:** las diez colecciones financieras/operativas revisadas devuelven PRIVILEGED para insert/update/remove. HistoricoCierresZ permite CMS_EDITOR solo para lectura. Falta la prueba real con identidad CMS_EDITOR.
- **#415 — modelo fiscal/identidad:** el código activo no declara DATOS_FISCALES/DatosFiscales; la colección física no existe. MapaStaff contiene GESTORIA=1, TERCERO=1 y STAFF=3, pero no CONFIG_SISTEMA_FISCAL. Su esquema carece de nifEmisor, issuerLegalName, taxAddress y fiscalAddress. Dos de los tres STAFF tienen identityStatus=N/A.
- **TPV:** CajaActual=0 y MovimientosCaja=0. HistoricoCierresZ contiene un Z_SIMULATED y LibroAsientosContablesDetalle tres registros SIMULATED_ONLY.

Esta lectura no cierra ni modifica ninguna issue. No se ejecutaron writers, cron jobs, pagos, reservas, triggers, cierres ni remisiones fiscales. Los estados de la matriz inicial deben leerse junto con esta actualización, que prevalece para los datos consultados el 03/12/2026.


## Corrección de clasificación QA — 2026-12-03

La auditoría inicial de #435 interpretó Published como indicio de que el sitio debía tratarse como producción y concluyó que faltaba un tenant QA separado. Esa interpretación queda corregida: la SSOT `docs/archive/2026-11/qa/QA-ENVIRONMENT-SSOT.md` y la directriz expresa del propietario identifican el Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e` como el **QA único y oficial del proyecto**, sin actividad comercial real y con datos sintéticos. No se requiere segundo sitio. Published es solo el estado de publicación de Wix y no altera la clasificación funcional QA.

Nueva lectura oficial de Site Data Usage (consistentRead=true, 03-12-2026): 13 colecciones nativas, CMS LIVE 268 elementos / 328.444 bytes, CMS SANDBOX 0 elementos / 0 bytes. LIVE se refiere al almacén de datos del propio sitio QA, no a producción comercial. El recuento no prueba dónde aterriza cada invocación Preview ni el estado del selector Sandbox.

Por tanto, #435 no debe bloquearse por ausencia de un segundo sitio. Se mantiene abierta por aceptación Runtime: SHA sincronizado, autenticación/roles, fixtures/testRunId, prueba de escritores en el QA designado y read-back. Antes de probar Wix Apps deben verificarse automatizaciones, comunicaciones y pagos externos. La SSOT declara pasarela desconectada y comunicaciones desactivadas, pero el inventario actual todavía muestra ocho automatizaciones PREINSTALLED ACTIVE; no se han disparado ni inspeccionado sus historiales.

No se modificó ninguna issue de GitHub ni se ejecutaron writers Wix.


## Addendum de directriz del propietario — QA operativo 2026-12-03

El sitio `www.marianmadrid.es` es el QA único del proyecto. El inventario y las cantidades de caja son ficticios y están disponibles para pruebas realistas de agenda, CMS, inventario, TPV, movimientos, conteos y cierres. La autorización incluye escrituras en las colecciones LIVE del sitio QA mediante los writers canónicos; no implica que LIVE sea actividad comercial real.

La separación CMS LIVE/SANDBOX no debe confundirse con la clasificación funcional QA/producción. El contador SANDBOX=0 no bloquea la prueba en el sitio designado. Registrar SHA, identidad, `testRunId`, `traceId`, IDs de fixture y read-back. Se mantienen protegidos los cargos bancarios reales, comunicaciones externas, triggers de automatización que notifiquen, remisiones AEAT, firma fiscal productiva y hardware. Los snapshots históricos anteriores se conservan como evidencia del estado de sus respectivas fechas y no describen la autorización operativa actual.
