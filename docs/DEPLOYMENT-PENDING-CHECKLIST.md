# Checklist de despliegue — Capa Externa Wix + M365

**Corte:** 2026-12-18 · **Base:** `6bf1a51c02f5b1d514218177544d2e7a7584455f` · **Release:** **NO-GO**.  
Los checks marcados completados reflejan hitos físicos comunicados y confirmados por el operador; no se convierten en prueba de Runtime.

## 1. SharePoint — completado

- [x] Biblioteca canónica: `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal`.
- [x] `MM_IntegrationEvents` creada (GUID `0a0f40bc-854b-4082-a6e8-e38a6fef50ac`).
- [x] `MM_IntegrationReconciliation` creada (GUID `50c0034f-31f1-421f-8534-70cc95d729f1`).
- [x] `MM_IntegrationDeadLetter` creada (GUID `86ce3f70-3fc9-47fd-b21e-74d4a7750550`).
- [x] `MM_IntegrationHealth` creada (GUID `5a63166d-599a-42a6-9b31-657ee52aa493`).
- [x] Cuatro listas alineadas 1:1 con [SCHEMAS.md](power-automate/SCHEMAS.md), cuatro índices únicos y herencia de permisos rota.
- [x] Diez rutas mensuales `2026/12` creadas y vacías.
- [ ] Crear las diez rutas `2027/01` mediante el aprovisionador mensual y comprobar read-back.

## 2. SharePoint / Entra — hardening pendiente

- [ ] Crear el nivel personalizado `Wix_AppendOnly_SinBorrado` clonando Colaborar y quitando Editar elementos, Eliminar elementos y Eliminar versiones.
- [ ] Aplicar el nivel solo al principal Wix autorizado; no conceder escritura a Integrantes.
- [ ] Retirar `write` de Integrantes en la raíz de biblioteca y raíces 01, 02, 03, 04 y 06.
- [ ] Configurar versionado = 500 y `NoCrawl=true` en `MarianMadrid_RegistroFiscal`.
- [ ] Habilitar/comprobar Security Defaults (MFA).
- [ ] Crear y probar cuenta Break Glass.
- [ ] Obtener read-back de roles, herencia, versionado, NoCrawl y Entra ID.

**Herramientas y discrepancias:** `Define-SharePointRoles.ps1` requiere revisión de su interfaz antes de Apply: en base `6bf1a51c02f5b1d514218177544d2e7a7584455f` declara `#requires -Version 7.0` y `-ClientId`, no la interfaz prevista `-PnPClientId`/PowerShell 7.2; tampoco crea el rol append-only. La alternativa SharePoint Web está descrita en [runbook](OPERATOR-RUNBOOK-PHASE1-WIX-M365.md). El aprovisionador mensual declara `-Periods` y `-TenantId`, no `-Months`; usar la invocación compatible documentada en el runbook.

## 3. Power Automate — 0 €

- [x] Eliminar todos los flujos antiguos.
- [ ] Crear PA-01..PA-05 dentro de una Solución y mantenerlos OFF.
- [ ] Orden: PA-04 → PA-03 → PA-01 → PA-02 → PA-05.
- [ ] Usar conectores estándar gratuitos SharePoint + Child Flows.
- [ ] PA-02 en `SHAREPOINT_OBSERVATION_ONLY` con Business Standard + Power Automate Free; HTTP requiere Premium.
- [ ] Conciliación real Wix ↔ SharePoint a 0 € mediante `verifyRawSourceParity` desde Zona Marian.
- [ ] Revisar triggers, conexiones, permisos, allowlists, retries, concurrencia e idempotencia antes de activar.

## 4. Wix

- [x] Cinco `#html*.txt` actualizados manualmente en Wix Editor (Draft).
- [x] 24/24 servicios duales verificados en `ServiciosCatalogo`.
- [x] Seis secretos `MM_GRAPH_*` presentes por nombre.
- [ ] Cargar `MM_FISCAL_ISSUER_CONFIG` con sus 12 claves admitidas: `nifEmisor`, `razonSocial`, `domicilioFiscal`, `softwareName`, `softwareVersion`, `softwareId`, `installationNumber`, `verifactuOnlyUse`, `multiTaxpayerUse`, `multipleTaxpayersIndicator`, `fechaInicioVerifactu`, `series`.
- [ ] Cargar `MM_RAW_RECONCILE_API_TOKEN`.
- [ ] Verificar `/confirmacion-reserva` si se usa como retorno directo de Cart V2.
- [ ] Ejecutar `wix-preview-sandbox-tpv.yml` en orden `read-only` → `e2e`; guardar informes y read-back.

## 5. GitHub / Release

- [ ] Mantener PR #1475 en curso, sin modificarla desde la PR documental.
- [ ] Completar Test Site E2E y reconciliar deltas CMS/SharePoint.
- [ ] Mantener escritores AEAT/TPV fiscal, legacy caja y fichaje deshabilitados.
- [ ] Mantener **RELEASE: NO-GO** hasta que todos los gates tengan evidencia y aceptación independiente.
