# Auditoría y reconciliación de documentación obsoleta — 2026-12-29

**Repositorio:** `nachoortegazgz/marianmadridz`  
**Base inspeccionada:** `main@1cbbe60ce752a3d83c0f7c1974c05514a9986e44`  
**Alcance:** documentación operativa, gobierno IA, estado, continuidad, canon y navegación.  
**Fuera de alcance:** código funcional, Wix Runtime/tenant, CMS, reservas, TPV, AEAT, SharePoint, permisos y publicación.

## 1. Resultado

Se detectaron 550 archivos Markdown/texto en el árbol, incluyendo componentes HTML exportados, contratos, runbooks, auditorías y archivos históricos. La cantidad no justifica una purga masiva: una parte importante es evidencia o compatibilidad. El riesgo real estaba en documentos activos que mezclaban instrucciones vigentes con snapshots incompatibles.

Se consolidó el conjunto de entrada y gobierno para que cada tipo de información tenga una única autoridad. No se borraron auditorías, ADR, contratos legales ni evidencia histórica.

## 2. Cambios realizados

| Archivo | Hallazgo | Acción |
|---|---|---|
| `docs/STATE-NOW.md` | 275 KB; acumulaba múltiples cortes con SHA, PR, estado Wix, jobs y decisiones contradictorias. Algunos bloques antiguos se presentaban como “vigentes”. | Sustituido por un estado único de 6,5 KB basado en main y checks revalidados. |
| `docs/archive/STATE-NOW-HISTORY-2026-12-29.md` | Era necesario conservar el detalle histórico retirado del estado activo. | Copia íntegra del archivo anterior, con aviso explícito NO OPERATIVO. |
| `docs/AI-CONTEXT.md` | Baseline y lista de PR mezclados con información anterior; repetía reglas. | Reducido a entrada compacta, estado actual y enlaces canónicos. |
| `docs/CHAT-HANDOFF.md` | Head, checks, PR y siguientes pasos desactualizables. | Reescrito como punto de reentrada verificado en el corte. |
| `docs/PROJECT-CANON.md` | Conservaba estado Wix Draft/HTTP 404 del 24-12 en un párrafo de arquitectura, pese a lectura posterior Published. | Eliminadas afirmaciones volátiles; remisión del estado al STATE-NOW. |
| `docs/PROJECT-DIRECTIVES.md` | Mezclaba decisiones actuales con directrices antiguas y duplicadas. | Consolidado en autoridad, decisiones, desarrollo/QA, efectos reales e invariantes. |
| `docs/AI-OPERATING-CONTRACT.md` | No explicitaba el permiso de mutación sintética en entornos aislados incorporado en #2211. | Revisado a 29-12 y alineado con development-first. |
| `docs/AGENT-EXECUTION-ALGORITHM.md` | La regla general de efectos destructivos podía interpretarse como prohibición de borrar/modificar fixtures en QA aislado. | Diferencia explícita entre mutaciones sintéticas aisladas y datos compartidos/efectos reales. |

## 3. Baseline revalidado

- `main`: `1cbbe60ce752a3d83c0f7c1974c05514a9986e44`.
- PR #2211 integrada en `d2245b9b9e305c946e9818a233304cff414f4db1`.
- CI main: Backend quality gates SUCCESS (run `52483524166`); Markdown local links SUCCESS (run `52483524179`).
- PR #2176 sigue abierta. Head `acbc70593b5b685b86483206b084a1a966d35689`; Backend quality gates FAILURE (run `52483452690`); platform-guards SUCCESS (run `52483452860`). Su situación y el fallo quedan reflejados en STATE-NOW; no fusionar desde un snapshot anterior.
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
- Se preservó el antiguo STATE-NOW íntegro en archivo antes de sustituirlo.
- La validación Markdown local links y los checks de calidad deben ejecutarse sobre el SHA final de esta PR.
- No se ejecutó Wix Runtime, E2E, CMS, pagos, SharePoint/Graph, jobs ni publicación.
