> **PAUSADO / FUERA DEL MVP FASE 1 — 2026-12-29:** no ejecutar este runbook ni sus comandos PowerShell, pasos de aprovisionamiento, cambios ACL/Entra, configuración de flujos o activación Graph. Los estados de código y tenant corresponden al corte 2026-12-18 y están supersedidos por [STATE-NOW](STATE-NOW.md), [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md) y [Integraciones — alcance y vigencia](integraciones/README.md). El documento se conserva solo como evidencia histórica. **Aviso de código actual:** PR #2223 retiró el gate global SharePoint; el cron horario está activo en código y puede intentar Graph writes si se publica. No despachar ni publicar por este runbook; falta aceptación Runtime/tenant.

# Runbook histórico — Capa Externa Wix + Microsoft 365

**Corte documental:** 2026-12-18 · **Base de código:** `6bf1a51c02f5b1d514218177544d2e7a7584455f` · **Release:** **NO-GO**.  
Este runbook sustituye las instrucciones históricas de provisión y captura. No modifica ni habilita código, secretos, permisos, flujos, publicación o escrituras.

## Estado físico confirmado

- SharePoint: sitio `MarianMadridCumplimiento`; biblioteca canónica `MarianMadrid_RegistroFiscal`.
- Existen las cuatro listas `MM_IntegrationEvents`, `MM_IntegrationReconciliation`, `MM_IntegrationDeadLetter` y `MM_IntegrationHealth`. Están alineadas 1:1 con [SCHEMAS.md](power-automate/SCHEMAS.md), tienen sus cuatro índices únicos y herencia de permisos rota.
- Las diez particiones terminales `2026/12` existen y están vacías: ocho dominios bajo 08, Inventario bajo 06 y Laboral bajo 07.
- Power Automate: todos los flujos antiguos fueron eliminados. Los flujos nuevos PA-01..PA-05 se construyen en una Solución y permanecen OFF hasta completar su revisión.
- Wix Editor: los cinco HTML `#html*.txt` fueron actualizados manualmente; 24/24 servicios duales están verificados en `ServiciosCatalogo`; los seis secretos `MM_GRAPH_*` están presentes por nombre. No implica que sus valores ni Runtime estén validados.

## Flags y límites vigentes

En `src/backend/internalConfig.js`:
- `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false`
- `AEAT_TPV_FISCAL_WRITES_ENABLED = false`
- `STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false`
- `BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED = false`

La exportación C3 documental a SharePoint está habilitada en código; Graph app-only, ACL efectiva, upload/read-back y conciliación Runtime siguen pendientes. En el transporte RAW se conservan sus controles específicos de entrega. La retirada del gate global no modifica la separación AEAT ni equivale a aprobación de producción: **RELEASE continúa NO-GO**. No tocar `src/` en esta PR documental.

## Paso A — Provisionar particiones SharePoint 2027/01

Objetivo: crear las diez particiones `2027/01` en la biblioteca canónica; conservar las diez particiones `2026/12` ya existentes y vacías.

Comando solicitado para el procedimiento operativo:

```powershell
.\scripts\m365\Provision-SharePointMonthlyPartitions.ps1 -Mode Apply -Periods @("2026/12","2027/01")
```

**Compatibilidad del script en la base 6bf1a51c02f5b1d514218177544d2e7a7584455f:** `Provision-SharePointMonthlyPartitions.ps1` declara el parámetro obligatorio `-TenantId` y el parámetro `-Periods`; no declara `-Periods`. Por ello, el comando anterior no es ejecutable tal cual contra el archivo actual. La invocación compatible con el script actual requiere el Tenant ID aprobado y esta forma:

```powershell
.\scripts\m365\Provision-SharePointMonthlyPartitions.ps1 -Mode Apply -TenantId "<TENANT_ID>" -Periods @("2026/12","2027/01")
```

Antes de `Apply`, revisar el resultado de `-Mode Audit`; no asumir que `Apply` es idempotencia suficiente sin leer su salida. El script valida el sitio, el Drive ID y la biblioteca canónica. La discrepancia `-Periods`/ `-Periods` queda documentada; esta PR no modifica el script.

## Paso B — Hardening SharePoint + Entra ID a 0 €

### B1. Permisos append-only para el principal Wix

Crear en SharePoint el nivel personalizado **`Wix_AppendOnly_SinBorrado`**, clonando **Colaborar** y retirando expresamente los permisos **Editar elementos**, **Eliminar elementos** y **Eliminar versiones**. Asignarlo únicamente al principal de integración Wix autorizado, después de validar el grant `Sites.Selected` y el alcance exacto. No asignarlo al grupo general Integrantes.

### B2. Biblioteca y grupo Integrantes

En `MarianMadrid_RegistroFiscal`:
1. Activar versionado principal con límite de **500** versiones.
2. Activar **NoCrawl = true** para excluir la biblioteca del rastreo/Copilot.
3. Retirar el permiso `write` de **Integrantes** en la raíz de la biblioteca y en `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT` y `06_Inventario_y_Stock`. Dejar el grupo con el nivel de lectura aprobado en las raíces operativas y respetar las ACL únicas de 05/07.

### B3. Herramienta PnP

El procedimiento previsto con `Define-SharePointRoles.ps1` requiere PowerShell **7.2**, módulo `PnP.PowerShell` y parámetro `-ClientId`. **Discrepancia del archivo en 6bf1a51c02f5b1d514218177544d2e7a7584455f:** el script actualmente declara `#requires -Version 7.0` y parámetro `-ClientId`, no `-ClientId`; además su lógica gestiona el grupo Integrantes, versionado y NoCrawl, pero no crea el nivel personalizado `Wix_AppendOnly_SinBorrado`. No ejecutar un comando con `-ClientId` contra esta versión: usar la alternativa Web descrita arriba o alinear el script en una PR de código separada. No ocultar esta diferencia ni dar por aplicado el hardening.

### B4. Entra ID

- Habilitar y comprobar **Security Defaults** (MFA) para las cuentas administrativas.
- Crear y probar una cuenta **Break Glass**, con credenciales custodiadas fuera del uso diario, alertas y procedimiento de recuperación.
- Coste incremental objetivo: **0 €**; no contratar add-ons para este hito.

Conservar evidencia de configuración y read-back. No afirmar que ACL, NoCrawl, MFA o Break Glass están aplicados hasta comprobarlos en el tenant.

## Paso C — Power Automate PA-01..PA-05 a 0 €

Crear los flujos dentro de una **Solución** y guardarlos inicialmente **OFF**. Usar solo conectores estándar gratuitos de **SharePoint** y **Child Flows**. Orden de construcción:

1. **PA-04** — Dead Letter (Child Flow).
2. **PA-03** — Document Verify (Child Flow).
3. **PA-01** — Raw Ingest Monitor.
4. **PA-02** — Raw Reconcile.
5. **PA-05** — Health.

Los flujos antiguos ya están eliminados; no restaurarlos. Las cuatro listas técnicas ya están creadas, alineadas con SCHEMAS, con índices únicos y herencia rota.

**Licenciamiento PA-02:** la acción/conector **HTTP requiere Power Automate Premium**. En **Business Standard + Power Automate Free**, PA-02 debe permanecer en modo `SHAREPOINT_OBSERVATION_ONLY`; no configurar la acción HTTP ni simular evidencia Wix. La conciliación real Wix ↔ SharePoint a **0 €** se ejecuta mediante `verifyRawSourceParity` desde **Zona Marian** (WebMethod de lectura/paridad). No elevar permisos ni copiar tokens a Compose/run history.

PA-01..PA-05 permanecen OFF hasta validar propietarios, conexiones, allowlists, límites de concurrencia, idempotencia, permisos de listas y resultados de pruebas. Power Automate no crea, mueve, modifica ni elimina archivos/carpetas RAW; Wix/Graph conserva la responsabilidad de transporte de archivos.

## Paso D — Wix Secrets y Test Site

### D1. Wix Secrets Manager

Cargar los siguientes secretos pendientes, sin revelar sus valores en chat, código o logs:

- `MM_FISCAL_ISSUER_CONFIG`: JSON con exactamente las 12 claves admitidas por el resolver fiscal: `nifEmisor`, `razonSocial`, `domicilioFiscal`, `softwareName`, `softwareVersion`, `softwareId`, `installationNumber`, `verifactuOnlyUse`, `multiTaxpayerUse`, `multipleTaxpayersIndicator`, `fechaInicioVerifactu` y `series`.
- No provisionar `MM_RAW_RECONCILE_API_TOKEN`: no existe consumidor backend verificable ni export `get_rawSourceReconcile` en el repositorio inspeccionado. Reabrir solo junto con implementación y contrato autenticado.

Los seis `MM_GRAPH_*` ya están presentes por nombre; verificar sus valores mediante una prueba funcional sanitizada, sin leerlos ni imprimirlos.

### D2. Checkout y retorno de reservas

Verificar en Wix Editor la ruta `/confirmacion-reserva` **solo si se va a utilizar como retorno directo de Cart V2**. No asumir que Cart V2 redirige allí por defecto: comprobar la configuración y el recorrido real del checkout antes de documentar esa ruta como activa.

### D3. Test Site

1. Ejecutar `.github/workflows/wix-preview-sandbox-tpv.yml` en modo **`read-only`** primero.
2. Revisar identidad, destino Test Site, SHA/runtime, errores y ausencia de escrituras.
3. Solo después, con autorización de ventana QA, cliente QA aprobado, automatizaciones/notificaciones protegidas y pagos ficticios, ejecutar modo **`e2e`**.
4. Verificar los resultados y deltas CMS/SharePoint; no inferir aceptación por CI offline.

No publicar Wix, no activar producción, no abrir pagos reales ni remisiones AEAT. El release permanece **NO-GO** hasta cerrar todos los gates y obtener aceptación independiente.


## Addendum — ejecución real M365 2026-12-18

La conexión Power Automate SharePoint está Connected como `admin@marianmadrid.es`. El inventario administrativo del entorno Default devuelve cero flujos. No se han creado PA-01..PA-05; no existe read-back de estado OFF ni de referencias de conexión. El identificador de solución facilitado sigue siendo el literal `{PEGAR_UNIQUE_NAME_DE_LA_SOLUCION}`, no un Unique Name válido. No crear en Default Solution ni en otra solución por inferencia.

Los GUID actuales devueltos por SharePoint para las listas son Events `60c686d6-bd3e-4701-b5f7-ffd4c543e060`, Reconciliation `819ecc1a-621a-4af7-bb58-f5f028970eb2`, DeadLetter `818151b5-b90f-4835-9121-fe8e262baddf`, Health `b05eea01-5c64-4a66-9d2a-c31b2ce56b2b`; biblioteca list ID `e5041520-5d71-46fa-9553-cb2c74faaf01`, drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`. Los GUID históricos de esta guía no coinciden con la enumeración actual y requieren reconciliación antes de construir flujos.

Los cinco registros `SIM-PA-20261217-01` (Events 1, Reconciliation 2, DeadLetter 1, Health 1) se conservan como línea base. No se han borrado. El operador informa que el aprovisionamiento `2027/01` se ejecutó o está en curso localmente; no se ha realizado read-back en esta sesión y no se utiliza el conector de carpetas.

**NoCrawl** controla rastreo/indexación de búsqueda, no acceso de Copilot ni seguridad de documentos. La seguridad corresponde a las ACL/permisos efectivos de SharePoint. NoCrawl y ACL no fueron revalidados en esta lectura. PA-02 se mantiene `SHAREPOINT_OBSERVATION_ONLY`, sin HTTP Premium. RELEASE NO-GO.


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