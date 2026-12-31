# Guía operativa rápida — Marian Madrid

**Revisión:** 2026-12-31. **Estado y secuencia únicos:** [STATE-NOW](STATE-NOW.md).  
Esta guía resume invariantes; no mantiene snapshots independientes de SHA, PR, tenant, automatizaciones ni permisos.

## Autoridad y arquitectura

- Wix Apps gobierna sus entidades nativas; Wix CMS, las entidades y proyecciones propias.
- GitHub `main` + SHA gobierna el código versionado; no acredita la revisión instalada en Wix.
- SharePoint es custodia documental/evidencial; no es ledger ni fuente transaccional.
- Wix backend → Microsoft Graph → SharePoint es el writer previsto. Power Automate se limita a alertas y conciliación auxiliar.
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
- Acceso: roles Wix exactos STAFF/PROPIETARIO; backend central valida roles MEMBER server-side y mantiene ruta USER. STAFF no ejecuta operaciones manager-only.
- `tpvCierres.web.js` es el único writer de cierre Z. `HistoricoCierresZ` es read-only. Segundo recuento completo prevalece.
- No asumir que Sandbox/Preview aísla todas las colecciones o efectos. Verificar el data plane y el read-back según STATE-NOW.

## CMS, anotaciones y SharePoint

- El generador de marcadores QA, el prefijado automático, la colección `QAE2ESimulaciones` y su writer CMS están retirados. No recrearlos ni crear colecciones/bibliotecas QA paralelas.
- La clasificación de operaciones nuevas corresponde al operador humano. La anotación descriptiva es libre y opcional; los prefijos históricos `PRUEBA-` y `QA-` solo se leen para conciliación histórica.
- La sincronización SharePoint incremental general se ejecuta mediante el cron horario y ya no usa un interruptor global. Se mantienen controles de privacidad/proyección, permisos Graph, lock, idempotencia y cursores CAS. `EXECUTION_TRACES_SYNC_ENABLED=false` es independiente y mantiene cerrado el dominio de trazas.
- La anotación delegada SharePoint realizada por el operador es independiente del writer app-only Wix. No habilita cron, Graph app-only, sync de negocio ni writers de trazabilidad.
- No modificar ni borrar registros históricos por heurísticas. No realizar escrituras en Bookings, Orders o Payments desde un supuesto Preview/Test Site compartido.

## Fiscalidad y efectos externos

- Veri*Factu/SIF queda fuera del MVP operativo; solo `TEST_EXTERNAL` bajo sus gates. Producción fiscal, C3, firma y remisiones AEAT permanecen bloqueados.
- No ejecutar cobros/capturas reales, notificaciones, automatizaciones, jobs, writers externos, reset de datos ni publicación sin autorización y gates explícitos.

## Ejecución

1. Consultar [STATE-NOW](STATE-NOW.md) y confirmar HEAD, PR, issues, checks y estado tenant.
2. Seguir el plan único de aceptación y los bloqueos en STATE-NOW.
3. Usar [contrato QA CMS](architecture/QA-E2E-CMS-COLLECTION-CONTRACT.md) solo como evidencia histórica de retirada; no ejecutar sus antiguos writers. Usar [contrato TPV](TPV-UNIFIED-FLOW.md) y [plan Runtime](../tests/runtime/RUNTIME-TEST-PLAN.md).
4. Registrar evidencia con SHA, entorno, identidad, traceId, persistencia/read-back y resultado. La clasificación PRUEBA la realiza el operador, no un generador.
5. Actualizar STATE-NOW solo con evidencia observada. CI, lectura tenant y Runtime son capas distintas.
