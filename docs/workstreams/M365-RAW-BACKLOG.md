# M365 RAW workstream backlog

Estado independiente: **NO-GO** para integración RAW productiva. No forma parte de los 10 criterios del MVP TPV.
Destino canónico SharePoint: biblioteca `MarianMadrid_RegistroFiscal`, sitio Archivo de Cumplimiento. Mantener datos atómicos sin normalizar/calcular; históricos productivos no se modifican.

## Tareas separadas del MVP TPV

1. **ACL / app-only round-trip:** verificar herencia y permisos efectivos en raíces y descendientes; confirmar Sites.Selected/app-only; ejecutar write/read-back exclusivamente en QA aislado. No inferir ACL efectiva a partir de grants directos parciales.
2. **Power Automate PA-01..PA-05:** verificar conexiones, trigger real, concurrencia e idempotencia; los blueprints/flows manuales o Started no prueban ingestión automática. No habilitar trigger automático hasta allowlist de rutas y claves únicas.
3. **RAW producers / backfill:** verificar productores por dominio, payload atómico, create-only y SHA-256 read-back; acordar alcance histórico antes de cualquier backfill. Mantener captura deshabilitada.

## Gates

- `RAW_SOURCE_CAPTURE_MODE=disabled`.
- `EXTERNAL_INTEGRATION_READ_ONLY=true`.
- No escribir en biblioteca productiva desde pruebas TPV.
- No modificar/eliminar históricos productivos.
- Evidencia de aceptación: ACL efectiva, app-only, round-trip QA, trigger activo, idempotencia concurrente y reconciliación por dominio.
