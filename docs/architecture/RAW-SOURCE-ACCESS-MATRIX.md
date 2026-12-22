> **ARCHIVO HISTÓRICO — NO IMPLEMENTAR.** La arquitectura RAW/outbox de este documento quedó supersedida el 2026-12-22 por el contrato Wix→SharePoint: Wix SSOT, backend Wix/Graph writer objetivo único y Power Automate solo observación/alertas/conciliación. Se conserva como evidencia de wiring/permisos anteriores hasta completar la retirada segura del código legacy.

# Matriz de acceso y separación física — fuentes y derivados

**Estado:** política objetivo; permisos efectivos deben probarse en el destino canónico.  
**Última rectificación:** 2026-12-13.  
**Sitio/biblioteca únicos:** `MarianMadridCumplimiento / MarianMadrid_RegistroFiscal`.

## 1. Invariantes de arquitectura
- No crear ni utilizar un sitio o biblioteca alternativos para QA.
- Separar fuentes RAW, derivados de gestoría y QA mediante subárboles/rutas y ACL dentro de la biblioteca canónica, tras inventario y aprobación. No mover ni renombrar el histórico.
- Los registros RAW y documentos originales se conservan sin transformación semántica. La gestoría es responsable de clasificación, cálculos y documentos derivados.
- El gestor tiene acceso directo a la biblioteca; el alcance concreto de lectura sobre RAW y escritura en derivados debe acordarse con la gestoría y documentarse en ACL.
- Durante desarrollo se permite CRUD únicamente sobre datos sintéticos aislados. En producción, no editar ni borrar fuentes originales ni históricos.
- No afirmar inmutabilidad/WORM ni cumplimiento legal sin configuración y pruebas.

## 2. Identidades y confirmaciones previas
| Identidad | Información comunicada | Verificación aún necesaria |
|---|---|---|
| `admin@marianmadrid.es` | Perfil SharePoint reconectado y permisos aumentados, según propietario (2026-12-13). En auditoría anterior figuraba como cuenta administrativa. | Confirmar Object ID, rol y operaciones efectivas sobre biblioteca canónica. |
| `marian@marianmadrid.onmicrosoft.com` | Perfil SharePoint reconectado y permisos aumentados, según propietario (2026-12-13). | Confirmar Object ID, rol y operaciones efectivas sobre biblioteca canónica. |
| Aplicación Wix/Graph | Propietario confirma consentimiento y permisos app-only/Sites.Selected verificados previamente. | Verificar grant específico en el sitio canónico y token app-only desde Wix Runtime. |
| Gestoría | Responsable de transformar RAW y generar derivados; acceso directo previsto. | Confirmar identidad/grupo y ACL concreta, especialmente datos laborales. |
| Power Automate | Conexiones Management, Power Platform Admin V2 y SharePoint confirmadas como autenticadas por el propietario. | Inventariar flujos, owners, connection references, permisos y estado real. |

**Importante:** el grant `Sites.Selected: write` documentado para el antiguo sitio QA externo solo acredita ese recurso. No se hereda ni se presume en `MarianMadridCumplimiento`.

## 3. Evidencias previas que deben aprovecharse
- Sitio canónico, biblioteca y Drive ID resueltos mediante lectura Graph.
- Ocho raíces aprobadas e inventario físico recursivo documentado; conservar los históricos tal como están.
- Las auditorías ACL anteriores observaron grupos de sitio Owners/ Members/ Visitors en carpetas muestreadas. Son evidencia de grupos/recursos observados, no sustituyen prueba individual de ambos perfiles ni de gestoría.
- Las respuestas vacías de enumeración de permisos no prueban ausencia de acceso: revisar herencia, grupos y probar operaciones autenticadas.
- El error 403 de una auditoría anterior corresponde a una identidad y recurso de aquel corte; los perfiles se reconectaron y los permisos se ampliaron después según el propietario. No reutilizar el 403 como estado vigente sin reproducirlo en el destino canónico.

## 4. Pruebas ACL obligatorias en el sitio canónico
Para cada identidad, registrar fecha, Object ID, recurso, operación y resultado:
- listar/leer un recurso de prueba autorizado;
- crear y leer un fichero sintético en el subárbol QA aprobado;
- editar y borrar solo ese fichero sintético durante desarrollo;
- confirmar que la app no puede sobrescribir ni borrar una fuente ya entregada;
- confirmar que gestoría puede leer RAW y escribir derivados según el alcance aprobado;
- revisar grupos, herencia, links de uso compartido, acceso externo, Conditional Access y MFA;
- verificar que datos laborales solo son accesibles a identidades autorizadas.

No hacer pruebas destructivas sobre datos reales o históricos.

## 5. Retención, auditoría y borrado
Verificar con administrador M365/Purview: versionado, auditoría unificada, retención, Records Management, papelera, DLP, sensibilidad, acceso externo y protección contra sobrescritura/borrado. No declarar WORM o retención legal hasta aportar evidencia de configuración y pruebas.

## 6. Orden de trabajo
1. Reutilizar perfiles y conexiones ya reconectados; no repetir consentimientos por rutina.
2. Verificar permisos efectivos de ambas cuentas sobre `MarianMadridCumplimiento/MarianMadrid_RegistroFiscal`.
3. Verificar grant app-only en el sitio canónico.
4. Aprobar subárbol QA dentro de la biblioteca canónica y ACL específicas.
5. Ejecutar pruebas CRUD solo con sintéticos aislados.
6. Mantener históricos intactos y no iniciar migración hasta acuerdo con gestoría.

Documentos de autoridad: [STATE-NOW](../STATE-NOW.md), [auditoría de reconciliación](../audits/2026-12-13-DOCUMENTATION-RECONCILIATION.md) y [arquitectura SharePoint](SHAREPOINT-REAL-ARCHITECTURE.md).
