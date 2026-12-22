# Auditoría de limpieza y reconciliación QA — 2026-12-23

## Resultado

Se ha actualizado el estado canónico y se ha retirado una ejecución duplicada de lint en CI. No se han eliminado módulos de negocio, guards, hooks, ledgers ni registros Wix: la inspección disponible no demuestra que sean código/datos muertos y varios mantienen contratos activos de integridad económica, fiscal o autorización.

## Baseline y autoridad

- Base inspeccionada: `main` en `377b98068e953a5c819a209fc16d02a8817bb1e9`.
- Trabajo en rama aislada: `docs/wix-safe-qa-battery-reconciliation-20261223`.
- PR de entrega: #1622 (actualizar head y checks tras los cambios de esta revisión).
- El snapshot anterior de estado se conserva en [archive/STATE-NOW-2026-12-23-pre-reconciliation](../archive/STATE-NOW-2026-12-23-pre-reconciliation.md).

## Cambios implementados

1. **STATE-NOW:** sustituida la página extensa y mezclada con evidencia histórica por un estado operativo conciso. Se conserva el snapshot anterior íntegro en archivo histórico. El estado vigente separa CI/offline, Preview Runtime, E2E con escritura, observaciones del tenant y gates de release.
2. **CI lint redundante:** `.github/workflows/backend-offline-quality.yml` ejecutaba `npm run lint` y acto seguido `npx eslint .`. El script `lint` de `package.json` ya es `eslint .`; el segundo paso era la misma ejecución, sin resultado independiente ni uso en el resumen. Se elimina solo el paso duplicado; se conserva el paso `Run ESLint` y su salida `steps.eslint.outcome`.
3. **Índice e historial:** añadida esta auditoría al índice y una entrada fechada al diario técnico.
4. **Pruebas offline:** se conserva el harness Wix mock existente. El run #51198505271 acreditó Layer 1 (57 suites/738 tests), Layer 2 (43/379) y suite completa (184/1.490), cero fallos, más SDK checks y ESLint. Ese run se ejecutó sobre el SHA de la PR #1621, no sobre el SHA actual de main ni sobre este nuevo diff; no se atribuye como prueba de los cambios presentes.

## Limpieza deliberadamente no ejecutada

- No se borraron archivos de `src/backend`, frontend, workflows de Runtime, contratos ni tests por nombre, fecha o ausencia de import directo.
- No se retiraron guards de TPV, hooks CMS, locks, idempotencia, ledger append-only, compensaciones, ni aislamiento AEAT.
- No se modificaron los nueve registros CMS sintéticos no conformes. La clasificación QA no autoriza por sí sola el borrado.
- No se alteraron automatizaciones Wix, pagos, reservas, caja, permisos, secretos, publicación ni SharePoint.
- No se cambió `main` directamente.

## Evidencia y límites

- La redundancia de lint se comprobó en el workflow: ambos comandos se ejecutaban en secuencia; el package script `lint` resuelve a `eslint .`; el summary usa únicamente `steps.eslint.outcome`.
- CI final del diff en SHA `b05a13ed87cc562bbaacb05aee58708e5dae9df8`: Backend offline run [#51199677057](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51199677057) SUCCESS (Layer 1 57/738, Layer 2 43/379, suite completa 184/1.490; 0 fallos; P0, SDK checks y ESLint SUCCESS). Documentation quality run [#51199676752](https://github.com/nachoortegazgz/marianmadridz/actions/runs/51199676752) SUCCESS.
- La primera ejecución del nuevo diff falló en Layer 2 porque STATE-NOW no conservaba tres invariantes documentales exigidos por `wix.published-site.workflow.contract.test.mjs`: baseline funcional verificado, topología física `MovimientosCaja` y NO-GO. Se restauraron como referencias explícitas y la ejecución posterior pasó. No se debilitó ni omitió el test.
- No se pudo ejecutar localmente `npm ci`, lint ni tests en este entorno; la validación del diff procede de CI remoto sobre el SHA indicado.
- Wix Preview Runtime y E2E con escritura continúan NOT RUN/BLOCKED según [STATE-NOW](../STATE-NOW.md).

## Pendientes técnicos priorizados

1. Resolver autorización TPV por roles nativos sin módulo legacy ni claims de frontend (#1616).
2. Ejecutar Preview read-only autenticado; validar sesión y conservar informe anonimizado.
3. Diseñar y aprobar el tratamiento de los nueve registros sintéticos no conformes (#1403/#416).
4. Resolver aislamiento real de Wix App collections y efectos de automatizaciones antes de E2E con escritura (#520/#471).
5. Continuar pruebas F1/F2 y caja solo en entorno de checkout Bookings no productivo soportado (#1204/#1210/#1212/#525).

**Decisión:** limpieza parcial segura implementada; no existe evidencia suficiente para eliminar más código sin riesgo de retirar lógica activa. RELEASE permanece NO-GO.
