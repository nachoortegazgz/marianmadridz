# Guía operativa rápida — Marian Madrid

**Estado rector:** [STATE-NOW](STATE-NOW.md). Esta guía no sustituye evidencias fechadas ni autoriza mutaciones.

## Autoridad y arquitectura
- Wix es el sistema de origen de operaciones y datos nativos.
- GitHub `main` gobierna el código versionado, no el despliegue Velo ni el estado de Wix.
- SharePoint es custodia documental RAW; no calcula, clasifica, normaliza ni redondea datos fuente.
- Único destino: sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`.
- No usar la biblioteca `Documentos`/`Documents` ni el sitio QA externo revocado.

## GitHub
- HEAD operativo de `main` según [STATE-NOW](STATE-NOW.md): `70eaf572a201e3e935a381328b3a8003cb0c1db1`.
- PR #1498 está abierta, documental, sin fusionar. Consultar su HEAD y checks vivos antes de afirmar CI PASS.
- No usar los números/estados de PR históricos de esta guía como estado vigente. Consultar GitHub y STATE-NOW.

## Wix y captura RAW
- Sitio Marian Madrid: Draft. El HEAD de #1463 no está acreditado como sincronizado en Wix Classic; no existe E2E Preview autenticado ejecutado para ese HEAD.
- Los latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` fueron retirados de `main`; no citarlos como gates efectivos. Consultar configuración actual y [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md#6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia).
- La lectura CMS de RawSourceOutbox (17-12-2026) devolvió revisión 19, 35 campos y 0 filas; es evidencia histórica, no inventario live de este corte.
- El writer por defecto no inyecta adaptador Outbox; el core devuelve `NOT_QUEUED / RAW_OUTBOX_ATOMIC_ADAPTER_REQUIRED`. No hay captura persistida demostrada.
- El código RAW usa biblioteca/IDs canónicos y allowlist de raíces 08, 06 y 07. No contiene destino RAW al sitio QA externo ni a Documents. `_QA_SINTETICO` permanece como ruta heredada de C3; RAW no la usa.

## Reservas — issue #523
- Issue #523 continúa abierta. Sus conteos y discrepancias son evidencia histórica fechada; no se han revalidado en este corte.
- El handler de cancelación y el cron reconciliador existen en código, pero no se ha acreditado entrega/ejecución Runtime. No ejecutar cron ni modificar CMS sin clasificación y autorización.

## SharePoint y permisos
- Las ocho raíces canónicas existen en `MarianMadrid_RegistroFiscal`.
- ACL recursiva, herencia, grupos anidados y privilegios mínimos app-only no están certificados. El script de ACL de #1463 no se ha ejecutado.
- `Documentos` sigue en el sitio y su raíz está vacía. #1473 aporta un script PnP que exige preflight vacío y confirmaciones de dependencias/retención; requiere ejecución administrativa controlada.
- No modificar secretos, grants, ACL, archivos, carpetas ni listas durante las pruebas de código.

## Power Automate
- Los blueprints PA-01..PA-05 y las filas de listas técnicas no demuestran despliegue de flujos automáticos ni deduplicación concurrente.
- Power Automate no será escritor de hechos RAW ni transformará valores fuente.
- La conexión con gestoría y C3 sigue pausada.

## Siguiente acción crítica
1. Cerrar CMS-01..CMS-06 de [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md), empezando por el guard fail-closed Published y la matriz CRUD por hook.
2. Resolver el adaptador Outbox predeterminado y su autorización sin habilitar transporte Graph ni escrituras externas.
3. Ejecutar las pruebas autenticadas de Preview/Sandbox solo cuando la revisión y el aislamiento estén demostrados; obtener read-back nativo.

## Reglas de seguridad
- No ejecutar cron jobs manualmente como test.
- No tratar Preview como sandbox sin verificar aislamiento CMS y efectos nativos.
- No habilitar Graph, pagos, remisiones AEAT ni producción.
- No mover, editar ni borrar históricos reales.
- No exponer secretos, storage state ni datos personales en logs/evidencias.
- Mantener `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false` y escritores fiscales/comerciales/laborales cerrados.
