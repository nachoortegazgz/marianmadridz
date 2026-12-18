# Master Knowledge Base — SSOT técnica Marian Madrid

**Versión:** 1 · **Fecha:** 2026-12-18 · **Base:** `6bf1a51c02f5b1d514218177544d2e7a7584455f` · **Release:** **NO-GO**.

## 1. Jerarquía SSOT

1. **Necesidades de Marian:** requisitos y decisiones expresas de la propietaria del proyecto.
2. **Normativa española vigente y futura:** obligaciones aplicables, distinguiendo norma vigente, calendario de entrada en vigor y criterios pendientes de validación profesional.
3. **Documentación oficial Wix Dev / Microsoft 365:** contratos de Wix Velo/JavaScript SDK y Microsoft Graph, SharePoint, Entra ID y Power Automate.
4. **Patrones profesionales:** solo cuando no contradicen los niveles anteriores y reducen complejidad/riesgo.

Si dos niveles discrepan, no se inventa una conciliación: se registra el conflicto y se mantiene el gate cerrado hasta decisión de la propietaria o evidencia normativa/técnica.

## 2. Estado de Git y release

- Repositorio: `nachoortegazgz/marianmadridz`.
- Main base: `6bf1a51c02f5b1d514218177544d2e7a7584455f`.
- Release: **NO-GO**.
- PR #1475 sigue en curso, fuera del alcance de la PR documental.
- Esta SSOT no autoriza publicar Wix, habilitar producción, alterar AEAT ni activar escrituras externas.

## 3. Modelo de datos RAW y rutas

El router real `src/backend/exports/rawSharePointRouting.js` declara exactamente diez dominios:

| Dominio | Ruta física |
|---|---|
| `bookings` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/AAAA/MM` |
| `orders` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/AAAA/MM` |
| `payments` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/AAAA/MM` |
| `tpv` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV/AAAA/MM` |
| `cash` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/AAAA/MM` |
| `refunds` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/AAAA/MM` |
| `invoices` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/AAAA/MM` |
| `documents` | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/AAAA/MM` |
| `inventory` | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM` |
| `labor` | `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM` |

Los productores de `inventory` y `documents` están diferidos; su ruta en el router no implica productor activo. `sharePointGraph.js::isAllowedRawFolderPath` valida las diez rutas oficiales directas. No se usa un prefijo de carpeta QA para el transporte RAW.

Principios de custodia: bytes y payload originales sin cálculo, clasificación, redondeo o sustitución; IDs y timestamps fuente preservados; metadatos de transporte separados; SHA-256 y read-back requeridos para aceptación física.

## 4. SharePoint — recursos técnicos

Sitio: `MarianMadridCumplimiento`. Biblioteca canónica: `MarianMadrid_RegistroFiscal`.

| Lista | GUID |
|---|---|
| `MM_IntegrationEvents` | `0a0f40bc-854b-4082-a6e8-e38a6fef50ac` |
| `MM_IntegrationReconciliation` | `50c0034f-31f1-421f-8534-70cc95d729f1` |
| `MM_IntegrationDeadLetter` | `86ce3f70-3fc9-47fd-b21e-74d4a7750550` |
| `MM_IntegrationHealth` | `5a63166d-599a-42a6-9b31-657ee52aa493` |

Las cuatro listas están creadas, alineadas 1:1 con `docs/power-automate/SCHEMAS.md`, con cuatro índices únicos y herencia de permisos rota. Las diez particiones `2026/12` existen y están vacías; `2027/01` está pendiente.

Hardening pendiente: nivel `Wix_AppendOnly_SinBorrado`, retirada de `write` de Integrantes en raíz/01–04/06, versionado 500, `NoCrawl=true`, Security Defaults/MFA y cuenta Break Glass.

## 5. Power Automate — decisión de coste

- Los flujos antiguos fueron eliminados.
- PA-01..PA-05 se crean dentro de una Solución, estado inicial OFF, con conectores estándar gratuitos SharePoint + Child Flows.
- Orden: **PA-04 → PA-03 → PA-01 → PA-02 → PA-05**.
- El conector/acción HTTP de PA-02 requiere **Power Automate Premium**.
- En Business Standard + Power Automate Free, PA-02 se limita a `SHAREPOINT_OBSERVATION_ONLY`; la conciliación real Wix ↔ SharePoint a 0 € se ejecuta desde Zona Marian mediante `verifyRawSourceParity`.
- No activar flujos hasta validar conexiones, permisos, allowlists, concurrencia, retries e idempotencia.

## 6. Wix — endpoint y secretos

- `src/backend/http-functions.js::get_rawSourceReconcile` está implementado en main; falta cargar `MM_RAW_RECONCILE_API_TOKEN` y probar en Test Site.
- Seis secretos `MM_GRAPH_*` están presentes por nombre.
- `MM_FISCAL_ISSUER_CONFIG` pendiente. El esquema cerrado contiene 12 claves: `nifEmisor`, `razonSocial`, `domicilioFiscal`, `softwareName`, `softwareVersion`, `softwareId`, `installationNumber`, `verifactuOnlyUse`, `multiTaxpayerUse`, `multipleTaxpayersIndicator`, `fechaInicioVerifactu`, `series`.
- `/confirmacion-reserva` solo se debe verificar/crear si se configura como retorno directo de Cart V2; no presumir redirección automática.
- Los cinco HTML `#html*.txt` fueron actualizados manualmente; 24/24 servicios duales están verificados en `ServiciosCatalogo`.

## 7. Flags y barreras

En `src/backend/internalConfig.js`:
- `FISCAL_EXTERNAL_INTEGRATION_READ_ONLY = true`
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`
- `AEAT_TPV_FISCAL_WRITES_ENABLED = false`
- `LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false`
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false`
- `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED = false`

Retirados de main: `RAW_SOURCE_CAPTURE_MODE`, `EXTERNAL_INTEGRATION_READ_ONLY`, módulo temporal `rawCaptureWindow.web.js`. La entrega RAW conserva `GRAPH_QA_DELIVERY_ENABLED` y `EXPORT_TARGET_MODE="QA_SINTETICO"`; no equivale a aprobación de producción. **RELEASE: NO-GO**.

## 8. Verificación pendiente

1. Provisionar `2027/01` y leer de vuelta las diez rutas.
2. Aplicar y verificar hardening SharePoint/Entra ID.
3. Construir PA-01..PA-05 OFF en la Solución y validar licencias/conectores.
4. Cargar secretos pendientes y probar endpoint GET-only.
5. Ejecutar Test Site `read-only` y luego `e2e` con salvaguardas QA.
6. Verificar paridad Wix↔SharePoint y efectos externos; mantener AEAT/producción cerrados.

Esta base de conocimiento es una referencia técnica consolidada; no sustituye contratos de código, normativa oficial ni aceptación empírica.


## 8. Corte conectado — 2026-12-18 (main 0f7472d845a9b7b7519a522d86971a82631c0c9f)

Esta sección supersede cualquier identificador/estado anterior de las listas y PA-01..PA-05 que discrepe con el read-back actual. La rama documental se basa en este SHA y modifica solo Markdown.

- Power Automate admin inventory en `Default-f1524d4e-8509-4e25-b280-dc69d338c1f5`: **0 flows**. PA-01..PA-05 no están creados; no hay estado OFF ni connection references que verificar. El supuesto Unique Name `{PEGAR_UNIQUE_NAME_DE_LA_SOLUCION}` es un placeholder; falta el identificador real de la solución no administrada.
- Conexión SharePoint `shared-sharepointonl-98611efe-c305-41ab-87dd-8cc2d9f2dae1`: Connected, cuenta `admin@marianmadrid.es`.
- GUID live: Events `60c686d6-bd3e-4701-b5f7-ffd4c543e060`; Reconciliation `819ecc1a-621a-4af7-bb58-f5f028970eb2`; DeadLetter `818151b5-b90f-4835-9121-fe8e262baddf`; Health `b05eea01-5c64-4a66-9d2a-c31b2ce56b2b`; library list ID `e5041520-5d71-46fa-9553-cb2c74faaf01`; drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`. These do not match older GUIDs in this KB; future flow definitions must use live IDs after the discrepancy is reconciled.
- Preserved simulation rows: Events=1, Reconciliation=2, DeadLetter=1, Health=1; all tagged `SIM-PA-20261217-01`. Their statuses are observation-only/simulated and are not production evidence.
- Operator reports local `2027/01` provisioning executed or in progress; this session did not read back those folders and did not use the folder connector.
- ACL inheritance is documented as broken from prior evidence but was not re-read in this session. NoCrawl is search crawling/indexing only, not a security boundary or anti-Copilot control; effective SharePoint ACLs/permissions are the access-control boundary. Neither NoCrawl nor ACLs were re-read now.
- PA-02 design remains manual `SHAREPOINT_OBSERVATION_ONLY`, with no HTTP Premium action. Build order remains PA-04 → PA-03 → PA-01 → PA-02 → PA-05, all OFF after creation and read-back.

**Release: NO-GO.** No source code, PR #1475, Wix publication, fiscal writers, or production settings are changed by this documentation update.


## 9. Power Automate live creation — 2026-12-18

Solution `MM_RawSource_Integration` (unmanaged), ID `303a157e-b9f6-f111-a2d0-7ced8d413d0f`, environment `Default-f1524d4e-8509-4e25-b280-dc69d338c1f5`.

Three solution flows exist and were read back as Stopped:
- PA-03 `28f4d409-9c3b-4db6-1ab0-b3db774c2c03`: manual document metadata check; returns HASH_NOT_VERIFIABLE; size/extension policy and runtime tests pending.
- PA-02 `1025e1f2-d07a-ca1e-3a70-88feb0177d1c`: manual one-record SharePoint-only reconciliation; no HTTP/Premium; runtime tests pending.
- PA-05 `8634131e-c739-ced0-7ef6-632b81772396`: manual aggregate snapshot; reads up to 500 rows per list query; not time-windowed; runtime tests pending.

All use the existing standard SharePoint connection through solution reference `new_sharedsharepointonline_71791`. Admin inventory returned exactly these three flows, all Stopped. No flow was triggered and the five SIM baseline records were not modified.

PA-01 remains uncreated pending observation of the actual SharePoint trigger payload/path. PA-04 remains uncreated pending a source-defined ErrorCode allowlist. Do not invent either contract. **RELEASE: NO-GO**.
