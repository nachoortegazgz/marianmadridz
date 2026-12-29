# Retirada de test hooks del runtime

**Fecha:** 2026-12-29  
**Baseline:** `main@bd9bc48038a30125d74dae6f798ebda7a72e947b`  
**Rama:** `refactor/remove-runtime-test-hooks`  
**Head de cambios:** `3e44b6ad4983b1bc793368d8a7cf377b1f391396`

## Hallazgo

Dos módulos del backend operativo exponían objetos `__test__` dedicados exclusivamente al consumo offline:
- `src/backend/eventLog.js`
- `src/backend/fiscalAggregator.web.js`

El objeto no participaba en el flujo de negocio; solo exponía referencias a helpers internos para pruebas. Además, `security.js` conservaba un comentario huérfano sobre un reset de mocks.

## Corrección

- Retirados los objetos `__test__`.
- Los helpers de dominio se exportan como nombres de módulo internos, no como una superficie de test agregada.
- Las pruebas importan los helpers por namespace.
- Retirado el comentario obsoleto de mocks.

## Alcance

No se modifican cálculos, validaciones, persistencia, permisos, writers, WebMethods ni contratos fiscales. No se modifican Wix, CMS, reservas, pagos, SharePoint/Graph, jobs ni AEAT.

## Verificación

Pendiente de CI del head final de la rama. No se declara validado hasta comprobar Backend quality gates, Wix platform guards y documentación en el SHA exacto.

Wix Runtime, tenant y sitio publicado: NOT RUN.
