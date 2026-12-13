> **RECTIFICACIÓN VIGENTE — 2026-12-13:** este documento contiene observaciones históricas del sitio QA externo `marianmadrid-QA-Sintetico-Integraciones/Documents`. Ese recurso está revocado para este proyecto. El único destino es `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal`. No ejecutar procedimientos ni reutilizar IDs, rutas, grants o errores 403 de aquel recurso. El propietario comunicó posteriormente que ambos perfiles SharePoint fueron reconectados y sus permisos ampliados. Ver [STATE-NOW](../STATE-NOW.md) y [auditoría de reconciliación](2026-12-13-DOCUMENTATION-RECONCILIATION.md). El contenido que sigue se conserva exclusivamente como evidencia del corte histórico indicado.

---

# Batería de permisos M365 — resultados de lectura

Fecha: 2026-12-13
Ámbito comprobado: sitio SharePoint QA `marianmadrid-QA-Sintetico-Integraciones`, biblioteca `Documents`.
Modo: solo lectura. No se modificaron usuarios, grupos, roles, consentimientos, permisos ni recursos.

## Resumen ejecutivo

- Se identificaron las dos identidades OAuth usadas por el conector SharePoint: `marian@marianmadrid.onmicrosoft.com` (Marian Madrid) y `admin@marianmadrid.es` (Admin Marian Madrid).
- Ambas conexiones resolvieron el mismo sitio QA y enumeraron la biblioteca `Documents`.
- En la raíz de la biblioteca se observaron los grupos SharePoint Owners=`owner`, Members=`write`, Visitors=`read`; permiso individual Marian=`write`; permiso individual admin=`owner`.
- En tres carpetas de dominio muestreadas se devolvieron los mismos permisos de grupos y usuarios, además de una entrada `existingAccess` con `read` y tipo `unknown`. Esta entrada requiere aclaración; no atribuirla a un usuario o aplicación.
- No existe en esta sesión una interfaz Microsoft Entra / Microsoft Graph de directorio o service principals. Por ello, M-01…M-06 y A-01…A-10 no pueden darse por completadas; los datos de las conexiones del conector no son inventario del tenant.
- **Corrección de alcance (2026-12-13):** el usuario confirma que los permisos y consentimientos de la aplicación y la concesión `Sites.Selected` del sitio QA ya fueron verificados en conversaciones previas. Se registra como **VERIFICADO PREVIAMENTE** y no se repite esta comprobación. La concesión indicada está limitada al sitio QA y al rol `write`; no debe extrapolarse a otros sitios ni a producción. Esta evidencia previa no equivale a una prueba de token emitido por Wix Runtime, ni a una escritura/read-back de extremo a extremo.

## Evidencia técnica

### Identidades del conector

| Conexión | Nombre devuelto | Correo | ID de perfil del conector |
|---|---|---|---|
| Primary | Marian Madrid | marian@marianmadrid.onmicrosoft.com | b1377927-1c86-408b-a6d2-6cfaf9b55514 |
| Microsoft SharePoint | Admin Marian Madrid | admin@marianmadrid.es | fd1feeee-8883-4b32-827b-d38733965459 |

Estos IDs son identificadores de perfil de conexión del conector. No se han equiparado con object IDs de Microsoft Entra.

### Recurso SharePoint

- Sitio: `https://marianmadrid.sharepoint.com/sites/marianmadrid-QA-Sintetico-Integraciones`
- Site ID: `marianmadrid.sharepoint.com,88e0cd3b-cb87-4d13-bc20-18255b5b1378,65ce9319-d152-4a7a-a7ab-a02807e5f2cd`
- Biblioteca: `Documents`
- Drive ID: `b!O83giIfLE028IBglW1sTeBmTzmVS0XpKp6ugKAfl8s3JFRsIu5KES6utdGeLriaC`

### Permisos devueltos en la raíz de Documents

| Principal | Rol devuelto por Graph | Estado de lectura |
|---|---|---|
| marianmadrid-QA-Sintetico-Integraciones Owners (grupo SharePoint, principalId 3) | owner | VERIFICADO en biblioteca |
| marianmadrid-QA-Sintetico-Integraciones Members (grupo SharePoint, principalId 5) | write | VERIFICADO en biblioteca |
| marianmadrid-QA-Sintetico-Integraciones Visitors (grupo SharePoint, principalId 4) | read | VERIFICADO en biblioteca |
| Marian / marian@marianmadrid.onmicrosoft.com (siteUser id 10) | write | VERIFICADO en biblioteca |
| Admin Marian / admin@marianmadrid.es (siteUser id 6) | owner | VERIFICADO en lectura administrativa; no devuelto por la conexión Primary |

Ambas conexiones devolvieron Owners, Members, Visitors y Marian. La conexión administrativa devolvió además la entrada individual de admin=`owner`; Primary no la devolvió. La consulta no enumera miembros de los grupos ni sus roles Entra.

### Muestreo de carpetas

Se consultaron permisos en `06_Inventario_y_Stock`, `07_Laboral_RD8_2019` y `08_Auditoria_y_Trazabilidad` bajo `_QA_SINTETICO`, con ambas conexiones.

- En las tres carpetas se devolvieron Owners=`owner`, Members=`write`, Visitors=`read` y Marian=`write`.
- Admin=`owner` apareció en las respuestas de la conexión administrativa; la conexión Primary no devolvió esa entrada.
- En las tres apareció una entrada de tipo link con `scope=existingAccess`, `roles=read`, `type=unknown`, sin principal identificado. Se conserva como incidencia de trazabilidad; no es evidencia de una aplicación ni de un usuario concreto.
- Los objetos `inheritedFrom` de varias entradas llegaron vacíos (`{}`); el conector no aporta detalle suficiente para afirmar la ruta completa de herencia. No se ha probado la herencia de cada archivo/carpeta/documento.

## Matriz de resultados

### Miembros — Entra ID

| ID | Prueba | Estado | Motivo |
|---|---|---|---|
| M-01 | Usuarios registrados | PARCIAL | Solo se identificaron las dos identidades OAuth del conector; no hay listado tenant-wide de usuarios ni estado de cuenta. |
| M-02 | Grupos asignados | NO VERIFICADO | No se consultaron pertenencias de directorio ni grupos transitivos. Los grupos SharePoint no equivalen a grupos Entra. |
| M-03 | Roles administrativos | NO VERIFICADO | Sin lectura de `assignedRoles`/roles de directorio. |
| M-04 | Acceso a aplicaciones | NO VERIFICADO | Sin asignaciones de Enterprise Applications por usuario/grupo. |
| M-05 | Consentimientos individuales | NO VERIFICADO | Sin lectura de OAuth2PermissionGrants delegados. |
| M-06 | Licencias | NO VERIFICADO | Sin inventario de licencias por usuario. |

### Aplicaciones — Entra ID

| ID | Prueba | Estado | Motivo |
|---|---|---|---|
| A-01 | Existencia del Service Principal | NO VERIFICADO | No se consultó `/servicePrincipals`. |
| A-02 | Application ID y Object ID | PARCIAL | El usuario aporta App ID `e0476654-c1d5-430b-ab80-70cbd947616a` y Object ID `35debb4e-75a1-40c3-a83a-f55aeb541d89`; no se reconciliaron contra Entra. |
| A-03 | Estado de habilitación | NO VERIFICADO | Sin lectura de `accountEnabled`. |
| A-04 | Permisos delegados / consentimiento | VERIFICADO PREVIAMENTE | Confirmado por el usuario en conversaciones anteriores; no se repite la consulta del grant en esta ejecución. |
| A-05 | Permisos de aplicación | VERIFICADO PREVIAMENTE | Confirmado por el usuario en conversaciones anteriores; no se repite la consulta del grant en esta ejecución. |
| A-06 | Consentimiento administrativo | VERIFICADO PREVIAMENTE | Confirmado por el usuario en conversaciones anteriores; no se repite la consulta del consentimiento en esta ejecución. |
| A-07 | Usuarios y grupos asignados | NO VERIFICADO | Sin lectura de `appRoleAssignedTo`/asignaciones de usuario y grupo. |
| A-08 | Credenciales y expiración | NO VERIFICADO | No se consultaron `keyCredentials` ni `passwordCredentials`; no se muestran secretos. |
| A-09 | Auditoría de concesiones/revocaciones | NO VERIFICADO | Sin lectura de auditLogs/directoryAudits. |
| A-10 | Acceso de aplicación a SharePoint | VERIFICADO PREVIAMENTE (QA) | `Sites.Selected` y concesión específica `write` al sitio QA confirmados por el usuario en conversaciones anteriores. No equivale a prueba del token ni del Runtime Wix. |

### SharePoint

| ID | Prueba | Estado | Motivo |
|---|---|---|---|
| SP-01 | Administradores del sitio | PARCIAL | Owners y cuenta admin con `owner` aparecen en permisos de Documents; no se enumeraron administradores de colección/sitio completos. |
| SP-02 | Owners | VERIFICADO | Grupo Owners con rol `owner` en Documents y carpetas muestreadas. |
| SP-03 | Members | VERIFICADO | Grupo Members con rol `write` en Documents y carpetas muestreadas. |
| SP-04 | Visitors | VERIFICADO | Grupo Visitors con rol `read` en Documents y carpetas muestreadas. |
| SP-05 | Permisos directos | VERIFICADO PARCIAL | Marian=`write` en ambas conexiones y admin=`owner` solo en la respuesta administrativa; queda una entrada `existingAccess` desconocida en tres carpetas. |
| SP-06 | Accesos de aplicaciones | VERIFICADO PREVIAMENTE (QA) | Concesión de aplicación `Sites.Selected` al sitio QA y rol `write` confirmados en conversaciones anteriores. El muestreo ACL delegado de esta batería no es la fuente de esa verificación. |
| SP-07 | Herencia | PARCIAL | Roles de grupos aparecen en carpetas; metadatos `inheritedFrom` vacíos y no se comprobó el árbol completo. |
| SP-08 | Bibliotecas | PARCIAL | Se inspeccionó `Documents`; no se enumeraron permisos de todas las bibliotecas del sitio. |
| SP-09 | Carpetas | PARCIAL | Tres carpetas muestreadas; no se inspeccionaron todas las carpetas ni cada excepción individual. |
| SP-10 | Documentos | NO VERIFICADO | No se inspeccionaron permisos de archivos individuales. |

## Aceptación de escenarios

- Miembro autorizado: PARCIAL. Marian tiene `write` visible en la biblioteca y carpetas muestreadas; falta comprobar pertenencia/grupos y acceso a todos los recursos.
- Miembro sin asignación: NO VERIFICADO. No se seleccionó una identidad de control negativa.
- Aplicación con consentimiento: VERIFICADO PREVIAMENTE según confirmación del usuario; no se repite la auditoría.
- Aplicación sin consentimiento: NO VERIFICADO. No se probó token ni se inspeccionó consentimiento.
- `Sites.Selected`: VERIFICADO PREVIAMENTE para el sitio QA, con concesión específica `write`, según confirmación del usuario. No extrapolar a producción.
- `Sites.Read.All` / `Sites.ReadWrite.All`: NO VERIFICADO. No se inspeccionaron permisos app-only efectivos ni tokens.

## Hallazgos y acciones de auditoría

1. No confundir IDs de perfil OAuth del conector con Object IDs de Entra.
2. No inferir miembros de Owners/Members/Visitors a partir de sus ACLs.
3. Investigar las tres entradas `existingAccess` de lectura con `type=unknown` en las carpetas QA; identificar su origen en SharePoint Admin Center o Graph con una identidad autorizada.
4. Mantener como evidencia previa el consentimiento de aplicación y `Sites.Selected` con grant `write` limitado a QA; no repetir la comprobación salvo que cambie el principal, la aplicación o el sitio.
5. Verificar por separado la obtención/uso del token desde Wix Runtime y el recorrido de escritura/read-back en un entorno Wix QA realmente aislado.
6. Investigar las tres entradas `existingAccess` desconocidas y completar la cobertura ACL de documentos/carpetas si sigue siendo necesaria; esto no bloquea la verificación de consentimiento ya realizada.

## Límites de esta ejecución

- La superficie disponible en esta sesión expone lectura delegada de SharePoint, no Microsoft Graph de directorio/Entra ni SharePoint Admin Center.
- No se realizaron cambios de permisos, consentimientos, usuarios, grupos, credenciales, bibliotecas, carpetas ni documentos.
- No se realizó prueba de escritura desde Wix Runtime ni E2E en esta ejecución. La autorización app-only y el grant `Sites.Selected` del sitio QA se consideran verificados previamente, según confirmación del usuario.
- Esta evidencia se limita al sitio QA indicado y no debe extrapolarse a producción.