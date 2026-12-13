# Capacidades y límites verificables del agente

**Ámbito:** herramientas y skills disponibles en la sesión que realizó esta revisión, 2026-12-13. Este registro no garantiza disponibilidad futura ni concede permisos sobre sistemas externos.

## Capacidades disponibles

| Capacidad | Herramienta comprobable | Puede hacer | Límite |
|---|---|---|---|
| Leer y modificar archivos del repositorio | Conector GitHub: `fetch_file`, `create_branch`, `update_file`, `create_file`, `fetch_commit`, `compare_commits` | Leer archivos; crear ramas, commits de contenido y PR; revisar diffs y metadatos | No equivale a ejecutar comandos en un checkout local ni a verificar Wix Runtime |
| Consultar CI | Conector GitHub: `fetch_commit_workflow_runs`, `fetch_workflow_run_jobs`, `fetch_workflow_job_steps`, `fetch_workflow_job_logs` | Leer runs, jobs, pasos y logs disponibles | No ejecuta workflows ni sustituye la lectura de la salida |
| Consultar skills | `skills__list`, `skills__read` | Consultar las skills instaladas y sus instrucciones | No otorga permisos de proveedor ni acredita ejecución |
| Desarrollo Wix | Skills Wix y herramientas Wix disponibles en el entorno | Consultar y realizar acciones Wix si el alcance y la autorización lo permiten | **Prohibido en este hilo** acceder a tenant, Runtime o CMS |
| Desarrollo de código | Skill `code` | Redactar, revisar y razonar sobre código | No se declara ejecución local de Node, npm, shell ni tests del repositorio en este hilo |
| Gestión de plugins | Skill `plugin-management` | Descubrir y gestionar plugins cuando esté autorizado | No equivale a conexión o permiso concedido |
| Investigación pública | Búsqueda web | Consultar fuentes públicas | No accede a documentación privada ni a tenants |

## Skills instaladas observadas

- `wix`: documentación y flujos de Wix; incluye skills `wix-app`, `wix-design-system`, `wix-docs`, `wix-headless-kit`, `wix-headless-templates`, `wix-manage`, `wix-readme` y `wix-studio-two`.
- `code`: redacción, revisión y corrección de código.
- `plugin-management`: descubrimiento y gestión de plugins.

No se observan skills instaladas denominadas Base44 o Render en el catálogo de esta sesión. No se declara acceso a Render, Microsoft 365/Graph/SharePoint, Power Automate ni AEAT.

## Límites de ejecución de esta sesión

- No se ejecutó shell, Node.js, npm ni el checker local del repositorio.
- No se accedió a Wix Runtime, CMS, tenant M365, SharePoint, Power Automate, Render ni AEAT.
- Sí se consultaron metadatos y resultados publicados de GitHub Actions mediante el conector GitHub.
- Un archivo leído o una herramienta disponible no demuestra que una integración esté configurada, ejecutada o verificada en el proveedor.

## Procedencia

- **[V]** inspeccionado directamente en el catálogo de herramientas o en un archivo del SHA indicado.
- **[R]** comunicado por otro hilo o documento, no revalidado.
- **[S]** hipótesis.
- **[NOT RUN]** no ejecutado en esta sesión.
