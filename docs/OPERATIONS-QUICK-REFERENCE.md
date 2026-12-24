# Guía operativa rápida — Marian Madrid

**Revisión:** 2026-12-23. **Estado y secuencia únicos:** [STATE-NOW](STATE-NOW.md).  
Esta guía resume invariantes operativos. No mantiene snapshots propios de SHA, PR, tenant, automatizaciones ni permisos: esos datos se consultan en STATE-NOW y en las lecturas fechadas enlazadas.

## Autoridad y arquitectura

- Wix Apps gobierna sus entidades nativas; Wix CMS, las entidades y proyecciones propias.
- GitHub `main` + SHA gobierna el código versionado; no acredita la revisión instalada en Wix.
- SharePoint es custodia documental/evidencial; no es ledger ni fuente transaccional.
- Wix backend → Microsoft Graph → SharePoint es el único writer previsto. Power Automate solo alertas y conciliación auxiliar.
- RawSourceOutbox y el circuito RAW paralelo están retirados; no recrearlos ni introducir writers alternativos.

## Reservas F1/F2

- F1 es visible, comercializable y pagada. F2 es auxiliar, no reservable por clientes y se crea desde backend después de F1.
- Mismo recurso y comienzo exacto F2 = F1.end + exposiciónDuracion.
- F1/F2 son una unidad lógica indivisible. No permitir reprogramación o cancelación de una sola fase dual.
- Checkout nativo y estado de cada booking deben leerse de Wix Bookings/eCommerce; no inferir lifecycle F2 por la proyección CMS.
- Las pruebas de expiración, pago tardío y lifecycle nativo requieren entorno no productivo compatible con Bookings; no usar Test Purchase Flow de Stores como sustituto.

## TPV y caja

- TPV MVP: efectivo, tarjeta externa, Bizum, pagos mixtos secuenciales, devoluciones en efectivo, movimientos, arqueo X, cierre Z e histórico.
- Tarjeta/Bizum son confirmaciones externas anotadas por el operador; no captura PSP.
- Acceso: roles Wix exactos STAFF/PROPIETARIO; backend central valida roles MEMBER server-side y mantiene ruta USER Bookings Staff. STAFF no ejecuta operaciones manager-only.
- Caja de referencia de apertura: 300 EUR. `tpvCierres.web.js` es el único writer de cierre Z. `HistoricoCierresZ` es read-only. Segundo recuento completo prevalece.
- No asumir que Sandbox/Preview aísla todas las colecciones o efectos. Verificar el data plane y el read-back según STATE-NOW.

## CMS QA y SharePoint

- El writer y el bridge de `QAE2ESimulaciones` se han retirado. La colección y sus filas históricas permanecen intactas en Wix; no forman parte del flujo activo de pruebas ni se limpian automáticamente.
- El runner TPV genera evidencia local JSON con `testRunId`, SHA, trazas, resultados de operaciones y read-back. Usa el cliente de prueba identificado en secretos; no registra nombre, email, teléfono ni IDs personales en el informe.
- Los simulacros realistas de TPV se ejecutan en el sitio Published LIVE únicamente con autorización explícita, reserva de ventana, cliente de prueba confirmado y acknowledgement de que CMS y Wix Apps comparten datos LIVE. No usar `?rc=test-site` como aislamiento.
- Los pagos de prueba son registros offline/manuales, sin invocar pasarela externa; no ejecutar cargos/capturas reales. Mantener notificaciones y automatizaciones externas contenidas y AEAT/SIF/Veri*Factu en `TEST_EXTERNAL` sin remisión.

## Fiscalidad y efectos externos

- Veri*Factu/SIF queda fuera del MVP operativo; solo `TEST_EXTERNAL` bajo sus gates. Producción fiscal, C3, firma y remisiones AEAT permanecen bloqueados.
- No ejecutar cobros/capturas reales, notificaciones, automatizaciones, jobs, writers externos, reset de datos ni publicación sin autorización y gates explícitos.

## Ejecución

1. Consultar [STATE-NOW](STATE-NOW.md) y confirmar HEAD, PR, issues, checks y estado tenant.
2. Seguir el plan único de aceptación y los bloqueos en STATE-NOW.
3. Usar [contrato QA CMS](architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md), [contrato TPV](TPV-UNIFIED-FLOW.md), [plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md) y [matriz QA](../tests/runtime/QA-EXECUTION-MATRIX.md).
4. Registrar evidencia con SHA, entorno, identidad, testRunId, traceId, persistencia/read-back y resultado.
5. Actualizar STATE-NOW solo con evidencia observada. CI, lectura tenant y Runtime son capas distintas.
