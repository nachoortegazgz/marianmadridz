# Plan de continuación — SharePoint Marian Madrid

**Sitio:** Marian Madrid - Archivo de Cumplimiento  
**Biblioteca de trabajo:** Documentos  
**Estado:** fase de desarrollo; la estructura documental base ya está creada y verificada.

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
