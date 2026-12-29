# STATE-NOW

**Última comprobación:** 2026-12-29.  
**Repositorio:** `nachoortegazgz/marianmadridz`.

## Estado ejecutivo

- **RELEASE: NO-GO.** La aceptación Runtime, E2E autenticado, persistencia/read-back y conciliación no está acreditada por CI.
- **Wix:** la última lectura documentada indica sitio Published, Editor clásico y Velo activo. No acredita que `main` esté sincronizado con Wix.
- **AEAT:** aislada. No habilitar writers, comunicaciones ni remisiones fiscales.
- **SharePoint:** runner y cron existen en código; el writer está deshabilitado por defecto y la ejecución normal termina sin efectos. No hay aceptación Runtime de permisos app-only, upload, read-back ni conciliación.
- **Fuentes:** Wix Apps gobierna dominios nativos; Wix CMS, entidades propias; SharePoint, custodia documental.

## GitHub

- **HEAD de `main` inspeccionado:** `6a09dd011b885b74fd5fa24c4acaae7799429be1`. Revalidar antes de actuar.
- **PR #2174:** abierta; combina gobierno documental con un validador Node. Revisar el alcance mixto antes de integrar.
- **PR #2176:** abierta en Draft; recuperación programada de cobros TPV.
- **PR #2181:** abierta; corrección de exportación de cierres Z y aislamiento laboral.
- **PR #2183:** abierta; auditoría documental de deuda y gates.
- **PR #2179:** cerrada por base obsoleta; sustituida por PR #2184.
- **PR #2184:** limpieza documental de este cambio; checks pendientes.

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
