# Propiedad documental por hilo

**Ámbito:** repositorio `nachoortegazgz/marianmadridz`. Esta matriz evita escrituras concurrentes entre hilos; no concede autoridad para alterar datos de estado propiedad de otro hilo.

| Ruta o dominio | Hilo propietario | Alcance permitido |
|---|---|---|
| `AGENTE.md`, `ROL_IA.md` | Documentación / gobierno | Constitución, redirección y lenguaje; no inventar estado ni permisos |
| `README.md`, `docs/INDEX.md`, índices | Documentación / gobierno | Navegación, taxonomía y enlaces |
| `docs/THREAD-OWNERSHIP.md` | Documentación / gobierno | Asignación de propiedad por ruta |
| `docs/DOCUMENTATION-INVENTORY.md`, informes de enlaces | Documentación / gobierno | Inventario, SHA, enlaces y calidad editorial |
| Registros de integraciones, skills, CLI y custodia | Documentación / gobierno | Contratos citados y estado etiquetado; nunca valores secretos |
| `docs/STATE-NOW.md` | Hilo de estado / integración | Valores, SHA, resultados CI y veredictos; este hilo solo corrige formato/enlaces |
| `src/`, `services/`, `scripts/`, `tests/` | Hilo de código | Implementación, pruebas y hallazgos de código |
| `.github/workflows/`, configuración de ejecución | Hilo de código / CI | Workflows, gates y configuración; excluidos del hilo documental |
| Wix Runtime, CMS, tenant M365, AEAT y permisos | Hilo de plataforma / integración | Configuración y evidencias del proveedor; excluidos del hilo documental |

## Protocolo de coordinación

1. Antes de editar, sincronizar la rama de trabajo con `main` y revisar cambios concurrentes.
2. No modificar una ruta propiedad de otro hilo; comunicar hallazgos al hilo propietario con archivo, líneas y SHA.
3. No reescribir estados, SHA, resultados CI ni veredictos de `docs/STATE-NOW.md`.
4. Mantener una sola casa canónica por clase de hecho; los demás documentos enlazan.
5. Abrir PR documental sin fusionarla. Revisar el diff y los enlaces del SHA exacto.

**Verificación:** esta matriz asigna propiedad editorial; no acredita que los dominios externos estén configurados o ejecutados.
