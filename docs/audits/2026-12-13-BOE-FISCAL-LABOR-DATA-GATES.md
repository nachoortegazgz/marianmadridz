# Cierre de contraste normativo fiscal, facturación, laboral y datos — 2026-12-13

**Alcance:** contraste documental de cinco bloques normativos (N1–N5) con el diseño y los contratos del proyecto MARIANMADRIDZ2.  
**Estado:** contraste jurídico-documental realizado; **NO constituye dictamen legal ni certificación de un SIF**. Requiere validación de gestoría/asesoría laboral y confirmación de los datos tributarios del obligado.

## Dictamen ejecutivo

1. La obligación de integridad, conservación, accesibilidad, legibilidad, trazabilidad e inalterabilidad de registros de sistemas informáticos se recoge en el art. 29.2.j LGT, incorporado por Ley 11/2021.
2. El RD 1007/2023 alcanza, entre otros, a contribuyentes IRPF que desarrollan actividades económicas cuando utilizan sistemas informáticos de facturación, aunque solo se usen para parte de la actividad. Debe confirmarse el régimen real y si existe alguna exclusión aplicable (por ejemplo, llevanza de libros registro por SII).
3. La cadena RAW de custodia del proyecto no es la cadena fiscal de registros de facturación exigida por el SIF. No debe presentarse el secuenciador RAW como cumplimiento Veri*Factu ni sustituir el hash/firma fiscal legal.
4. **Cambio normativo reciente:** el RDL 43/2026, publicado el 25-11-2026 y en vigor desde el 26-11-2026, modifica la disposición final cuarta del RD 1007/2023. Para los obligados del art. 3.1, la fecha de adaptación de SIF se vincula al plazo de la letra b) de la DF cuarta del RD 238/2026: 24 meses desde la entrada en vigor de la Orden HAC/1028/2026. La Orden entró en vigor el 06-10-2026; por tanto, el plazo resultante para SIF es **06-10-2028**. No usar ya las fechas históricas 01-01-2027 / 01-07-2027 que figuran en versiones anteriores del RD 1007/2023.
5. La factura electrónica B2B es una obligación distinta. Bajo RD 238/2026, sus plazos son 12 meses para empresas/profesionales con volumen de operaciones superior a 8 millones de euros y 24 meses para el resto, contados desde la Orden HAC/1028/2026: **06-10-2027** y **06-10-2028**, respectivamente. No confundir estos plazos B2B con el plazo SIF, que el RDL 43/2026 fija por referencia al último plazo (24 meses).
6. Los registros de jornada laboral tienen un régimen separado: el art. 34.9 ET exige hora concreta de inicio y fin, conservación durante cuatro años y disponibilidad para las personas trabajadoras, sus representantes legales y la Inspección de Trabajo. La ACL actual de la raíz laboral no acredita este acceso.
7. El proyecto puede estructurar datos y evidencias, pero no puede declarar “100 % legal” solo por disponer de campos, hashes, SharePoint o CI verde. Faltan identidad fiscal del obligado, alcance de cada SIF, declaración responsable del productor, configuración legal, procesos reales, avisos de privacidad, contratos de encargo y aprobación de gestoría.

## N1 — Ley General Tributaria y Ley 11/2021

**Norma:** Ley 58/2003, art. 29.2.j, en la redacción introducida por Ley 11/2021.

- Los productores, comercializadores y usuarios deben asegurar que los sistemas que soportan procesos contables, de facturación o gestión garanticen integridad, conservación, accesibilidad, legibilidad, trazabilidad e inalterabilidad, sin interpolaciones, omisiones o alteraciones no anotadas.
- El art. 201 bis LGT establece infracciones graves para determinados supuestos de producción/comercialización y tenencia de sistemas que incumplen los requisitos legales.
- La obligación no se satisface solo con guardar un JSON original: el sistema que soporte facturación debe permitir reconstrucción, trazabilidad, acceso y lectura y cumplir el desarrollo reglamentario aplicable.
- La política de no editar ni borrar RAW y la separación entre fuente atómica y derivados son controles de diseño útiles, pero no constituyen por sí solos conformidad fiscal.

**Estado proyecto:** PARCIAL. Arquitectura RAW/append-only definida; SIF legal, alcance por sistema y declaración responsable pendientes.

## N2 — RD 1007/2023: ámbito y requisitos del SIF

**Norma:** RD 1007/2023, en su redacción vigente, especialmente arts. 1, 3, 4, 7–14 y disposición final cuarta modificada por RDL 43/2026.

- Art. 3.1 incluye contribuyentes del Impuesto sobre Sociedades, contribuyentes IRPF que desarrollan actividades económicas, determinados contribuyentes IRNR y entidades en atribución de rentas que desarrollan actividades económicas.
- Art. 3.3 excluye a quienes llevan los libros registro en los términos del art. 62.6 del Reglamento del IVA (SII). No se presume que Marian esté dentro o fuera de esta exclusión.
- Art. 4 delimita operaciones excluidas. La aplicación debe hacerse factura por factura/tipo de operación según el sujeto y el sistema que efectivamente soporta la facturación.
- El registro de facturación de alta debe generarse de forma simultánea o inmediatamente anterior a la expedición de cada factura (art. 9); la anulación usa el registro correspondiente (art. 11).
- El art. 13 atribuye al productor la declaración responsable de conformidad del sistema. El repositorio propio no puede emitir esa declaración por un tercero ni atribuirse una certificación inexistente.

**Preguntas que debe cerrar gestoría:**
- ¿Quién es el obligado tributario que expide cada tipo de factura (persona física IRPF o sociedad IS)?
- ¿Qué aplicación es el SIF para ventas de salón, ventas online, TPV, facturas de proveedores y facturas de terceros?
- ¿Qué operaciones se documentan en Wix y cuáles en otro sistema?
- ¿Está el obligado en SII o concurre una exclusión/solicitud de no aplicación?
- ¿Qué productor emite la declaración responsable de cada versión del SIF utilizado?

**Estado proyecto:** ABIERTO. No activar writers fiscales ni etiquetar facturas como VERI*FACTU.

## N3 — Orden HAC/1177/2024: especificación técnica SIF

**Norma:** Orden HAC/1177/2024, en particular arts. 6, 7, 9–14 y anexos.

- Art. 6 exige integridad e inalterabilidad: cálculo y comprobación de hash, firma electrónica de los registros, comprobación de cadena, alarma ante fallos de integridad/encadenamiento y registro del evento.
- Art. 7 exige encadenamiento de registros de facturación de alta y anulación; para un mismo obligado tributario, cada sistema informático produce una única cadena de registros de facturación. La cadena incluye altas y anulaciones, y debe permitir navegación y comprobación hacia delante/atrás.
- Art. 13 fija el subconjunto y orden de campos para las huellas de alta, anulación y evento. No se puede usar un hash genérico del envelope RAW como sustituto de la huella fiscal.
- Art. 14 regula la firma de registros. La modalidad VERI*FACTU y la modalidad NO VERI*FACTU tienen obligaciones distintas; no asumir que un QR, una firma interna o un servicio externo equivale a remisión/aceptación AEAT.
- El proyecto ya contiene un hallazgo histórico de divergencia entre builders fiscales. Debe mantenerse como bloqueador hasta un único builder puro validado contra los campos oficiales y fixtures AEAT; no recalcular ni mutar hashes históricos.

**Separación de cadenas:**
- RAW chain: custodia técnica de eventos originales del ecosistema Wix.
- SIF chain: registros fiscales legales de alta/anulación/evento con sus campos, hash, firma, alarmas y controles reglamentarios.
- C3/paquete de gestoría: derivado documental; nunca reemplaza a RAW ni a la cadena SIF.

**Estado proyecto:** BLOQUEADO para activación fiscal. El secuenciador RAW no acredita N3.

## N4 — Plazos vigentes y factura electrónica B2B

**Normas:** RD 238/2026; Orden HAC/1028/2026; RDL 43/2026, disposición final primera.

- Orden HAC/1028/2026 publicada el 05-10-2026; entrada en vigor 06-10-2026. Inicia el cómputo de los plazos de la obligación de factura electrónica B2B.
- RD 238/2026, DF cuarta 1.a: aplicación efectiva 12 meses después para empresarios/profesionales cuyo volumen de operaciones excedió 8 millones de euros durante el año natural inmediato anterior.
- RD 238/2026, DF cuarta 1.b: aplicación efectiva 24 meses después para el resto.
- Por tanto, factura electrónica B2B: 06-10-2027 (grupo >8M) y 06-10-2028 (resto).
- RDL 43/2026 modifica la DF cuarta del RD 1007/2023 y hace que la adaptación de SIF para obligados del art. 3.1 se produzca al transcurrir el plazo de la letra b) de la DF cuarta del RD 238/2026. La fecha resultante es 06-10-2028 para el SIF, sin trasladar la distinción de 12 meses del calendario B2B.
- El BOE consolidado de RD 1007/2023 que aún muestre fechas antiguas no incorpora necesariamente la modificación posterior de 25-11-2026. Para este cambio, la fuente de control es la publicación oficial del RDL 43/2026, DF primera.

**Estado proyecto:** CALENDARIO DOCUMENTADO; aplicabilidad concreta pendiente de gestoría. Actualizar alertas/calendarios anteriores que sigan mostrando enero/julio de 2027 como vencimientos SIF.

## N5 — Facturación, jornada laboral y protección de datos

### Facturación y conservación

**Norma:** RD 1619/2012, arts. 19–23 y concordantes.

- El art. 19 exige conservar facturas recibidas, copias/matrices de facturas expedidas y justificantes contables durante el plazo previsto en la LGT.
- Arts. 20–23 exigen conservar en condiciones de autenticidad, integridad, legibilidad y acceso sin demora para la Administración tributaria, incluido acceso en línea/carga remota cuando se usa conservación electrónica.
- No imponer una retención única de cuatro años a todos los documentos fiscales por analogía con jornada laboral. La matriz de retención debe distinguir documentos y obligaciones, interrupciones de prescripción, plazos mercantiles y bloqueos legales.

### Jornada laboral

**Norma:** Estatuto de los Trabajadores, art. 34.9, introducido por RDL 8/2019.

- Registrar cada día la hora concreta de inicio y finalización de la jornada de cada persona trabajadora.
- Conservar los registros durante cuatro años.
- Mantenerlos a disposición de las personas trabajadoras, sus representantes legales y la Inspección de Trabajo y Seguridad Social.
- La carpeta laboral requiere un modelo de permisos que permita el acceso legalmente debido sin exponer los expedientes individuales de todos los trabajadores entre sí.
- La lectura actual muestra que el perfil perfil principal Marian no puede enumerar 05_Paquetes_Gestoria_Trimestral ni 07_Laboral_RD8_2019; el perfil admin sí. Esto no cierra el gate laboral ni demuestra acceso de cada trabajador/representante.

### Protección de datos

**Normas:** Reglamento (UE) 2016/679 (RGPD) y LO 3/2018, especialmente deber de confidencialidad del art. 5.

Antes de cargar datos reales de clientes, empleados o proveedores, documentar:
- responsable y encargados por cada proceso; contrato art. 28 RGPD cuando proceda;
- base jurídica y finalidad por categoría de dato;
- minimización y campos realmente necesarios;
- información de privacidad y derechos;
- perfiles de acceso, trazabilidad de accesos y revisiones periódicas;
- retención por categoría, bloqueo/supresión al vencimiento y legal holds;
- gestión de incidentes y evaluación de riesgos; DPIA si el análisis de riesgo/criterios del RGPD lo exige.

**Estado proyecto:** ABIERTO. No introducir datos personales reales en QA; no usar la biblioteca SharePoint como sustituto de un análisis de protección de datos.

## Matriz de cierre N1–N5

| Gate | Resultado | Evidencia/cierre restante |
|---|---|---|
| N1 — LGT 29.2.j / Ley 11/2021 | Requisitos identificados | Determinar sistemas que soportan contabilidad/facturación y responsables |
| N2 — RD 1007/2023 ámbito | Alcance legal identificado | Gestoría confirma sujeto, SII/exclusiones y mapa de SIF |
| N3 — HAC/1177/2024 técnico | Requisitos y separación de cadenas identificados | Builder fiscal único, declaración responsable, pruebas AEAT y alarmas |
| N4 — plazos 2026 vigentes | Calendario contrastado | Confirmar grupo/volumen y adaptar calendario interno |
| N5 — RD1619 / ET / RGPD | Requisitos de conservación/acceso identificados | Retención por clase, ACL laboral, roles de trabajadores y contratos RGPD |

## Fuentes oficiales

- Ley 11/2021 (incorpora art. 29.2.j LGT): https://www.boe.es/eli/es/l/2021/07/09/11/con
- Ley 58/2003, LGT: https://www.boe.es/eli/es/l/2003/12/17/58/con
- RD 1007/2023: https://www.boe.es/eli/es/rd/2023/12/05/1007/con
- RDL 43/2026 (DF primera; modificación de plazos SIF): https://www.boe.es/eli/es/rdl/2026/11/24/43
- Orden HAC/1177/2024: https://www.boe.es/eli/es/o/2024/10/17/hac1177/con
- RD 238/2026: https://www.boe.es/eli/es/rd/2026/03/25/238/con
- Orden HAC/1028/2026: https://www.boe.es/eli/es/o/2026/10/02/hac1028/con
- RD 1619/2012: https://www.boe.es/eli/es/rd/2012/11/30/1619/con
- RDL 8/2019, art. 10 (registro de jornada): https://www.boe.es/eli/es/rdl/2019/03/08/8/con
- Estatuto de los Trabajadores, art. 34.9: https://www.boe.es/eli/es/rdlg/2015/10/23/2/con
- LO 3/2018: https://www.boe.es/eli/es/lo/2018/12/05/3/con
