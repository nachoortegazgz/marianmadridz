# TPV en Wix Editor Classic: instalación y diagnóstico

## Qué se ha corregido en el widget

`#htmlTPV.txt` conserva la identidad visual premium (paleta, tipografía, paneles, botones, tickets y modales) y añade una capa responsive basada en el ancho real del iframe, con media queries de respaldo. Se han añadido ajustes para tabletas, móviles estrechos, orientación horizontal, áreas seguras de iOS, reducción de movimiento y controles táctiles.

Los errores de autorización se presentan con explicación operativa. Si el backend devuelve `FORBIDDEN`, el widget deja de repetir automáticamente las consultas protegidas y mantiene deshabilitados los cobros y operaciones de caja.

## Instalación correcta en Wix Editor Classic

Este archivo no es un sitio autónomo: es la vista HTML de un **HTML Component Velo** y necesita el controlador de página que intercambia mensajes con ella.

1. Abre la página TPV en Wix Editor Classic con Velo habilitado.
2. Usa el elemento nativo **HTML iframe / HTML Component** (no un bloque de texto, ni un iframe manual anidado, ni la opción de incrustar una URL externa).
3. Asigna al elemento el ID exacto `htmlTPV`.
4. En los ajustes del elemento, selecciona el modo de código HTML y pega el documento completo de `#htmlTPV.txt`.
5. Conserva el código de página `src/pages/TPV.yl5th.js`, que llama a `initializeTpvPage($w("#htmlTPV"))`. Sin este controlador el handshake `MM_READY/MM_CONTEXT` no puede completarse y el widget no puede ejecutar operaciones.
6. Comprueba que la página TPV tenga la visibilidad nativa prevista para los miembros/roles autorizados. No sustituyas los guards backend por una visibilidad de página.
7. Ajusta el tamaño del elemento HTML en el Editor de escritorio y vuelve a comprobarlo en el Editor móvil: Wix mantiene dimensiones del iframe exterior independientes del CSS interior. Como punto de partida, usa ancho completo del contenedor y una altura suficiente para la sesión TPV; el contenido interior ya reorganiza columnas y controles según el ancho disponible.

No envuelvas `#htmlTPV.txt` en otro `<iframe>` ni lo pegues en el modo “Website address”. El protocolo actual espera que el padre sea el HTML Component Wix conectado al controlador Velo.

## Qué significa FORBIDDEN

El código backend actual aplica dos controles distintos:

- Wix debe reconocer una sesión válida de miembro/usuario para los WebMethods protegidos.
- `requireTpvStaffCollaboratorAccess` exige que la cuenta actual coincida por `memberId` y `contactId` con un perfil conectado de Wix Bookings Staff, y que ese perfil tenga rol canónico `ADMIN`, `GESTION` o `ESTILISTA`.

Por tanto, `FORBIDDEN` puede indicar que la sesión está autenticada, pero la cuenta no está vinculada al perfil Bookings Staff autorizado. `UNAUTHORIZED` indica que no se ha resuelto una identidad de miembro válida. La corrección es revisar el acceso nativo de la página y la vinculación de la cuenta en Wix Bookings > Personal; **no** eliminar el guard ni conceder permisos `Anyone`.

El widget muestra el código y el `traceId` disponibles, y no reintenta en bucle las lecturas rechazadas por autorización.

## Distinguir el error del editor del error de la aplicación

- Si se ve la cabecera “Marian Madrid”, los paneles y el aviso “ACCESO NO AUTORIZADO”, el documento HTML se ha renderizado; el rechazo procede del límite de autorización Wix/backend y debe revisarse con el código y `traceId`.
- Si el iframe muestra únicamente una página negra o el texto literal “Forbidden” sin la cabecera ni ningún elemento del TPV, esa respuesta no procede de los mensajes de error del documento actual. Hay que comprobar si Wix está mostrando un rechazo de su propio elemento de incrustación, el modo de inserción elegido o el contexto del Editor. El documento actual no hace solicitudes `fetch` ni carga scripts externos.
- Compara Editor, Vista previa y sitio publicado. Wix documenta que el HTML Component corre en un iframe sandbox y que el elemento exterior no se redimensiona automáticamente al contenido.

## Límites y seguridad

- El widget mantiene el bridge con nonce criptográfico, `bridgeId`, comprobación del origen y el transporte Wix `onMessage/postMessage`; no se usa `targetOrigin="*"`.
- El transporte TPV v3 usa `Permissions.Anyone` únicamente para admitir `USER`/`MEMBER`; `resolveTpvContext`/`requireTpvStaffCollaboratorAccess` validan la asociación Bookings Staff en backend. Cierre Z y migraciones mantienen guard de dirección. Este ajuste no cambia permisos de escritura ni reglas fiscales.
- La capa responsive adapta el contenido al viewport del iframe; no puede cambiar por sí sola el ancho/alto del elemento exterior que el Editor Classic almacena para escritorio y móvil.
- Este cambio en Git no sincroniza el Editor Wix ni publica el Runtime. La validación final requiere probar el HTML Component en Preview y en el sitio publicado con una cuenta Staff vinculada y autorizada.
