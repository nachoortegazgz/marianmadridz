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

- Verificar la sincronización de código entre GitHub y Wix Draft.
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
