# Matriz de acceso y separación física — fuentes y derivados

**Estado:** matriz ACL propuesta P1; carpetas raw vacías provisionadas parcialmente el 2026-12-13; ACL efectiva y separación de derivados/laboral no aplicadas ni verificadas.  
**Fecha de revisión:** 2026-12-11.  
**Biblioteca objetivo corregida:** `Documentos` (nombre visible `Documentos compartidos`), drive `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bqsrrxhtHH7QZ7ObcrM4F0S`.

## 1. Regla por entorno

La política de desarrollo solicitada por el propietario permite acceso, lectura, creación, edición y borrado para construir y probar, pero solo en un espacio de desarrollo aislado y con datos sintéticos. No debe interpretarse como autorización para editar/borrar documentos reales de la biblioteca de cumplimiento.

| Entorno | Fuentes sintéticas | Derivados sintéticos | Datos reales |
|---|---|---|---|
| Desarrollo aislado | Admin y equipo técnico: crear/leer/editar/borrar; app: crear/leer/editar/borrar para depuración | Gestor de pruebas y equipo: crear/leer/editar/borrar | Prohibidos salvo autorización y minimización específica |
| QA sintético | Crear/leer; reset controlado y borrado solo dentro del espacio QA | Crear/leer/editar/borrar | Prohibidos |
| Producción | App: crear nuevas fuentes y read-back; sin editar/borrar fuentes ya entregadas. Gestor: lectura. Admin: administración excepcional y auditada | Gestor: crear/leer/editar versiones derivadas; admin: administrar | Solo fuentes reales necesarias y aprobadas |

La separación lógica debe reforzarse con bibliotecas o ACL distintas, no únicamente con nombres de carpetas. El árbol histórico no se mueve ni renombra durante esta fase.

## 2. Identidades a verificar expresamente

No asumir que las identidades son equivalentes, que comparten objeto Entra o que tienen permisos por el nombre mostrado.

| Identidad solicitada | Tipo esperado a confirmar | Comprobación |
|---|---|---|
| `admin@marianmadrid.es` | Cuenta administradora/propietaria del tenant o sitio | Object ID, tipo Member/Guest, grupos, rol de sitio, acceso a ambas zonas y acciones efectivas |
| `marian@marianmadrid.onmicrosoft.com` | Cuenta separada del dominio onmicrosoft | Object ID, tipo Member/Guest, grupos, rol de sitio y acciones efectivas |
| Gestor/gestoría | Usuario o grupo externo/interno | Identidad real, MFA/Conditional Access, lectura en fuentes y escritura solo en derivados |
| Aplicación Wix/Graph | Service principal `wix-marianmadrid-capa3-sync` | Client ID/Object ID, grant `Sites.Selected` limitado al sitio, rol efectivo por biblioteca y token app-only |
| Power Automate | Identidad de conexión por flujo | Propietario, connection reference, permisos, acciones permitidas y auditoría |

No conceder permisos a una dirección hasta resolver su Object ID y comprobar si es usuario, invitado, grupo o alias. No compartir credenciales entre identidades.

## 3. Pruebas ACL obligatorias

Ejecutar pruebas autenticadas separadas para cada identidad y para cada biblioteca/zona:

- listar y leer un fichero de prueba;
- crear un nuevo fichero sintético;
- editar el fichero sintético (solo desarrollo/QA);
- borrar el fichero sintético (solo desarrollo/QA);
- intentar editar y borrar un fichero fuente protegido (debe denegarse en producción);
- escribir un derivado sin alterar la fuente;
- comprobar permisos heredados, links de uso compartido, grupos y acceso indirecto;
- confirmar que el gestor no puede escribir en fuentes ni acceder a datos laborales no necesarios;
- verificar que la app no puede borrar ni editar una fuente ya entregada;
- conservar evidencia de identidad efectiva, acción, resultado, fecha y recurso.

La respuesta vacía de `list_item_permissions` no acredita por sí sola que no haya acceso: pueden existir permisos heredados o limitaciones de enumeración. Debe revisarse la ACL del sitio/biblioteca y probar acciones con tokens de cada identidad.

## 4. Configuración de retención, auditoría y borrado

Verificar con administrador Microsoft 365/Purview:
- versionado de biblioteca y límites de versiones;
- auditoría unificada y retención de eventos de auditoría;
- etiquetas/políticas de retención y Records Management aplicables;
- record declaration / regulatory record si procede y licencias disponibles;
- retención de papelera y recuperación;
- bloqueo de borrado y de sobrescritura para fuentes en producción;
- DLP, sensibilidad, acceso externo, MFA y Conditional Access;
- configuración específica para datos laborales y personales.

No afirmar WORM, inmutabilidad ni cumplimiento legal hasta demostrarlo con configuración y pruebas. Un control de append-only en Wix o un permiso de lectura no impide que un administrador elimine el archivo.

## 5. Situación comprobada el 2026-12-11

- Se resolvió el sitio `MarianMadridCumplimiento` y se enumeraron dos bibliotecas: `MarianMadrid_RegistroFiscal` y `Documentos`.
- La raíz de `MarianMadrid_RegistroFiscal` contiene las carpetas históricas `01`, `02`, `03`, `04`, `06` y `08`; no se enumeraron `05_Paquetes_Gestoria_Trimestral` ni `_QA_SINTETICO`.
- La carpeta `08_Auditoria_y_Trazabilidad` contiene `ADRs_Decisiones_Arquitectura`, `Alertas_Sistema` y `Logs_Integridad_HashChain`.
- La enumeración de permisos del conector para `08_Auditoria_y_Trazabilidad` devolvió una lista vacía. Esto no acredita denegación ni permisos efectivos: faltan pruebas con las identidades solicitadas y revisión de herencia.
- No se ha verificado el permiso app-only de Wix en Runtime, el acceso de las dos cuentas humanas, la ACL del gestor, versionado, retención, Records Management, auditoría unificada ni protección contra borrado.
- No se han creado carpetas, bibliotecas, enlaces de uso compartido ni cambiado ACL durante esta revisión.

## 6. Mapa físico propuesto sin migrar el histórico

1. Mantener intactas las carpetas históricas existentes.
2. En un espacio de desarrollo separado, crear zonas nuevas `Fuentes_Raw_Dev`, `Derivados_Gestoria_Dev` y `QA_Sintetico`; habilitar edición/borrado únicamente allí.
3. En producción, crear bibliotecas separadas `MarianMadrid_Fuentes` y `MarianMadrid_Derivados_Gestoria` o una separación equivalente con ACL verificables.
4. Mantener `MarianMadrid_RegistroFiscal` como repositorio histórico hasta que se apruebe un inventario y una transición. No reutilizar la carpeta `04_Libros_Registro_AEAT` para eventos raw; los libros son derivados.
5. Reservar `05_Paquetes_Gestoria_Trimestral` para entregables derivados históricos/compatibles, no para el canal raw nuevo.
6. No mover, renombrar, reescribir ni borrar el histórico hasta inventario, aceptación del gestor y plan aprobado.

La creación de las zonas de desarrollo y producción queda pendiente de confirmar cuál es el sitio/biblioteca de desarrollo aislado. No crear carpetas de desarrollo dentro de la biblioteca fiscal real por error.


## Corrección de destino y provisión — 2026-12-13

El propietario confirma que el canal raw debe usar la biblioteca `Documentos` / `Documentos compartidos`, no el drive independiente `MarianMadrid_RegistroFiscal`. La carpeta `Documentos/MarianMadrid_RegistroFiscal` creada anteriormente por confusión se eliminó tras comprobar que solo contenía una cadena de carpetas vacías. La biblioteca independiente `MarianMadrid_RegistroFiscal` no se borró ni modificó.

Se provisionaron carpetas raw vacías para ocho dominios y stock en `Documentos`. No se provisionó la raíz laboral `07_Laboral_RD8_2019` ni la zona de derivados porque la matriz ACL efectiva, en especial segregación laboral y escritura de gestoría solo en derivados, sigue sin verificarse. Las carpetas nuevas heredan permisos existentes hasta que se demuestre lo contrario; **no cargar datos reales ni sintéticos** en ellas hasta probar ACL con identidades efectivas.
