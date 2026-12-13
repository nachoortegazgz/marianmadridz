# Auditoría de dependencias npm — 2026-12-13

**Fuente:** GitHub Actions, workflow `Backend offline quality gates — push — main`.
**Run:** [49105944073](https://github.com/nachoortegazgz/marianmadridz/actions/runs/49105944073)
**Commit auditado:** `2b8f273e9c4814278d5eb088c8bdf0ded6578460`.
**Artefacto:** `npm-dependency-audit` (npm-audit.json + npm-audit-summary.json).

## Resultado

| Severidad | Hallazgos |
|---|---:|
| Info | 0 |
| Low | 0 |
| Moderate | 13 |
| High | 0 |
| Critical | 0 |
| **Total** | **13** |

El árbol auditado contiene 455 dependencias (282 prod, 123 dev, 1 optional y 50 peer/peerOptional). Los 13 avisos moderados afectan a tres dependencias directas y diez transitivas.

## Paquetes afectados

- **Directos:** `@wix/eslint-plugin-cli`, `@wix/essentials`, `eslint`.
- **Transitivos:** `@wix/form-public`, `@wix/forms`, `@wix/headless-bookings`, `@wix/headless-components`, `@wix/headless-forms`, `file-entry-cache`, `flat-cache`, `glob`, `i18next`, `rimraf`.

## Decisión de remediación

No se ejecutó `npm audit fix` ni se actualizaron dependencias automáticamente:

1. La ruta de remediación de ESLint propone `eslint@10.17.0`, un salto major que requiere validar configuración, reglas y compatibilidad del workflow Node 24.
2. La ruta de `@wix/eslint-plugin-cli` también requiere cambio major; la regla Wix CLI problemática ya está desactivada porque el plugin falla al inicializarla. No reactivarla ni sustituirla sin verificar una versión compatible.
3. La ruta de `@wix/essentials` propuesta por npm es `0.1.25`, un cambio major/downgrade respecto al rango afectado y puede alterar APIs Wix usadas por backend.
4. Los avisos transitivos de `i18next`, `glob`, `rimraf`, `flat-cache` y `file-entry-cache` deben resolverse desde los paquetes padre y lockfile, no mediante overrides indiscriminados.

## Próxima acción técnica

- Inspeccionar versiones instaladas y árbol de dependencias por cada ruta vulnerable.
- Contrastar releases y peer dependencies oficiales de Wix para `@wix/essentials`, `@wix/eslint-plugin-cli` y paquetes headless.
- Probar una actualización controlada por grupo en rama aislada: primero toolchain ESLint, después dependencias Wix.
- Regenerar `package-lock.json`, ejecutar Layer 1/2, suite completa, SDK verifiers, ESLint y `npm audit`.
- No aceptar regresiones de imports Wix ni debilitar gates para obtener un audit limpio.

**Dictamen:** no hay avisos High/Critical en este corte; la deuda de dependencias sigue abierta con 13 Moderate. El workflow de push ejecutó la auditoría y subió el informe correctamente. No se modificaron paquetes ni lockfile.
