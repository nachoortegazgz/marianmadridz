# Guía operativa rápida — Marian Madrid

**Estado rector:** [STATE-NOW](STATE-NOW.md). **Plan operativo:** [MVP-DEPLOYMENT-MASTER-PLAN](MVP-DEPLOYMENT-MASTER-PLAN.md). Esta guía no sustituye las evidencias fechadas ni autoriza mutaciones.

## Autoridad y arquitectura
- Wix es el sistema de origen de las operaciones y datos nativos.
- GitHub `main` gobierna el código versionado, no el despliegue Velo ni el estado de Wix.
- SharePoint es custodia documental y de datos atómicos originales; la gestoría transforma RAW y genera documentos derivados en zonas separadas.
- Único destino del proyecto: sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`.
- No usar la biblioteca `Documentos`/`Documents`, ni el sitio `marianmadrid-QA-Sintetico-Integraciones`. Los documentos históricos que mencionan esos destinos no son procedimientos ejecutables.

## Estado y accesos que no deben confundirse
- Wix actual: Site ID `188bed94-177c-4bc9-a9f0-35080d874f3e`; estado conocido Draft; `Europe/Madrid`. El propietario confirma que el sitio sigue en test, la pasarela está desconectada y los registros de Preview se anotan en sandbox con marcas sintéticas.
- `EXTERNAL_INTEGRATION_READ_ONLY=true`: mantener activo hasta gates.
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; producción fiscal no aprobada.
- **Confirmado por el propietario en chats 2026-12-13:** perfiles SharePoint `admin@marianmadrid.es` y `marian@marianmadrid.onmicrosoft.com` reconectados y permisos aumentados. No reutilizar errores 403 anteriores como estado actual sin repetir prueba en el sitio canónico.
- **Confirmado previamente por el propietario:** consentimiento de aplicación, permisos app-only y `Sites.Selected: write` verificados. El grant documentado en el sitio QA externo no demuestra grant en `MarianMadridCumplimiento`.
- **Confirmadas por el propietario:** conexiones Power Automate Management, Power Platform Admin V2 y SharePoint autenticadas. Esto no demuestra que existan flujos desplegados.
- Pendiente distinto: read-back de permisos efectivos actuales en el sitio canónico, grant app-only específico del sitio canónico, token desde Wix Runtime y E2E con read-back SHA-256.
- `RawSourceOutbox` existe en el CMS Wix actual, revisión 1, permisos ADMIN y conteo consultado 0. No conectar el writer hasta reconciliar el esquema físico con el adaptador y revisar Preview/Live.

## Reglas de seguridad
- No ejecutar cron jobs manualmente como test.
- No desactivar automatizaciones/notificaciones de negocio sin ventana aprobada y plan de continuidad.
- No tratar Preview como sandbox por su nombre: el propietario confirma el aislamiento de registros en colecciones sandbox; verificar efectos nativos externos antes de acciones con notificaciones.
- No escribir en SharePoint ni habilitar Graph desde Runtime mientras el latch read-only siga activo.
- No activar pagos, remisiones AEAT ni producción.
- No mover, editar ni borrar históricos reales. CRUD solo en registros sintéticos aislados durante desarrollo.
- No exponer secretos, storage state ni datos personales en logs/evidencias.

## Estado del transporte RAW y QA físico
La corrección de transporte RAW quedó integrada en PR #1293 (squash
`2493206648305e69bdc20925584af006264f3ce8`): el writer usa
`GRAPH_SITE_ID` y `GRAPH_DRIVE_ID`, valida el drive
`MarianMadrid_RegistroFiscal` y enruta QA bajo la raíz funcional mediante
`_QA_SINTETICO`. No queda pendiente aquella corrección de constantes.

Sí queda pendiente ejecutar el provisionador exacto
`scripts/m365/Provision-MarianaMadridRawQaTree.ps1` y comprobar los once destinos terminales de vuelta, ACL específicas y grant app-only del sitio canónico. Mantener
`EXTERNAL_INTEGRATION_READ_ONLY=true` hasta acreditar esos gates.

## Próximas prioridades
1. Reconciliar contrato CMS `RawSourceOutbox` y adaptador.
2. Provisionar y verificar las cuatro rutas QA con Drive ID exacto; configurar ACL y grant app-only canónicos.
3. Verificar permisos actuales de ambos perfiles y grant app-only en el sitio canónico, aprovechando las reconexiones ya realizadas.
4. Completar el inventario de productores RAW y contratos por dominio.
5. Conectar Wix Runtime y certificar E2E sintético con idempotencia, read-back y SHA-256.
6. Inventariar Power Automate mediante las conexiones ya autenticadas; PA no será escritor RAW.
7. Completar aceptación funcional y fiscal antes de cualquier GO productivo.

Consultar [INDEX](INDEX.md) y [auditoría de reconciliación documental](audits/2026-12-13-DOCUMENTATION-RECONCILIATION.md). Los informes fechados de otros destinos o permisos describen solo el recurso y momento que indican.
