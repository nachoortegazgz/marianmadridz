# Guía operativa rápida — Marian Madrid

**Estado rector:** [STATE-NOW](STATE-NOW.md). Esta guía no sustituye evidencias fechadas ni autoriza mutaciones.

## Autoridad y arquitectura

- Wix Apps gobierna sus dominios nativos; Wix CMS gobierna entidades y proyecciones propias.
- GitHub rama + SHA gobierna código versionado, no despliegue Velo ni estado del tenant.
- SharePoint es custodia documental y destino de artefactos derivados, no SSOT transaccional.
- Arquitectura externa vigente: [Wix → Microsoft 365](architecture/WIX-M365-EXTERNAL-REGISTRY-TECHNICAL-ARCHITECTURE-2026-12-22.md).
- Registro de campos: [1.230 campos CMS → destinos Excel candidatos](architecture/WIX-M365-FIELD-TO-EXCEL-REGISTER-2026-12-22.json); 0 columnas legales aprobadas.
- Único destino documental: sitio `MarianMadridCumplimiento`, biblioteca `MarianMadrid_RegistroFiscal`. No usar Documentos/Documents ni sitios/árboles QA.

## Estado técnico observado

- Wix GetSiteContext leído el 2026-12-22: Draft, Wix Editor clásico, Velo habilitado, EUR y Europe/Madrid. Esto no acredita Runtime ni publicación.
- Inventario CMS de 2026-12-17: 45 colecciones, 16 NATIVE, 29 WIX_APP, 1.230 campos. No se volvió a leer hoy el esquema completo.
- En código siguen presentes los callsites RAW, módulos Outbox/recovery y job heredado. El wrapper RAW predeterminado no inyecta adaptador Outbox y no demuestra captura persistida.
- `RawSourceOutbox` existe en CMS; el último recuento documentado fue 0. No crear ni alimentar otra outbox; su retirada exige micro-PRs y comprobación de consumidores.
- `RegistroIntegracion` existe y el código actual lo utiliza para eventos C3 trimestrales. Su ampliación como manifest general de exportación está pendiente de contrato, minimización y pruebas.
- Writer general Wix→Graph app-only, generación XLSX compatible con Velo, mapping legal y read-back E2E no están implementados/acreditados.
- Power Automate se diseña solo para observación, alertas y conciliación auxiliar. No se ha leído en esta tarea el estado live actual de sus flujos.

## Seguridad y gates

- No activar pagos/capturas reales, notificaciones, fiscalidad/AEAT, writer Graph, automatizaciones, jobs nuevos, cambios ACL/secretos ni publicación sin autorización y gates.
- No ejecutar pruebas de escritura en Wix Apps suponiendo que están aisladas por Sandbox CMS.
- No tratar cuentas delegadas marian@/admin@ como identidad app-only del writer Wix.
- No usar Excel Workbook API app-only como mecanismo de escritura; generar XLSX en backend tras validar compatibilidad de librería con Velo.
- No inventar columnas fiscales, tipos impositivos, cuentas PGC ni régimen tributario.

## Siguiente trabajo recomendado

1. Completar linaje campo-a-campo de los siete dominios críticos y subesquemas.
2. Cerrar el contrato de `RegistroIntegracion` para manifest/cursor/estado sin duplicar hechos de negocio.
3. Retirar callsites RAW por dominio y después job/módulos huérfanos en micro-PRs independientes.
4. Seleccionar y probar librería XLSX compatible con Velo; implementar writer Graph único y read-back.
5. Aprobar cada columna con gestoría/asesoría fiscal, laboral y privacidad.
6. Ejecutar Runtime/E2E solo en entorno y efectos expresamente autorizados.

**Release:** NO-GO.
