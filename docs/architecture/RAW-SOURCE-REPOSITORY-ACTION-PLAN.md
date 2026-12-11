# Plan de acción — Registro fuente atómico y acceso de gestoría

**Decisión rectora:** [ADR-2026-12-11-RAW-SOURCE-REPOSITORY](ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md).  
**Estado:** decisión aprobada; integración y controles aún no acreditados.

## Objetivo

Entregar al gestor/contable acceso directo a los hechos y documentos originales, completos en su granularidad y trazables. La aplicación no produce el asiento, la deducibilidad, el libro ni el criterio fiscal dentro de la biblioteca fuente. El gestor produce esos resultados en zona derivada separada.

## Fases y puertas de aceptación

### Fase 0 — Congelar el significado del repositorio (P0)
- Adoptar el ADR raw-source como autoridad.
- Marcar como supersedidas las descripciones anteriores que presenten el paquete agregado como registro fuente.
- Mantener la biblioteca existente y el histórico; no migrar, renombrar ni borrar.

**Gate:** documentos rectores enlazan el ADR y no hay contradicciones de responsabilidad.

### Fase 1 — Cobertura de procesos (P0)
Inventariar, al menos: Bookings/reservas; Stores, pedidos y líneas; Payments/intentos/capturas/liquidaciones; TPV; caja y cierres Z; facturas emitidas/recibidas y rectificativas; devoluciones; inventario/stock; jornada y eventos laborales; documentos adjuntos y auditoría.

Para cada proceso documentar: fuente autoritativa, writer/webhook/job, ID original, cada transición relevante, payload disponible, documento original, datos personales, evento que se exporta y excepciones conocidas.

**Gate:** ningún proceso se considera cubierto por una proyección o resumen si la fuente nativa tiene hechos adicionales no exportados.

### Fase 2 — Contratos raw por dominio (P0)
- Definir JSON Schema versionado por dominio, sobre técnico común y payload fiel al origen.
- Distinguir occurredAt, recordedAt y exportedAt.
- Preservar tipos, precisión monetaria, moneda, valores nulos/ausentes y estados originales.
- Enlazar hechos con IDs; no derivar hechos ausentes.
- Probar round-trip y comparar contenido antes/después.
- Política de minimización versionada por categoría de dato.

**Gate:** tests demuestran que la exportación no calcula, clasifica, redondea ni sustituye valores fuente.

### Fase 3 — Biblioteca, metadatos y permisos (P1)
- Mantener la biblioteca existente MarianMadrid_RegistroFiscal y el árbol histórico.
- Inventariar contenido real y metadatos antes de definir rutas fuente/derivados definitivas.
- Gestor: lectura de fuentes y escritura solo en derivados.
- Aplicación: crear nuevas fuentes, leer de vuelta y no editar/borrar fuentes previas si se pueden separar permisos.
- Separar permisos laborales.
- Comprobar columnas reales, índices, vistas, versionado, auditoría, retención, Records Management, DLP y licencias Purview.
- No declarar SharePoint inmutable hasta probar protección contra modificación/eliminación.

**Gate:** matriz ACL y pruebas con identidades reales; evidencia tenant de los controles.

### Fase 4 — Transporte seguro (P1)
- Outbox técnico separado de ledgers económicos/fiscales/laborales.
- Idempotencia por evento y versión; reintento tras consulta previa del destino.
- Subida no destructiva, checksum SHA-256, lectura posterior y verificación de metadatos.
- Timeout incierto como estado explícito; no duplicar ni sobrescribir a ciegas.
- Power Automate solo recepción/validación técnica, alertas, tareas y estado auxiliar. Prohibido editar fuente o devolver cambios a Wix.
- QA sintético aislado; sin AEAT, cobros ni notificaciones externas.

**Gate:** E2E Wix Runtime → Graph app-only → SharePoint → read-back con hash coincidente y ACL correcta.

### Fase 5 — Trabajo de gestoría (P2)
- Confirmar usuarios y permisos directos.
- Acordar estructura de derivados, formatos, nomenclatura, acuses y ciclo de revisión.
- Cada derivado identifica fuentes, versiones, periodo, autor, fecha, reglas y estado.
- Rectificaciones como nuevos derivados/eventos enlazados; fuente original permanece intacta.

**Gate:** aceptación escrita del gestor/contable y prueba con un conjunto sintético representativo.

### Fase 6 — Revisión normativa y operación (P2)
- Asesoría confirma forma jurídica, actividad, régimen IVA/IRPF/IS, SII/SIF/VERI*FACTU, obligaciones laborales y plazos de conservación.
- Privacidad confirma bases, finalidades, minimización, accesos y retención.
- El repositorio fuente no se presenta como sustituto de libros, SIF, AEAT o registro horario legal.

**Gate:** revisión profesional y autorización explícita del propietario antes de producción.

## No hacer
- No convertir eventos en asientos o libros automáticamente en la zona fuente.
- No inferir factura desde reserva, cobro desde pedido, ingreso desde cobro o fichaje desde agenda.
- No sobrescribir o borrar fuentes; las correcciones son nuevos eventos relacionados.
- No mezclar QA y productivo.
- No activar crons, flujos, Graph app-only o entrega real antes de gates y autorización.
- No fusionar la plantilla contable derivada anterior con la biblioteca de fuentes.

## Estado de partida verificado
- Sitio y biblioteca MarianMadrid_RegistroFiscal existen.
- El ADR de metadatos condicionales existe en SharePoint y declara columnas opcionales con validación por tipo; no acredita por sí solo configuración actual ni validadores activos.
- La lectura delegada de SharePoint no acredita permisos app-only de Wix.
- No se ha demostrado el E2E Wix Runtime → SharePoint, la retención/Records Management ni la aceptación de gestoría.
- El PR de QA de SharePoint debe permanecer Draft hasta superar CI, revisión, permisos y E2E sintético.


## Orden de ejecución operativo — actualización 2026-12-11

Este orden sustituye cualquier secuencia anterior que priorice la configuración de SharePoint o el paquete contable antes de demostrar granularidad raw:

1. **P0 — Inventario de procesos y fuentes.** Reservas, pedidos, pagos, TPV, caja, facturas emitidas/recibidas, devoluciones, inventario/stock, jornada laboral, documentos y auditoría. Registrar autoridad, writers/callers, transiciones, IDs, payload original, adjuntos, PII y excepciones. Estado: inventario inicial documentado en `RAW-SOURCE-P0-INVENTORY-2026-12-11.md`; faltan callers completos y contratos Wix Runtime.
2. **P0 — Contratos raw por dominio.** Sobre común + JSON Schema versionado de cada dominio, sin agregaciones, conversiones ni clasificaciones. Estado: borrador de sobre y matriz de hechos en `RAW-SOURCE-EVENT-CONTRACTS.md`; schemas específicos y fixtures pendientes.
3. **P0 — Auditoría de transformación/pérdida.** Inspeccionar todos los exportadores y demostrar round-trip. Hallazgo: el exportador C3 trimestral actual consume agregados fiscales y normaliza/convierte/ordena/agrega. No cumple el contrato raw y queda fuera del canal fuente. Su ruta `PRODUCTION_CANDIDATE` y los dos jobs C3 siguen presentes en `main`; no habilitar su entrega productiva. La rama de bloqueo QA #1075 permanece separada y Draft.
4. **P1 — Separación física fuente/derivados.** Definir zonas nuevas sin mover ni renombrar histórico. Antes de crear carpetas debe confirmarse una biblioteca/sitio de desarrollo aislado; no usar la biblioteca fiscal real como sandbox.
5. **P1 — ACL por identidad y entorno.** Desarrollo aislado: permitir lectura, alta, edición y borrado de datos sintéticos a los roles autorizados. Producción: gestor lectura en fuentes/escritura en derivados; aplicación solo alta y read-back de fuentes; administración excepcional y auditada. Verificar por Object ID `admin@marianmadrid.es`, `marian@marianmadrid.onmicrosoft.com`, gestoría y service principal Wix/Graph. Estado: aún no acreditado.
6. **P1 — E2E sintético.** Wix Runtime → Graph app-only → biblioteca destino → read-back; igualdad de payload/bytes y SHA-256; pruebas de idempotencia, duplicado, timeout incierto, permisos y recuperación. Estado: no ejecutado.
7. **P2 — Aceptación de gestoría.** Acordar estructura de derivados, formatos editables, nomenclatura, periodicidad, acuses, revisión y responsables. La gestoría produce los derivados; no se escriben en la zona fuente. Estado: pendiente de consulta y aceptación escrita.

### Reglas de permiso por entorno

La autorización de edición/borrado indicada por el propietario aplica solo al espacio de desarrollo aislado con datos sintéticos. No habilita edición/borrado de fuentes reales de la biblioteca de cumplimiento. Ver `RAW-SOURCE-ACCESS-MATRIX.md`.

### Evidencia actual y bloqueos

- Sitio SharePoint resuelto y bibliotecas `MarianMadrid_RegistroFiscal` y `Documentos` enumeradas.
- La raíz fiscal contiene carpetas históricas 01, 02, 03, 04, 06 y 08; no se observaron 05 ni `_QA_SINTETICO` en la enumeración.
- La enumeración de permisos de una carpeta de auditoría devolvió lista vacía; no demuestra denegación ni acceso. Faltan ACL heredadas y pruebas autenticadas.
- No se ha comprobado versionado, retención, Records Management, auditoría unificada, DLP ni protección contra borrado.
- No se ha probado Wix Runtime, app-only Graph desde Wix ni read-back SHA-256 en el destino.
- No se ha modificado el árbol histórico ni se han creado carpetas o permisos en SharePoint.
