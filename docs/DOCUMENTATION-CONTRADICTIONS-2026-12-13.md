> **SNAPSHOT HISTÓRICO — 2026-12-13.** Este registro no incluye las decisiones y evidencias del 2026-12-22. Para la arquitectura externa vigente consultar el contrato Wix→SharePoint y el addendum de auditoría en STATE-NOW; no ejecutar las recomendaciones RAW/PA antiguas sin reconciliación.

# Registro de contradicciones documentales — 2026-12-13

> **Corte histórico:** registro de contradicciones elaborado contra el SHA base indicado. Revalidar cada punto contra main antes de usarlo como instrucción; las decisiones y el estado actual prevalecen sobre este registro.


**Base de comparación:** `main` `2493206648305e69bdc20925584af006264f3ce8`.  
**Edición aplicada en esta rama:** `docs/archive/2026-12/WIX-RUNTIME-E2E-RUNBOOK-RETIRED-2026-12-07.md`.

## C-01 — Runbook Wix Runtime retirado con frase residual de vigencia

**Evidencia anterior, mismo documento:**

- `docs/archive/2026-12/WIX-RUNTIME-E2E-RUNBOOK-RETIRED-2026-12-07.md:5`: “RETIRADO PARA LA FASE ACTUAL — NO EJECUTAR” y “Se conserva únicamente como referencia histórica”.
- Mismo archivo, línea 8: “El procedimiento técnico restante del runbook sigue vigente en lo que no contradiga este addendum”.

**Resolución:** la instrucción explícita de retirada y no ejecución prevalece sobre la frase residual que podía interpretarse como autorización parcial. Se sustituyó la línea 8 por: “Este addendum conserva el contexto de la retirada y los resultados históricos. Todo el procedimiento operativo de Wix CLI Preview, autenticación y Playwright queda retirado para la fase actual; no debe ejecutarse ni restaurarse. El contenido restante se conserva exclusivamente como evidencia histórica.”

**Estado:** corregido en esta rama; conservar evidencia histórica sin presentar el procedimiento como operativo.

## C-02 — Sitio QA externo y biblioteca Documents

No se confirma contradicción en los documentos activos inspeccionados:

- `docs/operations/SHAREPOINT-RAW-QA-PROVISIONING.md:5`: el registro se declara revocado y deja de ser runbook.
- Mismo archivo, línea 8: sitio QA externo y biblioteca `Documents` no pertenecen al destino autorizado.
- Mismo archivo, línea 10: destino único declarado `MarianMadridCumplimiento / MarianMadrid_RegistroFiscal`.
- `docs/audits/2026-12-13-RAW-PAUSE-STATE.md:52`: `Documents` y el sitio QA externo quedan fuera del proyecto.
- `docs/architecture/RAW-SOURCE-ACCESS-MATRIX.md:5`: sitio/biblioteca únicos declarados.

**Resolución:** ninguna edición necesaria en estos documentos por esta sospecha. La afirmación de revocación se mantiene como declaración documental; este hilo no accedió a M365 ni verificó permisos o recursos físicos.

## C-03 — Distinguir Wix CLI Preview retirado de Wix Editor Preview activo

**Evidencia documental y de configuración:**

- `docs/WIX-PREVIEW-AUTHENTICATED-RUNNER.md:1-5` y `docs/WIX-RUNTIME-E2E-RUNBOOK.md:1-5` son tombstones del procedimiento Wix CLI Preview retirado el 2026-12-07.
- `.github/workflows/wix-preview-sandbox-tpv.yml:1,5` define un workflow distinto, denominado Wix Preview Sandbox — authenticated TPV read-only, con `workflow_dispatch`.
- `.github/workflows/wix-booking-preview-authenticated-readonly-runtime.yml:1,5` y `.github/workflows/wix-booking-preview-readonly-runtime.yml:1,5` definen workflows separados de Wix Editor Preview para disponibilidad read-only, también manuales.
- `.github/workflows/wix-published-site-runtime.yml:1,5` define el smoke del sitio publicado.
- `docs/QA-TESTING-POLICY.md:20-30` distingue smoke público LIVE de Wix Editor Preview TPV autenticado read-only y enlaza el workflow.
- La API de GitHub devolvió `state=active` para los cuatro workflows consultados el 2026-12-13. Esto acredita que están habilitados en GitHub, no que se hayan ejecutado con éxito.
- `docs/PLAYWRIGHT-GENERIC-AUTH.md:1-5` describe además una utilidad genérica opcional; no es el runner Wix.

**Resolución aplicada:** se ajustaron los tombstones activos y sus copias archivadas para limitar la retirada al runner Wix CLI Preview descrito por esos documentos y remitir los workflows separados de Wix Editor Preview a `QA-TESTING-POLICY.md`. Se corrigió también la frase histórica que decía que el workflow retirado seguía implementado sin calificar el tiempo. No se modificaron workflows ni scripts.

**Estado:** distinción documental corregida; ejecución Runtime de los workflows no verificada en este hilo.

## Sospechas no elevadas a contradicción

No se registran como contradicción el esquema lógico de ocho raíces frente a seis raíces físicas enumeradas: los documentos consultados distinguen expresamente diseño lógico de existencia física. Tampoco se declara contradicción de conteos CMS ni métricas vivas de ramas/tags/releases sin cotejar cada afirmación con código, API o evidencia fechada del recurso.

## Límite

La revisión anterior es selectiva y no representa una comparación línea por línea de los 374 documentos. Los hechos de estado, CI, código y permisos permanecen bajo sus hilos propietarios.
