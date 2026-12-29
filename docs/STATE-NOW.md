# STATE-NOW

**Última comprobación:** 2026-12-29.  
**Repositorio:** `nachoortegazgz/marianmadridz`.

## Estado ejecutivo

- **RELEASE: NO-GO.** La aceptación Runtime, E2E autenticado, persistencia/read-back y conciliación no está acreditada por CI.
- **Wix:** la última lectura documentada indica sitio Published, Editor clásico y Velo activo. No acredita que `main` esté sincronizado con Wix.
- **AEAT:** aislada. No habilitar writers, comunicaciones ni remisiones fiscales.
- **SharePoint:** la preparación/entrega documental C3 figura implementada en código. No declarar operación aceptada sin evidencia actual de Runtime, permisos Graph de escritura, upload y read-back.
- **Fuentes:** Wix Apps gobierna dominios nativos; Wix CMS, entidades propias; SharePoint, custodia documental.

## GitHub

- **HEAD de `main` inspeccionado:** `c58b86824b6efbe3657cdbab6ef453ce7237da60`. Revalidar antes de actuar.
- **PR #2174:** abierta; su descripción indica alcance documental, pero el diff también modifica código TPV. Requiere revisión separada de esos cambios.
- **PR #2176:** abierta en Draft; propone recuperación programada de cobros TPV. No habilitar jobs ni cron por esta propuesta.
- **PR #2178:** cerrada por base divergente; sustituida por esta rama actualizada.
- **PR #2179:** esta limpieza documental, basada en `main@c58b86824b6efbe3657cdbab6ef453ce7237da60`; CI todavía sin resultados al último sondeo.

## Límites

- No habilitar pagos/capturas reales, notificaciones, automatizaciones, jobs, writers externos, publicación ni escrituras destructivas sin gate y autorización específica.
- Mantener AEAT aislada y las escrituras fiscales deshabilitadas.
- No asumir que Test Site aísla Wix CMS o efectos de Wix Apps.
- No ejecutar escrituras CMS/SharePoint ni E2E con efectos reales como parte de una revisión documental.
- SharePoint no es fuente transaccional ni escribe de vuelta en Wix.

## Pendientes de aceptación

1. Verificar sincronización del SHA exacto con Wix.
2. Ejecutar Runtime/E2E autenticado y comprobar persistencia/read-back.
3. Acreditar permisos app-only Graph y carga/lectura SHA-256 en la biblioteca canónica.
4. Completar conciliación y aceptación de cada dominio.
5. Revalidar gates fiscales antes de cualquier cambio de alcance.

## Mantenimiento

Este archivo contiene solo estado vigente y pendientes demostrables. Sustituir la información anterior al actualizar; no añadir cronologías. Registrar detalles de PR, commits y pruebas en auditorías fechadas y enlazarlas desde [INDEX](INDEX.md).

**No inferir estado actual a partir de auditorías históricas, handoffs o conversaciones.**
