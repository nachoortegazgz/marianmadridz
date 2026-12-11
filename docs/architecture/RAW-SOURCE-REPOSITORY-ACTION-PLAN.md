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
