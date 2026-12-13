# Auditoría de alineación M365, SharePoint y canal raw — 2026-12-13

## Alcance y método

Revisión GET-only de la biblioteca fiscal SharePoint, permisos visibles, contexto Wix y código/documentación de main. No se ejecutaron escrituras en Wix, SharePoint, Graph ni Power Automate. No se leyeron secretos ni registros personales/financieros.

## Identidad y sistemas

- SharePoint autenticado: marian@marianmadrid.onmicrosoft.com.
- Sitio fiscal: https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento.
- Biblioteca: MarianMadrid_RegistroFiscal.
- Wix: Marian Madrid Peluquería y Estética, site ID 188bed94-177c-4bc9-a9f0-35080d874f3e; estado Draft, Velo habilitado, zona Europe/Madrid; Bookings, Forms & Payments, Wix Payments, Invoices V1 y Stores Catalog V3 instalados.

## Hallazgos SharePoint

### Estructura física observada

Raíz de MarianMadrid_RegistroFiscal:
- 01_Facturacion_Emitida
- 02_Facturacion_Recibida_Proveedores
- 03_Cierres_Z_Diarios
- 04_Libros_Registro_AEAT
- 06_Inventario_y_Stock
- 08_Auditoria_y_Trazabilidad

Inspección de subcarpetas:
- Facturación emitida/recibida contiene jerarquía 2026/10 con carpetas Facturas_Completas_F1, Tickets_Simplificados_F2, Albaranes_Recepcion y Facturas_Proveedor; las cuatro carpetas terminales consultadas no devolvieron archivos.
- 03_Cierres_Z_Diarios/2026/10 no devolvió elementos.
- Las tres subcarpetas de 04_Libros_Registro_AEAT, las dos de 06_Inventario_y_Stock, y las carpetas Alertas_Sistema y Logs_Integridad_HashChain consultadas no devolvieron elementos.
- 08_Auditoria_y_Trazabilidad/ADRs_Decisiones_Arquitectura contiene un archivo ADR de metadatos condicionales.
- Esta inspección cubre las rutas enumeradas, no certifica el contenido de toda la biblioteca ni el histórico completo.

### Permisos visibles

La enumeración de permisos del root devolvió grupos SharePoint:
- Propietarios: owner.
- Integrantes: write.
- Visitantes: read.

No devolvió membresía de usuarios individuales. La consulta de permisos de una subcarpeta ADR devolvió un permiso existingAccess de tipo desconocido, sin principal identificable. Por tanto, no queda verificada la pertenencia efectiva de gestoría, admin@marianmadrid.es, marian@marianmadrid.onmicrosoft.com, ni el principal/app de integración. No cambiar ACL en esta fase.

## Hallazgo crítico: rutas lógicas raw no alineadas con la biblioteca real

El resolvedor src/backend/exports/rawSharePointRouting.js declara diez dominios y rutas relativas bajo:
- 09_Eventos_Operativos_Raw/... para reservas, pedidos, pagos, TPV, caja, facturas, devoluciones y documentos.
- 07_Laboral_RD8_2019/... para jornada laboral.
- 06_Inventario_y_Stock/Movimientos_Fuente/... para inventario.

Ninguna de las dos raíces 09_Eventos_Operativos_Raw y 07_Laboral_RD8_2019 aparece en la raíz física observada. Tampoco aparece Movimientos_Fuente bajo 06_Inventario_y_Stock. El documento RAW-SOURCE-MONTHLY-ROUTING.md ya califica estas rutas nuevas como propuestas lógicas pendientes de aprobación, colisión y ACL.

**Decisión:** no crear automáticamente estas carpetas ni activar el resolvedor como writer hasta aprobar el mapa físico, aislamiento laboral, permisos y separación raw/derivados. No reutilizar las carpetas de facturación/libros como destino raw por similitud de nombre.

## Hallazgo crítico: no existe aún un writer raw acreditado

- rawSharePointRouting.js es un módulo puro de resolución de rutas; no realiza I/O.
- integrationOutbox.js implementa eventos del paquete C3 (C3_PACKAGE_PREPARED y C3_PACKAGE_VERIFIED), no una outbox raw por evento fuente.
- sharePointGraph.js usa serializeQuarterlyRegistryContent y entrega un paquete C3 trimestral; no conserva cada payload original por dominio. No usarlo como canal raw.
- Los contratos JSON por dominio permanecen en estado borrador; los productores nativos, sus variantes reales y documentos binarios necesitan inventario/cobertura Runtime.

## Power Automate y conectores

- El propietario confirmó que Power Automate Management, Power Platform Admin V2 y SharePoint están conectados/autenticados en la interfaz Microsoft.
- El catálogo de acciones invocables de esta sesión no contiene acciones administrativas Power Automate/Power Platform para inventariar o modificar flujos.
- La búsqueda de plugins disponibles no encontró un conector Power Automate instalable. SharePoint ya está conectado y se utilizó para lectura.
- No se afirma que el entorno esté vacío ni que PA-01..PA-05 estén creados. No se modificó ni activó ningún flujo.

## GitHub y validación

- PR #1208 (`docs(raw-source): gate SharePoint routing on approved physical map`) se fusionó en `main` el 2026-12-13 mediante merge commit `7f6a3c49da2c304a5a98fcf1e5374631fc59aefd`.
- Antes del merge, Gitleaks full-history scan y Backend offline quality gates finalizaron SUCCESS; diff revisado: 7 archivos, 150 adiciones y 13 eliminaciones.
- La rama de auditoría estaba 8 commits ahead y 2 behind de `main`; GitHub informó `mergeable=true` y la fusión se ejecutó con SHA esperado, sin force push. Verificación posterior: PR cerrada/merged y `main` idéntica al merge commit.
- PR #1206 previa no se fusionó; se mantuvo fuera de este cambio por su divergencia y falta de validación de integración.
- Esta auditoría y los cambios asociados son documentales/comentario preventivo; no modifican código funcional de producción ni sincronizan código con Wix Runtime.

## Acciones siguientes ordenadas por dependencia

1. Obtener inventario administrativo de Power Automate en marianmadrid (default) con las conexiones existentes; exportar definiciones sin secretos, owners, triggers, connection references, permisos e historial.
2. Acordar con gestoría el mapa físico de originales/raw y derivados, y validar zona laboral con ACL separada.
3. Verificar membresía efectiva de grupos y permisos del gestor, administradores y principal de integración; validar app-only y grant site-specific.
4. Implementar schemas JSON por dominio y productores raw/outbox separados del paquete C3; tests round-trip y negativos contra normalizadores/agregadores.
5. Solo en Dev/QA aislado, configurar PA-01..PA-05 inicialmente deshabilitados y ejecutar pruebas sintéticas con create-only, read-back y SHA-256.
6. Mantener EXTERNAL_INTEGRATION_READ_ONLY=true; no activar writers, triggers, recurrencias ni producción hasta superar las pruebas y aprobación.

## Resultado

- Lectura SharePoint y estructura de carpetas consultadas: PASS limitado.
- Alineación entre rutas raw lógicas y estructura física: FAIL / pendiente de diseño.
- ACL por persona y principal de aplicación: NO VERIFICADA.
- Wix site context: PASS (solo metadatos de contexto); código raw desplegado/runtime no acreditado.
- Inventario/configuración Power Automate: BLOQUEADO por falta de acciones administrativas invocables.
- Writer raw y E2E Wix → SharePoint: NO IMPLEMENTADOS / NO EJECUTADOS.
- Producción: NO-GO.


## Inventario recursivo de la biblioteca — 2026-12-13

**Método:** enumeración GET-only de la raíz y de cada carpeta descendiente de `MarianMadrid_RegistroFiscal`, siguiendo los identificadores de carpeta y comprobando los hijos inmediatos. No se descargaron documentos ni se inspeccionó su contenido. El inventario confirma la jerarquía física consultada en esta ejecución; no certifica el contenido interno de ficheros ni ACL por usuario.

### Árbol enumerado

```text
MarianMadrid_RegistroFiscal/
├── 01_Facturacion_Emitida/
│   └── 2026/10/
│       ├── Facturas_Completas_F1/                 [vacía]
│       └── Tickets_Simplificados_F2/              [vacía]
├── 02_Facturacion_Recibida_Proveedores/
│   └── 2026/10/
│       ├── Albaranes_Recepcion/                   [vacía]
│       └── Facturas_Proveedor/                    [vacía]
├── 03_Cierres_Z_Diarios/
│   └── 2026/10/                                   [vacía]
├── 04_Libros_Registro_AEAT/
│   ├── Libros_Bienes_Inversion/                   [vacía]
│   ├── Libros_Facturas_Expedidas/                 [vacía]
│   └── Libros_Facturas_Recibidas/                 [vacía]
├── 06_Inventario_y_Stock/
│   ├── Actas_Ajuste_Recuento/                     [vacía]
│   └── Cierres_Inventario_Anual/                  [vacía]
└── 08_Auditoria_y_Trazabilidad/
    ├── ADRs_Decisiones_Arquitectura/
    │   └── ADR-2026-10-04-001-Metadatos-Condicionales.md
    ├── Alertas_Sistema/                           [vacía]
    └── Logs_Integridad_HashChain/                  [vacía]
```

- Raíz: 6 carpetas y ningún archivo enumerado.
- Descendientes: 18 carpetas; 12 vacías y una carpeta de ADR con un archivo Markdown (1.713 bytes según metadatos de Graph).
- No se observaron otros elementos en las carpetas listadas ni más descendientes. Las consultas devolvieron fin de lista sin cursor siguiente.
- No se encontraron `09_Eventos_Operativos_Raw`, `07_Laboral_RD8_2019` ni `06_Inventario_y_Stock/Movimientos_Fuente` en la enumeración recursiva completa de esta biblioteca.
- No se encontró una zona `_QA_SINTETICO` en la raíz ni en el árbol enumerado.
- No se movió, renombró, creó ni borró ningún elemento.

### Reconciliación del alcance

La inspección previa de rutas terminales era parcial. Esta pasada amplía la evidencia a todo el árbol expuesto por la biblioteca y confirma que las carpetas físicas actuales se limitan a las seis raíces anteriores y sus descendientes enumerados. El hallazgo sigue sin autorizar provisionamiento: la decisión del mapa raw/derivados, la ACL efectiva, la segregación laboral y el QA aislado continúan pendientes.

**Estado:** inventario estructural recursivo de la biblioteca completado en modo lectura; contenido de documentos, ACL nominal y principales de aplicación, retención y configuración Power Automate siguen pendientes.


## Observaciones de permisos en carpetas raíz — 2026-12-13

**Método:** lectura Graph `list_item_permissions` sobre las seis carpetas raíz de la biblioteca. No se modificaron permisos.

### Respuesta observada

- En `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT` y `06_Inventario_y_Stock`, Graph devolvió los grupos SharePoint:
  - `Propietarios Marian Madrid - Archivo de Cumplimiento`: rol `owner`.
  - `Integrantes de la Marian Madrid - Archivo de Cumplimiento`: rol `write`.
  - `Visitantes de la Marian Madrid - Archivo de Cumplimiento`: rol `read`.
  - Además, cada respuesta incluyó una entrada `existingAccess` con rol `read`, pero sin identidad resoluble en `grantedTo`/`grantedToV2`.
- En `08_Auditoria_y_Trazabilidad`, la respuesta incluyó una entrada `existingAccess` con rol `read` y sin identidad resoluble; no devolvió en esa respuesta las tres entradas de grupos anteriores.
- La identidad del conector SharePoint fue confirmada mediante `get_profile`: `marian@marianmadrid.onmicrosoft.com` (Marian Madrid).

### Interpretación y límites

- Los nombres y roles anteriores son asignaciones a grupos; no acreditan quién integra cada grupo.
- No se puede concluir que la gestoría, `admin@marianmadrid.es` o la cuenta conectada tengan el acceso requerido solo por el nombre del grupo o por el perfil del conector.
- Las entradas `existingAccess` no identifican el principal. Deben resolverse en SharePoint Admin Center o mediante una API administrativa con permisos suficientes antes de aprobar el acceso.
- La lectura cubrió las seis carpetas raíz; no constituye un inventario de permisos de cada subcarpeta ni del principal de aplicación.
- No se ha comprobado membresía individual, permisos efectivos de app-only, políticas de acceso condicional, retención ni auditoría.

**Decisión:** ACL nominal y de aplicación sigue siendo un gate bloqueante. No cambiar grupos, compartir enlaces ni modificar ACL durante esta auditoría. Mantener el modo read-only.


## Corrección posterior de biblioteca objetivo — 2026-12-13

Esta auditoría previa inspeccionó `MarianMadrid_RegistroFiscal` por interpretar esa biblioteca como destino. El propietario confirmó que el destino correcto es `Documentos` / `Documentos compartidos`. Los inventarios y ACL de la biblioteca separada no deben atribuirse a Documentos. Véase [corrección y provisión física](2026-12-13-SHAREPOINT-DOCUMENTOS-LIBRARY-CORRECTION.md).
