# Checklist operativa — Marian Madrid

**Estado y evidencia:** [STATE-NOW](STATE-NOW.md).  
**Secuencia:** [SEVEN-MILESTONE-CLOSEOUT-PLAN](SEVEN-MILESTONE-CLOSEOUT-PLAN.md).  
**Criterios GO/NO-GO:** [RELEASE-READINESS](RELEASE-READINESS.md).

Marcar una tarea solo con SHA, run, entorno, resultado y read-back verificables. No reutilizar snapshots históricos como lectura actual.

**G0 offline completado:** push post-merge #1028 [47835656086](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47835656086), SHA `0325ce37df66700bef43bb4492a535881a78372d`: 122 suites / 1.096 PASS / 0 FAIL; Layer 1 40/541; Layer 2 21/278; SDK, ESLint y npm audit SUCCESS. Gitleaks [47835655491](https://github.com/nachoortegazgz/marianmadridz/actions/runs/47835655491): SUCCESS.

## Consolidación de desarrollo TPV — 2026-12-07

La auditoría TPV/Wix (AUD-TPV-001…022) ya está integrada en el backlog único de ejecución: [TPV-AUDIT-IMPLEMENTATION-BACKLOG](TPV-AUDIT-IMPLEMENTATION-BACKLOG.md). La checklist conserva los hallazgos, IDs y criterios de cierre como evidencia; el backlog los ordena por dependencias y aceptación. No mantener tareas duplicadas ni marcar resuelto sin evidencia por SHA, run, entorno y read-back.

## Pendientes prioritarios

- [x] **PRs revisadas hasta #1028:** #1028 integrada; #1024, #1026 y #1027 cerradas como supersedidas/no fusionadas. Consultar GitHub para PRs posteriores.
- [x] **Documentación rectora:** AI-CONTEXT, STATE-NOW, RELEASE-READINESS, plan y checklist sincronizados con el merge #1028 y CI main `47835656086`.
- [ ] **Smoke público (diferido por alcance offline):** no ejecutado en esta intervención. Cuando se autorice, solo crawler HTTPS read-only; sin login, credenciales, acciones de negocio ni escrituras.
- [x] **Reservas offline:** Layer 1 incluye pruebas de writers simple/dual, disponibilidad, saga, cancelación, concurrencia, idempotencia y reconciliación; 40 suites / 541 PASS / 0 FAIL. Runtime autenticado y read-back siguen pendientes.
- [x] **TPV offline:** contratos de venta, pagos nativos/offline, refund reconciliation, ledger físico, sesión, arqueo por medio, segundo conteo y Cierre Z manual; Layer 2 21 suites / 278 PASS / 0 FAIL; suite completa 122 / 1.096 PASS / 0 FAIL. Runtime y hardware siguen pendientes.
- [ ] Ejecutar runner TPV publicado autenticado en modo `read-only` con sesión QA privada; registrar SHA, informe, traceId y read-back. No activar modos con escrituras sin autorización explícita y comprobación de efectos externos.
- [x] **#416 offline:** core y contratos, más dos pruebas conductuales del writer contra CMS mock PASS en main. Cubren bootstrap CERRADA, read-back, auditoría append-only con actor y snapshot legado, replay idempotente, liberación del lock y ledger gate.
- [x] **#416 read-only:** snapshot CMS consistente y correlación Orders/Bookings V2 completados. CajaActual legacy sin sesión ni actividad; MovimientosCaja=0, TransaccionesTPV=0, sin lock fiscal. #10033 POS/FULLY_REFUNDED y #10032 POS/PAID mixto; ambos bookings CANCELED/PAID frente a CitasF2 CONFIRMED/PENDING_LEDGER/0 €. Tres compensaciones PENDING_RECOVERY/attempts=0; una refund carece de IDs de origen.
- [ ] **#416 Runtime:** verificar que en www.marianmadrid.es/tpv el botón `Regularizar caja inicial` aparece solo cuando el estado es LEGACY_UNVERIFIED; si no aparece, no forzar ni abrir caja. Ejecutar solo desde sesión autenticada Confirmar la modal y verificar `CANONICAL_BOOTSTRAP`, `CERRADA`, `auditPersisted=true`, sin sessionId y read-back. No pulsar `Abrir caja`; no reintentar compensaciones fiscales.
- [ ] **#972:** clasificar pedidos POS históricos con evidencia Wix; no importarlos automáticamente al ledger TPV.
- [x] **SharePoint offline:** mock determinista ejecuta token flow, selección de biblioteca, creación de carpeta, upload, read-back SHA-256, conflicto 409 y fallo por checksum distinto; cobertura incluida en Layer 2 del push main `47835656086`.
- [ ] **SharePoint Runtime:** comprobar permiso Graph write efectivo, metadatos, read-back real y checksum contra tenant/biblioteca autorizados.
- [ ] **Fiscalidad:** validar configuración de emisor, facturación y SIF/Veri*Factu con fuentes BOE/AEAT vigentes.
- [ ] **Hardware:** probar impresora, cajón y terminal físico.
- [ ] **Aceptación:** obtener decisión explícita del propietario tras cerrar gates técnicos, operativos y fiscales.

## No ejecutar

- No ejecutar Wix CLI Preview como requisito ni como fallback.
- No ejecutar operaciones de negocio en el smoke web público.
- No ejecutar writers #416 ni reconciliar snapshots históricos sin lectura CMS actual.
- No editar/borrar ledgers ni cierres append-only.
- No marcar Runtime, conciliación, fiscalidad o hardware como PASS por CI offline, mocks o análisis estático.

**Estado global: NO-GO comercial.**

## Revisión TPV/Wix — auditoría externa read-only 2026-12-07

> Fuente: informe de lectura aportado por el propietario, con corte de datos 07-12-2026. No se ejecutaron escrituras ni operaciones de negocio. Los resultados son hallazgos observados en ese snapshot; no sustituyen una nueva lectura live ni se consideran corregidos por CI offline. Las cifras de colecciones difieren de snapshots anteriores (#416 y checklist histórica): verificar entorno, hora, paginación y filtros antes de reconciliar o modificar datos.
>
> **Clasificación de actividad:** PROJECT-CANON establece que el sitio no tiene actividad comercial real y que los registros operativos son QA/sintéticos hasta instrucción expresa del propietario. Por tanto, los pedidos PAID/refund de este informe no se clasifican como operaciones reales por su estado; primero se debe comprobar el marcador QA y la trazabilidad nativa. Si el propietario confirma expresamente un cambio de baseline, actualizar PROJECT-CANON antes de tratar importes como actividad real.

### P0 — dinero, caja y fiscalidad

- [ ] **AUD-TPV-001 — pedido Wix PAID 0749bb38 (92,45 €) sin reflejo en CitasF2/MovimientosCaja.** Verificar pedido por ID en Wix Stores/Orders, payment transactions y refund history; comprobar CitasF2.dc6a353b, totalAmount, paymentStatus, cashMovementId y ledger. Clasificar QA/sintético o real con evidencia del propietario. Si real, reconstruir trazabilidad mediante procedimiento append-only autorizado; nunca fabricar ni importar automáticamente un cobro.
- [ ] **AUD-TPV-002 — pedido FULLY_REFUNDED d3a4ada9 (18,15 €) sin movimiento de devolución.** Verificar transacción de reembolso, medio, fecha, estado final y cita 091954dd; comprobar si existe evento/ledger de refund fuera de MovimientosCaja. Clasificar QA/real. Si real, registrar rectificación trazable sin alterar el histórico.
- [ ] **AUD-TPV-003 — arqueo de CajaActual incoherente.** Snapshot reporta expectedCash=320, countedCash=0, difference=0, ticketTotal=45, lastOperationAmount=22, posAmount=25 y caja abierta desde 21/11. Releer singleton y sesión canónica; reconstruir esperado por sesión y medio desde ledger fuente; validar que diferencia cero solo se acepte cuando el conteo coincide o existe justificación válida. No editar CMS ni cerrar manualmente para ocultar el desfase.
- [ ] **AUD-TPV-004 — Cierre Z e5610bdc: integridad afirmada con firma ausente.** Contrastar isIntegrityVerified, closingSignatureStatus, NOT_SIGNED, NOT_SENT, totalCard, ventas, devoluciones y movimientos de la misma sesión. El indicador de integridad no puede significar firma fiscal ni envío AEAT. Alinear semántica y bloquear afirmaciones contradictorias; Cierre Z operativo no equivale a cierre fiscal.
- [ ] **AUD-TPV-005 — desglose de base imponible/IVA ausente o desajustado en registros auditados.** Verificar el cálculo Wix taxCalculation.calculateTax, snapshot fiscal por línea, base/cuota/total en céntimos y tratamiento de devoluciones. El dato netTaxAmount=0 frente a ventas reportadas debe investigarse contra los registros fuente. No fijar un tipo IVA por defecto ni reconstruir base sin clasificación fiscal fiable.
- [ ] **AUD-TPV-006 — trazabilidad de cobros y devoluciones.** Confirmar que cada pedido/booking, pago, refund, asiento, movimiento y sesión comparten identificadores/correlationId y estados reconciliables. Resolver los cashMovementId vacíos y ausencia de orderId observados sin crear enlaces inferidos.

### P1 — integridad Wix Bookings, CMS y contabilidad

- [ ] **AUD-TPV-007 — cinco citas CitasF2 CONFIRMED sin booking confirmado:** b18337da, f137c63a, 6793e96e, 13c74dc7, d813afa4. Consultar cada booking por ID en Bookings V2, no solo primera página/lista filtrada; comparar estado nativo, cancelación, bookingId, meta.nativeBookingStatus y cita. Resolver estados huérfanos con reconciliación idempotente y auditoría.
- [ ] **AUD-TPV-008 — estados locales contradicen Bookings nativo.** Revisar las tres citas reportadas con bookingStatus=CONFIRMED/PENDING y meta.nativeBookingStatus=CREATED. Definir estado nativo como autoridad; no presentar CREATED como reserva confirmada. Añadir test de proyección y read-back.
- [ ] **AUD-TPV-009 — CitasF2 varía entre 6, 7 y 16 filas en lecturas del mismo día.** Repetir conteo paginado y determinista; comparar _id, timestamps, revisiones y filtros; identificar escritores/automatizaciones y duplicados. Añadir prueba de estabilidad de consulta y deduplicación; no borrar registros.
- [ ] **AUD-TPV-010 — HistoricoCierresZ=1 y LibroAsientosContablesDetalle=3 frente a snapshots anteriores que indicaban cero.** Leer filas completas, sourceType, marcador QA, sesión, traceId y timestamps. Contrastar con MovimientosCaja, TransaccionesTPV y estado actual. No clasificar como real ni como sintético por el importe o el nombre de colección.
- [ ] **AUD-TPV-011 — MovimientosCaja reporta cinco filas con transactionId TPV-QA/TPV-SIM, frente a snapshot anterior con cero.** Releer colección CamelCase exacta, todas las páginas y campos de clasificación de prueba. Verificar si los cinco registros son los mismos que el ledger actual; no usar nombres legacy en mayúsculas como sustitutos.
- [ ] **AUD-TPV-012 — conciliación de Orders/Payments histórica.** Revalidar los 34 pedidos y todas las transacciones asociadas, no solo los 20 más recientes; clasificar PAID, REFUNDED, NOT_PAID y CANCELED, y conciliar contra TransaccionesTPV, MovimientosCaja y CitasF2. Mantener el seguimiento #972; prohibido importar automáticamente históricos.
- [ ] **AUD-TPV-013 — asientos contables.** Revisar las tres filas por origen, estado, identidad del emisor, moneda, base, cuota, medio de pago y vínculo a pedido/operación. Los asientos SIMULATED_ONLY no son contabilidad real; no permitir que el número de filas se interprete como ledger productivo.

### P1 — personal, privacidad y trazabilidad operativa

- [ ] **AUD-TPV-014 — registro de jornada vacío.** Confirmar colección vigente y esquema; definir fichaje de inicio/fin, identidad individual, zona horaria, rectificación append-only, conservación y acceso. La colección vacía no acredita cumplimiento del art. 34.9 ET.
- [ ] **AUD-TPV-015 — minimización de datos en registros QA.** Eliminar datos personales reales de futuros fixtures y pruebas; usar identidades sintéticas. Para registros existentes, revisar base jurídica, finalidad, acceso y política de retención con responsable; no borrar ledgers ni evidencia sin procedimiento RGPD autorizado.
- [ ] **AUD-TPV-016 — aviso de privacidad en CitasF2.** Revisar las siete filas señaladas, versión del aviso, timestamp y evidencia de información al interesado. No equiparar ausencia de campo de consentimiento con ausencia automática de base legal; determinar la base y deber de información conforme RGPD/LOPDGDD.
- [ ] **AUD-TPV-017 — MapaStaff y Bookings.** Verificar los tres enlaces resourceId/staffMemberId, la ausencia de NACHO ORTEGA en MapaStaff y el registro de gestoría placeholder. Separar identidad fiscal del emisor, gestoría y staff; no inventar NIF/régimen ni usar placeholders en facturación.
- [ ] **AUD-TPV-018 — staffMemberIds de servicios.** Confirmar con API oficial Bookings V2 si los IDs usados son los identificadores esperados por ese campo; probar disponibilidad en lectura/simulación sin crear reserva. No cambiar identificadores hasta demostrar el contrato correcto.

### P2 — catálogo, interfaz y pruebas de aceptación

- [ ] **AUD-TPV-019 — cuatro servicios F2 ocultos con onlineBooking.enabled=true.** Identificar los cuatro por serviceId; confirmar la decisión de negocio y alinear hidden/reserva online. Mantener los 20 restantes como baseline de comparación. Test de no exposición/no reserva accidental.
- [ ] **AUD-TPV-020 — catálogo dual F1/F2.** Verificar los 24 servicios duales: duración F1 nativa, gap, duración F2, total catálogo y slots/reservas de ambas fases. El caso Balayage 13c74dc7 (40+40+50=130 min) solo acredita coherencia de datos, no ejecución E2E.
- [ ] **AUD-TPV-021 — navegación pública y acceso TPV.** Con navegador, comprobar destino del enlace público TPV y visibilidad según configuración nativa Wix. El enlace público no debe exponer caja a visitantes. Verificar textos residuales de plantilla (Bobby Fitness Studio, Members, Invite y nombre de app vacío).
- [ ] **AUD-TPV-022 — smoke de web pública sin escrituras.** Navegación escritorio/móvil, cabecera, login, enlaces, pie legal, formulario hasta antes de enviar, reserva hasta antes de confirmar y carrito hasta antes de pagar. No enviar formularios, confirmar reservas, crear pedidos ni ejecutar pagos.

### Criterio de cierre de esta auditoría

- [ ] Cada hallazgo clasificado con evidencia primaria: ID nativo, registro CMS, estado, timestamp, marcador de prueba y correlación; sin inferir realidad por el mero estado PAID.
- [ ] Las discrepancias de snapshot (6/7/16 CitasF2; 0/5 MovimientosCaja; 0/1 cierres Z; 0/3 asientos) explicadas con paginación, entorno y hora de lectura.
- [ ] Pruebas offline añadidas para cada defecto reproducible; resultados etiquetados como offline, sin atribuirles Runtime PASS.
- [ ] Smoke publicado read-only completado según AUD-TPV-021/022.
- [ ] Runner TPV autenticado y pruebas de escritura solo con aislamiento y autorización explícita; verificar read-back de CMS/Orders/Payments. El modo Test de Wix no demuestra aislamiento de writers manuales createOrder/addPayments.
- [ ] Release fiscal y laboral validado con titular/asesoría y normativa oficial vigente; no declarar cumplimiento Veri*Factu ni de facturación a partir del Cierre Z.

**Estado de esta revisión:** 22 revisiones añadidas como pendientes; ninguna marcada resuelta. En esta intervención posterior se modificó exclusivamente el esquema de campos de MapaStaff; no se modificaron items CMS, código, Bookings, Stores, pagos ni caja.

## Configuración de identidad fiscal y SIF — cierre de fase

**Estado al 08-12-2026:** esquema CMS completado; registro fiscal de sistema y datos definitivos pendientes. El sitio Wix continúa en Draft. La consulta consistente de MapaStaff devolvió 7 items y ningún `recordType=CONFIG_SISTEMA`. No se ha habilitado Veri*Factu, no se han activado escritores fiscales y no se ha publicado el sitio.

### Hecho y verificado

- [x] **MapaStaff — cinco campos SIF:** creados mediante Wix Data Collections API, sin reemplazar la colección. Revisión 139 → 144; campos 47 → 52. Read-back consistente confirmó los cinco tipos exactos: `sistemaInformaticoNombre:TEXT`, `idSistemaInformatico:TEXT`, `numeroInstalacion:TEXT`, `tipoUsoPosibleSoloVerifactu:BOOLEAN`, `indicadorMultiplesOT:BOOLEAN`.
- [x] **Campos preexistentes comprobados:** `taxId`, `legalName`, `verifactuVersion`, `fechaInicioVerifactu` y `tipoUsoPosibleMultiOT`. Este último no equivale a `indicadorMultiplesOT`.
- [x] **Seeder inspeccionado:** `src/backend/migrations/seedFiscalSystemConfig.web.js`; WebMethods `upsertFiscalSystemConfig` y `getFiscalSystemConfig` requieren `Permissions.Admin`. El seeder no habilita escritores fiscales.
- [x] **Ausencia de singleton verificada:** consulta consistente de los 7 items de MapaStaff proyectando únicamente `_id`, `recordType` y `schemaVersion`; no existe ningún item con `recordType=CONFIG_SISTEMA`.
- [x] **Validaciones de contrato verificadas en código:** NIF/NIE/CIF/VAT-UE válido; razón social no vacía; cuatro identificadores SIF no vacíos; tres indicadores booleanos/normalizables; fecha real `YYYY-MM-DD`.

### Pendiente — placeholders y datos definitivos

Los placeholders se mantienen como plantilla documental, no como valores persistidos en el registro operativo. No se introducen NIF ficticios ni fechas inventadas en Wix CMS.

| Campo | Placeholder documental temporal | Fuente que debe aportar el dato definitivo |
|---|---|---|
| `taxId` | `<NIF_EMISOR_PENDIENTE>` | Titular/asesoría; validar con el secreto `FISCAL_NIF_EMISOR` |
| `legalName` | `<RAZON_SOCIAL_LEGAL_PENDIENTE>` | Titular/asesoría y documentación censal |
| `sistemaInformaticoNombre` | `<NOMBRE_OFICIAL_SIF_PENDIENTE>` | Productor del SIF / declaración responsable |
| `idSistemaInformatico` | `<ID_OFICIAL_SIF_PENDIENTE>` | Productor del SIF / declaración responsable |
| `verifactuVersion` | `<VERSION_REAL_SIF_PENDIENTE>` | Versión comercial/técnica acreditada del SIF; no usar `AEAT_HASH_SPEC_VERSION` |
| `numeroInstalacion` | `<NUMERO_INSTALACION_PENDIENTE>` | Productor del SIF / documentación de instalación |
| `tipoUsoPosibleSoloVerifactu` | `<BOOLEANO_PENDIENTE>` | Declaración responsable del productor; no inferir |
| `tipoUsoPosibleMultiOT` | `<BOOLEANO_PENDIENTE>` | Declaración responsable del productor; no inferir |
| `indicadorMultiplesOT` | `<BOOLEANO_PENDIENTE>` | Declaración responsable del productor; no inferir |
| `fechaInicioVerifactu` | `<AAAA-MM-DD_REAL_PENDIENTE>` | Fecha efectiva aprobada por titular/asesoría; no usar fecha ficticia |
| `productionActivationAt` | `<DATETIME_ACTIVACION_APROBADA_PENDIENTE>` | Solo cuando exista autorización expresa de activación; no confundir con fecha de inicio |

### Secuencia de cierre obligatoria

- [ ] Obtener y validar NIF y razón social legal del emisor. Confirmar coincidencia exacta del NIF con el secreto Wix `FISCAL_NIF_EMISOR`; no registrar el secreto en GitHub ni en logs.
- [ ] Determinar con asesoría la identidad fiscal, régimen, territorio, aplicabilidad del RRSIF y modalidad de funcionamiento. Registrar fuente normativa/criterio y responsable que lo aprueba.
- [ ] Obtener del productor del SIF la declaración responsable y los valores literales de nombre, identificador, versión, número de instalación y los tres indicadores de uso.
- [ ] Confirmar la fecha efectiva `fechaInicioVerifactu` en formato ISO `YYYY-MM-DD`; documentar separadamente `productionActivationAt` cuando exista autorización.
- [ ] Revisar el contrato del seeder y el esquema físico MapaStaff en Runtime. Confirmar que no hay duplicados de `recordType=CONFIG_SISTEMA` y que el ID singleton es `CONFIG_SISTEMA_FISCAL`.
- [ ] Ejecutar `upsertFiscalSystemConfig` con los datos definitivos únicamente desde sesión Admin autorizada y con código desplegado que contenga el seeder vigente. No sustituir validaciones ni escribir directamente por fuera del seeder.
- [ ] Ejecutar `getFiscalSystemConfig` y hacer read-back consistente de `CONFIG_SISTEMA_FISCAL`; comparar todos los campos, tipos, fecha, `traceId` y secreto de NIF sin exponer su valor.
- [ ] Añadir/ejecutar pruebas contractuales para campos requeridos, NIF inválido, fecha inválida, indicadores inválidos, idempotencia, actualización sin pérdida de campos y lectura del singleton. Registrar salida literal y SHA.
- [ ] Verificar que la presencia del registro no activa `verifactuEnabled`, writers, remisión AEAT, facturación ni QR. Mantener estas capacidades apagadas hasta cierre de VQ-01…VQ-10 y autorización expresa.
- [ ] Revisar el dossier Veri*Factu con BOE/AEAT vigentes, declaración responsable del productor, certificados/credenciales de pruebas y aprobación de asesoría antes de cualquier prueba externa.
- [ ] Tras completar lo anterior, actualizar `STATE-NOW.md`, `RELEASE-READINESS.md` y esta checklist con evidencia de Runtime, read-back, CI y aprobación. No declarar GO comercial por el mero alta del registro.

**Bloqueo técnico explícito para placeholders:** el seeder rechaza un `taxId` que no supere `isValidNifOrEuVat()` y exige una fecha real `YYYY-MM-DD`. Por ello no se ha insertado un `CONFIG_SISTEMA_FISCAL` con valores ficticios ni se ha debilitado la validación para admitirlos. Los placeholders anteriores sirven para preparar la captura de datos sin falsear el registro operativo.

**Criterio de salida de esta fase:** esquema CMS físico completo + identidad del emisor validada + declaración responsable SIF verificada + singleton creado/actualizado con datos reales + read-back Admin consistente + pruebas contractuales + confirmación expresa del titular/asesoría. La activación productiva permanece como gate separado.
