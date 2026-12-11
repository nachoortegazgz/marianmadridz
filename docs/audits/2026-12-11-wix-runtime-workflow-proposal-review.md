# Revisión del workflow propuesto — Wix Runtime online

**Fecha:** 2026-12-11 · **Resultado:** no incorporar el YAML propuesto tal cual.

## Hallazgos

1. **Inyección de comandos en el guard.** `github.event.inputs.confirmacion` se interpola directamente dentro del script Bash:
   ```bash
   if [ "${{ github.event.inputs.confirmacion }}" != "EJECUTAR" ]; then
   ```
   El valor del input forma parte del código shell antes de ejecutarlo. La confirmación debe pasarse mediante `env:` y leerse como variable entrecomillada; no interpolarse en el cuerpo del script.

2. **Credenciales no alineadas.** El YAML usa `WIX_API_KEY` y `WIX_SITE_ID`; el proyecto utiliza `CLI_API_KEY` en su integración CLI. No se ha comprobado que los dos secretos propuestos existan ni que `wix whoami` los consuma con esos nombres.

3. **Preview/PTY incompatible con la política vigente.** El workflow invoca `scripts/wix-preview-pty.py`, incluido el modo completo. El repositorio ya retiró ese flujo como requisito/fallback por sus fallos interactivos y no debe reintroducirse como verificación Runtime. Preview tampoco acredita qué SHA está publicado.

4. **La prohibición de escrituras es solo informativa.** El paso final imprime mensajes `echo`; no instala una barrera técnica que impida que un paso anterior o futuro realice mutaciones. El nombre `solo-lectura` no sustituye un contrato de no escritura comprobable.

5. **No ejecuta pruebas funcionales TPV.** `wix whoami` y el estado/Preview no prueban reservas duales, sesiones de caja, ventas, refunds, cierres Z, CMS read-back ni los WebMethods Velo. No debe presentarse como E2E.

6. **Dependencias.** `npm ci` instala también dependencias de desarrollo por defecto. El comentario "producción, sin dev innecesario" no describe el comportamiento real; lint y tests, además, pueden necesitar esas dependencias.

## Decisión aplicada

- No se creó `.github/workflows/wix-runtime-online.yml`.
- Se conserva `.github/workflows/wix-published-site-runtime.yml`, que ejecuta Playwright sobre el dominio público sin storage state autenticado ni acciones de escritura.
- Se corrigió el falso acoplamiento entre detección del widget y resultado global del smoke: `NOT_DETECTED` se informa por separado; un widget detectado y no preparado sigue fallando.
- Las consultas Wix API read-only se documentan aparte y no se confunden con ejecución de Velo ni con pruebas funcionales autenticadas.

## Alcance no acreditado

No se ha ejecutado Playwright público desde GitHub Actions en esta intervención, porque la integración disponible permite consultar ejecuciones, no disparar el `workflow_dispatch`. Tampoco se ha publicado ni sincronizado código a Wix.
