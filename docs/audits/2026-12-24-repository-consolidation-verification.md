# Auditoría de consolidación e implementación en repositorio — 2026-12-24

## Alcance y método

Revisión de GitHub sobre `nachoortegazgz/marianmadridz`, rama `main`, incluyendo HEAD, PRs recientes, archivos activos, historial de integración y Actions. Esta auditoría acredita el estado versionado y CI indicado; no acredita sincronización con Wix Editor, publicación, Runtime, tenant ni E2E.

- HEAD comprobado de `main`: `3c0a9eb3353b20a574cb1bd545b8a5e8fcd9a81a`.
- PRs #1746 y #1747 ya están integradas; la segunda deja el estado Wix como Draft y recoge la evidencia SharePoint de la primera.
- CI observado en main antes de esos merges: Backend offline quality gates SUCCESS y Documentation quality SUCCESS en `54862e268a6d77b3d8de28468ca62fea9b0b895a`. Los checks de PR #1746 y #1747 terminaron SUCCESS. CI sobre el nuevo HEAD debe comprobarse por SHA exacto y no se presume por herencia.
- Código y archivos consultados directamente en main; PR contrastadas por estado, SHA, archivos y checks.

## Avances integrados y comprobados en main

| Avance | Evidencia de integración | Verificación de repositorio |
|---|---|---|
| Bridge de reservas `MM_BOOK` | PR #1714, merge `133044d9dd154d4a21e8e238412479f38cee8eb1` | `#htmlWidgetCustomService.txt` envía `messageId` y `requestId` con el mismo valor; bridge conserva ambas validaciones. |
| Globals y diagnósticos de deployment Wix | PR #1717 y PR #1725 | Cambios file-scoped integrados; #1725 merge `b88f468b30684533f8418e70622e3d083946ee2a`. |
| Retirada de CMS Draft maintenance gates | PR #1723, merge `9bebfe2c96cd2becb1efd0a42792e04b0883cad3` | No existen `cmsDraftMaintenancePolicy.js` ni `cmsMaintenance.web.js` en main; se mantienen protecciones de integridad/append-only. |
| Permisos nativos Wix para anotaciones QA | PR #1726, merge `f42b5836652670f0e4204c33b852541d77ad6813` | Writer en main usa `Permissions.SiteMember` para crear/leer y `Permissions.Admin` para limpiar. No acredita permisos efectivos de colección ni Runtime. |
| Snapshot de tenant TPV | PR #1720 | Documenta lectura read-only: CajaActual 0, un movimiento QA sin proyectar, ocho transacciones simuladas, cero cierres Z. |
| Fondo de apertura TPV 300 EUR | PR #1721, merge `e98d4b9057a8b73201dda4e1c2cf27e667119b81` | HTML versionado pre-rellena 300,00 editable para primera declaración. No abre caja ni escribe CMS. |
| Hooks CMS huérfanos de catálogo | PR #1731, merge `d63053884cbd16fb2a843727118cdead751c2a9f` | Corrección de hooks y test contractual integrados. |
| Reconciliación documental de CMS Draft | PR #1730, merge `49083a66f31f49cb26f3698ddf1486399506f36a` | Índice marca la auditoría Draft como histórica/supersedida. |
| Estado SharePoint y Wix | PR #1746 y #1747, merges `bd68e8a273192d080690246ec6780c73da65296f` y `3c0a9eb3353b20a574cb1bd545b8a5e8fcd9a81a` | STATE-NOW/REALITY/FAILURES recogen Wix Draft; carpetas QA_Annotations y ruta T4 observadas por Graph; T4 vacía y 2026-T4 intacta. Sync y upload siguen deshabilitados/no ejecutados. |

## Avances no integrados o parcialmente implementados

### Retirada de QAE2ESimulaciones

- PR #1724 se cerró sin merge; su descripción indica que fue sustituida por #1729.
- PR #1729 también se cerró sin merge. Pretendía retirar writer/core/config QAE2E, bridge/allowlist TPV, dominio SharePoint y tests, conservando intactos los registros históricos y trasladando evidencia a JSON local del runner.
- El check `Backend quality gates` del SHA `4c8048f581b56ded25772bed4b6735464fa069e8` terminó FAILURE en Layer 2. `Wix platform guards` y `Markdown local links` terminaron SUCCESS.
- Verificación directa de main: `src/backend/qaE2eAnnotations.web.js` sigue existiendo. La retirada completa NO está implementada en main. No borrar datos históricos ni afirmar que el runner sustituto está aceptado.

### Documentación pendiente

- Las PR #1746 y #1747 ya están integradas. Su estado final prevalece sobre descripciones de PR que quedaron desactualizadas.
- El índice y los documentos canónicos ahora enlazan y reflejan los hallazgos de SharePoint y Wix Draft; esto no acredita upload de archivos, checksum/read-back de artefactos, sincronización ni avance de cursor.

## Estado de aceptación fuera de GitHub

- GetSiteContext documentado: Wix está en estado Draft, Editor clásico y Velo activo. No se ha acreditado qué revisión está instalada en el Editor ni una publicación posterior.
- La última lectura tenant documentada indica `CajaActual=0` y `HistoricoCierresZ=0`; no inicializar ni fabricar registros para hacer pasar QA.
- Reservas duales F1/F2 y TPV autenticado no tienen aceptación E2E Runtime acreditada por estos checks.
- SharePoint: las carpetas están verificadas por Graph; sync permanece deshabilitado y no hay upload/checksum/read-back de artefactos ni avance de cursor.
- AEAT/SIF/Veri*Factu continúa aislada; no habilitar remisiones ni writers fiscales.

## Decisión

**Repositorio: integración parcial; aceptación de producto: NO-GO.**

No se fusionó ninguna PR, no se modificó `main`, no se publicó Wix, no se modificaron datos del tenant y no se ejecutó ningún proceso fiscal o de pago. La siguiente tarea de código pendiente es recuperar el trabajo de #1729 sobre el HEAD vigente, diagnosticar el fallo Layer 2 y volver a ejecutar CI completo antes de abrir una PR nueva.
