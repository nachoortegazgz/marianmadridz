# Plan de continuación — SharePoint Marian Madrid

**Sitio:** Marian Madrid - Archivo de Cumplimiento  
**Biblioteca de trabajo:** Documentos  
**Estado:** fase de desarrollo; la estructura documental base ya está creada y verificada.

Informe Técnico de Estructura, Identidades y Gobierno de Microsoft 365
Organización: Marian Madrid

Versión: 1.0
 Fecha: Diciembre 2026
 Ámbito: Inventario de identidades, licencias, roles, grupos y recomendaciones de gobierno de Microsoft 365.

1. Resumen Ejecutivo

La organización Marian Madrid opera sobre un tenant de Microsoft 365 con dominio principal marianmadrid.es y tenant asociado marianmadrid.onmicrosoft.com.

Actualmente se han identificado:

2 usuarios internos (miembros).
1 usuario invitado externo (B2B).
1 cuenta administrativa dedicada.
1 usuario operativo principal con licencia Microsoft 365 Empresa Estándar.
3 grupos corporativos conocidos.
1 administrador global.

La separación entre cuenta administrativa y cuenta de trabajo diario constituye una práctica alineada con las recomendaciones de seguridad de Microsoft para entornos empresariales.

2. Información General del Tenant
Elemento	ValorNombre de organización	Marian Madrid
Dominio principal	marianmadrid.es
Tenant Microsoft 365	marianmadrid.onmicrosoft.com
Plataforma	Microsoft 365 Business
Directorio	Microsoft Entra ID (Azure AD)
Región	No determinada
Estado del tenant	Activo
3. Inventario de Identidades
3.1 Cuenta Administrativa
Admin Marian Madrid
Campo	ValorNombre para mostrar	Admin Marian Madrid
Usuario principal (UPN)	admin@marianmadrid.es
Tipo de cuenta	Miembro
Función principal	Administración del tenant
Rol asignado	Administrador Global
Licencias	Microsoft Power Automate Free
Características

Esta cuenta debe utilizarse exclusivamente para:

Administración de Microsoft 365.
Gestión de usuarios.
Gestión de licencias.
Administración de Microsoft Entra ID.
Configuración de seguridad.
Administración de servicios Microsoft.
Observaciones

Actualmente:

No consta licencia Microsoft 365 Empresa Estándar.
No consta licencia Exchange Online.
No consta buzón corporativo asignado.
3.2 Cuenta Operativa Principal
Marian Madrid
Campo	ValorNombre para mostrar	Marian Madrid
Nombre	Marian
Apellidos	Madrid
Usuario principal (UPN)	marian@marianmadrid.onmicrosoft.com
Alias SMTP	marian@marianmadrid.es
Tipo de cuenta	Miembro
Función	Usuario operativo principal
Rol administrativo	Ninguno identificado
Correo alternativo	mar*********@gmail.com
Licencias	Microsoft 365 Empresa Estándar, Microsoft Power Automate Free
Servicios incluidos mediante la licencia

La licencia Microsoft 365 Empresa Estándar proporciona normalmente:

Exchange Online.
Outlook.
Word.
Excel.
PowerPoint.
OneNote.
Teams.
OneDrive for Business.
SharePoint Online.
Microsoft Forms.
Microsoft Planner.
Microsoft Bookings.
Uso recomendado

Esta cuenta debe utilizarse para:

Correo electrónico corporativo.
Colaboración diaria.
OneDrive.
Teams.
SharePoint.
Automatizaciones personales.
3.3 Usuario Invitado
Nacho Ortega
Campo	ValorCorreo original	nachoortegazgz@gmail.com
Identidad B2B	nachoortegazgz_gmail.com#EXT#@marianmadrid.onmicrosoft.com
Tipo	Invitado externo
Licencias	Sin licencia
Descripción

Se trata de un usuario externo federado mediante Microsoft Entra ID B2B.

Este usuario:

No consume licencia Microsoft 365.
Puede acceder únicamente a los recursos compartidos explícitamente.
Se autentica utilizando su cuenta original de Gmail.
4. Roles y Privilegios
Roles identificados
Usuario	Tipo	Roladmin@marianmadrid.es	Miembro	Administrador Global
marian@marianmadrid.onmicrosoft.com	Miembro	Usuario estándar
nachoortegazgz_gmail.com#EXT#@marianmadrid.onmicrosoft.com	Invitado	Invitado B2B
Administrador Global

La cuenta:

admin@marianmadrid.es


dispone del máximo nivel de privilegios dentro del tenant.

Capacidades:

Crear y eliminar usuarios.
Asignar licencias.
Restablecer contraseñas.
Crear administradores.
Gestionar dominios.
Administrar Exchange Online.
Administrar SharePoint Online.
Administrar Teams.
Configurar políticas de seguridad.
5. Grupos Identificados
Marian Madrid - Archivo de Cumplimiento
Propósito previsto

Repositorio y gestión documental de:

Evidencias normativas.
Documentación de cumplimiento.
Auditorías.
RGPD.
Seguridad.
marianmadrid
Propósito previsto

Grupo principal corporativo de colaboración interna.

Puede utilizarse para:

SharePoint.
Teams.
Listas de distribución.
Accesos comunes.
MarianMadrid_Intranet
Propósito previsto

Grupo destinado a:

Comunicación interna.
Portal corporativo.
Publicación documental.
Recursos compartidos.
6. Licencias
Inventario actual
Usuario	Licenciaadmin@marianmadrid.es	Microsoft Power Automate Free
marian@marianmadrid.onmicrosoft.com	Microsoft Power Automate Free
marian@marianmadrid.onmicrosoft.com	Microsoft 365 Empresa Estándar
Usuario invitado B2B	Sin licencia
7. Arquitectura Actual de Identidades
TENANT
marianmadrid.onmicrosoft.com
│
├── ADMINISTRACIÓN
│
│   Admin Marian Madrid
│   ├── admin@marianmadrid.es
│   ├── Administrador Global
│   └── Power Automate Free
│
├── OPERACIÓN DIARIA
│
│   Marian Madrid
│   ├── marian@marianmadrid.onmicrosoft.com
│   ├── Alias: marian@marianmadrid.es
│   ├── Microsoft 365 Empresa Estándar
│   ├── Exchange Online
│   ├── Teams
│   ├── OneDrive
│   └── SharePoint
│
└── COLABORADORES EXTERNOS
    │
    └── nachoortegazgz@gmail.com
        └── Usuario Invitado B2B

8. Evaluación de Seguridad
Aspectos Positivos

✅ Separación entre cuenta administrativa y cuenta de trabajo.

✅ Uso de usuario invitado para colaboradores externos.

✅ Tenant con estructura simple y fácilmente gobernable.

✅ Utilización de Microsoft Entra ID como proveedor central de identidad.

✅ Existencia de grupos orientados a cumplimiento e intranet.

Riesgos Identificados
Riesgo 1: Cuenta administrativa sin correo corporativo

La cuenta administrativa:

admin@marianmadrid.es


carece de licencia Exchange conocida.

Consecuencias posibles:

No recepción de avisos administrativos.
Limitación para flujos de recuperación.
Menor trazabilidad operativa.
Riesgo 2: Dependencia de un único administrador

Actualmente solo se conoce un Administrador Global.

Microsoft recomienda disponer como mínimo de:

2 administradores globales activos.
1 cuenta de emergencia (Break Glass Account).
Riesgo 3: MFA no verificado

No se dispone de información sobre:

Autenticación multifactor.
Métodos de recuperación.
Access Policies.
Conditional Access.
9. Recomendaciones Técnicas
Prioridad Alta
1. Activar MFA

Habilitar MFA para:

admin@marianmadrid.es
marian@marianmadrid.onmicrosoft.com

Métodos recomendados:

Microsoft Authenticator.
Llaves FIDO2.
Passkeys.
2. Crear cuenta Break Glass

Ejemplo:

emergencia@marianmadrid.es


Características:

Administrador global.
Contraseña compleja.
MFA gestionado de forma controlada.
Uso únicamente en incidentes.
3. Revisar roles administrativos

Aplicar principio de mínimo privilegio:

Administrador Global solo para administración.
Usuario estándar para trabajo diario.
Prioridad Media
4. Revisar grupos

Documentar:

Propietarios.
Miembros.
Recursos asociados.
Permisos.
5. Activar auditoría avanzada

Servicios recomendados:

Microsoft Purview Audit.
Microsoft Defender for Office 365.
Microsoft Secure Score.
6. Revisar acceso de invitados

Verificar periódicamente:

Necesidad de acceso.
Recursos compartidos.
Fecha de última actividad.
10. Estado Actual Resumido
Indicador	EstadoTenant Microsoft 365	Operativo
Dominio corporativo	Configurado
Cuenta administrativa dedicada	Sí
Usuario operativo principal	Sí
Invitados externos	Sí
Administrador global identificado	1
MFA verificado	No
Cuenta Break Glass	No identificada
Exchange en cuenta administrativa	No identificado
Grupos corporativos conocidos	3
Conclusión

La organización Marian Madrid presenta una estructura Microsoft 365 sencilla y adecuada para una pyme o actividad profesional de tamaño reducido. La separación de la cuenta administrativa (admin@marianmadrid.es) respecto de la cuenta operativa (marian@marianmadrid.onmicrosoft.com) constituye una buena práctica de seguridad y gobierno.

Las prioridades inmediatas deberían centrarse en:

Verificar y reforzar MFA.
Confirmar la existencia de una cuenta de emergencia.
Revisar permisos y acceso de invitados.
Documentar grupos y propietarios.
Mantener segregadas las funciones administrativas y operativas.

Con estas medidas, el entorno quedaría alineado con las recomendaciones de Microsoft para Microsoft 365 Business y Microsoft Entra ID en organizaciones pequeñas y medianas.

# Capa Externa — dossier histórico

Este dossier de diseño tiene snapshots, ejemplos y referencias de configuración de 2026-11-28 que pueden estar desactualizados. No usar sus ejemplos como instrucciones ejecutables ni como evidencia de despliegue.

Se conserva íntegro en [docs/archive/2026-12/CAPA-EXTERNA-HISTORY-2026-11-28.md](docs/archive/2026-12/CAPA-EXTERNA-HISTORY-2026-11-28.md).

Fuente técnica vigente: [Dossier operativo maestro Capa Externa](docs/architecture/CAPA-EXTERNA-MASTER-DOSSIER.md). Pendientes de contraste: [GEMINI-AUDIT-TRACKER](docs/GEMINI-AUDIT-TRACKER.md), puntos E-01 y E-02.

## 1. Criterios vigentes

- Mantener la biblioteca antigua `MarianMadrid_RegistroFiscal` intacta. No borrar, mover ni renombrar sus 33 elementos hasta que Marian y su equipo determinen si son pruebas o histórico real.
- Mantener durante desarrollo los permisos heredados actuales. No restringir accesos ni romper herencia.
- La estructura nueva está vacía de documentación operativa; no cargar documentación real hasta acordar el modelo de acceso y conservación.
- La biblioteca principal continúa llamándose `Documentos`. El posible cambio de nombre visible a `Archivo Documental` queda para decisión conjunta.
- No ejecutar todavía el Script Delta propuesto: requiere validar modelo de datos, permisos de aplicación, autenticación, nombres/rutas y dependencias de Wix/Power Automate. En particular, el permiso de aplicación `write` sobre el sitio debe aprobarse expresamente y no darse por supuesto.

## 2. Trabajo ya realizado

- Creada y verificada la estructura de carpetas de 2026, noviembre y diciembre, impuestos y documentación empresarial.
- Corregidos los nombres de las subcarpetas laborales de diciembre a periodo `202612`.
- Revisados los permisos efectivos: se mantienen los grupos heredados actuales.
- Confirmado que no hay etiquetas de sensibilidad disponibles en el catálogo consultado.
- La biblioteca antigua `MarianMadrid_RegistroFiscal` se conserva sin cambios.

## 3. Implementar ahora

- Mantener la estructura actual sin cambios destructivos.
- Utilizar este documento como registro de continuidad y agenda de decisiones.
- No crear listas o bibliotecas `Sys_*` ni conceder permisos de aplicación hasta validar su diseño y su integración con Wix.

## 4. Agenda para reunión con Marian y su equipo

### A. Inventario y destino del histórico
1. Revisar los 33 elementos de `MarianMadrid_RegistroFiscal`.
2. Clasificarlos como pruebas o histórico real.
3. Decidir si se conserva como histórico, se deja en solo lectura o se reorganiza. No ejecutar movimientos ni cambios antes de la decisión.

### B. Biblioteca y versionado
1. Decidir si `Documentos` pasa a llamarse visiblemente `Archivo Documental`.
2. Consultar la configuración real de versionado.
3. Acordar versiones principales, límite de conservación y necesidad de borradores/checkout.
4. Aplicar y verificar los cambios tras aprobación.

### C. Permisos y confidencialidad
1. Identificar miembros reales de Propietarios, Integrantes y Visitantes.
2. Definir quién necesita acceso a `Documentacion_Empresa` y a cada carpeta `04_Laboral`.
3. Mantener acceso amplio durante desarrollo; aplicar permisos específicos solo cuando Marian y el equipo autoricen el paso a producción.
4. Probar acceso con cuentas representativas antes de cargar documentos reales.

### D. Retención y sensibilidad
1. Clasificar documentos fiscales, mercantiles, bancarios, laborales, RGPD y cierres de caja.
2. Validar plazos de conservación con asesoría y normativa aplicable; no activar borrado automático con plazos no aprobados.
3. Revisar licencias y capacidades de Microsoft Purview disponibles en el tenant.
4. Decidir etiquetas, retención y eventual bloqueo de documentos cerrados.

### E. Modelo técnico e integración
1. Validar necesidad y finalidad de `Sys_Cola_Web`, `Sys_Log_Web`, `Sys_Proveedores` y `Sys_Incidencias`.
2. Aprobar columnas, tipos, estados, claves de idempotencia, trazabilidad y responsables.
3. Revisar el Script Delta antes de ejecutarlo; verificar permisos mínimos de Entra ID y alcance de `Sites.Selected`.
4. Obtener IDs reales de biblioteca/listas y rutas internas desde SharePoint.
5. Configurar Wix Secrets Manager y conexiones solo después de aprobar el modelo y custodiar credenciales fuera del chat.

### F. Power Automate y validación E2E
1. Inventariar y revisar los flujos existentes; no asumir que los cinco flujos citados en el borrador ya existen.
2. Diseñar y aprobar el constructor mensual, ingesta web y generación documental de Cierre Z.
3. Probar con datos sintéticos y entorno de desarrollo.
4. Verificar Wix → cola → SharePoint → registro/log, errores, reintentos e idempotencia.
5. Validar exportaciones, restauración de versiones y permisos con cuentas de prueba.

## 5. Criterios de cierre

- Histórico clasificado y destino aprobado.
- Nombre y versionado de la biblioteca confirmados y verificados.
- Matriz de permisos aprobada y probada.
- Política de conservación validada; Purview evaluado.
- Objetos técnicos y esquema aprobados antes de su creación.
- Flujos Power Automate inventariados, configurados y probados.
- Prueba E2E documentada con resultados reales, sin declarar PASS por análisis estático.

## 6. Estado de ejecución

**Hecho:** estructura documental base y verificación de carpetas.  
**Mantenido deliberadamente:** permisos heredados y biblioteca histórica.  
**Pendiente de reunión:** decisiones de histórico, nombre, versionado, permisos productivos, retención/Purview, diseño `Sys_*`, permisos de aplicación, Wix y Power Automate.  
**No verificado:** configuración real de versionado, automatizaciones existentes y pruebas E2E en runtime.
