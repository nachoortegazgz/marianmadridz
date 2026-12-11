# Hito 3 — protocolo seguro de pruebas para Wix Automations

**Fecha:** 2026-12-01  
**Issue:** #520  
**Estado:** protocolo confirmado por el propietario; inspección del historial/estadísticas aún pendiente.

## Hechos confirmados

- Las siete automatizaciones PREINSTALLED activas no disponen de pausa ni modo de prueba en seco.
- Sus acciones de correo/notificación pueden ejecutarse realmente.
- No se cambiará su configuración, no se intentará sortear `disableStatusChange=true` y no se provocarán triggers durante pruebas E2E ordinarias.

## Protocolo operativo obligatorio

1. **No provocar el evento activador.** Las pruebas de TPV, Bookings, CMS y webhooks deben evitar los eventos que disparen estas automatizaciones.
2. **Contacto QA exclusivo.** Si una prueba de tarjeta guardada, suscripción, confirmación de miembro o restablecimiento de contraseña resulta imprescindible, usar únicamente el contacto propio de QA expresamente autorizado por el propietario. No usar clientes reales. Los datos concretos del contacto no se incluyen en este documento ni en el repositorio para evitar difundir información personal en documentación versionada.
3. **Correos reales.** Tratar los emails como efectos externos reales, aunque el sitio esté en Draft o el resto de datos sean sintéticos.
4. **Canales internos.** Las notificaciones de Aria y los avisos de límite CMS se consideran dirigidos a colaboradores; no deben utilizarse como prueba de comunicaciones a clientes.
5. **Verificación posterior.** Después de cualquier prueba autorizada, consultar en Automations Builder las estadísticas y el historial de ejecuciones/errores disponibles. Esta consulta es read-only. No provocar nuevos eventos para crear entradas de historial.
6. **Registro.** Anotar fecha/hora, automatización, resultado observado y error (si lo hubiera), evitando copiar payloads, datos de clientes o contenido sensible de correos.

## Límites de aceptación

- La confirmación del protocolo no acredita que se haya ejecutado ninguna automatización.
- No se ha inspeccionado todavía el run log ni las estadísticas; no inventar conteos, ejecuciones o ausencia de errores.
- #520 permanece abierto hasta revisar el historial/estadísticas y documentar evidencia observable.
- No modificar las siete automatizaciones, no enviar correos a clientes reales y no realizar pruebas que provoquen sus triggers fuera del contacto QA autorizado.

## Impacto en E2E

Las suites offline y Runtime deben mantener neutralizados los triggers externos. La prueba de una función TPV/Bookings no debe depender de disparar confirmaciones de miembros, emails de suscripción, resets de contraseña o eventos de tarjeta guardada. Si una prueba específica exige uno de esos eventos, se planifica como prueba aislada con el contacto QA autorizado y se inspecciona después el historial.

**Clasificación:** protocolo operativo confirmado; configuración Wix sin cambios; historial/estadísticas no comprobados.
