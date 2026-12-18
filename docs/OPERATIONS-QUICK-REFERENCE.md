# Guía operativa rápida — Marian Madrid

**Estado rector:** [STATE-NOW](STATE-NOW.md). Esta guía no sustituye evidencias fechadas ni autoriza mutaciones.

## Autoridad y arquitectura
- Wix es el sistema de origen de operaciones y datos nativos.
- GitHub `main` gobierna el código versionado, no el despliegue Velo ni el estado de Wix.
- SharePoint es custodia documental RAW; no calcula, clasifica, normaliza ni redondea datos fuente.
- Único destino: sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`.
- No usar la biblioteca `Documentos`/`Documents` ni el sitio QA externo revocado.

## GitHub
- `main`: `d34dafd874b0b9861b6fcea5d9a32612cc0de35f`; Backend quality gates y Gitleaks full-history scan: SUCCESS.
- Fusionadas: #1460, #1462, #1464, #1465, #1466, #1468, #1472 y #1473.
- Única PR abierta en este corte: #1463, Draft, captura RAW Bookings y ACL SharePoint. Checks del último HEAD deben ser SUCCESS; no fusionar por ser mergeable.
- #1467 está cerrada sin merge. Capa 3/gestoría continúa fuera de alcance.
- #1473 integra el script de reciclaje protegido de la biblioteca vacía Documentos; no se ha ejecutado y la biblioteca sigue presente.

## Wix y captura RAW
- Sitio Marian Madrid: Draft. El HEAD de #1463 no está acreditado como sincronizado en Wix Classic; no existe E2E Preview autenticado ejecutado para ese HEAD.
- `RAW_SOURCE_CAPTURE_MODE=disabled`; `EXTERNAL_INTEGRATION_READ_ONLY=true`; RELEASE NO-GO.
- RawSourceOutbox: revisión 19, 35 campos, 0 filas; permisos insert/update/remove/read=ADMIN; `serialized` encrypted+immutable; `payload` es un puntero OBJECT no cifrado.
- El read-back de CMS no acredita persistencia Runtime, colisión de `_id`, replays ni escritura Graph.
- El código RAW usa biblioteca/IDs canónicos y allowlist de raíces 08, 06 y 07. No contiene destino RAW al sitio QA externo ni a Documents. `_QA_SINTETICO` permanece como ruta heredada de C3; RAW no la usa.

## Reservas — issue #523
- CitasF2: 20 filas/20 bookingIds; CMS=17 CONFIRMED + 3 PENDING; nativo Bookings Reader V2=20 CANCELED.
- ControlOperativo: 14/20 IDs tienen markers (25 filas), pero 0 BOOKING_CANCELED; 0 filas tienen `meta.nativeStatusReconciliation`.
- CitasF2: 3 filas `recordNature=PRUEBA`, 17 sin valor; 2 nativas PAID frente a 2 CMS PENDING_LEDGER. Issue #523 sigue P1 abierta.
- El handler de cancelación y el cron reconciliador existen en código, pero no se ha acreditado entrega/ejecución Runtime. No ejecutar el cron ni modificar CMS hasta clasificar los 17 registros sin recordNature y revisar los dos PAID con issue #416.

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
1. Confirmar en Release Manager si existe una revisión Test Site y su exposición. El dominio público acredita publicación previa; GetSiteContext muestra la revisión actual del editor en Draft.
2. Wix Editor Velo events solo se ejecutan en sitio publicado; Test Site requiere publicación previa y comparte la base CMS con la revisión publicada. Scheduled jobs solo corren en la revisión publicada, no en Test Site.
3. El handler de cancelación actualiza CitasF2/ControlOperativo y puede crear rectificativa/recovery fiscal si la proyección está PAID. No usar ninguno de los 20 bookings observados ni ningún PAID. No ejecutar cron ni escrituras hasta que exista un registro sintético no pagado y autorización explícita; nunca tocar reservas nativas ni inferir reembolsos a partir de cancelaciones.

## Reglas de seguridad
- No ejecutar cron jobs manualmente como test.
- No tratar Preview como sandbox sin verificar aislamiento CMS y efectos nativos.
- No habilitar Graph, pagos, remisiones AEAT ni producción.
- No mover, editar ni borrar históricos reales.
- No exponer secretos, storage state ni datos personales en logs/evidencias.
- Mantener `AEAT_ENVIRONMENT_CONFIG.PRODUCTION_APPROVED=false` y escritores fiscales/comerciales/laborales cerrados.
