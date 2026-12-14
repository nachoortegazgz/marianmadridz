# Auditoría de dependencias npm — 2026-12-14

## Evidencia

- Commit auditado: `69079069f14e2570aa805e0ca9e6739f63eef1e7` (main).
- GitHub Actions: Backend offline quality gates run **8239 SUCCESS**.
- Paso `npm audit`: SUCCESS; artifact `npm-dependency-audit`, ID `16708587308`.
- Resumen extraído del artefacto `npm-audit-summary.json`:

| Severidad | Hallazgos |
|---|---:|
| Info | 0 |
| Low | 0 |
| Moderate | 13 |
| High | 0 |
| Critical | 0 |
| **Total** | **13** |

La auditoría se ejecutó correctamente. El workflow solo falla por advisories high/critical, por lo que SUCCESS no significa ausencia total de vulnerabilidades.

## Dependencias afectadas

Dependencias directas identificadas en el árbol:

- `@wix/eslint-plugin-cli@1.0.2` (devDependency).
- `eslint@8.25.0` (devDependency; versión fuera de soporte).
- `@wix/essentials@1.0.15` (dependency de runtime).

Dependencias transitivas señaladas por npm audit incluyen `@wix/form-public`, `@wix/forms`, `@wix/headless-bookings`, `@wix/headless-components`, `@wix/headless-forms`, `file-entry-cache`, `flat-cache`, `glob@7.2.3`, `i18next@25.10.10` y `rimraf@3.0.2`.

Advisories identificadas explícitamente en el JSON:

- `glob`: GHSA-c6wh-w8c3-cv3g — patrón `ignore` absoluto puede omitirse cuando `root/cwd` contiene llaves. Severidad moderate.
- `i18next`: GHSA-6jcc-5g8w-32mx — `deepExtend` puede recursar sobre built-ins heredados y permitir corrupción de objetos compartidos (DoS). Severidad moderate; rango afectado <26.3.4.

## Evaluación y decisión

1. **No hay hallazgos high ni critical** en el árbol auditado.
2. Los 13 hallazgos son moderate. Parte del árbol afecta tooling de desarrollo (ESLint 8, glob/rimraf y cachés); `i18next` llega por `@wix/essentials` y dependencias Wix, por lo que no se clasifica todo el conjunto como exclusivamente dev.
3. npm ofrece fixes para varios nodos, pero el fix de ESLint propone `eslint@10.17.0` (major frente a 8.25.0) y otras recomendaciones alteran versiones mayores de paquetes Wix. No se aplicó `npm audit fix` ni overrides masivos porque podrían romper el CLI Wix, la configuración ESLint o compatibilidad de SDK.
4. Próxima corrección recomendada: rama separada para actualizar primero el toolchain ESLint/Wix CLI con matriz de compatibilidad y CI completa; después resolver `i18next` mediante una versión Wix SDK soportada, sin override arbitrario. Repetir npm audit y comparar el árbol.
5. Esta deuda no invalida los tests ni la fusión de la capa RAW, pero permanece como riesgo moderado de dependencias. No se declara "audit limpio".

## Integridad del artefacto

- Artifact ID: `16708587308`
- SHA-256 del ZIP publicado por GitHub: `241a91a8bcec737a9aa7aef6ed1fb7f75c12f5475cb26a89e02804f308a0a70b`
- El ZIP contiene `npm-audit.json` y `npm-audit-summary.json`.
