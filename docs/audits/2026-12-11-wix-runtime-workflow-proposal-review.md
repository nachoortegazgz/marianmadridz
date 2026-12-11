# Revisión del workflow propuesto — Wix Runtime online

**Fecha:** 2026-12-11 · **Resultado:** no incorporar el YAML propuesto originalmente.

## Hallazgos

1. **Inyección de comandos en el guard.** Interpolar `github.event.inputs.confirmacion` dentro de un script Bash permite que el input forme parte del código shell. Los inputs deben pasarse por `env:` y leerse como variables entrecomilladas.
2. **Credenciales no alineadas.** El YAML propuesto usaba `WIX_API_KEY` y `WIX_SITE_ID`; el proyecto utiliza `CLI_API_KEY` en su integración CLI. No se debe asumir que los nombres o permisos existen sin verificarlos.
3. **Preview/PTY incompatible.** El flujo propuesto invocaba `wix-preview-pty.py`, incluido el modo completo. El repositorio retiró ese flujo por fallos interactivos; no reintroducirlo como gate/fallback.
4. **La prohibición de escrituras era informativa.** Un `echo` final no instala una barrera técnica que impida mutaciones en pasos anteriores o futuros. El nombre «solo lectura» no sustituye un contrato comprobable.
5. **No ejecutaba pruebas funcionales TPV.** `wix whoami` y la consulta de estado/Preview no prueban reservas duales, sesiones de caja, ventas, refunds, cierres Z, CMS read-back ni WebMethods Velo.
6. **Dependencias mal descritas.** `npm ci` instala dependencias de desarrollo por defecto; no equivale a una instalación «solo producción» y lint/tests pueden necesitarlas.

## Decisión

- No se creó el workflow propuesto.
- Se conserva el smoke público LIVE anónimo/read-only y el runner autenticado separado para Wix Editor Preview/Sandbox.
- La vista compartible `wix preview` no sustituye al Editor Preview/Sandbox y usa HTTP Functions LIVE.
- Los workflows vigentes fijan el destino y el modo de lectura; no habilitan escrituras ni publican Wix.

## Alcance no acreditado

No se ejecutó el workflow propuesto ni se publicó/sincronizó código Wix. La revisión es de código/configuración, no una prueba Runtime.
