> **MAPA DE REFERENCIA / NO OPERATIVO:** PR #2223 retiró el gate global; el cron puede intentar Graph writes si se publica. Las rutas no autorizan crear carpetas/particiones, modificar ACL ni ejecutar sincronización. Runtime/ACL/read-back no verificados. Prevalecen [Integraciones — alcance y vigencia](../integraciones/README.md) y [STATE-NOW](../STATE-NOW.md).

# Mapa físico de ocho raíces para custodia raw

> **Snapshot histórico de rutas — 2026-12-27 (no operativo):** las ocho raíces siguen siendo las únicas raíces de primer nivel. En el corte del 2026-12-27 se describía capacidad de crear segmentos año/mes bajo demanda. Esa descripción no autoriza aprovisionamiento ni ejecución. PR #2223 retiró el gate global; el cron puede intentar Graph writes si se publica, pero Runtime/ACL/read-back no están verificados.


> **Snapshot histórico — actualización 2026-12-28 (no operativo).** `sharePointGraph.js::isAllowedRawFolderPath` valida las rutas de dominio del resolver `rawSharePointRouting.js`. Hay doce dominios lógicos: ocho RAW operativos, cierres Z, trazas de ejecución, inventario y laboral. El script de aprovisionamiento mantiene once prefijos estáticos y añade el prefijo laboral por cada año solicitado. El router no antepone una carpeta QA ni utiliza un árbol sintético. La lectura física más reciente confirma las rutas `2026/12` y `2027/01` detalladas en «Estado físico»; `03_Cierres_Z_Diarios/2027/01` sigue siendo la excepción pendiente.

| Grupo | Dominios | Ruta canónica |
|---|---|---|
| RAW operativo (8) | bookings, orders, payments, tpv, cash, refunds, invoices, documents | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/{01_Reservas,02_Pedidos,03_Pagos_Transacciones,04_TPV,05_Caja_Movimientos,06_Devoluciones_Reembolsos,07_Facturas,08_Documentos}/AAAA/MM` |
| Inventario | inventory | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM` |
| Laboral | labor | `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM` |

Los doce dominios que devuelve `getRawSourceRouteDomains()` en `src/backend/exports/rawSharePointRouting.js` son: `bookings`, `orders`, `payments`, `tpv`, `cash`, `closures`, `invoices`, `refunds`, `inventory`, `labor`, `documents` y `executionTraces`. La correspondencia exacta de los once prefijos estáticos del script (más laboral dinámico) es:

| Tipo | Dominio | Prefijo dentro de la biblioteca |
|---|---|---|
| RAW estático 1/8 | bookings | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas` |
| RAW estático 2/8 | orders | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos` |
| RAW estático 3/8 | payments | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones` |
| RAW estático 4/8 | tpv | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV` |
| RAW estático 5/8 | cash | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos` |
| Cierres estático | closures | `03_Cierres_Z_Diarios` |
| RAW estático 6/8 | refunds | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos` |
| RAW estático 7/8 | invoices | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas` |
| RAW estático 8/8 | documents | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos` |
| Trazas estático | executionTraces | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones` |
| Inventario estático | inventory | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente` |
| Laboral dinámico por año | labor | `07_Laboral_RD8_2019/{AAAA}/Registros_Horarios_Mensuales` |

La cuenta es **8 rutas RAW + 1 cierres + 1 trazas + 1 inventario = 11 prefijos estáticos**; laboral se genera por cada año solicitado, por lo que hay **12 dominios lógicos**. Ninguno de estos prefijos equivale a una raíz de primer nivel: la biblioteca conserva exactamente ocho raíces físicas. En particular, `executionTraces` está anidada bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones`, no bajo una raíz `08_Documentos`.

La presencia de un dominio en el resolver/allowlist no acredita que exista un productor activo. El endpoint de reconciliación `get_rawSourceReconcile` no se localiza en la rama verificada el 2026-12-24; este mapa no acredita su implementación ni autoriza provisionar un token.

---

## Ocho raíces físicas

Biblioteca: `MarianMadrid_RegistroFiscal`, sitio `MarianMadridCumplimiento`. Deben existir exactamente estas ocho raíces de primer nivel:

1. `01_Facturacion_Emitida`
2. `02_Facturacion_Recibida_Proveedores`
3. `03_Cierres_Z_Diarios`
4. `04_Libros_Registro_AEAT`
5. `05_Paquetes_Gestoria_Trimestral`
6. `06_Inventario_y_Stock`
7. `07_Laboral_RD8_2019`
8. `08_Auditoria_y_Trazabilidad`

No añadir una novena raíz. Las rutas mensuales de dominio se componen de ocho rutas RAW operativas bajo 08, una ruta de cierres bajo 03, una subruta de trazas bajo 08, una ruta de Inventario bajo 06 y una ruta de Laboral bajo 07 (doce dominios en total). El router calcula rutas usando la fecha de ocurrencia del documento/registro en `Europe/Madrid`; el transporte valida la identidad del sitio y drive canónicos y crea, solo al procesar un artefacto autorizado, los segmentos de año/mes que falten. La creación usa conflicto `fail`; si otro proceso crea la misma carpeta simultáneamente, el writer vuelve a leerla y solo continúa si confirma una carpeta real con el nombre exacto. No crea carpetas vacías por calendario ni árboles QA.

## Preservación RAW

Cada evento se conserva individualmente y sin transformación semántica. El contenido original no se normaliza, clasifica, redondea ni sustituye. Los IDs y timestamps originales se conservan; los metadatos de transporte y los checksums se mantienen separados del payload. SHA-256 se verifica mediante read-back de bytes cuando el flujo físico se pruebe y autorice.

## Estado físico

- Lectura administrativa en vivo (2026-12-28, biblioteca y Drive ID canónicos): las ocho rutas RAW de `2026/12` existen; siete contienen un artefacto `QA-RAW-ROUTE-20261218-*.json` y la ruta documental contiene además dos archivos `PRUEBA-ROUNDTRIP-CAPA3`. Las particiones de Inventario y Laboral `2026/12` existen y están vacías.
- Para `2027/01` existen las ocho rutas RAW, Inventario, Laboral y `executionTraces`, esta última bajo `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/Ejecuciones`. Esta constatación se limita al periodo `2027/01`; no acredita que los doce meses de 2027 estén provisionados.
- Excepción observada: `03_Cierres_Z_Diarios/2027` no existe; bajo `03_Cierres_Z_Diarios/2026` solo se observó la carpeta `10`. La partición mensual de cierres Z `2027/01` queda pendiente de creación. El conector administrativo usado permite listar por Drive ID exacto, pero sus acciones de creación disponibles no aceptan ese Drive ID de biblioteca; no se ha escrito en otra biblioteca ni se ha creado una ruta fuera del destino canónico.
- La lectura anterior es delegated/admin read-back; no constituye prueba del writer App-Only de Wix ni habilita el sync.
- Las cuatro listas técnicas de integración existen, están alineadas 1:1 con SCHEMAS, tienen índices únicos y herencia rota.
- Las ACL de escritura, el rol append-only, NoCrawl, MFA y Break Glass requieren read-back de hardening antes de habilitar una entrega.



## Addendum — SharePoint live inventory 2026-12-18

La enumeración actual del sitio `MarianMadridCumplimiento` confirma las ocho raíces lógicas de la biblioteca `MarianMadrid_RegistroFiscal`. IDs Graph: library list ID `e5041520-5d71-46fa-9553-cb2c74faaf01`; drive ID `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`. Los IDs de listas técnicas que devuelve el inventario actual son Events `60c686d6-bd3e-4701-b5f7-ffd4c543e060`, Reconciliation `819ecc1a-621a-4af7-bb58-f5f028970eb2`, DeadLetter `818151b5-b90f-4835-9121-fe8e262baddf`, Health `b05eea01-5c64-4a66-9d2a-c31b2ce56b2b`; discrepan de los IDs históricos indicados arriba.

No se han creado particiones por el conector. El operador comunica que `2027/01` se aprovisiona localmente; su read-back queda pendiente. Los registros de simulacro permanecen en las listas técnicas.

NoCrawl es un ajuste de rastreo/indexación, no una barrera de seguridad frente a Copilot. La protección de acceso recae en las ACL/permisos efectivos. El valor actual de NoCrawl y la herencia ACL no fueron leídos de nuevo en esta sesión.

Power Automate admin inventory: cero flujos. No documentar PA-01..PA-05 como desplegados u OFF hasta creación en la solución real y read-back. **RELEASE: NO-GO**.


## Provisionamiento mensual automático (implementación 2026-12-27)

- La fecha de referencia es `occurredAt` del artefacto, derivada del documento o registro SSOT. No se usa la fecha del worker, `_updatedDate` ni la fecha de exportación para decidir el mes cuando existe una fecha de ocurrencia propia.
- El año y mes se calculan en `Europe/Madrid` y se escriben como `AAAA/MM`.
- Al llegar el primer artefacto de un periodo, el writer crea en la biblioteca canónica los segmentos que falten de la ruta allowlisted; los siguientes artefactos reutilizan la carpeta existente.
- La creación es idempotente y tolera carreras mediante lectura posterior del nombre exacto tras conflicto. El archivo conserva `conflictBehavior=fail` y read-back SHA-256.
- El dry-run/preflight continúa siendo de solo lectura y no crea carpetas. El writer y el cron general permanecen desactivados por configuración hasta completar la aceptación Runtime.
- El paquete trimestral conserva su ruta `05_Paquetes_Gestoria_Trimestral/AAAA-Tn`; no se convierte en un archivo mensual ni se alteran las rutas AEAT.
