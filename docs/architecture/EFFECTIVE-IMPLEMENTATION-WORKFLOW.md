# Flujo efectivo de implementación — Marian Madrid

**Estado:** procedimiento operativo adoptado el 2026-12-13.  
**Baseline de trabajo aprobado:** `b1ff114420bd6c8713e9e45bf552db779cd07800`.  
**Repositorio:** `nachoortegazgz/marianmadridz`.

## Flujo obligatorio de trabajo

1. **Fijar baseline.** Confirmar el SHA de `main` aceptado antes de crear cambios. No asumir que una rama anterior sigue alineada.
2. **Aislar el cambio.** Crear y usar una única rama de tarea desde ese SHA. No escribir directamente en `main`, no modificar CMS Live y no cambiar secretos del repositorio.
3. **Leer la SSOT antes de codificar.** Contrastar `docs/STATE-NOW.md`, `docs/architecture/RAW-SOURCE-EIGHT-ROOT-MAP.md`, los contratos/schema y el router vigente. Ante conflicto, prevalece la SSOT versionada; no crear estructuras paralelas.
4. **Reutilizar evidencia e implementación existente.** Buscar PRs abiertas, scripts y transportes existentes antes de duplicar archivos o APIs. Distinguir cambios ya propuestos de cambios fusionados.
5. **Implementar con barreras explícitas.** Idempotencia, fail-closed ante destinos ambiguos, no overwrite de fuentes raw, separación de QA/producción y conservación literal de payloads.
6. **Verificar offline.** Ejecutar suites afectadas, Layer 1, Layer 2, suite completa, verificadores SDK, ESLint, secret scanning y calidad documental según los workflows del repositorio.
7. **Abrir Draft PR hacia main.** La PR debe declarar alcance, archivos, SHA de base/head, pruebas y límites externos. No fusionar por el mero hecho de que CI esté verde.
8. **Esperar y reportar evidencia literal.** Consultar workflows del SHA exacto de la PR. Informar nombre, run ID y conclusión. `queued`, `in_progress`, omitido o no encontrado no equivale a SUCCESS.
9. **Separar CI de operación externa.** CI offline no acredita escrituras SharePoint, Wix Runtime, pagos, webhooks ni notificaciones. Toda acción externa requiere su gate y evidencia propios.

## Canon SharePoint aplicable

Biblioteca: `MarianMadrid_RegistroFiscal`.  
Sitio: `https://marianmadrid.sharepoint.com/sites/MarianMadridCumplimiento`.  
Site ID: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`.  
Drive ID: `b!dIya11sJsEe4_897cWBHS5DcI72mu1dGo4ANuNFj8bogFQTlcV36RpVTyyx0-q8B`.  
Identidad de ejecución prevista: `marian@marianmadrid.onmicrosoft.com`.

Ocho raíces de negocio, en orden:

1. `01_Facturacion_Emitida`
2. `02_Facturacion_Recibida_Proveedores`
3. `03_Cierres_Z_Diarios`
4. `04_Libros_Registro_AEAT`
5. `05_Paquetes_Gestoria_Trimestral`
6. `06_Inventario_y_Stock`
7. `07_Laboral_RD8_2019`
8. `08_Auditoria_y_Trazabilidad`

`_QA_SINTETICO` es un contenedor auxiliar técnico, separado de las ocho raíces de negocio. No crear `09_Eventos_Operativos_Raw` ni nombres alternativos por dominio. El router vigente ubica reservas, pedidos, pagos, TPV, caja, facturas, devoluciones y documentos bajo `08_Auditoria_y_Trazabilidad`; inventario bajo `06_Inventario_y_Stock`; laboral bajo `07_Laboral_RD8_2019`. La raíz 05 se reserva a derivados de gestoría.

## Evidencia existente y límites a 2026-12-13

- **PR #1230** ([provisionamiento Graph](https://github.com/nachoortegazgz/marianmadridz/pull/1230)): contiene `scripts/m365/Provision-MarianaMadridFiscalFolders.ps1` y la actualización del plan M365. Está abierta contra `main`, desde `ops/sharepoint-folders-via2-20261213`, base `b1ff114420bd6c8713e9e45bf552db779cd07800`, head `49d1d2c377e16c869e47aa9947d664aa6f85f702`. Los workflows Backend offline quality gates (run `49064672179`), Secret scanning (run `49064672217`) y Documentation quality (run `49064672218`) finalizaron SUCCESS en ese head.
- El script se dirige al tenant/site/drive/cuenta anteriores, verifica que el drive pertenece al site canónico, que el nombre de biblioteca es exacto y relee cada carpeta por su Graph item ID. **No se ha ejecutado desde esta sesión**; no afirmar que las nueve carpetas estén creadas.
- **PR #1231** fue cerrada sin merge y su único archivo de aprovisionamiento alternativo fue retirado mediante commit `b1cde74c5c990b9733066eed64b2d27b61fc349a`. No usar sus nombres de carpetas ni su script. La rama remota puede permanecer como historial, pero no es una propuesta activa.
- `sharePointGraph.js` continúa limitado a entregas C3 sintéticas en `_QA_SINTETICO`; no ofrece una API raw genérica `uploadArtifact/readBackArtifact`.
- `integrationOutbox.js` es una outbox C3, no una outbox raw genérica. No declarar implementado un writer raw duradero basándose en ella.
- El envelope v1 y el router mensual son contratos offline integrados; no constituyen captura raw, escritura SharePoint ni E2E.
- No se ha acreditado provisión física, ACL nominal/app-only, retención, SHA-256/read-back raw, fixtures auténticos por dominio ni E2E Wix→SharePoint. `EXTERNAL_INTEGRATION_READ_ONLY=true`; producción permanece NO-GO.

## Regla de aceptación

Una entrega solo se declara completada cuando el código está en la rama/PR indicada, sus pruebas aplicables están verificadas en el SHA exacto y las operaciones externas se han probado por separado en un entorno autorizado. Nunca inferir una ejecución externa a partir de CI verde.
