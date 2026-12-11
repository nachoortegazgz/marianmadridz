# Hito: preparación segura para pruebas online read-only

Fecha de auditoría: 2026-12-12  
Rama de trabajo: `safety/readonly-ecosystem-audit-20261212`  
Repositorio: `nachoortegazgz/marianmadridz`  
Estado: **barrera de solo lectura implementada en código; ejecución CI y validación online aún pendientes**.

## Objetivo y límites

Preparar el ecosistema Wix/Velo + M365/SharePoint para inspecciones online sin crear, modificar, borrar, enviar ni contabilizar datos. Wix sigue siendo SSOT. La capa externa se trata como destino de archivo y consulta, no como origen autoritativo.

No se ejecutaron escrituras en Wix, Microsoft Graph, SharePoint ni AEAT durante esta intervención. No se crearon colecciones, listas, carpetas, archivos, facturas, reservas ni pedidos. No se cambiaron permisos ni secretos.

## Cambios de código

1. `src/backend/internalConfig.js`: nueva constante SSOT `EXTERNAL_INTEGRATION_READ_ONLY = true`. El valor debe permanecer activado durante las pruebas online de solo lectura.
2. `src/backend/exports/exportCore.js`: las operaciones internas de preparación y entrega Capa 3 fallan de forma cerrada con `C3_READ_ONLY_MODE` antes de leer fuentes fiscales, escribir el outbox Wix o llamar a Microsoft Graph. La barrera está en el core, por lo que también alcanza llamadas internas/cron que utilicen estas funciones.
3. `src/backend/tests/readonly-ecosystem-gate.test.mjs`: cuatro pruebas de contrato para el latch, bloqueo de preparación, bloqueo de entrega y controles de acceso en los web methods. El runner canónico `run-all.mjs` descubre automáticamente suites `*.test.mjs`.

## Hallazgos del inventario

- Sitio Wix: Marian Madrid Peluquería y Estética; Velo habilitado; moneda EUR; idioma español; zona horaria Europe/Madrid; estado de sitio indicado como borrador en la consulta realizada.
- Aplicaciones nativas identificadas: Stores (Catálogo V3), Invoices V1, Bookings, Payments, Forms & Payments, Members Area, Gift Cards, Blog y Promote SEO.
- Inventario CMS consultado por API de lectura: 42 colecciones en la respuesta recibida. Se identificaron colecciones operativas y de contabilidad, además de colecciones de apps Wix. La existencia de una colección no acredita por sí sola integridad fiscal ni correspondencia completa de campos.
- No se localizaron en ese inventario `AeatFiscalLedger`, `AeatFiscalOutbox` ni el singleton `CONFIG_SISTEMA_FISCAL`. No deben crearse durante este hito.
- SharePoint: se resolvió el sitio `MarianMadridCumplimiento` y la biblioteca `MarianMadrid_RegistroFiscal`. La respuesta de permisos no permitió confirmar roles efectivos (el grupo devuelto tenía `roles=[]`). No se presume autorización de escritura.
- Código Capa 3 existente: outbox Wix, contrato/serialización, validación de paquete sintético, hash SHA-256, Microsoft Graph, creación de carpeta QA, carga y lectura de verificación. Por ser mutaciones, preparación y entrega quedan bloqueadas globalmente en este hito.

## Protocolo de pruebas permitido

Permitido:
- GET de metadatos de sitio, listas, bibliotecas, colecciones y esquemas.
- GET de registros estrictamente necesarios, con minimización de datos personales y paginación acotada.
- Lectura de estado/configuración sin revelar valores de secretos.
- Ejecución offline con adaptadores simulados.
- Comprobación de configuración, rutas, permisos declarados y contratos sin mutaciones.

Prohibido mientras `EXTERNAL_INTEGRATION_READ_ONLY` sea true:
- Preparar paquetes Capa 3 (escribe `RegistroIntegracion`).
- Entregar/reintentar paquetes (escribe en SharePoint y luego en outbox).
- POST/PUT/PATCH/DELETE a Wix, Graph o SharePoint.
- Crear reservas/pedidos/pagos/facturas, ejecutar TPV, enviar notificaciones, ejecutar cierres o fichajes.
- Enviar información a AEAT o habilitar producción fiscal.
- Alterar permisos, secretos, configuración de aplicaciones o automatizaciones.

## Gates para declarar el hito validado

1. CI ejecuta `npm test` y `npm run lint` en la rama; todas las suites pasan.
2. Las cuatro pruebas `C3-READONLY-*` pasan.
3. Prueba online GET-only en Wix confirma el inventario de colecciones y metadatos de las colecciones requeridas, con paginación completa y errores explícitos.
4. Prueba online GET-only en SharePoint confirma sitio, biblioteca, listas y permisos efectivos; si los permisos no son legibles, el gate queda bloqueado.
5. Se verifica que las tareas programadas y web methods no invocan rutas de escritura alternativas que eludan `exportCore`.
6. Se documenta el diff de configuración y no existen cambios en Wix/SharePoint/AEAT durante la prueba.
7. No se habilita entrega sintética hasta disponer de una biblioteca de pruebas aislada, permisos mínimos verificados y aprobación explícita para ese test de escritura.

## Métricas y estado

| Métrica | Resultado |
|---|---:|
| Sitios Wix identificados | 1 |
| Aplicaciones nativas identificadas | 9 |
| Colecciones CMS en respuesta | 42 |
| Biblioteca fiscal SharePoint identificada | 1 |
| Barreras globales Capa 3 añadidas | 2 (preparación y entrega) |
| Pruebas de contrato añadidas | 4 |
| Escrituras externas ejecutadas en esta intervención | 0 |
| Mutaciones Wix ejecutadas en esta intervención | 0 |
| Envíos AEAT ejecutados | 0 |
| Ejecución CI validada en esta intervención | Pendiente |
| Pruebas online GET-only completas | Pendiente |
| Hito certificado como listo para pruebas online | **No todavía** |

## Riesgos y pendientes explícitos

- Confirmar la cobertura real de permisos CMS y la visibilidad de campos de las colecciones de aplicaciones Wix; no asumir que Preview equivale a Sandbox.
- Completar la matriz campo-origen Wix -> destino SharePoint, con obligatoriedad, tipo, transformación, retención, base legal y evidencia de origen.
- Verificar los cron jobs y automatizaciones fuera de Capa 3 para descartar escritores de negocio o notificaciones durante ventanas de prueba.
- Verificar permisos efectivos Graph/SharePoint mediante lecturas autorizadas; no ampliar permisos para superar un fallo de lectura.
- Resolver la ausencia de colecciones AEAT y configuración fiscal en una fase separada, con especificación oficial y revisión fiscal; no improvisar estructuras.
- El estado del sitio aparece como borrador: antes de probar la URL pública hay que confirmar cuál es la URL publicada y cuál la de preview, sin ejecutar acciones comerciales.

## Regla de salida del modo read-only

No cambiar `EXTERNAL_INTEGRATION_READ_ONLY` a false como parte de una prueba de lectura. Solo podrá cambiarse en un cambio separado, revisado y aprobado, después de verificar entorno de pruebas aislado, permisos mínimos, datos sintéticos, idempotencia, rollback y ausencia de efectos fiscales/comerciales reales.
