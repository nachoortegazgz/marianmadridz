# Checklist de cierre — Capa Externa Wix → SharePoint

**Fecha de revisión:** 2026-12-13  
**Estado global:** EN CURSO · E2E y habilitación externa NO-GO  
**Fuente operativa de estado:** [STATE-NOW](STATE-NOW.md).  
**Documento de inicio/arquitectura:** [Dossier operativo maestro — Capa Externa](architecture/CAPA-EXTERNA-MASTER-DOSSIER.md).  
**Decisión vinculante:** [ADR de registro fuente atómico](architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md).  
**Mapa físico canónico:** [Mapa de ocho raíces](architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md).

> Este checklist es el plan único de cierre de la capa externa. No redefine la arquitectura ni duplica el estado vivo: registra los criterios de aceptación y enlaza las referencias rectoras. Marcar una casilla solo cuando exista evidencia reproducible con fecha, recurso, identidad y SHA/ejecución aplicables.

## 1. Esquema canónico e invariantes

- [x] Un único sitio SharePoint del proyecto: `MarianMadridCumplimiento`.
- [x] Una única biblioteca: `MarianMadrid_RegistroFiscal`.
- [x] Ocho raíces lógicas exactas; no existe una novena raíz QA.
- [x] Sitio QA externo y biblioteca `Documentos`/`Documents` revocados como destinos del proyecto.
- [x] Wix es origen de hechos; SharePoint conserva copias fuente y documentos originales.
- [x] La gestoría/contable transforma RAW y genera derivados en zona separada.
- [x] Power Automate no será escritor RAW ni transformador de fuentes.
- [ ] Documentos operativos, matrices y runbooks restantes alineados con este esquema; retirar o marcar como supersedidas las instrucciones ejecutables antiguas sin borrar evidencias históricas.

### Ocho raíces aprobadas

1. `01_Facturacion_Emitida`
2. `02_Facturacion_Recibida_Proveedores`
3. `03_Cierres_Z_Diarios`
4. `04_Libros_Registro_AEAT`
5. `05_Paquetes_Gestoria_Trimestral` — exclusivamente derivados profesionales.
6. `06_Inventario_y_Stock` — incluye fuentes RAW de inventario.
7. `07_Laboral_RD8_2019` — fuentes laborales con ACL diferenciada.
8. `08_Auditoria_y_Trazabilidad` — incluye eventos RAW operativos.

No crear `09_Eventos_Operativos_Raw`. `_QA_SINTETICO` es una subcarpeta dentro de la raíz funcional correspondiente, nunca una raíz de primer nivel. No mover, renombrar ni reclasificar históricos.

## 2. Inventario P0 de fuentes y productores

**Criterio de cierre:** cada hecho/documento tiene una fuente autoritativa identificada, productor real, transición, ID original, payload disponible, relación con otros hechos y cobertura de exportación. Un resumen o proyección no sustituye al registro nativo.

- [ ] Reservas / Bookings: eventos y transiciones, IDs, cancelaciones y cambios.
- [ ] Pedidos / Wix Stores-eCommerce: pedido, líneas, cambios de estado y documentos asociados.
- [ ] Pagos: intentos, autorización, captura, transacción, liquidación y fallos, separados.
- [ ] TPV: intención, líneas, parciales, confirmación, ticket y vínculo con pedido/transacción.
- [ ] Caja: movimientos, secuencia, apertura, arqueo, cierre y rectificaciones.
- [ ] Facturas emitidas/recibidas: documento original, emisión/recepción, rectificativas y anexos.
- [ ] Devoluciones/reembolsos: solicitud, aceptación, ejecución, fallo y reversión.
- [ ] Inventario/stock: fuentes nativas, movimientos, ajustes y recuentos.
- [ ] Jornada laboral: fichajes, correcciones, identidad, secuencia y permisos específicos.
- [ ] Documentos adjuntos y eventos de auditoría: bytes originales, MIME, tamaño, procedencia y hash.

Referencias: [Inventario P0](audits/RAW-SOURCE-P0-INVENTORY-2026-12-11.md), [matriz Wix–SharePoint](architecture/WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX.md), [contratos de eventos](architecture/RAW-SOURCE-EVENT-CONTRACTS.md).

## 3. Contratos RAW P0

- [ ] JSON Schema versionado por dominio y sobre común.
- [ ] Conservar el tipo, nombre, valor, precisión y estructura del payload fuente.
- [ ] Distinguir campo ausente de `null`; no introducir defaults ni valores inferidos.
- [ ] Distinguir `occurredAt`, `recordedAt` y `exportedAt`.
- [ ] Preservar IDs, revisiones y relaciones que realmente proporcione la fuente.
- [ ] Documentar política de minimización por categoría, con revisión de privacidad; no alterar el registro de origen.
- [ ] Documentos: copia byte a byte; MIME, tamaño y SHA-256 sobre bytes originales.
- [ ] Tests de contrato, round-trip y comparación origen/destino por dominio.
- [ ] Pruebas negativas: no cálculo, clasificación fiscal, redondeo, truncado, agregación ni sustitución semántica en el canal RAW.

**Regla de aceptación:** un evento original por registro/facto; no consolidar eventos distintos. Una corrección es un nuevo evento/documento relacionado, nunca una sobrescritura de la fuente.

## 4. Wix CMS, outbox y escritor

- [ ] Reconciliar el esquema físico de `RawSourceOutbox` con el envelope/adaptador: la colección observada usa `payload` OBJECT; no asumir campos `rawEnvelope`/`rawPayload` separados.
- [ ] Completar call graph de productores reales por dominio y conectar solo los productores aprobados.
- [ ] Separar el canal RAW del exportador C3/paquetes derivados.
- [ ] Idempotencia por evento y versión; consulta previa al destino tras timeout incierto.
- [ ] Escritura create-only/no-overwrite; no editar ni borrar fuentes existentes.
- [ ] Ledger técnico separado para intentos, IDs Graph, estado, errores, checksum y read-back.
- [ ] Reintentos seguros, recuperación explícita y errores observables; ningún rechazo o pérdida silenciosa.
- [ ] Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true` hasta superar todos los gates y obtener autorización expresa.
- [ ] Confirmar que no hay cron/job ni segundo escritor RAW en Power Automate.

Referencia: [plan de acción RAW](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md).

## 5. SharePoint: estructura, ACL y gobierno P1

### Destino exacto

- Sitio: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`
- Biblioteca: `MarianMadrid_RegistroFiscal`
- Drive ID canónico: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`

### Aprovisionamiento y rutas

- [ ] Confirmar por lectura Graph las ocho raíces y todas las subcarpetas requeridas; el inventario más reciente documenta seis raíces físicas y deja 05 y 07 pendientes.
- [ ] Crear carpetas solo mediante operación que acepte explícitamente el drive ID canónico. No usar operaciones path-based que puedan caer en la biblioteca predeterminada `Documentos`.
- [ ] Provisionar las ubicaciones QA previstas dentro de sus raíces funcionales, sin crear una raíz adicional.
- [ ] Comprobar cada ruta, tipo de elemento e ID devuelto mediante read-back.
- [ ] No mover, renombrar, borrar ni modificar históricos.

### ACL y principales

- [ ] Verificar ACL efectivas actuales de `admin@marianmadrid.es` y `marian@marianmadrid.onmicrosoft.com` en el sitio/biblioteca canónicos.
- [ ] Verificar el grant app-only `Sites.Selected: write` específicamente sobre `MarianMadridCumplimiento`; el grant del sitio QA revocado no sirve como evidencia.
- [ ] Acordar y aplicar mínimo privilegio: gestor lectura RAW y escritura solo en derivados; aplicación solo operaciones necesarias de alta/read-back; separar acceso laboral.
- [ ] Comprobar herencia, grupos y principales heredados antes de romper herencia o retirar permisos.
- [ ] Probar acceso permitido y denegado con cada identidad; guardar evidencia sin tokens ni datos personales innecesarios.
- [ ] Verificar versionado, auditoría, retención, DLP, recuperación y protección frente a borrado; no declarar inmutabilidad sin prueba.
- [ ] Confirmar con gestoría el acceso directo y su responsabilidad sobre los derivados.

**Identidad prevista del gestor:** usar el contacto que el propietario designó en la conversación del proyecto. No incluir teléfono ni datos personales en esta documentación pública del repositorio. La invitación y el permiso efectivo requieren comprobación, no se presumen.

## 6. QA sintético y separación de datos

- [ ] Wix continúa en Preview/test con pasarela desconectada y sin actividad comercial real hasta despliegue, según confirmación del propietario.
- [ ] Cada fixture/registro de prueba está marcado explícitamente como sintético y ligado a un `testRunId`.
- [ ] Confirmar aislamiento efectivo de Preview/sandbox y efectos nativos antes de pruebas con escritura.
- [ ] Las cuatro ubicaciones sintéticas previstas (C3, inventario, laboral y auditoría/RAW) existen en la biblioteca canónica.
- [ ] Cada ubicación QA tiene ACL propia verificada; ningún acceso heredado no deseado permite leer/escribir datos ajenos.
- [ ] Pruebas CRUD, si se autorizan durante desarrollo, se limitan a datos sintéticos aislados; nunca a históricos.
- [ ] No se ejecutan cobros, notificaciones reales, remisiones AEAT ni automatizaciones de negocio en QA.

Rutas QA objetivo y ubicación detallada: [mapa de ocho raíces](architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md). La existencia física y ACL de estas carpetas no se consideran completadas hasta su lectura/verificación.

## 7. E2E sintético y evidencia de integridad P1

- [ ] Token app-only adquirido desde el contexto Wix Runtime con principal y audiencia correctos.
- [ ] Enviar un evento sintético por dominio representativo al drive exacto.
- [ ] Confirmar create-only y ausencia de sobrescritura.
- [ ] Leer el objeto creado desde SharePoint.
- [ ] Comparar bytes/payload y SHA-256 preenvío vs read-back.
- [ ] Verificar IDs, correlación, idempotencia, duplicados, reintentos y timeout incierto.
- [ ] Probar denegaciones ACL y separación laboral.
- [ ] Registrar request/response anonimizado, fecha, entorno, identidad, IDs y SHA de código.
- [ ] Repetir read-back tras reintento para demostrar que no crea duplicados.
- [ ] Mantener el latch read-only si cualquier comprobación falla o no puede reproducirse.

## 8. Power Automate

- [ ] Inventariar los flujos existentes PA-01…PA-05 en el entorno/solución real; las conexiones autenticadas no prueban que los flujos estén desplegados.
- [ ] Registrar trigger, conexión, propietario, acciones, variables, referencias, permisos, estado y última ejecución.
- [ ] Corregir todo destino SharePoint para que use exclusivamente `MarianMadrid_RegistroFiscal`.
- [ ] Definir PA como validación de recepción técnica, alertas, tareas y estado auxiliar.
- [ ] Añadir pruebas negativas que demuestren que PA no altera payload RAW, no escribe un segundo original y no devuelve cambios a Wix.
- [ ] Desplegar/activar cada flujo solo después de revisión, prueba sintética y autorización.

Referencia: [diseño de flujos Power Automate](architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md).

## 9. Aceptación profesional, normativa y operación P2

- [ ] Gestoría acepta por escrito estructura de fuentes, nomenclatura, formatos derivados, acuses y ciclo de revisión.
- [ ] Cada derivado identifica fuentes/versiones, periodo, autor, fecha, reglas y estado.
- [ ] Asesoría confirma forma jurídica, actividad, régimen fiscal y obligaciones aplicables (facturación, SIF/VERI*FACTU, SII, libros, conservación y laboral).
- [ ] Privacidad valida finalidad, base jurídica, minimización, categorías especiales, accesos, encargados y retención.
- [ ] Procedimientos de restauración, incidencias, revocación de acceso y continuidad documentados.
- [ ] Propietario autoriza expresamente la transición a producción después de presentar evidencias y riesgos residuales.

## 10. Criterios de cierre global

La capa externa solo puede declararse **COMPLETADA PARA PRUEBAS CONTROLADAS** cuando:
1. Inventario y contratos RAW cubren todos los dominios en alcance.
2. El escritor preserva payloads/documentos originales y supera tests de contrato.
3. Estructura QA y ACL están verificadas en la biblioteca canónica.
4. App-only y permisos efectivos funcionan en el sitio canónico.
5. E2E Wix Runtime → Graph → SharePoint → read-back SHA-256 pasa con datos sintéticos.
6. Power Automate está inventariado y no actúa como escritor RAW.
7. Documentación, evidencias y rollback están actualizados.

La capa externa solo puede declararse **APTA PARA PRODUCCIÓN** después de aceptación de gestoría, revisión legal/privacidad, gobierno de retención/auditoría, validación de efectos externos y autorización expresa del propietario.

## 11. Referencias de trabajo

- [Dossier operativo maestro — Capa Externa](architecture/CAPA-EXTERNA-MASTER-DOSSIER.md)
- [ADR raw-source vinculante](architecture/ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md)
- [Mapa físico de ocho raíces](architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md)
- [Matriz Wix–SharePoint](architecture/WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX.md)
- [Contratos de eventos RAW](architecture/RAW-SOURCE-EVENT-CONTRACTS.md)
- [Plan de acción RAW](architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md)
- [Arquitectura física SharePoint](architecture/SHAREPOINT-REAL-ARCHITECTURE.md)
- [Diseño Power Automate](architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md)
- [Política QA](QA-TESTING-POLICY.md)
- [Política documental](DOCUMENTATION-POLICY.md)
- [Estado vivo](STATE-NOW.md)

---
**Regla de mantenimiento:** actualizar este checklist solo cuando cambie el criterio de aceptación. Los resultados, fechas, SHA, ejecuciones, ACL y bloqueos se registran en `STATE-NOW.md` y en auditorías fechadas enlazadas; no marcar aquí una casilla sin enlazar evidencia.

## Ronda 3 — estado verificado (2026-12-13)

- **PROVISIONED:** ocho raíces físicas exactas en `MarianMadrid_RegistroFiscal`.
- **P0:** cinco raíces heredan Members write; tres tienen ACL directa/única con roles diferentes. No se ha modificado ACL.
- **PLANNED / NOT PROVISIONED:** cuatro `_QA_SINTETICO` anidados en 05/06/07/08.
- **E2E:** publicado es el runtime objetivo. No usar Preview como E2E; el workflow publicado disponible solo es smoke anónimo read-only.
- **Ruta RAW:** `syntheticQaPath()` corregida en rama para insertar QA tras la carpeta RAW base; tests PASS en CI offline SHA `cf604e8f6c1a8b30f13ec9b4bd905bbcf9c2cce3`.
- **Provisionador:** plan-only por defecto, `-Execute`, `-WhatIf`, harness PowerShell offline de idempotencia/no-toque histórico PASS en CI run `49126692353`. El script QA antiguo está retirado y fail-closed.
- **Normativa:** ver [auditoría Ronda 3](audits/2026-12-13-ROUND3-EXTERNAL-LAYER-M365-READONLY.md), que separa plazos mercantiles, fiscales y laborales y propone etiquetas Purview distintas.
