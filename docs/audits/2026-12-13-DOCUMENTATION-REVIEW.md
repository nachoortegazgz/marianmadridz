# Auditoría documental — pasada 1, pasada 2 y revisión profunda

**Fecha:** 2026-12-13  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Base inspeccionada:** rama `main`, árbol Git `bbc453958ca2014c12cfc08190ada83f85876177`.  
**Rama de cambios:** `docs/consolidate-documentation-agent-20261213`.

## Alcance y método

Se inspeccionó el árbol recursivo del repositorio y se leyeron documentos de entrada, autoridad, estado, arquitectura, operación, QA y raw-source. La revisión de esta pasada es documental y estática: no equivale a ejecutar todos los enlaces, validar cada cifra del estado, ni revisar línea por línea todos los archivos históricos.

## Pasada 1 — inventario y diagnóstico

### Fuentes rectoras identificadas

- `README.md`: entrada humana y técnica.
- `docs/AI-CONTEXT.md`: autoridad, invariantes y mapa de consulta IA.
- `docs/AI-ENTRYPOINT.md` y `docs/AI-INDEX.md`: entradas IA complementarias/compatibilidad.
- `docs/STATE-NOW.md`: estado operativo declarado como fuente única.
- `docs/PROJECT-DIRECTIVES.md`: reglas de intervención.
- `docs/PROJECT-CANON.md`: arquitectura e invariantes.
- `docs/QA-TESTING-POLICY.md`, `docs/RELEASE-READINESS.md`: pruebas y gates.
- `docs/INDEX.md`: catálogo amplio de documentación.
- ADRs, contratos y runbooks en `docs/architecture/`, `docs/audits/`, `docs/integraciones/`, `docs/qa/` y documentación junto al código.

### Hallazgos

1. Ya existe una estructura documental útil y jerárquica; no conviene reemplazarla por una reorganización masiva.
2. Hay varias puertas de entrada IA. `AI-CONTEXT` ya se declara fuente consultiva compacta y `AI-INDEX` declara compatibilidad. Debe mantenerse esta precedencia para evitar dos mapas autoritativos.
3. Hay documentos de gran tamaño (`STATE-NOW`, `TEMARIO_DIDACTICO`, `ESQUEMA_CMS`, dossiers y auditorías). El tamaño no prueba obsolescencia: varios contienen contratos, trazabilidad o evidencia que no debe eliminarse sin una revisión de referencias y contenido.
4. La raíz contiene documentos históricos/abreviados y artefactos de extracción (`#html*.txt`). No se eliminaron: pueden ser fuentes de código o evidencia y requieren trazabilidad antes de moverlos.
5. `docs/INDEX.md` ya presenta un mapa temático y señala documentos de estado/evidencia. Debe ser el índice general, mientras AI-CONTEXT se mantiene como mapa consultivo reducido.
6. La arquitectura raw-source está desarrollada en ADR, contratos, matriz de acceso y plan de acción. La existencia de diseño y de una base de contrato no demuestra integración E2E ni configuración tenant.
7. Se detectó riesgo de información redundante entre documentos de entrada, estado, planes, dossiers y handoffs. La solución segura es definir reglas de autoridad y enlazar, no borrar indiscriminadamente.

## Pasada 2 — consolidación aplicada en esta rama

- Añadido `AGENTE.md`: rol, expertises, autoridad, invariantes, comportamiento autónomo, flujos de trabajo, pruebas, documentación y prompt negativo.
- Añadido `docs/DOCUMENTATION-POLICY.md`: jerarquía, fuentes únicas, plantilla operativa, lenguaje didáctico, etiquetas de evidencia, archivo y checklist.
- Actualizado `README.md`: enlaces directos a la política documental y al agente.
- Actualizado `docs/AI-CONTEXT.md`: incorpora AGENTE y política documental al mapa rector.
- Actualizado `docs/INDEX.md`: registra ambos documentos sin duplicar su contenido.
- No se borraron documentos históricos ni artefactos de raíz: no había evidencia suficiente para concluir que fueran prescindibles.
- No se reescribió `STATE-NOW.md`: requiere contrastar cada dato operativo con el estado vivo y evitar colisionar con cambios de otras ramas.

## Revisión profunda y límites

- Se preserva la precedencia: instrucciones del propietario → fuentes oficiales del proveedor/normativa → código/tests del SHA → evidencia viva → documentación derivada → histórico.
- Se preserva la separación entre diseño, código, CI, Runtime, tenant y despliegue.
- Se comprobó por árbol Git recursivo (745 entradas, sin truncamiento) la existencia de las rutas referenciadas por README, AI-CONTEXT e INDEX. La comprobación detectó dos enlaces heredados rotos al runbook TPV; se corrigieron para apuntar a `PREVIEW-SANDBOX-AUTHENTICATED-TPV-RUNBOOK.md`. Las referencias revisadas quedaron resueltas.
- No se ha afirmado que toda la documentación del repositorio haya sido revisada línea por línea.
- La comprobación de enlaces fue estática por resolución de rutas del árbol Git para los tres documentos de entrada; no es un validador exhaustivo de todos los enlaces del repositorio. No se ejecutaron tests de código ni un workflow CI, porque el cambio es documental y no se dispuso de ejecución local del repositorio.
- No se modificó Wix, CMS, SharePoint, Power Automate, secretos, permisos, jobs ni producción.

## Pendientes de una siguiente auditoría

1. Validar enlaces Markdown en CI o mediante script de repositorio.
2. Revisar línea por línea los documentos más extensos y clasificar duplicidades concretas con sus referencias entrantes.
3. Consolidar handoffs antiguos solo después de comprobar que no contienen decisiones/evidencias únicas.
4. Revisar si `docs/AI-ENTRYPOINT.md` puede reducirse a redirección explícita a AI-CONTEXT, conservando compatibilidad.
5. Actualizar STATE-NOW únicamente con evidencia actual de PR, CI, Wix Runtime y M365/SharePoint.

## Criterio de cierre de esta iteración

La capa de entrada y las reglas de documentación/agente quedan propuestas en una PR revisable. La limpieza destructiva del histórico y la certificación de enlaces/CI quedan pendientes; no se declara finalizada la auditoría global.
