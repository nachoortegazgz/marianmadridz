# MARIAN MADRID
> **MATERIAL DIDÁCTICO HISTÓRICO — corte 29-11-2026.** No es especificación vigente ni código para copiar en producción. Los ejemplos y permisos pueden haber quedado obsoletos. Para decisiones actuales prevalecen [PROJECT-CANON](PROJECT-CANON.md), [PROJECT-DIRECTIVES](PROJECT-DIRECTIVES.md), [TPV-UNIFIED-FLOW](TPV-UNIFIED-FLOW.md) y [STATE-NOW](STATE-NOW.md). La regla TPV actual usa visibilidad nativa de página Wix y token activo USER/MEMBER para autenticación/atribución; no aplica un segundo filtro de staff/rol/MapaStaff.

# TEMARIO DIDÁCTICO DE INGENIERÍA DE SOFTWARE
## Auditoría y aprendizaje práctico sobre Wix Velo, JavaScript, Backend, Frontend y TPV

**Versión:** 1.0  
**Fecha de referencia:** 29/11/2026  
**Repositorio:** `nachoortegazgz/marianmadridz`  
**Rama de referencia:** `main`  
**Ámbito:** desarrollo, arquitectura, integraciones, persistencia, seguridad y QA.

---

# 0. PROPÓSITO Y METODOLOGÍA

Este temario utiliza el código real de Marian Madrid como material de estudio.

El objetivo no es aprender JavaScript de manera aislada, sino aprender a desarrollar sistemas profesionales que funcionen correctamente, sean mantenibles y puedan evolucionar sin introducir errores.

Cada unidad contiene:

1. Fundamento teórico.
2. Ejemplo localizado en el proyecto.
3. Análisis de la implementación.
4. Error típico de un desarrollador amateur.
5. Solución profesional.
6. Ejercicio práctico.
7. Criterio de evaluación.

Se distinguirán tres categorías:

- **Correcto:** implementación que responde a buenas prácticas.
- **Mejorable:** implementación funcional con oportunidades reales de mejora.
- **Incorrecto:** implementación que vulnera un contrato o introduce un defecto.

No se considerará un error una funcionalidad expresamente pendiente de integración.

---

# BLOQUE I. FUNDAMENTOS DE PROGRAMACIÓN PROFESIONAL

## Unidad 1. Responsabilidad única y separación de funciones

### 1.1. Fundamento teórico

Una función debe tener una responsabilidad bien delimitada.

Cuando una función valida datos, transforma objetos, calcula importes, consulta bases de datos y genera respuestas HTTP, termina acumulando responsabilidades.

Esto dificulta:
- Detectar errores.
- Reutilizar código.
- Realizar pruebas unitarias.
- Modificar una funcionalidad sin afectar a otras.

El principio relacionado es SRP (Single Responsibility Principle).

### 1.2. Ejemplo real

Archivo:

`src/public/tpvPageController.js`

En `dispatch(message)` existen dos operaciones que transforman las líneas y los pagos:

- `SALE_VALIDATE`
- `SALE_REGISTER`

Ambas implementan prácticamente la misma normalización.

Ejemplo extraído:

```javascript
const lineas = payload.lineItems.map((line) => {
    if (!line || typeof line !== "object" || Array.isArray(line)) {
        throw new Error("TPV_INVALID_LINE");
    }

    const tipoLinea = String(line.tipoLinea || "")
        .trim()
        .toUpperCase();

    const itemId = optionalString(line.itemId, 160);

    if (!["PRODUCTO", "SERVICIO"].includes(tipoLinea) || !itemId) {
        throw new Error("TPV_CATALOG_LINE_REQUIRED");
    }

    return {
        tipoLinea,
        itemId,
        cantidad: numeric(
            line.cantidad,
            "QUANTITY",
            { allowZero: false }
        ),
        profesionalId: optionalString(line.profesionalId, 160),
    };
});
```

La misma transformación vuelve a aparecer en el registro definitivo de la venta.

### 1.3. Corrección conceptual

El problema no es que el código esté mal escrito. El problema es que existe duplicidad de una misma responsabilidad.

La solución es crear una función compartida:

```javascript
function normalizeSaleLines(lineItems) {
    if (!Array.isArray(lineItems) || lineItems.length === 0) {
        throw new Error("TPV_LINES_REQUIRED");
    }

    if (lineItems.length > 100) {
        throw new Error("TPV_ARRAY_TOO_LARGE");
    }

    return lineItems.map((line) => {
        if (!line || typeof line !== "object" || Array.isArray(line)) {
            throw new Error("TPV_INVALID_LINE");
        }

        const tipoLinea = String(line.tipoLinea || "")
            .trim()
            .toUpperCase();

        const itemId = optionalString(line.itemId, 160);

        if (!["PRODUCTO", "SERVICIO"].includes(tipoLinea) || !itemId) {
            throw new Error("TPV_CATALOG_LINE_REQUIRED");
        }

        return {
            tipoLinea,
            itemId,
            cantidad: numeric(
                line.cantidad,
                "QUANTITY",
                { allowZero: false }
            ),
            profesionalId: optionalString(line.profesionalId, 160),
        };
    });
}
```

Ambos casos utilizarían:

```javascript
const lineas = normalizeSaleLines(payload.lineItems);
```

Las validaciones específicas de cada operación deben seguir separadas.

### 1.4. Lección

La reutilización de código no consiste en crear funciones por todas partes.

Consiste en identificar una responsabilidad común y darle una única implementación.

### 1.5. Ejercicio

Identificar duplicidades entre:

- `SALE_VALIDATE`
- `SALE_REGISTER`
- `CASH_MOVEMENT`
- `PARTIAL_CASH_COUNT`

Proponer una separación entre normalización, validación y ejecución.

---

## Unidad 2. Tipado, validación y normalización de datos

### 2.1. Fundamento teórico

JavaScript permite recibir prácticamente cualquier tipo de dato.

Un formulario puede enviar:

- Un número.
- Una cadena.
- Una cadena vacía.
- `null`.
- `undefined`.
- Un objeto inesperado.
- Un array donde se esperaba un objeto.

El backend nunca debe confiar en que el frontend envía datos correctos.

Es necesario distinguir:

**Validar:** determinar si un dato cumple el contrato.

**Normalizar:** convertir un dato válido a una representación canónica.

**Sanear:** limitar o neutralizar contenido que podría generar problemas en su utilización.

### 2.2. Ejemplo real

`src/public/tpvPageController.js`

```javascript
function optionalString(value, maxLength = MAX_KEY_LEN) {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    const result = String(value).trim();

    if (!result) return null;

    if (result.length > maxLength) {
        throw new Error("TPV_VALUE_TOO_LONG");
    }

    return result;
}
```

Esta función normaliza cadenas opcionales y limita su longitud.

También existe:

```javascript
function boundedInteger(value, field, min, max) {
    const number = Number(value);

    if (
        !Number.isInteger(number) ||
        number < min ||
        number > max
    ) {
        throw new Error("TPV_INVALID_" + field);
    }

    return number;
}
```

### 2.3. Error típico

Utilizar conversiones implícitas sin comprobar el resultado.

Ejemplo incorrecto:

```javascript
const quantity = Number(payload.quantity) || 1;
```

Esto convierte valores inválidos en una cantidad aparentemente válida.

Por ejemplo, una cantidad cero termina convertida en uno.

La solución depende del contrato: si cero no está permitido, debe rechazarse explícitamente.

### 2.4. Solución profesional

```javascript
function validatePositiveQuantity(value) {
    const quantity = Number(value);

    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        throw new Error("TPV_INVALID_QUANTITY");
    }

    return quantity;
}
```

### 2.5. Ejercicio

Diseñar un contrato de entrada para:

- Cantidad de productos.
- Importe de pago.
- Identificador de sesión.
- Identificador de profesional.
- Clave de idempotencia.

Definir qué valores son válidos, cuáles se normalizan y cuáles deben rechazarse.

---

## Unidad 3. Gestión de errores y excepciones

### 3.1. Fundamento teórico

Un error técnico no debe convertirse silenciosamente en un resultado aparentemente correcto.

Tampoco debe exponerse información interna sensible al usuario.

Una arquitectura profesional diferencia:

- Error de validación.
- Error de autorización.
- Error de infraestructura.
- Error de integración.
- Error de persistencia.
- Resultado pendiente.
- Resultado desconocido.
- Error que requiere conciliación.

### 3.2. Ejemplo real

`src/backend/tpv/tpvError.js`

```javascript
export function normalizeTpvError(
    error,
    fallbackCode = "TPV_OPERATION_FAILED"
) {
    const message = typeof error?.message === "string"
        ? error.message.trim()
        : "";

    const messageIsCode = SAFE_ERROR_CODE.test(message);

    const candidateCode = typeof error === "string"
        ? (SAFE_ERROR_CODE.test(error.trim()) ? error.trim() : "")
        : error?.code || (messageIsCode ? message : "");

    const code = SAFE_ERROR_CODE.test(String(candidateCode || ""))
        ? String(candidateCode)
        : fallbackCode;

    return {
        code,
        userMessage: "No se pudo completar la operación TPV.",
        technicalDetail: code,
        retryable: false,
    };
}
```

La implementación completa incorpora más campos de diagnóstico.

### 3.3. Buena práctica

El backend registra información técnica y devuelve al frontend una respuesta controlada.

No debe enviar al navegador:
- Tokens.
- Credenciales.
- Respuestas privadas de proveedores.
- Trazas internas completas.
- Datos sensibles innecesarios.

### 3.4. Error típico

```javascript
try {
    await saveSale();
} catch (error) {
    console.log(error);
    return { success: true };
}
```

Esto es un fallo crítico: el sistema comunica éxito cuando no tiene evidencia de persistencia.

### 3.5. Ejercicio

Diseñar un catálogo de errores para:

- Venta no registrada.
- Pago pendiente.
- Venta persistida con ledger incompleto.
- Sesión cerrada.
- Permisos insuficientes.
- Error de comunicación.
- Resultado desconocido.

---

# BLOQUE II. ARQUITECTURA DE SOFTWARE

## Unidad 4. Separación Frontend, Controlador, Backend y Repositorio

### 4.1. Fundamento teórico

Una arquitectura por capas distribuye las responsabilidades.

En Marian Madrid debemos distinguir:

**Frontend**
Presenta información, recoge acciones y gestiona el estado visual.

**Controlador**
Interpreta los mensajes y coordina las operaciones.

**Backend**
Aplica reglas de negocio, permisos y validaciones.

**Repositorio**
Centraliza las operaciones de persistencia y concurrencia.

**CMS**
Almacena las entidades y registros del sistema.

### 4.2. Ejemplo real

Flujo de una venta:

```text
#htmlTPV.txt
      |
      | SALE_REGISTER
      v
tpvPageController.js
      |
      | registrarVenta()
      v
tpvVentas.web.js
      |
      | insertItem / updateItem
      v
tpvRepository.js
      |
      v
dataAccess.js
      |
      v
Wix CMS
```

### 4.3. Error típico

Implementar reglas de negocio en el HTML Component.

Ejemplo:

```javascript
if (user.role === "ADMIN") {
    saveSale();
}
```

Esto no constituye autorización.

El usuario puede manipular el frontend o invocar directamente una operación expuesta.

### 4.4. Solución profesional

El frontend puede ocultar botones según las capacidades recibidas.

Sin embargo, cada WebMethod debe comprobar los permisos en servidor.

En Marian Madrid, `tpvPermisos.web.js` devuelve capacidades para la interfaz y `backend/security.js` contiene los mecanismos de autorización.

### 4.5. Ejercicio

Reconstruir el flujo de:

- Apertura de caja.
- Venta.
- Movimiento de efectivo.
- Ticket X (consulta de control sin cierre).
- Cierre Z.

Identificar qué módulo debe ser responsable de cada validación.

---

## Unidad 5. Contratos de comunicación entre módulos

### 5.1. Fundamento teórico

Dos módulos pueden estar correctamente programados de manera independiente y, aun así, no funcionar juntos.

La causa puede ser una incompatibilidad contractual.

Un contrato define:

- Nombre de operación.
- Parámetros.
- Tipos de datos.
- Respuesta.
- Estados.
- Errores.
- Versión del protocolo.

### 5.2. Ejemplo real

En `tpvPageController.js` se declara una lista de mensajes:

```javascript
const REQUEST_TYPES = Object.freeze([
    "CASHIER_STATE",
    "SESSION_OPEN",
    "SALE_VALIDATE",
    "SALE_REGISTER",
    "SALE_READBACK",
    "CASH_MOVEMENT",
    "PARTIAL_CASH_COUNT",
    "REFUND",
    "TICKET_X",
    "TICKET_Z",
    "SESSION_SUMMARY",
]);
```

El controlador utiliza un `switch` para despachar las operaciones.

### 5.3. Error típico

Añadir un mensaje al frontend y olvidar implementarlo en el controlador.

O añadir el mensaje al controlador y olvidar que el puente debe permitirlo.

### 5.4. Solución profesional

Mantener una matriz contractual:

| Operación | Widget | Controlador | Backend | Respuesta |
|---|---|---|---|---|
| SALE_VALIDATE | Sí | Sí | Sí | SALE_VALIDATE_RES |
| SALE_REGISTER | Sí | Sí | Sí | SALE_REGISTER_RES |
| SALE_READBACK | Sí | Sí | Sí | SALE_READBACK_RES |
| REFUND | Contrato previsto | Bloqueado expresamente | No acreditado | Pendiente |
| TICKET_Z | Sí | Sí | Sí | TICKET_Z_RES |

La existencia del mensaje no demuestra que la funcionalidad esté implementada.

### 5.5. Ejercicio

Crear un test automatizado que compare:

1. Mensajes declarados.
2. Mensajes admitidos por el bridge.
3. Casos del controlador.
4. WebMethods asociados.
5. Tipos de respuesta.

---

## Unidad 6. Modularidad y dependencias

### 6.1. Fundamento teórico

Un proyecto modular no es simplemente un proyecto con muchos archivos.

Los módulos deben tener responsabilidades coherentes y dependencias controladas.

Una arquitectura deficiente puede tener cientos de archivos y continuar siendo monolítica.

### 6.2. Ejemplo real

Marian Madrid dispone de módulos especializados:

- `tpvVentas.web.js`
- `tpvCaja.web.js`
- `tpvCierres.web.js`
- `tpvRepository.js`
- `tpvCierresCore.js`
- `tpvUtils.js`
- `tpvError.js`

Por ejemplo, `tpvCierresCore.js` calcula los resúmenes de sesión y consulta los datos a través del repositorio.

### 6.3. Error típico

Crear dependencias circulares:

```text
ventas -> caja
caja -> cierres
cierres -> ventas
```

Esto complica la inicialización, las pruebas y el razonamiento sobre el sistema.

### 6.4. Solución profesional

Mantener una dirección de dependencias:

```text
WebMethods
    |
    v
Core / Domain
    |
    v
Repository / Data Access
    |
    v
CMS / Wix APIs
```

Los módulos de dominio no deberían depender de la interfaz gráfica.

### 6.5. Ejercicio

Construir el grafo de dependencias de todos los módulos TPV y detectar:

- Ciclos.
- Importaciones innecesarias.
- Funciones repetidas.
- Responsabilidades mal ubicadas.

---

# BLOQUE III. FRONTEND PROFESIONAL

## Unidad 7. Gestión de estado y asincronía

### 7.1. Fundamento teórico

Una interfaz compleja necesita un estado coherente.

No basta con cambiar el contenido de un botón o mostrar una notificación.

Hay que controlar:
- Estado de conexión.
- Estado de sesión.
- Carrito.
- Cotización.
- Pagos.
- Operaciones pendientes.
- Errores.
- Resultados desconocidos.

### 7.2. Ejemplo real

En `#htmlTPV.txt`:

```javascript
const paymentReady =
    state.saleQuote?.catalogVerified === true &&
    state.saleQuote?.taxVerified === true &&
    state.saleQuote?.commercialRecordReady === true &&
    state.operationalWritesAvailable === true &&
    state.capabilities.acceptPayment === true;
```

La interfaz calcula si puede aceptar pagos.

### 7.3. Qué está bien

La decisión depende de varias condiciones de negocio, no únicamente de que el usuario pulse un botón.

### 7.4. Qué debemos vigilar

Una condición visual no sustituye la validación del backend.

El estado puede quedar obsoleto entre la carga de la pantalla y la ejecución de la operación.

### 7.5. Solución profesional

El frontend controla la experiencia de usuario.

El backend vuelve a comprobar:
- Identidad.
- Permisos.
- Sesión.
- Datos comerciales.
- Estado de la operación.
- Capacidad de escritura.

### 7.6. Ejercicio

Diseñar una máquina de estados para una venta:

```text
CARRITO
   |
   v
VALIDANDO
   |
   v
VALIDADA
   |
   v
REGISTRANDO
   |
   +------> PENDIENTE
   |
   +------> RECONCILIACION
   |
   v
CONFIRMADA
```

Definir las transiciones permitidas y las acciones prohibidas en cada estado.

---

## Unidad 8. Comunicación asíncrona y postMessage

### 8.1. Fundamento teórico

Un HTML Component de Wix se comunica con la página mediante mensajes.

Esta comunicación es asíncrona.

No se debe asumir que una solicitud genera inmediatamente una respuesta.

Hay que controlar:
- Identificador de petición.
- Tipo de mensaje.
- Tipo de respuesta.
- Tiempo de espera.
- Versión de protocolo.
- Validación del mensaje.
- Destrucción del puente.

### 8.2. Ejemplo real

`#htmlTPV.txt`

```javascript
function call(type, payload, responseType) {
    return new Promise((resolve, reject) => {
        const id = "req-" + crypto.randomUUID().replace(/-/g, "");

        const handler = (event) => {
            if (event.source !== window.parent) return;

            const data = event.data || {};

            if (
                data.type !== responseType ||
                (data.messageId !== id && data.requestId !== id)
            ) {
                return;
            }

            // Procesamiento de la respuesta
        };

        window.addEventListener("message", handler);

        // Envío al controlador
        postToParent({
            type,
            payload,
            messageId: id,
            version: 1
        });
    });
}
```

El código real también incorpora limpieza de listeners, timeout y normalización de errores.

### 8.3. Error típico

No retirar los listeners después de recibir una respuesta.

Consecuencias:
- Fugas de memoria.
- Procesamiento duplicado.
- Respuestas asociadas incorrectamente.
- Comportamientos imprevisibles tras varias operaciones.

### 8.4. Solución profesional

Mantener un ciclo de vida completo:

```text
CREAR PETICIÓN
      |
      v
REGISTRAR LISTENER
      |
      v
ENVIAR MENSAJE
      |
      v
RECIBIR RESPUESTA
      |
      v
VALIDAR IDENTIFICADOR
      |
      v
LIMPIAR LISTENER Y TIMEOUT
      |
      v
RESOLVER O RECHAZAR
```

### 8.5. Ejercicio

Simular:
- Respuesta correcta.
- Respuesta duplicada.
- Respuesta de otra petición.
- Respuesta tardía.
- Timeout.
- Destrucción del componente.

---

## Unidad 9. Seguridad del puente y confianza entre ventanas

### 9.1. Fundamento teórico

`postMessage` puede convertirse en un punto de entrada para mensajes no autorizados.

La seguridad requiere verificar el origen cuando el transporte lo permite, validar el tipo de mensaje y limitar el contenido.

En cualquier caso, la autorización de negocio debe residir en el servidor.

### 9.2. Ejemplo real

`src/public/widgetBridge.js`

El proyecto incorpora:

- Allowlist de mensajes.
- Control de versiones.
- Límites de tamaño.
- Límites de complejidad.
- Política de origen.
- Identificador de bridge.

También contempla una particularidad del transporte Wix HtmlComponent: su contrato documentado expone `event.data`, pero no permite tratar `event.origin` como una propiedad autenticadora equivalente a un MessageEvent convencional.

### 9.3. Error típico

Utilizar:

```javascript
window.addEventListener("message", (event) => {
    executeBusinessOperation(event.data);
});
```

Sin comprobar el emisor, el formato, el tipo de mensaje ni la autorización.

### 9.4. Solución profesional

Aplicar validaciones en varias capas:

1. Identidad del transporte.
2. Validación del protocolo.
3. Allowlist de operaciones.
4. Validación de parámetros.
5. Autorización en backend.
6. Registro de auditoría.

### 9.5. Ejercicio

Realizar una auditoría de todos los mensajes del widget y determinar qué validaciones se ejecutan antes de llegar al WebMethod.

---

# BLOQUE IV. BACKEND Y PERSISTENCIA

## Unidad 10. WebMethods y autorización

### 10.1. Fundamento teórico

El backend es la autoridad sobre las operaciones de negocio.

El frontend nunca debe decidir por sí solo si un usuario puede:
- Cobrar.
- Abrir una caja.
- Cerrar una sesión.
- Consultar datos privados.
- Registrar movimientos.
- Realizar devoluciones.

### 10.2. Ejemplo real

`src/backend/tpv/tpvVentas.web.js`

```javascript
export const validarVentaBorrador = webMethod(
    Permissions.Anyone,
    async (venta = {}) => {
        const traceId = makeTraceId("tpv-sale-prepare");

        try {
            // Autenticación técnica y atribución; no autoriza por rol/staff.
            await resolveTpvContext(traceId);
            // Preparación y validación de venta
        } catch (error) {
            return preparationFailure(error, traceId);
        }
    }
);
```

En la TPV actual se separan dos responsabilidades:

- Wix nativo controla quién puede abrir la página y qué roles tienen acceso.
- El WebMethod admite `Permissions.Anyone` para colaboradores `USER` y miembros `MEMBER`; el contexto central exige token activo para autenticar/atribuir, pero no vuelve a filtrar por rol de staff o `MapaStaff`.

### 10.3. Error típico

Confiar únicamente en `Permissions.SiteMember` para decidir quién puede realizar una operación administrativa.

Ser miembro del sitio no implica ser administrador.

### 10.4. Solución profesional

Para la TPV, no duplicar los roles de página con un filtro de staff en backend. En otros WebMethods administrativos, aplicar el permiso de servidor específico que corresponda; ser miembro no equivale por sí solo a ser administrador.

### 10.5. Ejercicio

Revisar todos los WebMethods y crear una tabla:

| Operación | SiteMember | Rol requerido | Validación de sesión |
|---|---|---|---|
| Consultar caja | Sí | Operador | Según operación |
| Registrar venta | Sí | Operador | Sí |
| Apertura | Sí | Admin | Sí |
| Cierre Z | Sí | Admin | Sí |
| Devolución | Pendiente | Pendiente | Pendiente |

---

## Unidad 11. Acceso a datos y abstracción de persistencia

### 11.1. Fundamento teórico

Las operaciones CMS no deberían dispersarse indiscriminadamente por todo el proyecto.

Una capa de acceso a datos permite:
- Centralizar consultas.
- Aplicar validaciones.
- Controlar permisos elevados.
- Unificar errores.
- Gestionar consistencia.
- Aplicar políticas de escritura.

### 11.2. Ejemplo real

`src/backend/dataAccess.js`

```javascript
export const CONSISTENCY = Object.freeze({
    STRONG: Object.freeze({ consistentRead: true }),
    EVENTUAL: Object.freeze({}),
});
```

La capa central utiliza operaciones elevadas mediante `@wix/essentials` y aplica políticas de acceso antes de las mutaciones.

### 11.3. Error típico

Llamar directamente a las APIs de persistencia desde cada WebMethod, reproduciendo las mismas comprobaciones en distintos archivos.

### 11.4. Solución profesional

Centralizar el acceso y definir operaciones específicas:

```text
WebMethod
    |
    v
Reglas de negocio
    |
    v
Repository
    |
    v
Data Access
    |
    v
Wix Data
```

No debe confundirse una abstracción centralizada con un repositorio que oculta errores o devuelve resultados ficticios.

### 11.5. Ejercicio

Identificar todas las escrituras TPV y comprobar que respetan las políticas de `dataAccessPolicy.js`.

---

## Unidad 12. Consistencia de datos y concurrencia

### 12.1. Fundamento teórico

Dos operadores pueden intentar modificar simultáneamente una misma sesión.

Una comprobación previa no garantiza que el estado siga siendo válido cuando se escribe.

Este problema se conoce como race condition.

### 12.2. Ejemplo real

`src/backend/tpv/tpvRepository.js`

El proyecto implementa locks mediante registros de `ControlOperativo` y actualizaciones condicionales.

Ejemplo simplificado:

```javascript
const condition = {
    controlType: { $eq: controlType },
    version: { $eq: version },
    status: { $eq: record.status },
};

const patched = await bulkPatchItems(
    collection,
    [lockId],
    [[
        {
            fieldPath: "status",
            action: "SET_FIELD",
            value: "ACTIVE"
        },
        {
            fieldPath: "version",
            action: "INCREMENT_FIELD",
            value: 1
        }
    ]],
    { condition: { filter: condition } }
);
```

La operación depende de que la actualización condicional consiga modificar el registro.

### 12.3. Error típico

```javascript
const session = await getSession();

if (session.status === "ABIERTA") {
    await closeSession(session);
}
```

Dos peticiones pueden superar simultáneamente la comprobación.

### 12.4. Solución profesional

Utilizar mecanismos de concurrencia adecuados:
- Compare-and-swap.
- Versionado.
- Locks con expiración.
- Claves deterministas.
- Recuperación de locks.
- Verificación de propiedad del lock.

### 12.5. Ejercicio

Simular dos peticiones concurrentes intentando cerrar la misma sesión.

Resultado esperado: una sola consigue ejecutar la operación.

---

# BLOQUE V. SISTEMAS ECONÓMICOS Y TPV

## Unidad 13. Aritmética monetaria exacta

### 13.1. Fundamento teórico

Los valores monetarios no deben acumularse utilizando decimales binarios sin control.

JavaScript utiliza IEEE 754 para los números de punto flotante.

Por tanto, operaciones aparentemente sencillas pueden generar pequeñas diferencias.

### 13.2. Ejemplo real

El proyecto utiliza importes en unidades menores:

```javascript
const amountMinor = toMinorUnits(
    originalPayment.importeAplicado,
    "TPV_CASH_PAYMENT_AMOUNT"
);
```

Y posteriormente los almacena como `amountMinor`.

### 13.3. Error típico

```javascript
const total = 0.1 + 0.2;
```

El resultado no representa exactamente 0,30 en la aritmética binaria.

### 13.4. Solución profesional

Trabajar en céntimos:

```javascript
const priceMinor = 1050;
const quantity = 3;

const totalMinor = priceMinor * quantity;
```

Resultado:

```text
3150 céntimos = 31,50 €
```

Los cálculos de impuestos deben respetar además las reglas de redondeo correspondientes.

### 13.5. Ejercicio

Diseñar una batería de pruebas para:
- 0,01 €.
- 0,10 €.
- 12,50 €.
- 1.234,56 €.
- Importes con IVA incluido.
- Descuentos.
- Devoluciones parciales.

---

## Unidad 14. Idempotencia y operaciones económicas

### 14.1. Fundamento teórico

Una petición puede repetirse por:
- Doble clic.
- Timeout.
- Fallo de conexión.
- Reintento automático.
- Recarga de pantalla.
- Respuesta perdida.

Una venta no debe duplicarse por repetición de una petición.

La idempotencia permite reconocer una operación ya iniciada o registrada.

### 14.2. Ejemplo real

`#htmlTPV.txt`

```javascript
async function keyedAction(
    keyPrefix,
    type,
    payload,
    responseType
) {
    const storageKey = "tpv_key_" + keyPrefix;
    const fingerprintKey = storageKey + "_fingerprint";

    const fingerprint = JSON.stringify(payload);

    let key = sessionStorage.getItem(storageKey);

    // Recuperación de una operación anterior
    // antes de generar otra clave.

    if (!key) {
        key = keyPrefix + "_" +
            crypto.randomUUID().replace(/-/g, "");

        sessionStorage.setItem(storageKey, key);
    }

    const fullPayload = Object.assign({}, payload, {
        idempotencyKey: key
    });

    return call(type, fullPayload, responseType);
}
```

La implementación completa contempla lectura de la operación anterior cuando cambia el carrito.

### 14.3. Error típico

Generar una clave nueva en cada reintento.

Esto hace que el backend pueda interpretar el reintento como una nueva venta.

### 14.4. Solución profesional

La clave debe mantenerse estable durante los reintentos de una misma operación.

El servidor debe:
- Reconocer la clave.
- Comprobar la huella de la petición.
- Devolver el resultado anterior cuando corresponda.
- Rechazar reutilizaciones incompatibles.
- Permitir conciliación.

### 14.5. Ejercicio

Simular una venta que:
1. Llega al backend.
2. Se persiste.
3. Pierde la respuesta.
4. Se reintenta con la misma clave.
5. Se consulta mediante lectura posterior.

El resultado debe ser una única venta.

---

## Unidad 15. Consistencia entre pedido, pago y ledger

### 15.1. Fundamento teórico

Una venta económica puede requerir varias operaciones independientes:

1. Registrar el pedido.
2. Confirmar el pago.
3. Registrar el movimiento económico.
4. Registrar la auditoría.
5. Marcar la operación como reconciliada.

No debe asumirse que todas las operaciones se ejecutan en una única transacción atómica.

### 15.2. Ejemplo real

`src/backend/tpv/tpvVentas.web.js`

La función `persistSaleCashPayment()` sigue una secuencia explícita.

Primero marca el inicio:

```javascript
writeStatus: "STARTED",
confirmed: false,
```

Después registra el pago nativo y crea el movimiento del ledger.

Finalmente actualiza la transacción:

```javascript
status: "CONFIRMADA",
requiresReconciliation: false,
draftOrderReason: null,
```

### 15.3. Error típico

Considerar que una venta está completamente confirmada porque existe un pedido Wix.

Un pedido no demuestra por sí solo que el cobro y el ledger estén reconciliados.

### 15.4. Solución profesional

Utilizar una máquina de estados persistente.

```text
VENTA INICIADA
      |
      v
PEDIDO REGISTRADO
      |
      v
PAGO CONFIRMADO
      |
      v
LEDGER REGISTRADO
      |
      v
AUDITORÍA REGISTRADA
      |
      v
RECONCILIADA
```

Cualquier fallo intermedio debe conservar información suficiente para recuperar la operación.

### 15.5. Ejercicio

Simular un fallo después de confirmar el pago, pero antes de insertar el movimiento del ledger.

Diseñar el procedimiento de recuperación sin duplicar el cobro.

---

## Unidad 16. Ledgers, trazabilidad y registros inmutables

### 16.1. Fundamento teórico

Un ledger es un registro de movimientos económicos.

No debe tratarse como una tabla donde se modifican libremente los movimientos históricos.

Hay que diferenciar:
- Registro original.
- Rectificación.
- Devolución.
- Conciliación.
- Proyección del estado actual.

### 16.2. Ejemplo real

El repositorio incorpora operaciones como:

```javascript
insertTpvEvent(
    TPV_COLLECTIONS.PAGOS,
    current._id + ":PAYMENT:EFECTIVO",
    {
        sessionId: current.sessionId,
        saleId: current._id,
        orderId: current.orderId,
        paymentId: payment.paymentId,
        paymentMethod: "EFECTIVO",
        amountMinor,
    }
);
```

La clave determinista permite evitar que un mismo movimiento se registre varias veces.

### 16.3. Error típico

Editar el importe de una venta histórica para corregir un error.

Esto destruye la trazabilidad del movimiento original.

### 16.4. Solución profesional

Conservar el registro original y generar un movimiento corrector vinculado al original.

### 16.5. Ejercicio

Diseñar un modelo de datos para una devolución parcial que conserve:
- Venta original.
- Motivo.
- Importe.
- Operador.
- Fecha.
- Referencia de pago.
- Movimiento corrector.

---

## Unidad 17. Cierres de caja y conciliación

### 17.1. Fundamento teórico

El cierre de caja no es simplemente sumar ventas.

Debe diferenciar:
- Ventas brutas.
- Descuentos.
- Devoluciones.
- Cobros por medio de pago.
- Entradas y salidas.
- Efectivo inicial.
- Efectivo esperado.
- Efectivo contado.
- Diferencias.

### 17.2. Ejemplo real

`src/backend/tpv/tpvCierresCore.js`

```javascript
totals.netSalesMinor =
    totals.grossSalesMinor -
    totals.totalRefundsMinor;

totals.totalCollectedMinor =
    totals.cashMinor +
    totals.cardMinor +
    totals.bizumMinor +
    totals.bonoMinor +
    totals.giftCardMinor +
    totals.otherMinor;

totals.expectedCashMinor =
    totals.openingCashMinor +
    totals.cashMinor +
    totals.cashInMinor -
    totals.cashOutMinor;

totals.reconciliationOk =
    totals.totalCollectedMinor === totals.netSalesMinor;
```

### 17.3. Observación pedagógica

La estructura de cálculo es correcta como modelo de conciliación, pero debemos estudiar también la validación de los registros de entrada.

En el código actual, algunos acumuladores convierten valores mediante `Number(value || 0)` sin aplicar en todos los casos una validación de entero seguro antes de sumarlos.

Es una oportunidad concreta de mejora.

### 17.4. Solución profesional

Centralizar la validación de importes almacenados:

```javascript
function assertMinorUnits(value, code) {
    if (!Number.isSafeInteger(value) || value < 0) {
        throw new Error(code);
    }

    return value;
}
```

Y utilizarla antes de agregar importes a los totales.

### 17.5. Ejercicio

Crear una sesión con:
- Apertura: 100 €.
- Ventas en efectivo: 150 €.
- Entradas: 20 €.
- Salidas: 30 €.
- Devoluciones en efectivo: 10 €.

Calcular el efectivo esperado y contrastarlo con el efectivo contado.

Documentar cómo deben reflejarse las devoluciones en la conciliación.

---

# BLOQUE VI. INTEGRACIONES WIX

## Unidad 18. Diferencia entre integración prevista e integración funcional

### 18.1. Fundamento teórico

Una interfaz puede contemplar funcionalidades que todavía no tienen backend operativo.

Esto no constituye necesariamente un error.

El error consiste en confundir:
- Botón implementado.
- Contrato declarado.
- WebMethod existente.
- Integración conectada.
- Operación validada en Runtime.

### 18.2. Ejemplo real

En `tpvPageController.js`:

```javascript
case "REFUND":
    throw new Error("TPV_REFUND_DISABLED");
```

El contrato de comunicación contempla la devolución, pero el controlador la deshabilita expresamente.

### 18.3. Enseñanza

No debemos marcar una funcionalidad como implementada simplemente porque exista su mensaje o su botón.

### 18.4. Ejercicio

Clasificar los medios de pago y las operaciones del TPV:

- EFECTIVO.
- TARJETA.
- BIZUM.
- BONO.
- TARJETA_REGALO.
- OTROS.
- DEVOLUCIÓN.
- CIERRE Z.

Determinar cuáles tienen implementación real, cuáles tienen contrato y cuáles necesitan integración.

---

## Unidad 19. Integración con Wix Data, eCommerce y Bookings

### 19.1. Fundamento teórico

Wix ofrece APIs especializadas.

No conviene sustituir innecesariamente las operaciones nativas por implementaciones propias.

Hay que comprender:
- Catálogo.
- Pedidos.
- Pagos.
- Reservas.
- Clientes.
- Personal.
- CMS propio.

### 19.2. Ejemplo real

`tpvVentas.web.js`

El comentario de `validarVentaBorrador()` establece expresamente que los precios y los impuestos enviados por el cliente se ignoran.

El backend prepara la venta mediante el catálogo y el cálculo fiscal de Wix.

```javascript
const prepared = await prepareTpvSaleCatalog(
    venta?.lineas
);
```

Después valida los datos calculados en servidor.

### 19.3. Error típico

Aceptar el precio enviado desde el navegador como precio definitivo.

```javascript
const total = payload.totalVenta;
```

Esto permite que un cliente manipule el importe.

### 19.4. Solución profesional

Obtener el precio desde la fuente canónica y validar los importes en servidor.

### 19.5. Ejercicio

Diseñar una venta que combine:
- Un servicio.
- Un producto.
- Una variante.
- Una cantidad.
- Un desglose fiscal.

Identificar qué datos deben proceder del catálogo y cuáles pueden proceder del usuario.

---

## Unidad 20. Configuración y separación de entornos

### 20.1. Fundamento teórico

Un sistema debe poder probarse sin afectar a datos productivos.

Sin embargo, no debe confundirse una prueba con una operación real.

La separación de entornos debe estar basada en una configuración verificable, no en suposiciones.

### 20.2. Ejemplo real

El proyecto contiene políticas de ejecución en `backend/internalConfig.js`.

También dispone de metadatos de registros para diferenciar la naturaleza de las operaciones.

### 20.3. Error típico

Utilizar una variable genérica de prueba que desactive indiscriminadamente todas las operaciones.

Esto dificulta validar los flujos reales en Preview.

### 20.4. Solución profesional

Separar:
- Entorno.
- Naturaleza del registro.
- Estado de integración.
- Activación de capacidades.
- Cumplimiento productivo.

Las operaciones de pruebas deben poder ejecutarse de extremo a extremo sin realizar cobros reales.

### 20.5. Ejercicio

Diseñar una matriz de capacidades para:
- Desarrollo.
- Preview.
- Producción.

Distinguir pagos simulados, pagos manuales, cobros reales y emisión fiscal.

---

# BLOQUE VII. CALIDAD Y PRUEBAS

## Unidad 21. Pruebas unitarias, integración y E2E

### 21.1. Fundamento teórico

No todas las pruebas demuestran lo mismo.

**Unitarias:** comprueban funciones aisladas.

**Integración:** comprueban la interacción entre módulos.

**E2E:** comprueban el flujo completo desde la interfaz hasta la persistencia.

### 21.2. Ejemplo real

`package.json` define:

```json
{
  "scripts": {
    "test": "node --no-warnings --loader ./src/backend/tests/loader.mjs ./src/backend/tests/run-all.mjs",
    "test:layer1": "node --no-warnings --loader ./src/backend/tests/loader.mjs ./src/backend/tests/run-layer1.mjs",
    "test:layer2": "node --no-warnings --loader ./src/backend/tests/loader.mjs ./src/backend/tests/run-layer2.mjs",
    "lint": "eslint ."
  }
}
```

El proyecto separa capas de pruebas.

### 21.3. Error típico

Afirmar que una venta funciona en Wix porque una prueba unitaria devuelve el resultado esperado.

### 21.4. Solución profesional

Documentar el nivel de comprobación:

- [Verificado en código].
- [Ejecutado offline].
- [Ejecutado en Runtime/Preview].
- [No comprobado].

### 21.5. Ejercicio

Construir una matriz de pruebas para una venta:

| Prueba | Capa |
|---|---|
| Normalización de líneas | Unitaria |
| Cálculo de importes | Unitaria |
| Validación de WebMethod | Integración |
| Escritura en CMS | Runtime |
| Venta completa desde widget | E2E |
| Reintento de venta | E2E |
| Conciliación tras fallo | E2E |

---

## Unidad 22. Pruebas negativas y recuperación de errores

### 22.1. Fundamento teórico

Un sistema profesional no se prueba únicamente cuando todo sale bien.

Hay que comprobar qué sucede cuando algo falla.

### 22.2. Casos prácticos del TPV

1. Doble clic en registrar venta.
2. Timeout después de persistir.
3. Pérdida de conexión durante el pago.
4. Error al insertar el ledger.
5. Sesión cerrada mientras se registra una operación.
6. Dos operadores trabajando simultáneamente.
7. Clave de idempotencia reutilizada con datos distintos.
8. Fallo de auditoría.
9. Cierre Z repetido.
10. Consulta de una operación inexistente.

### 22.3. Error típico

Escribir tests que solo verifican que la función devuelve `SUCCESS`.

### 22.4. Solución profesional

Comprobar también:
- Número de registros creados.
- Integridad de referencias.
- Estado final.
- Ausencia de duplicados.
- Trazabilidad.
- Capacidad de recuperación.

### 22.5. Ejercicio

Diseñar una prueba de fallo entre la confirmación del pago y la escritura del ledger.

Demostrar que no se duplica el pago y que la venta queda identificada para conciliación.

---

## Unidad 23. Logs, observabilidad y trazabilidad

### 23.1. Fundamento teórico

Los logs permiten reconstruir lo ocurrido en producción o durante una prueba.

Un sistema sin trazabilidad obliga a investigar a ciegas.

### 23.2. Ejemplo real

El proyecto utiliza `traceId` y el módulo `backend/logger.js`.

También registra errores del bridge:

```javascript
console.error("[TPV] Widget bridge error", {
    code: String(error?.code || "WIDGET_BRIDGE_ERROR"),
    controllerBuild: CONTROLLER_BUILD,
    bridgeId: String(error?.bridgeId || ""),
    receivedType: detail.receivedType || null,
    attemptedType: detail.attemptedType || null,
});
```

### 23.3. Error típico

Registrar indiscriminadamente objetos completos que pueden contener datos personales o información sensible.

### 23.4. Solución profesional

Registrar:
- Identificador de operación.
- Trace ID.
- Módulo.
- Código de error.
- Estado.
- Referencias necesarias.
- Tiempo de ejecución.

Evitar datos sensibles innecesarios.

### 23.5. Ejercicio

Reconstruir una venta utilizando únicamente sus identificadores de trazabilidad y los registros de auditoría.

---

# BLOQUE VIII. INGENIERÍA Y MANTENIMIENTO

## Unidad 24. Refactorización sin regresiones

### 24.1. Fundamento teórico

Refactorizar significa mejorar la estructura interna sin cambiar el comportamiento funcional esperado.

Una refactorización profesional necesita:
1. Comprender el comportamiento existente.
2. Identificar responsabilidades.
3. Definir pruebas de protección.
4. Realizar cambios pequeños.
5. Ejecutar regresiones.
6. Comparar resultados.

### 24.2. Ejemplo real

La duplicación de normalización de líneas de venta entre `SALE_VALIDATE` y `SALE_REGISTER` es un candidato adecuado.

### 24.3. Error típico

Reescribir todo el controlador porque parece demasiado extenso.

Esto introduce demasiadas variables al mismo tiempo.

### 24.4. Solución profesional

Extraer una responsabilidad cada vez y comprobar que el contrato no cambia.

### 24.5. Ejercicio

Refactorizar la normalización de ventas manteniendo exactamente:
- Los mismos campos de entrada.
- Los mismos códigos de error.
- Los mismos tipos de respuesta.
- El mismo comportamiento esperado.

---

## Unidad 25. Gestión de deuda técnica y documentación

### 25.1. Fundamento teórico

La deuda técnica no consiste únicamente en código antiguo.

También incluye:
- Funcionalidades sin conectar.
- Contratos incompletos.
- Documentación desactualizada.
- Duplicidades.
- Pruebas ausentes.
- Dependencias innecesarias.
- Decisiones no justificadas.

### 25.2. Ejemplo real

El proyecto contiene documentación de auditoría, consolidación y estado operativo.

La auditoría del 29/11/2026 distingue expresamente las pruebas offline del Runtime E2E.

### 25.3. Error típico

Actualizar el código sin actualizar el mapa de módulos, los contratos y la documentación.

### 25.4. Solución profesional

Cada cambio relevante debe actualizar:
- Código.
- Pruebas.
- Contratos.
- Documentación.
- Estado de validación.
- Registro de decisiones.

### 25.5. Ejercicio

Documentar una nueva funcionalidad siguiendo el flujo completo de implementación, pruebas y despliegue.

---

# BLOQUE IX. GESTIÓN DEL TRABAJO CON GITHUB ISSUES

## Unidad 26. GitHub Issues: planificación, seguimiento y cierre del trabajo

### 26.1. Fundamento teórico

Una Issue es una unidad de seguimiento dentro de un repositorio. Describe un problema, una mejora, una tarea técnica, una investigación o una decisión que necesita trabajo y trazabilidad.

Una Issue no es:
- El código que resuelve el problema.
- Una prueba de que el problema ya está corregido.
- Un sustituto de una Pull Request.
- Un documento genérico donde acumular tareas sin criterios de finalización.

Su función es convertir una necesidad en trabajo comprensible, asignable, priorizable y verificable.

### 26.2. ¿Para qué se crean?

Se crea una Issue cuando necesitamos dejar constancia de un trabajo que debe poder localizarse y seguirse. Los casos habituales son:

| Tipo | Para qué sirve | Ejemplo |
|---|---|---|
| Bug | Registrar un comportamiento incorrecto | El cierre Z calcula mal una diferencia |
| Mejora | Proponer una capacidad nueva | Añadir una consulta de reservas |
| Tarea técnica | Ejecutar un cambio interno concreto | Unificar la serialización de CajaActual |
| Investigación | Resolver una incertidumbre antes de decidir | Averiguar por qué falla el escáner de accesibilidad |
| Seguridad | Corregir o verificar un riesgo | Validar el emisor de mensajes del bridge |
| QA / E2E | Demostrar que un flujo funciona en su entorno | Probar ventas TPV desde Preview hasta CMS |
| Gobierno | Coordinar un control transversal | Auditoría global previa a despliegue |

La Issue debe explicar qué resultado se necesita y por qué importa. Si el trabajo es demasiado amplio, se divide en Issues más pequeñas y se relacionan entre sí.

### 26.3. Anatomía de una Issue bien redactada

Una Issue útil contiene:

1. **Título:** resultado o problema concreto, sin ambigüedad.
2. **Contexto:** qué sucede, dónde y bajo qué condiciones.
3. **Impacto:** qué riesgo, coste o limitación produce.
4. **Alcance:** qué se incluye y qué queda expresamente fuera.
5. **Criterios de aceptación:** condiciones observables que permiten afirmar que está terminada.
6. **Dependencias:** otras Issues, módulos o decisiones necesarias.
7. **Evidencias:** rutas, logs, capturas, commits, PR o resultados de pruebas.
8. **Prioridad y etiquetas:** facilitan ordenar y filtrar el trabajo.
9. **Responsable:** persona que coordina su resolución, si procede.

Los criterios de aceptación deben ser comprobables. «Revisar el TPV» es demasiado vago. «Ejecutar una venta de prueba en Preview, verificar pedido y movimiento de caja en Sandbox y demostrar que los datos LIVE no cambian» permite decidir objetivamente si el trabajo está terminado.

### 26.4. Cómo se trabaja con una Issue

El ciclo normal es:

```text
NECESIDAD / DEFECTO
        |
        v
CREAR ISSUE
        |
        v
DEFINIR ALCANCE Y ACEPTACIÓN
        |
        v
PRIORIZAR Y RESOLVER DEPENDENCIAS
        |
        v
CREAR RAMA DE TRABAJO
        |
        v
IMPLEMENTAR Y PROBAR
        |
        v
ABRIR PULL REQUEST
        |
        v
REVISAR DIFF Y RESULTADOS
        |
        v
INTEGRAR EN MAIN
        |
        v
VERIFICAR LOS CRITERIOS DE ACEPTACIÓN
        |
        v
CERRAR ISSUE
```

Pasos prácticos:

1. Buscar primero si ya existe una Issue equivalente. Se evita crear duplicados.
2. Crear una Issue nueva si el trabajo no está registrado.
3. Redactar el problema y los criterios de aceptación antes de implementar.
4. Establecer prioridad, etiquetas y dependencias.
5. Trabajar en una rama específica, evitando cambios ajenos al alcance.
6. Abrir una Pull Request (PR) con el cambio y enlazar la Issue.
7. Revisar el diff, los checks de CI y las pruebas pertinentes.
8. Integrar el cambio cuando cumpla las reglas del repositorio.
9. Verificar los criterios de aceptación en el nivel de entorno que corresponda.
10. Cerrar la Issue únicamente cuando el resultado comprometido esté acreditado.

### 26.5. Relación entre Issue, rama, commit y Pull Request

Son elementos distintos y complementarios:

- **Issue:** explica qué trabajo hay que realizar y cómo se sabrá que está terminado.
- **Rama:** espacio aislado donde se desarrolla el cambio.
- **Commit:** fotografía identificable de uno o varios cambios del código.
- **Pull Request:** propuesta para revisar e integrar esos cambios en otra rama, normalmente `main`.
- **CI:** comprobaciones automatizadas ejecutadas sobre el cambio.
- **Runtime / Preview:** entorno donde se verifica el comportamiento real de Wix cuando la prueba lo requiere.

Ejemplo de referencia en un commit o descripción de PR:

```text
Fixes #525
```

La referencia enlaza el cambio con la Issue. En GitHub, expresiones de cierre como `Fixes #525` pueden cerrar automáticamente la Issue al integrar la PR en la rama predeterminada. Debe utilizarse solo cuando esa PR resuelve realmente todos los criterios de aceptación. Si queda validación Runtime pendiente, es preferible usar una referencia no automática como `Refs #525` y mantener la Issue abierta.

### 26.6. Prioridad, etiquetas y estados

La prioridad expresa urgencia e impacto; no es lo mismo que el estado.

Una escala sencilla puede ser:

| Prioridad | Interpretación |
|---|---|
| P0 | Riesgo crítico o bloqueo transversal que requiere atención inmediata |
| P1 | Trabajo importante para una funcionalidad, seguridad o hito próximo |
| P2 | Trabajo necesario, pero sin urgencia crítica |
| P3 / P4 | Mejora o tarea de menor impacto |

Las etiquetas clasifican el trabajo por naturaleza o área, por ejemplo: `bug`, `enhancement`, `TPV`, `QA`, `security`, `documentation`. Los nombres concretos dependen de las etiquetas configuradas en el repositorio.

El estado responde a otra pregunta: ¿en qué punto está el trabajo? En GitHub, una Issue puede estar abierta o cerrada. La organización puede añadir estados de proyecto como pendiente, en curso o bloqueada. Una Issue abierta no significa necesariamente que nadie esté trabajando en ella; hay que consultar su actividad, asignación, PR y dependencias.

### 26.7. Cuándo cerrar, mantener abierta o cerrar como no planificada

**Cerrar como completada** cuando:
- Se ha entregado el resultado descrito.
- Se cumplen todos los criterios de aceptación.
- La PR o el cambio están integrados cuando corresponde.
- Se han ejecutado las pruebas exigidas y se ha adjuntado evidencia.
- No queda una validación esencial pendiente.

**Mantener abierta** cuando:
- El código está integrado, pero falta Runtime/Preview.
- La corrección es parcial.
- Queda recuperación de datos, conciliación o QA.
- Hay dependencias o criterios de aceptación sin resolver.

**Cerrar como no planificada** cuando se decide conscientemente no realizar el trabajo, explicando el motivo. Si una Issue es duplicada, debe enlazarse con la original y cerrarse como duplicada cuando la configuración lo permita. No se debe cerrar una tarea solo porque haya envejecido.

### 26.8. Ejemplos del repositorio Marian Madrid

Las Issues del repositorio permiten observar distintos niveles de trabajo:

- **#434 — auditoría P0 previa al despliegue:** Issue de control transversal. Coordina verificaciones de varias áreas; no sustituye las tareas concretas.
- **#525 — serialización/CAS de CajaActual:** tarea técnica específica sobre concurrencia y consistencia. Que el código esté integrado no demuestra por sí solo que el comportamiento esté validado en Runtime.
- **#435 — aislamiento Sandbox y E2E Runtime del TPV:** ejemplo de una Issue cuyo alcance se actualiza cuando una parte del trabajo (migración de código) ya se ha completado y la necesidad pendiente pasa a ser demostrar el aislamiento real de datos.
- **#520 — auditoría de automatizaciones Wix:** trabajo de operaciones y QA que requiere evidencias del entorno, no solo una revisión del código.

Estos ejemplos muestran por qué una Issue debe reflejar el estado real y por qué conviene separar la implementación de la validación.

### 26.9. Errores habituales al gestionar Issues

- Crear una Issue sin explicar el resultado esperado.
- Duplicar una tarea que ya existe.
- Agrupar diez problemas independientes en una sola Issue.
- Usar la prioridad como si fuera el estado.
- Cerrar una Issue porque se ha abierto una PR, aunque no esté integrada.
- Considerar que CI offline demuestra que Wix Runtime funciona.
- Marcar como resuelto un problema solo porque no se reproduce una vez.
- No enlazar PR, commit, pruebas ni evidencias.
- Mantener descripciones obsoletas después de cambiar el alcance.
- Cerrar tareas antiguas sin comprobar si siguen teniendo valor.

### 26.10. Solución profesional: criterios de cierre verificables

Antes de cerrar una Issue, responder:

1. ¿Se ha entregado exactamente el resultado descrito?
2. ¿Se cumplen todos los criterios de aceptación?
3. ¿Está integrado el cambio correcto en la rama objetivo?
4. ¿Qué pruebas se han ejecutado: unitarias, integración, CI o Runtime/Preview?
5. ¿Se ha registrado el SHA probado y la evidencia?
6. ¿Quedan dependencias, riesgos o tareas residuales?
7. ¿La documentación refleja el estado final?

En Marian Madrid se debe etiquetar la certeza de cada afirmación:

- **[Verificado en código]:** inspección del código o del diff; no demuestra ejecución.
- **[Ejecutado offline]:** pruebas automatizadas locales o CI; no demuestra integración real con Wix.
- **[Ejecutado en Runtime/Preview]:** flujo probado en el entorno Wix indicado, con evidencia.
- **[No comprobado]:** no existe evidencia suficiente para afirmarlo.

Una Issue puede estar parcialmente resuelta. En ese caso, se actualiza su descripción, se documenta lo que queda y se mantiene abierta o se crean Issues hijas vinculadas si el trabajo residual es independiente.

### 26.11. Ejercicio práctico

Crear una Issue ficticia para verificar una venta TPV en Preview.

Debe incluir:
- Título orientado al resultado.
- Contexto y riesgo.
- Alcance y exclusiones.
- Criterios de aceptación observables.
- Prioridad y etiquetas propuestas.
- Dependencias.
- Evidencias que deberán adjuntarse.

Después, simular el ciclo de trabajo:
1. Crear una rama.
2. Implementar un cambio pequeño.
3. Abrir una PR vinculada a la Issue.
4. Ejecutar CI.
5. Describir qué falta para validar Runtime.
6. Decidir justificadamente si se puede cerrar o debe permanecer abierta.

### 26.12. Criterio de evaluación

El alumno debe demostrar que sabe convertir una necesidad en una unidad de trabajo ejecutable, distinguir Issue/PR/commit/CI/Runtime y decidir el cierre basándose en criterios y evidencias, no en impresiones.

---

# 27. PROYECTO FINAL: AUDITORÍA PROFESIONAL DEL TPV

El alumno deberá auditar y reconstruir el flujo completo:

```text
HTML COMPONENT
      |
      v
WIDGET BRIDGE
      |
      v
TPV PAGE CONTROLLER
      |
      v
WEBMETHOD
      |
      v
VALIDACIÓN Y PERMISOS
      |
      v
REPOSITORIO
      |
      v
WIX DATA / ECOMMERCE
      |
      v
LEDGER Y AUDITORÍA
      |
      v
CIERRE DE CAJA
```

### Entregables obligatorios

1. Diagrama de arquitectura.
2. Mapa de dependencias.
3. Matriz de contratos.
4. Catálogo de errores.
5. Identificación de duplicidades.
6. Propuesta de refactorización.
7. Tests unitarios.
8. Tests de integración.
9. Pruebas E2E.
10. Informe de calidad y deuda técnica.

### Casos obligatorios

- Venta en efectivo.
- Venta pendiente.
- Reintento idempotente.
- Fallo de persistencia.
- Conciliación.
- Movimiento de caja.
- Arqueo parcial.
- Ticket X.
- Cierre Z.
- Recuperación tras fallo.

---

# 28. SISTEMA DE EVALUACIÓN

| Criterio | Peso |
|---|---:|
| Comprensión de arquitectura | 15 % |
| Calidad del código | 15 % |
| Contratos y validación | 15 % |
| Seguridad y permisos | 15 % |
| Persistencia e integridad | 15 % |
| Pruebas y recuperación | 15 % |
| Documentación y trazabilidad | 10 % |
| **Total** | **100 %** |

### Penalizaciones críticas

Se considerará suspenso técnico independientemente de la puntuación obtenida cuando exista:

- Una operación económica duplicable.
- Una autorización basada exclusivamente en frontend.
- Un resultado de éxito sin persistencia demostrada.
- Pérdida de trazabilidad de movimientos económicos.
- Una inconsistencia que permita cerrar una caja con datos corruptos.
- Un error crítico ocultado mediante valores predeterminados.

---

# 29. REGLAS DE ORO DEL DESARROLLADOR PROFESIONAL

1. Que funcione no significa que esté bien diseñado.
2. El frontend nunca es la autoridad de negocio.
3. El backend debe validar todo lo que recibe.
4. Una operación económica necesita identidad e idempotencia.
5. Los importes se calculan con unidades menores.
6. Los errores deben ser explícitos y trazables.
7. Un timeout no demuestra que una operación haya fallado.
8. Los datos históricos deben conservar su trazabilidad.
9. Los módulos deben tener responsabilidades delimitadas.
10. Las pruebas deben comprobar resultados, no solamente respuestas.
11. Los contratos entre módulos deben mantenerse sincronizados.
12. Una funcionalidad pendiente no debe confundirse con una prohibición técnica o normativa.
13. No se debe declarar validado un flujo que no se ha ejecutado en su entorno real.
14. Cada corrección debe evitar introducir nuevas duplicidades.
15. La arquitectura debe facilitar el mantenimiento, no complicarlo.

---

# 30. BIBLIOGRAFÍA Y FUENTES DE ESTUDIO

## Código fuente de Marian Madrid

- Repositorio: https://github.com/nachoortegazgz/marianmadridz
- Controlador TPV: https://github.com/nachoortegazgz/marianmadridz/blob/main/src/public/tpvPageController.js
- Bridge: https://github.com/nachoortegazgz/marianmadridz/blob/main/src/public/widgetBridge.js
- Ventas: https://github.com/nachoortegazgz/marianmadridz/blob/main/src/backend/tpv/tpvVentas.web.js
- Repositorio TPV: https://github.com/nachoortegazgz/marianmadridz/blob/main/src/backend/tpv/tpvRepository.js
- Cierres: https://github.com/nachoortegazgz/marianmadridz/blob/main/src/backend/tpv/tpvCierresCore.js
- Acceso a datos: https://github.com/nachoortegazgz/marianmadridz/blob/main/src/backend/dataAccess.js
- Seguridad: https://github.com/nachoortegazgz/marianmadridz/blob/main/src/backend/security.js

## Documentación oficial

- Wix Velo: https://dev.wix.com/docs/velo
- Wix Data: https://dev.wix.com/docs/velo/apis/wix-data
- Wix Web Modules: https://dev.wix.com/docs/velo/api-reference/wix-web-module
- Wix eCommerce: https://dev.wix.com/docs/api-reference/business-solutions/e-commerce
- Wix Bookings: https://dev.wix.com/docs/api-reference/business-solutions/bookings
- JavaScript: https://developer.mozilla.org/en-US/docs/Web/JavaScript
- MDN postMessage: https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage
- OWASP: https://owasp.org/www-project-top-ten/

---

**FIN DEL TEMARIO DIDÁCTICO — VERSIÓN 1.1**

Documento de formación basado en código existente. Los ejemplos de corrección son propuestas didácticas y no deben interpretarse como parches ya aplicados ni como validaciones E2E.
