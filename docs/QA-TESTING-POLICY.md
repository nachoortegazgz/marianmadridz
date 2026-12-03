# Política vigente de pruebas completas — Marian Madrid

**Fecha de aprobación:** 2026-12-03  
**Autoridad:** instrucción expresa del propietario.  
**Ámbito:** sitio QA único `https://www.marianmadrid.es`, identificado por el propietario como Published y sin actividad comercial real.  
**Estado:** ACTIVA. Esta política sustituye cualquier instrucción histórica o vigente de documentación que la contradiga.

## 1. Jerarquía y resolución de contradicciones

1. Prevalecen los objetivos funcionales y las instrucciones explícitas más recientes del propietario.
2. La documentación oficial vigente de Wix y de los proveedores gobierna los contratos técnicos.
3. La normativa española vigente gobierna las operaciones fiscales y legales productivas.
4. Este documento gobierna la preparación y ejecución de pruebas en el sitio QA designado.
5. Código, tests y workflows deben alinearse con esta política; la documentación no demuestra que ya estén implementados.

Los documentos archivados conservan valor histórico, pero no son instrucciones ejecutables. En caso de contradicción, aplicar esta política y registrar el documento histórico como supersedido. No se debe imponer como requisito de prueba el uso de un segundo sitio, CMS Sandbox, clientes ficticios o un bloqueo general de escrituras cuando el propietario haya autorizado el sitio QA y el caso de prueba correspondiente.

## 2. Identidad única de cliente de pruebas

Para cualquier flujo que requiera un cliente identificado —reservas, pedidos, tarjetas regalo, notificaciones u operaciones equivalentes— utilizar exclusivamente la identidad de cliente autorizada del propietario:

- Nombre: Nacho Ortega.
- Email: secreto `WIX_QA_CUSTOMER_EMAIL`.
- Teléfono: secreto `WIX_QA_CUSTOMER_PHONE`.

**No incluir el email ni el teléfono en este repositorio público**, código fuente, fixtures versionados, issues, logs, capturas, informes o artefactos de CI. Configurar los valores como secretos en el almacén que corresponda al consumidor: GitHub Actions Secrets para workflows y Wix Secrets Manager para backend Wix. No copiar el valor de un almacén al otro en texto plano ni exponerlo al navegador.

No usar contactos reales de clientas, proveedores, empleados u otros terceros. No crear volumen ficticio de clientes reutilizando la identidad autorizada. Las identidades técnicas de profesionales/operadores y sus roles siguen siendo las cuentas de staff autorizadas; no se sustituyen por la identidad del cliente.

Si el secreto no está configurado, no coincide o no puede resolverse de forma segura, detener únicamente el caso que necesita cliente identificado y devolver un error explícito. No sustituirlo por otra persona ni por un contacto inventado.

## 3. Sitio QA, pagos y alcance

- El sitio de pruebas designado es `www.marianmadrid.es`, Published, según confirmación expresa del propietario.
- El propietario confirma que el sitio no tiene actividad comercial real y que inventario y cantidades de caja son ficticios, creados para pruebas funcionales realistas.
- Wix está configurado en modo test: la pasarela de pago real está bloqueada y se usa una pasarela/simulación de pago sin posibilidad de cargos reales, según confirmación del propietario.
- Antes de cada sesión se debe comprobar que la configuración de modo test continúa activa. No inferir que el modo test de Checkout convierte automáticamente en simuladas todas las operaciones POS, Orders, Bookings, Wix Apps o automatizaciones.
- Se permiten escrituras y lecturas persistentes en el CMS del sitio QA, incluidas colecciones LIVE cuando ese sea el data plane real. LIVE/SANDBOX describe el almacén técnico; no cambia la clasificación funcional QA ni constituye por sí solo un bloqueo.
- No se exige habilitar CMS Sandbox ni crear un segundo sitio como condición general. Registrar el data plane cuando pueda verificarse; si el runner no puede determinarlo, indicarlo como no verificado, sin inventarlo.

## 4. Control de notificaciones y automatizaciones

- Las notificaciones automáticas de Wix (email/SMS de confirmación, recordatorio, cancelación, factura, marketing y canales equivalentes) solo pueden dirigirse al cliente de pruebas autorizado.
- Antes de cada caso, identificar qué automatizaciones y acciones puede disparar el flujo y comprobar su destinatario efectivo. Neutralizar los destinos distintos del cliente autorizado.
- Auditar individualmente las ocho automatizaciones `PREINSTALLED` activas asociadas al issue #520 antes de permitir que se disparen. Registrar para cada una su estado, trigger, acción y destinatario efectivo.
- Si no se puede confirmar el destinatario o neutralizar el efecto de una automatización, no ejecutar el caso que pueda dispararla. No asumir que un guard backend de email controla Wix Automations nativas.
- Las notificaciones al cliente autorizado solo se permiten cuando el caso las requiere y el secreto de destino está correctamente configurado. No realizar envíos de marketing ni comunicaciones a terceros.

## 5. Marcado, correlación y trazabilidad

Todo registro persistido por una prueba en Bookings/agenda, `CitasF2`, pedidos, ventas, pagos simulados, tarjetas regalo, movimientos, devoluciones, inventario, auditoría o cierres debe incluir:

- Marcado visible `PRUEBA` en concepto o descripción visible, cuando el modelo de datos disponga de ese campo.
- `testRunId` único para la sesión/batería.
- `traceId` por operación o cadena correlacionada.
- SHA exacto del código probado.
- Entorno/clasificación funcional `OWNER_DESIGNATED_QA_SITE` y data plane técnico si se conoce.
- Identidad/rol que ejecuta la operación, timestamps, IDs de registros relacionados y resultado de read-back.

El texto `PRUEBA` facilita la inspección humana, pero no sustituye los metadatos estructurados. No introducir campos inexistentes en una colección sin verificar antes el esquema físico; si falta soporte de trazabilidad, documentar la brecha y corregir el contrato antes de afirmar aceptación.

## 6. Ciclo de vida realista obligatorio

Las pruebas deben ejecutar la lógica y los writers canónicos del mismo flujo funcional previsto para producción. No crear atajos de inserción ni rutas de negocio paralelas.

- Reservas simples: disponibilidad → selección de servicio/profesional → creación Booking → confirmación → ejecución/cancelación según escenario → read-back y conciliación.
- Reservas duales: F1 → gap/exposición → F2, mismo profesional según el contrato → verificación de slots, bloqueos, solapamientos, estados, permisos, cancelación/reprogramación y correlación Booking/CMS.
- Pedidos y TPV: selección de catálogo/cliente → pedido/intención → pago simulado u offline según el contrato → ledger/movimiento → auditoría → conciliación.
- Devoluciones: ejecutar el flujo soportado y verificar la compensación/registro inverso. No declarar un reembolso completado si solo existe una intención pendiente.
- Inventario: usar las cantidades ficticias autorizadas y verificar el efecto nativo Wix correspondiente, sin doble decremento ni stock paralelo.
- Usar WebMethods, DAL y writers canónicos con autenticación backend, roles, validación, locks, idempotencia, auditoría y read-back. Prohibidas escrituras directas por CMS Management REST que eludan esas garantías.
- No reducir validaciones de negocio por tratarse de una prueba. La diferencia entre prueba y producción debe limitarse a la fecha/clasificación y a los adaptadores que evitan efectos externos irreversibles.

## 7. Conteos, conciliación y cierres X/Z

- Tras cada transacción de venta/cobro/devolución/movimiento que afecte a caja, ejecutar Ticket X y comparar el valor mostrado con el esperado antes de continuar.
- Ticket X es una lectura de control; no debe inventarse que persiste un histórico si el contrato actual no lo hace.
- Al finalizar la sesión, resolver todas las operaciones pendientes y ejecutar Ticket Z.
- Verificar que Ticket Z, `CajaActual`, ledger/movimientos y registro `CIERRE` reflejan exactamente las operaciones de ese `testRunId`, sin omisiones ni duplicados.
- Comprobar importes en céntimos, efectivo esperado/contado, medios de pago, devoluciones, diferencias, secuencias, hashes, IDs e idempotencia.
- Cualquier discrepancia detiene la batería. No continuar para “ver si se corrige sola”; registrar el error, preservar evidencia y conciliar antes de reintentar.
- No adoptar ni cerrar una sesión preexistente que no pertenezca al `testRunId` actual. Una sesión creada por la prueba debe completar su ciclo y cerrarse mediante Ticket Z.

## 8. Límites no negociables

- No ejecutar cargos bancarios reales, capturas reales ni operaciones de tarjeta reales. Las pruebas de pago usan la pasarela/simulación de test autorizada o la anotación offline expresamente prevista por el contrato.
- No remitir datos a AEAT ni activar firma fiscal productiva, QR fiscal productivo o envío fiscal real.
- No contactar a destinatarios distintos del cliente de pruebas autorizado.
- No alterar ni eliminar ledgers append-only, auditorías, movimientos contabilizados o cierres finalizados para cuadrar resultados. Las correcciones se realizan mediante eventos/operaciones rectificativas trazables según contrato.
- No reutilizar el contacto autorizado para simular múltiples clientes o generar volumen comercial ficticio.
- No declarar PASS Runtime por pruebas unitarias, mocks, CI estática o revisión documental.

## 9. Checklist de cada sesión

- [ ] Confirmar que el destino es `https://www.marianmadrid.es` y que sigue siendo el sitio QA designado.
- [ ] Confirmar modo test de la pasarela y ausencia de posibilidad de cargo real.
- [ ] Confirmar secretos `WIX_QA_CUSTOMER_EMAIL` y `WIX_QA_CUSTOMER_PHONE` sin imprimir sus valores.
- [ ] Auditar los triggers/destinatarios de automatizaciones aplicables; revisar individualmente las ocho `PREINSTALLED` de #520 cuando el caso pueda activarlas.
- [ ] Registrar SHA, crear `testRunId` y establecer `traceId` de la primera operación.
- [ ] Ejecutar primero modo read-only: identidad, roles, capacidades, estado de caja, reservas/pedidos y automatizaciones relevantes.
- [ ] Capturar estado inicial y verificar que no se adopta una sesión/caso ajeno a la prueba.
- [ ] Ejecutar el flujo completo mediante writers canónicos y marcar `PRUEBA` + metadatos estructurados.
- [ ] Tras cada transacción económica, ejecutar Ticket X y validar el resultado.
- [ ] Conciliar todas las operaciones y ejecutar Ticket Z al final de la sesión.
- [ ] Hacer read-back de todas las entidades afectadas y comprobar que no existen efectos externos no autorizados.
- [ ] Documentar PASS/FAIL por caso con SHA, entorno, IDs, evidencia antes/después, discrepancias y clasificación de verificación.

## 10. Criterio de evidencia

Cada caso debe identificarse como uno de estos niveles, sin extrapolación:

- `[Verificado en código]`: inspección de la implementación concreta.
- `[Ejecutado offline/CI]`: suite, lint o workflow ejecutado; adjuntar salida real.
- `[Ejecutado en Wix Preview/Runtime]`: operación real autenticada en el sitio y read-back confirmado.
- `[No comprobado]`: configuración, destinatario, efecto o comportamiento no observado.

Un caso solo obtiene PASS Runtime cuando se ejecuta en Wix Runtime con identidad autorizada, se verifica el ciclo completo, el read-back coincide y no aparecen efectos externos no autorizados.

La matriz ejecutable por áreas está en [`tests/runtime/QA-EXECUTION-MATRIX.md`](../tests/runtime/QA-EXECUTION-MATRIX.md). Es el checklist de casos y criterios de aceptación; este documento sigue siendo la autoridad de las condiciones generales de QA.

## 11. Documentos y código que deben alinearse

Esta política es la referencia operativa única de QA. Deben consultarse y mantenerse alineados:
- `tests/runtime/RUNTIME-TEST-PLAN.md`
- `docs/STATE-NOW.md`
- `docs/PROJECT-CANON.md`
- `docs/INDEX.md`
- `.github/workflows/wix-tpv-preview.yml` y `scripts/wix-preview-tpv-e2e.mjs`

La existencia de esta política no demuestra que el runner, los secretos, las automatizaciones ni los writers estén ya adaptados. Las brechas de implementación se registran como pendientes; no se ocultan mediante documentación.
