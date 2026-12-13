# Capacidades y límites verificables del agente

**Ámbito:** herramientas y skills disponibles en la sesión que realizó esta revisión, 2026-12-13. No garantiza disponibilidad futura ni concede permisos externos.

## Capacidades disponibles

| Capacidad | Herramienta comprobable | Puede hacer | Límite |
|---|---|---|---|
| GitHub | Conector GitHub: `fetch_file`, `create_branch`, `update_file`, `create_file`, `fetch_commit`, `compare_commits` | Leer archivos; crear ramas, commits de contenido y PR; revisar diffs y metadatos | No equivale a ejecutar comandos en checkout local ni a verificar Wix Runtime |
| CI | `fetch_commit_workflow_runs`, `fetch_workflow_run_jobs`, `fetch_workflow_job_steps`, `fetch_workflow_job_logs` | Leer runs, jobs, pasos y logs | No ejecuta workflows |
| Skills | `skills__list`, `skills__read` | Consultar skills e instrucciones instaladas | No concede permisos de proveedor |
| Wix | Skills y herramientas Wix disponibles | Consultar/operar Wix cuando el alcance lo autorice | Prohibido en este hilo acceder a tenant, Runtime o CMS |
| Código | Skill `code` | Redactar, revisar y razonar sobre código | No se declara ejecución local de Node/npm/shell en este hilo |
| Plugins | Skill `plugin-management` | Descubrir y gestionar plugins cuando esté autorizado | No equivale a conexión o permiso concedido |
| Web pública | Búsqueda web | Consultar fuentes públicas | No accede a documentación privada ni tenants |

## Skills instaladas observadas

- `wix`: incluye `wix-app`, `wix-design-system`, `wix-docs`, `wix-headless-kit`, `wix-headless-templates`, `wix-manage`, `wix-readme` y `wix-studio-two`.
- `code`: redacción, revisión y corrección de código.
- `plugin-management`: descubrimiento y gestión de plugins.

No se observan skills denominadas Base44 o Render en el catálogo de esta sesión. No se declara acceso a Render, Microsoft 365/Graph/SharePoint, Power Automate ni AEAT.

## Límites de esta sesión

- [NOT RUN] Shell, Node.js, npm y checker local.
- [NOT RUN] Wix Runtime, CMS, tenant M365, SharePoint, Power Automate, Render y AEAT.
- [V] Se consultaron metadatos y resultados publicados de GitHub Actions mediante el conector GitHub.
- Una herramienta disponible o un archivo leído no demuestra que una integración esté configurada, ejecutada o verificada en el proveedor.

## Procedencia

- **[V]** inspeccionado directamente en el catálogo de herramientas o archivo del SHA indicado.
- **[R]** comunicado por otro hilo/documento, no revalidado.
- **[S]** hipótesis.
- **[NOT RUN]** no ejecutado.