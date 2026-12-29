# Auditoría y reconciliación de documentación obsoleta — 2026-12-29

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Base inspeccionada:** `main@7073ab7fbf8a7b6c3a3cffd7b4cd55ee5ef7460`; baseline funcional #2213 `b86aa43c5a5e6f79770e44df2a4942943b8e6b79`  
**Alcance:** documentación operativa, gobierno IA, estado, continuidad, canon y navegación.  
**Fuera de alcance:** código funcional, Wix Runtime/tenant, CMS, reservas, TPV, AEAT, SharePoint, permisos y publicación.

## 1. Resultado

El árbol contiene 550 archivos Markdown/texto, incluidos componentes HTML exportados, contratos, runbooks, auditorías y archivos históricos. La cantidad no justifica una purga masiva: una parte importante es evidencia o compatibilidad. El riesgo real estaba en documentos activos que mezclaban instrucciones vigentes con snapshots incompatibles.

Se consolidó el conjunto de entrada y gobierno para que cada tipo de información tenga una única autoridad. No se borraron auditorías, ADR, contratos legales ni evidencia histórica.

## 2. Cambios realizados

| Archivo | Hallazgo | Acción |
|---|---|---|
| `docs/STATE-NOW.md` | 276 KB; acumulaba múltiples cortes con SHA, PR, estado Wix, jobs y decisiones contradictorias. Algunos bloques antiguos se presentaban como “vigentes”. | Sustituido por un estado único de ~8 KB basado en main y checks revalidados; conserva los invariantes literales que exige el test contractual del workflow publicado. |
| `docs/archive/STATE-NOW-HISTORY-2026-12-29.md` | Era necesario conservar el detalle histórico retirado del estado activo. | Copia íntegra del archivo anterior a la limpieza, con aviso explícito NO OPERATIVO. |
| `docs/AI-CONTEXT.md` | Baseline y lista de PR mezclados con información anterior; repetía reglas. | Reducido a entrada compacta, estado actual y enlaces canónicos. |
| `docs/CHAT-HANDOFF.md` | Head, checks, PR y siguientes pasos desactualizables. | Reescrito como punto de reentrada verificado en el corte. |
| `docs/PROJECT-CANON.md` | Conservaba estado Wix Draft/HTTP 404 del 24-12 en un párrafo de arquitectura, pese a lectura posterior Published. | Eliminadas afirmaciones volátiles; remisión del estado al STATE-NOW. |
| `docs/PROJECT-DIRECTIVES.md` | Mezclaba decisiones actuales con directrices antiguas y duplicadas. | Consolidado en autoridad, decisiones, desarrollo/QA, efectos reales e invariantes. |
| `docs/AI-OPERATING-CONTRACT.md` | No explicitaba el permiso de mutación sintética en entornos aislados incorporado en #2211. | Revisado a 29-12 y alineado con development-first. |
| `docs/AGENT-EXECUTION-ALGORITHM.md` | La regla general de efectos destructivos podía interpretarse como prohibición de borrar/modificar fixtures en QA aislado. | Diferencia explícita entre mutaciones sintéticas aisladas y datos compartidos/efectos reales. |
| `docs/INDEX.md` | No exponía el archivo histórico nuevo ni esta auditoría; la descripción del dossier vigente seguía en HEAD d2245b9. | Actualizado con archivo histórico, esta auditoría, auditoría frontend #2213 y HEAD actual. |
| `docs/RELEASE-READINESS.md` | Conservaba títulos “vigentes” y afirmaciones Draft/HTTP 404 de cortes 18–24 dic, contradichas por lectura posterior Published. | Snapshots etiquetados como históricos/no operativos; la aceptación sigue separada del estado vivo. |
| Runbooks y diseños M365/SharePoint | Dossiers/runbooks fechados 12–22 dic mezclaban instrucciones históricas y afirmaciones de gate default-off. PR #2223 eliminó después el gate global y dejó el cron activo en código. | `docs/integraciones/README.md` distingue código activo, falta de aceptación Runtime y documentos de referencia; los banners ya no afirman que el cron sea no-op. Runbooks no autorizan ejecución manual ni publicación. |
| `docs/audits/2026-12-29-current-repo-consolidation.md` | Su baseline y estado PR #2176 no recogían PR #2213 ni el último main. | Reconciliado a main 98906b8, checks vigentes y fallo Backend #2176; PR #2216 cerrada sin merge. |

## 3. Baseline revalidado

- `main`: `f8fd057f5f592b2a27b38fe50ebd452c338f97ea`.
- PR #2211 integrada en `d2245b9b9e305c946e9818a233304cff414f4db1`.
- PR #2213 integrada en `b86aa43c5a5e6f79770e44df2a4942943b8e6b79`; retiró el bypass local standalone y logs debug de widgets, conservando el handshake nonce/bridge.
- CI main HEAD: Backend quality gates SUCCESS (run `52488991358`); Markdown local links SUCCESS (run `52488991541`). Wix platform guards SUCCESS en el SHA funcional `b86aa43` (run `52483828438`).
- PR #2176 sigue abierta; Backend quality gates FAILURE (run `52483452690`) y platform-guards SUCCESS (run `52483452860`) en head `acbc70593b5b685b86483206b084a1a966d35689`. Causa: import inexistente `reconcilePendingTpvSaleInternal` desde `tpvVentas.web`. Requiere corrección, actualización con main y CI nuevo; no integrar el job/cron financiero sin autorización específica.
- PR #2216 se cerró sin merge; su snapshot de estado/contexto/handoff quedó supersedido. PR #2221 se integró por squash en `main@6b437d`.
- GitHub devolvió 30 issues abiertas. PR #2176 es la única PR funcional abierta; #2218 es la PR documental en revisión.
- Wix GetSiteContext del 28-12 registra Published, pero no demuestra sincronización Git→Wix. Test Site `?rc=test-site` comparte CMS LIVE.
- RELEASE permanece NO-GO por aceptación Runtime/E2E pendiente.

## 4. Documentos retirados y conservación

Se inspeccionaron los siguientes patrones:

- `docs/NEXT-SESSION-2026-12-01.md`, `docs/NEXT-SESSION-2026-12-02.md`, `docs/STATE-NOW-ADDENDUM-2026-12-01.md`: tombstones que identifican expresamente su sustituto; no son instrucciones ejecutables.
- `docs/WIX-PREVIEW-AUTHENTICATED-RUNNER.md` y `docs/WIX-RUNTIME-E2E-RUNBOOK.md`: avisos de retirada que redirigen a evidencia archivada. No restaurar su procedimiento antiguo.
- `docs/DEPLOYMENT-PENDING-CHECKLIST.md` y `docs/MVP-DEPLOYMENT-MASTER-PLAN.md`: marcados supersedidos/retirados. Sus checklists y secuencias no deben ejecutarse.
- `ESPECIFICACIÓN TÉCNICA TPV.md` y `docs/PLAN PROMPTS CHKLST.md`: marcados como históricos y enlazan contratos vigentes o archivos conservados.
- `REALITY.md` y `FAILURES.md`: snapshots con avisos explícitos de fecha y remisión a STATE-NOW.
- `AI-HISTORY.md`, ADR, auditorías fechadas, documentación legal y archivos `archive/`: se conservan como evidencia; no se usan como estado vivo.

Estos archivos no se borraron porque ya funcionan como tombstones/compatibilidad o contienen evidencia. Borrarlos sin un barrido exhaustivo de enlaces, consumidores y valor probatorio aumentaría el riesgo de referencias rotas y pérdida de trazabilidad. No hay motivo para borrar un archivo solo por antigüedad.

## 5. Reglas para la siguiente limpieza

1. El estado operativo solo se escribe en STATE-NOW; no añadir snapshots al final.
2. El handoff contiene el punto de reentrada, no un duplicado de estado.
3. AI-HISTORY es cronología append-only.
4. Auditorías y ADR conservan hechos, hipótesis, decisiones y evidencia con fecha/SHA.
5. Un documento retirado debe tener banner visible, sustituto y enlace; después puede moverse a archive si no quedan referencias activas.
6. Antes de borrar, buscar referencias entrantes en todo el repo, comprobar que no sea contrato/ADR/evidencia/legal y validar enlaces tras el cambio.
7. No convertir documentación histórica en fuente de permisos, estado de tenant, configuración de pagos, disponibilidad ni release.

## 6. Validación y límites

- Cambios solo documentales; no se modificó código funcional ni configuración Wix/tenant.
- Se preservó el STATE-NOW anterior íntegro en archivo antes de sustituirlo; la copia termina exactamente con el contenido original.
- Se conservaron en STATE-NOW los literales contractuales que requiere `wix.published-site.workflow.contract.test.mjs`: baseline funcional histórica `b4c6b495c49b4bcf462686b06608d0c91e8d7220`, topología física `MovimientosCaja` y veredicto `Release comercial permanece **NO-GO**. La baseline está etiquetada como histórica, no como HEAD actual.
- Primer CI de PR #2218 falló en el validador de gobierno por falta de los encabezados exactos `Último SHA`, `Trabajo realizado`, `Evidencias`, `Tareas pendientes`, `Restricciones` en CHAT-HANDOFF y por no registrar un SHA main de 40 caracteres en STATE-NOW. Esta revisión corrige ambas causas; ejecutar CI otra vez sobre el head final.
- Se documentó el cambio PR #2223: gate global retirado y cron programado; no se ejecutó Wix Runtime, E2E, CMS, pagos, SharePoint/Graph, jobs ni publicación.
