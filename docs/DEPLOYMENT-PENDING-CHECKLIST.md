# Checklist de despliegue MVP — operador

**Corte de referencia:** 17/12/2026. Main consolidada mediante PR #1433; baseline técnica previa `a211a5e939664298af9534729c16fc14ddf5478b`.  
**CI:** Backend offline, Documentation y Secret scanning SUCCESS en la baseline; repetir/consultar los runs del SHA que se vaya a probar.  
**Release:** **NO-GO** para publicación/producción. Esta lista cubre únicamente la ejecución controlada pendiente.

## 1. Wix Editor / Preview / Runtime

- [ ] Sincronizar Velo desde el SHA aprobado para la ventana de pruebas y verificar read-back de los archivos; registrar ese SHA en la evidencia.
- [ ] Confirmar en Wix que el sitio sigue en Draft; no publicar.
- [ ] Ejecutar pruebas autenticadas de CMS/identidad y Playwright read-only para reservas simple/dual y TPV; no crear/cancelar reservas, cobrar, reembolsar ni disparar notificaciones.
- [ ] Guardar evidencia con SHA, identidad, trazas y confirmación de cero escrituras comerciales.

## 2. Microsoft 365 / SharePoint

- [ ] Ejecutar `Provision-MarianaMadridRawQaTree.ps1 -Mode VerifyOnly` y revisar el informe. El modo Apply solo se autoriza tras validar el destino canónico, grant app-only y rutas previstas.
- [ ] Ejecutar `Define-SharePointRoles.ps1` en modo preview; comprobar grupo, rol y alcance. Usar `-Apply` solo tras aprobación específica y read-back posterior.
- [ ] Verificar permisos efectivos, app-only `Sites.Selected`, versionado/retención y rutas QA; conservar JSON de evidencia.
- [ ] Ejecutar el workflow protegido de preflight/provisión solo con Environment, reviewers, certificado y confirmación requeridos configurados. No crear diez raíces físicas: el router define diez dominios lógicos sobre ocho raíces.

## 3. Power Automate

- [ ] Ejecutar `scripts/m365/Export-PowerAutomateInventory.ps1` con MFA y guardar el informe sanitizado.
- [ ] Revisar PA-01…PA-05: trigger, acciones, propietario, conexiones, retries, concurrencia, idempotencia y escritor efectivo. No activar ni desactivar flujos durante el inventario.

## 4. Fiscalidad / AEAT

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
