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
