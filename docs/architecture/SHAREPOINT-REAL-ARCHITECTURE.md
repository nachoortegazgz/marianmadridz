# Actualización de evidencia técnica — 2026-12-07

Esta actualización prevalece sobre las filas de estado anteriores cuando describan permisos Graph como meramente diseñados. El árbol documental e identidad de la biblioteca de las secciones anteriores se mantienen.

## Permiso Graph — estado actualizado

[Verificado en evidencia Entra aportada el 2026-12-07] La aplicación Wix tiene configurado el permiso Microsoft Graph `Sites.Selected` de tipo Application y Entra mostró `Grant consent successful`. La evidencia indica que el permiso delegado `User.Read` ya no aparece en la lista persistente.

[Pendiente] La concesión explícita de rol `write` a la aplicación sobre la site collection `MarianMadridCumplimiento` no estaba creada ni verificada. `Sites.Selected` con consentimiento administrativo no concede por sí solo acceso al sitio. No declarar acceso app-only efectivo hasta listar el grant del sitio y confirmar la aplicación y el rol.

[No comprobado] Lectura, escritura, carga de archivo y read-back desde Wix usando la identidad app-only. No se hicieron escrituras en SharePoint en la evidencia aportada.

## Metadato Choice `TipoDocumento`

[Verificado en SharePoint REST, 2026-12-07] La columna `TipoDocumento` tiene `InternalName=TipoDocumento`, tipo `Choice` y `FillInChoice=false`. Sus opciones exactas son:

`F1`, `F2`, `R1`, `Albaran`, `CierreZ`, `Paquete`, `Laboral`, `Inventario`, `Otro`.

No se admite un valor libre como `ACCOUNTING_QUARTERLY`. No mapearlo automáticamente a `Paquete` sin aprobación semántica. Para un borrador interno no presentado a AEAT, no asignar tipos fiscales ni estados de envío AEAT ficticios. La evidencia no acredita una escritura de metadatos.

El ADR alojado en SharePoint declara 13 columnas opcionales, siete índices y la vista `All Documents`; la evidencia incluida confirma directamente el contrato Choice de `TipoDocumento`, pero no constituye una relectura completa de las 13 columnas, índices ni validadores.

## Contrato de integración en código

El estado contrastado del código de `main` en SHA `496bfe0d43f9b4d388a84fce53d186f752c70434` se desarrolla en [CAPA3-SHAREPOINT-IMPLEMENTATION-STATE-2026-12-07](../integraciones/CAPA3-SHAREPOINT-IMPLEMENTATION-STATE-2026-12-07.md).

Hallazgo pendiente: el constructor de manifest inspeccionado en `src/backend/exports/exportContract.js` devuelve `SYNTHETIC_TEST` para filas marcadas y rechaza conjuntos sin marcador. No genera `PRODUCTION_CANDIDATE`, aunque el adaptador Graph contempla esa ruta. Por tanto, la ruta productiva no tiene productor demostrado en el flujo actual. No resolverlo mediante clasificación por fecha.

**Estado actualizado:** estructura SharePoint identificada; permiso `Sites.Selected` consentido; grant específico `write` pendiente; mapeo de metadatos incompleto; transporte Wix → SharePoint y verificación SHA-256 extremo a extremo no comprobados.
