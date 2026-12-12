> **ROADMAP HISTÓRICA — no usar como checklist operativa vigente.** Esta hoja de ruta conserva prompts y secuencias de una fase anterior. La doble pasada de limpieza de código/documentación se tramita en [PR #1039](https://github.com/nachoortegazgz/marianmadridz/pull/1039). Para el estado real y tareas activas consultar [STATE-NOW](../../STATE-NOW.md), [DEPLOYMENT-PENDING-CHECKLIST](../../DEPLOYMENT-PENDING-CHECKLIST.md) y [TPV-AUDIT-IMPLEMENTATION-BACKLOG](../../TPV-AUDIT-IMPLEMENTATION-BACKLOG.md).

Esta es la hoja de ruta que seguiría un desarrollador profesional que recibe hoy este proyecto en estado **NO-GO comercial**, diseñada para que tú (sin ser programador experto y apoyándote en IAs) puedas llevarlo a **MVP 100 % funcional, fiable y legal (AEAT/VeriFactu + Wix SDK v2)** en el menor tiempo posible y sin romper lo que ya funciona.

---

## Reglas de oro antes de tocar una sola línea (para trabajar con IA sin destrozar el proyecto)

1. **Una tarea pequeña por conversación/prompt:** nunca le pidas a una IA *"arregla todo el TPV"* o *"optimiza el backend"*. Pídele cambios concretos archivo por archivo (por ejemplo: *"revisa solo `cajas.web.js` y `ZONA MARIAN.gn7mx.js`"*).
2. **Siempre copia el error completo y el archivo real:** las IAs inventan nombres de colecciones o funciones cuando no ven el archivo entero. Dales siempre como única referencia `ESQUEMA_CMS.md`, `PROJECT-DIRECTIVES.md` y el archivo exacto de `src/`.
3. **Prohibido desactivar tests o usar trucos para que "salga verde":** si un test falla, se corrige el código o el contrato real, nunca el test ni añadiendo `// @ts-ignore` o saltando validaciones.
4. **Regla crítica de Wix:** hacer `git push` a GitHub **NO** actualiza tu web real `marianmadrid.es`. Los cambios solo viven en producción cuando publicas desde **Wix CLI / Editor Wix**, y los widgets `#html*.txt` se actualizan manualmente dentro del Editor Wix.

---

## FASE 0 · Foto inicial y línea base segura (30–60 min)

**Objetivo:** Saber exactamente en qué punto parte tu código local frente a GitHub antes de cambiar nada.

* **Qué hacer:**
  1. Asegúrate de tener el repositorio limpio en la rama `main` y crea una rama nueva de trabajo para el MVP (por ejemplo `mvp/release-prep`).
  2. Ejecuta en la terminal el chequeo completo actual sin modificar nada.
* **Herramientas útiles:**
  * **VS Code** + terminal integrada.
  * **Git** (`git status`, `git checkout -b mvp/release-prep`).
  * Scripts oficiales del proyecto en `package.json`:
    * `npm run lint`
    * `npm run test:layer1`
    * `npm run test:layer2`
    * `npm run verify:wix-ecom-cart-v2`
    * `npm run verify:wix-ecom-order-transactions`
    * `npm run verify:wix-tpv-native-sdk`
* **Consejos:** Guarda en un archivo de texto o captura el resultado de esta primera ejecución; es tu "punto cero". Si algo empieza a fallar después, sabrás exactamente qué cambio lo rompió.
* **Errores frecuentes:**
  * Empezar a editar directamente sobre `main` sin rama de respaldo.
  * Confiar en que *"como los tests offline pasan, la web ya funciona"*: estos tests **no** se conectan a tu Wix real ni a SharePoint.

---

## FASE 1 · Saneamiento mínimo obligatorio del código (solo lo que bloquea el MVP)

**Objetivo:** Eliminar duplicidades peligrosas, proteger datos fiscales y dejar código mínimo y compatible con Wix SDK v2 (sin perder semanas en estética interna no bloqueante).

### Paso 1.1 · Unificar la lógica de Caja y Cierre Z (`cajas.web.js` ↔ `src/backend/tpv/`)
* **Por qué es obligatorio:** Ahora mismo `ZONA MARIAN.gn7mx.js` (y `#htmlAdmin.txt`) llaman a `cajas.web.js`, mientras el TPV llama a `tpvCaja.web.js` y `tpvCierres.web.js`. Tener dos códigos distintos tocando `CajaActual`, `MovimientosCaja` y `CierresDiariosZ` es fuente segura de descuadres de caja.
* **Qué pedirle a la IA:** *"Haz que las funciones de `src/backend/cajas.web.js` deleguen exactamente en la misma lógica core de `src/backend/tpv/` (`tpvCajaReconciliationCore.js` y `tpvCierresCore.js`) manteniendo compatibilidad con `ZONA MARIAN.gn7mx.js` — o migra `ZONA MARIAN.gn7mx.js` a `tpvCaja.web.js`/`tpvCierres.web.js`."*
* **Errores frecuentes:** Borrar `cajas.web.js` directamente sin revisar `ZONA MARIAN.gn7mx.js` (romperías el panel de administración).

### Paso 1.2 · Dejar una sola fuente de verdad para catálogo y precios (Wix Apps nativas)
* **Por qué es obligatorio:** `Wix Bookings V2` (`@wix/bookings`) y `Wix Stores` (`@wix/stores`) son las autoridades oficiales de servicios, horarios y productos. Si el TPV lee precios de una tabla paralela (`ServiciosCatalogo`) que no está sincronizada al céntimo, cobrarás precios distintos en tienda y en la web.
* **Qué pedirle a la IA:** *"Audita `tpvCatalogo.web.js`, `tpvNativeDirectory.js` y `reservas.web.js` para que precios, servicios y productos salgan de `@wix/bookings` y `@wix/stores`, dejando `ServiciosCatalogo` solo para metadatos operativos que Wix no tenga (si aún hacen falta)."*
* **Errores frecuentes:** Intentar recrear en CMS propio un sistema paralelo de precios, stock o disponibilidad que Wix Bookings/Stores ya resuelven nativamente.

### Paso 1.3 · Blindar *append-only* en `MovimientosCaja` y `TransaccionesTPV`
* **Por qué es obligatorio (AEAT / VeriFactu RD 1007/2023):** `src/backend/data.js` ya bloquea editar o borrar en `LibroContableOnline`, `LibroContableTPV` y `CierresDiariosZ`, pero `MovimientosCaja` y `TransaccionesTPV` aún no tienen esos hooks de bloqueo en `data.js`.
* **Qué pedirle a la IA:** *"Añade en `src/backend/data.js` hooks `beforeUpdate` y `beforeRemove` para `MovimientosCaja` y `TransaccionesTPV` que impidan borrar o alterar registros cerrados/confirmados, siguiendo el mismo patrón que `LibroContableTPV`."*
* **Errores frecuentes:** Bloquear por error actualizaciones internas válidas si algún flujo legítimo actualiza un estado temporal en `TransaccionesTPV`; comprueba primero qué campos se escriben en `tpvVentas.web.js` y `tpvRefunds.web.js` y pasa `npm run test:layer1` y `layer2` tras el cambio.

### Paso 1.4 · Verificar fronteras ESLint y cero APIs deprecated
* **Por qué es obligatorio:** En `.eslintrc.json` está apagada la regla `@wix/cli/no-invalid-backend-import: "off"`. Eso oculta si algún archivo público (`src/public/`) está importando archivos de backend de forma no permitida en Wix.
* **Qué pedirle a la IA:** *"Cambia `@wix/cli/no-invalid-backend-import` a `"error"` en `.eslintrc.json`, ejecuta `npm run lint` y corrige cualquier importación inválida moviendo la llamada a `.js` de página o usando `.web.js` con permisos explícitos (`Permissions.Admin` / `Permissions.SiteMember`). Verifica también que no quede ningún `wix-users`, `wix-bookings-backend` o `wix-stores-backend`."*
* **Herramientas útiles:** `npm run lint` (`@wix/eslint-plugin-cli`), buscador global de VS Code (`Ctrl+Shift+F` buscando `wix-users`, `-backend`).
* **Errores frecuentes:** Poner `Permissions.Anyone` en métodos `.web.js` de TPV o Caja para "quitar errores de permisos". Es un agujero de seguridad grave; el TPV debe validar siempre rol staff/admin en servidor.

### Paso 1.5 · Retirar páginas duplicadas del Editor Wix
* **Qué hacer:** En `src/pages/` existen duplicados (`Calendario de reservas 2`, `Pagina de servicio 2`, `Notifications` junto a `Notificaciones`, más `MUY PRONTO` y `Fullscreen Page`). Entra en el **Editor Wix**, comprueba qué páginas están enlazadas en tu menú/flujo real y oculta/despublica las duplicadas para que ningún cliente ni buscador caiga en una página vieja.
* **Errores frecuentes:** Borrar la página del sitio sin verificar antes a cuál apunta el botón "Reservar" o el código de `Página de servicio.af54v.js`.

> **Puerta de salida de Fase 1:** No pases a la Fase 2 hasta que `npm run lint`, `npm run test:layer1`, `npm run test:layer2` y los `verify:*` estén **100 % en verde**.

---

## FASE 2 · Preparación del entorno vivo en Wix (Dashboard + Editor)

**Objetivo:** Hacer que el sitio real en Wix tenga exactamente las colecciones, claves secretas, datos fiscales y widgets que el código espera.

### Paso 2.1 · Verificar 1 a 1 el CMS vivo contra `ESQUEMA_CMS.md`
* **Herramienta:** **Wix Dashboard → CMS (Colecciones)**.
* **Qué hacer:** Comprueba una por una todas las colecciones críticas (`ControlOperativo`, `CitasF2`, `CajaActual`, `MovimientosCaja`, `TransaccionesTPV`, `CierresDiariosZ`, `LibroContableOnline`, `LibroContableTPV`, `IntegrationOutbox`, `FiscalSystemConfig`, `WebhookEventClaims`, `RateLimitState`, `AuditLog`). Verifica:
  1. El **ID de colección** y los **Field Keys** (¡cuidado! el *Field Name* visual puede llevar mayúsculas/espacios, pero el código usa el *Field Key* exacto).
  2. El **tipo de dato** (Texto, Número, Booleano, Fecha/Hora, Objeto).
  3. **Permisos:** ninguna colección financiera o de configuración debe permitir escritura pública (`Anyone`).
* **Errores frecuentes:** Crear un campo llamado `Total Importe` cuyo *Field Key* automático en Wix quedó como `totalImporte1` o `title` en lugar del nombre exacto esperado por el código.

### Paso 2.2 · Cargar los secretos reales en Wix Secrets Manager
* **Herramienta:** **Wix Dashboard → Developer Tools → Secrets Manager** (`@wix/secrets`).
* **Qué hacer:** Revisa en `mmSecrets.js` / `secretAccess.js` / `sharePointGraph.js` los nombres exactos de secretos que pide el backend (credenciales Microsoft Entra/Graph: Tenant ID, Client ID, Client Secret, Site/Drive ID de SharePoint, y tokens internos) y créalos uno a uno en Secrets Manager.
* **Errores frecuentes:**
  * Pegar contraseñas o tokens dentro de archivos `.js` o `#html*.txt` ("solo para probar") → riesgo grave de seguridad y bloqueado por `secret-scan.yml`.
  * Escribir el nombre del secreto con un espacio o mayúscula distinta.

### Paso 2.3 · Configurar datos fiscales reales AEAT (`FiscalSystemConfig`)
* **Herramienta:** Ejecución controlada de `seedFiscalSystemConfig.web.js` (o verificación directa en la colección `FiscalSystemConfig` en Wix CMS).
* **Qué hacer:** Introducir el NIF real de Marian Madrid, razón social, domicilio fiscal, series separadas (`LibroContableOnline` vs. `LibroContableTPV`), y la configuración del entorno VeriFactu (`aeatQr.js`).
* **Errores frecuentes:** Dejar datos de prueba/sandbox o usar la misma serie numérica para ventas online y ventas de TPV.

### Paso 2.4 · Sincronizar los HTMLComponents y activar Crons
* **Herramienta:** **Editor Wix**.
* **Qué hacer:**
  1. Copia el contenido exacto de `#htmlTPV.txt`, `#htmlAdmin.txt`, `#htmlWidgetCustomService.txt`, `#html1.txt` y `#html2.txt` desde tu rama `main` dentro de cada elemento HTML (`iframe`) correspondiente en el Editor Wix.
  2. Comprueba que `src/backend/jobs.config` y `src/backend/crons.js` están sincronizados para que Wix ejecute automáticamente la conciliación de citas y el envío pendiente de `IntegrationOutbox` a SharePoint.
* **Errores frecuentes:** Actualizar el archivo `.web.js` pero olvidar pegar la nueva versión de `#htmlTPV.txt` en el Editor Wix; entonces el widget antiguo y el backend nuevo dejan de entenderse en el `postMessage`.

---

## FASE 3 · Publicación y 5 pruebas de fuego en vivo (Puerta GO / NO-GO)

**Objetivo:** Demostrar con hechos reales (no con simulaciones) que todo funciona de extremo a extremo.

### Paso 3.1 · Publicar y pasar el Smoke Público `read-only`
* **Herramienta:** Botón **Publicar** en Editor Wix (o `npx wix publish`) + terminal ejecutando `node scripts/wix-runtime-site-smoke.mjs` + **Wix Site Monitoring (Logs)** + **DevTools del navegador (F12 → Consola y Red)**.
* **Criterio de éxito:** La web carga limpia (`200 OK`), sin errores rojos en consola ni errores `5xx` en backend.

### Paso 3.2 · Prueba E2E de Reserva Online real (cliente normal)
* **Qué hacer:** Desde una ventana en incógnito en `https://www.marianmadrid.es`, entra como cliente, elige un servicio, pasa por `Cart V2` y completa el pago del depósito de 20 € (o pedido de prueba controlado).
* **Qué comprobar en Wix Dashboard → CMS + Bookings:**
  1. La reserva aparece en **Wix Bookings**.
  2. El pedido y el pago aparecen en **Wix eCom Orders / Payments**.
  3. Se creó 1 único registro correlacionado en `ControlOperativo` y `CitasF2`.
  4. Se creó 1 único asiento encadenado en `LibroContableOnline` con `hash`, `prevHash` y datos de QR.
* **Errores frecuentes:** Repetir la prueba con doble clic o refrescar en la página de confirmación y detectar si se duplicó el asiento (si ocurre, revisar `webhookEventClaims.js` en `events.js`).

### Paso 3.3 · Prueba E2E autenticada del TPV en tienda
* **Herramienta:** `scripts/wix-published-site-tpv-e2e.mjs` (o prueba manual guiada con tu usuario Staff/Admin en la página `TPV` publicada) + **Wix Site Monitoring (Logs)**.
* **Circuito obligatorio completo:**
  1. Abrir caja (`CajaActual` abierta con fondo inicial en `MovimientosCaja`).
  2. Añadir entrada/salida manual de efectivo y comprobar saldo.
  3. Cobrar 1 servicio de catálogo + 1 producto de tienda en **efectivo** y otro en **tarjeta / mixto**.
  4. Cobrar una cita existente creada previamente en agenda.
  5. Hacer **1 devolución/anulación** vinculada a un ticket anterior (verificando asiento rectificativo, nunca borrado).
  6. Ejecutar **Cierre Z** del día (`CierresDiariosZ`).
* **Criterio de éxito:** El efectivo esperado del cierre Z cuadra al céntimo con el fondo inicial + cobros en efectivo − salidas/devoluciones en efectivo.

### Paso 3.4 · Verificación Normativa AEAT / VeriFactu (sobre los tickets reales generados)
* **Herramienta:** **Wix CMS** (`LibroContableOnline`, `LibroContableTPV`, `CierresDiariosZ`) + **cámara del móvil / lector QR**.
* **Qué comprobar:**
  1. Toma 2 asientos consecutivos del mismo libro: verifica que el campo `prevHash` del segundo coincide exactamente con el `hash` del primero (cadena SHA-256 íntegra).
  2. Escanea con el móvil el **QR VeriFactu** impreso/mostrado en pantalla: debe abrir la URL oficial de cotejo AEAT con tu `nif`, `numserie`, `fecha` e `importe` exactos.
  3. Intenta manualmente desde CMS/código verificar que `LibroContableOnline`, `LibroContableTPV` y `CierresDiariosZ` rechazan cualquier edición o borrado.

### Paso 3.5 · Verificación real de SharePoint (Capa 3 para gestoría)
* **Herramienta:** **Microsoft SharePoint Online** (biblioteca documental de gestoría) + **Wix CMS (`IntegrationOutbox`)** + **Wix Logs**.
* **Qué hacer:**
  1. Fuerza o espera al cron de `IntegrationOutbox` (`exportService.web.js` / `crons.js`) tras generar el cierre Z.
  2. Abre SharePoint en el navegador y confirma que el paquete/fichero contable se ha **escrito realmente** y puedes **abrirlo y leerlo** (*write + read-back*).
  3. Prueba de resiliencia: si temporalmente falla un permiso o la red hacia SharePoint, verifica que **el TPV sigue cobrando en tienda sin bloquearse** y que la tarea queda pendiente en `IntegrationOutbox` para reintentarse después.

---

## FASE 4 · Puesta a punto física y arranque comercial limpio

1. **Aislamiento y limpieza previa al primer cliente real:**
   * Verifica que todos los registros generados durante tus pruebas en `LibroContableOnline`, `LibroContableTPV`, `CajaActual` y `CierresDiariosZ` están marcados como prueba (`isSimulated` / `qaRecordMarker`) o aislados antes de emitir el primer ticket fiscal real de producción (nunca mezclar tickets de prueba en la serie oficial AEAT).
2. **Prueba de hardware en el salón de Marian Madrid:**
   * Conecta el ordenador/tablet del mostrador, imprime un ticket real en la **impresora térmica** comprobando que el **QR VeriFactu** sale nítido y legible con el móvil, y verifica la apertura automática del **cajón portamonedas** (y lector de códigos de barras si se utiliza).

---

## FASE 5 · Qué dejar explícitamente para DESPUÉS del MVP (no te retrases con esto ahora)

Para salir cuanto antes con seguridad, **no** inviertas tiempo antes del lanzamiento en:
* Unificar helpers internos entre `validation.js` y `tpvValidation.js` (mientras ambos pasen los tests).
* Limpiar métodos internos poco usados en `tpvUtils.web.js` si no exponen fallos de seguridad.
* Optimizaciones estéticas o de velocidad fina del `#htmlTPV.txt` si ya responde fluido en el equipo del salón.

---

### Resumen ejecutivo de tu camino más corto al MVP
`Rama limpia + Tests offline en verde (Fase 0)` → `Unificar Caja + Catálogo nativo + Hooks append-only + ESLint (Fase 1)` → `CMS + Secretos + Datos AEAT + Pegar #html*.txt (Fase 2)` → `Publicar + Smoke + Reserva 20€ + TPV hasta Cierre Z + Escanear QR + Leer archivo en SharePoint (Fase 3)` → `Cero datos QA + Impresora/Cajón en tienda (Fase 4)` = **GO Comercial MVP**.


Aquí tienes la lista ordenada y lista para copiar/pegar de prompts técnicos para ejecutar el planning con un modelo de IA de forma determinista y sin romper lo que ya funciona.

> **Cómo usarlos:** abre una conversación limpia por cada prompt (o bloque corto), adjunta/referencia solo los archivos indicados y **no avances al siguiente** hasta que los comandos de verificación pasen en verde.

---

### Prompt 0 · Contexto maestro obligatorio *(pégalo al inicio de cada chat nuevo con la IA)*
```text
Actúa como desarrollador senior experto en Wix Editor Clásico, Velo y Wix JavaScript SDK v2.
Reglas estrictas (SSOT):
1. Usa exclusivamente APIs vigentes (@wix/bookings, @wix/stores, @wix/ecom, @wix/crm, @wix/members, @wix/data, @wix/secrets, @wix/essentials, wix-data, wix-web-module). Prohibido usar APIs deprecated (wix-users, *-backend legacy).
2. No inventes nombres de colecciones, field keys ni funciones: consulta siempre ESQUEMA_CMS.md y el código real de src/.
3. Código mínimo en backend: delega en Wix Apps nativas todo lo que ya cubran nativamente.
4. Integridad AEAT/VeriFactu (RD 1007/2023 y Orden HAC/1177/2024): nunca borrar ni mutar registros fiscales/contables (append-only).
5. Prohibido falsear tests, añadir skips o usar mocks que oculten lógica real.
6. Propón cambios mínimos, atómicos y verificables. Si te falta un archivo para estar 100 % seguro, pídemelo antes de editar.
```

---

### FASE 0 · Foto inicial y línea base

#### Prompt 1 · Diagnóstico inicial sin cambios
```text
No modifiques ningún archivo todavía.
Revisa package.json y analiza los resultados que te pego de ejecutar:
- npm run lint
- npm run test:layer1
- npm run test:layer2
- npm run verify:wix-ecom-cart-v2
- npm run verify:wix-ecom-order-transactions
- npm run verify:wix-tpv-native-sdk

Devuelve únicamente:
1. Estado exacto de cada comando (OK / FAIL).
2. Lista de errores reales con archivo y línea exacta, separados por prioridad (bloqueante MVP vs. no bloqueante).
[PEGAR AQUÍ LA SALIDA COMPLETA DE LA TERMINAL]
```

---

### FASE 1 · Saneamiento mínimo obligatorio (pre-publicación)

#### Prompt 2 · Unificar Caja y Cierre Z (`cajas.web.js` ↔ `src/backend/tpv/`)
```text
Lee estos archivos exactos:
- src/backend/cajas.web.js
- src/backend/tpv/tpvCaja.web.js
- src/backend/tpv/tpvCierres.web.js
- src/backend/tpv/tpvCajaReconciliationCore.js
- src/backend/tpv/tpvCierresCore.js
- src/pages/ZONA MARIAN.gn7mx.js
- #htmlAdmin.txt

Objetivo: eliminar la lógica duplicada de CajaActual, MovimientosCaja y CierresDiariosZ manteniendo 100 % operativo el panel de ZONA MARIAN.
Elige la opción de menor riesgo y código mínimo:
- Opción A: que cajas.web.js delegue íntegramente en los cores/servicios de src/backend/tpv/ conservando los contratos que espera ZONA MARIAN.gn7mx.js.
- Opción B: migrar ZONA MARIAN.gn7mx.js a tpvCaja.web.js / tpvCierres.web.js si no rompe tests ni permisos.

Aplica el cambio mínimo, actualiza solo los tests afectados si cambia la firma y dime qué comandos ejecutar para verificar.
```

#### Prompt 3 · Única fuente de verdad para catálogo y precios (Wix Apps nativas)
```text
Lee:
- src/backend/tpv/tpvCatalogo.web.js
- src/backend/tpv/tpvNativeDirectory.js
- src/backend/reservas.web.js
- src/backend/citasManager.web.js
- ESQUEMA_CMS.md (sección ServiciosCatalogo)

Audita dónde se están leyendo servicios, productos y precios desde ServiciosCatalogo en lugar de @wix/bookings y @wix/stores.
Refactoriza lo mínimo imprescindible para que catálogo, duración y precios oficiales tengan como única fuente de verdad las Wix Apps nativas (@wix/bookings y @wix/stores), evitando divergencias entre web y TPV.
Verifica que no se rompa la paginación (>50 ítems) ni la resolución de precios en servidor.
```

#### Prompt 4 · Blindaje *append-only* en `MovimientosCaja` y `TransaccionesTPV`
```text
Lee:
- src/backend/data.js
- src/backend/tpv/tpvVentas.web.js
- src/backend/tpv/tpvMovimientos.web.js
- src/backend/tpv/tpvRefunds.web.js
- src/backend/tests/data.hooks.test.mjs

Comprueba todas las escrituras legítimas sobre MovimientosCaja y TransaccionesTPV (si solo insertan o si algún flujo actualiza un estado permitido).
Añade en src/backend/data.js hooks beforeUpdate y beforeRemove para MovimientosCaja y TransaccionesTPV que impidan borrados y alteraciones destructivas (mismo criterio append-only que LibroContableTPV), sin romper ningún flujo válido de cobro/devolución.
Añade o ajusta el test unitario en src/backend/tests/data.hooks.test.mjs y dime qué ejecutar.
```

#### Prompt 5 · Frontera ESLint, permisos `.web.js` y cero APIs deprecated
```text
Lee:
- .eslintrc.json
- src/public/tpvPageController.js
- src/public/widgetBridge.js
- src/public/mmUtils.js
- src/pages/TPV.yl5th.js

Tareas atómicas:
1. Activa "@wix/cli/no-invalid-backend-import": "error" en .eslintrc.json.
2. Analiza cualquier error de lint derivado y corrige la frontera moviendo imports de backend solo a páginas o .web.js autorizados.
3. Revisa todos los exports webMethod en src/backend/ y src/backend/tpv/ para verificar que ninguno tenga Permissions.Anyone si opera datos sensibles o de TPV/Caja.
4. Busca en todo src/ y #html*.txt cualquier resto de API deprecated (wix-users, *-backend legacy) y sustitúyelo por SDK v2/Velo vigente.
```

#### Prompt 6 · Reconciliación de páginas Wix — resultado verificado 2026-12-12

**Contexto del sitio (lectura Wix):** Editor clásico, Velo habilitado, estado global Draft. Wix Bookings, Members Area, Gift Cards, Stores V3 y otras apps están instaladas. No se modificaron páginas ni configuración de Wix.

**Inventarios read-only consultados:**
- Ricos Static Pages: 9 IDs — `b3z7b`, `d4fc7`, `cjg9`, `ly4ej`, `s7ap5`, `vd6cx`, `twv9b`, `yl5th`, `gn7mx`.
- SEO `STATIC_PAGE`: 12 IDs — los nueve anteriores más `is9jt`, `sodym` y `zhpcj`.
- Ricos Dynamic Pages: 2 IDs — `q39h6` (Calendario de reservas 2) y `xnfr4` (Pagina de servicio 2).

**Decisiones de limpieza:**
1. `Calendario de reservas 2.q39h6.js` y `Pagina de servicio 2.xnfr4.js` son las páginas dinámicas actuales y están referenciadas por HTML/tests; conservar.
2. `Calendario de reservas.zfv13.js`, `Página de servicio.af54v.js` y `Formulario de reserva.yfzoa.js` son superficies nativas de Wix Bookings documentadas en la auditoría QA; la ausencia en Ricos no demuestra que estén huérfanas. Conservar.
3. `MUY PRONTO.ly4ej.js` sí aparece en los inventarios estático y SEO; se corrige su comentario de “huérfano” a “presente en Wix”.
4. `Fidelización.is9jt.js`, `TARJETAS REGALO.sodym.js` y `Página de agradecimiento.zhpcj.js` aparecen en el inventario SEO estático; conservar.
5. `Fullscreen Page.p92dv.js` no aparece en los inventarios estático, dinámico ni SEO; no tiene referencias en código/HTML y solo contenía un comentario de plantilla huérfana. Se retira únicamente ese stub del repositorio.
6. `Notifications.l8son.js` y `Notificaciones.iy7gn.js` se conservan: Ricos no enumera todas las páginas gestionadas por apps y Members Area está instalado. No se presume que sean huérfanas.

**Alcance:** se elimina un único archivo de código vacío del repositorio. No se despublica, elimina ni modifica ninguna página del sitio Wix.
---

### FASE 2 · Preparación del entorno vivo en Wix *(pasos manuales guiados por la IA)*

#### Prompt 7 · Checklist exacta de CMS, Secretos y Config Fiscal desde tu código
```text
Lee:
- ESQUEMA_CMS.md
- src/backend/mmSecrets.js
- src/backend/secretAccess.js
- src/backend/exports/sharePointGraph.js
- src/backend/migrations/seedFiscalSystemConfig.web.js

Sin inventar nada, extrae en 3 tablas cortas para que yo lo verifique manualmente en Wix Dashboard:
1. Colecciones CMS obligatorias: nombre exacto de colección, field keys exactos, tipo de dato y permisos recomendados.
2. Secretos obligatorios en Wix Secrets Manager (@wix/secrets): nombre exacto de cada key y para qué sirve.
3. Campos exactos que debo configurar/comprobar en FiscalSystemConfig (NIF, razón social, series Online vs. TPV, entorno AEAT/VeriFactu).
```

#### Prompt 8 · Verificación previa de HTMLComponents y Crons antes de publicar
```text
Lee:
- src/backend/jobs.config
- src/backend/crons.js
- src/pages/TPV.yl5th.js
- src/pages/ZONA MARIAN.gn7mx.js
- #htmlTPV.txt
- #htmlAdmin.txt

Verifica únicamente:
1. Que cada job de jobs.config apunta a una función exportada real en crons.js con nombre exacto.
2. Que los tipos de mensaje (action/type) de postMessage en #htmlTPV.txt y #htmlAdmin.txt coinciden exactamente con los listeners de TPV.yl5th.js, tpvPageController.js y ZONA MARIAN.gn7mx.js.
Dame solo la lista de desajustes (si los hay) antes de copiar los #html*.txt al Editor Wix.
```

---

### FASE 3 y FASE 4 · Depuración rápida durante las pruebas en vivo

#### Prompt 9 · Diagnóstico rápido ante fallo en Smoke, Reserva 20 € o TPV en vivo
```text
Estoy ejecutando la prueba en vivo en el sitio Wix publicado y ha fallado este paso:
[INDICAR: Smoke / Reserva online 20 € / TPV apertura-venta-devolución-cierre Z]

Datos reales capturados:
- Mensaje de error / log de Wix Site Monitoring: [PEGAR AQUÍ]
- Error de consola/red del navegador (F12): [PEGAR AQUÍ]
- Registro creado (o no creado) en CMS: [INDICAR COLECCIÓN Y CAMPOS]

Lee los archivos de src/ implicados en ese flujo, identifica la causa raíz exacta (sin suposiciones) y dame el parche mínimo + qué colección/configuración revisar en Wix.
```

#### Prompt 10 · Auditoría de fallo AEAT/QR o SharePoint Capa 3 en vivo
```text
Lee:
- src/backend/aeatHash.js
- src/backend/aeatQr.js
- src/backend/exports/sharePointGraph.js
- src/backend/exports/exportService.web.js

Ha fallado en vivo la verificación de [QR VeriFactu / cadena SHA-256 / exportación SharePoint IntegrationOutbox].
Salida real observada (URL del QR escaneado, campos del registro en LibroContable* o error de IntegrationOutbox / Wix Logs):
[PEGAR AQUÍ]

Diagnóstico exacto de causa raíz (código vs. secreto vs. dato en FiscalSystemConfig vs. permiso Microsoft Graph) y corrección mínima aplicable.
```

---

### FASE 5 · Post-MVP *(ejecutar SOLO cuando el MVP ya esté en producción)*

#### Prompt 11 · Limpieza no bloqueante post-lanzamiento
```text
El MVP ya está en producción. Realiza únicamente limpieza de deuda no bloqueante sin alterar contratos públicos ni comportamiento fiscal:
1. Lee src/backend/validation.js y src/backend/tpv/tpvValidation.js y reutiliza los validadores base compartidos.
2. Lee src/backend/tpv/tpvUtils.web.js y src/public/ / src/pages/ para identificar métodos webMethod sin consumidores activos y proponer su retirada segura.
Asegura que npm run lint, test:layer1 y test:layer2 siguen 100 % en verde tras el refactor.
```




## Pasada 1 completada · Auditoría de estado, bugs, nativo vs. custom y deuda (Lote 1 al 07-12-2026)

> **Criterio de rigor:** esta **Pasada 1** sintetiza exclusivamente los 12 documentos reales del Lote 1 (`bugstpv.md`, actas del 01-12 al 07-12-2026, `ESQUEMA_CMS.md` y auditorías de minimización/nativo/deuda). La **Pasada 2** (verificación directa línea a línea en `src/` y `#html*.txt` para confirmar sin falsos positivos qué sigue vivo en código) requiere el **Lote 2** listado al final.

---

### 1. Hallazgos consolidados de Pasada 1

#### A. Bugs críticos y bloqueadores reales de salida (corte 04-12 a 07-12-2026)
* **Brecha total código GitHub vs. sitio Wix publicado (`NO-GO` comercial):** el proyecto sigue sin estar publicado ni validado en runtime autenticado sobre `marianmadrid.es` [1.3], [1.4], [1.5].
* **Inconsistencias críticas TPV / Wix Apps / CMS (`2026-12-06-tpv-wix-apps-cms-audit.md` + `bugstpv.md` + `QUICK-FIXES-CHECKLIST.md`):**
  * Desalineaciones entre contratos TPV, colecciones/campos reales de CMS (`ESQUEMA_CMS.md`) y consumo de APIs Wix Apps (`@wix/bookings`, `@wix/stores`, `@wix/ecom`) que requieren verificación directa contra código fuente y CMS vivo [1.1], [1.2], [1.8], [1.9].
  * Puntos históricos/críticos de TPV reportados en `bugstpv.md`, `QUICK-FIXES-CHECKLIST.md` y `TPV-AUDIT-IMPLEMENTATION-BACKLOG.md` (cierre Z, arqueo/totales por método de pago, paginación de catálogo >50, permisos de operador, handshake/bridge HTMLComponent y paridad de esquemas `CajaActual` / `TransaccionesTPV` / `MovimientosCaja`) cuya vigencia exacta en el código actual se confirmará en Pasada 2 [1.1], [1.2], [1.6].
* **Capa 3 SharePoint al 07-12-2026 (`CAPA3-SHAREPOINT-IMPLEMENTATION-STATE-2026-12-07.md`):** código de `IntegrationOutbox` y Microsoft Graph implementado en offline, pero **sin credenciales reales cargadas en Wix Secrets Manager ni prueba real *write/read-back* en SharePoint** [1.7].
* **Configuración fiscal y secretos vivos pendientes (`DEPLOYMENT-PENDING-CHECKLIST.md` + `MVP-CLOSEOUT-PLAN-AND-DEPLOYMENT-CHECKLIST-2026-12-04.md`):** falta ejecutar/verificar en vivo el seed fiscal (`seedFiscalSystemConfig.web.js` / `FiscalSystemConfig`), secretos en `@wix/secrets`, sincronización de los 5 `#html*.txt` en el Editor Wix y validación real de QR VeriFactu [1.4], [1.5].

#### B. Código redundante con Wix Apps nativas, duplicado, muerto y deuda (`1.6`, `1.10`, `2.1`, `2.2`)
Según las auditorías de matriz nativa, minimización de código y limpieza de deuda:
* **Redundancia con Wix Apps nativas (`2026-11-23-native-vs-custom-functionality-matrix.md` + `2026-12-06-tpv-wix-apps-cms-audit.md`):** todo lo que cubren nativamente `@wix/bookings` (servicios, staff, disponibilidad, reservas), `@wix/stores` (catálogo productos), `@wix/ecom` (`Cart V2`, `Checkout`, `Orders`, `OrderTransactions`) y `@wix/crm`/`@wix/members` (clientes/miembros/fidelización) **no debe replicarse en lógica custom**; el backend propio debe quedar limitado a orquestación, correlación (`ControlOperativo`, `CitasF2`), TPV/Caja, libros fiscales AEAT/VeriFactu y `IntegrationOutbox` (SharePoint) [1.8], [1.10].
* **Candidatos documentados a código duplicado, wrapper innecesario, código muerto y deuda (`TPV-AUDIT-IMPLEMENTATION-BACKLOG.md`, `2026-11-23-code-minimization-review.md`, `2026-11-14-code-debt-cleanup.md`):**
  * Módulos de compatibilidad histórica o puentes redundantes entre módulos raíz (`cajas.web.js`, `reservas.web.js`, `citasManager.web.js`, `horario.web.js`, `validation.js`) y `src/backend/tpv/*` [1.6], [2.1], [2.2].
  * Helpers/contratos solapados dentro de TPV (`tpvSalePreparation.js` vs `tpvSalePreparationCore.js`, `tpvUtils.js` vs `tpvUtils.web.js`, adaptadores heredados de catálogo/inventario retirado) [1.6], [2.1], [2.2].
  * Páginas duplicadas/numeradas en `src/pages/` (`Calendario de reservas` vs `Calendario de reservas 2`, `Página de servicio` vs `Pagina de servicio 2`, `Notificaciones` vs `Notifications`, `MUY PRONTO`, `Fullscreen Page`) y regla `.eslintrc.json` `@wix/cli/no-invalid-backend-import: "off"` [1.2], [2.1], [2.2].

---

### 2. Checklist afinada de tareas atómicas para despliegue MVP *(sin tareas de documentación)*

> **Regla MVP:** primero **bugs críticos, paridad CMS/Wix Apps, eliminación de redundancia/código muerto que rompa o contamine el runtime, configuración viva y verificación E2E**; la limpieza estética/refactor no bloqueante queda separada al final.

#### Fase 1 · Bugs críticos y saneamiento de código previo a publicar *(a confirmar línea a línea en Pasada 2)*
- [ ] **Cerrar bugs críticos abiertos** detectados en `bugstpv.md`, `QUICK-FIXES-CHECKLIST.md` y la auditoría del `2026-12-06` (TPV ↔ Wix Apps ↔ CMS) sobre `src/backend/`, `src/backend/tpv/`, `src/pages/` y `#htmlTPV.txt` [1.1], [1.2], [1.8].
- [ ] **Auditar y eliminar código redundante con procesos nativos Wix** (`@wix/bookings`, `@wix/stores`, `@wix/ecom`, `@wix/crm`, `@wix/members`) dejando solo orquestación, correlación CMS, fiscalidad AEAT, caja TPV y SharePoint [1.8], [1.10], [2.1].
- [ ] **Eliminar/consolidar duplicidades y wrappers muertos** entre módulos legacy/raíz y `src/backend/tpv/` (`cajas.web.js`, `tpvUtils*`, `tpvSalePreparation*`, adaptadores de inventario retirado o páginas duplicadas `... 2` en `src/pages/`) [1.6], [2.1], [2.2].
- [ ] **Verificar cero APIs deprecated** en todo `src/` y `#html*.txt` (cero `wix-users`, cero `*-backend` legacy) [1.2].
- [ ] **Reactivar `@wix/cli/no-invalid-backend-import` en `.eslintrc.json`** (o corregir cualquier importación inválida entre backend/frontend) y ejecutar `npm run lint` en verde [1.2].
- [ ] **Ejecutar en verde** `npm run test:layer1`, `npm run test:layer2`, `verify:wix-ecom-cart-v2`, `verify:wix-ecom-order-transactions`, `verify:wix-tpv-native-sdk` y `validate-wix-total-token` [1.4], [1.5].

#### Fase 2 · Preparación del entorno vivo Wix (CMS + Secretos + HTMLComponents + Jobs)
- [ ] **Validar paridad 1:1 en Wix CMS vivo** contra `ESQUEMA_CMS.md` (colecciones, *field keys*, tipos, referencias e índices de `ControlOperativo`, `CitasF2`, `CajaActual`, `MovimientosCaja`, `TransaccionesTPV`, `CierresDiariosZ`, `LibroContableOnline`, `LibroContableTPV`, `IntegrationOutbox`, `FiscalSystemConfig`, `WebhookEventClaims`, `RateLimitState`, `AuditLog`) [1.4], [1.5], [1.9].
- [ ] **Verificar permisos de colección CMS y de cada `.web.js`** (`Permissions.Admin` / `Permissions.SiteMember` / `Permissions.Anyone`) impidiendo escrituras no autorizadas desde cliente [1.4], [1.5].
- [ ] **Cargar en `@wix/secrets` (Wix Secrets Manager)** todas las credenciales reales de Microsoft Entra/Graph para SharePoint y secretos internos operativos (`mmSecrets.js` / `secretAccess.js`) [1.4], [1.5], [1.7].
- [ ] **Ejecutar/verificar `seedFiscalSystemConfig.web.js`** con los datos fiscales reales de Marian Madrid (NIF, razón social, series Online/TPV y entorno VeriFactu) [1.4], [1.5].
- [ ] **Sincronizar manualmente en el Editor Wix** el código vigente de `#htmlTPV.txt`, `#htmlAdmin.txt`, `#htmlWidgetCustomService.txt`, `#html1.txt` y `#html2.txt` con sus páginas correspondientes [1.4], [1.5].
- [ ] **Confirmar `jobs.config` / `crons.js`** activos en el sitio para conciliación dual y procesamiento de `IntegrationOutbox` [1.4], [1.7].

#### Fase 3 · Publicación y verificación funcional/fiscal/externa en vivo (Puerta GO MVP)
- [ ] **Publicar el sitio en Wix** con la build validada desde GitHub (`wix publish`) [1.4], [1.5].
- [ ] **Pasar smoke público `read-only`** (`scripts/wix-runtime-site-smoke.mjs`) sobre `https://www.marianmadrid.es` sin errores 5xx ni errores de consola [1.4], [1.5].
- [ ] **Validar E2E de reserva online real:** `Bookings V2` + `eCom Cart V2` + depósito 20 € + `Order` + `Wix Payments` -> correlación limpia en `ControlOperativo`, `CitasF2` y `LibroContableOnline` [1.4], [1.5].
- [ ] **Validar E2E autenticado de TPV (`wix-published-site-tpv-e2e.mjs` / sesión controlada):** apertura de `CajaActual`, movimiento de caja, venta nativa (`Orders` + `OrderTransactions` en efectivo/tarjeta/mixto), cobro de cita, devolución rectificativa y cierre Z (`CierresDiariosZ`) [1.4], [1.5], [1.6].
- [ ] **Validar cumplimiento AEAT / VeriFactu en vivo:** verificar encadenamiento `SHA-256` (`prevHash` -> `hash`), inmutabilidad *append-only*, separación de series Online vs. TPV y escaneo válido del **QR VeriFactu** [1.4], [1.5].
- [ ] **Validar SharePoint Capa 3 en vivo (`07-12-2026`):** ejecutar exportación desde `IntegrationOutbox` hacia Microsoft Graph y confirmar *read-back* real en la biblioteca SharePoint de gestoría + resiliencia *fail-closed* si SharePoint cae [1.4], [1.7].
- [ ] **Limpiar registros de prueba y validar cero contaminación QA** (`isSimulated` / `qaRecordMarker`) en `LibroContableOnline`, `LibroContableTPV`, `CajaActual` y `CierresDiariosZ` antes del arranque comercial [1.4], [1.5].
- [ ] **Validar hardware físico en el salón:** impresión térmica de ticket con QR VeriFactu, apertura de cajón portamonedas y lectura de códigos en el equipo de tienda [1.4], [1.5].

#### Fase 4 · Deuda y optimización no bloqueante *(Post-MVP si Fase 1–3 están en verde)*
- [ ] Retirar páginas de Editor residuales/duplicadas confirmadas sin tráfico ni enlaces (`... 2`, `MUY PRONTO`, etc.) y refactorizar helpers secundarios no críticos [2.1], [2.2].
- [ ] Optimizar rendimiento de carga inicial del widget `#htmlTPV.txt` y consultas CMS con paginación/índices avanzados [1.6], [2.1].

---

## Siguiente paso · Lote 2 para ejecutar la Pasada 2 (análisis de código real)

Para confirmar exactamente en el código fuente **qué bugs críticos siguen abiertos hoy, qué funciones exactas son código muerto/duplicado y qué lógica sobra por existir nativamente en Wix**, pega estas URLs en tu próximo mensaje:

* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/data.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/events.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/crons.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/jobs.config`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/cajas.web.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/citasManager.web.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/reservas.web.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/fiscalAggregator.web.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/exports/exportService.web.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/exports/sharePointGraph.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/tpv/tpvCaja.web.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/tpv/tpvVentas.web.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/tpv/tpvCierres.web.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/tpv/tpvCatalogo.web.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/tpv/tpvNativeCommerce.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/tpv/tpvNativeDirectory.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/public/tpvPageController.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/public/widgetBridge.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/pages/TPV.yl5th.js`

## Pasada 2 completada · Análisis de código real sobre los 19 módulos clave (`Lote 2`)

He inspeccionado directamente los 19 archivos fuente solicitados (`data.js`, `events.js`, `crons.js`, `jobs.config`, `cajas.web.js`, `citasManager.web.js`, `reservas.web.js`, `fiscalAggregator.web.js`, `exportService.web.js`, `sharePointGraph.js`, los 6 archivos núcleo de `src/backend/tpv/`, `tpvPageController.js`, `widgetBridge.js` y `TPV.yl5th.js`).

---

### 1. Diagnóstico técnico verificado en código real (Pasada 2)

#### A. Cumplimiento Wix SDK v2 / Velo y bugs/riesgos detectados
* **SDK v2 y Velo moderno en backend:** `events.js`, `citasManager.web.js`, `reservas.web.js`, `tpvNativeCommerce.js` y `tpvNativeDirectory.js` utilizan `@wix/bookings`, `@wix/ecom`, `@wix/stores`, `@wix/essentials` (`auth.elevate`) y `wix-data`/`wix-web-module` vigentes, evitando los módulos legacy `wix-users` / `*-backend` [1.2], [1.6], [1.7], [2.5], [2.6].
* **Cobertura de inmutabilidad en `data.js`:** `LibroContableOnline`, `LibroContableTPV` y `CierresDiariosZ` bloquean `beforeUpdate` y `beforeRemove` (*append-only* real), y `ControlOperativo` / `ServiciosCatalogo` validan `beforeInsert` / `beforeUpdate` [1.1]. **Hueco verificado:** `MovimientosCaja` y `TransaccionesTPV` no tienen hooks de inmutabilidad en `data.js`, por lo que su protección frente a borrado/edición depende únicamente de permisos CMS y de la disciplina de escritura de los `.web.js` [1.1].
* **Idempotencia de eventos y crons:** `events.js` protege los webhooks de Bookings/eCom con `webhookEventClaims` [1.2]; `crons.js` y `jobs.config` alinean la conciliación dual y el vaciado asíncrono de `IntegrationOutbox` [1.3], [1.4].
* **Frontera frontend/HTMLComponent (`TPV.yl5th.js` + `tpvPageController.js` + `widgetBridge.js`):** el widget `#htmlTPV` comunica mediante *envelope* y *handshake* tipado (`widgetBridge.js`), delegando permisos y escrituras al backend (`src/backend/tpv/*.web.js`) [2.7], [2.8], [2.9].
* **SharePoint Capa 3 (`sharePointGraph.js` + `exportService.web.js`):** implementación lista en código mediante `fetch` + OAuth2 Microsoft Graph y secretos centralizados (`IntegrationOutbox`), pero sin verificación en runtime ni credenciales reales acreditadas [1.9], [1.10].

#### B. Duplicidad, redundancia con procesos nativos Wix y deuda confirmada en código
* **Doble superficie de Caja y Cierre Z (`cajas.web.js` vs. `src/backend/tpv/tpvCaja.web.js` + `tpvCierres.web.js`):** `cajas.web.js` expone endpoints `.web.js` propios para `CajaActual`, `MovimientosCaja` y `CierresDiariosZ` en paralelo al módulo TPV (`tpvCaja.web.js` y `tpvCierres.web.js`) [1.5], [2.1], [2.3]. Antes de eliminar `cajas.web.js`, falta confirmar si `#htmlAdmin.txt` o `ZONA MARIAN.gn7mx.js` todavía lo invocan.
* **Catálogo dual CMS propio vs. Wix Apps nativas (`ServiciosCatalogo` vs. `tpvNativeDirectory.js` / `tpvCatalogo.web.js`):** coexisten consultas y validaciones sobre la colección propia `ServiciosCatalogo` (`data.js`) junto al directorio nativo (`@wix/bookings` + `@wix/stores` en `tpvNativeDirectory.js` y `tpvCatalogo.web.js`) [1.1], [2.4], [2.6]. Todo dato maestro de servicios/productos/precios que Wix Bookings/Stores ya gobierna nativamente debe tener una única fuente de verdad para evitar desincronización de precios o catálogo en el TPV.
* **Comercio TPV nativo (`tpvNativeCommerce.js` + `tpvVentas.web.js`):** la creación de pedidos/pagos presenciales está conectada a `@wix/ecom` (`orders` / `orderTransactions`), pero su ejecución real en publicado y la paridad exacta con `ESQUEMA_CMS.md` siguen sin validarse en vivo [2.2], [2.5].
* **Elementos aún no inspeccionados (no afirmables sin lectura directa):** páginas duplicadas en `src/pages/` (`Calendario de reservas.zfv13.js` vs `Calendario de reservas 2.q39h6.js`, `Página de servicio.af54v.js` vs `Pagina de servicio 2.xnfr4.js`, `Notificaciones` vs `Notifications`, `ZONA MARIAN.gn7mx.js`, `MUY PRONTO.ly4ej.js`), `tpvSalePreparation.js` vs `tpvSalePreparationCore.js`, `tpvUtils.js` vs `tpvUtils.web.js` y `#html*.txt`.

---

### 2. Checklist afinada de tareas atómicas para despliegue MVP *(sin documentación)*

#### Bloque A · Saneamiento crítico de código, duplicidades y redundancia nativa (pre-publicación)
- [ ] **Auditar y consolidar `cajas.web.js` vs. `tpvCaja.web.js` / `tpvCierres.web.js`:** verificar llamadas desde `#htmlAdmin.txt` y `ZONA MARIAN.gn7mx.js`; si no tiene consumidores activos o son migrables, unificar en `src/backend/tpv/` y retirar el endpoint duplicado [1.5], [2.1], [2.3].
- [ ] **Eliminar duplicidad de catálogo (`ServiciosCatalogo` vs. Wix Apps nativas):** asegurar que precios, servicios y productos del TPV y reservas lean de `@wix/bookings` y `@wix/stores` (`tpvNativeDirectory.js` / `tpvCatalogo.web.js`) sin proyecciones paralelas desactualizadas [1.1], [2.4], [2.6].
- [ ] **Blindar `MovimientosCaja` y `TransaccionesTPV` contra mutación accidental:** verificar permisos CMS de solo inserción/lectura (sin update/delete público) o añadir protección *append-only* en `data.js` coherente con el modelo fiscal [1.1].
- [ ] **Revisar páginas duplicadas y HTMLComponents (`src/pages/` + `#html*.txt`):** confirmar cuáles páginas (`... 2`, `MUY PRONTO`, `Notifications` vs `Notificaciones`) son huérfanas/muertas y despublicarlas o retirarlas del flujo activo; verificar cero APIs deprecated y cero llamadas directas a secretos desde cliente.
- [ ] **Verificar la frontera `src/public/` ↔ `src/backend/`:** inspeccionar la causa de `@wix/cli/no-invalid-backend-import: "off"` en `.eslintrc.json`, corregir cualquier importación indebida y reactivar la regla [2.7], [2.9].

#### Bloque B · Puerta técnica offline obligatoria
- [ ] **Ejecutar `npm run lint` en verde** tras reactivar/auditar reglas ESLint de Wix CLI.
- [ ] **Ejecutar `npm run test:layer1` y `npm run test:layer2` en verde** al 100 % sin saltar aserciones.
- [ ] **Ejecutar verificadores de contratos SDK v2:** `verify:wix-ecom-cart-v2`, `verify:wix-ecom-order-transactions`, `verify:wix-tpv-native-sdk` y `validate-wix-total-token`.

#### Bloque C · Configuración del entorno vivo en Wix (CMS + Secretos + HTML + Crons)
- [ ] **Verificar paridad 1:1 del CMS vivo** frente a `ESQUEMA_CMS.md` (nombres exactos de colecciones, *field keys*, tipos y permisos en `ControlOperativo`, `CitasF2`, `CajaActual`, `MovimientosCaja`, `TransaccionesTPV`, `CierresDiariosZ`, `LibroContableOnline`, `LibroContableTPV`, `IntegrationOutbox`, `FiscalSystemConfig`, `WebhookEventClaims`, `RateLimitState`, `AuditLog`).
- [ ] **Cargar todos los secretos reales en `@wix/secrets` (Wix Secrets Manager):** credenciales Microsoft Entra/Graph de SharePoint (`sharePointGraph.js`) y tokens/secretos internos requeridos por `mmSecrets.js` / `secretAccess.js` [1.9], [1.10].
- [ ] **Ejecutar/validar `seedFiscalSystemConfig.web.js` en vivo:** fijar NIF real de Marian Madrid, razón social, series separadas Online/TPV y entorno AEAT/VeriFactu.
- [ ] **Sincronizar manualmente en el Editor Wix** los códigos actualizados de `#htmlTPV.txt`, `#htmlAdmin.txt`, `#htmlWidgetCustomService.txt`, `#html1.txt` y `#html2.txt`.
- [ ] **Confirmar `jobs.config` y `crons.js` activos** en el sitio Wix para conciliación de reservas y procesamiento periódico de `IntegrationOutbox` [1.3], [1.4].

#### Bloque D · Publicación y validación E2E en vivo (Puerta GO MVP)
- [ ] **Publicar el sitio en Wix (`wix publish`)** desde la build validada en GitHub.
- [ ] **Pasar smoke público `read-only`** (`scripts/wix-runtime-site-smoke.mjs`) sobre `https://www.marianmadrid.es` sin errores 5xx ni errores de consola.
- [ ] **Validar reserva online E2E en vivo:** `Bookings V2` -> `eCom Cart V2` -> depósito 20 € -> `Order` -> `Wix Payments` -> correlación en `ControlOperativo` / `CitasF2` y asiento en `LibroContableOnline` [1.2], [1.7].
- [ ] **Validar TPV E2E autenticado (`scripts/wix-published-site-tpv-e2e.mjs` / sesión controlada):** apertura en `CajaActual` -> movimiento en `MovimientosCaja` -> venta nativa (`Orders` + `OrderTransactions` en efectivo/tarjeta/mixto) -> cobro de cita -> devolución rectificativa -> cierre Z (`CierresDiariosZ`) [2.1], [2.2], [2.3], [2.5].
- [ ] **Validar cumplimiento AEAT / VeriFactu en registros reales:** comprobar encadenamiento `SHA-256` (`prevHash` -> `hash`), inmutabilidad en `LibroContableOnline` / `LibroContableTPV` / `CierresDiariosZ` y lectura válida del **QR VeriFactu** [1.1].
- [ ] **Validar SharePoint Capa 3 en vivo:** ejecutar exportación desde `IntegrationOutbox` (`exportService.web.js` / cron) verificando escritura real en SharePoint y lectura *read-back*, además de reintento ante fallo de red [1.3], [1.9], [1.10].
- [ ] **Purgar/aislar registros QA previos al arranque real:** verificar cero registros sintéticos (`isSimulated` / `qaRecordMarker`) en los libros fiscales, caja y cierres de producción [1.1].
- [ ] **Validar hardware físico en el salón:** impresión térmica de ticket con QR VeriFactu, apertura de cajón portamonedas y flujo completo en el equipo del local.

#### Bloque E · Limpieza y optimización diferible *(Post-MVP si Bloques A–D están en verde)*
- [ ] Consolidar módulos internos de preparación/utilidades (`tpvSalePreparation.js` vs `tpvSalePreparationCore.js`, `tpvUtils.js` vs `tpvUtils.web.js`, `validation.js` vs `tpvValidation.js`) una vez auditados.
- [ ] Optimizar tiempos de arranque de `#htmlTPV.txt` y consultas de catálogo/reportes con paginación avanzada.

---

### Micro-Lote 3 opcional *(solo si quieres cerrar al 100 % las páginas duplicadas, `#html*.txt` y utilidades antes de empezar a editar código)*
Si deseas confirmar sin incertidumbre cuáles de esas páginas y utilidades son código muerto o llamadas reales a `cajas.web.js`, pega estas URLs:
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/%23htmlTPV.txt`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/%23htmlAdmin.txt`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/pages/ZONA%20MARIAN.gn7mx.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/pages/Calendario%20de%20reservas.zfv13.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/pages/Calendario%20de%20reservas%202.q39h6.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/pages/P%C3%A1gina%20de%20servicio.af54v.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/pages/Pagina%20de%20servicio%202.xnfr4.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/pages/Notificaciones.iy7gn.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/pages/Notifications.l8son.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/tpv/tpvSalePreparation.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/tpv/tpvSalePreparationCore.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/tpv/tpvUtils.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/tpv/tpvUtils.web.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/validation.js`
* `https://raw.githubusercontent.com/nachoortegazgz/marianmadridz/main/src/backend/tpv/tpvValidation.js`


## Pasada 3 completada · Verificación sin incertidumbre (`Lote 3`: `#html*.txt`, páginas duplicadas y utilidades)

Con la lectura directa de los 15 archivos del **Lote 3** queda cerrado el mapa técnico para editar y desplegar con **cero falsos positivos**.

---

### 1. Veredicto exacto sobre código vivo vs. duplicado/muerto

#### A. Falsos positivos descartados *(NO borrar a ciegas)*
* **`src/backend/cajas.web.js` NO es código muerto:** `src/pages/ZONA MARIAN.gn7mx.js` lo importa y lo consume activamente junto a `#htmlAdmin.txt` [1.2], [1.3]. Su problema real es **duplicidad de lógica** frente a `src/backend/tpv/tpvCaja.web.js` y `tpvCierres.web.js`.
* **`tpvSalePreparation.js` vs. `tpvSalePreparationCore.js` NO son duplicados:** `tpvSalePreparationCore.js` es el núcleo puro de dominio sin efectos secundarios (testeado offline) y `tpvSalePreparation.js` es el adaptador de runtime Wix que resuelve datos reales y delega en el core [1.10], [2.1]. **Mantener ambos.**
* **`tpvUtils.js` vs. `tpvUtils.web.js` NO son duplicidad ciega:** `tpvUtils.js` concentra utilidades internas de backend [2.2] y `tpvUtils.web.js` expone la frontera `webMethod` hacia frontend [2.3] (solo revisar si algún método expuesto ya no tiene consumidores).

#### B. Duplicidades, redundancias y deuda confirmadas para corregir
* **Páginas duplicadas en `src/pages/`:**
  * `Calendario de reservas.zfv13.js` vs. `Calendario de reservas 2.q39h6.js` [1.4], [1.5] → mantener únicamente la página enlazada en el flujo oficial de reservas y despublicar/retirar la duplicada.
  * `Página de servicio.af54v.js` vs. `Pagina de servicio 2.xnfr4.js` [1.6], [1.7] → conservar la página activa conectada al enrutado oficial de reservas y retirar la variante `... 2`.
  * `Notificaciones.iy7gn.js` vs. `Notifications.l8son.js` [1.8], [1.9] → duplicidad bilingüe de Members Area; dejar activa solo la de idioma español.
* **Lógica dual de Caja/Cierre (`cajas.web.js` ↔ `src/backend/tpv/`):** migrar `ZONA MARIAN.gn7mx.js` a `tpvCaja.web.js` / `tpvCierres.web.js` o convertir `cajas.web.js` en una fachada mínima que delegue al 100 % en los cores únicos de `tpv/` (`tpvCajaReconciliationCore`, `tpvCierresCore`) [1.3].
* **Validación fragmentada (`validation.js` vs. `tpvValidation.js`):** existen validadores paralelos entre backend general y dominio TPV [2.4], [2.5]; conviene reutilizar los validadores base desde `validation.js` para no divergir.

---

## Checklist definitiva de tareas atómicas para despliegue MVP *(sin documentación)*

### Bloque 1 · Correcciones críticas, código mínimo y cero deuda bloqueante *(pre-publicación)*
- [ ] **Unificar autoridad de Caja y Cierre Z:** hacer que `cajas.web.js` delegue en los cores únicos de `src/backend/tpv/` (o migrar `ZONA MARIAN.gn7mx.js` a `tpvCaja.web.js` / `tpvCierres.web.js` y retirar `cajas.web.js`) [1.3].
- [ ] **Eliminar redundancia de catálogo con Wix Apps nativas:** asegurar que servicios, productos y precios de TPV y reservas lean de `@wix/bookings` y `@wix/stores` como única fuente de verdad, evitando proyecciones desactualizadas en `ServiciosCatalogo`.
- [ ] **Proteger `MovimientosCaja` y `TransaccionesTPV` contra mutaciones:** añadir hooks `beforeUpdate` / `beforeRemove` (*append-only*) en `src/backend/data.js` o validar permisos estrictos solo admin/sistema en CMS.
- [ ] **Retirar/despublicar páginas duplicadas del Editor Wix:** `Calendario de reservas 2.q39h6.js`, `Pagina de servicio 2.xnfr4.js`, `Notifications.l8son.js` [1.5], [1.7], [1.9] (y confirmar en el Editor que `MUY PRONTO.ly4ej.js` y `Fullscreen Page.p92dv.js` no interceptan rutas activas).
- [ ] **Auditar fronteras ESLint y APIs deprecated:** revisar por qué `.eslintrc.json` desactiva `@wix/cli/no-invalid-backend-import`, corregir cualquier importación inválida entre `src/public/` y `src/backend/`, reactivar la regla y confirmar cero usos de APIs deprecated en `src/` y `#html*.txt` [1.1], [1.2].
- [ ] **Cerrar bugs abiertos confirmados en `bugstpv.md`, `QUICK-FIXES-CHECKLIST.md` y auditoría `2026-12-06`** sobre TPV ↔ Wix Apps ↔ CMS antes de empaquetar.

### Bloque 2 · Puerta técnica offline obligatoria
- [ ] **Ejecutar `npm run lint` en verde.**
- [ ] **Ejecutar `npm run test:layer1` y `npm run test:layer2` al 100 % en verde.**
- [ ] **Ejecutar validadores de contratos SDK v2:** `verify:wix-ecom-cart-v2`, `verify:wix-ecom-order-transactions`, `verify:wix-tpv-native-sdk` y `validate-wix-total-token`.

### Bloque 3 · Configuración del entorno vivo Wix (CMS + Secretos + HTMLComponents + Jobs)
- [ ] **Validar paridad 1:1 en CMS vivo** contra `ESQUEMA_CMS.md` (colecciones, *field keys*, tipos, referencias y permisos de `ControlOperativo`, `CitasF2`, `CajaActual`, `MovimientosCaja`, `TransaccionesTPV`, `CierresDiariosZ`, `LibroContableOnline`, `LibroContableTPV`, `IntegrationOutbox`, `FiscalSystemConfig`, `WebhookEventClaims`, `RateLimitState`, `AuditLog`).
- [ ] **Cargar en `@wix/secrets` (Wix Secrets Manager)** todas las credenciales reales de Microsoft Entra/Graph para SharePoint y secretos internos (`mmSecrets.js` / `secretAccess.js`).
- [ ] **Ejecutar/verificar `seedFiscalSystemConfig.web.js` en vivo** con NIF de Marian Madrid, razón social, series separadas Online/TPV y entorno AEAT/VeriFactu.
- [ ] **Sincronizar en el Editor Wix los 5 HTMLComponents** con la versión exacta de `main`: `#htmlTPV.txt` [1.1], `#htmlAdmin.txt` [1.2], `#htmlWidgetCustomService.txt`, `#html1.txt` y `#html2.txt`.
- [ ] **Confirmar `jobs.config` y `crons.js` activos** en el sitio Wix para conciliación de reservas y vaciado de `IntegrationOutbox`.

### Bloque 4 · Publicación y acreditación E2E en vivo (Criterio GO MVP)
- [ ] **Publicar el sitio en Wix (`wix publish`)** desde la build validada de `main`.
- [ ] **Ejecutar smoke público `read-only`** (`scripts/wix-runtime-site-smoke.mjs`) sobre `https://www.marianmadrid.es` en verde (sin 5xx ni errores de consola).
- [ ] **Validar reserva online E2E real:** `Bookings V2` + `eCom Cart V2` + depósito 20 € + `Order` + `Wix Payments` -> correlación verificada en `ControlOperativo`, `CitasF2` y `LibroContableOnline`.
- [ ] **Validar TPV E2E autenticado en vivo (`wix-published-site-tpv-e2e.mjs` / sesión controlada):** apertura de `CajaActual` -> movimiento de efectivo -> venta nativa (`Orders` + `OrderTransactions` en efectivo, tarjeta y mixto) -> cobro de cita -> devolución rectificativa -> cierre Z (`CierresDiariosZ`).
- [ ] **Validar cumplimiento AEAT / VeriFactu sobre registros reales:** comprobar encadenamiento `SHA-256` (`prevHash` -> `hash`), inmutabilidad *append-only*, separación de series Online vs. TPV y escaneo válido del **QR VeriFactu**.
- [ ] **Validar SharePoint Capa 3 en vivo:** ejecutar exportación desde `IntegrationOutbox` hacia Microsoft Graph y verificar *write + read-back* real en la biblioteca de gestoría, más reintento ante fallo simulado de red.
- [ ] **Verificar cero contaminación QA antes de abrir al público:** confirmar que no existen registros con `isSimulated` / `qaRecordMarker` en `LibroContableOnline`, `LibroContableTPV`, `CajaActual` ni `CierresDiariosZ` operativos.
- [ ] **Validar hardware físico en el salón:** impresión térmica de ticket con QR VeriFactu, apertura de cajón portamonedas y cobro real en el equipo de tienda.

### Bloque 5 · Optimización y limpieza diferible *(Post-MVP si Bloques 1–4 están en verde)*
- [ ] Consolidar validadores base compartidos entre `src/backend/validation.js` y `src/backend/tpv/tpvValidation.js` [2.4], [2.5].
- [ ] Depurar métodos sin consumidor en `src/backend/tpv/tpvUtils.web.js` [2.3].
- [ ] Optimizar tiempos de arranque de `#htmlTPV.txt` [1.1] y consultas paginadas de catálogo/reportes.


