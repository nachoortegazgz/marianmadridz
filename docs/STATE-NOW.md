# Estado actual del proyecto — 2026-12-18

**Repositorio:** `nachoortegazgz/marianmadridz` · **main:** `6bf1a51c02f5b1d514218177544d2e7a7584455f` · **Release:** **NO-GO**.  
Este documento sustituye los snapshots históricos inferiores que mencionen otros HEADs, flags RAW globales, árboles QA, listas inexistentes o flujos antiguos.

## Código integrado en main

- Retirados `RAW_SOURCE_CAPTURE_MODE`, `EXTERNAL_INTEGRATION_READ_ONLY` y el módulo temporal `rawCaptureWindow.web.js`.
- Conservados los gates fiscales/laborales/comerciales de seguridad:
  - `FISCAL_EXTERNAL_INTEGRATION_READ_ONLY = true`
  - `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`
  - `AEAT_TPV_FISCAL_WRITES_ENABLED = false`
  - `LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false`
  - `STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false`
  - `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED = false`
- El transporte RAW conserva `GRAPH_QA_DELIVERY_ENABLED` y `EXPORT_TARGET_MODE = "QA_SINTETICO"`; estos controles no sustituyen los gates fiscales ni convierten el release en GO.
- `sharePointGraph.js::isAllowedRawFolderPath` valida directamente las diez rutas oficiales: ocho dominios bajo 08, Inventario bajo 06 y Laboral bajo 07.
- `src/backend/http-functions.js::get_rawSourceReconcile` está implementado en main. Falta `MM_RAW_RECONCILE_API_TOKEN` y la prueba autenticada en Test Site.

## SharePoint — hitos físicos completados

Sitio `MarianMadridCumplimiento`; biblioteca `MarianMadrid_RegistroFiscal`.

- [x] Listas `MM_IntegrationEvents` — `0a0f40bc-854b-4082-a6e8-e38a6fef50ac`.
- [x] Listas `MM_IntegrationReconciliation` — `50c0034f-31f1-421f-8534-70cc95d729f1`.
- [x] Listas `MM_IntegrationDeadLetter` — `86ce3f70-3fc9-47fd-b21e-74d4a7750550`.
- [x] Listas `MM_IntegrationHealth` — `5a63166d-599a-42a6-9b31-657ee52aa493`.
- [x] Las cuatro listas están alineadas 1:1 con [SCHEMAS.md](power-automate/SCHEMAS.md), con cuatro índices únicos y herencia de permisos rota.
- [x] Las diez rutas terminales `2026/12` existen y están vacías.
- [ ] Provisionar las diez rutas `2027/01` y verificar su read-back.

## Power Automate

- [x] Todos los flujos antiguos fueron eliminados.
- [ ] Crear/revisar PA-01..PA-05 dentro de una Solución, todos OFF, en orden PA-04 → PA-03 → PA-01 → PA-02 → PA-05.
- [ ] Mantener PA-02 en `SHAREPOINT_OBSERVATION_ONLY` en Business Standard + Power Automate Free: la acción HTTP requiere Premium.
- [ ] La conciliación real Wix ↔ SharePoint a 0 € se ejecuta desde Zona Marian mediante `verifyRawSourceParity`.

## Wix Editor / Secrets / Runtime

- [x] Los cinco `#html*.txt` fueron actualizados manualmente en Wix Editor (Draft).
- [x] 24/24 servicios duales verificados en `ServiciosCatalogo`.
- [x] Seis secretos `MM_GRAPH_*` presentes por nombre.
- [ ] Cargar `MM_FISCAL_ISSUER_CONFIG` (12 claves validadas por `secretAccess.js`).
- [ ] Cargar `MM_RAW_RECONCILE_API_TOKEN`.
- [ ] Verificar `/confirmacion-reserva` si se habilita retorno directo de Cart V2.
- [ ] Ejecutar `wix-preview-sandbox-tpv.yml`: primero `read-only`, después `e2e` con autorización QA, efectos externos protegidos y datos sintéticos.

## GitHub y aceptación

- [ ] PR #1475 continúa en curso; no se modifica desde esta PR documental.
- [ ] Ejecutar y revisar Test Site E2E con read-back de Runtime, CMS y efectos externos.
- [ ] Cerrar hardening SharePoint/Entra: rol `Wix_AppendOnly_SinBorrado`, NoCrawl, MFA y Break Glass.
- [ ] Mantener esta release en **NO-GO** hasta aceptación independiente de todos los gates.

## Límites

CI offline no demuestra sincronización Wix Editor, Runtime, entrega Graph, ACL efectiva, conciliación, pagos ni aceptación AEAT. No publicar, no habilitar producción y no alterar módulos `aeat*.js`.


## Baseline funcional histórica y modelo de caja

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Esta referencia histórica no sustituye al HEAD actual ni acredita pruebas online.

El modelo de caja mantiene la misma colección física `MovimientosCaja`. No hay dos colecciones físicas ni una caja unificada. Release comercial permanece **NO-GO**.
