# Procedimiento histórico supersedido — provisión SharePoint

<badge>NO EJECUTAR</badge>

Este documento se conserva únicamente por trazabilidad de una propuesta anterior de provisión. Sus comandos, cuenta prevista, scripts, supuestos de permisos y afirmaciones de creación de carpetas no son instrucciones vigentes.

## Destino vigente
El único destino del proyecto es el sitio `MarianMadridCumplimiento` y la biblioteca `MarianMadrid_RegistroFiscal`. No se utiliza la biblioteca `Documentos`/`Documents` ni el sitio `marianmadrid-QA-Sintetico-Integraciones`.

La propuesta anterior de crear `_QA_SINTETICO` en la biblioteca canónica queda como decisión de diseño pendiente de comprobación física y ACL; no debe ejecutarse automáticamente. La ubicación QA debe mantenerse dentro del sitio/biblioteca canónicos, separada del histórico mediante rutas y permisos aprobados.

## Evidencia de acceso ya comunicada
- El propietario confirmó previamente consentimiento de aplicación, permisos app-only y configuración `Sites.Selected: write`; el grant histórico del sitio externo no es transferible al sitio canónico.
- El propietario comunicó el 2026-12-13 que los dos perfiles SharePoint fueron reconectados y sus permisos aumentados.
- Sigue pendiente verificar el acceso efectivo actual de ambos perfiles y el grant de la aplicación en el sitio canónico. No repetir la reconexión o el consentimiento sin detectar cambio de principal/tenant/aplicación.

## No ejecutar
No ejecutar `Provision-MarianaMadridFiscalFolders.ps1` ni instrucciones de esta propuesta como procedimiento vigente. No crear carpetas, listas, bibliotecas, ACL ni cambiar históricos con base en este archivo.

## Secuencia correcta
1. Consultar [STATE-NOW](../STATE-NOW.md).
2. Verificar las ocho raíces ya enumeradas; no recrearlas.
3. Verificar perfiles reconectados y permisos efectivos en el sitio canónico.
4. Verificar grant app-only del sitio canónico.
5. Aprobar ubicación QA y ACL antes de cualquier provisión.
6. Mantener el writer bloqueado hasta E2E sintético y read-back SHA-256.

Ver [auditoría de reconciliación documental](../audits/2026-12-13-DOCUMENTATION-RECONCILIATION.md).
