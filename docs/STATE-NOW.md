# Estado operativo único — Marian Madrid

**Fecha de consolidación propuesta:** 2026-12-13  
**Repositorio:** `nachoortegazgz/marianmadridz` · base `main` @ `2493206648305e69bdc20925584af006264f3ce8`  
**Rama de consolidación:** `fix/canonical-qa-sharepoint-schema` · PR #1294 abierta, pendiente de merge. Este documento pasa a ser el estado operativo de `main` cuando la PR se integre.  
**Estado de release:** **NO-GO** hasta superar los gates de Runtime, M365, fiscalidad y operación.

> Este archivo es la única fuente del estado operativo vivo. Las auditorías fechadas conservan evidencia histórica, pero no son instrucciones vigentes cuando contradicen este documento, [AI-ENTRYPOINT](AI-ENTRYPOINT.md), [PROJECT-CANON](PROJECT-CANON.md) o [QA-TESTING-POLICY](QA-TESTING-POLICY.md).

## 0. Baseline funcional histórica y restricciones de dominio

**Baseline funcional previo a barreras de seguridad verificado:** `b4c6b495c49b4bcf462686b06608d0c91e8d7220`. Esta referencia es histórica; no representa el HEAD actual ni acredita sincronización con Wix Runtime.

- **[Verificado en código]** Los pagos de reservas online mediante `cajas.web.js::registerBookingPayment()` y TPV v3 escriben en la misma colección física `MovimientosCaja`, pero usan contratos distintos. El writer legacy conserva su transacción fiscal/proyección `CajaActual`; TPV v3 emplea su propia secuencia, hash y lock append-only. No hay dos colecciones físicas ni una caja unificada.
- **[No comprobado]** No se ha ejecutado Wix Editor Preview/Runtime, no se ha verificado read-back CMS, no se ha publicado/sincronizado Velo y el HTTP 404 del smoke público no tiene causa confirmada. Release comercial permanece **NO-GO**.

## 1. Destinos canónicos e invariantes

- Wix: usar exclusivamente el sitio actual, en modo Preview/test. El propietario confirma sandbox en colecciones, pasarela desconectada y ausencia de actividad real hasta despliegue. Toda prueba debe usar registros sintéticos explícitamente marcados.
- SharePoint: único sitio `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`; Site ID `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Única biblioteca: `MarianMadrid_RegistroFiscal`; Drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- Prohibidos como destino de este proyecto: biblioteca `Documentos` y sitio `marianmadrid-QA-Sintetico-Integraciones`. No usar IDs, permisos ni grants de esos recursos.
- Ocho raíces funcionales: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019`, `08_Auditoria_y_Trazabilidad`. No crear `09_Eventos_Operativos_Raw`.
- `_QA_SINTETICO` es subcarpeta dentro de la raíz funcional correspondiente; no es una novena raíz. Las rutas implementadas están enumeradas en [QA-TESTING-POLICY](QA-TESTING-POLICY.md).
- RAW contiene datos atómicos originales sin cálculo, clasificación ni transformación semántica por la integración. Gestoría/contable transforma RAW y genera derivados en zonas separadas. La raíz 05 es solo derivados, nunca envelopes RAW.
- No mover, reclasificar ni borrar históricos. No habilitar producción, cargos, pagos, notificaciones externas ni remisiones AEAT durante QA.

## 2. Código y repositorio

- La corrección de transporte RAW de PR #1293 está integrada en `main` mediante squash: commit `2493206648305e69bdc20925584af006264f3ce8`. El transporte usa `GRAPH_SITE_ID` y `GRAPH_DRIVE_ID`, valida el drive fiscal y resuelve las rutas sintéticas bajo `MarianMadrid_RegistroFiscal`.
- `EXTERNAL_INTEGRATION_READ_ONLY=true` permanece activo. El latch bloquea escrituras externas.
- El provisionador anterior `Provision-MarianaMadridRawQaTree.ps1` apuntaba a un sitio/drive y biblioteca incorrectos. Esta corrección lo sustituye por validación explícita de Site ID y Drive ID canónicos y cuatro rutas compatibles con el código.
- Los contratos RAW mantienen `schemaVersion=1.0.0`; `contentChecksum` es metadato de outbox/recibo, no transformación del envelope. Verificar productores y consumidores antes de ampliar el esquema.

## 3. SharePoint — estado físico y ACL

**Verificación de solo lectura ejecutada en esta sesión (2026-12-13):** se consultaron los cuatro padres directamente por el Drive ID canónico. `05_Paquetes_Gestoria_Trimestral` contiene `2026-T4` y no `_QA_SINTETICO`; `06_Inventario_y_Stock` contiene `03_Fuentes_Atomicas_Raw` y no `_QA_SINTETICO`; `07_Laboral_RD8_2019` contiene `01_Fuentes_Atomicas_Raw` y `2026`, pero no `_QA_SINTETICO`; `08_Auditoria_y_Trazabilidad` contiene `01_Fuentes_Atomicas_Raw` y carpetas de auditoría, pero no `_QA_SINTETICO`. Las cuatro rutas QA siguen ausentes. No se creó ni modificó contenido. No declarar el árbol QA provisionado hasta ejecutar el provisionador corregido y leer de vuelta los once destinos terminales.

Raíces QA y destinos terminales: cuatro carpetas `_QA_SINTETICO` (bajo 05, 06, 07 y 08) y once destinos terminales para el periodo mensual. C3: `05_Paquetes_Gestoria_Trimestral/_QA_SINTETICO`. RAW inventario: `06_Inventario_y_Stock/_QA_SINTETICO/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/{AAAA}/{MM}`. RAW laboral: `07_Laboral_RD8_2019/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/{AAAA}/Registros_Horarios_Mensuales/{MM}`. Los ocho dominios operativos se crean bajo `08_Auditoria_y_Trazabilidad/_QA_SINTETICO/01_Fuentes_Atomicas_Raw/{dominio}/{AAAA}/{MM}`. El provisionador usa por defecto 2026/12.

- Lectura de permisos de solo lectura sobre las cuatro raíces (cuenta `admin@marianmadrid.es`): 05 devolvió Owners y una entrada `existingAccess/read`; 06 devolvió Owners, Visitors/read, Members/write y `existingAccess/read`; 07 devolvió Owners y `existingAccess/read`; 08 devolvió Owners, Members/read y `existingAccess/read`. Los resultados no acreditan ACL únicas ni el acceso directo del gestor o del principal app-only; tampoco permiten inferir de forma concluyente la herencia. No modificar estos permisos sin inventario completo.
- La cuenta administrativa SharePoint y la cuenta primaria fueron reconectadas por el propietario; no repetir consentimiento ni reconexión sin cambio de principal/tenant.
- El grant `Sites.Selected` confirmado anteriormente pertenecía a otro sitio; no demuestra grant para `MarianMadridCumplimiento`.
- ACL efectivas, ACL únicas en las cuatro rutas y grant app-only del sitio canónico siguen **pendientes de verificación**. No usar `invite_item_recipients` para romper herencia ni retirar permisos heredados sin inventario completo de identidades.
- La herramienta de creación por ruta del conector resuelve la biblioteca predeterminada y no permite seleccionar el drive fiscal; no utilizarla. El provisionador PowerShell corregido usa Graph con el Drive ID explícito, pero su ejecución contra el tenant aún no está acreditada.

## 4. Wix RAW y Power Automate

- `RawSourceOutbox` existe en el sitio Wix actual, revisión 1; conteo cero en la última lectura documentada. El esquema real usa `payload` OBJECT y contiene `contentChecksum`; el adaptador debe reconciliarse con `rawEnvelope.js` antes de conectar productores.
- No se ha acreditado wiring de productores Runtime, token app-only desde Wix, escritura SharePoint, read-back ni SHA-256 E2E.
- Power Automate Management, Power Platform Admin V2 y SharePoint aparecen conectados según confirmación del propietario. Esto no demuestra PA-01…PA-05 creados, configurados, habilitados o ejecutándose. No se ha acreditado despliegue de esos flujos.
- Power Automate no será segundo escritor RAW. Los flujos de documentos derivados/avisos solo se activarán tras validar fuente, destinatarios, conexiones y efectos.

## 5. Checklist consolidada de cierre

### P0 — obligatorio antes de E2E RAW
- [ ] Ejecutar el provisionador corregido en la cuenta administrativa y comprobar lectura de las cuatro rutas en el Drive ID canónico.
- [ ] Configurar y verificar ACL específicas de QA; comprobar acceso del gestor y preservar acceso administrativo/operativo.
- [ ] Confirmar grant app-only `Sites.Selected: write` para el sitio canónico y obtener token desde Wix Runtime.
- [ ] Inventariar productores de reservas, pedidos, pagos, TPV, caja, facturas, devoluciones, inventario, documentos y jornada laboral.
- [ ] Contratos originales por dominio; comprobar que no se calcula, clasifica, normaliza semánticamente ni pierde información antes del almacenamiento.
- [ ] Reconciliar `RawSourceOutbox` y adaptador con el envelope v1 sin modificar registros ni históricos.
- [ ] Conectar productores Wix Runtime y verificar idempotencia, reintentos, correlación y errores recuperables.
- [ ] Con autorización E2E, ejecutar registro sintético Wix Preview → SharePoint → read-back → SHA-256.

### P1 — operación segura
- [ ] Inventariar y desplegar PA-01…PA-05 según diseño vigente; verificar connection references, permisos, recurrencia y tratamiento de errores.
- [ ] Separar físicamente RAW y derivados, sin mover históricos.
- [ ] Validar retención, auditoría, protección de borrado y matriz de permisos para gestoría, administración, cuentas operativas y aplicación.
- [ ] Verificar notificaciones con destinatario QA autorizado; mantener pagos reales y remisiones AEAT desactivados.

### P2 — aceptación profesional y despliegue
- [ ] Acordar con gestoría formatos de trabajo y documentos derivados.
- [ ] Completar Runtime E2E de reservas, carrito/pedidos, pagos sandbox, TPV, caja, facturación, devoluciones, inventario y jornada laboral.
- [ ] Resolver deuda de seguridad, concurrencia y dependencias; revisar resultados CI sobre SHA exacto.
- [ ] Ejecutar checklist de release, aceptación profesional y autorización explícita de despliegue.

## 6. Criterio de pausa y reanudación

El hito documental de alineación QA solo se considera completado cuando el PR de esta corrección esté revisado y fusionado. El hito físico M365 permanece abierto hasta ejecutar el script y verificar las cuatro rutas/ACL. Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` hasta que todos los gates P0 estén demostrados y exista autorización expresa para E2E.
