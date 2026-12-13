# Guía operativa rápida — Marian Madrid

**Estado rector:** [STATE-NOW](STATE-NOW.md). **Cierre de Capa Externa:** [EXTERNAL-LAYER-COMPLETION-CHECKLIST](EXTERNAL-LAYER-COMPLETION-CHECKLIST.md). Esta guía no sustituye evidencias fechadas ni autoriza mutaciones.

## Autoridad y arquitectura

- Wix es el sistema de origen de las operaciones y datos nativos.
- GitHub `main` gobierna el código versionado, no el despliegue Velo ni el estado de Wix.
- SharePoint conserva copias de eventos fuente atómicos y documentos originales; la gestoría transforma RAW y genera documentos derivados en zonas separadas.
- Único destino del proyecto: sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`.
- El mapa lógico aprobado tiene exactamente ocho raíces: 01 Facturación emitida, 02 Facturación recibida, 03 Cierres Z, 04 Libros AEAT, 05 Paquetes de gestoría (solo derivados), 06 Inventario, 07 Laboral y 08 Auditoría/trazabilidad.
- No usar la biblioteca `Documentos`/`Documents`, ni el sitio `marianmadrid-QA-Sintetico-Integraciones`. No crear `09_Eventos_Operativos_Raw`. Los documentos históricos que mencionan esos destinos no son procedimientos ejecutables.
- Documento de inicio de la capa: [dossier operativo maestro](architecture/CAPA-EXTERNA-MASTER-DOSSIER.md); decisión vinculante: [ADR raw-source](architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md); rutas: [mapa de ocho raíces](architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md).

## Estado y accesos que no deben confundirse

- Wix actual está en test/Preview; la pasarela está desconectada y el propietario indica que los registros de Preview se anotan en sandbox con marcas sintéticas.
- `EXTERNAL_INTEGRATION_READ_ONLY=true`: mantener activo hasta superar todos los gates y obtener autorización expresa.
- `AEAT_TPV_FISCAL_WRITES_ENABLED=false`; producción fiscal no aprobada.
- **Confirmado por el propietario el 2026-12-13:** perfiles SharePoint `admin@marianmadrid.es` y `marian@marianmadrid.onmicrosoft.com` reconectados y permisos aumentados. No reutilizar errores 403 anteriores como estado actual sin repetir prueba en el sitio canónico.
- **Confirmado previamente por el propietario:** consentimiento de aplicación y permisos app-only verificados. El grant del sitio QA externo no demuestra grant en `MarianMadridCumplimiento`.
- **Confirmadas por el propietario:** conexiones Power Automate Management, Power Platform Admin V2 y SharePoint autenticadas. Esto no demuestra que existan flujos desplegados.
- Pendiente: ACL efectiva de perfiles en el sitio canónico, grant app-only específico del sitio canónico, token desde Wix Runtime, estructura QA/ACL y E2E con read-back SHA-256.
- `RawSourceOutbox` existe en el CMS Wix actual, revisión 1, permisos ADMIN y conteo consultado 0. Su esquema físico usa `payload` OBJECT; reconciliarlo con el envelope/adaptador antes de conectar productores.

## Código y transporte

- La corrección de destino Graph de la PR #1293 está fusionada en `main` (squash `2493206648305e69bdc20925584af006264f3ce8`): el writer utiliza la biblioteca/drive canónicos desde configuración y mantiene el aislamiento de rutas sintéticas. Esta integración de código no demuestra configuración de secretos, ACL, grant canónico ni ejecución Runtime.
- El mapa de ocho raíces y el resolvedor de rutas están integrados en código; el resolvedor no crea carpetas ni acredita su existencia física.
- La última evidencia de inventario físico documenta seis raíces; 05 y 07 siguen pendientes de provisión. Las carpetas QA previstas no deben crearse mediante operaciones path-based que puedan seleccionar la biblioteca predeterminada.
- No declarar escritor RAW ni E2E completados por la corrección del transporte C3/Graph. Mantener separados el contrato RAW por evento y los paquetes derivados C3.

## Reglas de seguridad

- No ejecutar cron jobs manualmente como test.
- No desactivar automatizaciones/notificaciones de negocio sin ventana aprobada y plan de continuidad.
- No tratar Preview como sandbox por su nombre: verificar los efectos nativos externos antes de acciones con notificaciones.
- No escribir en SharePoint ni habilitar Graph desde Runtime mientras el latch read-only siga activo.
- No activar pagos, remisiones AEAT ni producción.
- No mover, editar ni borrar históricos reales. CRUD solo en registros sintéticos aislados durante desarrollo.
- No exponer secretos, storage state ni datos personales en logs/evidencias.
- Antes de romper herencia ACL, inventariar principales y permisos que deben conservarse; no usar invitaciones parciales como sustituto de una matriz ACL revisada.

## Próximas prioridades

1. Cerrar inventario de productores y fuentes de los diez dominios/procesos del checklist.
2. Cerrar contratos JSON Schema RAW por dominio y pruebas round-trip sin transformación.
3. Reconciliar `RawSourceOutbox` físico con el envelope/adaptador y conectar productores.
4. Aprovisionar las rutas exactas dentro del drive canónico mediante operación que acepte explícitamente el drive ID.
5. Verificar ACL de gestor, perfiles y aplicación; confirmar grant app-only en el sitio canónico y separar laboral.
6. Verificar retención, versionado, auditoría, DLP y protección de borrado.
7. Ejecutar E2E sintético Wix Runtime → Graph → SharePoint → read-back SHA-256 con idempotencia.
8. Inventariar PA-01…PA-05 en el entorno real; PA no será escritor RAW.
9. Obtener aceptación de gestoría y revisión legal/privacidad antes de cualquier GO productivo.

Consultar [INDEX](INDEX.md), [STATE-NOW](STATE-NOW.md) y el [checklist de cierre de Capa Externa](EXTERNAL-LAYER-COMPLETION-CHECKLIST.md). Los informes fechados describen solo el recurso y momento que indican.


## Ronda 3 — estado operativo 2026-12-13
- Ocho raíces físicas confirmadas en la biblioteca canónica.
- P0 ACL: 01–04 y 06 heredan Members write; 05,07,08 tienen permisos directos diferentes.
- Cuatro subárboles QA siguen ausentes; no ejecutar writer.
- E2E externo solo con published-site runtime; workflow actual es smoke anónimo read-only, no E2E Graph.
- Ver [auditoría Ronda 3](audits/2026-12-13-ROUND3-EXTERNAL-LAYER-M365-READONLY.md) y [checklist de cierre](EXTERNAL-LAYER-COMPLETION-CHECKLIST.md).
