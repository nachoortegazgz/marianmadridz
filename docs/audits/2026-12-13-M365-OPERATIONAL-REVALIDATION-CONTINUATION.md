# Revalidación operativa M365/Wix — 2026-12-13 (continuación)

## Evidencia nueva

### SharePoint QA
- La conexión delegada marian@marianmadrid.onmicrosoft.com resolvió correctamente el sitio /sites/marianmadrid-QA-Sintetico-Integraciones y enumeró la biblioteca Documents. El 403 anterior no se reproduce en esta sesión.
- Site ID: marianmadrid.sharepoint.com,88e0cd3b-cb87-4d13-bc20-18255b5b1378,65ce9319-d152-4a7a-a7ab-a02807e5f2cd.
- Drive ID: b!O83giIfLE028IBglW1sTeBmTzmVS0XpKp6ugKAfl8s3JFRsIu5KES6utdGeLriaC.
- Bajo _QA_SINTETICO están presentes las ramas 06_Inventario_y_Stock, 07_Laboral_RD8_2019 y 08_Auditoria_y_Trazabilidad.
- Auditoría contiene ocho carpetas físicas con prefijo: 01_Reservas, 02_Pedidos, 03_Pagos_Transacciones, 04_TPV, 05_Caja_Movimientos, 06_Devoluciones_Reembolsos, 07_Facturas y 08_Documentos.
- Inventario contiene 03_Fuentes_Atomicas_Raw/Movimientos_Fuente; Laboral contiene 01_Fuentes_Atomicas_Raw.
- El contraste de src/backend/exports/rawSharePointRouting.js confirma que esas ocho carpetas de dominio corresponden a las rutas lógicas del código. Laboral conserva la jerarquía especial {AAAA}/Registros_Horarios_Mensuales/{MM}; los otros dominios usan {AAAA}/{MM}.
- Se intentó read-back de las diez rutas terminales del código. Algunas consultas devolvieron carpetas vacías; otras recibieron HTTP 429 con Retry-After de 62 segundos. Este intento no certifica diez de diez rutas: debe reintentarse tras la ventana de limitación, con menor frecuencia de consultas.
- No se crearon ni modificaron carpetas, archivos, permisos o históricos.

### Wix
- GetSiteContext confirma que Marian Madrid Peluquería y Estética (site ID 188bed94-177c-4bc9-a9f0-35080d874f3e) sigue en estado Draft, con Velo habilitado y región ES / zona horaria Europe/Madrid.
- La búsqueda de sitios cuyo nombre contiene QA devolvió cero resultados en la cuenta Wix primaria consultada. No se ha identificado un sitio Wix QA aislado.
- No provisionar RawSourceOutbox en el sitio Draft compartido ni reutilizar RegistroIntegracion o AeatFiscalOutbox como sustitutos.

### GitHub / CI
- PR #1256 continúa abierta y no fusionada. Último head revisado antes de esta nota: deb84df1213a1ef8c46ebb9c227b32cf676fa3d2; GitHub devolvió mergeable=false. No se ha intentado fusionar.
- Para ese head, el workflow Documentation quality ejecutado por push terminó success (run 49106120778). No se encontraron runs de evento pull_request para ese SHA en la consulta realizada; este resultado no acredita el conjunto completo de gates.
- El resolver rawSharePointRouting.js declara diez dominios terminales bajo ocho raíces funcionales. No declara una raíz 09_.

## Bloqueos y decisión

- Power Automate / Power Platform Management / Outlook no aparecen como acciones invocables en esta sesión. PA-01…PA-05 siguen sin posibilidad de creación, inspección o activación desde esta superficie.
- No hay evidencia de token app-only Wix ni de una prueba de escritura de la aplicación contra el sitio QA; el permiso confirmado por el propietario no sustituye la prueba técnica.
- EXTERNAL_INTEGRATION_READ_ONLY=true permanece activo. No ejecutar E2E, no habilitar productores y no modificar históricos.
- Siguiente ejecución técnica: reintentar read-back de rutas tras el 429; obtener sitio Wix QA independiente; recuperar superficie Power Automate/Entra para verificar app-only y flujos; después diseñar la provisión de outbox aislada. El despliegue permanece NO-GO.