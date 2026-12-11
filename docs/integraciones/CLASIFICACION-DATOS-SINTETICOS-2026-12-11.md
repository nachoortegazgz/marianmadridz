# Clasificación canónica de datos sintéticos

Fecha: 2026-12-11

## Identificador SSOT

El único marcador canónico es:

```js
recordNature: "SYNTHETIC_TEST"
```

Los registros sin marcador no se consideran sintéticos. Los valores desconocidos se rechazan al normalizar; nunca se degradan silenciosamente a prueba.

## Comportamiento implementado en la rama

- Nuevo módulo `src/backend/recordNature.js` con clasificación exacta, normalización y decisión de aplicar validaciones fiscales de dominio.
- Los hooks de inserción de `MovimientosCaja`, `LibroAsientosContablesDetalle`, `HistoricoCierresZ` y `RegistrosHorariosStaff` reconocen el marcador y omiten las validaciones fiscales/de negocio específicas que exigirían datos reales.
- `dataAccess.insertItem` aplica el mismo criterio para esos cuatro validadores, evitando una segunda barrera contradictoria.
- Se mantienen validaciones estructurales/tipos CMS que ejecuta Wix, autorización, límites, controles de acceso y seguridad. El marcador no autoriza a un usuario ni concede acceso.
- Los registros sintéticos no son evidencia fiscal, no deben exportarse como documentos reales ni enviarse a AEAT/SharePoint como producción.

## Pendientes antes de probar en Wix

1. Añadir el campo de texto `recordNature` al esquema CMS de cada colección nativa en la que se vayan a insertar fixtures sintéticos. No modificar colecciones de Wix Apps.
2. Marcar explícitamente los fixtures nuevos con `recordNature: "SYNTHETIC_TEST"`. No inferir la marca desde `environment=QA`, `isTest` o `recordSource`.
3. Auditar los registros existentes; no convertir registros antiguos en sintéticos automáticamente.
4. Extender los productores de TPV, caja, conciliación y Outbox para propagar la clasificación y evitar que los movimientos sintéticos se enruten a firma, envío AEAT o exportación productiva.
5. Verificar los contratos end-to-end en CI y Wix Preview antes de considerar habilitadas las pruebas integrales.

## Límites deliberados

Este cambio no activa edición/borrado en fase desarrollo, no elimina registros, no resetea `CajaActual`, no modifica permisos CMS y no cambia la política append-only. Esas operaciones requieren el interruptor de ciclo de vida, una ruta de borrado Wix verificada y un procedimiento de limpieza limitado a registros marcados. La rama sigue sin desplegarse ni publicarse.
