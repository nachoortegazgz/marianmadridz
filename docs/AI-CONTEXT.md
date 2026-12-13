# Contexto operativo IA — Marian Madrid

Lee AGENTE.md para el comportamiento obligatorio y STATE-NOW.md para el estado vivo. Este archivo fija la autoridad y el mapa mínimo; no duplica inventarios ni cronologías.

## Autoridad

1. Instrucción más reciente del propietario para alcance y permisos.
2. Documentación oficial Wix/proveedor para contratos técnicos.
3. BOE/AEAT y organismo competente para obligaciones legales.
4. Código y tests del SHA inspeccionado.
5. Evidencia CI, Wix Runtime, CMS y proveedor, con fecha y alcance.
6. Documentación interna como derivada, nunca por encima de evidencia actual.

GitHub acredita código versionado, no despliegue Wix. Wix Apps gobierna Bookings, Stores, Orders y Payments; CMS propio, sus entidades y ledgers; SharePoint, custodia documental. No duplicar dominios nativos.

## Invariantes

- No inventar APIs, rutas, colecciones, cifras, estados ni ejecuciones.
- Diferenciar código, tests offline/CI, Runtime, tenant y despliegue.
- Misma lógica de dominio en pruebas y producción; sustituir dependencias externas, no reglas.
- Dinero en unidades menores enteras; idempotencia, locks recuperables, traceId y ledgers append-only.
- Autorización en servidor; validar origin allowlist, source y nonce en postMessage.
- No inferir persistencia E2E, conformidad fiscal o GO comercial desde CI.
- Mantener cerrados efectos externos hasta superar sus gates y contar con autorización.

## Fuentes clave

- Estado: STATE-NOW.md.
- Arquitectura: PROJECT-CANON.md.
- QA: QA-TESTING-POLICY.md.
- Release: RELEASE-READINESS.md.
- Pendientes: DEPLOYMENT-PENDING-CHECKLIST.md.
- TPV: TPV-UNIFIED-FLOW.md.
- Reservas: E2E-RESERVAS-MATRIZ.md.
- RAW/CMS: architecture/RAW-SOURCE-OUTBOX-CMS-CONTRACT.md.
- SharePoint: architecture/WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX.md.
- AEAT: integraciones/AEAT-INTEGRATION-SSOT-2026-12-08.md.

Método: actualizar estado vivo → aislar causa raíz y consumidores → parche mínimo → prueba focalizada y gates → revisar diff y referencias → actualizar solo la fuente canónica afectada.
