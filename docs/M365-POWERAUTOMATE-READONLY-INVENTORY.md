> **REFERENCIA HISTÓRICA / PAUSADA — 2026-12-29:** este inventario no autoriza operaciones Power Platform. PR #2223 retiró el gate global SharePoint; el cron puede intentar Graph writes si se publica, aunque este inventario sea read-only. No autenticar ni ejecutar acciones sin alcance y autorización específicos. Consultar [Integraciones — alcance y vigencia](integraciones/README.md) y [STATE-NOW](STATE-NOW.md).

# Power Automate — inventario administrativo de solo lectura

## Objetivo

Inventariar los flujos y conexiones del entorno predeterminado `marianmadrid (default)` antes de modificar o retirar automatizaciones. El script `scripts/m365/Export-PowerAutomateInventory.ps1` usa únicamente cmdlets administrativos `Get-*` para obtener:

- Entorno objetivo y metadatos básicos.
- Identificador, nombre, estado disponible y marcas de creación/modificación de cada flujo.
- Roles de propietario de cada flujo.
- Nombre, conector, creador y estado disponible de cada conexión.

No exporta definiciones de flujo, valores de conexión, tokens, contraseñas ni secretos. No habilita/deshabilita flujos, no modifica propietarios, conexiones, DLP ni permisos.

## Requisitos y ejecución

- Windows PowerShell 5.1 (no PowerShell 7 para estos módulos heredados).
- Permiso de Power Platform Administrator o Environment Admin sobre el entorno.
- Cuenta autorizada con MFA; la autenticación es interactiva. No introducir contraseñas en el script ni en variables de entorno.
- El módulo `Microsoft.PowerApps.Administration.PowerShell` se instala en CurrentUser si no existe.

Ejecutar desde una consola Windows PowerShell 5.1:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\scripts\m365\Export-PowerAutomateInventory.ps1 -EnvironmentName 'Default-f1524d4e-8509-4e25-b280-dc69d338c1f5' -ReportPath '.\artifacts\m365-powerautomate-inventory.json'
```

El informe JSON contiene únicamente metadatos permitidos y un bloque `Safety` que declara explícitamente que no se exportaron definiciones/secretos ni se cambiaron estados, conexiones o permisos. Guardar el artefacto en la ubicación de auditoría aprobada; no subir exportaciones de definición de flujo ni secretos al repositorio.

## Contrato de conciliación con la biblioteca actual (17-12-2026)

Comparar cada definición exportada con `docs/architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md` v1.2. La biblioteca canónica no contiene `_QA_SINTETICO`; no permitir creación de carpetas ni acciones Create/Update/Move/Delete file. La ruta laboral es `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM`. Las ocho rutas operativas restantes se agrupan bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`; inventario está bajo `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente`.

PA-01 puede validar la ruta y observar propiedades, pero no deducir `occurredAt`, `eventKey` ni `contentChecksum` desde el trigger properties-only salvo que el writer los exponga mediante metadatos certificados. PA-02 necesita un endpoint Wix autenticado GET-only para conciliar RawSourceOutbox. Si ese endpoint no existe, el resultado debe etiquetarse `SHAREPOINT_OBSERVATION_ONLY`, nunca como conciliación Wix↔SharePoint completa.

## Procedimiento de auditoría PA-01…PA-05

1. Ejecutar el inventario y conservar el JSON.
2. Identificar propietario, co-propietarios y estado de cada flujo, especialmente `Wix Fiscal España` y `Gestor Wix Microsoft`.
3. Revisar manualmente en Power Automate el trigger, acciones, referencias de conexión, destino, reintentos, concurrencia, idempotencia y escritor final. El inventario no extrae la definición ni prueba la ejecución.
4. Confirmar que Wix sigue siendo SSOT y único escritor RAW autorizado. Power Automate debe limitarse a alertas, conciliación y estados auxiliares; no crear un segundo escritor ni hacer writeback a Wix.
5. No activar, desactivar, borrar, reasignar propietarios ni cambiar conexiones como parte de esta auditoría. Cada cambio posterior requiere plan, revisión y aprobación separados.

## Referencias oficiales

- [Get-AdminFlow](https://learn.microsoft.com/powershell/module/microsoft.powerapps.administration.powershell/get-adminflow)
- [Get-AdminFlowOwnerRole](https://learn.microsoft.com/powershell/module/microsoft.powerapps.administration.powershell/get-adminflowownerrole)
- [Get-AdminPowerAppConnection](https://learn.microsoft.com/powershell/module/microsoft.powerapps.administration.powershell/get-adminpowerappconnection)
- [Get-AdminPowerAppEnvironment](https://learn.microsoft.com/powershell/module/microsoft.powerapps.administration.powershell/get-adminpowerappenvironment)
- [PowerShell support for Power Apps and Power Automate](https://learn.microsoft.com/power-platform/admin/powerapps-powershell)

**Estado:** script y contrato offline preparados en repositorio; no ejecutado contra el tenant. La auditoría real PA-01…PA-05 sigue pendiente.
