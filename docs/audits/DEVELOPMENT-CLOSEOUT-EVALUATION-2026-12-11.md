# Evaluación de cierre de desarrollo — MARIANMADRIDZ

**Fecha de corte:** 2026-12-11  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**HEAD de `main` evaluado:** `656462ee480c489f68b5bf51251ca400792027c1`  
**Sitio Wix:** Marian Madrid · MetaSite `188bed94-177c-4bc9-a9f0-35080d874f3e`  
**Resultado:** **NO APTO PARA DECLARAR DESARROLLO INTEGRAL COMPLETADO**. Sí existe una base de desarrollo avanzada con CI offline satisfactorio y gates de seguridad, pero faltan pruebas operativas externas y evidencia de Runtime.

## 1. Criterio de evaluación

Se considera completado el desarrollo de una integración únicamente cuando existe:
1. implementación versionada y revisada;
2. pruebas automatizadas reproducibles;
3. prueba sintética end-to-end en el Runtime de origen;
4. persistencia en la biblioteca externa correcta;
5. lectura posterior y verificación SHA-256;
6. idempotencia, conflicto, reintento y recuperación demostrados;
7. permisos efectivos de mínimo privilegio y trazabilidad;
8. simulación de respuestas externas claramente separada de respuestas oficiales;
9. evidencia de que los entornos y las rutas reales no reciben datos de QA.

Un test offline que simula Microsoft Graph no demuestra conectividad real, ACL, app registration, despliegue Wix ni persistencia en SharePoint.

## 2. Evidencia positiva comprobada

### GitHub / código
- `main` apunta a `656462ee480c489f68b5bf51251ca400792027c1`, merge de PR #1089.
- PR #1089: corrección de notificaciones de reservas con corte temporal `Europe/Madrid` 2027-01-01; F2 y compensaciones siguen sin notificaciones externas.
- CI de PR #1089: Backend offline quality gates SUCCESS (run 48763059240) y Secret scanning SUCCESS (run 48763059245).
- PR #1087: Backend offline quality gates SUCCESS (run 48757078518) y Secret scanning SUCCESS (run 48757078498).
- PR #1088: Backend offline quality gates SUCCESS (run 48758970181) y Secret scanning SUCCESS (run 48758969839).
- Los tests existentes cubren contratos del transporte C3 heredado, clasificación sintética obligatoria, bloqueo de producción, creación de carpeta QA simulada, conflicto de creación, read-back y mismatch de checksum.
- El outbox C3 existente es append-only a nivel de política CMS y dispone de pruebas de validación de metadatos/PII.

### Arquitectura
- Wix permanece como SSOT de reservas, pedidos, pagos, TPV, caja y datos de negocio.
- SharePoint se define como custodia externa; no debe crear ni corregir hechos de negocio.
- Existe documentación de flujos raw, contratos por dominio, inventario P0 y matriz de acceso.
- La integración C3 existente sigue siendo un exportador trimestral agregado/normalizado; no satisface el contrato de eventos fuente atómicos y no debe reutilizarse como capturador raw.

## 3. Hallazgos que impiden el cierre

### 3.1 Canal raw de eventos Wix
- No se ha demostrado un capturador raw/outbox independiente por evento y dominio.
- Los contratos JSON Schema completos por dominio siguen pendientes.
- El inventario de writers, webhooks y documentos originales es parcial.
- No se ha demostrado la sincronización del código evaluado con Wix Runtime.

### 3.2 SharePoint / Microsoft Graph
- La biblioteca fiscal `MarianMadrid_RegistroFiscal` y su drive ID están identificados mediante lectura.
- El permiso de la conexión observada incluye `Sites.Read.All` y `Files.ReadWrite.All`; no se ha verificado `Sites.Selected` con rol efectivo `write` para el principal de servicio Wix.
- El grupo general de integrantes aparece con permiso `write` en la biblioteca/ruta inspeccionada. No se ha demostrado una ACL única y aislada en `_QA_SINTETICO`.
- No se ha ejecutado un upload real de Wix Runtime a SharePoint ni read-back real.
- La bandera `MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY` no estaba presente en la inspección de metadatos de secretos. No se ha creado ni activado.
- No se han leído valores de secretos ni se han modificado ACL, app registrations o permisos del tenant.

### 3.3 Teams y Outlook
- Se creó el canal privado `QA-Sintetico-Integraciones` dentro del equipo `marianmadrid`; la identidad conectada figura como owner.
- La publicación de mensajes falló con HTTP 403 relacionado con la comprobación de licencia; no se ha demostrado el envío/recepción de mensajes.
- Outlook devuelve `MailboxNotEnabledForRESTAPI`; el buzón no está operativo para el conector en esta evaluación.
- SharePoint, Teams y Outlook están configurados en ChatGPT con lectura permitida y confirmación antes de escrituras (`ask_before_writes`). Esto no concede roles administrativos ni amplía scopes OAuth del tenant.

### 3.4 Agentes externos simulados
- Hay escenarios y contratos descritos para proveedor, pasarela de pago, TPV, AEAT simulada y SharePoint.
- Los tests Graph existentes son mocks offline; no constituyen una suite integrada de agentes externos ni demuestran round-trip real de todos los dominios.
- No se ha llamado a AEAT, bancos, TPV, proveedores ni clientes. Ninguna respuesta simulada puede registrarse como aceptación oficial.

## 4. Matriz de aceptación

| Capacidad | Evidencia actual | Estado |
|---|---|---|
| Código y arquitectura raw documentados | ADR, contratos, inventario y diseño de flujos | Parcial |
| CI offline y secret scan | Runs SUCCESS de PR #1087, #1088 y #1089 | PASS en esos commits |
| Outbox técnico raw por dominio | No demostrado | PENDIENTE |
| Captura fiel de eventos Wix | No probado en Runtime | PENDIENTE |
| Simuladores externos offline | Mocks parciales del transporte C3 | PARCIAL |
| Canal privado Teams | Creado; publicación 403 | PARCIAL |
| Outlook REST | MailboxNotEnabledForRESTAPI | BLOQUEADO |
| Biblioteca SharePoint correcta | Identificada en lectura | PASS lectura |
| ACL exclusiva QA | No demostrada; grupo general con write | BLOQUEADO |
| Graph app-only Sites.Selected | No acreditado | BLOQUEADO |
| Upload/read-back real + SHA-256 | Solo mock offline | PENDIENTE |
| Idempotencia y recuperación E2E | Parcialmente cubierta por tests offline | PENDIENTE |
| Wix Runtime Preview E2E | No ejecutado | PENDIENTE |
| Producción / AEAT real | No habilitado ni probado | NO-GO |

## 5. Acciones seguras realizadas en esta evaluación

- Se consultó el estado actual de `main`, las PR relevantes y los resultados de GitHub Actions.
- Se comprobó que los tests offline de Graph son simulaciones con `globalThis.fetch`, credenciales de prueba en memoria y endpoints mock; no realizan escritura real en SharePoint.
- Se volvió a comprobar la matriz de permisos de ChatGPT para SharePoint, Teams y Outlook; los tres conservan lectura y confirmación previa a escrituras.
- No se ha activado Wix Automations, Power Automate, el transporte Graph, la bandera sintética, AEAT ni producción.
- No se han creado, eliminado ni modificado registros de negocio o documentos SharePoint.

## 6. Plan obligatorio para alcanzar cierre de desarrollo

### P0 — Seguridad M365 (administrador SharePoint/Entra)
1. Romper herencia solo en la ruta QA acordada y conceder acceso mínimo a operadores QA y principal de pruebas.
2. Verificar que usuarios/grupos generales no conservan escritura en esa ruta.
3. Conceder y verificar `Sites.Selected` sobre el sitio correcto para la identidad de aplicación Wix; probar el token app-only y operaciones permitidas.
4. Verificar auditoría, versionado, retención y recuperación de la biblioteca.
5. Resolver la licencia de Teams y la habilitación REST del buzón Exchange si se requieren esos canales.

### P1 — Implementación raw en Wix
1. Completar inventario de cada writer, webhook y API de lectura por dominio.
2. Implementar sobre raw versionado y outbox técnico separado del outbox C3.
3. Implementar router allowlist, idempotencia, leases, retry acotado y estados OUTCOME_UNKNOWN.
4. Prohibir normalizadores fiscales/contables y preservar valores fuente, null/ausente, arrays, precisión y timestamps.
5. Crear fixtures sintéticos por dominio y adaptadores simulados de agentes externos.
6. Mantener el transporte deshabilitado hasta que P0 esté firmado y verificado.

### P2 — Prueba end-to-end
1. Ejecutar solo en Wix Draft/Preview con fixtures sintéticos.
2. Persistir en `MarianMadrid_RegistroFiscal/_QA_SINTETICO/`.
3. Leer de vuelta desde Graph y comparar bytes/SHA-256.
4. Probar duplicado, conflicto, hash alterado, timeout incierto, reintento, permiso denegado y bandera ausente.
5. Registrar correlationId, testRunId, Graph item ID y resultado; no incluir PII ni secretos.
6. Retirar la bandera y demostrar fallo cerrado.
7. Emitir informe de aceptación con evidencia CI, Runtime y SharePoint.

## 7. Decisión de cierre

**No se recomienda declarar el desarrollo integral completado ni habilitar la persistencia automática.**

El desarrollo de software y la arquitectura tienen una base sólida y varias pruebas offline satisfactorias, pero la integración externa real no está acreditada. El cierre solo podrá cambiar a **DESARROLLO COMPLETADO — QA ACEPTADA** después de P0, P1 y P2, con evidencias reproducibles y sin excepciones de seguridad.

La presente evaluación no constituye certificación AEAT/VeriFactu, auditoría legal, validación de protección de datos ni aceptación de producción.


## 8. Verificaciones adicionales posteriores al primer borrador

- Se volvió a enumerar la raíz de la biblioteca fiscal correcta. La lista visible contiene las carpetas históricas `01`, `02`, `03`, `04`, `06` y `08`; no aparece `_QA_SINTETICO` ni la zona raw propuesta. No se crearon carpetas durante esta evaluación.
- El workflow Backend offline quality gates del HEAD `656462ee480c489f68b5bf51251ca400792027c1` terminó SUCCESS (run 48763350731). Sus pasos de auditoría de dependencias, Layer 1, Layer 2, suite completa, verificadores SDK y ESLint finalizaron SUCCESS. Secret scanning del mismo HEAD también SUCCESS (run 48763350754).
- La PR #1090 contiene este informe y ha disparado sus propios workflows; el resultado de esos workflows queda pendiente de su finalización. No se declara CI de #1090 como PASS hasta verificarlo.
- El HEAD `656462e` y su CI validan código y pruebas offline; no cambian la conclusión sobre la ausencia de pruebas Wix Runtime y SharePoint real.
