# Segunda auditoría de limpieza — SUCCESS consolidado

**Fecha:** 2026-12-15  
**Base auditada:** `591bfeb0eee61d6c9b948c467d53abbf8c630b13` (PR #1390)  
**Alcance:** módulos, scripts y contratos modificados por el cierre de fases 1–4.  
**Resultado:** limpieza conservadora; sin cambios en datos externos, Wix Runtime, SharePoint ni gates productivos.

## Hallazgos y correcciones

1. **Grant Sites.Selected ambiguo:** el provisionador seleccionaba el primer grant coincidente. Si existían grants duplicados, el script podía aceptar uno sin detectar la ambigüedad. Ahora exige exactamente un grant para la app Wix y que su único rol sea `write`; cero o más de uno abortan antes de cualquier provisión.
2. **Identidad administrativa:** se añade rechazo explícito si el Client ID administrativo coincide con el Client ID de la integración Wix. Se conserva autenticación app-only con certificado.
3. **Read-back de carpeta:** la verificación posterior a la creación ahora exige coincidencia exacta de elemento, nombre, padre y Drive canónico. Se evita aceptar un elemento devuelto fuera de la ruta esperada.
4. **Contrato de pruebas:** se elimina un test binario que repetía las mismas comprobaciones ya realizadas por el test RAW principal. Se consolida la cobertura de grants, identidad y read-back en un único contrato.
5. **Rutas y límites:** se mantienen las rutas RAW 06/07/08 derivadas del contrato existente; 05 trimestral sigue excluida. No se altera el mapa de dominios, el routing ni la autorización de captura.

## Segunda pasada — deuda revisada

- No se retiraron exportaciones o funciones de runtime sin prueba de ausencia de consumidores.
- No se borraron compatibilidades legacy que siguen referenciadas.
- No se modificaron `MapaStaff`, colecciones CMS, módulos AEAT, jobs/cron ni widgets HTML.
- No se modificaron permisos, secretos, ACL, ni se crearon rutas en SharePoint.
- No se activaron `RAW_SOURCE_CAPTURE_MODE`, entrega Graph, escrituras fiscales, notificaciones ni publicación Live.

## Validación requerida

Los contratos offline y los workflows de PR deben pasar en el SHA exacto. La prueba estática no sustituye la ejecución local de PowerShell contra Microsoft Graph ni el read-back físico de SharePoint. La provisión permanece condicionada a autorización administrativa independiente.

## Conclusión

Se corrigieron dos defectos fail-closed demostrables y se eliminó duplicación de pruebas sin alterar el comportamiento de negocio. No se declara certificación Runtime ni se cambia el estado RELEASE NO-GO.
