# Estado operativo vigente — Marian Madrid

**Corte:** 2026-12-11. **Main verificado antes de esta actualización:** `0a0c52e6ae70e6e1ec215339ffcfbfab15758385`. **Release:** **NO-GO**.

Este documento es el resumen operativo. La evidencia histórica conserva su fecha; no equivale a una lectura actual de Wix, CMS, SharePoint o Runtime.

## Autoridad y límites

- GitHub `main` es SSOT del código versionado; un merge no acredita despliegue Wix.
- Wix publicado/LIVE y Wix Editor Preview/Sandbox conviven según la configuración confirmada por el propietario. Preview usa la URL QA exacta `https://www.marianmadrid.es/tpv?rc=test-site`; no confundirla con LIVE.
- Wix Apps gobiernan sus dominios nativos; CMS gobierna entidades y proyecciones propias. SharePoint conserva evidencias/exportaciones, no corrige operaciones.
- MVP operativo y fiscalidad son alcances separados. Veri*Factu permanece fuera de este ciclo operativo.

## Código y CI

Main `0a0c52e6ae70e6e1ec215339ffcfbfab15758385` incorpora las PR #1102, #1103, #1105, #1106, #1111 y #1112, además de las fusiones previas #1107 y #1108.

**CI del SHA anterior a esta actualización:**
- Backend quality gates: SUCCESS — run [48825232226](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48825232226).
- Gitleaks full-history scan: SUCCESS — run [48825232128](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48825232128).

La PR #1113 traslada a la línea actual la protección de reservas duales de #1099: lookup de catálogo obligatorio, gap F1 validado y ausencia de fallback silencioso a cero. Está pendiente de CI/merge; no forma parte del SHA main anterior.

## Wix Runtime y pruebas

- [Verificado en código] Existe el workflow manual `.github/workflows/wix-preview-sandbox-tpv.yml`: destino Preview explícito, URL exacta de TPV, storage state privado y modo `read-only`. No se dispara en PR.
- [No comprobado] No se ha ejecutado ese workflow contra Wix Preview en esta consolidación. La existencia del workflow no acredita autenticación, bridge, capabilities, persistencia ni read-back.
- [No comprobado] No se ha ejecutado E2E autenticado contra LIVE ni se ha modificado Wix, CMS, SharePoint o pasarela.
- El smoke público LIVE es anónimo/read-only. Las escrituras E2E quedan fuera del workflow Preview actual y requieren autorización y guardas externas verificadas.
- La identidad QA y sus credenciales permanecen en secretos privados; nunca en documentación ni artefactos versionados.

## Estado de PR

- Integradas: #1102, #1103, #1105, #1106, #1107, #1108, #1111 y #1112.
- #1113: corrección de gap dual trasladada a mainline en una PR nueva; CI pendiente.
- #1100: su cobertura de venta/reembolso se ha trasladado selectivamente a #1112; la PR antigua queda obsoleta.
- #1099: su corrección funcional se ha trasladado selectivamente a #1113; no reutilizar su documentación histórica.
- #1098: evidencia documental pendiente de reconciliar/cerrar como supersedida por este estado.
- #1101: smoke Runtime publicado read-only; requiere rebase y revisión independiente antes de integrar.
- #1104: propuesta de routing raw mensual; CI anterior falló. No fusionar hasta corregir y revalidar.
- #1093 y #1053: documentación/harnesses antiguos; revisar si aportan algo no cubierto y cerrar si están supersedidos.
- #1052 y #1072: fiscal/Veri*Factu; aparcadas. No integrar en el MVP operativo sin reabrir expresamente ese alcance.

## Evidencia Wix/M365 anterior

La auditoría documental de 2026-12-11 registró, entre otros, ausencia de configuración fiscal completa y de colecciones AEAT en CMS LIVE, writers de jornada deshabilitados y verificaciones SharePoint pendientes. Son observaciones fechadas de esa auditoría, no una lectura live realizada en este corte. Consultar los informes específicos antes de actuar.

## Gates para avanzar

1. Ejecutar y revisar CI de #1113; fusionar solo con ambos gates SUCCESS y diff final inspeccionado.
2. Ejecutar el workflow manual de Preview con storage state QA vigente; conservar run, SHA, informe anonimizado y read-back.
3. Resolver/revisar #1101 y #1104 de forma independiente, sin importar ramas históricas enteras.
4. Mantener fiscalidad, conectividad externa y efectos irreversibles bloqueados hasta su autorización y validación específica.
5. No declarar GO comercial sin Runtime, persistencia, conciliación, seguridad, fiscalidad y aceptación operativa acreditadas.

## Convención de certeza

- `[Verificado en código]`: contenido del repositorio en SHA identificado.
- `[Ejecutado en CI/offline]`: run y SHA concretos.
- `[Ejecutado en Wix Runtime]`: ejecución real con request/response y read-back.
- `[No comprobado]`: no existe evidencia suficiente.

Leer [AI-CONTEXT](AI-CONTEXT.md), [QA-TESTING-POLICY](QA-TESTING-POLICY.md) y [RUNTIME-TEST-PLAN](../tests/runtime/RUNTIME-TEST-PLAN.md). Los históricos se consultan solo para trazabilidad.
