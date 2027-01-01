# Cierre técnico — 2027-01-01

## Alcance

Corte de cierre del repositorio `nachoortegazgz/marianmadridz` para preparar la aceptación final en Wix Runtime. Este documento registra únicamente comprobaciones reproducibles; no declara un Runtime E2E completado.

## Diagnóstico TPV Wix Preview

La PR #2370 incorpora la clasificación explícita `WIX_PREVIEW_AUTH_REQUIRED` cuando el contenedor Editor Preview redirige a `users.wix.com/signin`. El diagnóstico persistido usa `WIX_SIGNIN_REDIRECT` y reduce las URLs a origen y ruta, sin query strings, cookies ni tokens.

La primera ejecución de Backend offline quality gates detectó un error de sintaxis en el matcher de `/signin`. Se corrigió en el commit `740b9bee99961ee51b6a6c3bae30b61ae06b9e25`; la nueva ejecución debe terminar en verde antes de fusionar.

## Barrido de limpieza

- No se detectaron referencias `FIXME` en `src/` ni `tests/`.
- Los `console.log` encontrados pertenecen al logger de nivel DEBUG y al runner de suites; son salidas operativas intencionales.
- Las menciones `TEMPORARY` detectadas están en contratos y pruebas que verifican comportamiento temporal; no se eliminaron sin evidencia de obsolescencia.
- Las marcas `TODO` restantes requieren evaluación funcional específica y no se modificaron como limpieza cosmética.
- No se aplicaron cambios de configuración, secretos, permisos, AEAT, SharePoint ni datos Wix.

## Evidencia y límites

Las validaciones offline y los guards de plataforma no sustituyen la ejecución autenticada en Wix Preview/Runtime. La aceptación Runtime requiere ejecutar el workflow correspondiente con sesión de operador vigente y revisar sus artefactos. No se afirma que haya ocurrido una escritura CMS ni una transacción real en este cierre.

El workflow Documentation quality se ejecuta cuando hay cambios Markdown; Backend offline quality gates y Wix platform guards validan código y plataforma según sus disparadores configurados.

## Cierre de PR duplicada

La PR #2371 contenía únicamente los tres archivos de diagnóstico ya integrados por #2370. Se compararon los blobs contra `main` y eran idénticos; su cierre no introdujo diferencias de árbol respecto al commit anterior. Se conserva el registro para explicar la secuencia de commits y el cierre final de PRs.
