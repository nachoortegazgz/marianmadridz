# Guía operativa rápida — Marian Madrid

**Revisión:** 2026-12-11. Estado con evidencias: [STATE-NOW](STATE-NOW.md).

## Autoridad
- Wix es SSOT de datos y operaciones; Wix Apps gobierna reservas, pedidos, pagos, catálogo e inventario nativos.
- Wix CMS gobierna entidades propias y proyecciones.
- SharePoint custodia copias/evidencias; no origina ni corrige operaciones.
- GitHub main gobierna código versionado, no deploy Wix.

## Sitios y almacenamiento
- Wix MetaSite: `188bed94-177c-4bc9-a9f0-35080d874f3e`.
- SharePoint: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.
- Biblioteca fiscal independiente: `MarianMadrid_RegistroFiscal`.
- Carpeta auditoría: `08_Auditoria_y_Trazabilidad`.
- No confundir la biblioteca con la carpeta de igual nombre dentro de `Documentos`.

## Gates SharePoint
No escribir hasta demostrar ACL efectiva, separación laboral, permiso app/token, ruta allowlist, idempotencia, read-back y hash. La raíz fiscal muestra grupo Integrantes con escritura; ACL QA aislada no acreditada. No activar flag sintético por inferencia.

## Enrutamiento mensual
El exportador Graph heredado es trimestral y apunta a `_QA_SINTETICO`; no crea `AAAA/MM`. PR #1104 solo resuelve ruta por fecha fuente/zona IANA; aún no crea carpetas ni conecta F00/F12. Mes = fecha del evento y zona declarada, nunca reloj del worker. Reutilizar carpeta existente; crear solo si falta; rechazar fecha/zona inválida.

## Modelo fiscal
- `MovimientosCaja` es ledger económico/fiscal propio; `CajaActual` es proyección.
- `LibroAsientosContablesDetalle` no equivale al libro de facturas ni al libro IVA; writer sin mapeo PGC automático.
- `AeatFiscalLedger`/`AeatFiscalOutbox` diseñados pero ausentes en CMS live.
- `MapaStaff.CONFIG_SISTEMA_FISCAL`: consulta live 0 registros.
- Facturas recibidas, bancos/PSP, coste histórico inventario y acuses AEAT requieren fuentes adicionales.
- Campo en esquema ≠ dato capturado: cada campo necesita productor, fuente y prueba.

## Evidencia
Separar: **código**, **CI/offline**, **Wix Runtime**, **proveedor/acuse**. No elevar evidencia por inferencia. Usar IDs/traceId, no PII/secretos. En QA no ejecutar cargos bancarios ni AEAT productivo.

## M365
SharePoint/Teams conectados; conexión ChatGPT no implica permisos Graph/Entra ni ACL. Teams canal QA devolvió 403; Outlook REST no habilitado. Power Automate/Purview Admin no conectados en esta sesión.

## Prioridad
1. Configuración fiscal emisor.
2. CMS AEAT ledger/outbox e índices/permisos.
3. Writers raw Wix y Graph.
4. ACL SharePoint/retención, incluida área laboral.
5. Fuentes proveedores/bancos/inventario.
6. Reglas PGC y jornada laboral.
7. Tests Runtime y AEAT TEST/mTLS antes de GO.

Consultar auditorías específicas desde [INDEX](INDEX.md). Esta guía no sustituye contratos ni normativa oficial.
