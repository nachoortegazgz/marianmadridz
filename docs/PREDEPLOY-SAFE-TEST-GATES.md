# Puerta de pruebas seguras predespliegue

**Corte:** 2026-12-11 16:40 CET  
**Estado global:** NO-GO para despliegue comercial/fiscal y para activar writers externos.  
**Autoridad:** Wix es SSOT de operaciones y datos nativos; GitHub gobierna código versionado; SharePoint custodia copias/evidencias. Este documento es una puerta de control, no una autorización de producción.

## 1. Estado verificado en este corte

| Área | Evidencia | Estado |
|---|---|---|
| Wix | Sitio Draft; no hay SHA de GitHub acreditado como sincronizado/desplegado | BLOQUEADO para E2E Runtime |
| CI | PR #1101 registró una ejecución completa anterior: 140 suites, 1.233 PASS, 0 FAIL; verificadores SDK, ESLint y secret scan SUCCESS. Nuevo run backend #48816232800 estaba `in_progress` a las 16:40 CET | Revalidar en HEAD actual |
| Wix Runtime | 3 fixtures Bookings demo y 3 proyecciones CMS leídas 3/3; no se ejecutó la saga Velo ni flujo UI | Parcial / read-only |
| Caja/TPV | CajaActual PRUEBA/OPEN/ONLINE, 300 EUR; falta proyección canónica `conceptOperations.tpvRuntime`; no abrir sesión hasta migración QA aprobada | BLOQUEADO |
| SharePoint | Biblioteca `MarianMadrid_RegistroFiscal` y carpeta `08_Auditoria_y_Trazabilidad` localizadas. Permisos efectivos observados: Owners=owner; Integrantes=read | Solo lectura |
| Raw Wix→SharePoint | PR #1104 propone router calendario AAAA/MM, pero no crea carpetas ni realiza Graph writes | Código aislado; E2E pendiente |
| Fiscal AEAT | `AeatFiscalLedger` y `AeatFiscalOutbox` ausentes en CMS live; singleton `CONFIG_SISTEMA_FISCAL` ausente; no hay respuesta AEAT real | NO-GO |
| Jornada | Writer `RegistrosHorariosStaff` deshabilitado; 0 registros observados | NO-GO |
| Hardware/PSP | Impresora, cajón, datáfono, conciliación bancaria y liquidaciones PSP no acreditados | Pendiente |

**Importante:** una suite offline verde valida código aislado y contratos; no prueba que ese SHA esté sincronizado en Wix, que Velo lo ejecute, que CMS persista, ni que SharePoint/AEAT acepten operaciones.

## 2. Alcance permitido ahora

1. Revisiones estáticas, unitarias, contractuales y de integración con dobles locales.
2. Smoke del dominio público exclusivamente GET/read-only, sin autenticación que escriba ni formularios.
3. Lecturas Wix API/CMS consistentes y limitadas a metadatos/conteos o fixtures identificados.
4. Pruebas con fixtures `demo=true`, `recordNature=PRUEBA`, sin datos de clientes, sin email/teléfono, sin checkout, sin cobro y con notificaciones desactivadas.
5. Validación de XML/XSD, hash, QR y firma con vectores sintéticos offline; nunca remitir a AEAT en esta fase.
6. SharePoint: inspección de estructura y permisos en lectura. No crear, mover, reemplazar ni borrar contenido hasta que ACL QA separada esté verificada y el permiso efectivo de escritura se haya aprobado.

## 3. Prohibiciones de prueba

- No ejecutar ventas, cobros, devoluciones, reembolsos, reservas de clientes, notificaciones ni SMS.
- No ejecutar Ticket X/Cierre Z, jobs globales, cron, reconciliación automática ni compensaciones pendientes.
- No activar `LEDGER_WRITES_ENABLED`, `ACCOUNTING_LEDGER_WRITES_ENABLED`, `STAFF_CLOCKING_CONFIG.WRITES_ENABLED`, `FISCAL_RUNTIME_POLICY` ni flags de entrega externa como atajo de pruebas.
- No crear ni corregir `CONFIG_SISTEMA_FISCAL`, colecciones AEAT, asientos PGC, movimientos ni fichajes en LIVE sin cambio aprobado, migración reversible y read-back.
- No usar datos históricos reales como fixtures ni inferir operaciones fiscales a partir de reservas/contactos.
- No instalar secretos, certificados, permisos Graph amplios, servicios Render con coste o recursos de producción como parte de una prueba.
- No sincronizar ni publicar código Wix desde GitHub sin verificar el diff, el SHA y el entorno de destino.

## 4. Secuencia de cierre

### Gate A — baseline y CI
- Fijar SHA exacto de `main` y de cada PR.
- Ejecutar Layer 1, Layer 2, suite completa, verificadores SDK, ESLint, secret scan y tests del gateway AEAT.
- Confirmar que todos los checks pertenecen al mismo SHA y no son runs cancelados/antiguos.
- No fusionar PR divergentes ni usar resultados de una rama como prueba de otra.

### Gate B — Wix Draft/Preview
- Acreditar sincronización del SHA aprobado con Wix Draft.
- Ejecutar primero smoke público read-only.
- Ejecutar WebMethods autenticados solo con fixture sintético aislado; comprobar autorización, validación, idempotencia, locks y errores fail-closed.
- Hacer read-back de cada fixture y correlacionar IDs/traceId; no crear operaciones económicas reales.

### Gate C — CMS QA
- Separar explícitamente fixtures QA de LIVE y demostrar ACL de colección, dominio y writer.
- Probar alta, duplicado/idempotencia, fallo parcial, retry, timeout, concurrencia, read-back y recuperación.
- Mantener ledgers append-only; verificar que la compensación genera un nuevo evento y nunca sobrescribe el original.
- No habilitar writers LIVE para demostrar que funcionan.

### Gate D — SharePoint QA
- Crear/validar un espacio QA con herencia y grupos separados de los documentos fiscales reales.
- Verificar permiso site-specific mínimo `Sites.Selected`, token app-only y destino exacto.
- Ejecutar un único paquete sintético con SHA-256; leer el mismo archivo/metadata de vuelta y comparar hash, tamaño, exportId, artifactId y traceId.
- Repetir la misma entrega para comprobar idempotencia; probar timeout/conflicto y cuarentena.
- Borrar la carpeta temporal solo tras verificar que contiene exclusivamente el fixture y conservar evidencia del borrado.
- No usar la biblioteca fiscal real como zona de ensayo mientras Integrantes solo tenga lectura.

### Gate E — AEAT TEST_EXTERNAL
- Provisionar contratos y colecciones CMS únicamente después de revisar esquema, índices únicos, permisos backend, migración y rollback.
- Completar configuración fiscal del emisor con fuente documental y aprobación; nunca inventar NIF/dirección/serie.
- Verificar certificado de pruebas, mTLS, secretos y gateway sin exponer valores.
- Ejecutar validación XSD y pruebas de firma/hash/QR offline; después, remisión TEST_EXTERNAL autorizada y conciliación ConsultaLR.
- Ninguna respuesta simulada equivale a aceptación de AEAT. PRODUCTION permanece bloqueado.

### Gate F — aceptación de negocio y despliegue
- Conciliar Bookings, Orders, TPV, caja, refunds, facturas, IVA, contabilidad, jornada e inventario con sus fuentes nativas.
- Resolver discrepancias documentadas y operaciones pendientes antes de ejecutar cierres.
- Obtener validación de gestoría/asesoría y aceptación del responsable.
- Publicar solo con checklist firmada, rollback probado, monitorización y confirmación de entorno.

## 5. Criterios de salida

No marcar PREDEPLOY READY hasta que:
- todos los checks CI requeridos estén verdes en el mismo SHA;
- Wix Draft/Preview ejecute el SHA esperado y los read-backs coincidan;
- fixtures sintéticos estén aislados de LIVE y las pruebas de fallo/idempotencia pasen;
- SharePoint QA demuestre ACL, upload/read-back SHA-256 y cero duplicados;
- AEAT TEST_EXTERNAL valide el circuito de pruebas sin confundirlo con producción;
- los gaps legales/contables/laborales tengan fuente, responsable y criterio de aceptación;
- no existan bloqueos P0 abiertos ni cambios sin trazabilidad.

## 6. Registro de cambios de esta sesión

- Consultado estado de PRs y Actions en GitHub; no se ha modificado `main`.
- Consultado SharePoint: sitio, drives, carpeta de auditoría y permisos. La carpeta `08_Auditoria_y_Trazabilidad` hereda `Integrantes=read`; por ello no se ha intentado escribir en la biblioteca.
- No se han leído valores de secretos ni tokens.
- No se han modificado Wix CMS, reservas, pagos, pedidos, ledgers, SharePoint, ACL, Graph grants, automatizaciones, Render ni AEAT.
- Próximo trabajo seguro: cerrar CI del SHA candidato, mantener PRs aisladas y preparar/validar ACL QA antes de cualquier E2E con escrituras.

## 7. Fuentes internas

- `docs/STATE-NOW.md` — estado e historial con corte previo; revalidar antes de usar snapshots antiguos.
- `docs/QA-TESTING-POLICY.md` — efectos externos y aislamiento.
- `docs/RELEASE-READINESS.md` — criterios de release.
- `docs/architecture/SHAREPOINT-REAL-ARCHITECTURE.md` — modelo de custodia.
- `docs/architecture/RAW-SOURCE-EVENT-CONTRACTS.md` — contrato de eventos fuente.
- `docs/integraciones/AEAT-CMS-COLLECTIONS-PROVISIONING.md` — provisión pendiente AEAT.
- `docs/audits/WIX-DESTINATION-SOURCE-FIELD-LINEAGE-2026-12-11.md` — linaje Wix→destinos.
