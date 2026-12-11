# Registro de consolidación de PR — 2026-12-11

**Main antes de esta actualización:** `b2b41af45d7949ae56537495df41927b1d651843`.  
**Resultado de merge:** PR #1088 integrada por squash en `b2b41af45d7949ae56537495df41927b1d651843`.

## PRs fusionadas
- **#1087** — auditoría M365 / permisos y gaps SharePoint. Merge commit `19bc9e32803c4ee29f1e310fd5989eb41e4649a6`.
- **#1090** — evaluación de cierre M365 raw-source. Merge commit `3d6ccc6e5ccf08ff5a372783492efd071c71e160`.
- **#1091** — alineación de configuración y limpieza documental TPV. Merge commit `b26feb8d67b68b4ebbb38c4f89216b947153610b`.
- **#1088** — diseño Wix → SharePoint raw-source. Merge commit `b2b41af45d7949ae56537495df41927b1d651843`. Solo añade un documento de arquitectura. CI del HEAD de PR: Backend offline quality gates SUCCESS y Gitleaks SUCCESS. La rama estaba 15 commits detrás de main, pero GitHub informó mergeable y el squash se completó sin conflictos.

## PRs que permanecen abiertas
- **#1053 — Runtime/QA:** Draft, 50 commits, rama divergente y no mergeable. Incluye cambios de notificaciones ya sustituidos por #1065/#1089. Su runner y documentación deben extraerse selectivamente; los checks SUCCESS disponibles pertenecen a un SHA antiguo. No se fusiona el bloque.
- **#1052 — AEAT integración amplia:** Draft, 246 commits y no mergeable. Mezcla módulos XML/XAdES/outbox alternativos, writer de caja, políticas de datos, marcadores QA y Capa 3; hay solapamientos con trabajo ya integrado (#1059/#1063/#1074). No se fusiona en bloque. Extracción por módulos, contratos y CI sobre main.
- **#1072 — QR TEST_EXTERNAL:** Draft, 6 commits, base antigua, no mergeable y sin checks asociados al HEAD observado `c0fb037bdc789e38203d066292d4adba106f969b`. Se dejó comentario en la PR: actualizar contra main, obtener CI SUCCESS y mantener explícito que no acredita decodificación óptica, impresión ni integración factura/PDF. PRODUCTION continúa bloqueado.

## Decisión
Se fusiona únicamente #1088, cuyo diff añade un único documento de diseño y conserva NO-GO hasta ACL, app-only Graph y read-back. No se realizan merges forzados ni se rebajan gates. Las otras PR permanecen abiertas/Draft para extracción selectiva y revalidación.

## Límites
- [Verificado en GitHub] Estado de PRs, commits de merge, archivos modificados y checks consultados.
- [No comprobado] Wix Runtime/Preview, publicación, sincronización de código Wix, CMS, ACL reales de SharePoint, token app-only, transporte Graph, AEAT y efectos externos.
- No se han ejecutado cambios en Wix, CMS, SharePoint, Render, AEAT, secretos ni automatizaciones.
