> **ARCHIVO HISTÓRICO — NO IMPLEMENTAR.** La arquitectura RAW/outbox de este documento quedó supersedida el 2026-12-22 por el contrato Wix→SharePoint: Wix SSOT, backend Wix/Graph writer objetivo único y Power Automate solo observación/alertas/conciliación. Se conserva como evidencia de wiring/permisos anteriores hasta completar la retirada segura del código legacy.

# Estado de pausa técnica — RAW Wix / SharePoint / Power Automate

**Fecha de corte:** 2026-12-13  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Estado global:** PREPRODUCCIÓN CONTROLADA / E2E NO-GO / PRODUCCIÓN NO-GO

## Resultado de esta intervención

Se verificó en el CMS del sitio Wix actual que `RawSourceOutbox` ya existía. No fue necesario crearla y no se modificó su esquema. La consulta de esquema devolvió revisión `1`, permisos ADMIN para insertar/leer/actualizar/eliminar y cero registros. No se insertaron datos sintéticos ni reales.

El esquema real de la colección es el siguiente:

| Campo | Tipo | Requerido |
|---|---|---:|
| eventId | TEXT | Sí |
| eventType | TEXT | Sí |
| sourceModule | TEXT | No |
| sourceCollection | TEXT | No |
| sourceItemId | TEXT | No |
| occurredAt | DATETIME | No |
| traceId | TEXT | No |
| correlationId | TEXT | No |
| idempotencyKey | TEXT | Sí |
| schemaVersion | TEXT | Sí |
| payload | OBJECT | Sí |
| payloadHash | TEXT | No |
| contentChecksum | TEXT | No |
| deliveryStatus | TEXT | No |
| deliveryAttempts | NUMBER | No |
| nextAttemptAt | DATETIME | No |
| deliveredAt | DATETIME | No |
| lastDeliveryError | TEXT | No |
| environment | TEXT | No |
| testRunId | TEXT | No |
| createdAt | DATETIME | No |

Permisos CMS: `insert=ADMIN`, `update=ADMIN`, `remove=ADMIN`, `read=ADMIN`. El valor ADMIN es la configuración devuelta por la API; no equivale a una auditoría de permisos de todas las identidades.

## Interpretación técnica

- La existencia de la colección cierra únicamente el requisito de provisionamiento de su contenedor CMS.
- El esquema utiliza un objeto `payload` y dos campos de integridad (`payloadHash`, `contentChecksum`). No se debe asumir que coincide exactamente con los nombres internos del envelope o del writer.
- Antes de conectar productores, revisar `rawEnvelope.js`, `rawSourceOutbox.js`, writer, adaptadores y tests; documentar un mapeo explícito sin transformar el payload atómico.
- El usuario confirma que las escrituras de registros desde Wix Preview usan sandbox. La API consultada no demuestra por sí sola el aislamiento de registros Preview/Live. Los cambios de esquema pueden afectar a ambos modos, por lo que no se ha cambiado el esquema.
- No se ha demostrado una llamada de Wix Runtime a Microsoft Graph, ni un write/read-back contra la biblioteca SharePoint canónica.

## Destino SharePoint vinculante

- Sitio: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`
- Biblioteca: `MarianMadrid_RegistroFiscal`
- Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`
- La biblioteca `Documents` y el sitio `marianmadrid-QA-Sintetico-Integraciones` quedan fuera del proyecto y no deben usarse como destino, QA o workaround.
- Las ocho raíces aprobadas y sus reglas se mantienen según `docs/STATE-NOW.md`.

## Gates pendientes

1. Reconciliar contrato del writer con esquema CMS real.
2. Confirmar Preview/sandbox y no contaminación de Live, sin mutaciones.
3. Confirmar subárbol QA sintético dentro de la biblioteca canónica.
4. Verificar ACL y grant app-only `Sites.Selected: write` para el sitio canónico. La verificación previa de grant en un sitio QA externo no es transferible.
5. Conectar productores Wix Runtime por dominio con preservación del evento/payload original.
6. Probar idempotencia, reintentos, hash preenvío y read-back SHA-256 en entorno sintético aislado.
7. Desplegar PA-01/PA-04 solo cuando exista acceso administrativo invocable y se validen rutas/conexiones. PA no debe escribir RAW.
8. E2E y escrituras externas requieren autorización explícita tras cerrar los gates.

## Límites de esta intervención

- No se creó ni modificó la colección, no se insertaron datos.
- No se escribieron archivos en SharePoint, no se cambiaron ACL ni se tocaron históricos.
- No se activaron flujos, automatizaciones, webhooks, pagos ni notificaciones.
- No se publicó el sitio Wix ni se cambió su estado.
- No se modificó código funcional ni se declaró CI/Runtime PASS.

## Punto de reanudación

Comenzar por la comparación de esquema `RawSourceOutbox` frente al writer/callers actuales. No iniciar con escrituras, E2E o despliegue. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`.
