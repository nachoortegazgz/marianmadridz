# Política de documentación del repositorio

**Objetivo:** que una persona o agente encuentre rápidamente la instrucción vigente, entienda el sistema y pueda verificar cada afirmación sin leer todo el histórico.

## 1. Jerarquía documental

| Capa | Documento | Función | Regla |
|---|---|---|---|
| Entrada | [README](../README.md), [AI-CONTEXT](AI-CONTEXT.md), [AGENTE](../AGENTE.md) | Orientar y establecer comportamiento | Breves; enlazan, no duplican |
| Estado | [STATE-NOW](STATE-NOW.md) | Estado operativo vivo | Única fuente de estado, SHA, CI y bloqueos |
| Continuidad | [CHAT-HANDOFF](CHAT-HANDOFF.md) | Punto de reentrada de sesión | Breve; no sustituye STATE-NOW ni conserva un estado paralelo |
| Directrices | [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md), [PROJECT-CANON](PROJECT-CANON.md) | Reglas e invariantes | No replicar en cada runbook |
| Procedimientos | Runbooks y README de módulos | Cómo ejecutar una tarea | Prerrequisitos, pasos, validación, rollback |
| Arquitectura | ADR y contratos | Decisiones, interfaces y razones | Versionados; registrar cambios de decisión |
| Evidencia | `audits/`, CI, PR y pruebas | Qué se observó en una fecha/SHA | Alcance y límites explícitos |
| Histórico | `archive/` y snapshots | Trazabilidad | No es estado vigente ni instrucción operativa |

## 2. Fuente única por tipo de información

- Código: GitHub, rama y SHA indicados.
- Estado actual: `docs/STATE-NOW.md`.
- Continuidad entre sesiones: `docs/CHAT-HANDOFF.md`; revalidar contra STATE-NOW y GitHub.
- Reglas del agente: `AGENTE.md` y directrices rectoras.
- Política documental: este archivo.
- Arquitectura: canon y ADR vigente.
- Contrato de un módulo: documentación junto al módulo y sus tests.
- Configuración de proveedor: estado real leído del proveedor, no un diseño ni captura antigua.
- Histórico: conserva evidencia, nunca prevalece sobre estado actual verificado.

Si dos documentos discrepan, no elegir por intuición: identificar autoridad, fecha, SHA y evidencia; corregir el documento derivado y registrar la decisión si cambia arquitectura.

## 3. Plantilla mínima para documentos operativos

Cada guía operativa debe contener solo lo que aplique:

1. **Propósito y alcance:** qué hace y qué no hace.
2. **Estado:** vigente, experimental, supersedido o histórico; fecha de revisión.
3. **Prerequisitos y permisos:** mínimos necesarios, sin secretos.
4. **Procedimiento:** pasos numerados, comandos exactos y resultado esperado.
5. **Validación:** tests, consultas o comprobaciones reproducibles.
6. **Seguridad y efectos:** escrituras, notificaciones, datos, reversibilidad y rollback.
7. **Fallos y recuperación:** errores observables y cómo continuar.
8. **Referencias:** código, contrato, ADR y estado vivo.

No crear secciones vacías ni repetir información mantenida en otro documento.

## 4. Lenguaje didáctico

- Empezar por el propósito en una frase sencilla.
- Explicar el flujo de extremo a extremo antes del detalle interno.
- Desarrollar una sigla al primer uso.
- Distinguir siempre origen, transformación, destino y responsable.
- En mapeos de datos usar tablas: campo origen, tipo/origen, campo destino, tipo destino, transformación permitida, nulabilidad, sensibilidad y evidencia.
- Explicar ejemplos con datos sintéticos, nunca datos reales o identificables.
- Escribir instrucciones accionables: verbo + objeto + resultado esperado.
- Evitar jerga innecesaria, párrafos largos, repeticiones y promesas vagas.

## 5. Evidencia y estados

Las etiquetas de evidencia y estados de resultado del agente se rigen por [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) §7. Esta sección fija únicamente las etiquetas editoriales/documentales:

- **VERIFICADO EN CÓDIGO:** inspección del archivo en un SHA concreto.
- **EJECUTADO OFFLINE/CI:** prueba automatizada completada; indicar workflow y SHA.
- **EJECUTADO EN RUNTIME:** comportamiento observado en Wix Runtime/Preview o proveedor real.
- **VERIFICADO EN TENANT:** configuración/permisos leídos directamente del entorno.
- **DISEÑADO:** especificación existente, sin prueba de configuración/ejecución.
- **PENDIENTE / BLOQUEADO / NO EJECUTADO:** sin evidencia suficiente o impedido por una dependencia.
- **SUPERSEDIDO:** conservar por trazabilidad, enlazar sucesor y explicar por qué ya no rige.

No usar “completado”, “funciona”, “seguro”, “integrado” o “desplegado” sin definir alcance y evidencia. PASS de CI no demuestra Runtime; conexión autenticada no demuestra permisos de escritura ni ejecución de flujos.

## 6. Mantenimiento, limpieza y archivo

- Antes de crear un documento, buscar si ya existe uno con la misma función.
- Actualizar la fuente canónica; en documentos relacionados añadir enlace y breve aviso, no copiar contenido.
- No eliminar históricos, ADR, auditorías, evidencias ni documentos legales solo por antigüedad.
- Mover a `archive/` únicamente después de verificar que no sea referencia activa y registrar el movimiento en el manifiesto.
- Marcar duplicados como supersedidos antes de retirar; corregir enlaces entrantes.
- No mantener snapshots de estado en múltiples documentos. Los handoffs históricos deben apuntar a STATE-NOW.
- Cada documento vivo debe tener propietario lógico, alcance y fecha de revisión cuando el contenido sea volátil.

## 7. Revisión obligatoria antes de cerrar una modificación documental

- [ ] Enlaces relativos y rutas existen.
- [ ] No hay instrucciones contradictorias con canon/directrices/ADR.
- [ ] El estado está contrastado con evidencia actual; lo desconocido se etiqueta.
- [ ] No se han duplicado listas de pendientes, métricas o estado.
- [ ] No hay secretos, PII ni datos sensibles.
- [ ] Ejemplos y comandos son reproducibles y seguros.
- [ ] README e índices enlazan los documentos nuevos cuando corresponde.
- [ ] Diff revisado; validación documentada con límites claros.

## 8. Taxonomía y experiencia de lectura

Adoptar el marco **Diátaxis** como criterio de clasificación, no como motivo para mover masivamente archivos existentes:

| Tipo | Pregunta del lector | Contenido esperado |
|---|---|---|
| Tutorial | ¿Me enseñas a hacerlo? | Recorrido guiado, resultado observable y entorno seguro |
| Guía práctica | ¿Cómo completo esta tarea? | Prerrequisitos, pasos, validación, recuperación |
| Referencia | ¿Cuál es el contrato exacto? | Campos, tipos, API, permisos, límites, errores |
| Explicación / ADR | ¿Por qué está diseñado así? | Contexto, opciones, decisión, consecuencias |

- Identificar el tipo principal al crear o revisar un documento.
- Separar procedimientos ejecutables de explicaciones conceptuales y tablas de referencia extensas.
- Titular las tareas con verbos de acción y las páginas conceptuales con nombres descriptivos.
- Las guías deben presentar el objetivo y las condiciones antes de los pasos. Cada paso debe indicar acción y resultado esperado.
- Los enlaces deben describir el destino; evitar “aquí”, “haz clic” o rutas sin contexto.
- Las tablas se reservan para comparaciones y datos tabulares; no deben sustituir procedimientos secuenciales ni ser la única forma de transmitir información.
- Las imágenes deben tener equivalente textual; no incluir información crítica solo mediante color, iconos o capturas.

## 9. Fuentes técnicas y vigencia

Para cada afirmación volátil o de alto impacto (API, autenticación, permisos, licencias, límites, fiscalidad, retención o comportamiento del proveedor):

1. Consultar la documentación oficial del producto y la versión aplicable.
2. Registrar enlace directo, título, proveedor, fecha de consulta y fecha/versión del documento si se publica.
3. Distinguir requisito oficial, decisión interna, observación experimental y recomendación profesional.
4. Si se usa una fuente secundaria, explicar por qué la oficial no basta y no presentarla como contrato.
5. Revalidar los enlaces y los requisitos antes de cada despliegue o cambio de seguridad; una referencia externa no garantiza que siga vigente.

Fuentes de referencia metodológica:
- [Diátaxis — mapa de los cuatro tipos de documentación](https://diataxis.fr/map/).
- [Google Developer Documentation Style Guide — procedimientos](https://developers.google.com/style/procedures).
- [Google Developer Documentation Style Guide — accesibilidad](https://developers.google.com/style/accessibility).
- [GitHub Docs — protección de ramas](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches).
- [Microsoft Learn — ALM de Power Platform](https://learn.microsoft.com/en-us/power-platform/alm/).
- [Microsoft Learn — autenticación OAuth para desencadenadores HTTP de Power Automate](https://learn.microsoft.com/en-us/power-automate/oauth-authentication).
- [Wix Velo — permisos de Web Modules](https://dev.wix.com/docs/develop-websites/articles/coding-with-velo/backend-code/web-modules/about-web-modules).

Estas referencias establecen metodología y contratos generales. No sustituyen la comprobación de la versión, tenant, sitio, plan o configuración concretos del proyecto.

## 10. Automatización de calidad documental

Evolucionar hacia controles automáticos en CI, incorporados gradualmente y sin bloquear cambios por falsos positivos:

- enlaces relativos y destinos locales existentes;
- referencias a archivos movidos/eliminados;
- Markdown inválido, encabezados sin jerarquía y enlaces sin texto descriptivo;
- detección de secretos y patrones de PII en cambios;
- comprobación de metadatos mínimos en auditorías y documentos operativos;
- detección de afirmaciones de estado sin fecha, SHA o evidencia asociada cuando corresponda.

El control automático no debe afirmar que un enlace externo funciona si solo comprueba su sintaxis. Los enlaces externos pueden fallar por autenticación, rate limits o políticas de red; reportar por separado los resultados locales y externos. Mantener excepciones justificadas y con propietario.

## 11. Controles automáticos implantados

El repositorio incorpora `scripts/check-markdown-links.mjs` y el workflow `.github/workflows/documentation-quality.yml`:

- En PR, comprueba los enlaces locales de los archivos Markdown/MDX modificados, resolviendo destinos relativos, rutas usadas desde la raíz del repositorio y fragmentos de encabezado.
- En `push` a `main`/ramas `docs/**` y ejecución manual, recorre todos los Markdown/MDX activos; excluye carpetas `archive/` para no convertir referencias históricas deliberadamente congeladas en bloqueos de cambios actuales.
- No hace peticiones HTTP a enlaces externos: no confunde sintaxis correcta con disponibilidad, autenticación o vigencia de una web.
- No sustituye una revisión editorial ni una validación de enlaces referenciados indirectamente mediante definiciones Markdown complejas.
- Los enlaces externos se revisan por separado y con cautela ante rate limits, autenticación y restricciones de red.

El alcance incremental de PR evita bloquear cambios por deuda histórica ajena al diff. El barrido integral de `main` permite medir la deuda global y corregirla por lotes. Cualquier excepción debe documentarse con motivo y responsable.

## 12. Regla de brevedad

La documentación de entrada debe caber en una lectura rápida. Los detalles profundos viven en el contrato o runbook del área. Si un párrafo ya existe en una fuente canónica, sustituir la copia por un enlace. La brevedad nunca justifica eliminar una condición de seguridad, una decisión o una evidencia necesaria.


## 13. Contratos y experiencia de agentes IA

- [AI-CONTEXT](AI-CONTEXT.md) es la entrada compacta; no debe contener el estado completo ni replicar especificaciones extensas.
- [AI-OPERATING-CONTRACT](AI-OPERATING-CONTRACT.md) gobierna el procedimiento de trabajo, ficha de aceptación, autonomía, etiquetas de evidencia y formato de cierre.
- [WIX-DEVELOPMENT-CONTRACT](WIX-DEVELOPMENT-CONTRACT.md) resume las reglas de integración Wix y enlaza fuentes oficiales. No sustituye la documentación del método concreto ni el SDK instalado.
- [STATE-NOW](STATE-NOW.md) es la única fuente de estado vigente. README e INDEX solo enlazan; AI-HISTORY conserva cronología; RELEASE-READINESS y auditorías conservan evidencias fechadas, no flags live.
- Cada objetivo de dominio debe tener un contrato que identifique productores/consumidores, datos, autorización, consistencia, errores, efectos externos, pruebas, read-back y reversión. No crear contratos duplicados si ya existe uno junto al módulo.
- Antes de documentar una API Wix, abrir la documentación oficial del método concreto y comprobar el contexto SDK/Velo, versión instalada, permisos, errores y comportamiento. Registrar URL oficial y fecha de revisión. No convertir ejemplos parciales ni inferencias IA en contrato.
- No afirmar que una URL oficial se consultó íntegramente si solo se vio un extracto. Identificar con precisión lo que la fuente sí confirma y lo que requiere verificación adicional.
- Las modificaciones documentales se validan en dos planos: calidad automática (enlaces, formato, contratos) y revisión semántica (precedencia, vigencia, no contradicción, evidencia y seguridad). Un check verde no demuestra que un hecho externo siga vigente.
