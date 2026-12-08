# Checklist de despliegue y aceptación — Marian Madrid

**Estado y evidencia:** [STATE-NOW](STATE-NOW.md).  
**Gates de liberación:** [RELEASE-READINESS](RELEASE-READINESS.md).  
**Backlog TPV detallado:** [TPV-AUDIT-IMPLEMENTATION-BACKLOG](TPV-AUDIT-IMPLEMENTATION-BACKLOG.md).

Esta checklist contiene solo gates operativos. Los 22 hallazgos AUD-TPV, sus IDs y criterios técnicos permanecen en el backlog consolidado; no duplicarlos aquí. Marcar una tarea como completada únicamente con SHA, run, entorno, resultado y read-back verificables.

## 1. Código y control de cambios

- [x] Integrada PR [#1039](https://github.com/nachoortegazgz/marianmadridz/pull/1039) en `main` por squash (`bddfbbea906bd914f7785668d64b97c91120b4e2`): retirado el filtro backend adicional de staff/rol para MEMBER en TPV v3; se mantiene autenticación técnica con token activo USER/MEMBER. Pendiente comprobarlo en Wix Runtime.
- [x] Diff completo y contratos/tests revisados antes de integrar PR #1039; CI pre-merge SUCCESS en SHA documentado en STATE-NOW.
- [ ] Mantener CI offline y secret scanning verdes en el SHA exacto que se integre.
- [ ] Revisar la regla ESLint `@wix/cli/no-invalid-backend-import`, actualmente desactivada, y habilitarla solo tras resolver cualquier incompatibilidad real.

## 2. Wix y despliegue

- [ ] Verificar qué código está sincronizado con el sitio Wix Draft; GitHub `main` no acredita sincronización.
- [ ] Publicar solo con autorización expresa y tras revisar el diff/CI.
- [ ] Ejecutar smoke público HTTPS read-only; guardar URL, SHA, informe y errores.
- [ ] Ejecutar preflight TPV autenticado read-only con sesión QA privada; no incluir storageState ni datos personales en Git.

## 3. Reservas y TPV Runtime

- [ ] Probar reserva simple y dual con gap, idempotencia, cancelación y reconciliación; read-back en Bookings V2 y CMS.
- [ ] Probar TPV: apertura, venta, medios de pago, devolución, movimientos, Ticket X, arqueo por medio, segundo conteo y Cierre Z manual.
- [ ] Correlacionar cada operación con su sesión, IDs nativos, ledger, traceId y auditoría.
- [ ] Ejecutar pruebas de escritura sintética únicamente con aislamiento de efectos externos confirmado y autorización expresa.
- [ ] Verificar reintentos, locks e idempotencia sin reescribir ledgers ni cierres append-only.

## 4. Fiscalidad y Veri*Factu

- [ ] Configurar `FISCAL_SIGNER_ENDPOINT` y `FISCAL_SIGNER_BEARER` con los datos reales del servicio de firma, o aprobar formalmente su sustitución.
- [ ] Obtener NIF, razón social, identidad SIF, versión, instalación, indicadores y fecha efectiva desde fuentes/responsables competentes.
- [ ] Crear `CONFIG_SISTEMA_FISCAL` mediante el seeder Admin y comprobar read-back; no escribir placeholders ni datos ficticios en el registro operativo.
- [ ] Verificar firma, hash AEAT, QR, XML y outbox por separado; no inferir conformidad legal desde CI.
- [ ] Mantener la activación productiva y las remisiones AEAT como gates independientes con aprobación expresa.

## 5. Integraciones y hardware

- [ ] Confirmar permiso Graph site-specific y ejecutar upload/read-back SharePoint con checksum en el tenant autorizado.
- [ ] Probar impresora, cajón y terminal físico en el hardware definitivo; registrar modelos, conexión y resultado.
- [ ] Verificar automatizaciones y notificaciones externas antes de cualquier E2E con escrituras.

## 6. Cierre

- [ ] Registrar evidencias actualizadas en [STATE-NOW](STATE-NOW.md).
- [ ] Cerrar hallazgos del backlog solo cuando exista evidencia primaria.
- [ ] Obtener aceptación operativa y fiscal de los responsables correspondientes.
- [ ] Cambiar NO-GO a GO únicamente cuando se cumplan los gates aplicables de [RELEASE-READINESS](RELEASE-READINESS.md).

**Estado vigente:** NO-GO comercial. La presencia de scripts, mocks, CI verde o colecciones CMS no sustituye pruebas Wix Runtime ni aceptación operativa.
