# Auditoría predespliegue — generación dinámica de carpetas por año/mes

**Fecha:** 2026-12-11  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama:** `audit/monthly-folder-routing-predeploy-2026-12-11`  
**Alcance:** revisión estática del router Graph, contrato de flujos raw y arquitectura SharePoint. No se han ejecutado escrituras ni pruebas en Runtime.

## Resultado ejecutivo

**No está implementada ni demostrada la generación dinámica de rutas `AAAA/MM` para los eventos raw.** El código actual crea dinámicamente los segmentos de la ruta que recibe, pero la ruta que calcula el transporte actual es exclusivamente `_QA_SINTETICO`. No genera `2026/12`, no enruta por dominio y no debe confundirse con el futuro canal raw.

## Evidencia de código

En `src/backend/exports/sharePointGraph.js`:

1. `targetFolderPath(manifest)` lee y valida `manifest.period.year` y `manifest.period.quarter`.
2. Rechaza cualquier clasificación distinta de `SYNTHETIC_TEST`.
3. Devuelve literalmente `_QA_SINTETICO`; no usa año, mes ni dominio para construir la ruta.
4. `ensureTargetFolder()` recorre los segmentos recibidos y `ensureChildFolder()` busca/crea cada segmento con Graph y conflicto `fail`.
5. Como la ruta calculada es solo `_QA_SINTETICO`, esa creación dinámica no equivale a crear jerarquías mensuales.

El módulo pertenece al exportador trimestral heredado. No debe ampliarse para convertirlo en capturador raw: el ADR raw-source exige un evento atómico por archivo y prohíbe usar el agregador trimestral como canal de fuentes.

En `src/backend/exports/exportService.web.js`, la preparación recibe `year` y `quarter`, no `month`. La interfaz de preparación actual también es trimestral, no mensual.

## Evidencia documental y discrepancias

- `docs/integraciones/WIX-SHAREPOINT-RAW-FLOWS-2026-12-11.md` define rutas raw con `AAAA/MM` para dominios mensuales, por ejemplo reservas, pedidos, pagos, TPV, movimientos de caja, devoluciones, jornada y auditoría.
- Ese documento marca el diseño como **no desplegado ni activado**. Las rutas por dominio son contrato propuesto; no prueba de implementación.
- `docs/architecture/SHAREPOINT-REAL-ARCHITECTURE.md` describe el árbol histórico con `2026/10` en facturación y cierres, y señala que la estructura mensual visible usa `AAAA/MM`. También contiene un inventario histórico que afirma ocho áreas raíz.
- La auditoría operativa más reciente del tenant enumeró seis carpetas raíz y no encontró `05_Paquetes_Gestoria_Trimestral` ni `07_Laboral_RD8_2019`. La documentación del árbol de ocho áreas debe reconciliarse con una nueva enumeración completa antes de darla por vigente.

## Qué está y qué no está probado

| Capacidad | Estado |
|---|---|
| Crear un segmento de carpeta Graph si la ruta ya está calculada | Implementado en el helper actual |
| Calcular `AAAA/MM` desde la fecha original del evento | No implementado en el transporte revisado |
| Validar fecha fuente y zona horaria antes de enrutar | No demostrado |
| Enrutar por dominio a su carpeta allowlist | Diseño documental; no implementado |
| Crear la jerarquía año/mes para el canal raw | No implementado |
| Distinguir rutas mensuales de paquetes trimestrales | Sí, a nivel de arquitectura/documentación; módulos separados pendientes |
| Escritura y read-back real desde Wix Runtime | No probado |
| ACL aisladas para QA y datos laborales | No acreditadas |

## Diseño recomendado para implementar sin mezclar responsabilidades

Crear un módulo nuevo y específico de raw-source, independiente de `sharePointGraph.js` y del exportador trimestral:

1. Entrada: contrato raw validado con `sourceDomain`, `occurredAt` (o `recordedAt` si la fuente no aporta `occurredAt`), zona horaria declarada y clasificación de entorno.
2. Resolver el dominio mediante allowlist cerrada; nunca inferirlo desde importes o contenido.
3. Derivar año y mes en una única zona horaria documentada. No usar la fecha actual del servidor como sustituto de la fecha del hecho. Si falta una fecha fuente válida, poner en cuarentena; no inventar periodo.
4. Resolver ruta por dominio: carpeta histórica existente cuando esté aprobada; `09_Eventos_Operativos_Raw` solo tras aprobación de su estructura y ACL. Mantener `03_Cierres_Z_Diarios/AAAA/MM` para cierres y ruta raw separada para movimientos.
5. Validar cada segmento contra allowlist y rechazar rutas absolutas, `..`, separadores escapados y dominios desconocidos.
6. No crear carpetas como efecto automático de la llegada de un evento. La provisión de estructura solo puede realizarse después de aprobar el inventario físico, mapa raw/derivados, colisiones y ACL; entonces se permite creación controlada con conflicto `fail`, relectura tras 409/412 y verificación de tipo carpeta.
7. No provisionar ni cargar nada hasta verificar destino, ACL aplicable, aislamiento QA/producción y permisos Graph efectivos.
8. Subir un archivo por evento con nombre determinista; read-back binario y SHA-256; registrar el resultado en outbox append-only.
9. Ante timeout incierto, consultar destino por clave idempotente/hash antes de reintentar. Nunca repetir carga a ciegas ni sobrescribir.

## Pruebas offline obligatorias antes de Runtime

- Fecha de fin/inicio de mes y cambio de año.
- Enero con `01`, diciembre con `12`; formato exacto `YYYY/MM`.
- Fecha con offset y conversión a la zona horaria contractual.
- Ausencia o fecha inválida → cuarentena, sin creación de carpeta.
- Evento duplicado → mismo destino/clave, sin segundo artefacto.
- Dominio desconocido o ruta manipulada → rechazo.
- Conflicto 409/412 al crear carpeta → relectura y aceptación solo si el elemento es carpeta.
- Elemento con nombre coincidente que no sea carpeta → bloqueo.
- Timeout incierto → consulta previa, no PUT ciego.
- QA no puede escribir fuera de `_QA_SINTETICO`; producción no se habilita mediante la bandera QA.
- Read-back SHA-256 coincidente; conflicto con contenido distinto → bloqueo sin overwrite.

## Gates operativos

No activar la bandera QA ni hacer pruebas de escritura hasta:
- ACL únicas de `_QA_SINTETICO` verificadas con identidades reales;
- permiso app-only mínimo concedido y probado sobre el recurso;
- despliegue/sincronización del módulo Wix confirmado;
- tests offline y revisión de seguridad aprobados;
- prueba E2E sintética con read-back y SHA-256;
- verificación de que los datos laborales quedan separados por ACL.

## Cambios realizados en esta auditoría

Solo se añade este informe de auditoría en una rama Git. No se modifica código de Wix, CMS, secretos, permisos, carpetas, listas, flujos, automatizaciones ni datos. No se ejecutan cargas ni llamadas AEAT.
