# Auditoría de gobierno y consolidación documental IA — 2026-12-29

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Baseline F0 revalidado:** `main@bbbf5ea0d7b1efb96b62668183b941228b20907a`  
**Rama:** `docs/ai-governance-consolidation-20261229-r2`  
**Alcance:** gobierno del agente, contratos operativos, F0–F12, autocorrección, contexto, estado, continuidad, navegación y validación documental.  
**Exclusiones:** código funcional, lógica de negocio, Wix/tenant, CMS, pagos, reservas, AEAT, SharePoint, secretos, permisos y publicación.

## 1. Resultado ejecutivo

La arquitectura documental ya tenía fuentes rectoras diferenciadas, pero persistían contradicciones residuales y contexto desactualizado. Se consolida sin crear un segundo algoritmo ni borrar evidencia histórica.

Hallazgos:
- AGENTE.md autorizaba merge automático bajo condiciones exactas; el protocolo autocorrector y AI-PROJECT-CONTEXT todavía lo prohibían sin autorización adicional.
- AI-CONTEXT.md conservaba un SHA anterior, afirmaba que no había PR abiertas y contenía secuencias literales `\\n`.
- STATE-NOW.md mantenía al inicio cortes antiguos; se añade un bloque operativo actual con el baseline F0 revalidado y límites explícitos, conservando el histórico.
- El protocolo antibucle prohibía repetir sin hipótesis nueva, pero no establecía límite cuantitativo ni registro obligatorio por intento.
- REALITY.md y FAILURES.md son snapshots con fecha anterior; no deben actuar como estado vivo.
- CHANGELOG.md no existe en el árbol Git consultado. AI-HISTORY.md ya cumple la función de cronología acumulativa; no se crea un segundo diario.

## 2. Matriz de auditoría documental

| Archivo | Función/autoridad | Problema comprobado | Corrección/decisión | Prioridad |
|---|---|---|---|---|
| `AGENTE.md` | Constitución | No enlazaba handoff | Añadir recuperación/actualización de CHAT-HANDOFF; conservar merge autorizado | P1 |
| `ROL_IA.md` | Compatibilidad | Ya era alias sin reglas propias | Conservar sin duplicar gobierno | P3 |
| `README.md` | Entrada humana/técnica | No leía handoff; corte Git podía parecer vigente | Añadir handoff y aviso de revalidación | P1 |
| `docs/AI-OPERATING-CONTRACT.md` | Gobierno/SSOT/autorización | Estados de trabajo y estados de tests no estaban normalizados | Definir seis estados de resultado y separarlos de PASS/FAIL de tests | P1 |
| `docs/AGENT-EXECUTION-ALGORITHM.md` | Procedimiento único F0–F12 | No incorporaba handoff al arranque/cierre | Añadirlo como punto de reentrada, no como SSOT | P1 |
| `docs/AGENT-SELF-CORRECTION-PROTOCOL.md` | Fuente antibucle | Sin máximo dos intentos ni bitácora compacta; prohibición de merge contradictoria | Incorporar límite, registro, cambio de estrategia y referencia canónica | P0 |
| `docs/AI-PROJECT-CONTEXT.md` | Arquitectura/invariantes | Prohibía merge sin autorización pese a decisión expresa; snapshots sin clasificación suficiente | Alinear merge; clasificar REALITY/FAILURES como históricos | P0 |
| `docs/AI-CONTEXT.md` | Entrada compacta | SHA/PR antiguos, literal `\\n`, redundancia de reglas | Reescribir como índice compacto con baseline F0 revalidado y referencias canónicas | P0 |
| `docs/STATE-NOW.md` | Estado operativo único | Cabecera histórica anterior al trabajo reciente | Añadir corte vivo con SHA, PR, CI, bloqueos y siguiente acción; conservar histórico | P0 |
| `docs/INDEX.md` | Catálogo | No exponía claramente handoff y fuentes rectoras | Añadir navegación a fuentes rectoras y auditoría de gobierno | P1 |
| `tests/audit/documentation-governance.test.mjs` | Test documental | No había test unitario separado del validador | Añadir prueba node:test que ejecuta validateGovernance | P1 |
| `docs/AI-HISTORY.md` | Cronología | No es estado actual | Mantener append-only; añadir entrada de consolidación al integrar | P2 |
| `docs/DOCUMENTATION-POLICY.md` | Política documental | No clasificaba handoff y repetía etiquetas de evidencia | Añadir continuidad y remitir estados a AI-OPERATING-CONTRACT | P1 |
| `docs/DOCUMENTATION-INVENTORY.md` | Inventario fechado | Baseline 2026-12-13 | Mantener marcado histórico; no presentarlo como inventario actual | P2 |
| `docs/AI-ENTRYPOINT.md` | Compatibilidad | No enlazaba handoff | Añadir punto de reentrada subordinado a STATE-NOW | P1 |
| `docs/AI-PROMPTING-GUIDE.md` | Plantillas y metodología de prompts | Repetía merge, aceptación y evidencia | Mantener ejemplos; remitir reglas canónicas a AI-OPERATING-CONTRACT y CHAT-HANDOFF | P1 |
| `REALITY.md` | Evidencia Runtime fechada | Último corte 2026-12-25 | Añadir aviso explícito de snapshot histórico y enlace a STATE-NOW | P1 |
| `FAILURES.md` | Registro de fallos | Último corte 2026-12-25 | Añadir aviso de vigencia y revalidación | P1 |
| `CHANGELOG.md` | Cronología | No existe en el árbol | No crear duplicado: AI-HISTORY es el diario técnico acumulativo | P3 |
| `.github/workflows/documentation-quality.yml` | Gate documental | Solo comprobaba enlaces Markdown | Añadir validador de contratos de gobierno | P1 |

## 3. Contradicciones y resolución

### Merge Git
La decisión expresa del propietario recogida en AGENTE.md y AI-OPERATING-CONTRACT.md autoriza el merge sin aprobación humana adicional cuando se cumplen simultáneamente:
1. SHA final probado.
2. Todos los checks requeridos SUCCESS sobre ese SHA.
3. Rama actualizada con el main vigente.
4. GitHub confirma `mergeable_state=clean`.

Si main avanza, reconciliar y repetir los checks. Tras integrar, verificar merge SHA, main y CI post-merge disponible. Esta autorización no incluye publicación Wix, despliegue, permisos, datos productivos, cobros, notificaciones, jobs, writers ni remisiones AEAT.

### Autoridad y SSOT
El propietario gobierna objetivos, alcance, prioridad y autorización; proveedor/normativa gobiernan contratos técnicos/legales; contratos internos aprobados concretan decisiones; código demuestra implementación; lecturas de tenant y CI/Runtime/E2E acreditan solo su capa; SharePoint custodia documentos y no gobierna transacciones. STATE-NOW es el estado operativo único.

### Implementación y aceptación
EJECUTADO no significa VERIFICADO; VERIFICADO no significa CORRECTO fuera del nivel comprobado. PARCIAL, PENDIENTE y BLOQUEADO nunca se ocultan bajo un PASS de CI. Los estados de trabajo se separan de los resultados técnicos de tests/workflows.

## 4. Antibucle incorporado

- Máximo dos intentos por hipótesis sin nueva evidencia o cambio sustancial de estrategia.
- Registrar predicción, operación, SHA/entorno, resultado/error, interpretación y siguiente acción.
- No reintentar la misma llamada con texto distinto.
- Tras dos intentos no concluyentes, cambiar de método/fuente/aislamiento o documentar un bloqueo real.
- Recuperar el último estado válido antes de reanudar; no repetir trabajo ya completado.
- Cada ciclo debe producir avance verificable, reducción de incertidumbre, descarte fundamentado o decisión útil.
- Distinguir latencia/dificultad de un bloqueo demostrado y continuar tareas independientes.

## 5. Continuidad y cierre

CHAT-HANDOFF contiene objetivo, último SHA, cambios, evidencias, pendientes, bloqueos, restricciones, intentos y siguiente acción. STATE-NOW conserva el estado global; AI-HISTORY conserva cronología. El handoff no duplica ninguno de ellos ni sustituye las lecturas vivas.

El cierre F0–F12 exige revisar diff, impacto, código/documentación obsoletos, validación, integración Git, actualización de estado y transferencia. No declarar terminado un proyecto con criterios del alcance pendientes.

## 6. Validación automática añadida

`scripts/check-ai-governance.mjs` verifica presencia de documentos rectores, fases F0–F12, gate de merge, ausencia de prohibiciones contradictorias, límite antibucle, vocabulario de estados, secciones del handoff y SHA base en STATE-NOW.

El workflow Documentation quality ejecuta el validador, su prueba node:test y el verificador de enlaces locales. En el SHA `8bac3f62ee8cdeea565c7f8b31bafbe5363b4b17` los resultados fueron:
- Documentation quality SUCCESS, run `52468822799`.
- Wix platform guards SUCCESS, run `52468822832`.
- Backend offline quality gates SUCCESS, run `52468822838`.
- El validador `node scripts/check-ai-governance.mjs`, la prueba `node --test tests/audit/documentation-governance.test.mjs` y la comprobación de enlaces terminaron correctamente en ese SHA.

La actualización de este informe genera un SHA posterior; los checks deben volver a confirmarse sobre el nuevo SHA final de la PR. Estos resultados no sustituyen revisión semántica ni aceptación Runtime.

## 7. Límites y evidencia

Baseline GitHub consultado: `main@bbbf5ea0d7b1efb96b62668183b941228b20907a`. Documentation quality, Wix platform guards y Backend offline quality gates SUCCESS en el merge SHA.

No se ejecutó npm local ni Runtime Wix, tenant, E2E, CMS, pagos, Graph/SharePoint, automatizaciones ni publicación. La validación final depende del workflow Documentation quality de esta PR.

## 8. Resultado por criterio

- Arquitectura canónica: VERIFICADO en la revisión documental y en los checks del SHA indicado.
- Contradicción merge: VERIFICADO por validador, test node:test y revisión del diff.
- Antibucle: VERIFICADO por validador y test node:test.
- Continuidad: VERIFICADO por validador, test node:test y enlaces internos.
- Estado operativo: VERIFICADO en main post-merge; Runtime/E2E siguen pendientes y no se declaran.
- Código funcional y sistemas externos: fuera de alcance, no modificados.


## 9. Solapamiento con PR #2184 y conservación de evidencia

La PR #2184 propone 30 eliminaciones, incluidas `docs/AI-HISTORY.md`, `docs/ARCHIVE-MANIFEST.md`, `docs/DOCUMENTATION-INVENTORY.md`, snapshots fechados de STATE-NOW, ADRs y dossiers históricos. Estas eliminaciones no se incluyen en esta PR. Se dejó comentario de revisión en #2184 solicitando conservar íntegramente la evidencia histórica o mantenerla en el árbol de archivo con referencias. Esta consolidación conserva AI-HISTORY y los documentos históricos; no integra la limpieza destructiva.


## 10. Integración y verificación post-merge — 2026-12-29

- PR #2174 integrada mediante squash; merge SHA `bbbf5ea0d7b1efb96b62668183b941228b20907a`.
- Diff integrado: documentación, instrucciones, índice, workflow de calidad, validador y test documental; sin archivos funcionales del sitio ni eliminaciones históricas.
- Checks post-merge sobre el merge SHA: Documentation quality SUCCESS (`52471014025`), Wix platform guards SUCCESS (`52471013947`), Backend offline quality gates SUCCESS (`52471013933`).
- No se ejecutó Wix Runtime, E2E, escrituras CMS/SharePoint, pagos, reservas, jobs ni publicación como parte de esta consolidación.
- PR #2187 integrada en `bbbf5ea0d7b1efb96b62668183b941228b20907a`; su estado y auditorías post-merge quedan registrados.


## 11. Revalidación post-merge — 2026-12-29

- Main HEAD de referencia: `bbbf5ea0d7b1efb96b62668183b941228b20907a`; PR #2174 integrada mediante squash.
- Post-merge CI: Documentation quality SUCCESS (`52471014025`), Wix platform guards SUCCESS (`52471013947`), Backend offline quality gates SUCCESS (`52471013933`).
- Branch protection no pudo leerse por HTTP 403 desde la integración; no se modificó ni se infirió su configuración.
- La PR #2187 integrada; no introduce código funcional.


## 12. Cierre documental post-PR #2187 — 2026-12-29

- Main HEAD observado: `bbbf5ea0d7b1efb96b62668183b941228b20907a`.
- PR #2187 integrada; Documentation quality SUCCESS (`52471901542`) y Backend offline quality gates SUCCESS (`52471901543`). Wix platform guards SUCCESS en el SHA de código `70fe0d735d1fdcd938df27f3b98d7be9ffdf2ba7` (`52471013947`).
- PR #2174 y #2187 integradas. PR #2188/#2189/#2190 cerradas sin merge por alcance no autorizado de exportación/activación SharePoint. PR #2176 Draft permanece bloqueada hasta autorización específica para jobs/escrituras TPV.
- Esta actualización es un snapshot de cierre; revalidar el HEAD vivo antes de cualquier acción posterior.


## 13. Cierre final post-PR #2192 — 2026-12-29

- Main HEAD observado antes de este snapshot: `bbbf5ea0d7b1efb96b62668183b941228b20907a`.
- PR #2192 integrada mediante squash; actualiza STATE-NOW, AI-CONTEXT, CHAT-HANDOFF, AI-HISTORY y esta auditoría.
- Post-merge CI SUCCESS: Documentation quality `52472982359`; Backend offline quality gates `52472982326`; Wix platform guards SUCCESS en el SHA de código `70fe0d735d1fdcd938df27f3b98d7be9ffdf2ba7` (`52471013947`).
- No quedan PR documentales del alcance abiertas. PR #2176 sigue Draft y fuera del alcance; no habilitar recuperación financiera sin autorización.
- Branch protection no pudo leerse por HTTP 403. No se modificó configuración de protección.
- No se ejecutó Wix Runtime, E2E, tenant, CMS, pagos, SharePoint, jobs ni publicación en este cierre.
