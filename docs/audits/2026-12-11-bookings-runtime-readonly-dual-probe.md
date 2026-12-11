

## Revalidación adicional — 2026-12-11 14:55 CET

Consulta repetida mediante Wix `ExecuteWixAPI` contra Time Slots V2, con `includeResourceTypeIds=STAFF_RESOURCE_TYPE_ID` y ubicación de negocio explícita. La comparación usa aritmética de fecha/hora local (sin reinterpretar los valores `LOCAL_DATE_TIME` como UTC).

| Métrica | Resultado |
|---|---:|
| F1 slots | 67 |
| F2 slots | 65 |
| F1 reservables | 67 |
| F2 con `bookOnlineDisabled=true` | 65 |
| Parejas con mismo staff y gap exacto de 30 min | 53 |
| Recursos staff comunes por pareja de muestra | 3 |

Muestra confirmada: F1 08:30–09:00 → F2 09:30–10:10; otras franjas consecutivas cada cinco minutos mantienen el mismo gap y tres recursos comunes.

Esta repetición confirma la compatibilidad nativa de disponibilidad, no la ejecución del código de `bookingSaga.js`. `writesPerformed=false`; no se crearon ni modificaron entidades. El sitio continúa en Draft y el SHA de código no está acreditado como sincronizado.

**Método:** POST de consulta `https://www.wixapis.com/_api/service-availability/v2/time-slots` para ambos servicios, con `timeZone=Europe/Madrid`, fecha 2026-12-12 y límite de 1000 resultados.
