# Propiedad de rutas entre hilos

**Estado:** propuesta de coordinación documental · verificada contra el árbol `main` `2493206648305e69bdc20925584af006264f3ce8` el 2026-12-13.

| Ruta/patrón | Propietario | Permitido en este hilo |
|---|---|---|
| `README.md`, `AGENTE.md`, `ROL_IA.md` | Hilo de documentación | Sí |
| `docs/**/*.md` | Hilo de documentación | Sí, excepto campos de estado protegidos |
| `docs/STATE-NOW.md` | Hilo dueño del estado operativo | Solo formato y enlaces; no valores, SHA, resultados ni veredictos |
| `src/**`, `services/**`, `scripts/**`, `tests/**` | Hilos de código/QA | No |
| `.github/workflows/**`, `package.json`, `wix.config.json`, `wix.lock`, `render.yaml`, `.eslintrc.json` | Hilos de código/infraestructura | No |
| Tenant Wix, CMS, M365, SharePoint, Power Automate y AEAT | Hilos/operadores autorizados del tenant | No acceso ni cambios |
| PR, CI, hallazgos de código y matriz de permisos | Hilo propietario de cada evidencia | No alterar; enlazar o etiquetar como reportado |

## Reglas de coordinación

1. Antes de cada PR documental, volver a leer `main`, comparar la rama con el HEAD vigente y rebasar/reconstruir si cambió.
2. No editar `STATE-NOW.md` para corregir datos sustantivos; abrir incidencia al hilo dueño y conservar el dato como reportado/no verificado.
3. Los documentos históricos conservan su valor probatorio. Mover/renombrar solo tras revisar referencias entrantes y crear puntero de sucesión.
4. Si una ruta cae en dos dominios, prevalece el propietario explícito de la fila más específica.
5. No fusionar PR desde este hilo.

## Límite

Esta matriz coordina los tres hilos del proyecto; no concede acceso a código, tenants ni recursos externos.