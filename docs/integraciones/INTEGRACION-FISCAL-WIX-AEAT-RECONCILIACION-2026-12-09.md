# Informe de integración fiscal Wix ↔ AEAT y conciliación operativa

**Fecha:** 2026-12-09  
**Rama:** `aeat-mainline-integration-20261209`  
**Alcance:** revisión de código y contratos; corrección segura de un defecto de runtime en Capa 3; conciliación de compatibilidad Wix/TPV/CMS; sin escrituras en datos productivos.

## 1. Resultado ejecutivo

**Estado: avance de código verificado; integración fiscal AEAT end-to-end aún NO-GO.**

Se ha corregido un defecto concreto que impedía invocar de forma fiable el diagnóstico Graph app-only desde `exportService.web.js`: el método llamaba a `verifySharePointAppOnlyConnection()` pero no importaba la función. Se ha añadido el import explícito y un assertion contractual para impedir regresiones.

La inspección de la integración TPV/fiscal existente confirma que `cajas.web.js` conserva su propio ledger fiscal, hash interno, QR y ruta de firma heredada. No importa ni invoca actualmente `aeatSnapshotAdapter.js`, `aeatOutbox.js`, `aeatXml.js` ni `aeatEventXml.js`. Por ello, no se ha afirmado que el nuevo flujo AEAT ya esté conectado a los movimientos de caja.

El adaptador `aeatSnapshotAdapter.js` importa `node:crypto`. Wix documenta un backend serverless basado en Node.js, por lo que `node:crypto` no es por sí mismo prueba de incompatibilidad; aun así, no se ha verificado el módulo en el Runtime del sitio ni se ha conectado porque el ledger no contiene todavía `payloadFiscal` y aprobaciones server-side. Tampoco existe todavía una prueba de integración que mapee el esquema real de `MovimientosCaja` a los contratos de clasificación aprobada, decisión documental y secuencia/hash AEAT que exige el adaptador.

## 2. Cambios realizados en esta rama

### Código
- `src/backend/exports/exportService.web.js`
  - Importa ahora `verifySharePointAppOnlyConnection` desde `backend/exports/sharePointGraph`.
  - Evita la referencia no resuelta cuando un administrador invoca `verifyExternalSharePointConnection`.
- `src/backend/tests/sharePointGraph.contract.test.mjs`
  - Comprueba que la dependencia del diagnóstico está importada, además de comprobar que el método es admin-only y el probe Graph solo realiza lecturas.

### Evidencia Git
- Commit de corrección: `ac1f27f905b90b894c7ab3198a9328ca21f5698a`.
- Commit de contrato: `3b6c4f47d4a97d157f8a83b63a155645083303ea`.

## 3. Conciliación con Wix, TPV y colecciones

### Contrato operativo observado en el repositorio
- `cajas.web.js` utiliza `MovimientosCaja`, `CajaActual`, `HistoricoCierresZ` y `ControlOperativo` a través de la capa de acceso a datos.
- Conserva control de idempotencia por `transactionId`, lock de ledger, secuencia interna y hash del movimiento.
- Genera QR mediante `backend/aeatQr`.
- Su payload/hash fiscal interno está documentado en el código como distinto de la huella AEAT oficial. No debe reutilizarse como `Huella` AEAT sin el algoritmo y la cadena oficial.
- Se integra con la fuente TPV mediante `queryTpvRecords` y `latestTpvSession`; el cierre Z y el ledger siguen siendo contratos existentes que no deben sustituirse.

### Aplicaciones Wix
- Wix Bookings, Stores/Orders, Payments y Wix Invoices deben conservar sus identificadores nativos y estados como fuentes de hechos comerciales.
- La conciliación fiscal debe realizarse sobre movimientos persistidos y evidencia de cobro/devolución, no inferirse únicamente de un pedido pagado o una reserva.
- Los pedidos reembolsados, cancelados, no pagados, anticipos y aplicaciones de anticipo requieren rutas fiscales diferenciadas. No se debe convertir automáticamente cada pedido o booking en una factura.
- `RegistroIntegracion` sigue siendo el único Outbox de integración. No se crea una cola fiscal paralela ni una cola en SharePoint.

### Contratos aún por resolver antes de conectar escritores
1. Confirmar configuración fiscal canónica, NIF/razón social del emisor, identidad del productor SIF, instalación y versión del sistema.
2. Obtener matriz de IVA aprobada y evidencia de clasificación por movimiento; no asumir tipo impositivo, régimen, exención ni clave de operación.
3. Definir modalidad operativa VERI*FACTU o NO VERI*FACTU con asesoría y responsables.
4. Definir la asignación de series y decisiones de emisión/anulación, con referencias a movimientos originales.
5. Acordar un mapping versionado entre campos reales de `MovimientosCaja.payloadFiscal` y el snapshot AEAT, incluidos anticipos, rectificativas, devoluciones y varios tipos impositivos.
6. Implementar asignación de secuencia y encadenamiento AEAT bajo el lock existente o una transacción serializada equivalente; el hash interno no sustituye al AEAT.
7. Validar los XML con los XSD fijados y registrar resultados en `RegistroIntegracion` con idempotencia.
8. Para VERI*FACTU, implementar el transporte/remisión, autenticación, respuesta y QR/representación que correspondan. Para NO VERI*FACTU, completar XAdES Enveloped por registro, eventos y resumen periódico. No activar firma XAdES como requisito universal.

## 4. Seguridad y no regresión

- No se cambiaron colecciones Wix ni registros CMS.
- No se alteraron movimientos TPV, reservas, pedidos, pagos, devoluciones ni cierres Z.
- No se modificaron secretos, certificados, permisos Entra, grants Graph ni bibliotecas SharePoint.
- No se publicó ni desplegó el sitio Wix.
- No se activaron cron, envío AEAT ni automatizaciones productivas.
- El diagnóstico Graph app-only es de solo lectura y devuelve estado sanitizado; la corrección permite que su llamada resuelva la función importada.
- La app Graph conserva `Sites.Selected` con grant puntual `write`; no se añaden permisos tenant-wide.

## 5. Criterios normativos y de compatibilidad

La modalidad debe gobernar los requisitos de firma y eventos:
- VERI*FACTU: la remisión inmediata autenticada con certificado cualificado permite omitir la firma explícita individual y el registro de eventos obligatorio.
- NO VERI*FACTU: firma electrónica XAdES Enveloped de los registros de facturación y de evento; registro de eventos y resumen conforme a las especificaciones.
- QR y requisitos de contenido/representación se validan según las especificaciones AEAT vigentes para el tipo de factura y modalidad.

Fuentes oficiales de referencia:
- [AEAT — FAQ Firma](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/firma.html)
- [AEAT — FAQ Registro de eventos](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/preguntas-frecuentes/caracteristicas-requisitos-sif-registro-eventos_.html)
- [AEAT — Información técnica y esquemas](https://sede.agenciatributaria.gob.es/Sede/iva/sistemas-informaticos-facturacion-verifactu/informacion-tecnica/esquemas.html)
- [Wix — Velo backend code](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/about-the-backend)
- [Wix — Wix Data](https://dev.wix.com/docs/velo/api-reference/wix-data/introduction)

## 6. Matriz de aceptación

| Control | Estado | Evidencia |
|---|---|---|
| Diagnóstico Graph importado correctamente | SUCCESS código | Import corregido en `exportService.web.js` |
| Contrato evita regresión de import | SUCCESS código | Assertion en `sharePointGraph.contract.test.mjs` |
| TPV/caja mantienen SSOT Wix | CONFIRMADO por código | Ledger y repositorio TPV existentes |
| QR ya presente en ruta legacy | CONFIRMADO por código | `buildVerifactuQrUrl` en `cajas.web.js` |
| Nuevos generadores AEAT conectados a caja | PENDING | No hay imports/calls en `cajas.web.js` |
| Snapshot adapter compatible con Velo Runtime | PENDING | Usa `node:crypto`; no importar directamente |
| Clasificación fiscal aprobada y datos de emisor | PENDING | Evidencia/configuración no acreditada |
| Cadena oficial AEAT integrada con ledger | PENDING | Falta bridge y prueba de secuencia concurrente |
| XSD runtime y fixtures de movimientos reales anonimizados | PENDING | Solo validación offline existente |
| Firma/transporte/respuesta AEAT | PENDING | No se ha usado certificado ni endpoint real |
| Prueba E2E en Wix Preview | PENDING | No ejecutada |
| Producción | NO-GO | Sin despliegue, cron ni remisión |

## 7. Próximo lote técnico seguro

1. Crear un adaptador Velo nativo sin dependencias `node:` ni `Buffer` no soportadas, usando primitivas Wix verificadas.
2. Añadir tests de mapping con movimientos sintéticos que cubran venta POS, venta WEB, anticipo, aplicación de anticipo, devolución y anulación.
3. Añadir contrato de conciliación de pedidos/pagos/reservas a movimientos, con IDs nativos, sin duplicar operaciones.
4. Conectar la preparación AEAT después de persistir el movimiento y su snapshot fiscal inmutable; nunca bloquear el cobro si falla un sistema externo.
5. Mantener el estado `PENDING_VALIDATION` hasta superar XSD, cadena/hash, idempotencia y firma/remisión según modalidad.
6. Probar en Preview aislado y verificar que no comparte colecciones ni datos productivos antes de cualquier escritura.
7. Solo después, solicitar revisión fiscal y aprobación de publicación.

**Conclusión:** se ha aplicado una corrección real y se ha reforzado su test contractual. La conciliación del código revela el punto exacto que falta: integrar los nuevos contratos AEAT con el ledger TPV/caja existente mediante un adaptador compatible con Velo y con datos fiscales aprobados. No se ha declarado falsamente una integración funcional ni un cumplimiento 100% que aún no está demostrado.
## 8. Estado CI de esta actualización

En la consulta inmediatamente posterior al commit documental `fe83dc8` no aparecían ejecuciones GitHub Actions asociadas a ese SHA (push ni pull_request) y el estado combinado no devolvía checks. Por tanto, los cambios de esta actualización quedan **pendientes de CI**; los éxitos históricos de otros SHAs no se atribuyen a este HEAD. Antes de mergear deben pasar los workflows de backend, AEAT/XSD y secret scanning sobre el HEAD actual.

## 9. Puente operativo TPV → Outbox AEAT (lote siguiente)

Se ha añadido un puente seguro y explícito desde `registerManualTransaction` en `cajas.web.js` hacia el Outbox único `RegistroIntegracion`:

- Después de persistir el movimiento en `MovimientosCaja`, se añade un evento append-only `AEAT_MOVEMENT_PENDING_CLASSIFICATION`.
- El evento es idempotente por movimiento + hash, y contiene únicamente identificadores, hashes, secuencia y códigos de estado; no persiste NIF, cliente, XML ni datos de pago.
- Si falta `payloadFiscal`, el evento queda `PENDING` con `FISCAL_SNAPSHOT_MISSING`; si existe snapshot, queda pendiente de clasificación y decisión documental aprobadas.
- Los reintentos idempotentes del escritor vuelven a intentar el append del marcador, para reparar fallos transitorios del Outbox.
- Un fallo de Outbox se registra con error sanitizado y no revierte ni bloquea una venta ya persistida. El resultado devuelve `aeatOutboxStatus` para observabilidad.

Archivos modificados:
- `src/backend/aeatOutbox.js`
- `src/backend/cajas.web.js`
- `src/backend/dataAccessPolicy.js`
- `src/backend/tests/aeatOutbox.contract.test.mjs`

Commits del puente:
- `6d0a719`: constructor/append del evento de clasificación pendiente.
- `46078f1`: allowlist de metadatos de estado en política CMS.
- `2edfadd`: integración en el writer TPV tras persistencia.
- `1da7bf0`: reintento idempotente del marcador.
- `c35cf7a`: prueba contractual de evento sintético, privacidad y rechazo de hash inválido.

**Alcance:** este puente asegura trazabilidad de movimientos pendientes, pero no genera por sí mismo `RegistroAlta`, no remite a AEAT, no certifica el SIF y no equivale a cumplimiento VERI*FACTU. El motor de emisión debe permanecer bloqueado hasta disponer de snapshot fiscal completo, matriz IVA aprobada, configuración SIF/instalación, decisión de factura y secuencia/huella oficial AEAT. El estado pendiente es deliberado y visible, no una emisión silenciosa.

## 10. CI de la revisión del puente

Para el commit `c35cf7aef7180451b1fe9c425af128ad119db4a7a`:
- Secret scanning run `48207348579`: **SUCCESS**.
- Backend quality gates run `48207348484`: en ejecución al consultar.
- AEAT XML/XSD push run `48207341630`: en ejecución al consultar.
- AEAT XML/XSD pull-request run `48207348595`: en ejecución al consultar.

Los resultados se deben actualizar tras la finalización; no se atribuyen éxitos hasta que GitHub los cierre.

### Resultado final CI — HEAD de código `90c9b230c86c96fa2e9710020abe1f80c132b746`

La validación de la revisión que incluye el puente TPV y la prueba estática de integración ha finalizado:
- [Backend offline quality gates — run 48207452951](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48207452951): **SUCCESS**. Layer 1, Layer 2, suite completa, verificadores SDK de eCommerce carrito/transacciones, TPV y ESLint SUCCESS. npm audit y subida de informe quedaron SKIPPED.
- [AEAT XML/XSD — run 48207452919](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48207452919): **SUCCESS**. Pruebas backend contract, bundle XSD/WSDL fijado y fixtures sintéticos validados.
- [Secret scanning — run 48207453076](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48207453076): **SUCCESS**.

Estos resultados prueban calidad de código y contratos offline sobre el SHA indicado. No prueban la ejecución del sitio Wix, conexión al portal AEAT, certificado real, envío de registros ni conformidad completa del SIF en producción.
