# Cierre operativo — integración Wix / Graph / SharePoint / AEAT

Fecha de corte: 2026-12-09. Rama: `aeat-mainline-integration-20261209`. PR #1052: abierta, Draft, sin merge.

## Dictamen

**NO-GO operativo y fiscal.** La línea de código AEAT está integrada en una rama limpia y los workflows del HEAD `11fda82e71ae4436e2a84fc2f64ec9794c6041ff` han terminado SUCCESS: Backend offline quality gates [48201973352](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48201973352), AEAT XML/XSD [48201973343](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48201973343) y Secret scanning [48201973332](https://github.com/nachoortegazgz/marianmadridz/actions/runs/48201973332). El compare con main es 37 commits ahead / 0 behind.

Esto no acredita ejecución de código en Wix Runtime. El sitio `188bed94-177c-4bc9-a9f0-35080d874f3e` continúa **Draft**, con Velo habilitado. No se ha publicado ni desplegado código.

## Evidencia operativa

- Entra/Graph: `Sites.Selected` Application y grant `write` al sitio concreto fueron comprobados mediante lecturas administrativas HTTP 200. No se añadieron permisos globales.
- SharePoint: lectura delegada de la biblioteca `MarianMadrid_RegistroFiscal` confirmó ocho carpetas canónicas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019`, `08_Auditoria_y_Trazabilidad`.
- `_QA_SINTETICO` no existe todavía. No se ha creado.
- La lectura SharePoint se realizó con identidad delegada; no demuestra que la aplicación Wix obtenga token app-only o pueda escribir.
- Los nombres de configuración Graph se habían visto en metadatos de Wix; sus valores no se leyeron. No se verificó la correspondencia con el secreto activo de Entra.
- AEAT: código XML/eventos, Outbox, snapshot adapter, XAdES aislado, fixtures y validación XSD offline están en la rama. No existe certificado real probado, firma operativa, QR impreso verificado, mTLS SOAP, respuesta AEAT real ni envío de prueba.

## Decisiones vinculantes

1. Wix es SSOT operativo; SharePoint es custodia y trazabilidad externa.
2. Flujo Capa 3: PREPARE determinista + SHA-256 → DELIVER sin sobrescritura → VERIFY por read-back/hash → `C3_PACKAGE_VERIFIED` solo tras verificación positiva.
3. `RegistroIntegracion` en Wix es la única Outbox/auditoría; no crear colas paralelas en SharePoint.
4. Mantener `Sites.Selected` + grant `write` solo en el sitio destino. No conceder permisos tenant-wide a la app Wix.
5. La indisponibilidad de SharePoint no bloquea caja, reservas ni operaciones Wix.
6. QA solo con datos sintéticos inequívocos, sin PII ni operaciones reales.
7. No publicar, activar cron, conectar writers fiscales ni remitir a AEAT hasta superar gates y recibir aprobación fiscal.
8. No imponer XAdES/eventos como universales: primero confirmar modalidad VERI*FACTU o NO VERI*FACTU con asesoría.
9. No eliminar evidencia histórica; retirar documentos superados de la ruta operativa y mantenerlos en `docs/archive/` conforme a `ARCHIVE-MANIFEST.md`.

## Checklist de cierre

- [x] Rama limpia sobre main; PR #1052 abierta en Draft.
- [x] CI backend, AEAT/XSD y secret scanning SUCCESS en HEAD actual.
- [x] Permiso `Sites.Selected` y grant `write` puntual comprobados por lectura administrativa.
- [x] Sitio Wix Draft y Velo habilitado comprobados.
- [x] Biblioteca SharePoint y ocho carpetas canónicas visibles por lectura delegada.
- [ ] Revisar diff y aprobar/mergear PR #1052.
- [ ] Confirmar por canal seguro que la configuración de Wix corresponde al tenant/app/secreto/site/drive correctos; no exponer valores.
- [ ] Diagnóstico desde Wix Runtime que devuelva solo estados booleanos, sin credenciales.
- [ ] Obtener token client-credentials desde backend Wix y resolver site/drive exactos.
- [ ] Entregar un paquete QA sintético desde Wix a `_QA_SINTETICO`, sin sobrescritura.
- [ ] Leer el mismo paquete desde Graph y comparar SHA-256 byte a byte.
- [ ] Registrar PREPARED y VERIFIED en `RegistroIntegracion` solo después de comprobar hash.
- [ ] Probar idempotencia, reintentos y fallo de Graph sin bloquear operaciones Wix.
- [ ] Confirmar modalidad fiscal, identidad del obligado, series, IVA, datos SIF y mapping con asesoría.
- [ ] Validar signer/certificado y XAdES cuando aplique; probar QR impreso y transporte AEAT en entorno de pruebas.
- [ ] Obtener aceptación escrita de asesoría y autorización de producción.
- [ ] Desplegar/publicar y activar cron únicamente tras todos los gates anteriores.

## Próxima sesión

1. Revisar esta nota, `STATE-NOW.md` y PR #1052; no repetir auditorías offline.
2. Ejecutar diagnóstico seguro desde Wix Runtime; si no es invocable, añadir endpoint interno de diagnóstico mínimo y tests contractuales, sin exposición pública.
3. Completar un único E2E sintético app-only y guardar evidencia sanitizada (IDs, estados, hash, timestamps).
4. Resolver después la modalidad AEAT y el circuito fiscal aprobado.
5. Mantener NO-GO hasta prueba E2E, aceptación fiscal y publicación controlada.

Esta nota documenta evidencia y próximos pasos. No modifica CMS, secretos, permisos, datos SharePoint, operaciones TPV, reservas, pagos, facturas ni publicación Wix.

## Addendum técnico — diagnóstico app-only no destructivo

Commit de código: `d0e93d55c9e5783cad03ff7308c8bf59efdd0581`, `731bba98f2d77001db355fe3d2ba8b61ecce4909`, `5c258c37512cab5b2ff19353ca35719fd45673ff`.

Se añadió en `sharePointGraph.js` `verifySharePointAppOnlyConnection()` y se expuso como web method administrativo `verifyExternalSharePointConnection` en `exportService.web.js`. Es una comprobación de solo lectura que:
- comprueba que existen los cinco secretos, sin devolver valores;
- solicita token client-credentials y nunca lo devuelve ni registra;
- consulta los drives del site ID configurado;
- confirma que el drive ID configurado corresponde a `MarianMadrid_RegistroFiscal`;
- devuelve estados booleanos/códigos sanitizados;
- no crea carpetas, no sube archivos, no altera CMS ni Outbox.

Se añadió test contractual para el perímetro de seguridad del diagnóstico. El método todavía no se ha ejecutado en Wix Runtime porque la rama no está desplegada/sincronizada con el sitio. Tras publicar/sincronizar en un entorno autorizado, la primera ejecución debe ser este diagnóstico; el siguiente paso de escritura es un único paquete QA sintético con read-back/hash. La verificación de lectura app-only no sustituye al E2E de escritura.


## Addendum 2026-12-10 — auditoría y conciliación operativa
La auditoría read-only y el código de conciliación se documentan en \`docs/integraciones/CONCILIACION-OPERATIVA-WIX-TPV-2026-12-10.md\`. Hallazgos principales: 42 colecciones (13 propias + 29 Apps), 365 bookings y 17/17 referencias de \`CitasF2\` encontradas; 34 pedidos eCommerce; dos referencias de pedido en \`CitasF2\` siguen \`PENDING_LEDGER\` sin movimiento de caja. El TPV, movimiento, contabilidad, caja, cierre y Outbox observados son sintéticos/QA. No existe \`CONFIG_SISTEMA_FISCAL\` y la nueva Invoices API devuelve 428 por disponibilidad gradual; la lectura eCommerce de asociaciones se probó y devolvió 5 pedidos con factura asociada (5 asociaciones), sin consultar estado ni detalle fiscal de las facturas.

Se añadió el motor puro \`operationalReconciliationCore.js\`, el web method administrativo read-only \`getOperationalReconciliationReport\` y catorce tests contractuales, incorporados a Layer 2. El endpoint no está desplegado ni ejecutado en Wix Runtime. El contrato de asientos se ha alineado con los campos reales `transactionId`, `orderId` y `bookingId`; el motor también comprueba referencias de movimiento a Bookings/eCommerce y controles productivos de POS/cierre Z. No se han realizado mutaciones, publicaciones, cron, cambios de permisos o secretos. PR #1052 sigue Draft y el estado continúa NO-GO productivo hasta CI final, prueba aislada Runtime, conciliación de pagos/ledger, configuración fiscal aprobada y E2E SharePoint/AEAT.
