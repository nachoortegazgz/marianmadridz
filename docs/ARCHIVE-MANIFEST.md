# Archivo histórico

La documentación activa y su jerarquía se encuentran en [AI-CONTEXT](AI-CONTEXT.md), [AI-ENTRYPOINT](AI-ENTRYPOINT.md) y [INDEX](INDEX.md). AI-CONTEXT es la única entrada consultiva compacta; AI-ENTRYPOINT/AI-INDEX son punteros de compatibilidad. El directorio `docs/archive/2026-11/` conserva decisiones, auditorías, snapshots de CMS, contratos y handoffs fechados que permiten reconstruir por qué se tomaron decisiones y qué se observó en cada momento.

## Política

- El archivo no es fuente operativa ni prueba del estado actual.
- No copiar snapshots antiguos al estado actual sin revalidar contra Wix/CMS.
- No borrar evidencia de decisiones de arquitectura, seguridad, integridad fiscal/contable, contratos CMS ni resultados de auditoría que expliquen cambios.
- Los planes duplicados, checklists superados y handoffs repetidos pueden retirarse del árbol activo; Git conserva el historial de los cambios.
- Ante contradicción, aplicar la autoridad por dominio de [AI-ENTRYPOINT](AI-ENTRYPOINT.md): propietario para objetivos/autorizaciones; documentación oficial Wix/proveedor para contratos; canon y contratos vigentes para arquitectura/dominio; código, pruebas y lecturas fechadas para implementación y comportamiento.
- Un documento histórico puede contener una decisión todavía vigente, pero debe comprobarse si existe una instrucción o ADR posterior.
- Los handoffs y snapshots no deben cargarse por defecto en el contexto IA. Recuperar solo el material relacionado con la tarea.

## Consolidación documental — 2026-11-27 y 2026-11-28

- Los documentos operativos se consolidan en `docs/STATE-NOW.md`, `docs/PROJECT-CANON.md`, `docs/TPV-UNIFIED-FLOW.md`, `docs/RELEASE-READINESS.md` y `docs/ESQUEMA_CMS.md`.
- [AI-ENTRYPOINT](AI-ENTRYPOINT.md) y [AI-INDEX](AI-INDEX.md) son las guías de recuperación consultiva; no duplican contratos ni evidencia.
- La auditoría TPV anterior a PR #640 se conserva marcada como baseline previo a la corrección.
- El readiness TPV antiguo se conserva en archivo como evidencia histórica, no como procedimiento vigente.
- El diccionario CMS extenso y ESQUEMA_CMS histórico se conservan en archive como evidencia; el baseline físico vigente es [ESQUEMA_CMS](ESQUEMA_CMS.md), actualizado mediante lectura Wix read-only del 27-11-2026.
- Los dossiers extensos de la raíz (consolidado, continuación, Capa Externa y especificación TPV) se archivaron como snapshots históricos en la consolidación del 2026-12-04. Sus rutas originales contienen ahora avisos de supersedencia; consultar los documentos rectores enlazados.
- No se elimina código ejecutable ni evidencia histórica como parte de esta reorganización documental.


## Segunda pasada documento a documento — 2026-11-28

- [Registro de revisión individual](archive/2026-11/ARCHIVE-REVIEW-2026-11-28.md): 161 archivos preexistentes inventariados, clasificados y asignados a un tratamiento.
- No se detectaron duplicados binarios exactos por SHA de blob. Sí se identificaron solapamientos semánticos entre estados, dossiers, ADR, auditorías y handoffs.
- Se mantienen los archivos en sus rutas originales para no romper referencias históricas ni perder evidencia. Los documentos supersedidos se conservan expresamente como antecedentes, no se reactivan.
- Se actualizó el índice del archivo para retirar la falsa jerarquía operativa de noviembre y dirigir al punto de entrada IA actual.
- Se redactaron contactos personales y un identificador de credencial encontrados en documentación histórica. No se modificó la configuración activa ni se tocaron secretos.
- El dossier de flujos Capa 1–3 se conserva como diseño histórico de valor; no acredita la existencia de integraciones M365/SharePoint/Power Automate ni aceptación Runtime.
- El diccionario CMS de 300 KB y la verificación del 23-11 se conservan, pero no son esquema vigente: prevalece `docs/ESQUEMA_CMS.md`.


## Consolidación — 2026-12-04

- Se archivaron los snapshots de estado, readiness, entrada IA, handoffs y dossiers raíz sustituidos. Los archivos originales se conservan como blobs históricos bajo `docs/archive/2026-12/`.
- La directriz común vigente es [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md); la política QA vigente es [QA-TESTING-POLICY](QA-TESTING-POLICY.md), revisión 2.
- La matriz [GEMINI-AUDIT-TRACKER](GEMINI-AUDIT-TRACKER.md) es el backlog de contraste punto a punto; no convierte los diagnósticos originales en bugs confirmados.


## Limpieza documental — 2026-12-04, revisión post-PR #935

- `STATE-NOW.md` y `RELEASE-READINESS.md` se consolidan como documentos actuales breves; ya no acumulan addenda repetidos de cada merge.
- `AI-ENTRYPOINT.md`, `INDEX.md` y `README.md` se alinean con el HEAD revisado y apuntan a una única fuente de estado.
- `DEPLOYMENT-PENDING-CHECKLIST.md` se conserva como redirección de compatibilidad; su checklist anterior se retiró porque contenía SHA, métricas e inventarios CMS obsoletos.
- El plan maestro conserva sus tareas y prompts, pero su nuevo encabezado declara históricos los snapshots y cabeceras previos. No usar esos datos para mutaciones CMS.
- No se borran auditorías, snapshots fechados, contratos ni decisiones técnicas que aportan trazabilidad. Los documentos históricos no deben cargarse como instrucciones activas.
- Esta revisión documental no cambia código, CMS, Wix Runtime, automatizaciones, pedidos, pagos, reservas ni ledgers.

## Consolidación — 2026-12-06

- `STATE-NOW.md` y `RELEASE-READINESS.md` se reescribieron sobre el HEAD main `aa2025a8b03397b11913433e9bd2191042cf6b11`; los snapshots anteriores dejan de ser estado actual.
- `PROJECT-DIRECTIVES.md`, `QA-TESTING-POLICY.md`, `PROJECT-CANON.md`, `TPV-UNIFIED-FLOW.md`, `AI-ENTRYPOINT.md`, `AI-INDEX.md`, `INDEX.md` y `ROL_IA.md` se alinearon con la decisión TPV de PR #954: visibilidad de página nativa Wix, WebMethods `Permissions.Anyone`, sin guard paralelo de identidad/rol/siteId/MapaStaff; la exposición de invocación directa está aceptada por el propietario.
- Se documentaron pagos parciales secuenciales de distintos medios sobre una venta/pedido único y la actualización de reconciliación `CajaActual` de PR #962, que ya no depende de `recordNature`.
- `MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md` se convirtió en redirección; la secuencia vigente queda centralizada en `SEVEN-MILESTONE-CLOSEOUT-PLAN.md`.
- `STATE-NOW` registra PR #963 como abierta y fuera de main; su alcance declarado es Capa 3/outbox, no TPV ni reservas.
- `STATE-NOW-ADDENDUM-2026-12-01.md` y `NEXT-SESSION-2026-12-01.md` se convirtieron en redirecciones históricas; el contenido previo permanece en el historial Git.
- Esta intervención es documental. No modifica código, CMS, Wix Runtime, automatizaciones, pedidos, pagos, reservas ni ledgers.


## Consolidación — 2026-12-07

- La fuente consultiva IA única es [AI-CONTEXT](AI-CONTEXT.md); [AI-ENTRYPOINT](AI-ENTRYPOINT.md) y [AI-INDEX](AI-INDEX.md) se reducen a punteros. [STATE-NOW](STATE-NOW.md) es el único estado vivo.
- Se reescribieron README, INDEX, QA-TESTING-POLICY, RELEASE-READINESS, plan de cierre, checklist y plan Runtime para retirar Wix CLI Preview como requisito/fallback y separar CI offline, smoke público read-only y TPV autenticado en sitio publicado.
- Se retiraron del árbol activo el checklist TPV histórico y los runbooks de Preview; sus contenidos se conservaron en `archive/2026-12/`.
- Se retiraron los scripts Wix Preview PTY y runner TPV Preview, y se eliminaron sus preflight/tests obsoletos. El smoke público usa el dominio publicado, HTTPS, allowlist y solo lectura.
- Se añadieron runbooks separados para smoke público y TPV publicado autenticado. La identidad QA (nombre/email/teléfono) se obtiene de secretos privados; no se versiona ni se imprime en informes.
- Se incorporaron correcciones selectivas de recuperación fiscal POS y SharePoint Graph. CI del SHA actual debe consultarse en STATE-NOW; los checks de otros SHA no se atribuyen a main.
- Los cierres de PR como supersedidas no equivalen a merges. El código útil se integró mediante commits selectivos en main; no fusionar ramas divergidas completas.

## Limpieza QA residual — 2026-12-07

- Eliminadas del árbol activo las herramientas Preview que habían sobrevivido a la retirada inicial: `wix-preview-smoke.mjs`, `generate-wix-preview-storage-state.mjs`, `wix-preview-authenticated.mjs`, `generate-storage-state.js`, `wix-publish-pty.py` y `PLAYWRIGHT-EDGE-AUTH.md`. Los snapshots históricos que describen decisiones anteriores permanecen en `archive/` y no son instrucciones ejecutables.
- `tpv.caja-reconciliation.core.test.mjs` y los contratos de smoke público/runner TPV publicado se incorporan a Layer 2; se retiran tres suites duplicadas que ya ejecuta Layer 1.
- Se añade contrato específico para `reconciliarCajaLegacy`: requiere contexto autenticado/rate-limit, registra auditoría append-only y no invoca SESSION_OPEN ni genera movimientos, ventas o cierres. `tpvPageController.js` expone el request `SESSION_RECONCILE` y `#htmlTPV.txt` presenta un botón condicionado a `LEGACY_UNVERIFIED`, con confirmación y read-after-write.
- Se retiraron además `playwright.config.js`, `tests/auth.setup.js`, `tests/wix-editor.spec.js`, `tests/README-playwright.md` y dos harnesses manuales Wix Preview sin consumidores; el helper webhook se renombró `.harness.js`. No se instala `@playwright/test` para los gates.
- `scripts/playwright-auth.mjs` se conserva solo como utilidad opcional externa de storageState; no es una suite del repo.
- Limpieza QA integrada en main; Backend offline quality gates del SHA `c084da6` ejecutados en run `47833968750` SUCCESS: 121 suites / 1.094 PASS / 0 FAIL, Layer 1 40/541 y Layer 2 20/276. Ninguna de estas pruebas acredita Wix Runtime.


## Consolidación operativa — 2026-12-11

- Se sustituye el estado acumulativo de 62 KB por un `STATE-NOW.md` compacto y fechado. El historial Git conserva el contenido previo; no debe usarse como estado actual.
- `AI-ENTRYPOINT.md` e `INDEX.md` se reducen a navegación hacia una sola fuente de estado y contratos por materia.
- Se añade `OPERATIONS-QUICK-REFERENCE.md` como resumen de autoridad, gates, almacenamiento, evidencias y prioridades.
- Los informes extensos de campo destino/origen Wix y router mensual permanecen como auditorías específicas; no duplicar sus detalles en el estado breve.
- Se conserva la evidencia histórica, pero se retiran del flujo consultivo por defecto los snapshots, handoffs y checklists fechados. La limpieza no borra evidencia fiscal, registros de negocio ni archivos originales de SharePoint.
- Corte técnico de esta consolidación: main `eb9f0a12e77ee28eb9b5b20ba34bab049681e46f`; cambios propuestos en PR de documentación. No se modifican Wix CMS/Runtime, secretos, permisos, automatizaciones ni archivos históricos de negocio.


## Archivo de auditoría Gemini — 2026-12-12

- El informe histórico `AUDITORI GEMINI H2O.md` (108 KB) se mueve íntegro a `docs/archive/2026-12/AUDITORI-GEMINI-H2O-HISTORY-2026-12-04.md`; solo se reajustan sus dos enlaces relativos.
- La ruta raíz se conserva como puntero de compatibilidad; la matriz viva de contraste permanece en `docs/GEMINI-AUDIT-TRACKER.md`.
- El movimiento reduce el ruido de la raíz sin borrar evidencia. El informe archivado no es estado ni especificación vigente.


## Archivo de auditoría TPV histórica — 2026-12-12

- El informe histórico `bugstpv.md` (61 KB) se mueve íntegro a `docs/archive/2026-12/BUGSTPV-HISTORY-2026-11-28.md`; se reajusta su enlace relativo a la matriz de alineación.
- La ruta raíz `bugstpv.md` se conserva como puntero de compatibilidad para los documentos que la citan.
- El checklist histórico del 06-12 corrige su referencia rota y apunta directamente al archivo histórico en el mismo directorio.
- La fuente de estado y contrato actuales continúa siendo `STATE-NOW.md` y `TPV-UNIFIED-FLOW.md`, no la tabla histórica.


## Archivo del registro temporal de desbloqueo — 2026-12-12

- El registro fechado 2026-11-28 se mueve de `docs/maintenance/` a `docs/archive/2026-11/2026-11-28-temporary-unblock-register.md`.
- Se conserva el contenido íntegro y se reajustan sus tres enlaces relativos.
- La ruta anterior permanece como puntero de compatibilidad; no se considera documentación de mantenimiento activa.


## Consolidación de notas Veri*Factu — 2026-12-12

- `docs/qa/VERIFACTU-PRUEBA-PLACEHOLDERS.md` se reduce a un puntero hacia `VERIFACTU-PLACEHOLDER-INVENTORY.md`, que es la fuente canónica más completa.
- La regla exclusiva de la nota corta —el NIF `PRUEBA-NIF-NO-VALIDO` debe ser rechazado por el validador compartido— se incorpora expresamente al inventario canónico y a su tabla de validaciones.
- No se pierde ninguna instrucción operativa; la nota corta deja de duplicar la recopilación de datos y restricciones.


## Archivo del plan de prompts y checklist — 2026-12-12

- El documento histórico `docs/PLAN PROMPTS CHKLST.md` (57,9 KB) se mueve a `docs/archive/2026-12/PLAN-PROMPTS-CHKLST-HISTORY-2026-12-12.md`.
- Se conserva el contenido y se reajustan sus tres enlaces relativos.
- La ruta original permanece como puntero a fuentes vigentes y al archivo histórico; el checklist extenso deja de estar en el conjunto documental activo.


## Retiro del workflow one-shot de pinning AEAT — 2026-12-12

- `.github/workflows/pin-aeat-schemas.yml` era un workflow de una sola ejecución, limitado a la rama `fix/aeat-xsd-validation-20261208` y al marcador `FETCH_AEAT_XSD.trigger`.
- La rama ya no existe y el marcador no está en `main`; el bundle oficial quedó fijado bajo `docs/integraciones/aeat-artifacts/2026-12-08/official/` con `manifest.json`, `SHA256SUMS` y XSD/WSDL versionados.
- La ejecución de pinning [run 47977701798](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47977701798) terminó SUCCESS; la validación offline de los artefactos queda cubierta por `aeat-validator-tests.yml`.
- El workflow deja de estar activo y su definición se conserva como `docs/archive/2026-12/pin-aeat-schemas-one-shot-2026-12-08.yml`.
- `aeat-validator-tests.yml` elimina triggers push de ramas borradas, mantiene la rama activa `feat/verifactu-v1-2-canonical-xml-builder-main` y añade `main` para validación post-merge. Se elimina el disparador innecesario por cambios del baseline de limpieza, que no afectan al validador.


## Limpieza de triggers de ramas eliminadas — 2026-12-12

- `.github/workflows/backend-offline-quality.yml` deja de escuchar pushes a `feat/aeat-phase3-gateway-worker`, cuya referencia Git ya no existe (404).
- Se conservan `main` y `feat/verifactu-v1-2-canonical-xml-builder-main`, ambas referencias verificadas.
- La validación AEAT post-merge queda cubierta por `aeat-validator-tests.yml` en `main`; no se pierde cobertura por retirar el trigger muerto.


## Snapshots archivados por consolidación documental — 2026-12-23

- [STATE-NOW previo a consolidación](archive/STATE-NOW-2026-12-23-pre-consolidation.md): snapshot íntegro anterior; histórico, no estado vigente.
- [REQUIREMENT-TRACEABILITY previa a consolidación](archive/REQUIREMENT-TRACEABILITY-2026-12-23-pre-consolidation.md): matriz anterior; histórico, no estado vigente.

- [Guía operativa rápida previa a consolidación](archive/OPERATIONS-QUICK-REFERENCE-2026-12-23-pre-consolidation.md): snapshot histórico sustituido por la guía compacta actual.
