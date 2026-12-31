# AI-HISTORY — diario técnico acumulativo

Registro cronológico compacto. **Solo consulta histórica**: no usar cifras, estados o permisos antiguos como estado actual. La fuente viva es [STATE-NOW](STATE-NOW.md); evidencia detallada enlazada.

## 2026-11-27 — auditoría integral CMS
- Se documentó una lectura paginada de 41 colecciones (12 propias/NATIVE y 29 Wix App) y hallazgos de esquema/datos.
- Se detectaron anomalías históricas en ledgers y propiedades no declaradas; se decidió no reescribir registros terminales ni colecciones administradas por Wix.
- Referencia: [auditoría CMS 2026-11-27](audits/2026-11-27-full-cms-collections-audit.md).
- **Vigencia:** inventario y conteos caducados; obtener lectura Wix actual antes de migrar o modificar.

## 2026-12-06 a 2026-12-13 — canon, QA y M365
- Se consolidaron Wix Apps como autoridad de reservas/pedidos/pagos/catálogos nativos; CMS propio como autoridad de entidades/proyecciones propias; SharePoint como custodia, no ledger transaccional.
- Se fijó separación de CI/offline, smoke público read-only y pruebas autenticadas Runtime. No inferir publicación ni GO desde GitHub.
- Se documentaron rutas RAW, Outbox, conciliación y controles Graph. Diseño o presencia de secretos no prueban entrega E2E.
- Se retiró Wix CLI Preview del procedimiento operativo; las comprobaciones Preview autorizadas quedaron manuales y read-only.
- Referencias: [canon](PROJECT-CANON.md), [QA policy](QA-TESTING-POLICY.md), [pausa RAW](audits/2026-12-13-WIX-RAW-TECHNICAL-PAUSE.md).

## 2026-12-16 — mantenimiento CMS Draft
- Se integró mantenimiento Draft para colecciones propias allowlisted; Wix Apps excluidas. Se documentó diferencia entre mantenimiento de registros existentes y marcadores requeridos para nuevos registros QA.
- Los permisos efectivos y comportamiento por identidad requieren verificación Runtime; no extender excepciones a PRODUCTION_LOCKED.
- Referencia: [auditoría CMS Draft](audits/2026-12-16-CMS-DRAFT-MAINTENANCE-IMPLEMENTATION-AND-PERMISSIONS.md).

## 2026-12-18 — integración M365 y TPV
- Se hicieron lecturas de Power Automate/SharePoint y se corrigieron identificadores de listas que diferían de snapshots anteriores. Se documentó PA-02 en modo observación, sin HTTP/Premium; PA-03/PA-05 con límites explícitos y pruebas sintéticas.
- PA-01/PA-04 quedaron sin implementar por contratos incompletos; no inventar sus disparadores ni allowlists.
- TPV: Wix Draft confirmado en evidencia de sitio; inventario CMS y pruebas disponibles no acreditaban Sandbox aislado, pagos desconectados ni E2E autenticado. No autorizar escrituras por defecto.
- Referencia: [STATE-NOW histórico y addendas](STATE-NOW.md en commits anteriores) y [verificación TPV](WIX-TPV-RUNTIME-VERIFICATION-2026-12-18.md). Consultar solo para contexto; revalidar todo dato externo.

## 2026-12-19 — revisión de código y secretos
- PR #1487 integró inicialización PostgreSQL del gateway AEAT con transporte externo deshabilitado; no equivale a habilitar remisión.
- Se documentó revisión de PR y limpieza; se conservaron hooks/ledgers append-only por su función de integridad.
- PR #1497 retiró el workflow dedicado Gitleaks/secret scan. Desde su integración no declarar ese control como PASS vigente.
- Referencia: [auditoría PR/limpieza](audits/2026-12-19-pr-review-and-cleanup.md).

## 2026-12-21 — navegación Wix y reconciliación documental
- HEAD `main` observado: `70eaf572a201e3e935a381328b3a8003cb0c1db1`.
- Backend offline quality run `50504183607`: SUCCESS.
- Test Site run `50434428940`: FAILURE; PR #1495 registra Draft/HTTP 404. PR #1496 integró diagnóstico de navegación, pero falta dispatch manual autenticado para obtener el origen real del frame.
- PR #1498 se abrió en Draft para reconciliar estado, QA y release readiness. Esta revisión amplía la misma PR con entrada IA compacta y diario histórico.
- No hay evidencia Runtime/E2E suficiente para cambiar NO-GO.
- Referencias: [PR #1498](https://github.com/nachoortegazgz/marianmadridz/pull/1498), [run backend](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50504183607), [run Test Site](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50434428940).

## Reglas para añadir entradas
- Añadir al final; no reescribir ni borrar hechos anteriores.
- Cada entrada: fecha, SHA/PR/run cuando exista, acción, resultado y limitación.
- Separar hecho observado, decisión del propietario e hipótesis.
- No incluir secretos, tokens, PII ni payloads.
- Si un hecho queda corregido, añadir una rectificación enlazada; no ocultar el registro original.

## 2026-12-21 — corrección de contrato documental CI
- Backend quality gates de `a0a74e244c4ead1194a2422a7e826a2eee409d72` falló en Layer 2: 554 PASS, 1 FAIL. Fallo único: `wix.published-site.workflow.contract.test.mjs`, porque STATE-NOW no identificaba la baseline funcional `b4c6b495c49b4bcf462686b06608d0c91e8d7220` ni explicitaba la topología física de `MovimientosCaja`.
- Se restauraron ambos datos como referencia histórica/invariante contractual, sin presentar la baseline como HEAD ni como evidencia Runtime.
- Corrección commit: `4b14af6b074612e40fe19c962808c0ba1340d635`. En el momento del registro no aparecen aún workflow runs/check-runs asociados a este SHA; la corrección está pendiente de CI.
- Referencia del fallo: [run 50882851416](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50882851416).

- CI posterior, run [50884230216](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50884230216), volvió a fallar en el mismo test porque exigía las cadenas literales `misma colección física \`MovimientosCaja\`` y `No hay dos colecciones físicas ni una caja unificada`; la formulación semánticamente equivalente anterior no satisfacía el contrato textual.
- Corrección exacta aplicada en `STATE-NOW.md`, commit `a3de4a8a4e605bdacc6baf657fe273873961cf33`. Pendiente de nueva ejecución CI.

- Revisión de seguridad documental posterior: la primera compactación había eliminado del contexto IA invariantes TPV/CMS Draft y había sustituido el estado vivo anterior sin preservar todos sus datos de M365/Power Automate. Se restauraron invariantes resumidos en `AI-CONTEXT.md` y se preservó íntegro el snapshot anterior como `docs/archive/STATE-NOW-2026-12-18.md`; el archivo está expresamente marcado histórico. Commits: `a54acc7a194cb21cca92227dd50f5cf0b31cd245` y `29c652bba0517d69738bb5f7a981b24241ae2580`.

- Revisión adicional de vigencia: `RELEASE-READINESS.md` contiene tablas de configuración de cortes anteriores; se añadió aviso visible que obliga a consultar `STATE-NOW.md` y revalidar flags/tenant antes de operar. Commit `a831de1eec8c05dc73f12fd1a0c804fb0ac9bf7e`.

- PR #1498 se marcó Ready for review (sin fusionar) para activar revisión y CI de PR; `STATE-NOW.md` actualizado para reflejar su estado. La fusión continúa fuera de esta intervención.

- `STATE-NOW.md` deja de fijar el SHA de la cabeza de PR para evitar autodesactualización al registrar nuevos commits; enlaza la PR viva. Commit `641743fbff84b627a92df90b0886e03f1c4e8f0c`.


## 2026-12-21 — corrección adicional de contrato Layer 2
- En PR #1498, backend run [50884938033](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50884938033) falló en Layer 2: 554 PASS, 1 FAIL. El test `wix.published-site.workflow.contract.test.mjs` exige la frase literal `Release comercial permanece **NO-GO**`; el estado documental expresaba el mismo estado con otra redacción.
- Se ajustó únicamente esa frase en `docs/STATE-NOW.md`, sin cambiar la decisión NO-GO ni el alcance operativo. Commit: `90967e536a05c2eac8a8c19748d44de991ebc66e`.
- Documentation quality del nuevo SHA: SUCCESS (run [50890072798](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50890072798)). Backend quality gates seguía IN_PROGRESS al registrar esta entrada; no declarar PASS hasta su finalización.
- No se modificó código funcional, Wix, CMS ni integraciones externas.


## 2026-12-21 — documentación orientada a agentes IA y contratos Wix
- Se añadieron [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) con secuencia de ejecución, ficha de aceptación, autonomía, matriz de evidencia y cierre; y [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md) con selección SDK/Velo, identidad, permisos, CMS, Wix Apps, HTML Components y Preview.
- README, INDEX, AI-CONTEXT, AGENTE y DOCUMENTATION-POLICY se alinearon para evitar duplicación: STATE-NOW es estado único, AI-HISTORY es cronología, contratos son especificación, runbooks son procedimientos y auditorías son evidencia fechada.
- La referencia Wix consultada indica que para extender sitios Wix se priorizan SDK/Velo y que REST no es el camino previsto para desarrollo de sitio; Velo sigue siendo válido cuando el SDK no cubre una capacidad. Se leyeron los artículos completos de `webMethod()`, Bookings V2 `listAvailabilityTimeSlots` y `createBooking`; se documentaron permisos de WebMethod, disponibilidad appointment, estado inicial CREATED, permisos para CONFIRMED, sincronización del pago y notificación inmediata opcional. Ver enlaces oficiales en WIX-DEVELOPMENT-CONTRACT.
- Se revalidó Automations V2 en modo read-only: siete PREINSTALLED activas con cambio de estado bloqueado; la automatización APPLICATION de control laboral está INACTIVE. Evidencia y límites en [STATE-NOW](STATE-NOW.md) e [issue #520](https://github.com/nachoortegazgz/marianmadridz/issues/520).
- Ninguna mutación Wix/CMS ni cambio de código funcional. La PR #1498 permanece abierta; los checks deben revisarse sobre el SHA final de esta tanda.


## 2026-12-21 — rectificación de estado CI y matriz de aceptación
- Rectificación del estado de PR #1498: el HEAD `ea4c2ea040709202daf30e1a0e86af705c404a47` tiene Documentation quality run [50891818729](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50891818729) SUCCESS y Backend offline quality run [50891818507](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50891818507) SUCCESS. Los jobs de auditoría de dependencias y barrido documental integral quedaron SKIPPED; no declararlos PASS.
- Se añadió [AI-DOMAIN-ACCEPTANCE](AI-DOMAIN-ACCEPTANCE.md) como matriz de aceptación por dominio. Enlaza contratos existentes y define evidencia mínima, sin duplicar especificaciones ni cambiar estados.
- Se corrigió el marcado Markdown de la frase contractual de NO-GO en STATE-NOW sin alterar su significado ni la cadena literal requerida por el test.
- PR #1498 sigue abierta y no fusionada. La evidencia CI indicada solo aplica al SHA citado; no demuestra Wix Runtime, tenant, E2E ni GO comercial.

- El push documental `f0dbc8099bf3ef1bf10ea4cfd0db51ed52a9e111` generó Documentation quality run [50893254455](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50893254455), observado `queued` al consultar. Este run recorre todos los Markdown/MDX activos por ser evento `push`; no se debe confundir con el check incremental de PR. Resultado terminal pendiente.

- El run de barrido documental [50893254455](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50893254455) terminó `cancelled` durante la inicialización, al entrar nuevos commits en la misma rama y actuar la política `cancel-in-progress`; no es un fallo de enlaces ni un PASS. Los commits posteriores no mostraban aún un run asociado al consultarlos. Se requiere un último barrido sobre el HEAD final de la PR.


## 2026-12-21 — auditoría de trazabilidad y discrepancias CMS/RAW
- Verificados los workflows de PR #1498: Documentation quality y Backend offline quality SUCCESS sobre `242159430447cff4bb6d4c5c847b04bc7ef759d4`.
- Inspeccionados `dataAccess.js`, `dataAccessPolicy.js`, `cmsDraftMaintenancePolicy.js`, `cmsMaintenance.web.js`, `security.js`, `internalConfig.js` y `data.js`. Se documentan el modo Draft config-driven, el Map local de scope, excepciones CRUD por colección y el bypass de hooks de ledger en mantenimiento Draft.
- Contrastados los WebMethods con documentación Wix: WebMethods son la frontera de transporte para Wix Editor sites; la autorización de negocio sigue en servidor. Data Hooks se ejecutan server-side y pueden ser suprimidos por opciones Data API en llamadas backend.
- Reconciliado M365: sí existen call sites parciales de productores (events.js, bookingSaga.js, tpvVentas.web.js), pero el writer por defecto no inyecta adaptador Outbox; el core devuelve NOT_QUEUED si falta. Se corrigió la afirmación histórica de ausencia total de productores y se dejó constancia del bloqueo de persistencia.
- Creado `docs/REQUIREMENT-TRACEABILITY.md` con trazabilidad requisito/contrato/archivo/suite/evidencia y criterios de cierre.
- Actualizados INDEX, AI-CONTEXT, AI-DOMAIN-ACCEPTANCE, WIX-DEVELOPMENT-CONTRACT, auditorías CMS/RAW y STATE-NOW.
- No se ejecutó Wix Runtime ni tenant write/read-back; no se modificaron código funcional, CMS, Graph, SharePoint, automatizaciones, permisos o pagos. Release sigue NO-GO.

- Reconciliadas guías activas M365/RAW que citaban latches globales retirados; se preservaron auditorías históricas fechadas y se añadió referencia al estado vigente. Verificada documentación oficial Wix sobre Data Hooks SDK y `@wix/data` Items; el DAL usa `auth.elevate(items.*)` sin `suppressHooks`.

- CI de HEAD intermedio `20f813376847507ef67d40b797d1320e975e8951`: Documentation quality [50895241191](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50895241191) SUCCESS (checker incremental de enlaces); Backend offline [50895241212](https://github.com/nachoortegazgz/marianmadridz/actions/runs/50895241212) CANCELLED después de Layer 1/2 SUCCESS, con suite offline completa cancelada. No trasladar esos estados al HEAD posterior.

## 2026-12-21 — validación final de la base trazable
- PR #1498 consolidada en HEAD `6dcf7fed485469e01f8b0930eb4deb415f2fd395`; 30 rutas documentales y 8 commits sobre la base main `70eaf572a201e3e935a381328b3a8003cb0c1db1`.
- Documentation quality run 50896456534 SUCCESS; Backend offline quality gates run 50896456682 SUCCESS. Se registran los pasos omitidos: barrido integral Markdown en PR y audit de dependencias/npm report. No declarar esos pasos PASS.
- Se verificaron los hallazgos CMS/RAW mediante inspección de código y se enlazaron contratos, símbolos, suites y evidencia en REQUIREMENT-TRACEABILITY.md.
- Se reconciliaron guías operativas M365/RAW y el contrato Wix Data Hooks. No se modificó código funcional ni datos/servicios externos.
- PR abierta, no fusionada; Runtime y E2E pendientes; release NO-GO.

- Validación final de PR #1498 en SHA `55cb3592f178933aebd8c8796e2ae7637c48488b`: Documentation quality run 50897590309 SUCCESS y Backend offline quality gates run 50897590330 SUCCESS. El barrido integral de Markdown se ejecutó en push run 50897583991 SUCCESS. Audit de dependencias e informe npm quedaron SKIPPED; no declarar audit PASS. No se ejecutó Wix Runtime ni E2E.


## 2026-12-21 — consolidación del contrato rector para agentes IA

- Se amplió `AI-OPERATING-CONTRACT.md` como contrato rector de gobierno y ejecución: matriz SSOT por dominio, fuentes consultivas oficiales frente a referencias no SSOT, resolución de contradicciones, objetivos técnicos, algoritmo de desarrollo/depuración/refactorización/limpieza, priorización anti-entropía, autonomía, evidencia y cierre.
- `AI-CONTEXT.md` se redujo a entrada compacta con orden de lectura, mapa de autoridad e invariantes; `AGENTE.md`, `INDEX.md` y `README.md` enlazan el contrato rector.
- Se añadió una rectificación de precedencia al inicio de `PROJECT-DIRECTIVES.md`: quedan supersedidas las afirmaciones antiguas que calificaban permanentemente el sitio como QA exclusivo y negaban su objetivo de actividad profesional real. La lógica de dominio debe ser única; solo se aíslan efectos externos según autorización y política vigente.
- Cambios realizados en PR #1498, rama `docs/reconcile-main-evidence-20261221`, último commit observado `7ed1e4359cb99dc6b302a8ac065f618c2670c4c1`. PR abierta, no fusionada.
- **Validación pendiente:** GitHub no devolvió todavía runs ni status checks asociados a ese SHA en la consulta de cierre. No declarar CI, comprobación de enlaces ni aceptación documental como PASS hasta que exista ejecución terminal y revisión del diff.


## 2026-12-21 — consolidación de ESPECIFICACIONES TPV 2.md

- Se leyó el documento completo de raíz `ESPECIFICACIONES TPV 2.md` y se contrastó con `docs/TPV-UNIFIED-FLOW.md`, `src/backend/tpv/README.md`, `src/public/tpvPageController.js`, `src/public/widgetBridge.js`, `docs/AI-DOMAIN-ACCEPTANCE.md`, `docs/QA-TESTING-POLICY.md` y el runbook Preview TPV.
- Se creó `docs/TPV-DEVELOPMENT-GUIDE.md` como guía consolidada: arquitectura y responsabilidades, bridge, identidad/guards, SSOT de datos, ventas/pagos, caja, X/Z, devoluciones, catálogo, auditoría/exportaciones, fiscalidad, pruebas, depuración, limpieza y despliegue.
- Se corrigieron propuestas incompatibles o no demostradas del documento de entrada: colecciones Tpv* nuevas, pagos multi-medio en una sola petición, habilitación de BONO/TARJETA_REGALO/OTROS, confirmación manual como prueba de PSP, IVA 21% fijo, roles/mensajes nuevos, snippets HTML/JS y QR fiscal genérico.
- Se actualizó la navegación/precedencia en `TPV-UNIFIED-FLOW.md`, README TPV v3, `docs/INDEX.md`, `docs/AI-DOMAIN-ACCEPTANCE.md` y `docs/AI-CONTEXT.md`. El archivo de raíz se conserva con banner de fuente absorbida/no SSOT; no se elimina.
- Rama: `docs/consolidate-tpv-specifications-20261221`. PR y CI aún no creados/verificados al registrar esta entrada. No se modificó código funcional, CMS, Wix Runtime, pagos, configuración ni despliegue.


## 2026-12-23 — reconciliación de PR pendientes sobre main actualizado
- Base viva verificada antes de esta rama: `main` en `18aacc0749bbafda3f0a2d3ae6d2cbea11b12346`; PR #1629 ya integrada y sus gates post-merge Backend offline quality gates y Documentation quality terminaron SUCCESS sobre ese SHA.
- PR #1622 se basaba en `377b98068e953a5c819a209fc16d02a8817bb1e9` y estaba divergida respecto a main (13 commits ahead / 6 behind). Su cambio de workflow para eliminar el ESLint duplicado ya estaba integrado por #1629; se excluye para evitar solapamiento.
- PR #1620 se cerró sin merge: su propuesta introduce `wix-members-backend`, módulo Velo legacy incompatible con el contrato de SDK V2 vigente. Se conserva autorización server-side existente; los checks offline de esa rama no resuelven compatibilidad ni Runtime.
- La compactación propuesta de STATE-NOW no se aplica sobre la copia actual de main: se preserva el estado íntegro y se archiva una copia exacta previa, evitando perder addenda posteriores a la base antigua de #1622.
- Se abre PR documental nueva desde el HEAD actual para incorporar únicamente auditoría, índice, historial, baseline y reconciliación de estado, sin duplicar el workflow ni sobrescribir información posterior.
- No se modifican código funcional, Wix Runtime/tenant, CMS, pagos, reservas, automatizaciones, secretos, permisos, AEAT ni SharePoint.


## 2026-12-27 — consolidación del algoritmo maestro y gobierno de prompts

- Baseline consultada: `main` en `9108199237230e7c2cafa89ee19ef38c483913c9`. Rama de trabajo: `docs/consolidate-ai-execution-system-20261227`.
- Se sustituye la secuencia operativa resumida F0–F11 por un algoritmo canónico F0–F12: sincronización/contexto progresivo; especificación; prioridad; investigación y trazado; comparación/selección; planificación; implementación; pruebas; revisión; PR; E2E/read-back; documentación; repriorización.
- Se establece que la matriz ponderada es una heurística, no una medición empírica; el ahorro de tokens no puede reducir seguridad, pruebas ni aceptación. La función objetivo considera contexto, investigación, implementación, verificación, retrabajo y riesgo residual.
- Se alinean el contrato operativo, protocolo autocorrector, guía de prompts, AI-CONTEXT, dossier de continuidad, AGENTE, README e INDEX. El algoritmo es la única fuente procedimental; los demás documentos conservan gobierno, métricas, plantillas, contexto o navegación sin duplicar fases.
- No se modifica STATE-NOW, código funcional, configuración Wix, CMS, tenant, SharePoint, permisos, secretos, pagos, automatizaciones ni despliegue. Esta anotación registra la actividad documental, no una declaración de CI ni aceptación.
- PR #1837 abierta: https://github.com/nachoortegazgz/marianmadridz/pull/1837. Head al abrir la PR: `4f707d93941c8cece79eaaf6ffa530d65bc90360`; 10 archivos modificados, 10 commits sobre la baseline. Tras esta anotación el SHA cambiará y los checks deberán validarse sobre el HEAD final.
- Revisión estructural inicial: fases F0–F12 presentes; referencias operativas F0–F11 retiradas de los documentos activos actualizados. Se detectaron y corrigieron descripciones duplicadas en INDEX y redundancia de instrucciones en AGENTE.
- Checks, verificación automatizada de enlaces y revisión final del diff: pendientes; no declarar PASS hasta observar resultados terminales del SHA final.
- Revisión adicional de no redundancia: la prioridad P0–P4 queda definida solo en F2 del algoritmo; AI-OPERATING-CONTRACT y AGENT-SELF-CORRECTION-PROTOCOL la referencian en lugar de repetirla. AGENTE remite a F2 y conserva únicamente la regla de paralelismo/serialización.


## 2026-12-29 — auditoría de impacto y corrección de escala del cierre Z
- Baseline viva: `main@dc2fcaceed0c07bfe870cb01c9dd6a48ae8f5423` tras PR #2158 y #2161.
- La auditoría consolidada revisa los cambios recientes de widgets, reservas, CMS, TPV, trazas y exportación. Se mantienen los hooks/validadores y registros históricos que conservan consumidores o valor probatorio; no se purgan ledgers append-only.
- PR #2161 corrige la comprobación de Z para buscar primero entre los registros recuperados y aplicar el error por paginación incompleta solo cuando no se encuentra. Test de regresión con 1.001 registros. Checks exactos de PR SUCCESS; CI post-merge de `main@dc2fcaceed0c07bfe870cb01c9dd6a48ae8f5423`: Backend offline SUCCESS y Wix platform guards SUCCESS.
- La sincronización Wix Editor, Runtime autenticado, E2E reservas/TPV y Graph/SharePoint no se declaran aceptados. RELEASE NO-GO.


## 2026-12-29 — recuperación de cobros pendientes y gate de jobs
- PR #2159 añadió un punto de entrada interno de recuperación de cobro pendiente; PR #2168 retiró ese entrypoint al comprobar que no tenía consumidor, manteniendo el core interactivo autenticado.
- PR #2171 fue cerrada sin merge; su propuesta sucesora #2176 está en Draft. No integrar ni activar sin autorización expresa para jobs y escrituras de recuperación TPV.
- No se ejecutaron cobros reales ni capturas externas. La recuperación automática queda pendiente de autorización y aceptación Runtime.


## 2026-12-29 — revisión histórica de commits y limpieza de residuos TPV
- Revisados diffs recientes #2154, #2157, #2161, #2162, #2164, #2168 y #2169; se distinguieron ramas muertas de inserción de hooks CMS todavía activos y límites independientes de lectura/cleanup.
- PR #2177 elimina el comentario JSDoc huérfano tras retirar `reconcilePendingTpvSaleInternal` y corrige el lenguaje obsoleto de los tests. PR #2173 extrae el lector físico; se corrigió una fixture que usaba `TPV_LEDGER_V3` en vez del `TPV_LEDGER_SOURCE` canónico.
- PR #2171 está cerrada/no integrada; no se habilitan jobs de recuperación de cobros sin autorización específica.
- Se preservan ledgers append-only, hooks, validadores y evidencia histórica. Ver [auditoría de commits y deuda](audits/2026-12-29-code-debt-history-review.md). CI de los dos PRs de limpieza pendiente de conclusión terminal al corte; no declarar merge ni RELEASE.


## 2026-12-29 — actualización del corte de código y automatización TPV
- PR #2173 integrada por squash `7f06391b44ccbaee51bdba2559a0bac7b7cca41f`; Backend offline quality gates y Wix platform guards SUCCESS en su head probado `e5e97d6a9bc4cae0155e35db06a6d439c4fba874`.
- PR #2177: limpieza de JSDoc huérfano y lenguaje de tests; Backend offline quality gates y Wix platform guards SUCCESS sobre el SHA de código `881b622e5df83ca89ab4c09989e5ad4a095498af`. Documentación adicional actualizada después; verificar SHA final.
- PR #2171 cerrada; #2176 en Draft por introducir job horario y bypass de identidad SYSTEM no autorizados. No se integran jobs ni writers automáticos TPV.


## 2026-12-29 — cierre post-merge de limpieza de deuda TPV
- PR #2177 integrada por squash `2b93f4938971f636f3d755bd0370ba6b7d182a8b`; retira el comentario JSDoc huérfano, corrige lenguaje de tests y añade auditoría histórica.
- CI post-merge: Backend offline quality gates run `52467997428` SUCCESS; Wix platform guards run `52467997421` SUCCESS; Documentation quality run `52467997506` SUCCESS.
- PR #2173 integrada por squash `7f06391b44ccbaee51bdba2559a0bac7b7cca41f`; reader físico separado y fixture corregida.
- PR #2176 permanece Draft; no habilitar recuperación TPV programada sin autorización explícita y aceptación Runtime.


## 2026-12-29 — actualización del baseline tras auditoría de deuda
- Baseline F0 revalidado: `main@c58b86824b6efbe3657cdbab6ef453ce7237da60`; PR #2174 continúa abierta para consolidación documental.
- Main incorpora una actualización adicional de AI-HISTORY, STATE-NOW y auditoría de deuda; la rama documental se reconcilia conservando esas evidencias.
- PR #2176 permanece abierta y separada; no se activan jobs ni writers.


## 2026-12-29 — actualización del baseline tras descarga fiscal CSV
- Baseline F0 revalidado: `main@f2c025df46e505586ad7a5d1669b305d279b84d1`; PR #2174 continúa abierta para consolidación documental.
- La rama se reconcilia con el último main, que incluye un cambio funcional fiscal ya integrado. Esta PR no modifica ni duplica ese código; su diff continúa limitado a documentación, workflow de calidad y tests documentales.
- No se realizan efectos sobre registros fiscales, cobros, jobs ni writers.


## 2026-12-29 — actualización del baseline tras PR #2182
- Baseline F0 revalidado: `main@6a09dd011b885b74fd5fa24c4acaae7799429be1`; PR #2182 integrada y CI main SUCCESS.
- El gate SharePoint default-off queda restaurado. PR #2176 y #2181 permanecen abiertas y no se activan jobs ni writers por esta consolidación.
- PR #2179 propone 30 eliminaciones históricas; se dejó comentario para conservar evidencia. Esta PR no elimina documentación histórica.


## 2026-12-29 — actualización de continuidad y PRs documentales
- Main F0 revalidado: `6a09dd011b885b74fd5fa24c4acaae7799429be1`; PR #2182 integrada con SharePoint default-off.
- PR #2174 es la consolidación de gobierno IA. PR #2179 cerrada sin merge. PR #2184 activa repite 30 eliminaciones históricas y recibió comentario de retención; PR #2183 actualiza auditorías sin purga.
- PR #2176 sigue Draft y #2185 está abierta; no se activan jobs ni writers por esta consolidación.


## 2026-12-29 — supersesión de PRs de limpieza documental
- PR #2179 cerrada sin merge; la propuesta destructiva reaparece como PR #2184 con 30 eliminaciones históricas. Se dejó comentario en #2184 para exigir retención de AI-HISTORY, inventarios, manifiestos, ADRs y snapshots.
- PR #2183 actualiza auditorías históricas sin purgar documentos. PR #2174 mantiene la consolidación de gobierno IA y conserva el historial.


## 2026-12-29 — integración de gobierno IA
- PR #2174 integrada mediante squash en `main@70fe0d735d1fdcd938df27f3b98d7be9ffdf2ba7`.
- Post-merge CI SUCCESS: Documentation quality `52471014025`, Wix platform guards `52471013947`, Backend offline quality gates `52471013933`.
- PR #2187 mantiene la actualización post-merge de STATE-NOW y auditorías; PR #2184/#2186 cerradas sin merge, preservando histórico y writer default-off.


## 2026-12-29 — cierre post-merge del gobierno IA
- PR #2174 integrada mediante squash en `main@70fe0d735d1fdcd938df27f3b98d7be9ffdf2ba7`.
- Post-merge CI SUCCESS: Documentation quality `52471014025`, Wix platform guards `52471013947`, Backend offline quality gates `52471013933`.
- PR #2187 actualiza STATE-NOW y auditorías post-merge; PR #2184/#2186 cerradas sin merge, preservando evidencia histórica y writer default-off.


## 2026-12-29 — integración de la actualización post-merge
- PR #2187 integrada en `main@7943a058b0427041620b0690d825c666e03d8e1e`.
- Post-merge CI: Documentation quality SUCCESS `52471901542`; Backend offline quality gates SUCCESS `52471901543`; Wix platform guards SUCCESS en el SHA de código anterior `70fe0d735d1fdcd938df27f3b98d7be9ffdf2ba7`.
- PR #2174 y #2187 integradas. PR #2188, #2189 y #2190 cerradas sin merge por exportación duplicada o intento no autorizado de retirar el gate SharePoint. PR #2176 permanece Draft y requiere autorización específica para jobs/escrituras TPV.


## 2026-12-30 — consolidación SSOT, Capa 3 y E2E Preview
- HEAD de main observado: `64fcbc9fde0465a68a0be1b1573658c0b1a35fcb`; PR #2244 única PR abierta al corte inicial.
- PR #2244 head inicial `73e56abe9a3b2fe2953d61cceb23920e35a40987`: Backend quality gates SUCCESS; Wix Bookings Editor Preview QA E2E FAILURE antes de submit (`WIX_PREVIEW_MENU_ITEM_NOT_FOUND`). Artefacto indica cero escrituras de negocio y ninguna reserva creada. Corrección de navegación directa a `/reserva-online` enviada como `54bbdbb0b390724581ed3fd345aecaccdd53f8a0`; checks pendientes en ese SHA al corte.
- Se verificó en código `SHAREPOINT_SYNC_CONFIG.ENABLED=false`, AEAT fiscal writes false y production approval false / TEST_EXTERNAL. `rawSharePointRouting.js` mantiene el dominio invoices en `07_Facturas/{YYYY}/{MM}`.
- Se registran como atestación del operador Sites.Selected, grant write, preflight Runtime y 28 particiones; read-back Graph previo confirma carpetas representativas, no las 28 individualmente.
- Reservas: política de canales PRESENCIAL/ONLINE y depósito 0 EUR aportada por operador; requiere E2E autenticado. TPV: PRs #2145/#2144 y exportes se registran como historial de implementación; Runtime sigue pendiente.
- RELEASE NO-GO. Pendientes: sincronizar #htmlTPV.txt en Editor, bootstrap físico CAJA_PRINCIPAL, E2E dual F1/F2, limpieza controlada de cuatro elementos QA y aceptación Runtime.
- Evidencia detallada: [auditoría M365/Bookings/cierre MVP](audits/2026-12-30-m365-capa3-readback-and-bookings-consolidation.md).


## 2026-12-30 — cierre PR #2244 y diagnóstico E2E
- PR #2244 mergeada por squash en `e2a10c2595a286cc91966624ba4dcd4039c57637`; head `407739286ec600ffa7120d0eb0d158ec1763a5b8`. Backend offline quality gates y Wix platform guards SUCCESS.
- E2E run final `52656317240`: `BOOKING_QA_WRONG_SERVICE` en la aserción del título del widget de calendario. No submit, no escrituras de negocio, no notificaciones, cleanup no requerido.
- PRs TPV verificadas por API GitHub como mergeadas: #2145 `25baf472...`, #2144 `ee5b78a...`, #2133 `8ccb46c...`, #1868 `14f5718...`.
- Nueva guarda de plataforma pasa y bloquea reintroducción de `RawSourceOutbox`, llamadas directas `wix-data` y `suppressAuth` en backend.
- Tras el merge #2244, API GitHub devolvió cero PRs abiertas. Push CI de main pendiente en el momento del corte; release continúa NO-GO por binding Wix y acciones físicas de operador.


## 2026-12-31 — integración PR #2310 y #2308; reconciliación de estado
- PR #2310 integrada por squash en `b1c96bafeafc5cde1f2ab941936f159f307fd3d9`: ACL nativa Wix como único filtro de acceso/visibilidad de la página TPV; `#htmlTPV` no consume roles/capacidades ni oculta controles por identidad. Los guards backend permanecen.
- PR #2308 integrada por squash en `bbc9f084e6f1972b7db549257889d8b9f7c4374a`: retirada del interruptor global SharePoint; el cron horario invoca runner incremental. Controles de privacidad, permisos Graph, lock, idempotencia y CAS preservados; gate `EXECUTION_TRACES_SYNC_ENABLED=false` independiente.
- Revalidación GitHub: main HEAD `bbc9f084e6f1972b7db549257889d8b9f7c4374a`; PR abiertas = 0. Backend quality gates, platform-guards y Markdown local links terminaron SUCCESS en main; los mismos checks SUCCESS en el head y merge SHA de #2310.
- No se realizó nueva lectura Wix/SharePoint tenant, Preview/Runtime, Graph upload/read-back, E2E, pagos ni publicación. Esos niveles quedan NOT RUN/BLOCKED por falta de validación externa inequívoca; release permanece NO-GO.
- Protección de main/required checks no verificada (consulta previa HTTP 403). La CI exitosa no demuestra obligatoriedad de checks ni aceptación productiva.
- Fuente viva: [STATE-NOW](STATE-NOW.md). Handoff actualizado: [CHAT-HANDOFF](CHAT-HANDOFF.md).
