# P1-02 — Auditoría de permisos, identidades y controles M365

**Fecha:** 2026-12-13  
**Resultado:** AUDITORÍA DE LECTURA COMPLETADA; corrección de ACL pendiente de identidad del gestor y aprobación de roles.  
**Producción:** NO-GO. No se modificaron permisos ni políticas.

## Alcance y fuentes

Lecturas de solo lectura en el sitio `MarianMadridCumplimiento` y biblioteca `MarianMadrid_RegistroFiscal`:

- `get_site`, `list_site_drives`, `list_site_lists`.
- `list_folder_items` con los perfiles conectados `Primary` (operativo) y `Microsoft SharePoint` (administrador).
- `list_item_permissions` en la raíz de la biblioteca y en las carpetas 05, 06/RAW, 07 y 08/RAW.
- `get_sensitivity_labels` con el perfil administrador.
- No se descargó contenido documental ni se ejecutaron escrituras.

## Identidades y acceso efectivo

| Identidad conectada | Resultado de lectura |
|---|---|
| `admin@marianmadrid.es` — perfil administrador | Puede enumerar las ocho raíces 01–08 y consultar sus ACL. |
| `marian@marianmadrid.onmicrosoft.com` — perfil operativo | Puede enumerar 01/02/03/04/06/08; no puede enumerar 05 ni 07. |

Estos resultados prueban acceso efectivo de lectura de metadatos, no asignación directa ni membresía de grupo. Las ACL visibles no muestran una entrada directa identificable para ninguna de las dos cuentas; no se puede atribuir su acceso a un grupo concreto sin consultar la membresía de grupos de Entra/SharePoint.

La identidad de buzón del sitio `MarianMadridCumplimiento` aparece como principal de SharePoint. No es la cuenta operativa `marian@` ni debe confundirse con ella.

## ACL observadas

| Ubicación | Principales y roles devueltos | Riesgo |
|---|---|---|
| Biblioteca raíz | Buzón/grupo del sitio y un principal directo no clasificado; ambos aparecen con lista de roles vacía | La entrada directa sin rol necesita revisión del propietario; no se elimina automáticamente |
| `05_Paquetes_Gestoria_Trimestral` | Grupo Owners: owner; principal/buzón del sitio: owner | No hay acceso de gestoría acreditado; el perfil operativo no enumera la carpeta |
| `07_Laboral_RD8_2019` | Grupo Owners: owner; principal/buzón del sitio: owner | Acceso demasiado restringido para el flujo laboral previsto; requiere ACL explícita y separada |
| `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` | Owners: owner; Members: read; buzón del sitio: owner | Members puede exponer datos RAW a usuarios no autorizados |
| `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw` | Owners: owner; Visitors: read; Members: write; buzón del sitio: owner | Visitors puede leer RAW y Members puede editarlo; no cumple mínimo privilegio |

Las ACL de 08 y 06 se observan heredadas. No se ha comprobado quién integra Owners, Members o Visitors. No se debe asumir que la cuenta operativa o el gestor están incluidos por el mero nombre del grupo.

## Aplicación / identidad de servicio

- El transporte Graph usa credenciales de aplicación desde Wix Secrets Manager. Los valores secretos no se han leído.
- PR #1333 fija el destino del transporte al Site ID y Drive ID canónicos antes de pedir token, y el diagnóstico devuelve solo un booleano. Esto evita destinos alternativos, pero no acredita el permiso de la aplicación.
- El grant `Sites.Selected` de la aplicación en el sitio canónico no se ha podido verificar con el conector SharePoint disponible. La lectura delegada de los perfiles humano/admin no prueba el acceso app-only.
- No se identificó un principal de aplicación en las ACL de carpetas. Esto no demuestra que el grant no exista; queda sin verificar.

## Sensibilidad, retención, auditoría y borrado

- `get_sensitivity_labels` devolvió catálogo vacío. No hay etiquetas de sensibilidad disponibles en la lectura actual.
- El conector disponible no expone las políticas de retención de Purview, los eventos de Audit, los ajustes de preservación/bloqueo ni la configuración de protección contra borrado de sitio/biblioteca.
- `list_item_versions` permite leer versiones de archivos concretos, pero no prueba por sí solo retención legal ni auditoría; las nuevas carpetas RAW/QA no contienen archivos de prueba.
- No se afirma que retención, auditoría, versionado o protección contra borrado estén configurados. Deben verificarse con un rol/connector de SharePoint/Purview Compliance antes de producción.
- El inventario de listas devuelve tanto `Documentos` como `MarianMadrid_RegistroFiscal`; la única biblioteca del proyecto es `MarianMadrid_RegistroFiscal`. No usar `Documentos` como destino.

## Wix CMS — control relacionado

La colección `RawSourceOutbox` está en revisión 19, con cero elementos. El endpoint de Data Permissions devuelve `PRIVILEGED` para lectura, inserción, actualización y borrado; el metadato de colección devuelve la etiqueta `ADMIN`. El payload sin cifrar solo contiene un puntero técnico; el sobre RAW completo permanece en `serialized` cifrado e inmutable.

## Política mínima propuesta — NO APLICADA

1. **Admin:** `admin@marianmadrid.es` como propietario administrativo del sitio/biblioteca.
2. **Gestoría:** acceso directo nominal; lectura de fuentes RAW y edición/escritura solo en `05_Paquetes_Gestoria_Trimestral` para los documentos derivados que produzca la gestoría.
3. **Cuenta operativa:** `marian@marianmadrid.onmicrosoft.com` con el mínimo acceso explícito que requiera la operación; decidir si necesita lectura en 05/07 antes de concederlo.
4. **Aplicación:** grant app-only `Sites.Selected` sobre el sitio canónico; escritura limitada a los subárboles RAW/QA aprobados. No otorgar acceso de aplicación a la zona de derivados oficiales.
5. **RAW 06/08:** retirar acceso general de Members/Visitors y conceder lectura al gestor y escritura solo a la identidad de integración autorizada.
6. **Laboral 07:** ACL independiente y restringida; no heredar permisos generales del sitio.
7. **QA:** `_QA_SINTETICO` con ACL propia; no heredar Members/Visitors de 06/08.
8. **Producción:** configurar y evidenciar retención, auditoría, versionado y protección contra borrado mediante Purview/SharePoint Admin; definir el periodo con la gestoría.

No aplicar esta matriz sin confirmar el correo exacto del gestor, su rol y el nivel de acceso requerido para `marian@`.

## Decisión P1-02

**Lectura completada; corrección de permisos bloqueada.** Los permisos actuales no demuestran acceso directo de la gestoría, dejan 05/07 solo a Owners y conceden lectura/escritura demasiado amplias en RAW 06/08. No se cambiaron ACL, grupos, grants, retención ni auditoría.

### Dato imprescindible para continuar

El correo exacto de la persona de gestoría que debe recibir acceso directo no figura en el contexto de proyecto recuperado. Sin esa identidad no se puede conceder ni verificar su acceso nominal. Tras recibirla, completar la matriz con el propietario y aplicar ACL explícitas en una operación controlada.
