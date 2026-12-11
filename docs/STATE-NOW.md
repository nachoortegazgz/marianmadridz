# Estado operativo vigente — Marian Madrid

**Corte:** 2026-12-11. **Main en el último checkpoint de código:** `b91292448293e86973d46d768bdc19883e20d313` (merge de #1113). **Release:** **NO-GO**.

Este resumen consolida código, CI y documentación. La referencia SHA se debe refrescar desde GitHub antes de cada intervención; el SHA indicado es el checkpoint previo a esta actualización documental.

## Autoridad y límites

- GitHub `main` es SSOT del código versionado; un merge no acredita despliegue Wix.
- Wix publicado/LIVE y Wix Editor Preview/Sandbox conviven según la configuración confirmada por el propietario. Preview usa la URL QA exacta `https://www.marianmadrid.es/tpv?rc=test-site`.
- Wix Apps gobiernan sus dominios nativos; CMS gobierna entidades y proyecciones propias. SharePoint conserva evidencias/exportaciones, no corrige operaciones.
- MVP operativo y fiscalidad son alcances separados. Veri*Factu permanece fuera de este ciclo operativo.

## Código y CI

Main integra #1102, #1103, #1105, #1106, #1107, #1108, #1111, #1112 y #1113, además de las fusiones anteriores del MVP.

**PR #1113 — reservas duales F1/gap/F2**
- La consulta de `ServiciosCatalogo` debe devolver `SUCCESS` con datos; una configuración no disponible falla cerrada con error estructurado.
- `exposureDuration` de F1 se normaliza en minutos: cero es válido; ausente, vacío, no numérico o negativo se rechaza.
- El valor validado se reutiliza para calcular F2 y validar el gap; se elimina el fallback silencioso a cero.
- Pruebas cubren normalización y fallo cerrado por configuración ausente.

**CI de PR #1113:** Backend quality gates SUCCESS — [run 48827372704](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48827372704); Gitleaks SUCCESS — [run 48827372707](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48827372707).

**CI post-merge del checkpoint #1113:** Gitleaks SUCCESS — [run 48827659900](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48827659900); Backend quality gates estaba IN_PROGRESS en la última consulta — [run 48827659975](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48827659975). No declarar CI post-merge completo hasta que termine.

## Wix Runtime y pruebas

- [Verificado en código] Existe `.github/workflows/wix-preview-sandbox-tpv.yml`: disparo manual, destino Preview explícito, URL exacta de TPV, storage state privado y modo `read-only`.
- [No comprobado] El workflow no se ha ejecutado contra Wix Preview en esta consolidación. Su existencia no acredita autenticación, bridge, capabilities, persistencia ni read-back.
- [No comprobado] No se ha ejecutado E2E autenticado contra LIVE ni se ha modificado Wix, CMS, SharePoint o pasarela.
- El smoke público LIVE es anónimo/read-only. El workflow Preview no abre caja, registra ventas, cobra, reembolsa ni genera Ticket X/Z.
- Identidad QA y credenciales permanecen en secretos privados; nunca en documentación ni artefactos versionados.

## PRs y limpieza

**Integradas:** #1102, #1103, #1105, #1106, #1107, #1108, #1111, #1112 y #1113.

**Cerradas por sustitución:** #1098 (auditoría preservada en `docs/audits/2026-12-11-post-merge-runtime-followup.md`), #1099 (corrección trasladada a #1113), #1100 (pruebas trasladadas a #1112) y #1109 (duplicada de #1111).

**Pendientes:**
- #1101: smoke Runtime publicado read-only; necesita actualización/revisión independiente por conflictos. No fusionar a la fuerza.
- #1104: routing raw mensual; PR draft y CI anterior fallido. No fusionar hasta corregir y revalidar.
- #1093 y #1053: documentación/harnesses antiguos; revisar aportación única y cerrar si están supersedidos.
- #1052 y #1072: fiscal/Veri*Factu, aparcadas. No integrar en el MVP operativo sin reabrir expresamente ese alcance.

## Evidencia Wix/M365 anterior

La auditoría documental de 2026-12-11 registró observaciones sobre configuración fiscal, colecciones AEAT, writers de jornada y permisos/estructura SharePoint. Son evidencias fechadas, no una lectura live realizada en este corte. Consultar los informes específicos antes de actuar.

## Gates para avanzar

1. Confirmar CI post-merge del SHA #1113.
2. Ejecutar el workflow manual Preview con storage state QA vigente; conservar run, SHA, informe anonimizado y read-back.
3. Resolver/revisar #1101 y #1104 de forma independiente, sin importar ramas históricas enteras.
4. Mantener fiscalidad, conectividad externa y efectos irreversibles bloqueados hasta autorización y validación específica.
5. No declarar GO comercial sin Runtime, persistencia, conciliación, seguridad, fiscalidad y aceptación operativa acreditadas.

## Convención de certeza

- `[Verificado en código]`: archivos inspeccionados en SHA identificado.
- `[Ejecutado en CI/offline]`: run y SHA concretos.
- `[Ejecutado en Wix Runtime]`: ejecución real con request/response y read-back.
- `[No comprobado]`: evidencia insuficiente.

Leer [AI-CONTEXT](AI-CONTEXT.md), [QA-TESTING-POLICY](QA-TESTING-POLICY.md) y [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md). Los históricos se consultan solo para trazabilidad.
