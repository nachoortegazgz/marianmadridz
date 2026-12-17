# Guía operativa rápida — Marian Madrid

**Estado rector:** [STATE-NOW](STATE-NOW.md). **Plan operativo:** [MVP-DEPLOYMENT-MASTER-PLAN](MVP-DEPLOYMENT-MASTER-PLAN.md). Esta guía no sustituye evidencias fechadas ni autoriza mutaciones.

## Autoridad y arquitectura
- Wix es el sistema de origen de operaciones y datos nativos.
- GitHub `main` gobierna el código versionado, no el despliegue Velo ni el estado de Wix.
- SharePoint es custodia documental y de datos atómicos originales; la gestoría transforma RAW y genera documentos derivados en zonas separadas.
- Único destino del proyecto: sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`.
- No usar la biblioteca `Documentos`/`Documents` ni el sitio `marianmadrid-QA-Sintetico-Integraciones`. Las referencias históricas a esos destinos no son procedimientos ejecutables.

## Estado de repositorio
- Baseline de esta actualización: `main` en `8b4a601fef85d9229c526a7da89468c1286bc67c`.
- Integradas: PR #1460 (SSOT reservas duales), #1462 (autorización CMS Draft USER/MEMBER), #1465 (checklist crítica) y #1466 (permisos efectivos de aplicación).
- Pendientes de integración: #1463 (captura RAW y eventos Bookings, Draft), #1464 (contratos TPV Editor Preview, Draft) y #1467 (Capa 3, Draft por bloqueo de seguridad).
- El CI post-merge de `main` debe comprobarse por SHA; documentación y secret scanning ya pasaron para el baseline, backend offline estaba todavía en ejecución al último sondeo.
- No declarar limpieza integral de código: la revisión y cierre de deuda de las ramas funcionales pendientes aún no están completados.

## Estado Wix y RAW
- Sitio Marian Madrid: Draft. No se ha desplegado el código de estas PR ni se ha certificado Wix Runtime E2E.
- `RAW_SOURCE_CAPTURE_MODE=disabled` y `EXTERNAL_INTEGRATION_READ_ONLY=true`; no habilitar captura, recuperación ni entrega externa.
- El CMS `RawSourceOutbox` existe. El read-back más reciente incorporado en la revisión de PR #1463 informa revisión 19, 35 campos, permisos de colección ADMIN y recuento 0. La semántica Runtime de inserción duplicada/read-back sigue sin certificarse.
- Los dominios de facturas, inventario y documentos no tienen productores RAW equivalentes acreditados. El ciclo nativo completo de Bookings requiere validación Runtime.
- El transporte RAW actual de `src/backend/exports/sharePointGraph.js` usa `RAW_LIBRARY_NAME = TARGET_LIBRARY_NAME = MarianMadrid_RegistroFiscal`, el Site ID/Drive ID canónicos y allowlist de rutas bajo las raíces RAW. **No usa un destino QA externo ni la biblioteca Documents.**
- `SYNTHETIC_QA_ROOT = _QA_SINTETICO` es una ruta histórica del transporte C3 trimestral, no del transporte RAW. C3 permanece separado de las fuentes atómicas.
- No se ha demostrado aún token app-only desde Wix Runtime, escritura Graph y read-back SHA-256 bajo esa identidad.

## SharePoint, ACL y permisos de aplicación
- La biblioteca canónica es `MarianMadrid_RegistroFiscal`; no crear ni reutilizar bibliotecas alternativas.
- Las lecturas delegadas de usuarios no prueban permisos de aplicación ni ACL efectiva recursiva.
- La auditoría de permisos de aplicación (#1466) confirmó `Sites.Selected` y un grant `write` para el sitio canónico, pero también permisos globales efectivos adicionales (`Sites.Read.All`, `Sites.ReadWrite.All` y `Sites.FullControl.All`). No se ha demostrado principio de mínimo privilegio.
- Read-back de ACL de raíces y descendientes sigue incompleto. La revisión de PR #1463 propone endurecer `Integrantes` en raíces operativas y retirar acceso en 05/07, pero el script no se ha ejecutado. No aplicar ACL sin matriz aprobada, auditoría de herencia/grupos anidados y read-back recursivo.
- Los archivos probe cuya eliminación devolvió 404 y que después aparecieron en listado no se consideran borrados. La limpieza de esos artefactos sigue pendiente de verificación.
- No modificar secretos, grants, ACL, archivos, carpetas ni listas durante las pruebas de código.

## Power Automate
- PA-01..PA-05 están descritos en el repositorio como blueprints; no afirmar que están desplegados ni automatizados en el tenant sin inspección administrativa.
- El bridge QA de SharePoint sigue sin publicar/ejecutar y su conexión OAuth no está resuelta.
- Power Automate no debe convertirse en escritor de hechos RAW ni calcular, normalizar o transformar valores atómicos.
- Las listas técnicas y sus índices/ACL requieren read-back de tenant y pruebas de deduplicación concurrente; ejecuciones secuenciales no prueban atomicidad.

## Reglas de seguridad
- No ejecutar cron jobs manualmente como test.
- No desactivar automatizaciones/notificaciones de negocio sin ventana aprobada y plan de continuidad.
- No tratar Preview como sandbox por su nombre: verificar aislamiento de CMS y efectos nativos externos antes de cualquier prueba con escritura.
- No escribir en SharePoint ni habilitar Graph desde Runtime mientras el latch read-only siga activo.
- No activar pagos, remisiones AEAT ni producción.
- No mover, editar ni borrar históricos reales. CRUD solo en registros sintéticos aislados durante desarrollo.
- No exponer secretos, storage state ni datos personales en logs/evidencias.
- Mantener `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false`, escritores fiscales/comerciales/laborales cerrados y `RELEASE: NO-GO`.

## Bloqueo Capa 3 — PR #1467
- La propuesta elimina el latch `EXTERNAL_INTEGRATION_READ_ONLY` de preparación/entrega C3 y el gate de secreto sintético.
- También mueve los artefactos `SYNTHETIC_TEST` a carpetas trimestrales operativas `AAAA-Tn` en vez de mantenerlos en `_QA_SINTETICO`.
- No fusionar: el marcador `PRUEBA-` no convierte una carpeta operativa en entorno de pruebas. La preparación/entrega C3 sigue fuera de alcance mientras la integración con gestoría esté pausada y no exista aprobación específica.
- La solución debe conservar el bloqueo C3 y aislar las pruebas de las carpetas operativas. No sustituir el gate de entrega por la clasificación fiscal.

## Próximas prioridades
1. Completar CI post-merge de `main` y reconciliar ramas #1463/#1464 con la nueva base.
2. Revisar #1463 por contratos, idempotencia Runtime, productores Bookings y alcance real del script ACL antes de salir de Draft.
3. Ejecutar Wix Preview read-only autenticado; no habilitar escrituras para conseguir evidencia.
4. Certificar token app-only, grant efectivo, ACL recursiva y read-back Graph SHA-256 sin escribir datos de negocio.
5. Inspeccionar el tenant Power Automate y sus cuatro listas técnicas; separar blueprint, flujo desplegado y ejecución probada.
6. Retomar C3/gestoría únicamente mediante autorización y plan de pruebas independientes.

Consultar [INDEX](INDEX.md), [STATE-NOW](STATE-NOW.md), [auditoría de permisos de aplicación](audits/2026-12-17-M365-VERIFIED-APP-PERMISSIONS.md) y [auditoría de ACL/RAW](audits/2026-12-17-CAPA3-ACL-AND-RAW-GATES.md).
