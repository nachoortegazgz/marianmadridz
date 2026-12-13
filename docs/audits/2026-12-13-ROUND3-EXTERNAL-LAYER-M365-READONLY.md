# Ronda 3 — auditoría M365, normativa y correcciones de capa externa

**Fecha:** 2026-12-13  
**Estado:** READ-ONLY GRAPH COMPLETADO EN LO EXPUESTO POR EL CONECTOR · NO-GO PARA ESCRITURAS / PRODUCCIÓN  
**Rama:** `docs/external-layer-closeout-checklist`  
**SHA de referencia del cambio de ruta (pendiente CI de esta rama):** `6d0960333728c9831bab3c6640d169688b0f7122`  
**SHA validado para código y CI de esta ronda:** `cf604e8f6c1a8b30f13ec9b4bd905bbcf9c2cce3` (cambios posteriores, si los hubiera, son únicamente documentales).

## 1. Resultado ejecutivo

- Las ocho raíces canónicas **están físicamente presentes** en `MarianMadrid_RegistroFiscal`. La afirmación previa de que solo existían seis queda sustituida por esta lectura Graph fechada.
- La ACL no es uniforme: cinco raíces heredan grupos de sitio y tres tienen permisos directos/únicos. Es un **hallazgo P0** por exposición y capacidad de escritura heredada.
- Las cuatro ubicaciones `_QA_SINTETICO` previstas no existen. Los destinos externos `Documents` y el sitio QA revocado no son rutas válidas.
- El catálogo consultado con `get_sensitivity_labels` devolvió una lista vacía. Esto no demuestra que no existan políticas de retención ni etiquetas de retención aplicadas: el conector no expone la lectura de configuración Purview de retención.
- No hay acción de conector para `GET /sites/{site-id}/permissions`, configuración de auditoría del tenant, versión de biblioteca, papelera/Preservation Hold Library ni residencia del tenant. Se clasifican como (A), no como trabajo omitido.
- La revisión normativa confirma que seis años mercantiles y cuatro años de prescripción tributaria son plazos de distinta naturaleza; no son alternativas. La jornada tiene cuatro años específicos y sujetos de acceso propios.
- `syntheticQaPath()` tenía un defecto: insertaba `_QA_SINTETICO` tras la raíz de primer nivel, no tras la carpeta RAW base. Se corrigió y se añadieron tests que fijan las tres rutas RAW.
- El provisionador de ocho raíces ahora tiene modo de planificación sin autenticación, `-Execute`, `-WhatIf` y scope delegado `Sites.Selected`; se añadió prueba Pester de idempotencia/no-toque histórico. La prueba está pendiente de CI de esta rama.
- El script antiguo que apuntaba al sitio QA externo/`Documents` se sustituyó por un stub fail-closed. No se eliminó su historial Git.
- No se ejecutó ninguna escritura en SharePoint, cambio de ACL, cambio de retención, flujo Power Automate ni writer Wix.

## 2. Identidad de recurso y lectura física

**Sitio:** `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`  
**Site ID:** `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`  
**Biblioteca:** `MarianMadrid_RegistroFiscal`  
**Drive ID:** `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`

Lecturas ejecutadas:
- Resolver sitio por hostname + site path con la conexión SharePoint de `admin@marianmadrid.es`.
- Enumerar drives del sitio; seleccionar por ID exacto y nombre de biblioteca.
- Enumerar hijos de la raíz del drive canónico.
- Leer `/permissions` de cada una de las ocho carpetas raíz.
- Enumerar hijos de los cuatro padres de rutas QA.

### 2.1 Ocho raíces — PROVISIONED

| Raíz canónica | Existencia física | Permisos raíz | Inheritance |
|---|---|---|---|
| `01_Facturacion_Emitida` | PROVISIONED | Owners: owner; Visitors: read; Members: write | Heredada |
| `02_Facturacion_Recibida_Proveedores` | PROVISIONED | Owners: owner; Visitors: read; Members: write | Heredada |
| `03_Cierres_Z_Diarios` | PROVISIONED | Owners: owner; Visitors: read; Members: write | Heredada |
| `04_Libros_Registro_AEAT` | PROVISIONED | Owners: owner; Visitors: read; Members: write | Heredada |
| `05_Paquetes_Gestoria_Trimestral` | PROVISIONED | Owners: owner; sin Members/Visitors en la respuesta; enlace existingAccess read | Única/directa |
| `06_Inventario_y_Stock` | PROVISIONED | Owners: owner; Visitors: read; Members: write | Heredada |
| `07_Laboral_RD8_2019` | PROVISIONED | Owners: owner; sin Members/Visitors en la respuesta; enlace existingAccess read | Única/directa |
| `08_Auditoria_y_Trazabilidad` | PROVISIONED | Owners: owner; Members: read; sin Visitors en la respuesta; enlace existingAccess read | Única/directa |

**Cuantificación:** 5/8 raíces con ACL heredada; 3/8 con entradas directas y `inheritedFrom=null`. El endpoint de permisos devuelve el origen de herencia por permiso, pero no un booleano independiente `breakInheritance`; la columna se infiere de los permisos directos/heredados. Las respuestas incluyen además entradas `existingAccess` de lectura sin principal legible: requieren resolución en el portal/Graph de permisos compartidos.

**Hallazgo P0:** las raíces 01–04 y 06 conceden `write` al grupo Members heredado. 05 y 07 son mucho más restrictivas; 08 concede `read` a Members. No es aceptable tratar la biblioteca como un espacio homogéneo. La raíz 07 contiene jornada y datos laborales, por lo que su aislamiento es obligatorio por diseño y debe ser probado por identidad.

Endpoint ejecutado para cada raíz: `GET /drives/{drive-id}/items/{root-item-id}/permissions` (acción del conector `list_item_permissions`). La raíz de biblioteca se enumeró mediante `GET /drives/{drive-id}/root/children`; las rutas internas mediante `GET /drives/{drive-id}/root:/{path}:/children` / equivalente de lista por ruta.

## 3. Matriz Graph G1–G6

| ID | Control | Resultado real | Fuente / endpoint | Clasificación |
|---|---|---|---|---|
| G1 | Grants de sitio, incluyendo Sites.Selected | No se obtuvo la lista de `/sites/{site-id}/permissions`; la lectura de ACL de carpetas no prueba grant app-only. No se ha detectado ni descartado permiso tenant-wide. | No existe acción Graph HTTP genérica ni acción de permisos de sitio en las herramientas SharePoint disponibles. | **(A) CAPACIDAD** |
| G2 | ACL de ocho raíces | Lectura completada: 5 heredadas, 3 directas; matriz §2.1. | `GET /drives/{drive-id}/items/{item-id}/permissions`, 8 llamadas `list_item_permissions`. | **COMPLETADO** |
| G3 | Retención Purview | `get_sensitivity_labels` devolvió lista vacía. Sensitivity labels no equivalen a retention labels; no se leyó política, etiqueta de retención aplicada, modo, duración, regulatory record ni lock. | Acción `get_sensitivity_labels`; no se expone el endpoint de retención de Purview ni lectura de configuración de biblioteca. | **(A) CAPACIDAD** |
| G4 | Auditoría del tenant | No se pudo leer configuración de Unified Audit Log, eventos habilitados, retención efectiva ni roles lectores. | No hay acción Purview/Compliance/Audit en herramientas conectadas. | **(A) CAPACIDAD** |
| G5 | Versionado, papelera, Preservation Hold Library y administradores con capacidad de borrado | No se pudo leer configuración de version history, límites, papelera, PHL ni roles administrativos efectivos. | No hay acción de configuración de biblioteca/tenant ni consulta PHL/Recycle Bin en el conector. | **(A) CAPACIDAD** |
| G6 | Residencia / EU Data Boundary | No se pudo consultar la ubicación de datos del tenant ni confirmar Multi-Geo/Advanced Data Residency. El dominio SharePoint y el site ID no demuestran región física. | No hay acción de Microsoft 365 admin / tenant data location. | **(A) CAPACIDAD** |

**Distinción importante:** el propietario había confirmado consentimientos y conexiones en conversaciones previas. Eso no sustituye la lectura del grant de aplicación en este Site ID. Tampoco una ACL delegada sobre carpetas demuestra que la aplicación Wix tenga `Sites.Selected: write` en el sitio canónico.

## 4. Subárbol QA y ruta canónica

Lecturas de hijos realizadas en:
- `05_Paquetes_Gestoria_Trimestral/2026-T4`: existen `Acuse_Envio_AEAT`, `Mayor_Contable`, `Resumen_IVA_IRPF`; no existe `_QA_SINTETICO`.
- `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw`: existe `Movimientos_Fuente`; no existe `_QA_SINTETICO`.
- `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw`: no se observaron hijos; no existe `_QA_SINTETICO`.
- `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`: existen ocho carpetas de dominio (reservas, pedidos, pagos, TPV, caja, devoluciones, facturas, documentos); no existe `_QA_SINTETICO`.

Estado: las ocho raíces son **PROVISIONED**; las cuatro carpetas QA son **PLANNED / NOT PROVISIONED**. No se ha creado ni cambiado ACL alguna.

### Plantilla de rutas fijada

`syntheticQaPath(relativePath)` inserta `_QA_SINTETICO` después del segundo segmento, que es la carpeta RAW base, para las tres raíces RAW permitidas:

- Inventario: `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/_QA_SINTETICO/{subruta}`
- Laboral: `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/_QA_SINTETICO/{subruta}`
- Eventos: `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/_QA_SINTETICO/{dominio}/{AAAA}/{MM}`
- C3: ruta independiente `05_Paquetes_Gestoria_Trimestral/_QA_SINTETICO`.

Solo 4 de 8 raíces reciben QA porque el writer RAW tiene allowlist exclusiva de 06, 07 y 08; C3 usa 05. 01–04 son destinos fiscales/libros/cierres y no forman parte del writer RAW ni de la allowlist. El código C3 no resuelve 01–04 como destino QA.

## 5. Normativa N1–N7 — fuentes oficiales revisadas 2026-12-13

| ID / dominio | Norma y criterio verificado | Plazo / sujetos | Control M365 propuesto | Estado |
|---|---|---|---|---|
| N1 — fiscal/mercantil | Código de Comercio art. 30: conservar libros, correspondencia, documentos y justificantes del negocio 6 años desde último asiento. LGT arts. 66 y 70: prescripción general de derechos tributarios 4 años; las obligaciones formales de conservación para terceros pueden extenderse al plazo mercantil si es superior; ciertos supuestos de bases/cuotas/deducciones tienen comprobación de 10 años (art. 66 bis). | 6 años mercantiles no se sustituyen por 4 años de prescripción tributaria. Los plazos pueden ser superiores por obligaciones específicas, procedimientos o activos. | Etiqueta de retención fiscal 6 años como mínimo operativo por tipo de registro, con disposición revisada; no borrado automático indiscriminado. | **VERIFICADO en fuente; asignación a negocio pendiente** |
| N2 — jornada laboral | ET art. 34.9: registro diario con inicio/fin; conservación 4 años; a disposición de trabajadores, representantes legales e Inspección de Trabajo y Seguridad Social. | 4 años para registros de jornada; no extrapolar este plazo a toda la documentación laboral. | Etiqueta específica 4 años en raíz 07; ACL única por RR. HH./empleador, acceso individual de trabajador y acceso legal de representantes/Inspección según proceda. | **VERIFICADO en fuente; ACL/etiqueta pendiente** |
| N3 — facturas | RD 1619/2012 arts. 6 y 15: numeración correlativa dentro de cada serie; factura rectificativa cuando proceda, emitida como nueva factura que identifica la rectificada. No se reescribe el original. | Rectificación tan pronto se conozcan causas, dentro del límite del art. 15.3 (cuatro años desde devengo/circunstancia), sujeto a excepciones del propio artículo. | Conservar original y rectificativa como documentos distintos; registro append-only y trazabilidad entre ambos. | **VERIFICADO en fuente; implementación fiscal pendiente** |
| N4 — SIF / VERI*FACTU | RD 1007/2023 arts. 8–13 y Orden HAC/1177/2024: integridad/inalterabilidad, secuencia/encadenamiento, huella/hash, firma cuando proceda, registro de eventos y declaración responsable del productor. VERI*FACTU tiene particularidad de remisión y excepción de firma electrónica conforme al Reglamento. | RDL 15/2025: contribuyentes del art. 3.1.a (Impuesto sobre Sociedades) antes de 01-01-2027; resto del art. 3.1 antes de 01-07-2027. Para Marian no se determina cuál fecha sin confirmar forma jurídica y régimen. | El SIF debe satisfacer los requisitos en el sistema de facturación. SharePoint/Purview es custodia auxiliar, no certifica el SIF ni sustituye la declaración responsable. | **VERIFICADO en fuente; régimen de Marian pendiente** |
| N5 — factura electrónica B2B | Ley 18/2022, RD 238/2026 y Orden HAC/1028/2026 (publicada 05-10-2026; entrada en vigor 06-10-2026). Aplica a transacciones entre empresarios/profesionales dentro del ámbito y con excepciones del RD; no convierte todas las facturas B2C en B2B. | 12 meses (06-10-2027) para volumen anual anterior >8 M€: emitir, remitir, recibir y comunicar estados/pagos. 24 meses (06-10-2028) para el resto: emitir, remitir y recibir; las personas jurídicas con volumen ≤8 M€ también informan estados/pagos. 36 meses (06-10-2029) para personas físicas y entidades en atribución de rentas para informar estados/pagos. Verificar forma jurídica y volumen. | Mantener factura estructurada, original, estados y acuses; interoperabilidad y evidencia de recepción. | **VERIFICADO en fuente; umbral/actividad de Marian pendiente** |
| N6 — SII / TicketBAI | AEAT: SII obligatorio para REDEME, grandes empresas (>6.010.121,04 € de volumen), grupos IVA y supuestos específicos; voluntario para otros. TicketBAI afecta a obligados sujetos a competencia normativa de Haciendas Forales de Álava, Bizkaia o Gipuzkoa. | No asumir SII: verificar REDEME, grupo IVA, volumen, periodo mensual y supuestos especiales. TicketBAI no aplica por el mero hecho de operar en España; requiere nexo foral. Para un obligado de territorio común en Madrid, no aplica salvo sujeción foral por puntos de conexión. | Campos de configuración fiscal separados y control de obligación por contribuyente/territorio; no activar integración SII/TicketBAI sin dictamen de gestoría. | **VERIFICADO en fuente; condición individual pendiente** |
| N7 — privacidad | RGPD arts. 6, 17.3(b), 32; LO 3/2018 art. 32. Base jurídica por finalidad: contrato donde corresponda, obligación legal para facturación/contabilidad/jornada, interés legítimo solo tras ponderación para seguridad/telemetría. La supresión puede limitarse cuando el tratamiento sea necesario para cumplir obligación legal o formular/ejercer/defender reclamaciones; LO 3/2018 regula bloqueo de datos cuando proceda. | No existe un plazo único para todos los datos personales. Aplicar finalidad, minimización, bloqueo, acceso y supresión al terminar cada plazo y revisar litigios/obligaciones. | Retención por clase de dato y etiqueta; ACL mínima, DLP, auditoría, bloqueo y disposición documentada. No aplicar una etiqueta uniforme a la biblioteca. | **VERIFICADO en fuente; bases concretas/registro de actividades pendiente** |

### Fuentes oficiales y fechas

- Código de Comercio, Real Decreto de 22-08-1885, BOE-A-1885-6627, art. 30: https://www.boe.es/eli/es/rd/1885/08/22/(1)
- Ley 58/2003, General Tributaria, BOE-A-2003-23186, texto consolidado consultado con actualización 25-11-2026, arts. 66, 66 bis y 70: https://www.boe.es/eli/es/l/2003/12/17/58/con
- Estatuto de los Trabajadores, RDL 2/2015, BOE-A-2015-11430, texto consolidado consultado con actualización 18-11-2026, art. 34.9: https://www.boe.es/eli/es/rdlg/2015/10/23/2/con
- RD 1619/2012, BOE-A-2012-14696, texto consolidado consultado con actualización 31-03-2026, arts. 6 y 15: https://www.boe.es/eli/es/rd/2012/11/30/1619/con
- RD 1007/2023, BOE-A-2023-24840, texto consolidado actualizado 03-12-2025: https://www.boe.es/eli/es/rd/2023/12/05/1007/con
- RDL 15/2025, BOE-A-2025-24446, publicado 03-12-2025, DF primera: https://www.boe.es/eli/es/rdl/2025/12/02/15
- Orden HAC/1177/2024, BOE-A-2024-22138: https://www.boe.es/eli/es/o/2024/10/17/hac1177/con
- Ley 18/2022, BOE-A-2022-15818: https://www.boe.es/eli/es/l/2022/09/28/18/con
- RD 238/2026, BOE-A-2026-7295: https://www.boe.es/eli/es/rd/2026/03/25/238/con
- Orden HAC/1028/2026, BOE-A-2026-20587, publicada 05-10-2026, vigente desde 06-10-2026: https://www.boe.es/eli/es/o/2026/10/02/hac1028/con
- AEAT, preguntas frecuentes SII: https://sede.agenciatributaria.gob.es/Sede/impuestos-tasas/iva/iva-libros-registro-iva-traves-aeat/preguntas-frecuentes.html
- Gobierno Vasco, ámbito TicketBAI: https://www.euskadi.eus/gobierno-vasco/-/programa-ticketbai/
- RGPD (UE) 2016/679: https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=es
- LO 3/2018, BOE-A-2018-16673: https://www.boe.es/eli/es/lo/2018/12/05/3/con
- AEPD, seguridad de tratamientos (actualizado 13-11-2023): https://www.aepd.es/derechos-y-deberes/cumple-tus-deberes/medidas-de-cumplimiento/seguridad-de-los-tratamientos

## 6. Separación de retención y ACL por raíz — diseño propuesto

**La biblioteca no debe tener una única política de retención para todos los datos.**

| Raíz | Clase | Retención de diseño | ACL de diseño |
|---|---|---|---|
| 01 Facturación emitida | Facturas originales y registros SIF asociados | 6 años mercantiles como base; revisar plazos especiales/rectificación/inspección | Gestoría lectura; administración restringida; aplicación escritura create-only solo en ruta RAW autorizada |
| 02 Facturación recibida | Facturas de proveedor y justificantes | 6 años mercantiles como base; revisar deducciones/activos y plazos superiores | Gestoría lectura; administración restringida |
| 03 Cierres Z diarios | Cierres y soporte contable | 6 años como documentación justificativa; no eliminar por mero vencimiento de 4 años fiscales | Gestoría lectura; responsables de caja acceso mínimo; aplicación solo si flujo aprobado |
| 04 Libros registro AEAT | Libros/soporte tributario | 6 años como base mercantil; revisar plazos ampliados del art. 66 bis LGT | Gestoría lectura/escritura de derivados aprobados; RAW original separado |
| 05 Paquetes gestoría | Documentos derivados y acuses | Hereda el mayor plazo de fuentes/obligaciones del paquete; revisión profesional antes de disposición | Gestoría write; administración controlada; no usar como repositorio RAW |
| 06 Inventario y stock | Movimientos/ajustes y soporte de valoración | 6 años si soporta contabilidad; ampliar si afecta a activos/regularizaciones | Gestoría lectura; responsables inventario mínimo; RAW create-only por aplicación |
| 07 Laboral RD8 2019 | Registros de jornada y correcciones | 4 años para jornada (ET 34.9); otras clases laborales con su propio calendario | ACL única: empleador/RR. HH.; acceso individual del trabajador; representantes/Inspección conforme a derecho; gestoría solo con encargo y necesidad |
| 08 Auditoría y trazabilidad | Eventos de reservas, pedidos, pagos, TPV, caja, devoluciones, facturas y documentos | Etiqueta por clase: 6 años cuando sea soporte mercantil/fiscal; calendario específico y minimizado para telemetría no fiscal | ACL única; separar dominios/PII; aplicación write create-only; gestoría read cuando sea necesario |

### Modelo Purview propuesto

1. Crear etiquetas de retención separadas, al menos `FISCAL-MERCANTIL-6Y` y `JORNADA-LABORAL-4Y`, más etiquetas por clase para eventos operativos que no deban heredar el plazo fiscal.
2. Publicar las etiquetas a la biblioteca canónica y aplicar etiqueta predeterminada a nivel de carpeta donde el contenido sea homogéneo. Microsoft Purview permite etiquetas predeterminadas en biblioteca, carpeta o document set; los elementos heredan la etiqueta de su carpeta más próxima.
3. En raíz 08, no aplicar una etiqueta uniforme: usar carpetas de dominio/metadata y etiquetas específicas según si el evento soporta una obligación fiscal/mercantil o es solo telemetría.
4. Usar etiqueta de record estándar cuando se necesite controlar edición y disposición con capacidad de unlock/revisión. No afirmar que versionado es inalterabilidad.
5. No aplicar `regulatory record` a toda la biblioteca. Ese tipo de etiqueta bloquea edición y borrado de forma irreversible; solo aplicarla a categorías documentales concretas si asesoría jurídica y gestoría confirman el requisito y el proceso de disposición.
6. La retención Purview es control de custodia/disposición M365, no certificación del SIF/VERI*FACTU. Los requisitos del sistema de facturación deben cumplirse en el sistema que emite/registra.
7. No activar políticas/etiquetas hasta validar licencia Purview, roles, herencia, comportamiento con documentos existentes, adjuntos, retención legal y pruebas con datos sintéticos.

Fuentes Microsoft:
- Etiquetas predeterminadas en bibliotecas/carpetas: https://learn.microsoft.com/en-us/purview/create-apply-retention-labels
- Retención en SharePoint/OneDrive: https://learn.microsoft.com/en-us/purview/retention-policies-sharepoint
- Records management y restricciones record/regulatory record: https://learn.microsoft.com/en-us/purview/records-management
- Residencia SharePoint/OneDrive: https://learn.microsoft.com/microsoft-365/enterprise/m365-dr-service-spo

## 7. Correcciones E1–E7

| ID | Corrección | Estado / evidencia |
|---|---|---|
| E1 | Retirar Wix Preview del plan E2E y fijar published-site runtime | **CORREGIDO EN PLAN.** PR #1023 fusionada, merge `807ec6e1c03300aac3a8919714cb1e5879224d12`; retiró `playwright.config.js`, harnesses Playwright Preview y specs legacy. Existe `.github/workflows/wix-published-site-runtime.yml`, pero es smoke anónimo read-only; no acredita Wix Runtime autenticado ni Graph E2E. Preview TPV read-only puede existir como herramienta auxiliar, no como E2E de la capa externa. |
| E2 | Anclar 4 runs CI al mismo SHA y reclasificar PowerShell syntax | **VERIFICADO.** PR #1293, HEAD `257f4bfa2c97734af82374e0d5003963ab5f6d29`; cuatro runs SUCCESS con ese mismo SHA: Backend offline quality gates (49120813944), Secret scanning (49120813888), Documentation quality (49120813878), SharePoint PowerShell syntax (49120813945). El último es parse/lint de scripts, no prueba funcional de SharePoint. |
| E3 | Plantilla literal `syntheticQaPath()` y cobertura de roots | **PASS EN CI OFFLINE.** Corrección en rama; test de 06, 07, 08 y rechazo de 01–04 pasó dentro del backend offline quality gates del SHA `cf604e8f6c1a8b30f13ec9b4bd905bbcf9c2cce3` (run `49126692330`). 05 se gestiona por ruta C3 independiente. |
| E4 | `-WhatIf`, idempotencia y no-toque de históricos | **PASS EN CI OFFLINE.** Provisionador plan-only por defecto, requiere `-Execute`, soporta `-WhatIf`, lee antes de crear y verifica después. El harness PowerShell autocontenido ejecutó dos ciclos, cero duplicados, histórico intacto y WhatIf sin POST. Run `49126692353` en SHA `cf604e8f6c1a8b30f13ec9b4bd905bbcf9c2cce3`. No se ha ejecutado en tenant. |
| E5 | Dueño reproducible de ejecución | **DISEÑO DEFINIDO; NO PROVISIONADO.** Propuesta: identidad administrada dedicada de Azure Automation (o principal federado OIDC), permisos Graph app-only `Sites.Selected` con grant write solo sobre el Site ID canónico, secreto/certificado no exportable cuando aplique, runbook versionado, ejecución por job, registro en Log Analytics y manifiesto de evidencia con SHA/identidad/fecha/rutas/resultados. No usar sesión admin interactiva como ejecución certificada. |
| E6 | Marcar los documentos con estado PROVISIONED/PLANNED | **CORRECCIÓN DOCUMENTAL EN ESTA PR.** Ver matriz §8; la existencia de documentos de diseño no se confunde con provisión real. |
| E7 | Elevar ACL no uniforme a P0 | **CONFIRMADO.** Matriz §2.1; cinco raíces heredadas, tres únicas, Members write heredado en 01–04 y 06. No se cambió ningún permiso. |

## 8. Matriz de estado de los nueve documentos de referencia

| Documento | Estado de lo descrito | Evidencia |
|---|---|---|
| `docs/STATE-NOW.md` | PROVISIONED para ocho raíces; PLANNED para QA, ACL correctiva, retención, audit y E2E | Lecturas Graph §2–4 y matriz G1–G6 |
| `docs/architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md` | PROVISIONED ocho raíces; PLANNED subcarpetas QA | Ocho nombres devueltos en raíz; cuatro padres QA leídos |
| `docs/architecture/WIX-SHAREPOINT-EXTERNAL-LINK-MATRIX.md` | PLANNED integración completa; rutas de código parcialmente implementadas | PR #1293; writer bloqueado por latch |
| `docs/architecture/RAW-SOURCE-REPOSITORY-ACTION-PLAN.md` | PLANNED contratos, productores y E2E por dominio | Sin evidencia Runtime ni read-back |
| `docs/architecture/RAW-SOURCE-EVENT-CONTRACTS.md` | PLANNED / contract design; cobertura real por productor pendiente | Contratos de código/fixtures offline, no payloads Runtime auténticos |
| `docs/architecture/SHAREPOINT-REAL-ARCHITECTURE.md` | PROVISIONED sitio/biblioteca/raíces; PLANNED retención, auditoría, PHL y residencia | Graph read-only §2–3 |
| `docs/architecture/POWER-AUTOMATE-WIX-SHAREPOINT-FLOW-DESIGN.md` | PLANNED: PA-01…PA-05 son diseño, no despliegue | No hay conector de inventario Power Automate |
| `docs/QA-TESTING-POLICY.md` | PLANNED: reglas de ejecución; E2E de capa externa solo published-site | PR #1023 y workflow publicado read-only |
| `docs/architecture/CAPA-EXTERNA-MASTER-DOSSIER.md` | PROVISIONED arquitectura de referencia; PLANNED conectividad, controles M365 y aceptación | Este informe y evidencias citadas |

## 9. Taxonomía de bloqueos

### (A) CAPACIDAD — prueba del límite

- G1: no existe acción expuesta para llamar `GET /sites/{site-id}/permissions` ni request Graph genérico. Prueba literal: `tools.mcp__Microsoft_SharePoint__graph_request({})` → `TypeError: mcp__Microsoft_SharePoint__graph_request is not a function`; `tools.mcp__Microsoft_SharePoint__get_site_permissions({})` → `TypeError: mcp__Microsoft_SharePoint__get_site_permissions is not a function`. Las acciones de carpeta solo leen permisos de drive items.
- G3: no existe acción de lectura de retention policies/labels asignadas a biblioteca, ni de configuración de regulatory records. Prueba literal: `tools.mcp__Microsoft_Purview__get_retention_policies({})` → `TypeError: mcp__Microsoft_Purview__get_retention_policies is not a function`.
- G4: no existe acción Purview/Unified Audit Log.
- G5: no existe acción de configuración de versionado, papelera, Preservation Hold Library ni consulta de roles de borrado.
- G6: no existe acción de Microsoft 365 tenant data location / Multi-Geo / EU Data Boundary.
- Power Automate: no hay namespace/acción de lectura de soluciones, flows, connection references o historial de ejecuciones en las herramientas disponibles.
- No se ha ejecutado el E2E Wix publicado/autenticado: el workflow publicado disponible solo hace smoke anónimo read-only; el conector no ofrece runner Wix Runtime autenticado.

### (B) AUTORIZACIÓN — decisión del propietario

- Provisionar las 11 rutas de destino QA indicadas en la petición final de este informe. Es escritura real en la biblioteca canónica. No se han creado.
- Cambiar ACL, romper herencia, conceder grant Sites.Selected o aplicar políticas/etiquetas Purview no se solicita ni se ejecuta en esta ronda; requieren diseño y autorización específica posterior.

### (C) NO EJECUTADO

- No se dejó pendiente ninguna lectura Graph que el conector disponible sí permitiera para G2 y las rutas QA.
- Las pruebas Pester y los tests Node de la rama todavía esperan ejecución de CI; no se presentan como PASS hasta que GitHub reporte sus resultados.
- No se ha ejecutado la prueba Wix Runtime porque no existe un harness autenticado de E2E publicado en el workflow actual; el smoke read-only no sustituye esa prueba.

## 10. Conteo de ejecución

| Categoría | Conteo | Detalle |
|---|---:|---|
| PASS | 2 | Ocho raíces leídas; permisos de las ocho raíces leídos |
| PASS (CI PR #1293) | 4 | Runs `49120813944`, `49120813888`, `49120813878`, `49120813945`, todos SUCCESS sobre SHA `257f4bfa2c97734af82374e0d5003963ab5f6d29`; no validan tenant |
| PASS (CI Ronda 3) | 4 | Runs `49126692330` (backend), `49126692353` (PowerShell lint + harness), `49126692368` (docs), `49126692312` (secret scanning), todos SUCCESS sobre SHA `cf604e8f6c1a8b30f13ec9b4bd905bbcf9c2cce3` |
| FAIL | 0 | No se reporta fallo de lectura Graph en las operaciones disponibles |
| SKIPPED | 5 | G1, G3, G4, G5, G6 por capacidad no expuesta |
| NOT RUN | 3 | E2E Wix Runtime; cambios de ACL/grant; configuración Purview/auditoría/residencia |

## 11. Decisión de operación

Mantener `EXTERNAL_INTEGRATION_READ_ONLY=true`. No activar writer, cron, webhook, Power Automate, pagos, notificaciones ni producción fiscal. No cambiar ACL ni retención. No mover, editar o borrar históricos. No fusionar PR #1294 ni ninguna otra PR sin autorización explícita.

**Dictamen:** la estructura lógica y las ocho raíces están provisionadas; la capa externa no está completada. El riesgo inmediato P0 es la no uniformidad de ACL y la escritura heredada en 01–04/06. La ruta sintética está corregida en rama, pero el subárbol QA y sus ACL aún no están provisionados. Retención, auditoría, residencia, grant app-only, Power Automate y E2E Runtime permanecen pendientes.


## 12. Petición de autorización de escritura QA (no ejecutada)

Las once rutas de destino canónicas son:

1. `05_Paquetes_Gestoria_Trimestral/_QA_SINTETICO`
2. `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/_QA_SINTETICO/Movimientos_Fuente/2026/12`
3. `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/_QA_SINTETICO/2026/Registros_Horarios_Mensuales/12`
4. `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/_QA_SINTETICO/01_Reservas/2026/12`
5. `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/_QA_SINTETICO/02_Pedidos/2026/12`
6. `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/_QA_SINTETICO/03_Pagos_Transacciones/2026/12`
7. `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/_QA_SINTETICO/04_TPV/2026/12`
8. `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/_QA_SINTETICO/05_Caja_Movimientos/2026/12`
9. `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/_QA_SINTETICO/06_Devoluciones_Reembolsos/2026/12`
10. `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/_QA_SINTETICO/07_Facturas/2026/12`
11. `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/_QA_SINTETICO/08_Documentos/2026/12`

Operación solicitada: crear únicamente los segmentos de carpeta que falten para que existan esas 11 rutas completas, dentro del Site ID y Drive ID indicados en §2; no sobrescribir, renombrar, mover ni borrar ningún elemento existente. La creación es reversible mientras las carpetas permanezcan vacías; una vez que contengan datos no se eliminarán automáticamente. Evidencia: lectura Graph pre/post de cada ruta, IDs Graph, identidad app, timestamp, salida del runbook y SHA-256 del manifiesto de resultados. La autorización no incluye cambios de ACL, grant app-only, retención ni escritura de archivos.


### N7 — base jurídica y minimización por dominio (matriz de trabajo)

| Dominio | Base jurídica candidata (RGPD art. 6) | Minimización / límite | Estado |
|---|---|---|---|
| Reservas | 6.1.b cuando el interesado es parte o solicita medidas precontractuales; 6.1.f solo para prevención de abuso/seguridad tras ponderación | Datos de contacto y prestación necesarios; no copiar notas libres ni datos sensibles no necesarios | PENDIENTE de validar finalidad y textos de información |
| Pedidos | 6.1.b para ejecución del pedido; 6.1.c para registros exigidos por obligaciones fiscales/mercantiles | Mantener líneas, cantidades, precios y estados fuente; separar datos de entrega de datos fiscales | PENDIENTE |
| Pagos | 6.1.b para cobrar/reembolsar; 6.1.c para obligaciones contables/fiscales; 6.1.f para antifraude solo con evaluación | No almacenar PAN/CVV ni credenciales de pago; conservar identificadores de transacción y estado necesarios | PENDIENTE |
| TPV / caja | 6.1.b para el pago; 6.1.c para contabilidad/fiscalidad; 6.1.f para seguridad cuando proceda | Conservar el evento mínimo necesario y recibos; separar registros fiscales de telemetría | PENDIENTE |
| Facturas emitidas/recibidas | 6.1.c obligación legal; 6.1.b cuando corresponda a la relación contractual | Conservar documento y campos exigidos; limitar accesos a gestoría/administración | PENDIENTE |
| Devoluciones | 6.1.b para gestionar devolución; 6.1.c para rectificación/abono y contabilidad | Relacionar con pedido/pago/factura; no sobrescribir la transacción original | PENDIENTE |
| Inventario | 6.1.c cuando soporte contabilidad/valoración fiscal; 6.1.f para control interno solo tras ponderación | Identificadores de producto y movimientos; evitar datos de clientes salvo necesidad documentada | PENDIENTE |
| Jornada laboral | 6.1.c obligación laboral; 6.1.b en aspectos de relación laboral cuando proceda | Identidad, inicio/fin y correcciones; evitar diagnósticos/salud en el registro horario | PENDIENTE |
| Auditoría / seguridad | 6.1.f interés legítimo tras prueba de ponderación, o 6.1.c si una norma exige el evento | Retención breve por tipo de evento; acceso restringido; evitar copiar payloads completos si basta un identificador/hash | PENDIENTE |
| Documentos adjuntos | La base sigue la finalidad y dominio del documento (contrato, obligación legal o reclamación) | MIME, bytes originales y metadatos estrictamente necesarios; no indexar adjuntos irrelevantes | PENDIENTE |

Esta matriz no declara una base jurídica definitiva. La decisión corresponde al responsable del tratamiento, con asesoramiento de gestoría/privacidad, tras revisar contratos, avisos de privacidad, registro de actividades, encargados y finalidades reales. El art. 17.3.b RGPD limita el derecho de supresión cuando el tratamiento sea necesario para cumplir una obligación legal; art. 17.3.e cubre reclamaciones. El art. 32 LO 3/2018 regula el bloqueo cuando proceda rectificación o supresión, impidiendo otros usos durante el plazo de responsabilidades.
