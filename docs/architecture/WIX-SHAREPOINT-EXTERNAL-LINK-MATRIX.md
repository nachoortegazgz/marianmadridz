# Matriz vigente de enlace Wix → SharePoint

> **Rectificación vinculante 2026-12-13.** Este documento sustituye la topología de dos sitios que aparece en snapshots anteriores. El único destino del proyecto es `MarianMadridCumplimiento / MarianMadrid_RegistroFiscal`. El sitio `marianmadrid-QA-Sintetico-Integraciones` y la biblioteca `Documents` quedan revocados. No usar sus IDs, rutas ni grants.

**Estado:** arquitectura y rutas de código parcialmente implementadas; escritor bloqueado; E2E no acreditado.  
**Autoridad:** [STATE-NOW](../STATE-NOW.md), [ADR raw-source](ADR-2026-12-11-RAW-SOURCE-REPOSITORY.md), [mapa de ocho raíces](RAW-SOURCE-EIGHT-ROOT-MAP.md).

## 1. Destino físico único

| Elemento | Valor |
|---|---|
| Sitio | `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento` |
| Site ID | `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba` |
| Biblioteca | `MarianMadrid_RegistroFiscal` |
| Drive ID | `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B` |
| QA | Subárbol sintético dentro de la misma biblioteca, con ACL separadas y aprobadas |
| Biblioteca `Documentos`/`Documents` | No utilizar |
| Sitio QA externo | Revocado; no utilizar |

La lectura Graph recursiva del 2026-12-13 enumeró seis raíces físicas en la biblioteca canónica. El mapa lógico aprobado tiene ocho raíces: también contempla `05_Paquetes_Gestoria_Trimestral` y `07_Laboral_RD8_2019`. No afirmar que las ocho están físicamente presentes sin nueva lectura. No recrear ni mover históricos.

## 2. Arquitectura de datos

1. Wix conserva la autoridad de las operaciones y genera los eventos originales.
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
| Documentos | `08_Auditoria_y_Trazabilidad/01_Fuentes_Atomicas_Raw/08_Documentos/{AAAA}/{MM}` |
| Inventario | `06_Inventario_y_Stock/03_Fuentes_Atomicas_Raw/Movimientos_Fuente/{AAAA}/{MM}` |
| Jornada laboral | `07_Laboral_RD8_2019/01_Fuentes_Atomicas_Raw/{AAAA}/Registros_Horarios_Mensuales/{MM}` |

Las ocho raíces funcionales son las definidas en STATE-NOW. `_QA_SINTETICO` es una subcarpeta técnica bajo la raíz funcional correspondiente, nunca una novena raíz. C3 se ubica bajo `05_Paquetes_Gestoria_Trimestral`; RAW, bajo `06`, `07` y `08`. La existencia física y ACL separada deben verificarse antes de habilitar cargas.

## 4. Discrepancia crítica del código actual

En el SHA de base revisado, `src/backend/exports/sharePointGraph.js` declara:
- `TARGET_LIBRARY_NAME = "MarianMadrid_RegistroFiscal"` para una ruta;
- `RAW_QA_SITE_ID` y `RAW_QA_DRIVE_ID` correspondientes al sitio QA externo revocado;
- `RAW_QA_LIBRARY_NAME = "Documents"`.

El nombre de biblioteca canónico en otra constante no corrige el destino RAW: el transporte RAW utiliza las constantes `RAW_QA_*`. Por tanto, el código RAW no está alineado con el destino autorizado. Es un bloqueo P0; no habilitar writer ni retirar `EXTERNAL_INTEGRATION_READ_ONLY=true` hasta corregir y probarlo.

## 5. Accesos y evidencia
- El propietario confirmó reconexión y ampliación de permisos de `admin@marianmadrid.es` y `marian@marianmadrid.onmicrosoft.com` el 2026-12-13.
- El propietario confirmó previamente consentimiento app-only y `Sites.Selected: write`; el grant documentado corresponde al sitio QA externo revocado y no demuestra grant sobre el sitio canónico.
- Las conexiones Power Automate Management, Power Platform Admin V2 y SharePoint están confirmadas como autenticadas por el propietario; los flujos siguen sin inventario/despliegue acreditado.
- Pendiente: ACL efectiva de ambos perfiles en el sitio canónico, grant app-only canónico, token desde Wix Runtime, subárbol QA/ACL y read-back SHA-256.

## 6. Gates
1. Reconciliar contrato físico `RawSourceOutbox` con adaptador.
2. Corregir `RAW_QA_SITE_ID`, `RAW_QA_DRIVE_ID`, nombre de biblioteca y allowlist para el destino canónico.
3. Verificar físicamente QA y ACL dentro de la biblioteca canónica.
4. Probar ambos perfiles reconectados y el grant app-only del sitio canónico.
5. Conectar productores por dominio sin alterar payload.
6. E2E sintético Wix → Graph → SharePoint → read-back SHA-256.
7. Inventariar y desplegar Power Automate tras verificar conexiones, sin convertirlo en escritor RAW.

No mover, modificar ni borrar históricos. Producción y E2E permanecen NO-GO hasta superar los gates y obtener autorización expresa.


## Estado actualizado de provisión — Ronda 3 · 2026-12-13

- **PROVISIONED:** ocho raíces funcionales físicas confirmadas por lectura Graph posterior en la biblioteca canónica. Cualquier recuento previo de seis raíces queda supersedido.
- **PLANNED / NOT PROVISIONED:** las cuatro carpetas QA anidadas en 05, 06, 07 y 08 no existen. Las carpetas de dominio existentes bajo 08 no implican que existan sus copias QA.
- **P0 ACL:** cinco raíces heredan Members write (01–04,06); tres son directas (05,07,08), con diferencias entre ellas. No se modificó ninguna ACL.
- **Código:** PR #1293 corrigió destino de sitio/biblioteca; la corrección de posición de `_QA_SINTETICO` y su test están en la rama Ronda 3, pendientes CI.
- **E2E:** NO RUN. El workflow publicado es smoke anónimo read-only, no prueba Wix Runtime → Graph → SharePoint → read-back SHA-256.
- **Retención/auditoría/residencia:** PLANNED; no se han leído configuraciones Purview/tenant.
