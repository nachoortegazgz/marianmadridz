# Subsistema AEAT aislado — arquitectura objetivo, controles y aceptación

**Fecha de corte:** 2026-12-31  
**Baseline:** `main@c7567cf3c4894fe4953227e47ad9bcb479680431`  
**Estado de salida:** arquitectura documentada; NO-GO para producción, writers y remisión real.  
**Ámbito:** diseño técnico y gates de aceptación. No habilita cambios de configuración, despliegues ni operaciones fiscales.

## 1. Decisión arquitectónica

AEAT/VERI*FACTU se mantiene como subsistema fiscal segregado del TPV, reservas, pagos, caja, CRM y contabilidad de gestión. El TPV es autoridad del hecho comercial; el snapshot fiscal es una proyección inmutable de los datos autorizados; el ledger fiscal es autoridad de la secuencia fiscal; la respuesta AEAT es autoridad del estado de recepción/validación comunicado por la sede.

La separación es lógica, de permisos, de datos y de despliegue. Compartir repositorio o tenant no constituye por sí solo aislamiento operativo.

### Invariantes

1. Ningún frontend, HTML embebido o navegador llama directamente a AEAT, al gateway ni a writers fiscales.
2. El TPV no espera a AEAT para completar una operación comercial ya confirmada. La emisión fiscal se desacopla mediante outbox/estado pendiente, sin perder el vínculo con el hecho comercial.
3. AEAT nunca modifica pedidos, reservas, pagos, movimientos de caja ni cierres Z.
4. Los registros fiscales emitidos son append-only. Rectificaciones/anulaciones generan registros nuevos vinculados; no se actualiza ni elimina el original.
5. Cada obligado tributario, emisor, instalación, serie y entorno tiene namespace y configuración separados. No se mezclan TEST y PROD ni emisores.
6. Las claves/certificados, credenciales y secretos residen únicamente en el gestor de secretos/KMS/HSM autorizado; nunca en Wix CMS, frontend, Git, fixtures o logs.
7. Las evidencias y exportaciones externas son copias minimizadas, no autoridad de numeración, firma o remisión.
8. Una indisponibilidad, timeout o respuesta ambigua de AEAT deja el registro en estado pendiente/reconciliación; nunca se interpreta como aceptación.
9. Reintentos idempotentes usan clave estable de operación y huella de payload. No generan numeración ni registro duplicado.
10. No se permite modo degradado que emita facturas fiscales sin completar las garantías obligatorias de la modalidad seleccionada.

## 2. Fronteras y responsabilidades

| Componente | Responsabilidad | Prohibiciones |
|---|---|---|
| Wix Apps / TPV | Hecho comercial y referencias nativas (Orders, Bookings, Payments) | No genera ni altera ledger fiscal |
| Adaptador fiscal backend | Resuelve datos de servidor, valida origen y crea snapshot | No acepta importes/IVA/identidad del emisor del navegador |
| `aeatFiscalSnapshot.js` | Contrato fiscal puro e inmutable | No lee CMS, no numera, no firma, no remite |
| `aeatFiscalLedger.js` | Secuencia y persistencia append-only | No reescribe históricos ni comparte secuencia con caja |
| `aeatRecordBuilder.js` / `aeatHash.js` | Construcción y huella conforme a especificación | No sustituye la validación oficial ni modifica hashes previos |
| `services/aeat_validator` | Validación offline XML/XSD/QR y controles anti-XXE | Sin acceso a secretos, CMS, red ni producción |
| `services/aeat_gateway` | Autorización, cola, transporte, respuesta y reconciliación | No accede a APIs comerciales ni acepta órdenes de navegador |
| SharePoint/M365 | Custodia documental minimizada y exportaciones | No es ledger, firmador, numerador ni gateway |

## 3. Topología de seguridad

- **Plano de negocio:** Wix backend y colecciones de negocio con ACL nativa; la UI no es frontera de autorización.
- **Plano fiscal:** servicios independientes `aeat_validator` y `aeat_gateway`, con identidad de servicio dedicada, secretos independientes, red saliente limitada a endpoints oficiales y controles de egreso.
- **Plano de datos:** separación por tenant/emisor/instalación/entorno; cifrado en tránsito y reposo; minimización de PII; retención conforme a política fiscal y privacidad.
- **Plano de control:** feature flags fail-closed; configuración validada; despliegue versionado; auditoría de cambios; doble control para activar producción.
- **Plano de evidencia:** respuesta íntegra AEAT, identificador de petición, timestamps, estado por registro, huellas, versión de esquema y correlación; secretos y datos personales no necesarios se redactan.

El gateway solo recibe un contrato fiscal validado y autenticado desde backend. La identidad técnica que invoca el gateway no se deriva de datos del cliente. El gateway aplica allowlist de operaciones, límite de lote, timeout, circuit breaker, rate limit, idempotencia y protección contra replay.

## 4. Flujo fiscal y estados

1. Confirmación comercial en Wix: guardar identificador nativo y estado económico.
2. Preflight backend: comprobar emisor, NIF, régimen, operación, serie, fecha, desglose fiscal y elegibilidad.
3. Construir snapshot fiscal inmutable con importes en céntimos enteros y referencias de origen.
4. Reservar secuencia/registro fiscal con lock transaccional e idempotencia.
5. Generar XML/registro y huella; validar con bundle XSD fijado y checks semánticos.
6. En modalidad VERI*FACTU, encolar remisión inmediata y enviar mediante gateway aislado.
7. Persistir respuesta global y respuesta individual, incluyendo aceptado con errores, rechazo y códigos de validación.
8. Ejecutar reconciliación/read-back cuando la respuesta sea ambigua o el transporte falle.
9. Exponer al TPV solo estado fiscal y referencia; nunca permitir que esa proyección modifique la operación comercial.
10. Custodiar evidencia minimizada y generar exportación auditable.

Estados mínimos: `DRAFT`, `VALIDATED`, `QUEUED`, `SENT`, `ACCEPTED`, `ACCEPTED_WITH_WARNINGS`, `REJECTED`, `RETRY_PENDING`, `RECONCILIATION_REQUIRED`, `CANCELLED_BY_NEW_RECORD`. Las transiciones son monotónicas y auditadas; el rechazo no borra el intento ni la huella.

## 5. Modalidad y normativa

La decisión de producto documentada es modalidad VERI*FACTU, condicionada a la confirmación profesional de aplicabilidad y al cierre de conformidad. La modalidad NO VERI*FACTU no se activa implícitamente: requiere una decisión separada y todas sus garantías adicionales (firma de registros, registro de eventos y conservación).

Referencias oficiales consultadas a 2026-12-31:

- Real Decreto 1007/2023, texto consolidado: https://www.boe.es/eli/es/rd/2023/12/05/1007/con
- Orden HAC/1177/2024: https://www.boe.es/buscar/act.php?id=BOE-A-2024-22138
- Real Decreto-ley 43/2026, BOE-A-2026-24701: https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-24701
- AEAT, nota de ampliación de plazo SIF: https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/nota-informativa-ampliacion-plazo-adaptacion-facturacion.html
- AEAT, modalidades de cumplimiento: https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/cuestiones-generales/modalidades-cumplimiento-obligaciones.html

**Calendario:** la información oficial AEAT consultada refleja la adaptación de los SIF antes del **6 de octubre de 2028**, tras la modificación normativa de 2026. La fecha no elimina las obligaciones presentes de integridad, conservación, accesibilidad, legibilidad, trazabilidad e inalterabilidad, ni constituye autorización para posponer el trabajo técnico. Confirmar con asesoría el ámbito subjetivo/territorial y el régimen aplicable al obligado concreto.

**Datos comunicados por el titular:** Marian Madrid opera como **autónomo persona física**, sitúa su actividad en **Aragón, España** y lleva sus libros de IVA por el **régimen ordinario**, no por SII. El titular confirma que su domicilio fiscal censal está en Zaragoza (Aragón); por tanto, el territorio de referencia es el común y la Administración tributaria de referencia es la AEAT estatal. Según los datos comunicados, entra en principio en el ámbito subjetivo del artículo 3.1.b del RD 1007/2023 cuando utiliza un SIF para expedir facturas. Aragón pertenece al territorio común: la Administración de referencia es la AEAT estatal, no BATUZ/TicketBAI ni LROE forales. Con el dato de sistema ordinario, la exclusión específica por llevanza de libros mediante SII no resulta aplicable según la información comunicada. Permanecen por verificar documentalmente la actividad y régimen concreto, operaciones, quién expide materialmente las facturas y cualquier otra exclusión legal; la confirmación verbal del domicilio queda pendiente de contraste con el modelo censal/AEAT. El lugar de los clientes o del establecimiento comercial por sí solo no determina necesariamente el régimen. Referencias: artículo 3 del RD 1007/2023 (https://www.boe.es/eli/es/rd/2023/12/05/1007/con), FAQ AEAT sobre ámbito SII/RRSIF (https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/cuestiones-generales-ambitos-aplicacion.html) y FAQ AEAT sobre obligados (https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/cuestiones-generales/quienes-estan-obligados-que-operaciones-incluyen.html).

**Factura electrónica B2B:** no confundir VERI*FACTU (registro y control del sistema de facturación) con la obligación de intercambio de factura electrónica B2B del RD 238/2026 y su calendario. Son flujos, formatos, estados, destinatarios y obligaciones diferenciados. Mantener adaptadores y matrices de cumplimiento separados.

## 6. Inventario actual observado en main

Existen ya los siguientes componentes y contratos:

- `services/aeat_gateway`: aplicación, seguridad, storage, worker y pruebas.
- `services/aeat_validator`: validación, QR, registro de esquemas y fixtures sintéticos.
- `src/backend/aeatFiscalSnapshot.js`, `aeatFiscalLedger.js`, `aeatGatewayBridge.js`, `aeatRecordBuilder.js`, `aeatHash.js`, `aeatSchemaRegistry.js`, `aeatSif.js`, `aeatSoap.js`, `aeatQr.js`, `aeatTpvEmission.js`.
- Bundle XSD/WSDL fijado en `docs/integraciones/aeat-artifacts/2026-12-08/official`.
- Workflow `.github/workflows/aeat-validator-tests.yml`.

La existencia de estos archivos y de pruebas offline no acredita despliegue del gateway, conectividad autenticada, certificado real, aceptación AEAT, aislamiento de tenant ni Runtime Wix. El estado operativo canónico continúa siendo `AEAT_TPV_FISCAL_WRITES_ENABLED=false`, entorno permitido `TEST_EXTERNAL`, sin emisión/remisión de producción.

## 7. Gates de aceptación obligatorios

| Gate | Evidencia exigida | Estado al corte |
|---|---|---|
| G0 Aplicabilidad fiscal | Autónomo persona física y sistema ordinario comunicados (no SII); confirmar domicilio fiscal censal en Aragón, actividad económica, emisor y restantes exclusiones | SII: NO (SISTEMA ORDINARIO, DECLARADO); DOMICILIO FISCAL: ZARAGOZA (ARAGÓN), DECLARADO POR EL TITULAR; TERRITORIO: COMÚN / AEAT ESTATAL; SUJECIÓN DEFINITIVA: PENDIENTE DE VALIDACIÓN DOCUMENTAL |
| G1 Aislamiento despliegue | Identidad, red, secretos, storage y tenant segregados; pruebas negativas cross-tenant | NO DEMOSTRADO |
| G2 Integridad de origen | Trazabilidad Wix nativa → snapshot; importes/IVA reconciliados | OFFLINE / Runtime pendiente |
| G3 Ledger | Append-only, secuencia, lock, concurrencia, idempotencia y recuperación | Tests de contrato; aceptación Runtime pendiente |
| G4 Especificación | Bundle oficial versionado, hashes, XSD/WSDL, QR y vectores golden | Bundle local fijado; revisión de vigencia continua |
| G5 Gateway | Autenticación/certificado en entorno de pruebas, TLS, allowlist, retry y respuestas | Transporte real no aceptado |
| G6 Seguridad | No secretos en logs, XXE/SSRF/replay, authz, rate limit y redacción | Tests offline; pentest/Runtime pendiente |
| G7 Conciliación | Envío/consulta, aceptación/rechazo, timeout ambiguo y read-back | NOT RUN |
| G8 Operación | Alertas, DLQ, runbook, backup/restore, retención y soporte | Parcial / pendiente |
| G9 Activación | Aprobación dual, configuración producción y smoke controlado autorizado | BLOQUEADO |

Ningún gate se considera PASS por una simulación mock. La aceptación requiere evidencia identificable, timestamp, entorno, versión y responsable.

## 8. Batería de pruebas aisladas

Ejecutar solo con fixtures sintéticos y gateway sin transporte externo:

- Aislamiento: usuario/tenant/emisor A no lee, escribe, consulta ni exporta B.
- Autorización: navegador, usuario no autorizado y llamada sin token no alcanzan writer ni gateway.
- Idempotencia: duplicado exacto devuelve el mismo resultado; payload distinto con la misma clave produce conflicto auditable.
- Concurrencia: dos workers no reservan la misma secuencia; caída entre reserva y envío se recupera sin duplicar.
- Integridad: modificación de snapshot, hash roto, hueco de secuencia y alteración de registro se detectan.
- XML: XSD válido/inválido, namespace erróneo, DTD, XXE, entidad externa, XML grande y estructura inesperada.
- Transporte simulado: timeout antes/después de aceptación, 429, 5xx, respuesta parcial, rechazo por registro y respuesta malformada.
- Recuperación: DLQ, retry con backoff, consulta de estado y reconciliación sin segundo envío ciego.
- Privacidad: PII mínima, logs redactados, exportación autorizada y política de retención.
- Resiliencia: caída del gateway/AEAT no bloquea TPV ni altera la venta; el estado fiscal queda pendiente y visible.
- Separación funcional: errores fiscales no producen refund, cancelación de reserva, movimiento de caja ni cambio de estado de pago.

## 9. Plan de ejecución por fases

**Fase A — contrato y aplicabilidad**
- Dato confirmado por el titular: autónomo persona física. No asumir sociedad mercantil ni configurar emisor como persona jurídica.
- Domicilio fiscal censal declarado por el titular: Zaragoza (Aragón); obtener/archivar evidencia censal para validación documental. Confirmar condición de persona física autónoma y actividad económica. El titular declara sistema ordinario/no SII, por lo que la exclusión SII del art. 3.3 RRSIF no se considera aplicable; conservar evidencia censal/tributaria y validar emisor legal, régimen, series y modalidad con asesoría.
- No desarrollar BATUZ/TicketBAI/LROE para el caso descrito salvo que cambie la competencia tributaria del obligado.
- Separar cumplimiento SIF/VERI*FACTU de factura electrónica B2B.
- Reconciliar SSOT y calendario con BOE/AEAT vigente.

**Fase B — aislamiento técnico**
- Definir deployment independiente, identidad de servicio, secretos, storage y egress.
- Formalizar contrato backend→gateway, versionado y allowlist.
- Añadir pruebas cross-tenant y de autorización negativas.

**Fase C — robustez**
- Completar outbox/DLQ, idempotencia, locks, timeout ambiguo y reconciliación.
- Probar XML contra bundle oficial y fixtures de aceptación.
- Probar continuidad comercial ante indisponibilidad fiscal.

**Fase D — aceptación controlada**
- Solo entorno oficial de pruebas, credenciales de pruebas y obligado autorizado.
- Evidencia de petición/respuesta, read-back, conciliación y trazabilidad completa.
- No usar CMS LIVE ni Wix Test Site como sandbox si no se acredita aislamiento de datos y efectos.

**Fase E — producción**
- Requiere G0–G8 PASS, revisión legal/fiscal, seguridad, backup/restore, aprobación dual y autorización expresa del propietario.
- Habilitar writer mediante cambio auditado y reversible; nunca desde UI.
- Primera remisión controlada con monitorización y plan de rollback operativo (sin borrar registros fiscales).

## 10. Criterio de cierre

Se considera completada la **documentación de arquitectura y el diseño de controles** cuando el presente dossier se integra en main y se enlaza desde el índice. La **integración fiscal operativa** solo se cierra con todos los gates demostrados en el entorno autorizado. Al 2026-12-31 permanece **NO-GO**: no se afirma certificación, remisión aceptada, conformidad total ni despliegue operativo.

## 11. Referencias internas

- `docs/integraciones/AEAT-INTEGRATION-SSOT-2026-12-08.md`
- `docs/architecture/AEAT-CANONICAL-FISCAL-SNAPSHOT.md`
- `docs/architecture/VERIFACTU-QR-IMPLEMENTATION-DOSSIER.md`
- `docs/integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md`
- `docs/STATE-NOW.md`
