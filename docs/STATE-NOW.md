# Estado operativo — Marian Madrid

Última reconciliación documental: 2026-12-13. Repositorio nachoortegazgz/marianmadridz · rama main · HEAD observado 39324ce19c5e34b657ef272ee33a908b34b77fa2.

## Estado ejecutivo

- RELEASE NO-GO. No se acredita aceptación Runtime/E2E, conciliación completa, destino Graph efectivo, permisos SharePoint suficientes, aceptación fiscal ni aprobación comercial.
- PR #1337 está integrada en main. PR #1338 forma parte del historial de main. Consultar GitHub en vivo para cualquier otra PR.
- En el HEAD observado, Documentation quality y Secret scanning finalizaron SUCCESS; Backend offline quality gates seguía IN PROGRESS. Workflow 49169016799: https://github.com/nachoortegazgz/marianmadridz/actions/runs/49169016799.
- Wix Runtime/Preview, E2E con persistencia y despliegue no comprobados en esta intervención.

## Invariantes

- Wix Apps gobierna reservas, pedidos, pagos, catálogo e inventario nativos; CMS propio conserva ledgers, correlaciones y proyecciones propias.
- No asumir atomicidad multi-documento de Wix Data. Mantener idempotencia, locks recuperables, errores estructurados y read-back cuando aplique.
- Ledgers y cierres append-only; rectificar mediante nuevos registros relacionados.
- Autorización en servidor. HTML no decide permisos. En postMessage validar origin allowlist, source y nonce.
- No activar cargos reales, writers externos, jobs con efectos, SharePoint/Graph writes ni remisiones AEAT sin gates y autorización.
- CI offline no acredita Runtime, tenant, E2E ni conformidad fiscal.

## Wix CMS y RAW Outbox

Lectura CMS documentada el 2026-12-13: RawSourceOutbox, revisión 19, 35 campos y cero registros en el corte. serialized es TEXT cifrado e inmutable y conserva el envelope RAW completo. payload es OBJECT no cifrado y solo debe contener puntero técnico/checksum; nunca duplicar datos sensibles. attempt y transportItemId son recibos opcionales.

Permisos de elementos leídos como PRIVILEGED para lectura, inserción, actualización y borrado en RawSourceOutbox y colecciones críticas inspeccionadas. No se ha ejecutado insert/read-back de RawSourceOutbox en Runtime. No declarar productor conectado ni captura RAW E2E.

## SharePoint y Power Platform

- Destino canónico: sitio MarianMadridCumplimiento y biblioteca MarianMadrid_RegistroFiscal. El sitio/biblioteca QA revocados no son destino ni workaround.
- Las ocho raíces fiscales existen según lectura física documentada. El perfil operativo no enumera 05 y 07; el perfil admin sí. No se modificaron ACL.
- Identidad de gestoría, grant app-only Sites.Selected en el sitio canónico, ACL efectivas, retención, auditoría y protección contra borrado no están acreditadas.
- El código compara la configuración Graph con IDs canónicos antes de pedir token, pero los valores efectivos de Secrets Manager y el read-back desde Wix Runtime no se han verificado.
- Power Automate PA-01…PA-05 no se han inspeccionado administrativamente ni se ha probado su ejecución.
- EXTERNAL_INTEGRATION_READ_ONLY=true. No habilitar writers ni crear rutas QA hasta cerrar permisos y preflight.

## Reservas, TPV y fiscalidad

- No declarar E2E Runtime de reservas duales, checkout, compensación o TPV hasta ejecutarlo con persistencia real y read-back.
- Distinguir intención comercial, cobro confirmado, movimiento de caja, ledger y estado fiscal. Cierre Z y rectificaciones conservan trazabilidad append-only.
- El writer fiscal TPV permanece deshabilitado por su gate configurado; no inferir emisión legal desde registros de prueba.
- AEAT/Veri*Factu, QR, firma, transporte y aceptación de gestoría no están acreditados como flujo productivo completo.

## Prioridades

1. Cerrar el resultado CI pendiente del HEAD actual.
2. Reconciliar RAW Outbox: contrato, productores Wix, secuenciador y read-back Runtime; no activar transporte antes.
3. Acreditar ACL/identidad app-only en biblioteca canónica y validar Graph desde Wix Runtime sin escritura productiva.
4. Inspeccionar PA-01…PA-05 con evidencia directa.
5. Ejecutar E2E de reservas y TPV en entorno autorizado, sin cargos ni remisiones reales.
6. Completar aceptación fiscal/laboral antes de release.

## Evidencia vigente

- audits/2026-12-13-CURRENT-GATE-CONSOLIDATION.md.
- audits/2026-12-13-WIX-RAW-TECHNICAL-PAUSE.md.
- audits/2026-12-13-RAW-OUTBOX-LIVE-SCHEMA-RECONCILIATION.md.
- audits/2026-12-13-P0-02-WIX-ORDERS-PAYMENTS-SOURCE-AUTHORITY.md.
- audits/2026-12-13-P0-03-RAW-EXPORT-NO-LOSS-AUDIT.md.
- audits/2026-12-13-P1-02-SHAREPOINT-PERMISSIONS-AUDIT.md.
- audits/2026-12-13-BOE-FISCAL-LABOR-DATA-GATES.md.

Etiquetas: [Verificado en código] solo para archivos/contratos inspeccionados; [Evidencia tenant] para lecturas CMS/SharePoint fechadas; [No comprobado] para Runtime/E2E, permisos no leídos, writers y despliegue.

## Invariantes funcionales conservadas tras la compactación

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Esta referencia es histórica; no representa el HEAD actual ni acredita sincronización con Wix Runtime.

- **[Verificado en código]** Los pagos de reservas online mediante `cajas.web.js::registerBookingPayment()` y TPV v3 escriben en la misma colección física `MovimientosCaja`, pero usan contratos distintos. El writer legacy conserva su transacción fiscal/proyección `CajaActual`; TPV v3 emplea su propia secuencia, hash y lock append-only. No hay dos colecciones físicas ni una caja unificada.
- **[No comprobado]** No se ha ejecutado Wix Editor Preview/Runtime, no se ha verificado read-back CMS, no se ha publicado/sincronizado Velo. Release comercial permanece **NO-GO**.
