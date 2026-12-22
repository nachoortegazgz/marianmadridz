# Especificación PA heredada supersedida — PA-03-MM-Raw-Document-Verify.md

**Estado:** retirada el 2026-12-22. No importar, crear, activar, ejecutar ni reutilizar este flow. El diseño PA anterior se basaba en eventos RAW/Outbox y rutas que ya no son el contrato objetivo.

La arquitectura vigente está en [Wix → Microsoft 365](../architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md), sección 4.7. Power Automate queda limitado a observación de metadatos de documentos/manifests ya exportados, alertas internas y conciliación auxiliar. No lee Wix, no escribe archivos/libros, no reintenta el writer Graph y no hace write-back.

No hay evidencia en este documento de que el flow exista, esté importado o esté activo en el tenant. Consultar el inventario administrativo de solo lectura y revalidar el tenant antes de cualquier intervención. RELEASE NO-GO.
