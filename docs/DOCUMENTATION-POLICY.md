# Política de documentación del repositorio

**Objetivo:** que una persona o agente encuentre rápidamente la instrucción vigente, entienda el sistema y pueda verificar cada afirmación sin leer todo el histórico.

## 1. Jerarquía documental

| Capa | Documento | Función | Regla |
|---|---|---|---|
| Entrada | [README](../README.md), [AI-CONTEXT](AI-CONTEXT.md), [AGENTE](../AGENTE.md) | Orientar y establecer comportamiento | Breves; enlazan, no duplican |
| Estado | [STATE-NOW](STATE-NOW.md) | Estado operativo vivo | Única fuente de estado, SHA, CI y bloqueos |
| Directrices | [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md), [PROJECT-CANON](PROJECT-CANON.md) | Reglas e invariantes | No replicar en cada runbook |
| Procedimientos | Runbooks y README de módulos | Cómo ejecutar una tarea | Prerrequisitos, pasos, validación, rollback |
| Arquitectura | ADR y contratos | Decisiones, interfaces y razones | Versionados; registrar cambios de decisión |
| Evidencia | `audits/`, CI, PR y pruebas | Qué se observó en una fecha/SHA | Alcance y límites explícitos |
| Histórico | `archive/` y snapshots | Trazabilidad | No es estado vigente ni instrucción operativa |

## 2. Fuente única por tipo de información

- Código: GitHub, rama y SHA indicados.
- Estado actual: `docs/STATE-NOW.md`.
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

Usar etiquetas consistentes:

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

## 8. Regla de brevedad

La documentación de entrada debe caber en una lectura rápida. Los detalles profundos viven en el contrato o runbook del área. Si un párrafo ya existe en una fuente canónica, sustituir la copia por un enlace. La brevedad nunca justifica eliminar una condición de seguridad, una decisión o una evidencia necesaria.
