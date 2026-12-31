# Integraciones — alcance y vigencia

**Revisión:** 2026-12-31.  
**Estado de aceptación:** NO-GO / Runtime y conciliación externos no aceptados.

> Este documento describe configuración observada y código versionado; no autoriza activar automatizaciones, jobs, writers, conexiones ni efectos externos. [STATE-NOW](../STATE-NOW.md) es la fuente única del estado operativo.

## 1. Wix — sitio y aplicaciones

**Lectura actual de GetSiteContext (2026-12-30):**
- Sitio: Marian Madrid Peluquería y Estética.
- Estado devuelto: **Draft**.
- Editor clásico, Velo habilitado, moneda EUR y zona horaria Europe/Madrid.
- Apps instaladas: Wix Bookings, Forms & Payments, Gift Cards, Invoices V1, Members Area, Payments, Stores Catalog V3, Blog y Promote SEO.

El estado Draft actual prevalece sobre snapshots históricos que describían Published. No se ha demostrado sincronización Git → Wix Editor ni despliegue de la revisión actual del repositorio. No publicar ni desplegar como parte de esta auditoría.

## 2. Wix Automations V2 — inventario read-only

**Consulta paginada del tenant (2026-12-30):**
- 166 automatizaciones devueltas.
- 14 con configuration.status=ACTIVE: 10 PREINSTALLED y 4 APPLICATION.
- Las 10 PREINSTALLED incluyen acciones nativas de email y notificaciones/push asociadas a eventos de tarjeta guardada, visitantes, asistente, formularios, miembros, suscripciones, límites CMS y restablecimiento de contraseña.
- Las 4 APPLICATION observadas:
  - Dos disparadores de formulario con acción de email (formularios de contacto).
  - Dos disparadores programados con acción agent_maker-delegate_to_llm: «Configuración de servicios y productos de tienda» y «Auditoría y corrección de TPV personalizada».

**Límites de evidencia:** se leyó la configuración de Automations V2; no se inspeccionaron las definiciones internas de las dos tareas Agent Maker ni sus historiales/logs de ejecución. La consulta de automatizaciones no acredita entregas, ejecuciones pasadas ni destinatarios finales.

**Decisión operativa:** no crear, activar, desactivar, editar ni disparar automatizaciones durante QA. Las automatizaciones PREINSTALLED protegidas no deben eludirse ni modificarse mediante desinstalación de apps. Issue [#520](https://github.com/nachoortegazgz/marianmadridz/issues/520) permanece abierta hasta clasificar tareas e historial y establecer contención segura para E2E.

## 3. SharePoint / Microsoft Graph

**Código de main verificado:**
- Se retiró `SHAREPOINT_SYNC_CONFIG.ENABLED` de `src/backend/internalConfig.js`; `SHAREPOINT_SYNC_CONFIG` conserva únicamente límites operativos (presupuesto, lote, ventana incremental y TTL del lock).
- `runSharePointSync()` no tiene interruptor global y ejecuta la sincronización de los dominios solicitados, sujeto a sus proyecciones allowlisted, revisión de privacidad, permisos Graph, lock/idempotencia y cursores CAS.
- `syncSharePointRegistryJob()` delega directamente en `runSharePointSync()` y continúa programado cada hora (`9 * * * *`).
- `EXECUTION_TRACES_SYNC_ENABLED` permanece independiente: `executionTraces` sigue devolviendo `SKIPPED` cuando ese gate está cerrado; retirar el interruptor general no lo habilita.
- El cambio habilita el camino normal en código, no acredita que el cron esté desplegado/ejecutándose en Wix Runtime ni que Graph/ACL/upload/read-back estén aceptados. No se ejecutó una sincronización real en esta intervención.

**Aceptación externa pendiente:** identidad app-only efectiva, grant Sites.Selected, ACL efectiva, upload/read-back SHA-256, idempotencia y conciliación extremo a extremo. Las atestaciones históricas del operador no se presentan como una nueva lectura API independiente.

Power Automate se limita a alertas y conciliación según la decisión del proyecto. No se han creado ni modificado flujos. El inventario de flujos y conexiones no se pudo consultar en esta sesión porque FlowStudio rechazó la operación por límite del plan; por tanto, el estado de esos flujos queda **NO VERIFICADO**, no se presume vacío ni inactivo.

## 4. AEAT / Veri*Factu

**Código de main verificado:**
- AEAT_TPV_FISCAL_WRITES_ENABLED=false.
- AEAT_EXTERNAL_COMMUNICATIONS_ENABLED=false.
- AEAT_ENVIRONMENT_CONFIG.DEFAULT_ENVIRONMENT="TEST_EXTERNAL".
- AEAT_ENVIRONMENT_CONFIG.ALLOWED_ENVIRONMENTS=["TEST_EXTERNAL"].
- AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false.

Veri*Factu queda fuera del MVP. No ejecutar writers fiscales, remisiones, comunicaciones externas ni cambios de configuración fiscal en este cierre.

## 5. Notificaciones y pagos

- BOOKING_PARTICIPANT_NOTIFICATIONS_ENABLED=false en código.
- Las automatizaciones Wix preinstaladas de plataforma siguen activas según el inventario; no disparar eventos de QA que puedan enviar emails o notificaciones.
- No ejecutar cobros/capturas reales. La presencia de Wix Payments en las apps instaladas no acredita cuenta activa, método habilitado ni transacción probada.
- No asumir que una prueba de pago Wix Test Mode admite checkout de Wix Bookings.

## 6. Documentación y decisiones

1. [STATE-NOW](../STATE-NOW.md) — estado operativo único.
2. [PROJECT-DIRECTIVES](../PROJECT-DIRECTIVES.md) — alcance, decisiones e invariantes.
3. [AGENT-EXECUTION-ALGORITHM](../AGENT-EXECUTION-ALGORITHM.md) — ciclo F0–F12.
4. [Issue #520](https://github.com/nachoortegazgz/marianmadridz/issues/520) — automatizaciones Wix activas y efectos pendientes de clasificar.

Los documentos de arquitectura, runbooks y auditorías antiguas se conservan como evidencia histórica; sus estados de configuración no prevalecen sobre lecturas actuales ni sobre el código del SHA inspeccionado.

## 7. Gates de cierre

- [ ] Inventario y efectos de automatizaciones Wix clasificados, incluidas las dos tareas Agent Maker y su historial.
- [ ] Flujos y conexiones Power Automate inspeccionados con acceso operativo.
- [ ] SharePoint/Graph: identidad, ACL, upload/read-back y conciliación E2E aceptados.
- [ ] Runtime Wix autenticado para reservas, TPV, roles, caja y lecturas posteriores.
- [ ] Git → Wix Editor/Preview sincronizado y verificado.
- [ ] Publicación, pagos reales, notificaciones, automatizaciones y remisiones fiscales solo tras gates y autorización específicos.

**Resultado actual:** configuración Wix parcialmente inventariada; writer SharePoint presente en código y cron horario declarado, pero despliegue Wix Runtime, identidad app-only, permisos, read-back y conciliación no aceptados; Power Automate sin inventario actual; AEAT bloqueado para producción. RELEASE permanece NO-GO.

## 8. Plan operativo y desarrollo maestro de sincronización

Consultar [Plan operativo Wix → SharePoint (2026-12-31)](../architecture/WIX-SHAREPOINT-SYNC-OPERATING-PLAN-2026-12-31.md) para el contrato de datos, dominios, formato JSON, rutas, periodicidad horaria, lotes, ventanas de solape, reintentos, idempotencia, pruebas y gates de aceptación.

Consultar también [Plan maestro de desarrollo y liberación de capa externa (2026-12-31)](../architecture/WIX-SHAREPOINT-MASTER-DEVELOPMENT-AND-EXTERNAL-RELEASE-PLAN-2026-12-31.md) para la matriz de dominios, inventario de campos, fases P0–P9, configuración de Graph/SharePoint, requisitos de secretos, evidencias, datos ausentes, runbook y criterios GO/NO-GO. Este plan documenta la configuración observada y las decisiones; no es una orden de activación.
