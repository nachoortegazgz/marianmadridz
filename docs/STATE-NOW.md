# STATE-NOW

**Última comprobación documental:** 2026-12-29.  
**Repositorio:** `nachoortegazgz/marianmadridz`.  
**Fuente:** GitHub, rama `main`, contenido recuperado durante esta revisión.

## Estado ejecutivo

- **RELEASE: NO-GO.** La aceptación de Runtime, E2E autenticado, persistencia/read-back y conciliación no está acreditada por CI.
- **Wix:** el último dato publicado en la documentación vigente indica sitio Published, Editor clásico y Velo activo. No acredita que `main` esté sincronizado con Wix.
- **AEAT:** aislada. No habilitar writers, comunicaciones ni remisiones fiscales.
- **SharePoint:** la preparación/entrega documental C3 figura implementada en código. No declarar operación aceptada sin evidencia actual de Runtime, permisos Graph de escritura, upload y read-back.
- **Datos:** Wix Apps gobierna sus dominios nativos; Wix CMS, las entidades propias; SharePoint, la custodia documental.
- **Evidencia:** CI offline no demuestra despliegue, Runtime, permisos efectivos ni conciliación E2E.

## GitHub

- **HEAD de `main` inspeccionado:** `5ad3e0b4c88a94b89847590b6f4abb8741bed851`.
- **PR #2174:** abierta; su alcance declarado es documental, pero el diff incluye cambios en código TPV. No tratarla como una PR exclusivamente documental ni fusionarla sin revisión separada de esos cambios.
- **PR #2176:** abierta en Draft; propone recuperación programada de cobros TPV. No habilitar jobs ni cron por esta propuesta.
- Revalidar PR, SHA y checks antes de cualquier integración. Este documento no sustituye la lectura viva de GitHub.

## Límites vigentes

- No habilitar pagos/capturas reales, notificaciones, automatizaciones, jobs, writers externos, publicación ni escrituras destructivas sin gate y autorización específica.
- Mantener AEAT aislada y las escrituras fiscales deshabilitadas.
- No asumir que Test Site aísla Wix CMS o efectos de Wix Apps.
- No ejecutar escrituras CMS/SharePoint ni flujos E2E con efectos reales como parte de una comprobación documental.
- No usar SharePoint como fuente transaccional ni escribir de vuelta en Wix.

## Pendientes de aceptación

1. Verificar sincronización del SHA exacto con Wix.
2. Ejecutar Runtime/E2E autenticado y comprobar persistencia/read-back.
3. Acreditar permisos app-only Graph y carga/lectura posterior SHA-256 en la biblioteca canónica.
4. Completar conciliación y aceptación de cada dominio.
5. Revalidar gates fiscales antes de cualquier cambio de alcance.

## Regla de mantenimiento

Este archivo contiene solo estado vigente y pendientes demostrables. Actualizarlo sustituyendo la información anterior, no añadiendo una nueva cronología. Registrar detalles de PR, commits y pruebas en auditorías fechadas y enlazarlas desde [INDEX](INDEX.md).

**No inferir estado actual a partir de auditorías históricas, handoffs, mensajes anteriores ni documentos de diseño.**
