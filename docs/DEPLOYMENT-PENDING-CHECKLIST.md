# Checklist de despliegue MVP — operador

**Corte de referencia:** 17/12/2026. Main consolidada mediante PR #1433; baseline técnica previa `a211a5e939664298af9534729c16fc14ddf5478b`.  
**CI:** Backend offline, Documentation y Secret scanning SUCCESS en la baseline; repetir/consultar los runs del SHA que se vaya a probar.  
**Release:** **NO-GO** para publicación/producción. Esta lista cubre únicamente la ejecución controlada pendiente.

## 1. Wix Editor / Preview / Runtime

- [ ] Sincronizar Velo desde el SHA aprobado para la ventana de pruebas y verificar read-back de los archivos; registrar ese SHA en la evidencia.
- [ ] Confirmar en Wix que el sitio sigue en Draft; no publicar.
- [ ] Ejecutar pruebas autenticadas de CMS/identidad y Playwright read-only para reservas simple/dual y TPV; no crear/cancelar reservas, cobrar, reembolsar ni disparar notificaciones.
- [ ] Guardar evidencia con SHA, identidad, trazas y confirmación de cero escrituras comerciales.
- [x] Los cinco archivos `#html*.txt` de `main` están sincronizados en Wix Editor y permanecen en `Draft` (confirmación del operador). Revalidar SHA/read-back antes de Preview; no publicar.

## 2. Microsoft 365 / SharePoint

- [x] Retirados el aprovisionador `Provision-MarianaMadridRawQaTree.ps1` y los workflows QA/preflight heredados: son no-op y no conectan a Graph ni crean carpetas.
- [x] Actualizado `Define-SharePointRoles.ps1`: raíz de biblioteca + carpetas 01, 02, 03, 04, 06 y 08; retira `Contribute`/`Write` de Integrantes, versionado mayor 500 y `NoCrawl=true`, con read-back en `-Apply`.
- [x] Creado `Provision-SharePointMonthlyPartitions.ps1` con `-Mode Audit | Apply`, PowerShell 5.1/7 y rutas canónicas de `sharePointGraph.js::isAllowedRawFolderPath` (sin `_QA_SINTETICO`).
- [ ] Operador: ejecutar primero `Define-SharePointRoles.ps1` sin `-Apply` (PLAN_ONLY) con `SiteUrl` y `ClientId` verificados; revisar el informe. Aplicar solo con aprobación expresa y comprobar ACL efectiva/herencia después.
- [ ] Operador: ejecutar `Provision-SharePointMonthlyPartitions.ps1 -Mode Audit` con tenant autorizado; revisar todas las rutas y periodos 2026/12 y 2027/01. Ejecutar `-Mode Apply` solo tras aprobación y read-back.
- [ ] Verificar grant app-only `Sites.Selected`, herencia efectiva, grupos anidados, versionado/retención y permisos de escritura por dominio. Los scripts no sustituyen esa auditoría.

## 3. Power Automate

- [x] Los flujos antiguos de Power Automate del entorno `marianmadrid (default)` han sido eliminados; el entorno parte de cero (confirmación del operador).
- [x] Las listas `MM_IntegrationEvents`, `MM_IntegrationReconciliation`, `MM_IntegrationDeadLetter` y `MM_IntegrationHealth` están creadas, alineadas con `docs/power-automate/SCHEMAS.md` y con herencia de permisos rota.
- [ ] Crear únicamente los nuevos flujos aprobados desde el diseño PA-01..PA-05; revisar Flow ID, trigger, allowlist de rutas canónicas, acciones, propietario, conexiones, retries, concurrencia, idempotencia y escritor efectivo antes de activar.
- [ ] Verificar PA-01..PA-05 contra `POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md` v1.2: no `_QA_SINTETICO`, no creación de carpetas, no escrituras de archivos, laboral bajo `07/AAAA/Registros_Horarios_Mensuales/MM`.
- [x] Implementado en `main` el endpoint GET-only versionado `get_rawSourceReconcile`, autenticado por `MM_RAW_RECONCILE_API_TOKEN`, lectura fuerte y respuesta minimizada con join de recibos.
- [ ] Provisionar `MM_RAW_RECONCILE_API_TOKEN` en Wix Secrets Manager, sincronizar el backend en Wix Draft/Preview y probar 401/403, paginación, filtros, minimización y read-back autenticado. No publicar ni declarar conciliación Runtime hasta aprobación.
- [ ] Comprobar que las listas técnicas propuestas existen y tienen columnas/índices/permisos aprobados antes de permitir que PA escriba en ellas.

## 4. Fiscalidad / AEAT

- [x] `src/backend/aeat*.js` y `services/aeat_validator/` se mantienen intactos en las micro-PR #1449–#1451 y en esta limpieza.
- [x] `inventory` y `documents` quedan diferidos fuera de MVP v1. El llamador TPV existente conserva su llamada gated a `aeatTpvEmission`; no se incorpora un productor RAW de facturas ni se habilitan escrituras AEAT.

- [ ] Completar contraste oficial de XSD, algoritmo, firma, hash, QR, numeración y reglas SIF/Veri*Factu.
- [ ] Completar mapeo de campos obligatorios desde productores Wix reales y validar ledger/outbox/compensaciones en entorno aislado.
- [ ] Mantener `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`, `AEAT_TPV_FISCAL_WRITES_ENABLED=false` y `LEGACY_CAJAS_FISCAL_WRITES_ENABLED=false`.

## 5. Aprobación y cutover

- [ ] Revisar permisos, secretos, automatizaciones, jobs y efectos externos.
- [ ] Obtener aprobación expresa del propietario y responsables fiscales/operativos antes de cualquier cambio de producción.
- [ ] Publicar o habilitar componentes individualmente solo después de cerrar todos los gates y documentar evidencia.

## Invariantes de seguridad

```text
RAW_SOURCE_CAPTURE_MODE = "disabled"
EXTERNAL_INTEGRATION_READ_ONLY = true
AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED = false
AEAT_TPV_FISCAL_WRITES_ENABLED = false
LEGACY_CAJAS_FISCAL_WRITES_ENABLED = false
STAFF_CLOCKING_CONFIG.WRITES_ENABLED = false
RELEASE = NO-GO
```

No ejecutar escrituras comerciales, captura RAW, entrega Graph, remisión AEAT ni publicación como parte de esta checklist.
