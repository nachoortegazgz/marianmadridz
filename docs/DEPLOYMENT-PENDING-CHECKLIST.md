> **Supersedida como checklist operativa:** el cuerpo histórico de este documento refleja una arquitectura RAW/Outbox + Power Automate writer y configuraciones de diciembre anteriores. No ejecutar sus pasos marcados [x]/[ ] ni crear PA-01..PA-05. La autoridad actual es [STATE-NOW](STATE-NOW.md), [arquitectura Wix → M365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) y [backlog atómico](architecture/EXTERNAL-REGISTRY-PENDING-TASKS-2026-12-22.md). Se conserva el cuerpo antiguo como evidencia histórica pendiente de archivado; no prueba el tenant actual ni autoriza cambios.

---


## Estado vigente — corte 2026-12-30 (esta sección prevalece sobre los checks históricos inferiores)

### COMPLETADO / VERIFICADO
- [x] [OPERADOR — evidencia externa aportada] Particionado mensual M365: 28 rutas declaradas PRESENT para 2026/12 y 2027/01; el read-back Graph previo confirma rutas representativas de cierres Z, Facturas y Ejecuciones.
- [x] [OPERADOR — evidencia externa aportada] Entra app `Sites.Selected` exclusivo y grant de sitio `write` verificado por `Verify-SiteGrant.ps1`.
- [x] [OPERADOR — evidencia externa aportada] Preflight Capa 3 desde Wix Runtime: `identityValid=true`, `reachable=true`, HTTP 200.
- [x] [PR #2374, CI pendiente] El cambio elimina el interruptor global; el runner incremental general y el cron horario están autorizados por el propietario. Hasta integrar, main conserva ENABLED=true. Runtime/Graph upload-readback pendientes.
- [x] [OPERADOR — evidencia externa aportada] Política de reservas simplificada: canales PRESENCIAL y ONLINE, depósito 0 EUR, confirmación presencial sin pasarela y online por Checkout.
- [x] [HISTORIAL DE IMPLEMENTACIÓN] Soporte de cobro TPV POS para reservas presenciales sin pedido previo, seguridad de modales y exportaciones CSV integrados en ramas principales según registro de PRs; Runtime autenticado pendiente.

### PENDIENTE OPERATIVO — bloquea RELEASE GO
- [ ] Pegar la versión vigente de `#htmlTPV.txt` en Wix Editor, página `/tpv`, guardar y comprobar visualmente en Preview/Runtime. Publicar solo tras autorización expresa de cutover.
- [ ] Inicializar singleton `CAJA_PRINCIPAL` en `CajaActual` (0→1 registro) después de recuento físico y confirmación del responsable; no insertar el saldo de referencia automáticamente.
- [ ] Corregir en Wix Editor el binding de la página/booking widget para que el widget F1 corresponda a `Balayage Signature (Degradado Natural)`; último run PR #2244 terminó `BOOKING_QA_WRONG_SERVICE` antes del submit. Después repetir campaña QA con marcador `PRUEBA-AAAAMMDD-XXXXXXX`; comprobar F1/F2, My Bookings, persistencia/read-back y ausencia de pagos/notificaciones no autorizados. No se creó reserva en los intentos ejecutados.
- [ ] Ejecutar limpieza controlada de los cuatro elementos QA identificados en el informe de auditoría, con procedimiento de cutover y retención; no borrar desde ChatGPT ni modificar ACL de Auditoría.
- [ ] Revalidar roles TPV, cierre Z, conciliación y widgets en Runtime autenticado.

**Invariantes:** `RELEASE: NO-GO`; AEAT/Veri*Factu permanece en `TEST_EXTERNAL`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y `PRODUCTION_APPROVED=false`. El writer general SharePoint está autorizado por el propietario; PR #2374 elimina el latch global pero sigue pendiente de merge. Runtime/Graph read-back sigue pendiente. Esta autorización no activa PA-01..PA-05 ni otros writers.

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

**Herramientas y discrepancias:** `Define-SharePointRoles.ps1` requiere revisión de su interfaz antes de Apply: en base `6bf1a51c02f5b1d514218177544d2e7a7584455f` declara `#requires -Version 7.0` y `-ClientId`, no la interfaz prevista `-ClientId`/PowerShell 7.2; tampoco crea el rol append-only. La alternativa SharePoint Web está descrita en [runbook](OPERATOR-RUNBOOK-PHASE1-WIX-M365.md). El aprovisionador mensual declara `-Periods` y `-TenantId`, no `-Periods`; usar la invocación compatible documentada en el runbook.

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


## Addendum — live verification 2026-12-18 (supersedes prior identifiers/status where different)

- [x] Power Automate admin inventory checked: 0 flows visible in the Default environment. PA-01..PA-05 are not created.
- [ ] Supply the actual unmanaged solution Unique Name. The provided `{PEGAR_UNIQUE_NAME_DE_LA_SOLUCION}` is a placeholder and cannot be used.
- [x] SharePoint connection read-back: Connected as `admin@marianmadrid.es`.
- [x] Four technical lists found; use current live GUIDs: Events `60c686d6-bd3e-4701-b5f7-ffd4c543e060`; Reconciliation `819ecc1a-621a-4af7-bb58-f5f028970eb2`; DeadLetter `818151b5-b90f-4835-9121-fe8e262baddf`; Health `b05eea01-5c64-4a66-9d2a-c31b2ce56b2b`. Earlier GUIDs in this document set do not match the live list inventory and must not be used until reconciled.
- [x] Preserved live simulation baseline: 1 / 2 / 1 / 1 records, all tagged `SIM-PA-20261217-01`; do not delete.
- [ ] Read back list ACL inheritance, effective permissions, NoCrawl, and the 2027/01 partitions. The operator is handling local partition provisioning; do not use the folder connector.
- [ ] Build PA-04 → PA-03 → PA-01 → PA-02 → PA-05 in the confirmed solution, all OFF, then read back state, connection references, owners, trigger, and current SharePoint IDs.

**NoCrawl clarification:** this is a search crawl/indexing setting, not a security control against Copilot. Effective SharePoint ACLs/permissions enforce access. NoCrawl itself was not read back in this session. **RELEASE: NO-GO**.


## Reconciliación conectada — 2026-12-22

Esta sección supersede cualquier estado/identificador anterior que discrepe. La evidencia distingue inventario documental, lectura efectiva y elementos no verificables:

- Power Automate: el inventario actual no pudo ejecutarse porque FlowStudio devolvió el límite MCP Starter 100/100, 0 llamadas restantes. No se afirma un estado live actual de PA-01..PA-05. Último read-back admin disponible (2026-12-18): PA-02 1025e1f2-d07a-ca1e-3a70-88feb0177d1c, PA-03 28f4d409-9c3b-4db6-1ab0-b3db774c2c03 y PA-05 8634131e-c739-ced0-7ef6-632b81772396 estaban Stopped; PA-01 y PA-04 no estaban creados. La documentación anterior que dice 0 flows o tres flows es un snapshot fechado, no estado live de hoy. PA-01/PA-04 se especifican en el repositorio, pero no se declaran desplegados.
- GUID actuales: MM_IntegrationEvents 60c686d6-bd3e-4701-b5f7-ffd4c543e060; MM_IntegrationReconciliation 819ecc1a-621a-4af7-bb58-f5f028970eb2; MM_IntegrationDeadLetter 818151b5-b90f-4835-9121-fe8e262baddf; MM_IntegrationHealth b05eea01-5c64-4a66-9d2a-c31b2ce56b2b; lista MarianMadrid_RegistroFiscal e5041520-5d71-46fa-9553-cb2c74faaf01; Drive ID b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B.
- Particiones: 2026/12 read-back 10/10; 2027/01 read-back 0/10. El script de provisión usa -Periods, sin el parámetro Months.
- Permisos Integrantes: write en raíces 01–04 y 06, read en 08. No afirmar hardening aplicado. Define-SharePointRoles.ps1 recibe -ClientId, sin el parámetro PnPClientId; su Apply no crea el rol append-only Wix.
- Identidad QA Wix: contacto único por email+tlf, display Nacho Ortega, Contact ID 8ab85259-018b-4efe-a988-97dfa2cf6a87, email nachoortegazgz@gmail.com, teléfono +34666724634; Member APPROVED. Reservas: 0 activas; 23 canceladas históricas, de las cuales 2 conservan paymentStatus=PAID. No se modificó contacto ni reservas.
- Límite operativo: FlowStudio MCP Starter 100/100 agotado; no se pudieron consultar ni modificar flows. No confundir contratos versionados con despliegue tenant.
- Gates: PA-01..PA-05 deben permanecer OFF/Stopped al crearse. Sin conectores HTTP/Premium. No se autoriza ni infiere activación, notificaciones, escritura RAW, writer externo ni efecto fiscal. RELEASE: NO-GO.

### Parámetros operativos canónicos
- Provision-SharePointMonthlyPartitions.ps1: -Mode Audit|Apply -TenantId <GUID> -Periods @('2027/01').
- Define-SharePointRoles.ps1: -SiteUrl <canonical> -ClientId <APP-REGISTRATION-GUID> -Tenant marianmadrid.onmicrosoft.com -LibraryName MarianMadrid_RegistroFiscal; -Apply solo tras revisar preflight. El script configura Integrantes Read y versionado/NoCrawl, pero no crea el rol Wix append-only.

### Contratos PA-01 / PA-04
Los contratos cerrados y el manifiesto están en PA-01-PA-04-APPLY-MANIFEST.json, PA-01-MM-Raw-Ingest-Monitor.md y PA-04-MM-Raw-DeadLetter.md. PA-01 admite diez rutas canónicas y periodos explícitos 2026/12 o 2027/01; valida ruta relativa y segmentos exactos. PA-04 valida allowlist cerrada, minimiza datos y deduplica. Son artefactos preparados para aplicación, no prueba de que los flows estén importados o guardados en el tenant.