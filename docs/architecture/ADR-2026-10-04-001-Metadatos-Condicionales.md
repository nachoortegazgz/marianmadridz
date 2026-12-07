# ADR-2026-10-04-001 — Metadatos condicionales en la biblioteca de cumplimiento

- **Fecha:** 04/10/2026
- **Estado:** Aplicado provisionalmente; pendiente de validadores automáticos
- **Responsables:** Administración M365 / Marian Madrid

## Contexto
La biblioteca `MarianMadrid_RegistroFiscal` concentra documentos fiscales, cierres, paquetes, inventario y registros laborales (informe técnico §§3.1–3.2). No todos los campos fiscales aplican a todos esos tipos documentales.

## Decisión
Se crearon las 13 columnas del §3.2. Los campos están configurados como opcionales en SharePoint; se indexaron NumSerieFactura, FechaOperacion, TipoDocumento, NIFEmisor, EstadoEnvioAEAT, TraceId_Wix y PeriodoFiscal. La vista «All Documents» muestra los identificadores y estados de seguimiento.

La obligatoriedad se debe comprobar **por tipo documental** en el flujo de ingesta, evitando valores ficticios en documentos laborales, de inventario o de albaranes.

## Consecuencias y salvaguardas pendientes
- Hasta que exista un flujo de validación, SharePoint no impide por sí mismo archivar un elemento sin los metadatos aplicables.
- No se ha activado la ingestión Wix→SharePoint, la creación automática de carpetas, retención Purview ni DLP.
- El diseño no constituye certificación Veri*Factu, envío a AEAT ni prueba de cumplimiento legal.
- Al implementar el flujo se deberán bloquear documentos incompletos, verificar la cadena de hashes y registrar traceId; no escribir de vuelta en Wix.

## Referencia
Informe «Capa externa de seguridad y registro normativo», §§3.1–3.2, 4 y 7.1. Cualquier activación de ingestión requiere validar la SSOT Wix y las licencias Microsoft aplicables.
