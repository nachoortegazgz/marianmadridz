# Checklist de despliegue y aceptación — Marian Madrid

**Estado rector:** [STATE-NOW](STATE-NOW.md).
**Gates de liberación:** [RELEASE-READINESS](RELEASE-READINESS.md).
**Auditoría de limpieza y baseline:** [CODEBASE-CLEANUP-BASELINE](CODEBASE-CLEANUP-BASELINE.md).

## 1. Código offline y control de cambios

- [x] Fase 0 Veri*Factu: gate Velo, aislamiento TEST_EXTERNAL y producción no habilitada. PR #1057 integrada.
- [x] Fase 1b: snapshot fiscal canónico inmutable, mapping TPV/eCom/Bookings, importes en céntimos y pruebas de contrato. PR #1057 integrada.
- [x] Fase 2A: ledger AEAT independiente, outbox, append idempotente, lock/secuencia y reconciliación. PR #1058 integrada.
- [x] CI Fase 0/1b: backend offline SUCCESS (Layer 1: 46 suites / 597 tests; Layer 2: 25 suites / 282 tests; total: 134 suites / 1.176 tests; 0 fallos), tres verificadores Wix SDK y ESLint SUCCESS. AEAT XML validator: 12 tests SUCCESS. Secret scanning SUCCESS.
- [x] CI Fase 2A: Backend offline quality gates SUCCESS y Secret scanning SUCCESS en merge SHA `2f49e541c83c4208e38be776be885fa6809cb058`. Layer 1, Layer 2, suite completa, verificadores Wix SDK y ESLint figuran SUCCESS. No se atribuye una cifra de tests no extraída del log.
- [x] CI de limpieza en SHA `be43a58affdb2682615d9ce790feac8a02bb6795`: Backend offline quality gates SUCCESS (Layer 1 52/642/0; Layer 2 26/293/0; suite completa 140/1.227/0), AEAT XML validator and gateway tests SUCCESS (12 + 20 tests) y Secret scanning SUCCESS.
- [ ] Mantener revisión de diff, tests de contrato y CI sobre el SHA exacto antes de integrar.
- [ ] No editar `docs/STATE-NOW.md` mientras siga incluido en PRs abiertas #1093 y #1098; actualizarlo después de resolver esas PRs.

## 2. Wix Runtime, CMS y publicación — pendientes

- [ ] Confirmar sincronización del SHA aprobado con Wix Draft/Preview.
- [ ] Ejecutar pruebas Runtime para autenticación de colaboradores USER y miembros MEMBER autorizados.
- [ ] Ejecutar reserva simple y dual con gap, cancelación, idempotencia y reconciliación; verificar read-back en Bookings V2 y CMS.
- [ ] Ejecutar TPV autenticado: apertura, venta, pagos, devolución, movimientos, Ticket X, arqueo por medio, segundo conteo y Cierre Z manual; verificar read-back y trazabilidad.
- [ ] Comprobar locks, reintentos, idempotencia y compensaciones en Runtime sin reescribir ledgers ni cierres append-only.
- [ ] Confirmar configuración de colecciones requeridas por ledger/outbox AEAT y read-back en entorno autorizado; no crear ni modificar CMS Live sin autorización.
- [ ] Verificar firma, hash AEAT, QR, XML y outbox por separado; mantener producción y remisiones AEAT deshabilitadas hasta validación y autorización.
- [ ] Ejecutar smoke público HTTPS read-only y guardar URL, SHA, informe y errores.
- [ ] Publicar solo con autorización expresa y tras revisar diff, CI y gates de aceptación.

## 3. M365 / SharePoint — pendientes, fuera de esta rama

- [ ] Confirmar permisos Graph site-specific efectivos en el tenant autorizado.
- [ ] Ejecutar exportación, upload y read-back SharePoint con checksum; conservar evidencia y correlación.
- [ ] Validar rutas de año/mes, ACL, cuarentena e idempotencia con las PRs de alineación activas.
- [ ] No modificar archivos de Capa 3 incluidos en PRs abiertas de alineación.

## 4. Fiscalidad y configuración legal — pendientes

- [ ] Obtener y validar datos reales del emisor y del SIF con el responsable competente.
- [ ] Completar configuración fiscal operativa y verificar read-back; no escribir placeholders en registros productivos.
- [ ] Configurar el firmador externo con credenciales reales y custodia segura, o aprobar formalmente una alternativa.
- [ ] Mantener TEST_EXTERNAL separado de PRODUCTION; no remitir datos ficticios ni activar producción desde CI.

## 5. Hardware y aceptación — pendientes

- [ ] Probar impresora, cajón y terminal físico definitivos.
- [ ] Verificar notificaciones y automatizaciones externas antes de E2E con escrituras.
- [ ] Obtener aceptación operativa y fiscal del responsable.
- [ ] Cambiar NO-GO a GO únicamente cuando se cumplan los gates de [RELEASE-READINESS](RELEASE-READINESS.md).

**Estado vigente:** NO-GO comercial. El CI offline acredita únicamente el código probado en el SHA indicado; no acredita sincronización Wix, Runtime, persistencia CMS Live, SharePoint, conformidad fiscal ni aceptación operativa.