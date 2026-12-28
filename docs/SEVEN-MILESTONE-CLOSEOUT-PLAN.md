> **Reconciliación 2026-12-28:** el estado actual y evidencias se mantienen en [STATE-NOW](STATE-NOW.md). PR #1891 integra liquidación TPV del saldo de reservas sobre el pedido Bookings original; PR #1883 integra proyección de depósitos parciales y PR #1885 protege Cierre Z ante intents no resueltos. Estos avances son código integrado, no aceptación Runtime.
>
> **Secuencia priorizada vigente:**
> 1. Resolver gates P0 de checkout Cart V2/expiración/pago tardío (#1204), ciclo nativo F2 (#1210), entorno no productivo Bookings (#1212), automatizaciones Wix (#520), CAS/concurrencia de CajaActual (#525) y conciliación operativa (#416).
> 2. Ejecutar validación Runtime autenticada de autorización TPV (#1616), flujo de saldo Bookings, idempotencia, persistencia/read-back y bloqueo Cierre Z. No hacer cargos reales ni escrituras sobre CMS LIVE compartido.
> 3. Completar preflight Graph/SharePoint, permisos y limpieza exacta del canario (#173); los scripts con CI PASS no prueban ejecución tenant.
> 4. Revisar PR #1892 por separado: guard append-only de MovimientosCaja, regresión de RawSourceOutbox y crons. No considerar su código integrado mientras siga abierta.
> 5. Mantener AEAT/Veri*Factu, automatizaciones externas y cualquier writer de Fase 2 deshabilitados hasta autorización y aceptación específica.
>
> El sitio figura Published en la última lectura documentada de las 05:29 del 2026-12-28; sincronización GitHub→Wix y Runtime no están acreditados. No tratar Wix Draft como precondición actual ni Published como prueba de despliegue.
>
# Plan de cierre — Marian Madrid

**Estado y evidencia:** [STATE-NOW](STATE-NOW.md).  
**Criterios de aceptación:** [RELEASE-READINESS](RELEASE-READINESS.md).  
**Checklist operativa:** [DEPLOYMENT-PENDING-CHECKLIST](DEPLOYMENT-PENDING-CHECKLIST.md).  
**Backlog TPV:** [TPV-AUDIT-IMPLEMENTATION-BACKLOG](TPV-AUDIT-IMPLEMENTATION-BACKLOG.md).  
**Decisión vigente:** NO-GO comercial.

Este documento define el orden de cierre; no replica métricas CI, inventarios CMS ni los 22 hallazgos TPV. Una sola lógica de dominio para QA y operación; fixtures/adaptadores sustituyen únicamente dependencias externas.

## G0 — Código y contratos

- Corregir los hallazgos de código bloqueantes y eliminar contratos/tests obsoletos que contradigan las decisiones vigentes.
- Revisar diffs reales y ejecutar tests offline, lint y verificadores SDK.
- Integrar solo con checks requeridos verdes sobre el SHA exacto y autorización expresa.

## G1 — Wix y despliegue

- Verificar la sincronización del código versionado con la revisión realmente cargada en Wix; la última lectura documentada indica Published, pero no acredita qué SHA está desplegado.
- Publicar únicamente con autorización del propietario.
- Ejecutar smoke HTTPS público read-only; no confundirlo con pruebas autenticadas.

## G2 — Reservas Bookings V2

- Validar reserva simple y dual, gap, disponibilidad, cancelación/reprogramación, concurrencia e idempotencia.
- Verificar estado nativo Bookings, proyecciones CitasF2 y read-back.

## G3 — TPV y caja

- Alinear autorización con la visibilidad nativa de la página Wix; no aplicar filtros adicionales por rol/staff/MapaStaff.
- Validar venta, pagos, devoluciones, movimientos, sesión, arqueo por medio, segundo conteo y Cierre Z manual.
- Verificar correlación, auditoría, idempotencia y persistencia real.

## G4 — Fiscalidad y Veri*Factu

- Completar identidad del emisor y configuración SIF con datos reales.
- Resolver el servicio de firma y validar hash AEAT, QR, XML y outbox.
- Mantener activación productiva y remisión AEAT separadas hasta aceptación aplicable.

## G5 — Integraciones y hardware

- Verificar permisos y escritura real de SharePoint con read-back/checksum.
- Probar impresora, cajón, datáfono, automatizaciones y notificaciones en el entorno previsto.

## G6 — Aceptación

- Cerrar hallazgos con evidencia primaria.
- Actualizar [STATE-NOW](STATE-NOW.md) y [RELEASE-READINESS](RELEASE-READINESS.md).
- Obtener aprobación operativa y fiscal de los responsables.
- Declarar GO solo tras superar los gates aplicables; hasta entonces, NO-GO.

