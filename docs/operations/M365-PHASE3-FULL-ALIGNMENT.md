> **RUNBOOK HISTÓRICO / NO OPERATIVO:** PR #2223 retiró el gate global; el cron horario y el runner por defecto están activos en código y pueden intentar Graph writes si se publica. No ejecutar este procedimiento, provisioning, ACL, scripts ni flujos sin aceptación específica. Consultar [Integraciones — alcance y vigencia](../integraciones/README.md).

> **RETIRADO / SUPERSEDIDO — 2026-12-22:** este alineamiento Fase 3 basado en RawSourceOutbox, rutas RAW y parity ya no es operativo. El propietario ordenó eliminar ese circuito. No recrear flujos ni activar escritores. El diseño vigente parte de las colecciones Wix originales y un futuro lector/exportador Wix/Graph; PA solo alertas y conciliación. Ver STATE-NOW.

# M365 Phase 3 — procedimiento QA retirado

> **RETIRADO — 2026-12-17. NO EJECUTAR.** Este runbook aprovisionaba carpetas bajo _QA_SINTETICO. El usuario confirmó la eliminación de ese árbol y la lectura GET-only posterior no lo encontró en la raíz de la biblioteca canónica. El script de provisión y los workflows heredados están retirados como no-op. No recrear carpetas ni ejecutar comandos conservados en historial.

## Estado vigente

- Sitio: MarianMadridCumplimiento.
- Biblioteca: MarianMadrid_RegistroFiscal.
- Ocho raíces físicas funcionales ya observadas.
- Router RAW: diez dominios sobre ocho raíces; rutas directas, sin prefijo QA.
- Laboral: 07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM.
- Inventario: 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM.
- Ocho dominios operativos: 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/{dominio}/AAAA/MM.
- El router no crea carpetas. Las particiones mensuales deben existir antes de cualquier entrega autorizada.

## Fuente normativa

- [Plan PA v1.2](../architecture/POWER-AUTOMATE-EXTERNAL-LAYER-IMPLEMENTATION-PLAN.md).
- [Mapa de ocho raíces](../architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md).
- [Enrutamiento mensual](../architecture/RAW-SOURCE-MONTHLY-ROUTING.md).
- [Estado actual](../STATE-NOW.md).

## Restricciones

Power Automate no es writer de archivos RAW. Wix backend/Graph es el único writer autorizado cuando los gates independientes se hayan certificado. Los flujos PA-01..PA-05 siguen sin definición/export/ejecución del tenant verificados. No se ha certificado conciliación end-to-end con Wix Outbox; requiere endpoint Wix autenticado GET-only.

Los latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` fueron retirados de main; no citarlos como gates efectivos. El writer predeterminado no persiste eventos por falta de adaptador Outbox y fuerza `synthetic-qa`. No conectar Graph ni cambiar el modo sin resolver autorización de Outbox, Sandbox/Live, ACL y read-back según [REQUIREMENT-TRACEABILITY](../REQUIREMENT-TRACEABILITY.md#6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia). RELEASE permanece NO-GO.
