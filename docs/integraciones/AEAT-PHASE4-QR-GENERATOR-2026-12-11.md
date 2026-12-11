# AEAT — generador QR vectorial (alcance parcial)

**Fecha:** 2026-12-11  
**Rama:** `feat/aeat-phase4-qr-mainline`  
**Entorno permitido:** `TEST_EXTERNAL` exclusivamente.

## Implementación

- Genera SVG QR con la URL de cotejo AEAT ya construida; conserva el payload sin reconstruir ni modificar sus parámetros.
- Encoder QR con corrección M y zona silenciosa de cuatro módulos.
- Tamaño físico predeterminado de 35 mm, limitado a 30–40 mm.
- Rechaza entornos distintos de `TEST_EXTERNAL`, hosts/rutas no permitidos, HTTP, credenciales, puertos explícitos, fragmentos y URL vacía o excesiva.
- Dependencia Python fijada en `services/aeat_validator/requirements-qr.txt`; el workflow de validación instala esta dependencia junto con las del gateway y ejecuta la suite del validador.

## Límites no cubiertos

- El SVG no está integrado en la factura/PDF de Wix ni en el proceso de emisión.
- No se ha realizado decodificación óptica del SVG, prueba de lectura desde papel ni impresión física.
- No acredita cumplimiento completo del QR fiscal, aceptación AEAT, conformidad SIF ni GO fiscal.
- `PRODUCTION` continúa bloqueado; no se realizan llamadas AEAT ni efectos externos.

## Verificación

Las pruebas de contrato verifican estructura SVG, payload, dimensiones, entorno y rechazos de URL. El resultado de CI de esta rama debe consultarse antes de fusionar. Estas pruebas no sustituyen la prueba óptica ni Runtime.
