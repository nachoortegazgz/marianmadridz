> **FUERA DEL MVP FASE 1 — PAUSADO (2026-12-29):** no reactivar tareas de ACL, app-only, Power Automate, RAW, uploads ni backfill. Este backlog no constituye autorización de ejecución. Consultar [Integraciones — alcance y vigencia](../integraciones/README.md).

> **RETIRADO — 2026-12-22:** este backlog M365-RAW queda cerrado/supersedido por decisión del propietario. No reactivar RawSourceOutbox, sidecars, recovery, parity ni los flujos PA-RAW. La fuente son las colecciones Wix originales; el exportador directo Wix/Graph queda pendiente. Power Automate solo alertas/conciliación. RawSourceOutbox fue eliminada de CMS (DELETE 200; GET 404 WDE0025) tras confirmar 0 filas. Consultar STATE-NOW y la arquitectura técnica vigente.

# M365 RAW workstream backlog

Estado independiente: **NO-GO** para integración RAW productiva. No forma parte de los 10 criterios del MVP TPV.
Destino canónico SharePoint: biblioteca `MarianMadrid_RegistroFiscal`, sitio Archivo de Cumplimiento. Mantener datos atómicos sin normalizar/calcular; históricos productivos no se modifican.

## Tareas separadas del MVP TPV

1. **ACL / app-only round-trip:** verificar herencia y permisos efectivos en raíces y descendientes; confirmar Sites.Selected/app-only; ejecutar write/read-back exclusivamente en QA aislado. No inferir ACL efectiva a partir de grants directos parciales.
2. **Power Automate PA-01..PA-05:** verificar conexiones, trigger real, concurrencia e idempotencia; los blueprints/flows manuales o Started no prueban ingestión automática. No habilitar trigger automático hasta allowlist de rutas y claves únicas.
3. **RAW producers / backfill:** verificar productores por dominio, payload atómico, create-only y SHA-256 read-back; acordar alcance histórico antes de cualquier backfill. Los call sites existen parcialmente, pero la ruta predeterminada no persiste porque el writer no inyecta adaptador Outbox.

## Gates efectivos y criterio de aceptación

- Los latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` fueron retirados; no tratarlos como configuración runtime vigente.
- La ruta actual del writer fuerza `synthetic-qa`, pero no dispone de adaptador Outbox por defecto. No habilitar un writer real como solución aislada.
- No escribir en biblioteca productiva desde pruebas TPV ni modificar/eliminar históricos productivos.
- Antes de conectar captura: resolver autorización del hook `RawSourceOutbox`, aislamiento Sandbox/Live, captura local sintética, adapter duradero, ACL/app-only, transporte separado y read-back SHA-256.
- Evidencia de aceptación: insert/read-back Wix, idempotencia concurrente, Graph create-only, hash verificado, ACL efectiva, ejecución Power Automate y conciliación por dominio.
- Estado único y detalle: [STATE-NOW](../STATE-NOW.md) y [REQUIREMENT-TRACEABILITY](../REQUIREMENT-TRACEABILITY.md#6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia).
