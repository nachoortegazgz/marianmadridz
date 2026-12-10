# Veri*Factu — datos temporales de PRUEBA

**Clasificación:** PRUEBA_ONLY  
**Entorno permitido:** TEST_EXTERNAL  
**Estado:** fixture técnico; NO es una configuración fiscal operativa.

## Fixture

La fuente estructurada es `src/backend/tests/fixtures/verifactu-prueba-config.json`.

Los valores sensibles o todavía no confirmados se sustituyen por marcadores explícitos `PRUEBA`. El NIF es deliberadamente inválido y debe ser rechazado por el validador compartido. El fixture no debe importarse desde módulos de producción ni enviarse a `upsertFiscalSystemConfig`.

El identificador de software `MM` se usa como ejemplo de dos caracteres alfanuméricos; su aprobación como identificador definitivo queda pendiente de confirmación del responsable del SIF.

## Pendientes obligatorios antes de configurar CMS real

- [ ] Sustituir `PRUEBA-NIF-NO-VALIDO` por el NIF real verificado del obligado tributario.
- [ ] Sustituir razón social y nombre legal por los datos registrales/fiscales exactos.
- [ ] Confirmar formalmente el identificador de sistema informático, versión declarada y número de instalación.
- [ ] Confirmar los indicadores SIF y la fecha efectiva de inicio con la persona responsable y asesoría.
- [ ] Ejecutar `upsertFiscalSystemConfig` únicamente con datos reales verificados y leer el singleton de vuelta.
- [ ] Mantener `fiscalWritersEnabled=false`, `aeatSubmissionEnabled=false` y `productionEnabled=false` hasta superar los gates de homologación.
- [ ] Mantener certificado cualificado y clave privada fuera de Wix y GitHub; solo secretos del relay externo.

## Seguridad

No crear ni actualizar `MapaStaff.CONFIG_SISTEMA_FISCAL` con este fixture. No se ha realizado ninguna escritura en Wix CMS. No se deben generar NIFs plausibles ni usar datos personales ficticios que puedan confundirse con un obligado real.

La prueba unitaria verifica que el NIF placeholder falla la validación real del proyecto. No acredita configuración fiscal, XSD, transporte, aceptación AEAT ni cumplimiento normativo.
