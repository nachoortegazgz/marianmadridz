# Mapa físico de ocho raíces para custodia raw

> **Estado vigente — 2026-12-18, base 6bf1a51c02f5b1d514218177544d2e7a7584455f.** `sharePointGraph.js::isAllowedRawFolderPath` valida directamente las diez rutas canónicas descritas en esta página. El router RAW no antepone una carpeta QA ni utiliza un árbol sintético. Las particiones `2026/12` existen y están vacías; las diez particiones `2027/01` quedan pendientes de aprovisionamiento y read-back. No inferir que el árbol mensual está completo por la existencia de las raíces.

| Grupo | Dominios | Ruta canónica |
|---|---|---|
| RAW operativo (8) | bookings, orders, payments, tpv, cash, refunds, invoices, documents | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/{01_Reservas,02_Pedidos,03_Pagos_Transacciones,04_TPV,05_Caja_Movimientos,06_Devoluciones_Reembolsos,07_Facturas,08_Documentos}/AAAA/MM` |
| Inventario | inventory | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/AAAA/MM` |
| Laboral | labor | `07_Laboral_RD8_2019/AAAA/Registros_Horarios_Mensuales/MM` |

Los diez dominios son los que devuelve `getRawSourceRouteDomains()` en `src/backend/exports/rawSharePointRouting.js`. Los productores de `inventory` y `documents` están diferidos; su presencia en el router/allowlist no acredita productor operativo. El endpoint de reconciliación `get_rawSourceReconcile` está implementado en main, pendiente de secreto y prueba Runtime.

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

No añadir una novena raíz. Las diez rutas mensuales oficiales se componen de ocho rutas RAW operativas bajo 08, una de Inventario bajo 06 y una de Laboral bajo 07. El router calcula rutas; el transporte valida la allowlist y no debe crear carpetas por el mero hecho de recibir un evento.

## Preservación RAW

Cada evento se conserva individualmente y sin transformación semántica. El contenido original no se normaliza, clasifica, redondea ni sustituye. Los IDs y timestamps originales se conservan; los metadatos de transporte y los checksums se mantienen separados del payload. SHA-256 se verifica mediante read-back de bytes cuando el flujo físico se pruebe y autorice.

## Estado físico

- Las diez particiones `2026/12` están creadas y vacías.
- Las diez particiones `2027/01` están pendientes.
- Las cuatro listas técnicas de integración existen, están alineadas 1:1 con SCHEMAS, tienen índices únicos y herencia rota.
- Las ACL de escritura, el rol append-only, NoCrawl, MFA y Break Glass requieren read-back de hardening antes de habilitar una entrega.

