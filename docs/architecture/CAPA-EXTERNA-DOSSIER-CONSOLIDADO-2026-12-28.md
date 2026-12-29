> **DISEÑO HISTÓRICO / NO OPERATIVO:** PR #2223 retiró posteriormente el gate global. El cron horario está activo en código con dominios por defecto y puede intentar Graph writes si se publica. No ejecutar manualmente ni publicar por este dossier; Runtime/ACL/read-back siguen sin verificar. Prevalecen [Integraciones — alcance y vigencia](../integraciones/README.md), [STATE-NOW](../STATE-NOW.md) y [PROJECT-DIRECTIVES](../PROJECT-DIRECTIVES.md).

# Dossier histórico de Capa Externa — decisiones de negocio y plan de ejecución

**Fecha de consolidación:** 2026-12-28  
**Baseline GitHub:** `main@8908a08ae02ce070b55d425f8226ee9d0f0f1393`  
**Estado:** diseño histórico; PR #2223 retiró el gate global. El cron horario usa dominios por defecto y puede intentar Graph writes si se publica; Runtime/tenant no verificados.  
**Release:** `NO-GO`. La afirmación de gate default-off del 2026-12-29 quedó supersedida por PR #2223, que retiró el gate global; el cron puede intentar Graph writes si se publica. No hay Runtime/ACL/read-back ni aceptación.

> Este documento incorpora el dossier de Dirección como decisión de diseño. No declara ejecutadas acciones en el tenant. Cuando el dossier nuevo discrepa con la topología física, el código o las ACL ya documentadas, se registra la discrepancia como gate de reconciliación; no se inventan IDs, permisos, campos ni evidencias.

## 1. Decisiones de negocio y arquitectura aprobadas

1. **Wix CMS / Wix Apps son el origen de verdad.** Cada dominio conserva su entidad original en la colección o aplicación que la gobierna. La capa externa consume copias; nunca devuelve cambios a Wix ni altera ventas, cobros, reservas, cierres, facturas, devoluciones, inventario o registros laborales.
2. **No reconstruir el origen.** Los documentos/CSV externos se derivan de las fuentes autorizadas con correspondencia explícita. No se infieren campos ausentes ni se corrigen datos fuente al exportar.
3. **RawSourceOutbox permanece eliminado.** No recrear colección, dispatcher, sidecar, recovery ni flujos equivalentes. `RegistroIntegracion` conserva únicamente su contrato técnico C3 vigente; no se convierte en un Outbox de negocio.
4. **Estado histórico (2026-12-28):** el flujo Wix → Graph y cron se describían habilitados en código. Esta afirmación histórica de runner/cron habilitados se confirmó en PR #2223: gate global retirado y cron horario activo en código. No hay evidencia Runtime/Graph; no publicar ni ejecutar manualmente sin aceptación.
5. **Un solo writer operativo:** backend Wix → Microsoft Graph app-only → SharePoint. PR #2223 retiró el latch global; el cron horario invoca el runner con dominios por defecto. El código puede intentar Graph writes si se publica, pero no hay aceptación Runtime/tenant ni pruebas de ACL/read-back. Power Automate no extrae colecciones Wix ni sustituye al writer.
6. **Separación lógica de custodias:** (A) evidencia técnica/origen atómico JSON, append-only y verificable; (B) documentación humana y entregables de gestoría (PDF/XLSX/CSV) con ACL independiente. La separación no autoriza a crear una biblioteca ni a modificar ACL sin verificar primero el destino, el modelo de permisos y la disponibilidad de la biblioteca B.
7. **Excel/CSV son artefactos derivados y reproducibles**, nunca ledger, SSOT ni fuente para reconstruir operaciones. La clasificación contable/fiscal, deducibilidad, cuentas PGC, régimen e interpretación tributaria corresponden a la gestoría/profesional competente.
8. **La capa externa no compromete el MVP funcional.** La exportación es posterior a la persistencia de negocio y su fallo no debe revertir ni bloquear la operación original.
9. **No usar árboles QA paralelos ni bibliotecas predeterminadas ambiguas.** Las pruebas de escritura requieren destino inequívoco, aislamiento, datos marcados PRUEBA, ACL y autorización explícita.
10. **Efectos externos no aceptados en Runtime:** PR #2223 deja un cron programado sin gate global; si se publica, puede intentar escrituras Graph. No hay evidencia de ejecución productiva ni autorización para remisiones AEAT, pagos, notificaciones, cambios ACL o purgas. Mantener publicación y dispatch manual bloqueados hasta aceptación específica.

## 2. Topología destino y reconciliación con el tenant real

### A. Bóveda técnica RAW

**Finalidad objetivo:** conservar copias fieles de eventos/registros originales generados por Wix, con JSON determinista/minimizado según el contrato de exportación aprobado, fecha de ocurrencia en zona `Europe/Madrid`, partición `YYYY/MM`, trazabilidad e integridad SHA-256 con read-back.

**Destino actualmente conocido (TENANT/CÓDIGO):**
- Sitio: `MarianMadridCumplimiento`.
- Biblioteca existente: `MarianMadrid_RegistroFiscal`.
- Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.
- Drive ID canónico completo: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.
- El Drive ID abrevia en el dossier de entrada como `b!dIya11...`; la abreviatura no es utilizable en scripts ni configuración.
- El resolver actual `src/backend/exports/rawSharePointRouting.js` dirige las raíces funcionales a rutas bajo la biblioteca canónica, principalmente `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw`, con excepciones para Cierres Z, Inventario y Laboral. No corresponde a ocho raíces `01–08` en la raíz de un drive independiente.

**Decisión de reconciliación:** la expresión “8 raíces 01–08 particionadas por YYYY/MM” del dossier se considera un objetivo lógico/funcional, no un inventario físico probado ni una autorización para cambiar el router. La matriz exacta de dominios, raíz, subruta y partición se mantiene en `rawSharePointRouting.js` y la matriz Wix→SharePoint. Cualquier cambio exige ADR/micro-PR y read-back del Drive ID exacto.

### B. Bóveda documental de gestoría — biblioteca nueva propuesta/aprobada como objetivo

**Nombre objetivo:** `02_Documentacion_Gestoria`.  
**Finalidad:** facturas recibidas, cierres de datáfono/pasarela, bancos y conciliación, laboral/nóminas, impuestos/modelos, notificaciones oficiales y documentación permanente sectorial (PRL, Sanidad, seguros, RGPD y contratos).

**Árbol objetivo por periodo:**
```text
02_Documentacion_Gestoria/
├── YYYY/
│   └── MM_Mes/
│       ├── 01_Facturas_Recibidas/
│       ├── 02_Cierres_Datafono_y_Pasarela/
│       ├── 03_Bancos_y_Conciliacion/
│       ├── 04_Laboral_y_Nominas/
│       ├── 05_Impuestos_y_Modelos_AEAT/
│       └── 06_Notificaciones_Oficiales/
└── 00_Permanente_y_Anual_Sectorial/
    ├── PRL/
    ├── Sanidad/
    ├── Seguros/
    ├── RGPD/
    └── Contratos/
```

**Estado:** biblioteca no acreditada como creada; Drive ID, URL, site/library IDs, versionado, ACL efectivas, herencia, retención y propietario técnico pendientes de lectura en tenant. La aprobación del diseño no se debe confundir con aprovisionamiento. No reutilizar el Drive ID de `MarianMadrid_RegistroFiscal` como si identificara la biblioteca nueva.

**Acceso objetivo:** Propietaria y Gestoría, con grupos nominados y mínimo privilegio. No añadir `Integrantes` por conveniencia ni heredar permisos amplios. Antes de crearla, confirmar identidad exacta del grupo Gestoría, usuarios, invitados externos, MFA/Conditional Access, responsables y proceso de baja.

### C. Matriz de permisos: límites vigentes

- Mantener las ACL protegidas ya definidas: `08_Auditoria_y_Trazabilidad` en solo lectura; `05_Paquetes_Gestoria_Trimestral` y `07_Laboral_RD8_2019` restringidas a `admin` y `marian`, salvo aprobación específica posterior.
- No ampliar ni alterar en bloque las ACL del grupo `Integrantes` en las ocho raíces actuales.
- El diseño de rol `Wix_AppendOnly_SinBorrado` solo puede asignarse al principal de aplicación Wix autorizado, nunca al grupo general `Integrantes`. Debe permitir la operación mínima necesaria y excluir editar, eliminar elementos y eliminar versiones; la definición efectiva se comprobará por read-back.
- `NoCrawl` es configuración de descubrimiento/indexación, no control de acceso. La seguridad depende de ACL, permisos efectivos, identidad, MFA y controles de compartición.
- El versionado mayor `500` es objetivo de configuración, no evidencia actual ni sustituto de retención/backup.

La matriz final debe enumerar biblioteca, raíz, subcarpeta, principal, nivel, herencia, excepción, motivo, propietario y prueba de acceso positivo/negativo. No ejecutar cambios hasta revisar conflictos con las restricciones anteriores.

## 3. Exportables para gestoría — Fase 2

### 3.1 Libro mensual de facturas y tickets (CSV)

**Cabecera de negocio propuesta (separador `;`):**
`Fecha;NumeroFactura;TipoFactura;NIFEmisor;NombreEmisor;NIFDestinatario;NombreDestinatario;BaseImponible;TipoIVA;CuotaIVA;TipoIRPF;CuotaIRPF;TotalFactura;MedioCobro`.

**Fuentes candidatas indicadas por negocio:** `MovimientosCaja` y `LibroAsientosContablesDetalle` (el nombre exacto de esta última colección debe confirmarse contra el CMS; hay referencias históricas con variación singular/plural).

**Estado del código en main:** existe `src/backend/exports/csvGenerators.js::generateInvoiceRegisterCsv`, con la cabecera anterior, escape CSV de comillas/separadores/saltos de línea, formato decimal y campos NIF/IRPF. `src/backend/fiscalAggregator.web.js` importa el generador. Esto acredita reutilización parcial de código, no que todos los datos del libro procedan de ambas fuentes, que el mapping sea legalmente aceptado, ni que exista un endpoint de descarga mensual manager-only listo para gestoría.

**Pendiente:** especificación campo→colección→campo CMS→regla de transformación→columna; filtro de periodo y zona horaria; facturas completas vs tickets simplificados; abonos/rectificativas; pagos parciales y múltiples medios; duplicados y anulaciones; importes en céntimos/precisión; NIF ausente y placeholders QA; autorización manager; límites/paginación; nombre de fichero, MIME, encoding y descarga. La gestoría debe aceptar el layout y el significado de cada columna antes de denominarlo “libro fiscal”.

### 3.2 Cierres Z mensuales (CSV)

**Cabecera solicitada por negocio:**
`Fecha;CierreNumero;CajaId;TotalFacturado;TotalBase;TotalIVA;TotalEfectivo;TotalTarjeta;TotalBizum;DiferenciaArqueo;Estado`.

**Fuente lógica actual:** proyección `TPV_LOGICAL_TICKET_Z`, físicamente consultada a través del repositorio TPV desde `MovimientosCaja`; no se debe asumir una colección física `TPV_LOGICAL_TICKET_Z`.

**Estado del código en main:**
- Existe `src/backend/exports/csvGenerators.js::selectMonthlyZClosures` y `generateZClosuresCsv`.
- Existe `src/backend/tpv/tpvExport.web.js::getMonthlyZClosuresCsv`, manager-only, read-only, filtrado por periodo `operationDate`, solo cierres confirmados, orden cronológico y rechazo de sesiones duplicadas.
- La consulta tiene un límite acotado de 1.000 registros y falla si lo supera; por tanto, “todas las sesiones del mes” solo está garantizado dentro de ese límite. Se requiere cursor/paginación completa o un límite operativo explícito validado por volumen.
- La cabecera actual del generador Z contiene más campos y nombres diferentes a la cabecera de negocio propuesta. No cambiarla hasta aprobar el mapping y los totales.

**Pendiente:** confirmar semántica de TotalFacturado vs ventas brutas/netas; Base e IVA por tipos múltiples; pagos capturados vs efectivo/tarjeta/Bizum contados; devoluciones, descuentos, diferencias de arqueo, cierres reabiertos y múltiples cajas; criterio de fecha (cierre vs operación); moneda y redondeo; agregación por sesión/caja y periodo; comportamiento con >1.000 registros. Validar el CSV con gestoría.

### 3.3 Contrato técnico de CSV

- UTF-8; separador `;`; fin de línea CRLF; comillas dobles duplicadas; quoting de campos que contengan separador/comillas/CR/LF.
- Importes y tipos deben tener precisión y formato acordados; no introducir separadores de miles ambiguos.
- No inventar NIF, números de factura, cuotas ni medios de cobro. Los placeholders solo se admiten en datasets sintéticos y deben marcarse inequívocamente como QA, nunca mezclarse con exportación real.
- Los exportables son de solo lectura y manager-only/propietaria; auditar descarga sin registrar datos personales innecesarios.
- El CSV no sustituye un formato/registro exigido por AEAT ni constituye certificación Veri*Factu/SIF.

## 4. Fases y gates

### Fase 1 — Aprovisionamiento y validación

El dossier la marca finalizada a nivel de diseño/primer aprovisionamiento. La aceptación de Fase 1 debe distinguir:
- Biblioteca/Drive canónico existente y sus IDs exactos.
- Diez rutas mensuales verificadas en la última lectura disponible; excepciones de Cierres Z deben comprobarse en el corte más reciente.
- Preflight app-only `Sites.Selected` y acceso de lectura al destino; la evidencia previa de preflight `OK` no acredita upload/read-back de los archivos fuente.
- El canario Graph existente es una evidencia sintética previa y su cleanup exacto sigue condicionado a disponer de DELETE por `driveId/itemId/eTag`; no crear ni borrar canarios mediante un drive predeterminado ambiguo.

**Criterio de cierre F1:** inventario físico fechado, IDs completos, grant/ACL app-only, prueba read-only desde Wix y evidencia de carpeta. No equivale a habilitar sincronización.

### Fase 2 — Hardening, auditoría y exportes (pendiente)

1. Reconciliar y aprobar la topología de las dos bóvedas; obtener el Drive ID real de la biblioteca Gestoría.
2. Definir matriz ACL efectiva, principal Wix, grupos Propietaria/Gestoría, Integrantes, herencia y excepciones protegidas.
3. Revisar/corregir `scripts/m365/Define-SharePointRoles.ps1`: no asumir que la versión actual crea el rol `Wix_AppendOnly_SinBorrado`; el runbook histórico advierte que no lo crea y que su interfaz de parámetros debe verificarse. No ejecutar `-Apply` antes de revisión estática, plan de reversión y aprobación.
4. Aplicar solo con autorización explícita: rol custom mínimo, ACL, 500 versiones, NoCrawl, MFA/Break Glass. Verificar cada cambio con read-back y pruebas de acceso permitido/denegado.
5. Crear la biblioteca/estructura documental Gestoría solo después de disponer de Drive ID, grupos, retención, propietario y ACL aprobados.
6. Completar mapping fiscal y contable campo a campo; revisión de gestoría y asesoría fiscal.
7. Completar/ajustar exportadores CSV y pruebas: cabecera, quoting, decimales, múltiples cierres Z, múltiples sesiones/cajas, paginación completa, duplicados, rectificativas, devoluciones y límites.
8. Asegurar endpoint de descarga manager-only en `/zona-marian`, sin introducir escrituras económicas ni fiscales.
9. Evidencias: test report, muestras sintéticas, auditoría ACL JSON, read-back de configuración, aprobación de layout y documentación de rollback.

**Criterio de cierre F2:** permisos efectivos demostrados, biblioteca documental disponible y aislada, exportables reconciliados con fuentes y aprobados por gestoría, pruebas completas y documentación de tenant actualizada. El runner general ya no depende de un latch global; la proyección sigue limitada por allowlists y controles de privacidad. La aceptación Runtime/Graph es un gate separado.

### Fase 3 — Sincronización (runner habilitado en código; aceptación pendiente)

1. Prueba canario en ruta aprobada `QA_Annotations` con UUID, datos sintéticos, hash SHA-256 y read-back desde el writer Wix. No usarlo para enviar datos reales.
2. Confirmar que el destino, ACL, app-only grant, aislamiento, retención, integridad, idempotencia, límites y rollback están aprobados.
3. La habilitación del runner no requiere latch global. La aceptación Runtime requiere comprobar grant app-only `Sites.Selected` con `write`, upload/read-back SHA-256 desde Wix y conciliación E2E; no se declara completada por CI.
4. Monitorear `MM_IntegrationEvents`, `MM_IntegrationHealth` y alertas Teams/Power Automate solo si las conexiones reales, propietarios, licencias y conectores estándar están verificados.
5. Probar throttling/reintentos, entrega duplicada, timeout incierto, reconciliación, dead-letter, cursor CAS, backfill y recuperación.

**Criterio de cierre F3:** evidencia E2E desde Wix Runtime, upload/read-back/hash, métricas/alertas y aprobación de negocio/seguridad. Solo después puede evaluarse un GO separado.

## 5. Datos de negocio conocidos y faltantes

### Conocidos / decisiones confirmadas

- Negocio: salón de peluquería de barrio en Zaragoza capital, Aragón, España.
- Titular: Marian Madrid, persona física IRPF.
- Tamaño operativo de referencia: titular + dos personas de plantilla.
- Moneda: EUR.
- Zona horaria de negocio: `Europe/Madrid`.
- Wix CMS / Wix Apps: SSOT de operaciones.
- SharePoint: custodia documental externa; gestoría consume documentos y exportables derivados.
- Power Automate: sin extracción de Wix ni escritura de libros; solo observación/alertas/conciliación auxiliar.
- Sync automática apagada y release NO-GO.
- La gestoría debe tener acceso restringido a documentación de su ámbito, sin acceso general a datos operativos o laborales no necesarios.

### Faltantes que bloquean mapping, ACL o aprobación profesional

| Dato requerido | Estado | Por qué importa / responsable |
|---|---|---|
| Razón social/nombre fiscal exacto y NIF de titular | Pendiente de validar en configuración fiscal | Gestoría; emisor y obligaciones fiscales |
| Domicilio fiscal y datos censales | Pendiente | Gestoría/propietaria; cabeceras y modelos |
| Régimen IVA/IRPF, actividades y epígrafes IAE | Pendiente de confirmación profesional | Asesoría; clasificación y modelos |
| Series F1/F2, criterios de factura simplificada/completa y rectificativas | Pendiente de aprobación | Gestoría; numeración y libro |
| Datos fiscales de destinatarios y política de anonimización/minimización | Pendiente | Privacidad y layout |
| Esquema vigente de `LibroAsientosContablesDetalle` y nombre exacto de colección | Pendiente de inspección CMS | Desarrollo/gestoría; fuente del libro |
| Mapping de cada columna CSV y semántica de importes | Pendiente | Gestoría y desarrollo |
| Medios de cobro oficiales y reglas de pagos mixtos/parciales | Pendiente de contrato de dominio | TPV/gestoría |
| Tratamiento de descuentos, devoluciones, propinas, anticipos y rectificativas | Pendiente de aprobación | Gestoría |
| Significado de totales del Cierre Z y tratamiento multi-IVA | Pendiente | TPV/gestoría |
| Límite máximo mensual esperado y paginación requerida | Pendiente de medición | Desarrollo |
| Identidad/grupo exacto de Gestoría, invitados y ciclo de altas/bajas | Pendiente | Propietaria/M365 |
| Drive ID, URL, site/library IDs y propietario de `02_Documentacion_Gestoria` | Pendiente; biblioteca no verificada | M365 |
| Política de retención por clase documental y periodo legal | Pendiente de aprobación | Gestoría/asesoría/privacidad |
| DPA/encargo de tratamiento, base jurídica, transferencias y privacidad | Pendiente de revisión | Responsable/asesoría |
| Política de backup, recuperación, legal hold y borrado | Pendiente | M365/asesoría |
| Licencias y conectores disponibles para notificación Teams | Pendiente de read-back | Administrador M365 |
| Identificador final de software/SIF, versión, instalación y configuración fiscal | No completar sin revisión legal/técnica | Asesoría y responsable técnico |

No se incluyen valores personales/fiscales inventados ni secretos en documentación Git.

## 6. Checklist de evidencia y cierre

- [ ] Topología A/B reconciliada con biblioteca y Drive IDs reales.
- [ ] Biblioteca `02_Documentacion_Gestoria` creada y leída en tenant (solo tras aprobación de ACL).
- [ ] Grupos Propietaria/Gestoría identificados y probados; Integrantes denegado donde corresponda.
- [ ] Matriz ACL JSON de ambas bibliotecas con read-back y pruebas positivas/negativas.
- [ ] Rol Wix append-only definido, revisado y aplicado solo al principal de aplicación aprobado.
- [ ] Versionado 500 y NoCrawl leídos de vuelta; MFA/Break Glass verificados por admin.
- [ ] Mapping de facturas/tickets aprobado por gestoría.
- [ ] Mapping Cierres Z aprobado por gestoría.
- [ ] CSVs con paginación completa, totales reconciliados y tests de regresión.
- [ ] Descargas protegidas en Zona Marian.
- [ ] Fase 2 aceptada sin encender sincronización.
- [ ] Canary sintético autorizado y read-back/hash desde Wix Runtime.
- [ ] Aprobación independiente de Fase 3 y cambio de latch.
- [ ] Release gate revisado por separado; no inferir GO por terminar este plan.

## 7. Referencias de implementación

- `src/backend/internalConfig.js` — `SHAREPOINT_SYNC_CONFIG` conserva límites, ventana incremental y TTL del lock; ya no contiene `ENABLED`.
- `src/backend/exports/sharePointSync.js` — motor general incremental habilitado en código; su aceptación Runtime/Graph sigue pendiente.
- `src/backend/exports/sharePointGraph.js` — Graph app-only, target canónico y upload/read-back; no asumir habilitación Runtime.
- `src/backend/exports/rawSharePointRouting.js` — resolver de rutas vigente; no equivale al árbol propuesto en el dossier sin reconciliación.
- `src/backend/exports/csvGenerators.js` — generadores puros CSV existentes.
- `src/backend/fiscalAggregator.web.js` — importación de `generateInvoiceRegisterCsv`.
- `src/backend/tpv/tpvExport.web.js` — exportaciones TPV y `getMonthlyZClosuresCsv`.
- `src/backend/tests/csvGenerators.test.mjs` y `src/backend/tests/tpv.monthly-z-export.contract.test.mjs` — pruebas de contrato existentes.
- `scripts/m365/Define-SharePointRoles.ps1` — requiere revisión antes de Apply.
- [STATE-NOW](../STATE-NOW.md) — estado operativo vigente.
- [Arquitectura Wix→M365](WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md) — contrato técnico rector, subordinado a las decisiones de negocio de este dossier y al canon del proyecto.
- [Backlog de Capa Externa](EXTERNAL-REGISTRY-PENDING-TASKS-2026-12-22.md) — tareas técnicas históricas que deben reconciliarse con este plan.
