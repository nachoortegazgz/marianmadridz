# Auditoría documental — pasada 1, pasada 2 y revisión profunda

**Fecha:** 2026-12-13  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Base inspeccionada:** rama `main`, árbol Git `bbc453958ca2014c12cfc08190ada83f85876177`.  
**Rama de cambios:** `docs/consolidate-documentation-agent-20261213`.

## Alcance y método

Se inspeccionó el árbol recursivo del repositorio y se leyeron documentos de entrada, autoridad, estado, arquitectura, operación, QA y raw-source. La revisión de esta pasada es documental y estática: no equivale a ejecutar todos los enlaces, validar cada cifra del estado, ni revisar línea por línea todos los archivos históricos.

## Pasada 1 — inventario y diagnóstico

### Fuentes rectoras identificadas

- `README.md`: entrada humana y técnica.
- `docs/AI-CONTEXT.md`: autoridad, invariantes y mapa de consulta IA.
- `docs/AI-ENTRYPOINT.md` y `docs/AI-INDEX.md`: entradas IA complementarias/compatibilidad.
- `docs/STATE-NOW.md`: estado operativo declarado como fuente única.
- `docs/PROJECT-DIRECTIVES.md`: reglas de intervención.
- `docs/PROJECT-CANON.md`: arquitectura e invariantes.
- `docs/QA-TESTING-POLICY.md`, `docs/RELEASE-READINESS.md`: pruebas y gates.
- `docs/INDEX.md`: catálogo amplio de documentación.
- ADRs, contratos y runbooks en `docs/architecture/`, `docs/audits/`, `docs/integraciones/`, `docs/qa/` y documentación junto al código.

### Hallazgos

1. Ya existe una estructura documental útil y jerárquica; no conviene reemplazarla por una reorganización masiva.
2. Hay varias puertas de entrada IA. `AI-CONTEXT` ya se declara fuente consultiva compacta y `AI-INDEX` declara compatibilidad. Debe mantenerse esta precedencia para evitar dos mapas autoritativos.
3. Hay documentos de gran tamaño (`STATE-NOW`, `TEMARIO_DIDACTICO`, `ESQUEMA_CMS`, dossiers y auditorías). El tamaño no prueba obsolescencia: varios contienen contratos, trazabilidad o evidencia que no debe eliminarse sin una revisión de referencias y contenido.
4. La raíz contiene documentos históricos/abreviados y artefactos de extracción (`#html*.txt`). No se eliminaron: pueden ser fuentes de código o evidencia y requieren trazabilidad antes de moverlos.
5. `docs/INDEX.md` ya presenta un mapa temático y señala documentos de estado/evidencia. Debe ser el índice general, mientras AI-CONTEXT se mantiene como mapa consultivo reducido.
6. La arquitectura raw-source está desarrollada en ADR, contratos, matriz de acceso y plan de acción. La existencia de diseño y de una base de contrato no demuestra integración E2E ni configuración tenant.
7. Se detectó riesgo de información redundante entre documentos de entrada, estado, planes, dossiers y handoffs. La solución segura es definir reglas de autoridad y enlazar, no borrar indiscriminadamente.

## Pasada 2 — consolidación aplicada en esta rama

- Añadido `AGENTE.md`: rol, expertises, autoridad, invariantes, comportamiento autónomo, flujos de trabajo, pruebas, documentación y prompt negativo.
- Añadido `docs/DOCUMENTATION-POLICY.md`: jerarquía, fuentes únicas, plantilla operativa, lenguaje didáctico, etiquetas de evidencia, archivo y checklist.
- Actualizado `README.md`: enlaces directos a la política documental y al agente.
- Actualizado `docs/AI-CONTEXT.md`: incorpora AGENTE y política documental al mapa rector.
- Actualizado `docs/INDEX.md`: registra ambos documentos sin duplicar su contenido.
- No se borraron documentos históricos ni artefactos de raíz: no había evidencia suficiente para concluir que fueran prescindibles.
- No se reescribió `STATE-NOW.md`: requiere contrastar cada dato operativo con el estado vivo y evitar colisionar con cambios de otras ramas.

## Revisión profunda y límites

- Se preserva la precedencia: instrucciones del propietario → fuentes oficiales del proveedor/normativa → código/tests del SHA → evidencia viva → documentación derivada → histórico.
- Se preserva la separación entre diseño, código, CI, Runtime, tenant y despliegue.
- Se comprobó por árbol Git recursivo (745 entradas, sin truncamiento) la existencia de las rutas referenciadas por README, AI-CONTEXT e INDEX. La comprobación detectó dos enlaces heredados rotos al runbook TPV; se corrigieron para apuntar a `PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md`. Las referencias revisadas quedaron resueltas.
- No se ha afirmado que toda la documentación del repositorio haya sido revisada línea por línea.
- La comprobación de enlaces fue estática por resolución de rutas del árbol Git para los tres documentos de entrada; no es un validador exhaustivo de todos los enlaces del repositorio. No se ejecutaron tests de código ni un workflow CI, porque el cambio es documental y no se dispuso de ejecución local del repositorio.
- No se modificó Wix, CMS, SharePoint, Power Automate, secretos, permisos, jobs ni producción.

## Pendientes de una siguiente auditoría

1. Validar enlaces Markdown en CI o mediante script de repositorio.
2. Revisar línea por línea los documentos más extensos y clasificar duplicidades concretas con sus referencias entrantes.
3. Consolidar handoffs antiguos solo después de comprobar que no contienen decisiones/evidencias únicas.
4. Revisar si `docs/AI-ENTRYPOINT.md` puede reducirse a redirección explícita a AI-CONTEXT, conservando compatibilidad.
5. Actualizar STATE-NOW únicamente con evidencia actual de PR, CI, Wix Runtime y M365/SharePoint.

## Criterio de cierre de esta iteración

La capa de entrada y las reglas de documentación/agente quedan propuestas en una PR revisable. La limpieza destructiva del histórico y la certificación de enlaces/CI quedan pendientes; no se declara finalizada la auditoría global.

## Pasada 2 ampliada — revisión de coherencia y vigencia (2026-12-13)

Se revisaron además los documentos rectores y de cierre (PROJECT-DIRECTIVES, PROJECT-CANON, DEPLOYMENT-PENDING-CHECKLIST, SEVEN-MILESTONE-CLOSEOUT-PLAN), el plan y contrato raw-source, el diseño Power Automate y el estado operativo. Se aplicaron estas correcciones acotadas:

- Se repararon secuencias literales `\\n` que estaban contaminando el formato Markdown del checklist de despliegue.
- Se separó el preflight M365 del 12-12 (corte histórico de herramientas) de la confirmación del propietario del 13-12 de que Power Automate Management, Power Platform Admin V2 y SharePoint aparecen conectados/autenticados.
- Se explicitó que la confirmación de conexiones no demuestra inventario ni configuración de PA-01..PA-05; la lectura administrativa de flujos sigue pendiente.
- Se distinguió el corte del diseño técnico Power Automate (12-12) de la revalidación de conectores (13-12).
- Se aclaró en PROJECT-DIRECTIVES que 2026-12-06 es el baseline de arquitectura/invariantes y que existen addenda operativas posteriores.

### Resultado de coherencia

- El plan de cierre y el checklist mantienen NO-GO comercial/fiscal y separan código, Wix Runtime, M365, fiscalidad y aceptación; no se encontró base para marcar esos gates como completados.
- Los contratos raw-source continúan siendo borrador técnico: el propio documento advierte que no se emiten desde Wix Runtime. El diseño Power Automate no acredita flujos creados o ejecutados.
- STATE-NOW es una cronología de evidencias de 415 líneas (~61 KB), no un resumen compacto. Se conserva para evitar pérdida de trazabilidad; las entradas más recientes del 13-12 deben leerse como actualizaciones posteriores a los cortes históricos que contiene.
- Se conservaron planes, contratos y documentos históricos sin borrado. No se realizó una migración masiva ni se cambió la arquitectura.

### Validación de esta iteración

- Secret scanning: SUCCESS, workflow run `49054490589`.
- Backend offline quality gates: SUCCESS, workflow run `49054490731`, job `150891121044`; suite offline, Layer 1/2, verificadores SDK y ESLint completados correctamente.
- SHA validado por CI: `b205e8d448925462d709cd97fe8cf0fb669ff1f2`. Las correcciones documentales posteriores de esta sección requieren su propia ejecución CI antes de considerarse validadas.
- No se ejecutó Wix Runtime, no se inspeccionó ni modificó tenant M365/Power Automate, no se escribieron datos externos y no se fusionó la PR.

### Pendientes explícitos

1. Reejecutar CI sobre el SHA final de esta PR después de las correcciones documentales posteriores.
2. Ejecutar un link-checker integral y revisar los enlaces de todos los documentos activos, no solo entradas principales.
3. Revisar por lotes los documentos extensos y handoffs para consolidar duplicidades concretas sin eliminar evidencias.
4. Inspeccionar flujos Power Automate y connection references mediante acciones administrativas invocables; la conexión autenticada por sí sola no acredita su configuración.
5. Mantener sin cambios Wix Runtime, CMS, SharePoint, permisos, secretos, automatizaciones y producción.


## Revisión profesional adicional — fuentes y mejoras aplicadas (2026-12-13)

Se contrastó la política documental con fuentes metodológicas y contratos oficiales de proveedores. Se aplicaron cambios en esta rama:

- `AGENTE.md`: se añadió el protocolo de consulta y registro de fuentes oficiales/secundarias, con fecha, versión y tratamiento de discrepancias; se incorporó la taxonomía documental.
- `docs/DOCUMENTATION-POLICY.md`: se añadió clasificación Diátaxis (tutorial, guía práctica, referencia y explicación/ADR), criterios de accesibilidad y enlaces descriptivos, gobierno de fuentes y una propuesta gradual de controles automáticos en CI.
- No se reorganizaron documentos masivamente: se adopta la taxonomía para nuevas revisiones y cambios incrementales, preservando rutas y referencias existentes.

### Fuentes profesionales y oficiales consultadas

- Diátaxis, marco de cuatro tipos documentales: https://diataxis.fr/map/
- Google Developer Documentation Style Guide, procedimientos: https://developers.google.com/style/procedures
- Google Developer Documentation Style Guide, accesibilidad: https://developers.google.com/style/accessibility
- GitHub Docs, protección de ramas y checks: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
- Microsoft Learn, ALM de Power Platform: https://learn.microsoft.com/en-us/power-platform/alm/
- Microsoft Learn, OAuth para HTTP request triggers: https://learn.microsoft.com/en-us/power-automate/oauth-authentication
- Wix Velo, permisos de Web Modules: https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/web-modules/about-web-modules

### Límite de validación

Las fuentes se usaron para fortalecer criterios generales y documentar contratos. No constituyen verificación del tenant M365, permisos, configuración de flujos, versión del sitio Wix ni comportamiento Runtime. Los cambios de esta revisión requieren CI sobre el SHA final resultante.


## Iteración de automatización documental

Se añadieron:

- `scripts/check-markdown-links.mjs`: comprobador sin dependencias para destinos locales en Markdown/MDX, incluyendo rutas relativas/desde raíz y fragmentos de encabezado.
- `.github/workflows/documentation-quality.yml`: comprobación incremental en PR y comprobación integral en pushes a `main` y ejecución manual.
- Actualización de `docs/DOCUMENTATION-POLICY.md` para describir alcance y limitaciones del control.

### Validación ejecutada y resultado

- El árbol contiene 343 archivos Markdown/MDX; el control integral operativo excluye intencionadamente los snapshots bajo carpetas `archive/`, que se conservan como evidencia histórica y no son instrucciones vigentes.
- El barrido integral de documentación activa comprobó 164 archivos Markdown/MDX y terminó con **0 incidencias de enlaces locales**.
- La primera ejecución encontró 12 incidencias en documentación activa. Se corrigieron rutas de handoffs, runbooks retirados, referencias entre arquitectura/auditorías y un ancla de sección AEAT; la siguiente ejecución integral quedó limpia.
- Ejecución integral SUCCESS: workflow `Documentation quality`, run `49056799853`, SHA `046cbee20bd6e846b34846bc7a981fa16982eb41`.
- El workflow de PR comprueba incrementalmente los documentos modificados. El workflow de push a `main`/ramas `docs/**` y el despacho manual recorren la documentación activa completa.
- No se hacen peticiones HTTP a URLs externas ni se validan referencias Markdown complejas de forma exhaustiva. Los archivos históricos de `archive/` no se incluyen en el gate automático; se mantienen para trazabilidad.
- El control automático no sustituye revisión editorial, revisión de enlaces externos ni verificación de Runtime/tenant.


## Consolidación de agente y navegación — 2026-12-13

**Base inspeccionada:** `main` en `57c9b487f94bc8c9720e514a419f9240e1a609af`.  
**Rama:** `docs/consolidate-agent-and-current-state-20261213`.

### Cambios aplicados

- `AGENTE.md` se reescribió como contrato operativo conciso: autoridad por dominio, invariantes, iteraciones inteligentes, autonomía, límites de actuación, niveles de prueba y cierre obligatorio.
- El método ahora obliga a actualizar el estado vivo, acotar lotes, trazar productores/consumidores, formular hipótesis verificables, corregir causa raíz, probar en el nivel correcto, revisar diff y cerrar con evidencia.
- Se explicita que la autonomía cubre investigación, análisis, pruebas sintéticas y cambios reversibles; los efectos externos, permisos, datos reales, despliegues y merges mantienen sus gates.
- `AI-CONTEXT.md` queda como única entrada consultiva compacta. `AI-ENTRYPOINT.md` y `AI-INDEX.md` pasan a ser redirecciones mínimas de compatibilidad.
- `docs/INDEX.md` se reduce a navegación temática y elimina entradas duplicadas o referencias redundantes a snapshots concretos.

### Decisiones de conservación

No se borraron documentos históricos ni contratos profundos en esta pasada. Los cinco documentos raíz históricos son punteros de compatibilidad y el manifiesto documenta referencias heredadas; eliminarlos ahora rompería navegación sin reducir contenido sustancial. Las auditorías fechadas preservan evidencia única. La siguiente limpieza debe ser por lotes, con referencias entrantes y contenido contrastado, no por antigüedad o tamaño.

### Reconciliación código / estado GitHub

En el corte consultado, `main` sigue en `57c9b487f94bc8c9720e514a419f9240e1a609af`. Las PR #1337, #1338 y #1339 están abiertas y no fusionadas; por tanto, sus cambios **no forman parte del código de main**.

- PR #1337, head `4041421dc07745905ae5c5e64e064847b329b038`: Secret scanning, Documentation quality y Backend offline quality gates finalizaron SUCCESS (runs 49161902794, 49161902793 y 49161902873).
- PR #1338, head `0613d46f92e38cc2ba6e13af87b0395f1580743d`: los tres workflows anteriores finalizaron SUCCESS (runs 49162204873, 49162204927 y 49162204935).
- PR #1339, head `44e8dc2dbd014a6f08e87ffd383f22208edfd458`: los tres workflows anteriores finalizaron SUCCESS (runs 49162630770, 49162630675 y 49162630723).

Estos resultados acreditan únicamente los checks ejecutados en cada head de PR. No acreditan merge, Wix Preview/Runtime, tenant, E2E externo ni GO comercial. No se fusionó ninguna PR ni se modificó Wix, CMS, SharePoint, Power Automate o producción.

### Verificación de esta consolidación

- [Verificado en código/documentación] archivos rectores leídos desde GitHub y cambios escritos en rama.
- [Ejecutado offline/CI] Documentation quality SUCCESS, workflow run `49163262799`, SHA `8f2ae6bac92a0e0574976495154a89bb742c218e`. Este check valida la calidad documental automatizada, no Runtime ni el contenido semántico completo.
- [No ejecutado] runtime Wix, smoke, tenant M365, escrituras externas y E2E.
- [No realizado] borrado masivo de documentación: la inspección identificó compatibilidad e historial probatorio que deben conservarse.

### Siguiente criterio de limpieza

Auditar por función los documentos activos de estado/plan/checklist y fusionar únicamente duplicados demostrables. Mantener contratos de arquitectura, esquema CMS, matriz de enlace, runbooks y auditorías que aporten evidencia no sustituida. No convertir una reducción de archivos en pérdida de contexto técnico.


## Corrección de deriva documental en el plan MVP — 2026-12-13

Se contrastó `docs/MVP-DEPLOYMENT-MASTER-PLAN.md` con `src/backend/exports/sharePointGraph.js`, `src/backend/exports/rawSourceOutbox.js` y la auditoría de gates vigente.

- Corregida la afirmación obsoleta de que el código mantenía `RAW_QA_SITE_ID`/`RAW_QA_DRIVE_ID` del sitio revocado. El código leído usa `SECRETS.GRAPH_SITE_ID`/`GRAPH_DRIVE_ID` y un guard contra los IDs canónicos; los valores de Secrets Manager no se han leído y Runtime sigue sin acreditar destino.
- Actualizado el gate SharePoint: quedan ACL, subárbol sintético, grant app-only en sitio canónico, read-back de `targetMatchesCanonical` en Wix Runtime y E2E; no queda pendiente corregir constantes que no existen.
- Corregido el estado de `RawSourceOutbox`: existe y el corte vigente documentado es revisión 19, 35 campos, cero registros y permisos de elementos PRIVILEGED. `serialized` conserva el envelope cifrado/inmutable; `payload` contiene solo el puntero técnico.
- Corregida la descripción de `LogsAuditoria`: no existe en el sitio inspeccionado; no debe agruparse con `RawSourceOutbox`.
- El índice enlaza el plan MVP detallado como backlog, subordinando los estados volátiles a STATE-NOW.

**Evidencia:** lectura de código en main `57c9b487f94bc8c9720e514a419f9240e1a609af`; `sharePointGraph.js` blob `b33009a739bc38f2c731c0795ef5331acf681fb5`; `rawSourceOutbox.js` blob `e7f29a4f7bcb75c484d42f63db35631a0d1294b7`; auditoría `2026-12-13-CURRENT-GATE-CONSOLIDATION.md`.

- [Verificado en código] ausencia de las constantes revocadas y presencia del guard por IDs canónicos.
- [Verificado en documentación] esquema y permisos según el read-back documentado; no se repitió una consulta CMS en esta intervención.
- [No ejecutado] Runtime Wix, lectura de secretos, SharePoint write/read-back y E2E.
