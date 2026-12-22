> **RETIRADO / SUPERSEDIDO — 2026-12-22:** no ejecutar instrucciones de este documento que reactiven RawSourceOutbox, dispatch/captura RAW, recovery, parity o flujos PA-RAW. El propietario ordenó eliminar ese circuito. La fuente son las colecciones Wix originales y el exportador directo Wix/Graph está pendiente; SharePoint debe recibir copias fieles sin write-back. Power Automate solo alertas/conciliación. La última lectura live encontró RawSourceOutbox aún presente con 0 filas; su borrado físico/read-back está pendiente. Ver STATE-NOW y WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE.

# Matriz vigente de enlace Wix → SharePoint

> **Estado verificado 2026-12-17.** Destino único: sitio `MarianMadridCumplimiento` / biblioteca `MarianMadrid_RegistroFiscal`. El sitio QA externo revocado y `Documents` no son destinos del proyecto.

**Estado:** rutas RAW alineadas en código; transporte bloqueado; E2E Runtime y ACL recursiva no acreditados.  
**Autoridad:** [STATE-NOW](../STATE-NOW.md), [ADR raw-source](ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md), [mapa de ocho raíces](RAW-SOURCE-EIGHT-ROOT-MAP.md).

## 1. Destino físico único

| Elemento | Valor |
|---|---|
| Sitio | `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento` |
| Site ID | `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba` |
| Biblioteca | `MarianMadrid_RegistroFiscal` |
| Drive ID | `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B` |
| Biblioteca `Documentos` | Existe en el sitio, raíz vacía en el último read-back; no utilizar. |

Read-back delegado del 2026-12-17: se resolvió el sitio canónico, se enumeraron ambas bibliotecas y la raíz de `MarianMadrid_RegistroFiscal` contiene las ocho raíces funcionales aprobadas: `01_Facturacion_Emitida`, `02_Facturacion_Recibida_Proveedores`, `03_Cierres_Z_Diarios`, `04_Libros_Registro_AEAT`, `05_Paquetes_Gestoria_Trimestral`, `06_Inventario_y_Stock`, `07_Laboral_RD8_2019` y `08_Auditoria_y_Trazabilidad`. La raíz de `Documentos` devuelve cero elementos. No se modificaron bibliotecas, carpetas ni permisos.

No se encontró una carpeta raíz `_QA_SINTETICO` en el read-back. Bajo `08_Auditoria_y_Trazabilidad` permanecen nueve archivos de evidencia con nombres `MM_QA_PERMISSION_PROBE*` y `SIM-E2E-*`; no se leyeron sus contenidos, no se movieron ni se borraron y no se consideran artefactos RAW. No presumir ACL única ni aislamiento de esos archivos. No mover ni modificar históricos.

## 2. Arquitectura de datos

1. Wix conserva la autoridad de operaciones y datos nativos.
2. El envelope RAW identifica el evento; el payload original no se calcula, clasifica ni normaliza semánticamente.
3. Outbox Wix mantiene reserva, idempotencia y recibo técnico.
4. Wix Runtime → Microsoft Graph es el único escritor directo RAW previsto.
5. SharePoint conserva fuentes y documentos originales.
6. Gestoría/contable transforma RAW y genera libros, conciliaciones y paquetes derivados en zona separada.
7. Power Automate se limita a orquestación auxiliar, alertas, validación y conciliación; no escribe RAW ni duplica Graph.

## 3. Mapa lógico de rutas

| Dominio | Raíz / destino |
|---|---|
| Reservas | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/01_Reservas/{AAAA}/{MM}` |
| Pedidos | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/02_Pedidos/{AAAA}/{MM}` |
| Pagos | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/03_Pagos_Transacciones/{AAAA}/{MM}` |
| TPV | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/04_TPV/{AAAA}/{MM}` |
| Caja | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/05_Caja_Movimientos/{AAAA}/{MM}` |
| Devoluciones | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/06_Devoluciones_Reembolsos/{AAAA}/{MM}` |
| Facturas | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/07_Facturas/{AAAA}/{MM}` |
| Documentos fuente | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/{AAAA}/{MM}` |
| Inventario | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/{AAAA}/{MM}` |
| Jornada laboral | `07_Laboral_RD8_2019/{AAAA}/Registros_Horarios_Mensuales/{MM}` |

Las raíces lógicas no prueban la existencia de todas las particiones mensuales ni sus ACL. Verificar cada ruta y permisos antes de cualquier entrega autorizada.

## 4. Alineación del transporte RAW en código

`src/backend/exports/sharePointGraph.js` fija `TARGET_LIBRARY_NAME = MarianMadrid_RegistroFiscal`, IDs canónicos de sitio/drive y `RAW_LIBRARY_NAME = TARGET_LIBRARY_NAME`. `RAW_CANONICAL_ALLOWED_PATHS` restringe RAW a los subárboles aprobados de 08, 06 y 07. No hay constantes RAW hacia el sitio QA externo ni hacia la biblioteca `Documents`.

`SYNTHETIC_QA_ROOT = _QA_SINTETICO` permanece como ruta heredada exclusiva de C3; RAW no la utiliza. La alineación de constantes no acredita que los secretos Runtime, el token app-only o el grant efectivo estén correctos.

## 5. Permisos y evidencia técnica

- PR #1466 confirmó `Sites.Selected` y grant `write` sobre el sitio canónico; también siguen presentes permisos globales efectivos `Sites.Read.All`, `Sites.ReadWrite.All` y `Sites.FullControl.All`. No se acredita mínimo privilegio.
- Read-back Wix Data: `RawSourceOutbox` revisión 19, 35 campos, 0 filas; permisos nativos insert/update/remove/read=ADMIN. `serialized` está cifrado e inmutable; `payload` contiene solo un puntero/checksum.
- No se ha acreditado token app-only desde Wix Runtime, escritura Graph, read-back SHA-256 ni semántica de idempotencia en Runtime.
- ACL directa, herencia, grupos anidados y descendientes no están certificados de forma recursiva. El script de ACL de PR #1463 no se ha ejecutado.
- PA-01..PA-05 son blueprints; las filas técnicas existentes no prueban que los flujos estén publicados/activos ni deduplicación concurrente.

## 6. Gates actuales

1. Los latches globales `RAW_SOURCE_CAPTURE_MODE` y `EXTERNAL_INTEGRATION_READ_ONLY` fueron retirados de main; no citarlos como gates efectivos. La ruta predeterminada de captura no persiste por falta del adaptador Outbox; no activar transporte ni escrituras hasta resolver el contrato actualizado en [REQUIREMENT-TRACEABILITY](../REQUIREMENT-TRACEABILITY.md#6-m365-raw-hallazgo-de-wiring-y-bloqueo-de-persistencia).
2. Acreditar identidad/token Runtime y grant efectivo mínimo antes de cualquier escritura.
3. Verificar ACL exactas, herencia y descendientes antes de aplicar el script.
4. Verificar aislamiento del área QA y usar solo datos sintéticos autorizados.
5. Ejecutar E2E RAW → Graph → SharePoint → read-back SHA-256 solo tras autorización independiente.
6. Mantener C3/gestoría, AEAT y escritores fiscales/comerciales/laborales cerrados.

PR #1473 integra un script protegido para reciclar la biblioteca vacía `Documentos`; no se ha ejecutado y la biblioteca sigue presente. No borrar históricos ni ejecutar mutaciones durante esta pausa. RELEASE permanece NO-GO.
