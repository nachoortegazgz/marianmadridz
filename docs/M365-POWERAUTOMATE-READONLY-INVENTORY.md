> **Rectificación de arquitectura — 2026-12-22:** este documento sirve exclusivamente como runbook de inventario Power Platform de solo lectura. El contrato de funciones PA y de integración está en [WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md). PA no es writer ni lector directo de Wix. No interpretar este inventario como configuración real de flows o autorización para modificarlos.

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

Comparar las definiciones de flows solo con la sección 4.7 de [WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md). El contrato actual prohíbe que Power Automate lea Wix, cree/actualice libros, escriba documentos fuente, reintente el writer Graph o haga write-back a Wix. Los flows permitidos son observación de metadatos, alertas y conciliación de manifests ya exportados. No consultar ni conciliar una RawSourceOutbox como contrato vigente.

El inventario administrativo no demuestra definición, trigger, conexión, ejecución ni permiso real. PA-01..PA-05 son nombres lógicos del diseño, no flujos tenant verificados. Si una acción requiere conector Premium, no asumir que M365 Business Standard lo incluye; dejarla fuera o resolverla en backend Wix/Graph. La conciliación solo se declara completa cuando coteja manifests/IDs/hashes con SharePoint y la evidencia del writer, no por propiedades del trigger aisladas.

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
