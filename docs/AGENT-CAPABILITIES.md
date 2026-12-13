# Registro de capacidades y límites del agente

**Verificación:** catálogo de herramientas disponible en esta sesión, 2026-12-13. Este registro describe capacidades de la sesión, no garantías de acceso permanente.

| Capacidad | Herramienta verificable | Puede hacer | No acredita / límite |
|---|---|---|---|
| Leer archivos GitHub | Conector GitHub: `fetch_file`, `fetch` | Leer contenido y árbol de repositorios accesibles | No ejecuta comandos locales ni runtime |
| Escribir documentación GitHub | Conector GitHub: `create_branch`, `create_blob`, `create_tree`, `create_commit`, `update_file`, `create_pull_request` | Crear rama, commit y PR en rutas autorizadas | No fusionar en este hilo; no prueba que CI/Runtime pase |
| Consultar PR y commits | Conector GitHub: `search_prs`, `fetch_commit`, `compare_commits` | Leer metadatos, diffs disponibles y estado publicado | Un resumen de PR no sustituye leer archivos ni workflow |
| Consultar skills instaladas | `skills__list`, `skills__read` | Leer skills y documentación empaquetada | No instala herramientas ni concede permisos externos |
| Buscar documentación web | Búsqueda web | Consultar documentación pública actual | No accede a documentación privada ni a tenant |
| Ejecutar código local de análisis | No disponible mediante el conector GitHub | No declarado | No se afirma ejecución de Node, shell, link-checker o tests del repo |
| Wix Editor/Runtime, CMS y apps | No disponible en el perímetro de este hilo | Ninguna acción | Prohibido en este hilo |
| Microsoft 365, Graph, SharePoint y Power Automate | No disponible en el perímetro de este hilo | Ninguna acción | Prohibido en este hilo |
| AEAT / TEST_EXTERNAL | No disponible en el perímetro de este hilo | Ninguna acción | Prohibido en este hilo |
| CI GitHub | Lectura de runs mediante API GitHub si se consulta | Leer resultados ya publicados | No se ejecuta CI desde este registro |

## Estado de skills instaladas

Las skills instaladas enumeradas en el entorno incluyen desarrollo Base44, Render, código y gestión de plugins. No son herramientas de edición del repositorio Marian Madrid ni amplían el perímetro autorizado. No se declaran como skills Wix/Velo ni como acceso a tenant.

## Regla de etiquetado

- **[V]** leído directamente en el recurso identificado.
- **[R]** comunicado por otro hilo o documento, no revalidado.
- **[S]** hipótesis.
- **[NOT RUN]** no ejecutado en esta sesión.

La disponibilidad de una herramienta no equivale a una ejecución ni a un permiso en el proveedor.