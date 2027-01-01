# Dossier de continuidad técnica y operativa — Marian Madrid

**Tipo:** contexto de proyecto y guía de continuidad; no es fuente de estado ni contrato ejecutable.  
**Preparado:** 2026-12-25.  
**Repositorio:** `nachoortegazgz/marianmadridz`.  
**Plataforma:** Wix Editor clásico + Velo + JavaScript SDK V2.  
**Sitio:** https://www.marianmadrid.es/

> **Precedencia obligatoria:** propietario y autorizaciones → documentación oficial vigente y normativa aplicable → contratos canónicos del repositorio → código del SHA inspeccionado → lecturas actuales de tenant → CI/Runtime/E2E según su alcance → documentación histórica. Este es el dossier transversal único de continuidad; no reemplaza `STATE-NOW.md`, contratos de dominio, políticas QA ni gates de release. Los handoffs y dossiers fechados anteriores se conservan como evidencia histórica, no como instrucciones vigentes. Ante cualquier contradicción, prevalece la fuente de mayor autoridad y se corrige este documento.

## 1. Propósito y alcance

El proyecto mantiene una plataforma empresarial existente sobre Wix. El objetivo es consolidar circuitos operativos fiables, seguros, trazables y mantenibles, no reconstruir módulos ni introducir arquitecturas paralelas sin causa demostrada.

Áreas de negocio relevantes:
- Reservas y servicios con Wix Bookings.
- Catálogo y productos con Wix Stores cuando corresponda.
- Identidad y miembros con Wix Members.
- TPV, ventas, caja, movimientos, devoluciones y cierres mediante lógica propia Velo.
- Contabilidad/fiscalidad dentro de sus contratos y gates separados.
- Evidencias documentales e integración Microsoft 365/SharePoint.

El estado de cada área, sus pendientes y la decisión de release se consultan exclusivamente en [STATE-NOW](STATE-NOW.md), [REQUIREMENT-TRACEABILITY](REQUIREMENT-TRACEABILITY.md) y [RELEASE-READINESS](RELEASE-READINESS.md).

## 2. Gobierno y sistemas de registro

| Dominio | Autoridad / fuente de verdad |
|---|---|
| Objetivos, alcance y autorización | Propietario |
| Reservas, servicios y disponibilidad nativa | Wix Bookings |
| Productos y catálogo nativo | Wix Stores |
| Identidad y roles Wix | Wix Members |
| Código y cambios versionados | GitHub: rama + SHA |
| Entidades propias | Wix CMS y writers/repositorios canónicos |
| Pagos y pedidos nativos | Wix eCommerce / proveedor autorizado, según contrato |
| Reglas de negocio propias | Backend Velo |
| Configuración y permisos efectivos | Lectura actual del tenant/proveedor |
| Evidencia de ejecución | CI, Runtime, E2E; cada uno acredita solo su capa |
| Custodia documental | SharePoint / Microsoft 365 |

GitHub no demuestra que un SHA esté sincronizado con Wix Editor ni desplegado. SharePoint es custodia documental/evidencial y no sustituye la autoridad transaccional de Wix. Power Automate se limita a los usos expresamente aprobados por los contratos vigentes.

## 3. Arquitectura y principios de integración

La separación conceptual de trabajo es:

1. **Fundación transversal:** identidad, autorización server-side, validación, persistencia, idempotencia, locks, correlación, errores y auditoría.
2. **Operaciones Wix:** Bookings, Stores, Members y eCommerce en sus dominios nativos.
3. **Operaciones propias:** TPV/caja y entidades CMS propias, con backend Velo y repositorios canónicos.
4. **Observabilidad y evidencia:** CI, pruebas Runtime/E2E, conciliación y custodia documental.

Para cada flujo se debe trazar productor → contrato → consumidores → writer → persistencia → read-back → conciliación. No asumir transacciones multi-documento en Wix Data. No crear un segundo ledger, writer, colección, reader, permiso o fuente de verdad para resolver un síntoma.

## 4. Invariantes de reservas

- **F1** es la reserva visible, comercializable y pagada por el flujo aprobado.
- **F2** es auxiliar, no reservable por clientes y creada por backend tras F1.
- F2 conserva el mismo recurso y comienza en `F1.end + exposiciónDuracion`.
- F1/F2 forman una unidad lógica de negocio: aplicar los mecanismos canónicos de saga, locks, compensación y reconciliación documentados en los contratos.
- No sustituir el modelo por Bookings multi-service.
- No habilitar escrituras E2E contra CMS LIVE compartido ni reactivar workflows escritores sin aislamiento/contención demostrada, gates y autorización específica.

La implementación vigente y las pruebas se consultan en los contratos de reservas y en [STATE-NOW](STATE-NOW.md); este resumen no acredita disponibilidad Runtime.

## 5. Invariantes TPV y caja

El TPV debe conservar un único flujo coherente desde la interfaz hasta la persistencia:

`#htmlTPV.txt` → `widgetBridge.js` → `tpvPageController.js` → WebMethods `.web.js` → servicios/repositorios → Wix CMS.

La ruta exacta y los nombres activos se verifican en el código del SHA actual y en [README TPV](../src/backend/tpv/README.md); esta representación es mapa conceptual, no garantía de que cada módulo histórico siga activo.

Alcance funcional de referencia del MVP:
- Efectivo, tarjeta externa y Bizum; pagos mixtos secuenciales.
- Devoluciones en efectivo, movimientos y trazabilidad económica.
- Apertura y fondo de referencia de **300 EUR** en `CajaActual`.
- Arqueo X, cierre Z e histórico de cierres.
- Cálculos de backend en unidades menores enteras; separar venta, pedido, pago y movimiento físico.
- Idempotencia, correlación, control de concurrencia, read-back y conciliación.

Reglas canónicas no negociables:
- ACL nativa de página: roles Wix Members `STAFF MIEMBROS ROL` y `PROPIETARIO MIEMBROS ROL`; su asignación efectiva requiere read-back en Editor/Runtime. Backend MEMBER STAFF se autoriza por `STAFF_ID=a4fc42f3-1013-4ad6-bdda-8e66ce1b62dc`; MEMBER propietario por `OWNER_ID=3a929562-bc31-46ac-8799-6daec4be5db2`; `Admin` de sistema es manager. USER colaborador sigue requiriendo Bookings Staff `CONNECTED`, `wixUserId` exacto y rol website allowlisted. No aplicar `currentMember.getRoles()` a USER ni confiar en la visibilidad de página como guard de WebMethods.
- `tpvCierres.web.js` es el único responsable del cierre Z.
- `HistoricoCierresZ` es histórico de solo lectura.
- Ante discrepancia de arqueo prevalece el segundo recuento conforme al contrato.
- Movimientos contabilizados, cierres finalizados y registros de auditoría no se reescriben para corregir; se rectifica mediante operaciones trazables.
- No asumir que una operación de venta, pago, movimiento de caja y factura es una única transacción atómica.

El detalle normativo del flujo está en [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md), [TPV-DEVELOPMENT-GUIDE](TPV-DEVELOPMENT-GUIDE.md) y el README del backend TPV.

## 6. Fiscalidad y límites de efectos

- Veri*Factu queda fuera del MVP operativo descrito aquí; el ámbito permitido se limita a `TEST_EXTERNAL` conforme a los gates actuales.
- Producción fiscal permanece bloqueada hasta aprobación explícita y cumplimiento de los requisitos legales/técnicos aplicables.
- No modificar ni sustituir código oficial AEAT, especificaciones, QR o artefactos fiscales sin consultar fuentes oficiales y contratos canónicos.
- No activar cobros/capturas reales, remisiones AEAT, notificaciones, automatizaciones, jobs, writers externos, permisos/ACL, secretos, publicación o despliegue sin gate y autorización expresa.
- Los datos de CMS del Test Site pueden compartir LIVE; el parámetro `rc=test-site` no debe interpretarse como sandbox de escrituras.

Consultar [snapshot fiscal canónico](architecture/AEAT-CANONICAL-FISCAL-SNAPSHOT.md), [RELEASE-READINESS](RELEASE-READINESS.md) y [STATE-NOW](STATE-NOW.md). La mención de una integración futura no la convierte en permiso para activarla.

## 7. Pruebas y definición de evidencia

Clasificar cada resultado por nivel, sin extrapolar:

| Nivel | Qué acredita |
|---|---|
| Estático / offline | Sintaxis, contratos, unit tests y lógica aislada ejecutada |
| CI | Checks y workflows del SHA exacto |
| Preview / Runtime Wix | Comportamiento observado en entorno Wix identificado |
| Tenant | Configuración, permisos y datos leídos directamente |
| E2E | Flujo completo con correlación, persistencia, read-back y conciliación |
| Despliegue | Versión activa confirmada en el destino |
| Aceptación | Criterios del propietario y gates de negocio satisfechos |

Estados válidos: PASS, FAIL, NOT RUN, SKIPPED y BLOCKED. Registrar comando/run, SHA, entorno, alcance y salida. Un mock o test offline no acredita Runtime; CI verde no acredita sincronización con Wix, tenant, E2E ni GO comercial.

## 8. Lecciones de continuidad y control de eficiencia

Patrones que deben evitarse:
- Repetir auditorías sin fijar baseline rama/SHA y sin comparar el resultado con la auditoría anterior.
- Corregir un componente sin seguir productores, consumidores y contrato de extremo a extremo.
- Confundir documentación histórica, código implementado, pruebas offline y comportamiento Runtime.
- Añadir capas, colecciones, permisos o abstracciones paralelas antes de demostrar una causa raíz.
- Reabrir decisiones ya resueltas sin nueva evidencia o cambio de requisito.

Reglas autocorrectoras:
1. Antes de editar, identificar el SHA base, PR relacionadas, issues, contratos, consumidores y pruebas.
2. Definir un resultado observable y criterios PASS/FAIL antes del cambio.
3. Elegir el parche mínimo seguro y explicar causa raíz y grado de certeza.
4. Si falla una prueba, conservar el fallo original, obtener logs/artefactos, localizar la causa y corregirla sin debilitar assertions, gates o cobertura.
5. Repetir la prueba original y las regresiones relevantes después del parche.
6. Medir avance por criterios satisfechos, defectos corregidos y dependencias desbloqueadas; no por líneas, archivos, commits o número bruto de tests.
7. Actualizar solo la fuente documental canónica y registrar el SHA/PR y evidencia. Evitar snapshots duplicados.
8. No repetir una operación que ya se ha demostrado fallida sin cambiar hipótesis, condiciones o evidencia.

El procedimiento obligatorio F0–F12 y su modelo de coste total están en [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md); este dossier conserva contexto e invariantes, no duplica el procedimiento. El protocolo versionado obligatorio está en [AGENT-SELF-CORRECTION-PROTOCOL](AGENT-SELF-CORRECTION-PROTOCOL.md). Se integra aquí como documento operativo de referencia, sin duplicar sus reglas.

## 9. Ruta de continuidad priorizada

La prioridad se recalcula en cada sesión con el estado vivo; no es una declaración de tareas actualmente pendientes.

**P0 — recuperar realidad verificable**
- Leer [AGENTE](../AGENTE.md), [AI-CONTEXT](AI-CONTEXT.md) y [STATE-NOW](STATE-NOW.md).
- Revalidar rama, SHA, PR abiertas, checks del SHA y cambios recientes.
- Contrastar documentación con código, workflows, contratos y configuración/tenant accesible.
- Identificar bloqueos críticos y efectos externos compartidos.

**P1 — cerrar circuitos operativos**
- Seguir el flujo de reservas simple/dual hasta disponibilidad y, solo en entorno autorizado, persistencia y read-back.
- Seguir TPV desde bootstrap y autorización hasta venta/cobro, movimiento, arqueo X, cierre Z e histórico.
- Comprobar idempotencia, reintentos, concurrencia, recuperación y conciliación.
- Resolver discrepancias solo con evidencia autoritativa y rectificaciones trazables.

**P2 — integraciones externas y aceptación**
- Completar únicamente las integraciones documentadas y aprobadas.
- Validar permisos, entrega, lectura posterior y conciliación de SharePoint/Graph antes de habilitar sincronización.
- Mantener separados los gates comerciales, técnicos y fiscales.

## 10. Protocolo de sesión y cierre

Antes de cualquier modificación:
1. Aplicar el ciclo F0–F12 de [AGENT-EXECUTION-ALGORITHM](AGENT-EXECUTION-ALGORITHM.md).
2. Leer el estado vivo y los contratos del dominio afectado.
3. Consultar documentación oficial vigente cuando se modifiquen APIs, SDK, permisos o normativa.
4. Trabajar en rama aislada y no editar `main` directamente.

Por lote, registrar: ID/prioridad, objetivo, autoridad, baseline SHA, causa raíz/certeza, archivos afectados, criterios, pruebas y resultados, Runtime/tenant/E2E no ejecutados, SHA/PR, riesgos, bloqueos y siguiente acción.

La integración Git por PR está autorizada permanentemente por el propietario: no pedir aprobación humana adicional cuando se cumpla íntegramente el gate de [AGENTE](../AGENTE.md) y F9 del [algoritmo](AGENT-EXECUTION-ALGORITHM.md) (SHA final probado, checks requeridos SUCCESS, rama actualizada con `main` y `mergeable_state=clean`). Esta autorización se limita al merge Git. Publicar/desplegar, cambiar secretos/permisos/ACL/configuración sensible, escribir o borrar datos reales, cobrar, notificar, activar jobs/writers/automatizaciones o remitir AEAT requieren sus gates y autorizaciones específicos.

## 11. Preparación de una sesión/proyecto nuevo

### Arranque mínimo
1. Clonar `nachoortegazgz/marianmadridz` y confirmar `git status`, rama y SHA; no empezar desde un ZIP o un dossier antiguo.
2. Usar Node.js 24.22.1 y ejecutar `npm ci` para respetar `package-lock.json`.
3. Inspeccionar `package.json` antes de ejecutar scripts. Comandos disponibles: `npm test`, `npm run lint`, `npm run test:layer1`, `npm run test:layer2`, `npm run verify:wix-ecom-cart-v2`, `npm run verify:wix-ecom-order-transactions` y `npm run verify:wix-tpv-native-sdk`.
4. Leer `AGENTE.md`, `docs/STATE-NOW.md`, `docs/CHAT-HANDOFF.md`, este dossier, `docs/AGENT-EXECUTION-ALGORITHM.md` y `docs/AGENT-SELF-CORRECTION-PROTOCOL.md`.
5. Antes de cambiar Wix, revisar `docs/WIX-DEVELOPMENT-CONTRACT.md`, el paquete/versión instalada y documentación oficial del método concreto.
6. Trabajar en rama aislada; no editar `main`. Crear PR pequeña, describir criterio PASS/FAIL, causa raíz, SHA, pruebas, límites y rollback.
7. Para Runtime, verificar primero el entorno y los efectos externos. Test Site no aísla CMS LIVE. No ejecutar `wix publish` ni workflows de escritura sin autorización.

### Mapa de código
- `src/backend/`: WebMethods Velo, validación, autorización, DAL, eventos y jobs; ver `src/backend/README.md`.
- `src/backend/booking/`: saga y lógica de reservas; verificar módulos y consumidores en el SHA actual antes de modificar.
- `src/backend/tpv/`: dominio TPV, repositorio, ventas, cierres y SDK nativo; ver `src/backend/tpv/README.md`.
- `src/public/`: controladores de páginas/widgets.
- `#html1.txt`, `#htmlTPV.txt` y otros HTML components: artefactos versionados que deben compararse con Wix Editor; Git no demuestra sincronización.
- `src/backend/tests/`, `tests/unit/`, `scripts/` y `.github/workflows/`: contratos, pruebas, verificadores y gates CI.

### Reglas para no repetir trabajo
- Reutilizar `STATE-NOW`, `REALITY.md`, `FAILURES.md`, PR/issues y evidencias exactas; comparar siempre contra el SHA previo. `REALITY.md` y `FAILURES.md` son snapshots fechados, no estado vivo; comprobar su fecha antes de usarlos.
- No volver a auditar dominios no afectados si no existe cambio de SHA, tenant, requisito o evidencia.
- No repetir un test fallido sin nueva hipótesis o cambio de condición; conservar el test original como criterio de aceptación.
- No crear una colección, writer, ledger, permiso o documento de estado paralelo para evitar un bloqueo del contrato canónico.
- Los snapshots de tenant se citan con fecha; nunca se presentan como lecturas actuales.

## 12. Referencias canónicas

- [Entrada IA](AI-ENTRYPOINT.md) · [Índice documental](INDEX.md).
- [Estado vivo](STATE-NOW.md) · [Canon de arquitectura](PROJECT-CANON.md).
- [Algoritmo F0–F12](AGENT-EXECUTION-ALGORITHM.md) · [Contrato operativo](AI-OPERATING-CONTRACT.md).
- [Trazabilidad de requisitos](REQUIREMENT-TRACEABILITY.md) · [Aceptación por dominio](AI-DOMAIN-ACCEPTANCE.md).
- [Contrato Wix](WIX-DEVELOPMENT-CONTRACT.md) · [Política QA](QA-TESTING-POLICY.md).
- [Flujo TPV](TPV-UNIFIED-FLOW.md) · [Guía TPV](TPV-DEVELOPMENT-GUIDE.md).
- [Release readiness](RELEASE-READINESS.md).

**Regla de cierre:** OPERACIÓN → VALIDACIÓN → AUTORIZACIÓN → PERSISTENCIA → READ-BACK → CONCILIACIÓN → EVIDENCIA. Si falta un eslabón, el circuito no se declara E2E aceptado.
