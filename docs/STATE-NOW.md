# Estado operativo vigente — Marian Madrid

**Corte:** 2026-12-11 · **Main observado:** `eb9f0a12e77ee28eb9b5b20ba34bab049681e46f` · **Release:** **NO-GO**.

> Única fuente de estado actual. Revalidar SHA, PR, CI, CMS y Runtime antes de cada cambio; no reutilizar snapshots históricos.

## Autoridad
- Wix `www.marianmadrid.es` (MetaSite `188bed94-177c-4bc9-a9f0-35080d874f3e`) es SSOT de operaciones.
- Wix Apps gobierna Bookings, Orders, Payments, Stores/Catalog e Invoices; CMS gobierna entidades propias y proyecciones.
- SharePoint es custodia/evidencia, no origen ni corrector de operaciones.
- GitHub `main` es SSOT del código versionado; no acredita deploy Wix.

## Estado verificado

### Wix / CMS
- 42 colecciones: 13 NATIVE y 29 WIX_APP.
- Lectura live (11-12): `MovimientosCaja` 1; `TransaccionesTPV` 1; `LibroAsientosContablesDetalle` 3; `RegistrosHorariosStaff` 0.
- `MapaStaff`: 0 registros `CONFIG_SISTEMA`; writer fiscal bloqueado por ausencia de configuración.
- `AeatFiscalLedger` y `AeatFiscalOutbox` no existen en CMS live.
- El writer contable persiste solo un subconjunto de los 103 campos del esquema; no existe mapeo PGC automático aprobado.
- Writer de jornada devuelve `CLOCKING_WRITES_DISABLED`; no se acredita captura persistida.
- `HistoricoCierresZ` conserva gates de configuración/`recordDomain`.
- 161 automatizaciones observadas; 40 USER/APPLICATION INACTIVE. No activar en bloque.
- Secretos Graph existen por nombre; no leer/copiar valores. Falta `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY`; presencia de secretos no prueba conectividad.

### SharePoint / M365
- Sitio `/sites/MarianMadridCumplimiento`; biblioteca fiscal independiente `MarianMadrid_RegistroFiscal`.
- Drive fiscal: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- Carpetas presentes: 01 facturación emitida, 02 recibida/proveedores, 03 cierres Z, 04 libros AEAT, 06 inventario, 08 auditoría. Faltan 05 paquetes gestoría y 07 laboral; no crearlas hasta definir permisos.
- La raíz fiscal muestra grupos Propietarios/Visitantes/Integrantes con owner/read/write. ACL aislada QA, retención y WORM no están acreditadas.
- No se ha escrito paquete sintético ni verificado read-back. No escribir hasta verificar ACL y alcance.
- SharePoint/Teams conectados; Teams canal QA: 403/licencia. Outlook: `MailboxNotEnabledForRESTAPI`. Power Automate y Purview Admin no conectados en esta sesión.

### Código e integraciones
- Exportador Graph heredado es trimestral y solo enruta a `_QA_SINTETICO`; no implementa `AAAA/MM`.
- PR #1104 propone resolvedor puro por fecha fuente/zona horaria; aún no crea carpetas ni escribe Graph.
- AEAT: XSD/WSDL y validador offline; ledger/outbox y gateway parcialmente integrados en código. Runtime, CMS destino, certificado mTLS, secretos y aceptación AEAT no verificados. QR SVG pendiente de pruebas físicas.
- Veri*Factu: solo `TEST_EXTERNAL`; producción bloqueada.
- Captura raw F00–F15 sigue siendo diseño; writers por dominio y conexión runtime pendientes.

## PRs abiertas relevantes (no fusionadas)
- [#1103](https://github.com/nachoortegazgz/marianmadridz/pull/1103): auditoría documental router mensual heredado.
- [#1104](https://github.com/nachoortegazgz/marianmadridz/pull/1104): resolvedor raw calendario `AAAA/MM`; sin transporte Graph.
- [#1105](https://github.com/nachoortegazgz/marianmadridz/pull/1105): trazabilidad campos destino ↔ fuentes Wix.
- [#1102](https://github.com/nachoortegazgz/marianmadridz/pull/1102): checklist M365; revalidar estado y mergeabilidad.
- No declarar CI PASS sin runs del SHA exacto. No fusionar sin diff/checks y autorización.

## Bloqueadores P0
1. Crear/verificar configuración fiscal única en Wix con datos contrastados.
2. Provisionar `AeatFiscalLedger`/`AeatFiscalOutbox`, índices y permisos backend.
3. Completar productores raw por dominio; conectar F00 y Graph F12.
4. Verificar ACL SharePoint, separación laboral y retención.
5. Incorporar fuentes para facturas recibidas, bancos/PSP, coste inventario y respuestas AEAT.
6. Aprobar reglas PGC; activar writers solo tras pruebas de balance, idempotencia y read-back.
7. Probar Runtime Wix y AEAT TEST/mTLS antes de cualquier GO.

## Protocolo
Leer [AI-CONTEXT](AI-CONTEXT.md) y [OPERATIONS-QUICK-REFERENCE](OPERATIONS-QUICK-REFERENCE.md). Consultar solo contrato afectado. Distinguir código, CI offline, Runtime y proveedor. No inventar fuentes ni rellenar campos con defaults. No borrar/sobrescribir ledgers, cierres ni evidencia; rectificar append-only.

## Auditorías vigentes
- [Correspondencia destino ↔ fuentes Wix](audits/WIX-DESTINATION-SOURCE-FIELD-LINEAGE-2026-12-11.md).
- [Enrutamiento mensual SharePoint](audits/MONTHLY-FOLDER-ROUTING-PREDEPLOY-2026-12-11.md).
- [Arquitectura SharePoint](architecture/SHAREPOINT-REAL-ARCHITECTURE.md).
