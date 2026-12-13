# MapaStaff — placeholders y pendientes de configuración

**Estado:** preparación segura; no habilitado para uso fiscal/producción.  
**Última revisión:** 2026-12-13.  
**Fuente operativa:** colección Wix CMS `MapaStaff`. Este documento no contiene datos personales ni identificadores fiscales.

## Regla de datos

Hasta que la persona responsable aporte y valide los datos, no registrar NIF/NIE/VAT, razón social legal, direcciones, teléfonos, correos personales o fiscales, datos bancarios, ni parámetros reales de Veri*Factu/SIF. No inferirlos de perfiles, nombres visibles, correos existentes o datos de terceros.

Los campos pendientes se representan con marcadores inequívocos:
- `PENDIENTE_CONFIGURACION`: dato todavía no proporcionado.
- `PENDIENTE_VERIFICACION`: dato recibido, pero no contrastado.
- `PLACEHOLDER_NO_VERIFICADO`: valor temporal sin validez operativa.
- `PLACEHOLDER_NO_REAL`: campo descriptivo temporal; nunca dato fiscal.
- `PLACEHOLDER_SIN_CLASIFICAR`: registro cuya naturaleza/rol aún no está determinada.

No usar cadenas con apariencia de datos reales (por ejemplo, NIF con formato plausible, teléfonos, direcciones o emails inventados). No cambiar `identityStatus` a verificado por el mero hecho de completar campos.

## Estado de la colección observado

- 7 registros: 3 STAFF, 1 TERCERO, 1 GESTORIA y 2 sin `recordType`.
- No existe registro canónico `CONFIG_SISTEMA`.
- Los tres STAFF tienen los campos operativos requeridos y `schemaVersion=1`.
- El registro TERCERO tiene los campos fiscales requeridos según la validación vigente; no se reproducen aquí valores sensibles.
- GESTORIA está marcado como no verificado y no tiene identificador fiscal ni contacto fiscal cargados.
- El borrador de configuración fiscal permanece no operativo y sin `recordType=CONFIG_SISTEMA`.
- El registro de persona sin clasificar conserva su naturaleza pendiente; no se le asigna rol ni relación por inferencia.

## Pendientes de configuración

### P0 — Identidad fiscal y gestoría
- [ ] Recibir de la gestoría su razón social legal exacta.
- [ ] Recibir su NIF/VAT y verificarlo por fuente documental autorizada.
- [ ] Recibir email y canal de contacto fiscal oficiales.
- [ ] Confirmar tipo de entidad jurídica y régimen fiscal aplicable.
- [ ] Confirmar país fiscal y domicilio fiscal solo si son necesarios para el contrato.
- [ ] Validar el registro GESTORIA con `assertMapaStaffFiscalRecord` después de aportar los datos reales.
- [ ] Mantenerlo bloqueado para destinatario fiscal hasta superar validación.

### P0 — Configuración fiscal del titular
- [ ] Confirmar si debe existir un único registro canónico `CONFIG_SISTEMA` y su identificador estable.
- [ ] Aportar razón social y NIF reales del titular desde documentación autorizada.
- [ ] Confirmar tipo de identificador fiscal y país.
- [ ] Validar el registro con las reglas de `assertMapaStaffFiscalRecord`.
- [ ] No promover el borrador actual a configuración operativa sin completar y verificar el contrato.

### P1 — Veri*Factu / SIF
- [ ] Confirmar proveedor, producto y versión SIF realmente utilizados.
- [ ] Obtener documentación técnica y evidencias de certificación/declaración que correspondan.
- [ ] Determinar la fecha real de inicio y los parámetros de funcionamiento aplicables.
- [ ] Verificar los campos booleanos y fechas contra el esquema y la normativa vigente.
- [ ] Mantener `verifactuEnabled=false` y los escritores fiscales deshabilitados hasta superar las pruebas y aprobación.

### P1 — Registros sin clasificar
- [ ] Identificar al titular del registro pendiente sin inferir su rol.
- [ ] Determinar si corresponde a STAFF, TERCERO, GESTORIA u otra entidad admitida.
- [ ] Verificar la fuente y legitimidad de los datos antes de asignar `recordType`.
- [ ] No enlazar con Bookings, recursos o calendarios hasta confirmar la relación.

### P1 — Gobierno y protección de datos
- [ ] Definir quién aporta, valida y autoriza cada dato sensible.
- [ ] Registrar fuente, fecha y responsable de verificación sin copiar documentos sensibles a logs.
- [ ] Definir minimización, acceso, retención y procedimiento de rectificación/supresión.
- [ ] Separar datos de prueba de datos reales y evitar que placeholders se exporten como datos fiscales.
- [ ] Añadir controles de bloqueo en exportadores y procesos downstream para estados no verificados.

### P2 — Cierre de preparación
- [ ] Ejecutar pruebas de validación positivas con datos sintéticos claramente etiquetados.
- [ ] Ejecutar pruebas negativas para comprobar que placeholders no pasan validación fiscal.
- [ ] Verificar lectura posterior y trazabilidad sin exponer datos sensibles.
- [ ] Obtener conformidad de gestoría sobre formatos y documentos derivados.
- [ ] Revisar todos los estados antes de cualquier habilitación productiva.

## Criterios de salida

- [ ] Ningún placeholder se interpreta como dato real.
- [ ] Ningún registro fiscal se considera verificado sin evidencia.
- [ ] Existe un `CONFIG_SISTEMA` canónico validado, si el diseño confirma que es necesario.
- [ ] GESTORIA cumple el contrato fiscal y de contacto con datos reales verificados.
- [ ] Pruebas positivas y negativas superadas.
- [ ] Aprobación explícita antes de habilitar escritores o producción.

**Decisión vigente:** mantener modo seguro. La presencia de placeholders sirve para identificar trabajo pendiente, no para satisfacer validaciones fiscales ni habilitar integraciones.
