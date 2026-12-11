# Entrada IA — Marian Madrid

Leer en este orden; no cargar el histórico completo:

1. [AI-CONTEXT](AI-CONTEXT.md): autoridad, invariantes y evidencia.
2. [STATE-NOW](STATE-NOW.md): único estado operativo vivo; revalidar antes de actuar.
3. [OPERATIONS-QUICK-REFERENCE](OPERATIONS-QUICK-REFERENCE.md): arquitectura, accesos, gates y prioridades.
4. Abrir solo el contrato/auditoría afectado desde [INDEX](INDEX.md).

## Reglas
- La instrucción más reciente del propietario gobierna el alcance; BOE/AEAT y documentación oficial Wix/Microsoft gobiernan sus requisitos.
- GitHub main no demuestra deploy Wix; CI offline no demuestra Runtime; tener campos no demuestra captura ni cumplimiento.
- Nunca exponer secretos ni PII. No ejecutar cargos reales ni remisiones AEAT productivas en QA.
- No escribir SharePoint sin verificar ACL, alcance y posibilidad de read-back.
- No fusionar PR sin revisar diff y checks del SHA exacto y obtener autorización.
- Documentos fechados/históricos son evidencia, no instrucciones operativas.
