# Checklist de despliegue — documento sustituido

**Estado:** este documento ya no es una fuente operativa. Se conserva la ruta para no romper enlaces históricos.

Usar exclusivamente:
- [Estado actual](STATE-NOW.md) para SHA, CI, issues y siguiente acción.
- [Release readiness](RELEASE-READINESS.md) para criterios de aceptación y GO/NO-GO.
- [Plan de cierre MVP](MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md) para tareas por lotes, procedimientos y prompts.

El contenido anterior de este archivo describía cortes de noviembre y principios de diciembre de 2026, con SHA, cifras CI, inventarios CMS e issues que ya no representan el estado actual. Se ha retirado de la navegación operativa para evitar que se reutilice como checklist vigente. El historial Git conserva su versión anterior.

No usar sus snapshots CMS para ejecutar writers, crons, compensaciones ni cierres. Obtener siempre una lectura read-only nueva y correlacionada.
