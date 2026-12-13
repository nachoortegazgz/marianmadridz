# Entrada IA — Marian Madrid

Leer en este orden; no cargar el histórico completo:

1. [AGENTE](../AGENTE.md): rol, límites, comportamiento y flujo de trabajo.
2. [AI-CONTEXT](AI-CONTEXT.md): autoridad, invariantes y mapa de consulta.
3. [STATE-NOW](STATE-NOW.md): único estado operativo vivo; revalidar antes de actuar.
4. [OPERATIONS-QUICK-REFERENCE](OPERATIONS-QUICK-REFERENCE.md): arquitectura, accesos, gates y prioridades.
5. Abrir solo el contrato/auditoría afectado desde [INDEX](INDEX.md). Para SharePoint/RAW, aplicar siempre [PROJECT-CANON](PROJECT-CANON.md), [QA-TESTING-POLICY](QA-TESTING-POLICY.md) y el mapa de ocho raíces; no ejecutar documentación histórica que apunte a `Documents` o al sitio QA revocado.

## Reglas

- La instrucción más reciente del propietario gobierna el alcance; BOE/AEAT y documentación oficial Wix/Microsoft gobiernan sus requisitos.
- GitHub main no demuestra deploy Wix; CI offline no demuestra Runtime; tener campos no demuestra captura ni cumplimiento.
- Nunca exponer secretos ni PII. No ejecutar cargos reales ni remisiones AEAT productivas en QA.
- No escribir SharePoint sin verificar ACL, alcance y posibilidad de read-back.
- No fusionar PR sin revisar diff y checks del SHA exacto y obtener autorización.
- Documentos fechados/históricos son evidencia, no instrucciones operativas.
- Aplicar [DOCUMENTATION-POLICY](DOCUMENTATION-POLICY.md) al crear o modificar documentación.
