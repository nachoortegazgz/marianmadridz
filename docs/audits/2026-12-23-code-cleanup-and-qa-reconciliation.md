# Auditoría de limpieza y reconciliación QA — 2026-12-23

## Resultado

Reconciliación documental rehecha desde el HEAD vivo de main para evitar solapamientos y pérdida de información. Se conserva íntegro STATE-NOW; no se elimina código de negocio ni registros Wix sin evidencia suficiente.

## Base y PR

- Repositorio: `nachoortegazgz/marianmadridz`.
- Base verificada: `main` en `18aacc0749bbafda3f0a2d3ae6d2cbea11b12346`.
- PR #1629 ya integrada en esa base. Backend offline quality gates y Documentation quality post-merge: SUCCESS sobre el SHA indicado.
- PR #1622 original: base `377b98068e953a5c819a209fc16d02a8817bb1e9`, 13 commits ahead y 6 behind. No se integra directamente.
- PR #1620: CLOSED sin merge por incompatibilidad con el contrato SDK V2.
- Esta entrega se rehace en una rama creada directamente desde el HEAD actual de main.

## Resolución de solapamientos

1. El cambio de `.github/workflows/backend-offline-quality.yml` que elimina la segunda ejecución de ESLint ya está integrado por #1629. Se excluye de esta PR.
2. La compactación de STATE-NOW de la PR antigua se descarta: reemplazaría el documento de main y perdería addenda posteriores a la base de #1622.
3. Se conserva STATE-NOW completo y se añade una nota de reconciliación al final. Se crea un snapshot exacto de la versión de main usada como base en `docs/archive/STATE-NOW-2026-12-23-pre-reconciliation.md`.
4. Se actualizan índice, historial y baseline con el contexto correcto y los límites de evidencia.

## Seguridad y alcance

- No se cambian código funcional, guardas de autorización, SDKs, dependencias ni workflows.
- No se modifican permisos Wix, configuración de tenant, CMS, agenda, reservas, pagos, cierres, automatizaciones, secretos, AEAT, Graph ni SharePoint.
- No se crean datos sintéticos ni se ejecutan notificaciones o efectos externos.
- No se elimina código muerto por heurística: se requiere grafo de referencias que incluya eventos, WebMethods, jobs, imports dinámicos, HTML y mapeo de páginas Editor.

## Validación

- La validación CI histórica de la PR #1622 (runs 51199677057 y 51199676752 sobre SHA `b05a13ed87cc562bbaacb05aee58708e5dae9df8`) no se atribuye a esta rama ni a su nuevo SHA.
- Los checks post-merge de #1629 sí corresponden al SHA base `18aacc0749bbafda3f0a2d3ae6d2cbea11b12346`; no validan los commits de esta PR.
- Backend offline quality gates y Documentation quality deben ejecutarse sobre el HEAD final de esta PR antes de considerar su integración.
- Runtime Wix, permisos efectivos, escrituras/read-back E2E y release no quedan acreditados por CI documental/offline.

## Resultado esperado y aceptación

- No hay cambios duplicados respecto a #1629.
- STATE-NOW conserva íntegramente la información existente en main y explicita la reconciliación.
- El snapshot archivado coincide con el STATE-NOW de la base, salvo el banner histórico añadido.
- Índice, historial y baseline enlazan esta auditoría.
- Los dos workflows requeridos terminan SUCCESS sobre el SHA final de la PR.

**Decisión:** reconciliación documental segura; RELEASE permanece NO-GO mientras sigan pendientes las pruebas Runtime/E2E y demás gates del estado canónico.
