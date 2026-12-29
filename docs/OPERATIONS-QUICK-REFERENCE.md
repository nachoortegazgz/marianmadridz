# Referencia operativa

Resumen de invariantes. No sustituye contratos, procedimientos ni [STATE-NOW](STATE-NOW.md).

## Autoridad

- El propietario define alcance, prioridad y autorización.
- Wix Apps gobierna sus entidades nativas.
- Wix CMS gobierna las entidades propias.
- GitHub `main` + SHA identifica el código versionado; no acredita sincronización con Wix.
- SharePoint custodia documentos y evidencias; no es fuente transaccional.

## Seguridad e integridad

- Validar identidad y permisos en backend; no confiar en datos de autorización enviados por la interfaz.
- No asumir transacciones multi-documento en Wix Data.
- Mantener idempotencia, locks recuperables, correlación, trazabilidad, read-back y conciliación según el contrato del dominio.
- No modificar ni borrar ledgers, movimientos contabilizados o cierres finalizados; corregir mediante nuevos registros relacionados.
- No registrar secretos, tokens, datos de tarjeta ni PII innecesaria.

## Entorno y efectos

- No asumir que Test Site o Preview aíslan CMS LIVE ni los efectos de Wix Apps.
- No ejecutar cobros/capturas reales, notificaciones, automatizaciones, jobs, writers externos, cambios de permisos ni operaciones destructivas sin gate y autorización.
- AEAT permanece aislada; no habilitar escrituras, comunicaciones ni remisiones.
- La integración documental Wix → Graph → SharePoint no se considera aceptada por existir código: requiere evidencia de Runtime, permisos efectivos, upload, read-back y conciliación.
- No crear una segunda fuente de verdad, colecciones espejo, bibliotecas alternativas ni circuitos de transporte paralelos.

## Ejecución

1. Leer [STATE-NOW](STATE-NOW.md) y revalidar HEAD, PR y checks.
2. Abrir el contrato y runbook del dominio afectado.
3. Inspeccionar código, consumidores, productores y tests en el SHA actual.
4. Ejecutar validaciones offline y Runtime solo dentro de los gates autorizados.
5. Registrar resultado, entorno, SHA y límites de la evidencia.

Los flags, cron, permisos y estado del tenant se documentan únicamente en STATE-NOW cuando estén verificados. No copiar aquí valores volátiles.
