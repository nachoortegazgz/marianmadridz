> **ARQUITECTURA DE REFERENCIA / NO OPERATIVA:** PR #2223 retiró el gate global SharePoint; el cron puede intentar Graph writes si se publica. Este diseño no autoriza provisión, ACL, flujos ni dispatch manual. Runtime/identidad/ACL/read-back siguen sin verificar. Prevalecen [Integraciones — alcance y vigencia](../integraciones/README.md) y [STATE-NOW](../STATE-NOW.md).

> **Rectificación de arquitectura — 2026-12-22:** las carpetas físicas y lecturas Graph descritas a continuación son evidencia del tenant. Se retiran RawSourceOutbox y sus escritores/consumidores, pero se conserva rawSharePointRouting.js como resolver puro de rutas, sin I/O ni autorización de escritura. El destino SharePoint canónico se mantiene; el exportador directo de colecciones Wix aún debe implementarse con mapping aprobado, create-only y read-back. Power Automate solo alertas/conciliación.

> **Rectificación vinculante 2026-12-21:** lectura Graph delegada de la biblioteca canónica confirmó las ocho carpetas raíz 01–08 en `MarianMadrid_RegistroFiscal`; por tanto, la nota del 17-12 que afirmaba seis raíces y ausencia física de 05/07 está supersedida. También se confirmó `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw` con ocho subcarpetas funcionales. En ACL de esa carpeta: grupo Integrantes=`read`, Admin Marian Madrid=`write`, Marian Madrid=`write`, Propietarios=`owner`. La conexión delegada `marian@` pudo enumerar la carpeta. No se probó escritura, ACL app-only de Wix, ni read-back desde Wix. Esta evidencia actualiza el inventario físico, pero no activa el transporte.

> **Rectificación vinculante 2026-12-17:** la lectura Graph GET-only posterior confirma ocho raíces físicas en la biblioteca canónica y la eliminación del árbol `_QA_SINTETICO`. El router RAW genera rutas directas bajo `08/01_Fuentes_Atomicas_Raw`, `06/03_Fuentes_Atomicas_Raw/Movimientos_Fuente` y `07/AAAA/Registros_Horarios_Mensuales/MM`. El transporte JSON/binario ya no antepone QA y solo resuelve carpetas existentes; no crea carpetas. El aprovisionador PowerShell y los workflows de QA/preflight antiguos han sido retirados como no-op. Esta rectificación prevalece sobre todos los procedimientos y árboles QA históricos que siguen citados más abajo.

# Arquitectura documental real de SharePoint — Marian Madrid

> **Histórico de lecturas físicas anteriores — supersedido por la comprobación GET-only del 17-12-2026:** los párrafos de esta sección describen observaciones parciales del árbol QA anterior y no representan el estado actual. La biblioteca vigente contiene ocho raíces funcionales; el árbol `_QA_SINTETICO` fue eliminado. La lectura actualizada y las rutas observadas se resumen en `docs/STATE-NOW.md` y `docs/architecture/WIX-SHAREPOINT-MAPPING-MATRIX-2026-12-17.md`.

> **Addendum histórico de lectura física 2026-12-13:** las ocho raíces 01–08 están creadas en `MarianMadrid_RegistroFiscal`. El perfil administrador enumera todas; el perfil operativo no enumera 05 ni 07 por sus ACL. Existen los subárboles RAW de 08 y 06 y la raíz RAW de 07; existe el área derivada 05/2026-T4. No se ha movido histórico. El subárbol `_QA_SINTETICO` exigido por el transporte actual no existe bajo 05/06/07/08, ni están creados los segmentos dinámicos año/mes. El transporte debe seguir fallando cerrado hasta cerrar P1-02 (ACL e identidades) y provisionar con el Drive ID canónico. La auditoría detallada está en [P1-01](../audits/2026-12-13-P1-01-SHAREPOINT-PHYSICAL-SEPARATION-READBACK.md).

> **Decisión vinculante 2026-12-11:** esta biblioteca conserva datos fuente atómicos y documentos originales, sin interpretación contable/fiscal por la aplicación. La gestoría produce los derivados en una zona separada. Las rutas históricas de paquetes trimestrales descritas abajo son ubicaciones de entregables derivados; no definen el registro fuente ni autorizan a sustituir los eventos originales. El detalle está en [ADR raw-source](ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md) y [plan de acción](RAW-SOURCE-REPOSITORY-ACTION-PLAN.md).
>
> **Nota técnica histórica 2026-12-07:** el código de aquella revisión contemplaba creación de carpetas cerradas `_QA_SINTETICO` y `05_Paquetes_Gestoria_Trimestral/{year}-T{quarter}`. Esa capacidad se verificó estáticamente, no en Runtime; no implica que dichos paquetes cumplan el nuevo contrato raw-source. La entrega productiva sigue deshabilitada hasta superar gates.


**Estado:** estructura física identificada; integración Wix → SharePoint diseñada, no activada.  
**Fuente operativa:** inventario de árbol SharePoint facilitado por el propietario y ADR alojado en SharePoint.  
**Última comprobación histórica de conexión:** 2026-12-07. **Última lectura física delegada del árbol:** 2026-12-17 (ver addendum superior).

**Preflight de sesión 2026-12-12:** el repositorio y la documentación se revisaron en modo seguro, pero esta sesión no expone administración de Graph/Entra/SharePoint ni credenciales de ejecución. No se reinterpreta la evidencia histórica como una verificación nueva: ACL efectiva, grant app-only, retención, DLP, versionado y read-back siguen pendientes. Detalle: [SESSION-PREFLIGHT-M365-REPO](../audits/2026-12-12-SESSION-PREFLIGHT-M365-REPO.md).

## 1. Identidad y alcance

- **Sitio:** Marian Madrid - Archivo de Cumplimiento.
- **URL del sitio:** https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento
- **Biblioteca documental:** `MarianMadrid_RegistroFiscal`.
- **Microsoft Graph site ID:** `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- **Microsoft Graph drive ID de la biblioteca:** `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- **Naturaleza:** repositorio de custodia de eventos fuente atómicos y documentos originales, junto con un área diferenciada para derivados profesionales; no es un registro contable transformado ni un repositorio temporal de pruebas.
- **Alcance:** evidencias originales de facturación y proveedores, eventos de caja/cierres, fuentes de inventario y laboral, trazabilidad técnica y entregables derivados separados.

La consulta de Microsoft Graph confirmó el sitio y devolvió dos bibliotecas: `Documentos` y `MarianMadrid_RegistroFiscal`. El árbol de ocho áreas que sigue recoge el esquema documental facilitado por el propietario y el diseño histórico. La reenumeración recursiva GET-only del 2026-12-13, que prevalece sobre inventarios anteriores, encontró físicamente seis raíces (01, 02, 03, 04, 06 y 08); las raíces 05 y 07 del esquema siguen pendientes de provisión.

**Regla de preservación:** conservar `MarianMadrid_RegistroFiscal` y su contenido histórico. No crear una biblioteca paralela para sustituirla, no migrar, renombrar ni borrar su contenido como parte de la integración. Cualquier futura migración requerirá una decisión explícita, inventario, correspondencia, verificación de integridad y plan de reversión.

## 2. Árbol documental existente

```text
MarianMadrid_RegistroFiscal
├── 01_Facturacion_Emitida
│   └── 2026
│       └── 10
│           ├── Facturas_Completas_F1
│           └── Tickets_Simplificados_F2
├── 02_Facturacion_Recibida_Proveedores
│   └── 2026
│       └── 10
│           ├── Albaranes_Recepcion
│           └── Facturas_Proveedor
├── 03_Cierres_Z_Diarios
│   └── 2026
│       └── 10
├── 04_Libros_Registro_AEAT
│   ├── Libros_Bienes_Inversion
│   ├── Libros_Facturas_Expedidas
│   └── Libros_Facturas_Recibidas
├── 05_Paquetes_Gestoria_Trimestral
│   └── 2026-T4
│       ├── Acuse_Envio_AEAT
│       ├── Mayor_Contable
│       └── Resumen_IVA_IRPF
├── 06_Inventario_y_Stock
│   ├── Actas_Ajuste_Recuento
│   └── Cierres_Inventario_Anual
├── 07_Laboral_RD8_2019
│   └── 2026
│       └── Registros_Horarios_Mensuales
├── 08_Auditoria_y_Trazabilidad
│   ├── ADRs_Decisiones_Arquitectura
│   ├── Alertas_Sistema
│   └── Logs_Integridad_HashChain
├── Plantillas de formulario
└── Páginas del sitio
```

La estructura se organiza por función documental. En las áreas mensuales visibles se usa actualmente la jerarquía `AAAA/MM` (por ejemplo, `2026/10`). Los paquetes de gestoría usan periodo trimestral (por ejemplo, `2026-T4`). Los libros, inventario y auditoría tienen las subcarpetas funcionales indicadas en el inventario.

### Convenciones aún no aprobadas

El informe de inventario propone estudiar `AAAAMM` (por ejemplo, `202610`) como alternativa a la carpeta mensual `AAAA/MM`, y particionar por fecha `08_Auditoria_y_Trazabilidad`. Son recomendaciones, no cambios físicos confirmados ni decisiones aprobadas. Mantener el árbol actual hasta una decisión expresa y un plan de transición; no crear automáticamente carpetas con la convención alternativa.

## 3. Función de cada área

| Área | Uso documental |
|---|---|
| `01_Facturacion_Emitida` | Facturas completas F1 y tickets simplificados F2 |
| `02_Facturacion_Recibida_Proveedores` | Albaranes de recepción y facturas de proveedor |
| `03_Cierres_Z_Diarios` | Evidencias y documentación de cierres Z diarios |
| `04_Libros_Registro_AEAT` | Libros de bienes de inversión, facturas expedidas y recibidas |
| `05_Paquetes_Gestoria_Trimestral` | Entregables derivados preparados por gestoría: paquetes, acuses, mayor y resúmenes; nunca sustituye fuentes atómicas |
| `06_Inventario_y_Stock` | Actas de ajuste/recuento y cierres anuales de inventario |
| `07_Laboral_RD8_2019` | Registros horarios mensuales |
| `08_Auditoria_y_Trazabilidad` | ADRs, alertas del sistema y logs de integridad/hash-chain |

La enumeración Graph recursiva del 2026-12-13 confirma seis raíces físicas y sus descendientes enumerados; no encontró 05_Paquetes_Gestoria_Trimestral ni 07_Laboral_RD8_2019. El árbol de ocho áreas es el esquema lógico aprobado, no una afirmación de que las ocho estén ya creadas. La existencia física de una carpeta o documento no acredita que su contenido sea fuente original ni que esté correctamente clasificado bajo el nuevo modelo. La carpeta `03_Cierres_Z_Diarios/2026/10` aparece sin hijos en la lectura consultada. El inventario facilitado también menciona `Plantillas de formulario` y `Páginas del sitio`; Graph no las devolvió como elementos raíz de esta biblioteca, por lo que se consideran recursos del sitio/elementos de interfaz y no carpetas confirmadas de `MarianMadrid_RegistroFiscal`. La ubicación de un artefacto no cambia su naturaleza ni lo convierte por sí sola en factura emitida, asiento contable, presentación AEAT o registro laboral legalmente validado. La SSOT transaccional permanece en Wix y sus aplicaciones nativas según el dominio; SharePoint conserva copias fuente sin alteración y derivados en área separada. El gestor tendrá lectura sobre fuentes y escritura solo en derivados. No mover ni reclasificar el histórico hasta inventariar contenido y aprobar un plan.

## 4. ADR de metadatos condicionales

El repositorio de auditoría contiene `ADR-2026-10-04-001-Metadatos-Condicionales.md`, atribuido a Admin Marian Madrid. El documento se encuentra en:

`08_Auditoria_y_Trazabilidad/ADRs_Decisiones_Arquitectura/`

El ADR declara estado **Aplicado provisionalmente; pendiente de validadores automáticos** y establece:

- Se crearon 13 columnas de metadatos en `MarianMadrid_RegistroFiscal`.
- Las columnas son opcionales en SharePoint.
- Se indexaron `NumSerieFactura`, `FechaOperacion`, `TipoDocumento`, `NIFEmisor`, `EstadoEnvioAEAT`, `TraceId_Wix` y `PeriodoFiscal`.
- La vista `All Documents` muestra identificadores y estados de seguimiento.
- La obligatoriedad se determina por tipo documental en la ingesta, no mediante obligatoriedad global de columnas en SharePoint.

La integración no debe inventar valores ni exigir metadatos fiscales a documentos a los que no aplican.

### Reglas por tipo documental

| Tipo documental | Metadatos obligatorios en la validación de ingesta |
|---|---|
| Factura emitida F1 | `NumSerieFactura`, `FechaOperacion`, `NIFEmisor`, `TipoDocumento` |
| Ticket simplificado F2 | `FechaOperacion`, `TipoDocumento` |
| Registro horario | No exige `NIFEmisor` ni `NumSerieFactura` |
| Inventario | No exige datos AEAT |
| ADR | No exige datos fiscales |

Esta tabla refleja los ejemplos expresos del ADR/adenda. No constituye un catálogo exhaustivo de todos los tipos documentales ni sustituye la definición pendiente de validadores para cada tipo.

## 5. Arquitectura de integración aprobada como diseño

La dirección es unidireccional:

```text
Wix (SSOT)
   │
   ▼
RegistroIntegracion
   │
   ▼
Motor de validación documental
   │
   ▼
SharePoint — MarianMadrid_RegistroFiscal
```

- Wix es la fuente de verdad de los datos operativos y transaccionales.
- `RegistroIntegracion` conserva la correlación y el estado de entrega.
- El motor de ingesta valida esquema, tipo documental, metadatos aplicables e integridad antes de cargar.
- SharePoint recibe copias documentales y evidencias.
- **No existe flujo SharePoint → Wix.** La integración no escribe de vuelta en Wix ni modifica sus registros de origen.

El contrato previsto debe bloquear documentos incompletos para su tipo, verificar la cadena de hashes y registrar `traceId`. Los fallos deben quedar visibles y recuperables; nunca se debe marcar una entrega como verificada sin lectura posterior y comprobación de integridad.

## 6. Estado de capacidades

| Capacidad | Estado documentado |
|---|---|
| Sitio SharePoint | Existencia y nombre confirmados mediante Microsoft Graph |
| Biblioteca `MarianMadrid_RegistroFiscal` | Existencia confirmada mediante Microsoft Graph |
| Árbol de carpetas | GET-only recursivo 2026-12-13: seis raíces físicas (01, 02, 03, 04, 06, 08); 05 y 07 pendientes de provisión |
| 13 columnas de metadatos | Declaradas creadas por el ADR; aplicación provisional |
| Índices de siete campos | Declarados creados por el ADR |
| Vista `All Documents` | Declarada creada por el ADR |
| Validación automática por tipo | Diseñada; pendiente de validadores |
| Ingesta automática Wix → SharePoint | Diseñada; no activada |
| Creación automática de carpetas | No activada |
| Microsoft Graph App-Only / Sites.Selected | Diseñado; no acreditado como operativo |
| Power Automate | No activado para esta ingesta |
| Cadena SHA-256 extremo a extremo | Diseñada; ejecución E2E pendiente |
| Retención Purview | No activada |
| DLP | No activado |
| Envío o registro oficial ante AEAT | No acreditado por esta arquitectura |
| Certificación/conformidad Veri*Factu | No acreditada por esta arquitectura |

La presencia de código de transporte en el repositorio no demuestra que las credenciales, permisos, automatizaciones o entrega real estén configurados y funcionando.

## 7. Salvaguardas fiscales, laborales y de cumplimiento

- SharePoint es custodia documental; no es por sí mismo registro oficial AEAT, sistema de facturación verificable, libro contable legalizado ni sistema de registro horario legalmente validado.
- El ADR no constituye certificación Veri*Factu, envío a AEAT ni prueba de cumplimiento legal.
- No declarar una factura, libro o paquete como presentado ante AEAT por el hecho de archivarlo en SharePoint.
- Los documentos laborales deben conservar su clasificación y acceso restringido; no exigirles campos fiscales.
- La activación de la ingesta requiere validar SSOT Wix, esquema por tipo documental, licencias Microsoft aplicables, permisos, privacidad y aceptación profesional fiscal/laboral.

## 8. Referencias y precedencia

1. [ADR-2026-12-11-RAW-SOURCE-REPOSITORY](ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md): autoridad sobre naturaleza del dato fuente, responsabilidades, integridad y separación de derivados.
2. [RAW-SOURCE-REPOSITORY-ACTION-PLAN](RAW-SOURCE-REPOSITORY-ACTION-PLAN.md): plan y gates de ejecución.
3. ADR `ADR-2026-10-04-001-Metadatos-Condicionales.md` en la biblioteca: antecedente específico de columnas/metadatos condicionales; no define la naturaleza del dato.
4. Este documento: identidad, árbol físico conocido y estado de capacidades.
5. Dossiers Capa Externa/Capa 3: detalle técnico, subordinado al ADR raw-source.
6. `docs/STATE-NOW.md`: evidencia y estado operativo fechado.

**Esquemas sustituidos:** quedan descartadas como diseños vigentes las propuestas de sitio `MarianMadrid-Administracion`, biblioteca `MarianMadrid-Evidencias`, bibliotecas paralelas `01-Fiscal`…`05-Auditoria-Sistema` y el árbol `Archivo Documental/Documentos` como destino alternativo. No deben reaparecer en documentos activos ni usarse para crear estructura duplicada.

# Actualización de evidencia técnica — 2026-12-07

Esta actualización prevalece sobre las filas de estado anteriores cuando describan permisos Graph como meramente diseñados. El árbol documental e identidad de la biblioteca de las secciones anteriores se mantienen.

## Permiso Graph — estado actualizado

[Verificado en evidencia Entra aportada el 2026-12-07] La aplicación Wix tiene configurado el permiso Microsoft Graph `Sites.Selected` de tipo Application y Entra mostró `Grant consent successful`. La evidencia indica que el permiso delegado `User.Read` ya no aparece en la lista persistente.

[Pendiente] La concesión explícita de rol `write` a la aplicación sobre la site collection `MarianMadridCumplimiento` no estaba creada ni verificada. `Sites.Selected` con consentimiento administrativo no concede por sí solo acceso al sitio. No declarar acceso app-only efectivo hasta listar el grant del sitio y confirmar la aplicación y el rol.

[No comprobado] Lectura, escritura, carga de archivo y read-back desde Wix usando la identidad app-only. No se hicieron escrituras en SharePoint en la evidencia aportada.

## Metadato Choice `TipoDocumento`

[Verificado en SharePoint REST, 2026-12-07] La columna `TipoDocumento` tiene `InternalName=TipoDocumento`, tipo `Choice` y `FillInChoice=false`. Sus opciones exactas son:

`F1`, `F2`, `R1`, `Albaran`, `CierreZ`, `Paquete`, `Laboral`, `Inventario`, `Otro`.

No se admite un valor libre como `ACCOUNTING_QUARTERLY`. No mapearlo automáticamente a `Paquete` sin aprobación semántica. Para un borrador interno no presentado a AEAT, no asignar tipos fiscales ni estados de envío AEAT ficticios. La evidencia no acredita una escritura de metadatos.

El ADR alojado en SharePoint declara 13 columnas opcionales, siete índices y la vista `All Documents`; la evidencia incluida confirma directamente el contrato Choice de `TipoDocumento`, pero no constituye una relectura completa de las 13 columnas, índices ni validadores.

## Contrato de integración en código

El estado contrastado del código de `main` en SHA `496bfe0d43f9b4d388a84fce53d186f752c70434` se desarrolla en [CAPA3-SHAREPOINT-IMPLEMENTATION-STATE-2026-12-07](../integraciones/CAPA3-SHAREPOINT-IMPLEMENTATION-STATE-2026-12-07.md).

Hallazgo pendiente: el constructor de manifest inspeccionado en `src/backend/exports/exportContract.js` devuelve `SYNTHETIC_TEST` para filas marcadas y rechaza conjuntos sin marcador. No genera `PRODUCTION_CANDIDATE`, aunque el adaptador Graph contempla esa ruta. Por tanto, la ruta productiva no tiene productor demostrado en el flujo actual. No resolverlo mediante clasificación por fecha.

**Estado actualizado:** estructura SharePoint identificada; permiso `Sites.Selected` consentido; grant específico `write` pendiente; mapeo de metadatos incompleto; transporte Wix → SharePoint y verificación SHA-256 extremo a extremo no comprobados.


## 9. Comprobación administrativa adicional — 2026-12-07

- [Verificado en Entra portal] La app `wix-marianmadrid-capa3-sync` (Client ID `7f2fe5bf-b5b2-483a-bafd-d3479e11ffef`) tiene Microsoft Graph `Sites.Selected` tipo Application con admin consent Granted.
- [Verificado mediante SharePoint connector] El sitio y la biblioteca de destino existen; Site ID y Drive ID coinciden con los registrados en la sección 1. La biblioteca `Documentos` es distinta y no debe sustituir a `MarianMadrid_RegistroFiscal`.
- [No verificado] El grant de recurso `write` para esta app. La ficha de permisos de Enterprise Application no mostró un contexto de sitio, pero esa observación no sustituye `GET /sites/{site-id}/permissions`. Registrar el grant como pendiente de consulta autoritativa, no como inexistencia demostrada.
- [Pendiente] Consultar `GET /sites/{site-id}/permissions`; comprobar `application.id` igual al Client ID de Wix y `roles` que incluya `write`. Si falta, crear el grant con `POST /sites/{site-id}/permissions`, rol `write`, usando identidad de aprovisionamiento separada. No añadir `Sites.ReadWrite.All` ni `Sites.FullControl.All` a la app Wix.
- [Pendiente] Confirmar los cinco secretos Wix, resolver clasificación productiva y metadatos, y ejecutar upload/read-back SHA-256 desde Wix Runtime con datos sintéticos. No activar cron antes de completar la prueba.

La sesión administrativa y la lectura del conector no han modificado SharePoint ni Entra. El acceso delegado del conector no demuestra acceso app-only de Wix.


## Addendum vinculante — repositorio de fuentes atómicas (2026-12-11)

La decisión actualizada está definida en [ADR-2026-12-11-RAW-SOURCE-REPOSITORY](ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md) y su ejecución en [RAW-SOURCE-REPOSITORY-ACTION-PLAN](RAW-SOURCE-REPOSITORY-ACTION-PLAN.md). Esta decisión prevalece sobre cualquier descripción anterior de la biblioteca como destino de registros contables/fiscales ya agregados o transformados.

`MarianMadrid_RegistroFiscal` conservará hechos fuente independientes y documentos originales, con sus IDs, procedencia, fechas diferenciadas, versiones y hashes. No se infieren hechos ni se convierten reservas, pedidos, pagos, devoluciones, facturas, fichajes o movimientos en otros tipos de hecho. Las correcciones son nuevos eventos/documentos relacionados. Wix Apps/CMS sigue siendo SSOT de cada dominio; SharePoint es custodia complementaria y no escribe de vuelta en Wix.

El gestor/contable accede a las fuentes y genera libros, asientos, clasificaciones, conciliaciones, declaraciones e informes en zona derivada separada. La aplicación no decide cuentas PGC, deducibilidad, devengo ni tratamiento fiscal en el registro fuente. Power Automate se limita a validar recepción, alertar y mantener estados auxiliares; no modifica la fuente ni los ledgers Wix.

Se preserva el árbol histórico. No mover, renombrar ni reclasificar documentos existentes sin inventario y aprobación. El gestor tendrá lectura sobre fuentes y escritura solo en derivados; los permisos reales, versionado, auditoría, retención y protección contra eliminación siguen pendientes de prueba. Append-only de aplicación no equivale a WORM de SharePoint.

**Impacto:** los exportadores actuales que preparan paquetes agregados no se consideran canal suficiente para cumplir esta decisión. Antes de habilitar entregas debe inventariarse cobertura por writer/proceso, definir contratos raw versionados por dominio, probar igualdad/round-trip y read-back SHA-256, y separar claramente fuente, ledger de entrega y derivados profesionales. Ningún cambio activa por sí mismo Graph Runtime, crons, Power Automate, remisión AEAT o producción.


## Decisión raw-source — corrección de alcance (2026-12-11)

La biblioteca no es un registro contable preparado por Wix. Es custodia de fuentes: cada hecho de cada proceso se conserva como evento independiente con su ID original, tipo, payload permitido, procedencia, versión, fechas y hash; los documentos originales se conservan byte a byte. Una corrección genera otro evento/documento enlazado, nunca sobrescribe el original. No convertir reservas en facturas, pedidos en cobros, cobros en ingresos, devoluciones en rectificativas ni agenda en fichajes.

La gestoría accede directamente en lectura a la zona fuente y elabora los libros, asientos, clasificaciones, conciliaciones, informes y declaraciones en zona derivada separada. Los campos PGC, deducibilidad, devengo, IVA calculado o interpretación fiscal no pertenecen a los metadatos de fuente. Power Automate se limita a validar recepción, avisar y mantener estados auxiliares; no modifica el registro fuente ni escribe en Wix.

Las carpetas existentes se preservan como árbol histórico. `05_Paquetes_Gestoria_Trimestral` es para derivados/entregables, no para la fuente. La clasificación funcional definitiva de cada documento requiere inventario; no mover ni renombrar contenido en esta fase. Append-only de aplicación no equivale a WORM de SharePoint: versionado, retención, auditoría y protección contra eliminación deben verificarse en el tenant.


## Addendum vinculante — mapa de ocho raíces y custodia raw — 2026-12-13

El mapa aprobado por el propietario y el código de enrutamiento se consolidan en RAW-SOURCE-EIGHT-ROOT-MAP.md y RAW-SOURCE-MONTHLY-ROUTING.md.

- La biblioteca mantiene exactamente ocho raíces: 01_Facturacion_Emitida, 02_Facturacion_Recibida_Proveedores, 03_Cierres_Z_Diarios, 04_Libros_Registro_AEAT, 05_Paquetes_Gestoria_Trimestral, 06_Inventario_y_Stock, 07_Laboral_RD8_2019 y 08_Auditoria_y_Trazabilidad. Se prohíbe 09_Eventos_Operativos_Raw.
- 05_Paquetes_Gestoria_Trimestral se reserva a derivados. Las fuentes operativas raw (reservas, pedidos, pagos, TPV, caja, facturas, devoluciones y documentos) van a 08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw; inventario raw queda bajo 06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw; laboral raw queda bajo 07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM con ACL segregada.
- El árbol histórico no se mueve, renombra ni reclasifica. Las raíces 05 y 07 no estaban presentes en la lectura física más reciente; su provisión queda pendiente.
- El router solo calcula rutas allowlisted por occurredAt; no crea carpetas ni escribe. No se activará por llegada de un evento.
- El sobre fuente conserva el payload original y los IDs/timestamps de origen. Los documentos se copiarán byte a byte; SHA-256 preenvío y read-back deberán coincidir. IDs Graph/estado de entrega quedan fuera del payload, en manifiesto/ledger técnico separado.
- La acción de creación de carpetas disponible en esta sesión no permite fijar driveId exacto. No se invocó para evitar que la biblioteca predeterminada Documentos vuelva a ser destino. SharePoint no ha cambiado.

El detalle de ocho raíces, rutas mensuales, metadatos/IDs técnicos y gates se encuentra en el mapa enlazado. La producción permanece NO-GO y EXTERNAL_INTEGRATION_READ_ONLY=true hasta completar ACL, retención, writer raw y E2E sintético.


## Reconciliación física y rutas canónicas — 2026-12-17

La lectura Graph GET-only del 17-12-2026 confirma ocho raíces físicas en la biblioteca canónica `MarianMadrid_RegistroFiscal`. El usuario confirmó la eliminación de las carpetas QA y la lectura de la raíz no devolvió `_QA_SINTETICO`. No se recreará ese árbol.

El router `src/backend/exports/rawSharePointRouting.js` y la allowlist RAW de `src/backend/exports/sharePointGraph.js` generan rutas directas relativas a la biblioteca:
- Ocho dominios operativos bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`.
- Inventario bajo `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM`.
- Laboral bajo `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM`; no se intercala `01_Fuentes_Atomicas_Raw`.

Las rutas terminales se observaron físicamente, pero no todas las particiones año/mes. El router no crea carpetas y el transporte falla cerrado cuando una ruta no existe. No inferir disponibilidad mensual a partir de la existencia de la raíz.

El aprovisionador PowerShell y los workflows heredados de QA/preflight están retirados como no-op. No ejecutarlos ni reconstruirlos. Las ACL efectivas de la identidad Graph writer, el grant app-only y los permisos Power Automate siguen pendientes de certificación. La conciliación con el Outbox Wix requiere un endpoint autenticado GET-only aún no desplegado; hasta entonces PA solo puede hacer observación de SharePoint y no declarar conciliación Wix↔SharePoint completa.
