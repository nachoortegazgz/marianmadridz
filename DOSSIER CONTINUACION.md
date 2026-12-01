# **INFORME TÉCNICO GLOBAL — MARIAN MADRID**

Fecha de auditoría: 1 de diciembre de 2026 · Repositorio: nachoortegazgz/marianmadridz · Rama principal: main

**Objeto:** establecer una fotografía técnica del proyecto, identificar el grado real de desarrollo, documentar la arquitectura, evaluar el TPV, las integraciones, las pruebas y los procesos de trabajo, y dejar una hoja de ruta que permita continuar el desarrollo sin perder contexto ni repetir trabajo.

**Criterio de auditoría:** distinguir entre código existente, comportamiento acreditado mediante pruebas offline, ejecución en Wix Runtime y funcionamiento productivo. No se considerará que una funcionalidad está terminada únicamente porque existan sus archivos o sus pruebas unitarias.

## **1. Resumen ejecutivo**

**Estado global**

NO-GO comercial

El proyecto dispone de una arquitectura técnica considerable, un repositorio centralizado y una infraestructura de pruebas diferenciada. Sin embargo, la documentación rectora del propio repositorio establece que el MVP todavía no está autorizado para operación comercial.

# **Sí**

Base técnica desarrollada

# **Pendiente**

Validación integral Runtime

# **main**

Rama principal de código

# **2**

PR abiertos identificados

La principal conclusión es que el siguiente esfuerzo debe concentrarse en cerrar la integración y validación de los flujos existentes, no en seguir añadiendo funcionalidades aisladas.

Hay que evitar especialmente tres situaciones:

1. Tener un backend correcto y un widget que no envía el contrato esperado.
2. Tener pruebas offline satisfactorias que no demuestran el funcionamiento real en Wix.
3. Tener funcionalidades visibles en pantalla que no están conectadas a persistencia o que no devuelven un resultado verificable.

## **2. Estado de la revisión y alcance acreditado**

He podido acceder al repositorio GitHub mediante la integración disponible y consultar directamente archivos de `main`.

| Elemento            | Resultado                       |
| ------------------- | ------------------------------- |
| Repositorio         | Accesible                       |
| Rama principal      | `main`                          |
| README              | Revisado                        |
| package.json        | Revisado                        |
| Configuración Wix   | Revisada                        |
| TPV Page Controller | Revisado                        |
| Widget Bridge       | Revisado parcialmente           |
| PR abiertos         | 834 y 835 identificados         |
| Runtime Wix         | No ejecutado en esta auditoría  |
| CMS en vivo         | No comprobado                   |
| Pruebas E2E online  | No ejecutadas en esta auditoría |

La revisión de los módulos del TPV y de la documentación rectora continúa siendo necesaria para cerrar el diagnóstico completo.

## **3. Repositorio y evolución del desarrollo**

[Verificado en GitHub]

La última revisión de commits sitúa `main` en:

**HEAD actual**

## **c30fd850**

c30fd8503f7c00d5344b58ca0f8c449653859b74

`ci(tpv): trigger runtime checks for page and backend changes (#833)`

1 diciembre 2026 · 14:43 UTC

[Ver commit](https://github.com/nachoortegazgz/marianmadridz/commit/c30fd8503f7c00d5344b58ca0f8c449653859b74?utm_source=chatgpt.com)

Esto es importante porque el estado documental `STATE-NOW.md` todavía presenta como base principal un commit anterior. Por tanto, no debe utilizarse sin actualizarlo como fotografía exacta del código de las 16:03.

### **3.1. Evolución reciente del TPV**

La secuencia de cambios del 1 de diciembre muestra un trabajo considerable de integración y depuración:

| Commit / PR | Mejora incorporada                                                  |
| ----------- | ------------------------------------------------------------------- |
| #817        | Integración del cobro en efectivo con la interfaz                   |
| #826        | Contrato explícito de devoluciones no integradas                    |
| #827        | Recuperación del contexto ante configuración degradada              |
| #828        | Recuperación de proyección ante repetición idempotente del cierre Z |
| #829        | Unificación de identidad del operador y exportación                 |
| #830        | Filtros de sesión en consultas y exportaciones de ventas            |
| #831        | Paginación de movimientos dentro de la sesión                       |
| #833        | Activación de workflow ante cambios en página y backend TPV         |

Los cambios #817 y #826–833 aparecen integrados en la secuencia de commits de `main`.

Esto representa avances relevantes en cuatro aspectos:

- Coherencia de identidad y permisos.
- Recuperación de operaciones y estados idempotentes.
- Aislamiento de consultas por sesión.
- Correspondencia entre contratos del widget, controlador y backend.

No obstante, los commits acreditan incorporación de código, no aceptación funcional en Wix Runtime.

### **3.2. Pull Requests pendientes**

**PR #834**

Abierta

**CI del TPV independiente de credenciales de Wix**

Elimina la dependencia de `CLI_API_KEY` y del estado de autenticación del navegador para las comprobaciones estáticas de PR.

Mantiene la ejecución autenticada de Runtime para `workflow_dispatch`.

[Revisar PR #834](https://github.com/nachoortegazgz/marianmadridz/pull/834?utm_source=chatgpt.com)

**PR #835**

Abierta

**Corrección de contratos de workflow**

Actualiza las pruebas del workflow para distinguir validación estática, Preview de Editor y QA publicado.

Su descripción informa de cuatro aserciones obsoletas detectadas en una ejecución anterior, con 919 pruebas adicionales satisfactorias.

[Revisar PR #835](https://github.com/nachoortegazgz/marianmadridz/pull/835?utm_source=chatgpt.com)

**Recomendación:** mantener ambas PR coordinadas y fusionarlas únicamente después de comprobar el resultado de sus checks y el diff conjunto. La #835 depende de la coherencia de los contratos de workflow que también modifica la #834.

## **4. Arquitectura técnica del proyecto**

El proyecto sigue una arquitectura por capas que conviene preservar.

**Capa 0 — Fundación transversal**

Configuración, validaciones, seguridad, normalización, persistencia, errores, locks, idempotencia y observabilidad.

**Capa 1 — Reservas**

Wix Bookings V2, servicios, profesionales, disponibilidad, reservas, estados y reconciliación con proyecciones propias.

**Capa 2 — Operaciones y dinero**

TPV, ventas, pedidos, pagos, movimientos de efectivo, cierres, facturación, contabilidad y registros fiscales.

**Capa 3 — Observabilidad y evidencias**

Auditoría, conciliación, exportaciones, preparación documental y conexión con sistemas externos.

### **4.1. Responsabilidades de cada sistema**

| Sistema               | Autoridad                                  |
| --------------------- | ------------------------------------------ |
| GitHub                | Código fuente                              |
| Wix Bookings          | Reservas nativas                           |
| Wix Stores            | Catálogo y productos nativos               |
| Wix Orders / Payments | Pedidos y transacciones nativas            |
| Wix CMS               | Entidades propias del proyecto             |
| Wix Members           | Identidad de miembros                      |
| SharePoint            | Custodia documental y evidencias           |
| Backend Velo          | Reglas de negocio, permisos y persistencia |

Una distinción fundamental: que el código esté integrado en GitHub no demuestra que esa misma versión esté guardada y ejecutándose en Wix Editor.

### **4.2. Stack tecnológico**

El `package.json` acredita la utilización de:

- Wix SDK: `@wix/sdk`.
- Wix Bookings: `@wix/bookings`.
- Wix eCommerce: `@wix/ecom`.
- Wix Stores: `@wix/stores`.
- Wix Data: `@wix/data`.
- Wix Members y CRM.
- Wix Essentials y Secrets.
- Node.js para herramientas y pruebas.
- ESLint.
- Playwright para automatización E2E.

La configuración del proyecto identifica Wix Editor clásico mediante `wix.config.json`.

## **5. Estado técnico del TPV**



[Código integrado]

[Runtime pendiente]



El TPV es actualmente el subsistema con mayor actividad de integración y depuración.

### **5.1. Flujo arquitectónico**

\#chatgpt-mermaid-\_r_2ua\_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_2ua\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_2ua\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_2ua\_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_2ua\_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ua\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_2ua\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_2ua\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_2ua\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_2ua\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_2ua\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_2ua\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2ua\_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2ua\_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-\_r_2ua\_ p{margin:0;}#chatgpt-mermaid-\_r_2ua\_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ua\_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ua\_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ua\_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-\_r_2ua\_ .label text,#chatgpt-mermaid-\_r_2ua\_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ua\_ .node rect,#chatgpt-mermaid-\_r_2ua\_ .node circle,#chatgpt-mermaid-\_r_2ua\_ .node ellipse,#chatgpt-mermaid-\_r_2ua\_ .node polygon,#chatgpt-mermaid-\_r_2ua\_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-\_r_2ua\_ .rough-node .label text,#chatgpt-mermaid-\_r_2ua\_ .node .label text,#chatgpt-mermaid-\_r_2ua\_ .image-shape .label,#chatgpt-mermaid-\_r_2ua\_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-\_r_2ua\_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-\_r_2ua\_ .rough-node .label,#chatgpt-mermaid-\_r_2ua\_ .node .label,#chatgpt-mermaid-\_r_2ua\_ .image-shape .label,#chatgpt-mermaid-\_r_2ua\_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-\_r_2ua\_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-\_r_2ua\_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2ua\_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2ua\_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-\_r_2ua\_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-\_r_2ua\_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_2ua\_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_2ua\_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_2ua\_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-\_r_2ua\_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-\_r_2ua\_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ua\_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ua\_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-\_r_2ua\_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ua\_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-\_r_2ua\_ .icon-shape,#chatgpt-mermaid-\_r_2ua\_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_2ua\_ .icon-shape p,#chatgpt-mermaid-\_r_2ua\_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-\_r_2ua\_ .icon-shape .label rect,#chatgpt-mermaid-\_r_2ua\_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_2ua\_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-\_r_2ua\_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-\_r_2ua\_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-\_r_2ua\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_2ua\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_2ua\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_2ua\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2ua\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_2ua\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_2ua\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_2ua\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2ua\_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-\_r_2ua\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_2ua\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2ua\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_2ua\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_2ua\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2ua\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_2ua\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2ua\_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_2ua\_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_2ua\_ .node tspan[font-weight="normal"],#chatgpt-mermaid-\_r_2ua\_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-\_r_2ua\_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-\_r_2ua\_ .node rect,#chatgpt-mermaid-\_r_2ua\_ .node circle,#chatgpt-mermaid-\_r_2ua\_ .node ellipse,#chatgpt-mermaid-\_r_2ua\_ .node polygon,#chatgpt-mermaid-\_r_2ua\_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-\_r_2ua\_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-\_r_2ua\_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-\_r_2ua\_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-\_r_2ua\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2ua\_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}Usuario / CajeroWidget #htmlTPV.txtwidgetBridge.jstpvPageController.jsWebMethods TPVAutorización y validaciónRepositorio TPVWix CMSWix Orders / PaymentsAuditoríaRead-back

El flujo tiene una separación correcta de responsabilidades: la interfaz no debe decidir permisos, importes definitivos ni persistencia.

### **5.2. Widget HTML**

El archivo raíz `#htmlTPV.txt` contiene la interfaz de caja.

Entre sus responsabilidades verificables en el código consultado están:

- Mostrar el estado de conexión.
- Realizar el handshake `MM_READY`.
- Recibir `MM_CONTEXT`.
- Gestionar permisos y capacidades.
- Mostrar catálogo y profesionales.
- Gestionar ventas y selección de pago.
- Consultar caja y movimientos.
- Ejecutar arqueos parciales.
- Mostrar ticket X y cierre Z.
- Exportar movimientos y auditoría.

También incorpora validación de nonce, identificadores de mensaje, expiración de solicitudes pendientes y tratamiento explícito de errores.

### **5.3. Widget Bridge**

`src/public/widgetBridge.js` implementa:

- Protocolo versionado.
- Correlación de peticiones y respuestas.
- Control de mensajes permitidos.
- Límites de tamaño y complejidad.
- Gestión de timeout.
- Reintentos de contexto.
- Destrucción y limpieza de listeners.
- Gestión de errores.

Hay una particularidad importante: el transporte nativo Wix HTML Component no proporciona necesariamente un `event.origin` autenticable como un `MessageEvent` estándar. El código contempla esa diferencia y delega la delimitación del transporte al componente Wix, manteniendo la autorización en backend.

Esto debe comprobarse en el entorno real, sin confundir el control del transporte con la autorización del operador.

### **5.4. Controlador de página**

`src/public/tpvPageController.js` conecta el widget con los WebMethods.

En el código consultado aparecen integraciones para:

| Dominio     | Operaciones                                     |
| ----------- | ----------------------------------------------- |
| Caja        | Estado, apertura y bootstrap                    |
| Ventas      | Validación, registro y read-back                |
| Catálogo    | Servicios, productos, variantes y profesionales |
| Clientes    | Búsqueda y reservas                             |
| Pagos       | Simulación y cobro en efectivo                  |
| Movimientos | Entradas, salidas y exportación                 |
| Arqueos     | Control parcial                                 |
| Cierres     | Ticket X y Ticket Z                             |
| Auditoría   | Consulta y exportación                          |
| Permisos    | Resolución de capacidades                       |

La existencia de estos handlers no acredita por sí sola que todas las respuestas se estén recibiendo y persistiendo correctamente.

### **5.5. Pagos: capacidad real y limitaciones**

Esta es una de las distinciones más importantes para continuar el proyecto.

**Efectivo**

Integrado en código

El flujo de efectivo está conectado a la interfaz, al controlador y al backend. Requiere confirmación explícita del cajero y verificación posterior de la persistencia.

**Tarjeta**

Pendiente

No existe proveedor de cobro conectado y validado. No debe presentarse una operación como cobrada.

**Devoluciones**

Pendiente

El contrato devuelve un estado explícito de integración no disponible. Falta integrar la operación nativa y su movimiento inverso.

**Simulador de pasarela**

Integrado

Simulación determinista, sin proveedor, sin persistencia y sin efectos en Wix Orders, Payments o ledger.

**Impresión de tickets**

Pendiente

El ticket X dispone de representación e impresión desde navegador. La impresión del ticket de venta no está integrada.

**Hardware TPV**

Pendiente

No hay integración física acreditada.

En el backend `tpvPermisos.web.js` se declara actualmente:

- `acceptPayment: true`.
- `requestRefund: false`.
- `printReceipt: false`.
- `openSession: true`.
- `registerCashMovement: true`.
- `registerPartialCount: true`.
- `issueTicketX: true`.
- `issueTicketZ: true`.
- `exportMovements: true`.
- `exportAudit: true`.

Estas capacidades se resuelven a partir del contexto autenticado del operador. La autorización efectiva sigue correspondiendo al backend.

Hay dos limitaciones funcionales adicionales verificadas en el controlador:

- Solo se admite un medio de pago por operación.
- El método de pago admitido en este contrato es `EFECTIVO`.

**Conclusión:** el cobro en efectivo está desarrollado, pero tarjeta, devolución e impresión integrada deben mantenerse como capacidades diferenciadas y explícitas.

### **5.6. Ciclo de vida de caja**

El modelo funcional previsto es:

\#chatgpt-mermaid-\_r_2ui\_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_2ui\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_2ui\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_2ui\_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_2ui\_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ui\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_2ui\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_2ui\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_2ui\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_2ui\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_2ui\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_2ui\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2ui\_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2ui\_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-\_r_2ui\_ p{margin:0;}#chatgpt-mermaid-\_r_2ui\_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ui\_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ui\_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ui\_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-\_r_2ui\_ .label text,#chatgpt-mermaid-\_r_2ui\_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ui\_ .node rect,#chatgpt-mermaid-\_r_2ui\_ .node circle,#chatgpt-mermaid-\_r_2ui\_ .node ellipse,#chatgpt-mermaid-\_r_2ui\_ .node polygon,#chatgpt-mermaid-\_r_2ui\_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-\_r_2ui\_ .rough-node .label text,#chatgpt-mermaid-\_r_2ui\_ .node .label text,#chatgpt-mermaid-\_r_2ui\_ .image-shape .label,#chatgpt-mermaid-\_r_2ui\_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-\_r_2ui\_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-\_r_2ui\_ .rough-node .label,#chatgpt-mermaid-\_r_2ui\_ .node .label,#chatgpt-mermaid-\_r_2ui\_ .image-shape .label,#chatgpt-mermaid-\_r_2ui\_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-\_r_2ui\_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-\_r_2ui\_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2ui\_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2ui\_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-\_r_2ui\_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-\_r_2ui\_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_2ui\_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_2ui\_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_2ui\_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-\_r_2ui\_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-\_r_2ui\_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ui\_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ui\_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-\_r_2ui\_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2ui\_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-\_r_2ui\_ .icon-shape,#chatgpt-mermaid-\_r_2ui\_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_2ui\_ .icon-shape p,#chatgpt-mermaid-\_r_2ui\_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-\_r_2ui\_ .icon-shape .label rect,#chatgpt-mermaid-\_r_2ui\_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_2ui\_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-\_r_2ui\_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-\_r_2ui\_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-\_r_2ui\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_2ui\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_2ui\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_2ui\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2ui\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_2ui\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_2ui\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_2ui\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2ui\_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-\_r_2ui\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_2ui\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2ui\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_2ui\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_2ui\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2ui\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_2ui\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2ui\_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_2ui\_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_2ui\_ .node tspan[font-weight="normal"],#chatgpt-mermaid-\_r_2ui\_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-\_r_2ui\_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-\_r_2ui\_ .node rect,#chatgpt-mermaid-\_r_2ui\_ .node circle,#chatgpt-mermaid-\_r_2ui\_ .node ellipse,#chatgpt-mermaid-\_r_2ui\_ .node polygon,#chatgpt-mermaid-\_r_2ui\_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-\_r_2ui\_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-\_r_2ui\_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-\_r_2ui\_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-\_r_2ui\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2ui\_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}Caja sin inicializarBootstrap / proyección inicialApertura de sesiónFondo inicialEntradas y salidasVentasConfirmación de efectivoPedido Wix y movimiento decobroRead-back y conciliaciónTicket X / arqueo parcialCierre ZSesión CERRADAAuditoría y exportación

El repositorio contempla una separación entre:

- `CajaActual`: proyección de estado.
- `MovimientosCaja`: registro físico canónico.
- `TransaccionesTPV`: intención comercial.
- `ControlOperativo`: locks, idempotencia y auditoría técnica.
- `HistoricoCierresZ`: evidencia de cierres.

El diseño también incorpora aritmética en unidades menores, identificadores de transacción, claves idempotentes, locks y recuperación de proyecciones.

La implementación de estos mecanismos existe en el código, pero su comportamiento bajo concurrencia real de Wix CMS todavía necesita aceptación Runtime.

### **5.7. Hallazgo de alineación: bootstrap de caja**

Revisión prioritaria

He detectado una discrepancia documental y funcional que debe resolverse antes de cerrar el flujo inicial.

En `#htmlTPV.txt`, `initializeWidgetAfterHandshake()` puede invocar automáticamente `CASHIER_BOOTSTRAP` cuando:

- El cajero está autenticado.
- La proyección `CajaActual` figura como `NOT_INITIALIZED`.
- La capability `issueTicketZ` está habilitada.
- El año operativo local es anterior a 2027.

Sin embargo, `tests/runtime/RUNTIME-TEST-PLAN.md` establece que el bootstrap debe producirse mediante una acción explícita de apertura (`SESSION_OPEN`), y no como efecto secundario de `CASHIER_STATE`.

Esto es una divergencia de contrato.

No afirmo que provoque necesariamente una corrupción de datos, pero sí que puede producir diferencias entre el comportamiento esperado por el runbook y el comportamiento real de la interfaz.

**Corrección recomendada:** establecer un único contrato:

1. `CASHIER_STATE` siempre será lectura.
2. El bootstrap inicial será una operación explícita, idempotente y trazable.
3. La apertura de caja se confirmará separadamente.
4. La creación de la proyección inicial no generará movimientos físicos ficticios.
5. La respuesta se verificará mediante read-back.

Hay que alinear widget, controlador, WebMethod y pruebas antes de ejecutar la primera apertura E2E.

### **5.8. Integración de los componentes: diagnóstico**

| Componente              | Estado de código | Pendiente                             |
| ----------------------- | ---------------- | ------------------------------------- |
| `#htmlTPV.txt`          | Implementado     | Runtime y contrato bootstrap          |
| `widgetBridge.js`       | Implementado     | Handshake real                        |
| `tpvPageController.js`  | Implementado     | Correspondencia completa en ejecución |
| `tpvCaja.web.js`        | Implementado     | Persistencia y apertura Runtime       |
| `tpvVentas.web.js`      | Implementado     | Venta/cobro E2E                       |
| `tpvRepository.js`      | Implementado     | Concurrencia y recuperación Runtime   |
| `tpvMovimientos.web.js` | Implementado     | Ledger y read-back Runtime            |
| `tpvCierres.web.js`     | Implementado     | Ticket X/Z E2E                        |
| `tpvPermisos.web.js`    | Implementado     | Pruebas con identidades reales        |

La matriz anterior refleja presencia y responsabilidades en código, no una certificación de funcionamiento.

## **6. Pruebas, CI y automatización**

Este apartado es especialmente importante porque el proyecto ha evolucionado hacia una estrategia de validación por niveles.

### **6.1. Arquitectura de pruebas**

**Capa 0 — CI offline**

Infraestructura desarrollada

Validación de sintaxis, contratos, normalización, seguridad, persistencia simulada, idempotencia, regresiones y SDK.

**Capa 1 — Wix Preview**

Aceptación pendiente

Ejecución del código en Wix, HTML Component, WebMethods, identidad, permisos y lecturas reales.

**Capa 2 — E2E con persistencia**

Aceptación pendiente

Ventas sintéticas, pedidos, pagos offline de prueba, movimientos, arqueos, cierres y conciliación.

**Capa 3 — Producción**

No autorizado

Validación de proveedores, normativa, permisos efectivos, conciliación y aprobación comercial.

### **6.2. Evidencia CI más reciente identificada**

La ejecución `46673291137` presenta los siguientes resultados:

**Resultado de la suite completa**

FAIL

# **919**

Tests PASS

# **4**

Tests FAIL

# **100**

Suites

| Ejecución       | Resultado         |
| --------------- | ----------------- |
| Layer 1         | 442/442 PASS      |
| Layer 2         | 273/273 PASS      |
| Suite completa  | 919 PASS / 4 FAIL |
| Suites fallidas | 1                 |

Fuente: logs de GitHub Actions, ejecución 46673291137.

[Consultar ejecución](https://github.com/nachoortegazgz/marianmadridz/actions/runs/46673291137?utm_source=chatgpt.com)

Los cuatro fallos corresponden a `wix.preview.workflow.contract.test.mjs`.

La causa identificada es una divergencia entre las pruebas estáticas antiguas y el nuevo contrato del workflow:

- Expectativa de creación/consulta de Preview mediante Wix CLI.
- Expectativa de variables de entorno anteriores.
- Expectativa de autenticación obligatoria durante las PR.
- Expectativa del nombre antiguo del job de diagnóstico.

No son cuatro fallos funcionales demostrados del TPV.

La PR #835 actualiza estos contratos. La PR #834 elimina la dependencia de credenciales para la validación estática.

**Estado correcto:** Layer 1 y Layer 2 superadas en esa ejecución; suite global fallida. No se puede declarar CI completo PASS hasta repetir la ejecución con las correcciones.

### **6.3. Diagnóstico de Runtime Hito 1**

La última evidencia documental detallada disponible es la ejecución `46600048745`.

Runtime FAIL

Resultados:

| Comprobación                         | Resultado     |
| ------------------------------------ | ------------- |
| Site binding                         | PASS          |
| Wix CLI autenticado                  | PASS          |
| Storage state decodificado           | PASS          |
| Playwright instalado                 | PASS          |
| Autenticación efectiva del navegador | FAIL          |
| HTML Component localizado            | FAIL          |
| `iframeCount`                        | 0             |
| `#connLabel`                         | No localizado |
| `MM_READY/MM_CONTEXT`                | No acreditado |
| WebMethods de negocio                | 0 invocados   |
| Escrituras operativas                | 0             |

La causa detectada fue:

`authenticatedBrowser=false`

`TPV_WIDGET_FRAME_NOT_FOUND`

Esto significa que la infraestructura consiguió preparar el navegador, pero no logró alcanzar el componente operativo.

No es correcto clasificarlo como fallo de lógica de ventas o de caja: esos métodos ni siquiera llegaron a ejecutarse.

Tampoco puede afirmarse que el problema esté resuelto por los commits posteriores. No he encontrado una ejecución Runtime posterior con resultado satisfactorio vinculada al HEAD actual.

### **6.4. Workflow de Wix**

El archivo principal es:

`.github/workflows/wix-tpv-preview.yml`

Tiene tres modos:

| Modo           | Objetivo                                                 |
| -------------- | -------------------------------------------------------- |
| `bridge-smoke` | Comprobar carga y transporte sin autenticación operativa |
| `read-only`    | Comprobar sesión, frame, handshake, contexto y lecturas  |
| `e2e`          | Ejecutar pruebas operativas con persistencia             |

El modo E2E exige confirmaciones expresas de autorización y aislamiento.

Hay una mejora de arquitectura CI que merece conservarse: las comprobaciones estáticas de las PR no deben depender de una sesión personal de Wix ni de secretos del navegador.

En el `main` consultado todavía aparece el flujo antiguo que autentica Wix CLI y decodifica `STORAGE_STATE_B64` durante las PR. La PR #834 propone eliminar ese acoplamiento. La #835 además incorpora la ejecución de las pruebas de contrato del workflow.

**Decisión recomendada:** convertir el CI de PR en un proceso completamente independiente de Wix y reservar la autenticación real para ejecuciones manuales.

Esto reduce falsos fallos y evita confundir la validación del código con la disponibilidad de credenciales personales.

### **6.5. Aislamiento de datos: riesgo importante**

El proyecto está publicado según el último read-back Wix documentado a las 08:48 del 1 de diciembre. No he realizado un nuevo read-back Wix en esta auditoría.

La documentación de pruebas establece una particularidad fundamental:

- Las colecciones propias pueden utilizar Sandbox si está habilitado.
- Las colecciones de aplicaciones Wix, como Orders y Bookings, tienen efectos en Live incluso desde Preview.
- Los datos de Sandbox persisten y no deben sincronizarse indiscriminadamente con Live.

Por ello, un E2E que cree pedidos Wix no es una prueba completamente inocua, aunque el código esté ejecutándose desde Preview.

La cuestión no es impedir las pruebas, sino diseñar un ámbito de pruebas inequívoco y registrar todos los efectos.

La issue #435 debe considerarse un requisito prioritario antes de ejecutar escrituras persistentes en el sitio publicado.

## **7. Estado de las demás capas**

### **7.1. Capa 0 — Fundación transversal**

En ejecución

El proyecto ha incorporado una base importante de controles:

- Normalización de errores.
- Validación de DTO.
- Acceso centralizado a CMS.
- Hooks de integridad.
- Identidad y permisos.
- Rate limiting.
- Locks.
- Idempotencia.
- Protección de registros append-only.
- Gestión de eventos y webhooks.
- Recuperación de operaciones inciertas.

El backend organiza las operaciones mediante módulos `.web.js` y declara permisos en cada método.

El trabajo pendiente documentado en el canon incluye:

1. Propagación completa de errores del proveedor de secretos y consumidores fiscales.
2. Confirmación de los identificadores de recursos de profesionales en Bookings.
3. Contratos de conversión monetaria.
4. Duplicidad de claves de moneda.
5. Matriz global de writers e idempotencia.
6. Auditoría de código muerto y dependencias.
7. Validación Runtime.

Estos puntos deben volver a contrastarse con el HEAD actual antes de reabrir incidencias: el código ha seguido cambiando desde la última actualización documental del 28 de noviembre.

### **7.2. Capa 1 — Reservas y Bookings V2**

Parcial

La autoridad de reservas corresponde a Wix Bookings V2. Las colecciones propias sirven como proyección y correlación.

La situación documentada el 1 de diciembre a las 05:52 y consolidada a las 08:48 presenta:

- 14 registros de `CitasF2`.
- Seis divergencias de estado frente a reservas nativas canceladas.
- Una divergencia adicional entre una proyección pendiente y una reserva nativa creada.
- Un proceso de reconciliación incorporado al backend.
- Un mecanismo de recuperación para cancelaciones pagadas sin ledger fuente único.

La existencia del reconciliador no acredita que el cron esté desplegado ni que se haya ejecutado correctamente.

También siguen pendientes:

- Pruebas de reservas duales F1/F2.
- Writer nativo en Runtime.
- Mis reservas y Mis pedidos.
- Verificación de ownership mediante identidad de miembro.
- Conciliación de pedidos, pagos y devoluciones.
- Validación de notificaciones y acciones nativas.

Referencias: issues #188, #416, #522 y #523.

### **7.3. Capa 2 — Contabilidad, fiscalidad y jornada laboral**

Parcial

El proyecto diferencia correctamente:

- Intención comercial.
- Pago confirmado.
- Movimiento físico.
- Registro fiscal.
- Registro contable.
- Proyección operativa.

Esta separación debe conservarse.

Hay tres incidencias financieras especialmente relevantes en el estado documentado:

| Importe | Situación                                                |
| ------- | -------------------------------------------------------- |
| 18,15 € | Refund Wix confirmado, ledger fuente pendiente           |
| 18,15 € | Compensación pendiente                                   |
| 92,45 € | Pago Wix confirmado, conciliación/compensación pendiente |

No se deben generar nuevos movimientos, refunds ni asientos para forzar una conciliación aparente. Primero hay que reconstruir la trazabilidad nativa de cada operación.

La jornada laboral y sus permisos también necesitan pruebas de persistencia y autorización en Runtime.

### **7.4. Capa 3 — Auditoría y SharePoint**

Preparación parcial

La documentación del proyecto recoge un diseño de Capa 3 y un módulo de preparación de exportaciones.

El objetivo es obtener paquetes documentales minimizados y verificables que permitan entregar información a sistemas externos y gestoría.

Sin embargo, la documentación diferencia claramente:

- Preparación del paquete.
- Validación del contenido.
- Transporte real a SharePoint.
- Confirmación de entrega.
- Evidencia de recepción.

La preparación técnica no acredita que la conexión con SharePoint esté terminada.

Quedan por acreditar:

1. Conexión y autenticación con Microsoft 365.
2. Permisos de escritura en el tenant correspondiente.
3. Entrega de paquetes.
4. Confirmación de recepción.
5. Recuperación ante fallos.
6. Evidencias y auditoría de las entregas.

### **7.5. Veri\*Factu y cumplimiento productivo**

El proyecto mantiene un dossier específico para VERI\*FACTU y QR tributario.

Debe continuar como subsistema diferenciado.

No debe confundirse:

- La prueba funcional del TPV.
- La prueba de movimientos de caja.
- La validación de tickets X/Z.
- La certificación del sistema de facturación y sus obligaciones productivas.

La integración fiscal debe completarse con documentación oficial de AEAT y BOE y revisión profesional antes de habilitar operaciones productivas.

La falta de integración fiscal productiva no invalida por sí misma las pruebas técnicas de caja que no produzcan efectos fiscales reales.

## **8. Modelo de funcionamiento correcto del sistema**

Esta sección recoge los comportamientos que deben considerarse satisfactorios para aceptar el proyecto.

### **8.1. Comportamiento esperado del TPV**

| Flujo          | Comportamiento satisfactorio                              |
| -------------- | --------------------------------------------------------- |
| Inicialización | Proyección de caja coherente, sin movimientos ficticios   |
| Identificación | Operador autenticado y autorizado                         |
| Catálogo       | Datos obtenidos desde Wix, sin inventar precios           |
| Venta          | Precio, impuestos y total recalculados en backend         |
| Pedido         | Pedido Wix correlacionado con la intención TPV            |
| Pago           | Estado de pago confirmado de forma independiente          |
| Efectivo       | Movimiento físico persistido y conciliado                 |
| Repetición     | Idempotencia sin duplicar operaciones                     |
| Error          | Mensaje explícito y estado de persistencia identificable  |
| Arqueo X       | Consulta sin modificar el estado de cierre                |
| Cierre Z       | Cierre persistido, sesión cerrada y proyección conciliada |
| Auditoría      | Operaciones trazables y correlacionadas                   |
| Exportación    | Datos completos, filtrados y verificables                 |

### **8.2. Comportamiento ante errores**

El proyecto debe mantener cinco principios:

1. Nunca convertir un fallo de persistencia en un éxito aparente.
2. Nunca sustituir un dato desconocido por cero cuando ello oculte un error.
3. Nunca repetir una operación económica de resultado incierto sin reconciliarla.
4. Nunca perder una operación parcialmente persistida: debe quedar identificada como pendiente de recuperación.
5. Nunca eliminar evidencias de movimientos, cierres o registros económicos finalizados.

Un resultado correcto no significa que todas las operaciones deban terminar en SUCCESS. Significa que el sistema identifica correctamente qué ha sucedido y permite recuperarse sin duplicar ni perder información.

### **8.3. Modelo de trabajo del asistente de desarrollo**

Para continuar el proyecto, el proceso más eficiente es:

\#chatgpt-mermaid-\_r_2uv\_{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;fill:rgb(237, 237, 237);}@keyframes edge-animation-frame{from{stroke-dashoffset:0;}}@keyframes dash{to{stroke-dashoffset:0;}}#chatgpt-mermaid-\_r_2uv\_ .edge-animation-slow{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 50s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_2uv\_ .edge-animation-fast{stroke-dasharray:9,5!important;stroke-dashoffset:900;animation:dash 20s linear infinite;stroke-linecap:round;}#chatgpt-mermaid-\_r_2uv\_ .error-icon{fill:rgb(48, 48, 48);}#chatgpt-mermaid-\_r_2uv\_ .error-text{fill:rgb(237, 237, 237);stroke:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2uv\_ .edge-thickness-normal{stroke-width:1px;}#chatgpt-mermaid-\_r_2uv\_ .edge-thickness-thick{stroke-width:3.5px;}#chatgpt-mermaid-\_r_2uv\_ .edge-pattern-solid{stroke-dasharray:0;}#chatgpt-mermaid-\_r_2uv\_ .edge-thickness-invisible{stroke-width:0;fill:none;}#chatgpt-mermaid-\_r_2uv\_ .edge-pattern-dashed{stroke-dasharray:3;}#chatgpt-mermaid-\_r_2uv\_ .edge-pattern-dotted{stroke-dasharray:2;}#chatgpt-mermaid-\_r_2uv\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2uv\_ .marker.cross{stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2uv\_ svg{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:16px;}#chatgpt-mermaid-\_r_2uv\_ p{margin:0;}#chatgpt-mermaid-\_r_2uv\_ .label{font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2uv\_ .cluster-label text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2uv\_ .cluster-label span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2uv\_ .cluster-label span p{background-color:transparent;}#chatgpt-mermaid-\_r_2uv\_ .label text,#chatgpt-mermaid-\_r_2uv\_ span{fill:rgb(237, 237, 237);color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2uv\_ .node rect,#chatgpt-mermaid-\_r_2uv\_ .node circle,#chatgpt-mermaid-\_r_2uv\_ .node ellipse,#chatgpt-mermaid-\_r_2uv\_ .node polygon,#chatgpt-mermaid-\_r_2uv\_ .node path{fill:rgb(9, 23, 44);stroke:rgb(31, 78, 148);stroke-width:1px;}#chatgpt-mermaid-\_r_2uv\_ .rough-node .label text,#chatgpt-mermaid-\_r_2uv\_ .node .label text,#chatgpt-mermaid-\_r_2uv\_ .image-shape .label,#chatgpt-mermaid-\_r_2uv\_ .icon-shape .label{text-anchor:middle;}#chatgpt-mermaid-\_r_2uv\_ .node .katex path{fill:#000;stroke:#000;stroke-width:1px;}#chatgpt-mermaid-\_r_2uv\_ .rough-node .label,#chatgpt-mermaid-\_r_2uv\_ .node .label,#chatgpt-mermaid-\_r_2uv\_ .image-shape .label,#chatgpt-mermaid-\_r_2uv\_ .icon-shape .label{text-align:center;}#chatgpt-mermaid-\_r_2uv\_ .node.clickable{cursor:pointer;}#chatgpt-mermaid-\_r_2uv\_ .root .anchor path{fill:rgb(175, 175, 175)!important;stroke-width:0;stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2uv\_ .arrowheadPath{fill:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2uv\_ .edgePath .path{stroke:rgb(175, 175, 175);stroke-width:1px;}#chatgpt-mermaid-\_r_2uv\_ .flowchart-link{stroke:rgb(175, 175, 175);fill:none;}#chatgpt-mermaid-\_r_2uv\_ .edgeLabel{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_2uv\_ .edgeLabel p{background-color:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_2uv\_ .edgeLabel rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_2uv\_ .labelBkg{background-color:rgba(0, 0, 0, 0.5);}#chatgpt-mermaid-\_r_2uv\_ .cluster rect{fill:rgb(48, 48, 48);stroke:rgba(255, 255, 255, 0.15);stroke-width:1px;}#chatgpt-mermaid-\_r_2uv\_ .cluster text{fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2uv\_ .cluster span{color:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2uv\_ div.mermaidTooltip{position:absolute;text-align:center;max-width:200px;padding:2px;font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";font-size:12px;background:rgb(48, 48, 48);border:1px solid rgba(255, 255, 255, 0.15);border-radius:2px;pointer-events:none;z-index:100;}#chatgpt-mermaid-\_r_2uv\_ .flowchartTitleText{text-anchor:middle;font-size:18px;fill:rgb(237, 237, 237);}#chatgpt-mermaid-\_r_2uv\_ rect.text{fill:none;stroke-width:0;}#chatgpt-mermaid-\_r_2uv\_ .icon-shape,#chatgpt-mermaid-\_r_2uv\_ .image-shape{background-color:rgb(0, 0, 0);text-align:center;}#chatgpt-mermaid-\_r_2uv\_ .icon-shape p,#chatgpt-mermaid-\_r_2uv\_ .image-shape p{background-color:rgb(0, 0, 0);padding:2px;}#chatgpt-mermaid-\_r_2uv\_ .icon-shape .label rect,#chatgpt-mermaid-\_r_2uv\_ .image-shape .label rect{opacity:0.5;background-color:rgb(0, 0, 0);fill:rgb(0, 0, 0);}#chatgpt-mermaid-\_r_2uv\_ .label-icon{display:inline-block;height:1em;overflow:visible;vertical-align:-0.125em;}#chatgpt-mermaid-\_r_2uv\_ .node .label-icon path{fill:currentColor;stroke:revert;stroke-width:revert;}#chatgpt-mermaid-\_r_2uv\_ .node .neo-node{stroke:rgb(31, 78, 148);}#chatgpt-mermaid-\_r_2uv\_ [data-look="neo"].node rect,#chatgpt-mermaid-\_r_2uv\_ [data-look="neo"].cluster rect,#chatgpt-mermaid-\_r_2uv\_ [data-look="neo"].node polygon{stroke:url(#chatgpt-mermaid-\_r_2uv\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2uv\_ [data-look="neo"].swimlane.cluster rect{filter:none;}#chatgpt-mermaid-\_r_2uv\_ [data-look="neo"].node path{stroke:url(#chatgpt-mermaid-\_r_2uv\_-gradient);stroke-width:1px;}#chatgpt-mermaid-\_r_2uv\_ [data-look="neo"].node .outer-path{filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2uv\_ [data-look="neo"].node .neo-line path{stroke:rgb(31, 78, 148);filter:none;}#chatgpt-mermaid-\_r_2uv\_ [data-look="neo"].node circle{stroke:url(#chatgpt-mermaid-\_r_2uv\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2uv\_ [data-look="neo"].node circle .state-start{fill:#000000;}#chatgpt-mermaid-\_r_2uv\_ [data-look="neo"].icon-shape .icon{fill:url(#chatgpt-mermaid-\_r_2uv\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2uv\_ [data-look="neo"].icon-shape .icon-neo path{stroke:url(#chatgpt-mermaid-\_r_2uv\_-gradient);filter:drop-shadow( 1px 2px 2px rgba(185,185,185,1));}#chatgpt-mermaid-\_r_2uv\_ .node text{font-size:14px;font-weight:600;letter-spacing:normal;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_2uv\_ .edgeLabels text{font-size:13px;font-weight:600;letter-spacing:-0.08px;fill:rgb(153, 206, 255);}#chatgpt-mermaid-\_r_2uv\_ .node tspan[font-weight="normal"],#chatgpt-mermaid-\_r_2uv\_ .edgeLabels tspan[font-weight="normal"]{font-weight:600;}#chatgpt-mermaid-\_r_2uv\_ .edgeLabel .label rect{opacity:1;rx:13px;ry:13px;fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-width:1px;}#chatgpt-mermaid-\_r_2uv\_ .node rect,#chatgpt-mermaid-\_r_2uv\_ .node circle,#chatgpt-mermaid-\_r_2uv\_ .node ellipse,#chatgpt-mermaid-\_r_2uv\_ .node polygon,#chatgpt-mermaid-\_r_2uv\_ .node path{fill:rgb(0, 40, 77);stroke:rgba(255, 255, 255, 0.1);stroke-width:1px;}#chatgpt-mermaid-\_r_2uv\_ .node rect{rx:16px;ry:16px;}#chatgpt-mermaid-\_r_2uv\_ .mermaid-decision .label-container{fill:rgb(0, 14, 26);stroke:rgb(26, 62, 95);stroke-dasharray:2,2;}#chatgpt-mermaid-\_r_2uv\_ .edgePaths .flowchart-link{stroke:rgb(175, 175, 175);stroke-width:1px;stroke-linecap:round;stroke-linejoin:round;}#chatgpt-mermaid-\_r_2uv\_ .marker{fill:rgb(175, 175, 175);stroke:rgb(175, 175, 175);}#chatgpt-mermaid-\_r_2uv\_ :root{--mermaid-font-family:-apple-system-body,ui-sans-serif,-apple-system,system-ui,"Segoe UI",Helvetica,"Apple Color Emoji",Arial,sans-serif,"Segoe UI Emoji","Segoe UI Symbol";}Leer documentación rectoraIdentificar HEAD actualInspeccionar archivos yconsumidoresIdentificar causa raízDefinir parche mínimoImplementar en ramaPruebas de regresiónCI completa PASSCorregir y repetirRevisión de PR y diffIntegración en mainVerificar SHA integradoRuntime read-onlyAceptación RuntimeDiagnosticar y corregirE2E con datos aisladosRead-back y conciliaciónActualizar STATE-NOWNoSíNoSí

Este proceso evita uno de los problemas más habituales en proyectos con IA: acumular cambios y documentación sin llegar a demostrar el comportamiento real.

## **9. Estado de documentación y coherencia del proyecto**

Deuda documental identificada

He detectado una divergencia importante entre documentos rectores.

| Archivo                     | Estado observado                                  |
| --------------------------- | ------------------------------------------------- |
| `README.md`                 | Indica Draft/no publicado                         |
| `docs/STATE-NOW.md`         | Indica Published en su actualización de las 08:48 |
| `docs/AI-ENTRYPOINT.md`     | Mantiene referencias a baselines de noviembre     |
| `docs/RELEASE-READINESS.md` | Mantiene el estado Wix de noviembre               |
| `docs/TPV-UNIFIED-FLOW.md`  | Vigencia documental 28-11                         |
| `#htmlTPV.txt`              | Comentario de depuración referido a `c1486992`    |
| `main`                      | HEAD `c30fd850`                                   |

La documentación no está completamente sincronizada con el desarrollo.

Esto es especialmente peligroso cuando otro agente utiliza una instrucción histórica para decidir qué debe probar o qué versión debe considerar válida.

### **Corrección documental recomendada**

Mantener una única autoridad para cada tipo de información:

- `STATE-NOW.md`: estado actual, SHA, PR, CI, Runtime y pendientes.
- `PROJECT-CANON.md`: arquitectura y reglas invariantes.
- `TPV-UNIFIED-FLOW.md`: contrato funcional del TPV.
- `RELEASE-READINESS.md`: condiciones de aceptación y GO/NO-GO.
- `ESQUEMA_CMS.md`: esquema físico de CMS y fecha de observación.
- `AI-ENTRYPOINT.md`: instrucciones de continuidad.
- `AI-INDEX.md`: localización de información especializada.

No hay que borrar los informes históricos. Hay que actualizar la referencia vigente y conservar las evidencias anteriores.

## **10. Matriz global de tareas pendientes**

Esta es la hoja de ruta consolidada que recomiendo utilizar para continuar.

**P0 — Prioridad inmediata**

Crítico

Tareas necesarias para recuperar una base de aceptación fiable.

0/8 tareas marcadas

0%

Resolver el solapamiento de PR #834 y #835.

Conseguir CI completo PASS en el HEAD actualizado.

Actualizar STATE-NOW con el commit c30fd850 y los resultados actuales.

Resolver la discrepancia entre bootstrap automático y apertura explícita de caja.

Recuperar el acceso autenticado al Preview y localizar #htmlTPV.

Acreditar MM_READY → MM_CONTEXT → CASHIER_STATE.

Comprobar el aislamiento Sandbox/Live y los efectos de Wix Apps.

Ejecutar pruebas Runtime read-only y guardar evidencias.

**P1 — Integración funcional**

Alta

0/12 tareas marcadas

Completar E2E de ventas y cobros en efectivo.

Verificar ledger, CajaActual e idempotencia bajo concurrencia.

Completar pruebas de arqueo X y cierre Z.

Integrar devolución nativa y su ledger inverso.

Validar permisos con identidades reales y diferentes roles.

Ejecutar reconciliación controlada de CitasF2/Bookings.

Resolver las tres incidencias de compensación financiera.

Validar claims y recuperación de webhooks.

Completar pruebas de Mis reservas y Mis pedidos.

Revisar las deudas restantes de Capa 0.

Validar exportaciones de auditoría y movimientos.

Decidir alcance de TPV custom frente a Wix POS/SumUp.

**P2 — Finalización y puesta en marcha**

Posterior

0/9 tareas marcadas

Completar integración de SharePoint y Capa 3.

Completar circuito de gestoría y evidencias.

Finalizar configuración de facturación.

Validar VERI\*FACTU con normativa y especificaciones oficiales.

Integrar proveedor de tarjeta si se aprueba el alcance.

Completar impresión térmica y hardware.

Completar aceptación fiscal, contable y laboral.

Realizar auditoría final de seguridad y accesibilidad.

Obtener aprobación expresa para puesta en producción.

Las casillas son un instrumento de seguimiento de este informe, no una actualización automática de GitHub ni una certificación de tareas realizadas.

## **11. Riesgos principales y medidas correctoras**

| Riesgo                   | Consecuencia                 | Tratamiento                      |
| ------------------------ | ---------------------------- | -------------------------------- |
| Desincronización Git/Wix | Código distinto en ejecución | Correlación de SHA y fingerprint |
| Bootstrap no alineado    | Inicialización inesperada    | Contrato único                   |
| Permisos incorrectos     | Operaciones no autorizadas   | Pruebas Runtime por rol          |
| Persistencia incierta    | Duplicación económica        | Read-back e idempotencia         |
| Proyección divergente    | Caja incorrecta              | Reconciliación                   |
| Efectos Wix Live         | Contaminación de datos       | Aislamiento y trazabilidad       |
| Webhook duplicado        | Operaciones repetidas        | Claims y locks                   |
| CI acoplada a secretos   | Falsos fallos                | Separar PR y Runtime             |
| Documentación obsoleta   | Decisiones erróneas          | STATE-NOW como SSOT              |

## **12. Protocolo operativo para continuar el desarrollo**

Este es el procedimiento que recomiendo mantener como estándar permanente.

### **A. Antes de modificar código**

1. Consultar el HEAD de `main`.
2. Consultar PR abiertas y ramas relacionadas.
3. Leer `STATE-NOW.md`.
4. Leer el contrato específico del módulo.
5. Inspeccionar código, tests y consumidores.
6. Identificar si existe ya una corrección en otra rama.

### **B. Durante el desarrollo**

- Trabajar mediante ramas y PR.
- Evitar cambios duplicados.
- No introducir contratos paralelos.
- Mantener un único código de negocio.
- Normalizar representaciones válidas.
- Devolver errores explícitos cuando los datos no sean válidos.
- Probar tanto el camino positivo como el negativo.
- No modificar históricos ni ledgers cerrados.

### **C. Al terminar cada modificación**

Ejecutar las comprobaciones pertinentes:

```
npm ci

npm run test:layer1
npm run test:layer2
npm test

npm run lint

npm run verify:wix-ecom-cart-v2
npm run verify:wix-ecom-order-transactions
npm run verify:wix-tpv-native-sdk
```

Los comandos son los scripts que aparecen en el `package.json` actual. Su ejecución y resultados deben quedar asociados a un SHA concreto.

### **D. Antes de cerrar una PR**

Comprobar:

- Que todos los checks necesarios estén verdes.
- Que no existan contratos duplicados.
- Que el widget y el controlador utilizan los mismos enums.
- Que los WebMethods están correctamente conectados.
- Que las capabilities coinciden con los permisos del backend.
- Que no hay estados huérfanos.
- Que la idempotencia se libera o conserva según el resultado de persistencia.
- Que los errores no se convierten silenciosamente en éxitos.

### **E. Validación Runtime**

Primero `bridge-smoke`, después `read-only` y finalmente las escrituras E2E en un ámbito expresamente aislado.

El procedimiento de Runtime debe registrar:

- Site ID.
- URL efectiva.
- SHA de GitHub.
- Código del componente instalado.
- Identidad y permisos.
- Estado de conexión.
- IDs de sesión y transacciones.
- Read-back.
- Resultado de conciliación.
- Efectos externos.

## **13. Condiciones de aceptación final**

No recomiendo establecer el GO comercial por un número determinado de tests superados.

El criterio debe ser funcional.

| Hito       | Condición de cierre                                       |
| ---------- | --------------------------------------------------------- |
| H1         | Bridge y Runtime read-only acreditados                    |
| H2         | Reservas, Members y reconciliación financiera verificadas |
| H3         | Permisos, eventos y controles de integridad aceptados     |
| H4         | TPV, caja, pagos y cierres E2E aceptados                  |
| Capa 3     | Exportación y transporte externo verificados              |
| Fiscalidad | Configuración y cumplimiento productivo acreditados       |
| Release    | Aprobación técnica y autorización del propietario         |

**Decisión actual**

NO-GO comercial

El proyecto puede continuar desarrollándose y probándose. No existe evidencia suficiente para declarar aceptado el conjunto del sistema en Wix Runtime ni para autorizar su operación comercial.

## **14. Punto de partida recomendado para la siguiente sesión**

Mi recomendación es no empezar otra ronda de refactorización general.

El orden óptimo es:

1. **Cerrar el gobierno de CI:** resolver PR #834 y #835 y obtener un CI completo satisfactorio.
2. **Cerrar Hito 1:** corregir autenticación/identificación del frame y acreditar el handshake real.
3. **Alinear el bootstrap:** resolver la discrepancia de inicialización de caja.
4. **Validar Hito 4:** ejecutar el flujo completo de caja y efectivo con persistencia y read-back en entorno aislado.
5. **Continuar Hitos 2 y 3:** reconciliación de reservas, permisos y webhooks.
6. **Actualizar documentación:** consolidar resultados reales y eliminar contradicciones entre documentos.

### **Referencias técnicas de continuidad**

**Documentación principal**

- [AI-ENTRYPOINT](https://github.com/nachoortegazgz/marianmadridz/blob/main/docs/AI-ENTRYPOINT.md?utm_source=chatgpt.com)
- [AI-INDEX](https://github.com/nachoortegazgz/marianmadridz/blob/main/docs/AI-INDEX.md?utm_source=chatgpt.com)
- [STATE-NOW](https://github.com/nachoortegazgz/marianmadridz/blob/main/docs/STATE-NOW.md?utm_source=chatgpt.com)
- [PROJECT-CANON](https://github.com/nachoortegazgz/marianmadridz/blob/main/docs/PROJECT-CANON.md?utm_source=chatgpt.com)
- [TPV-UNIFIED-FLOW](https://github.com/nachoortegazgz/marianmadridz/blob/main/docs/TPV-UNIFIED-FLOW.md?utm_source=chatgpt.com)
- [RELEASE-READINESS](https://github.com/nachoortegazgz/marianmadridz/blob/main/docs/RELEASE-READINESS.md?utm_source=chatgpt.com)

  **Código**
- [Backend TPV](https://github.com/nachoortegazgz/marianmadridz/tree/main/src/backend/tpv?utm_source=chatgpt.com)
- [Controlador TPV](https://github.com/nachoortegazgz/marianmadridz/blob/main/src/public/tpvPageController.js?utm_source=chatgpt.com)
- [Widget Bridge](https://github.com/nachoortegazgz/marianmadridz/blob/main/src/public/widgetBridge.js?utm_source=chatgpt.com)
- [Widget HTML](https://github.com/nachoortegazgz/marianmadridz/blob/main/%23htmlTPV.txt?utm_source=chatgpt.com)

  **Seguimiento**
- [Pull Requests](https://github.com/nachoortegazgz/marianmadridz/pulls?utm_source=chatgpt.com)
- [GitHub Actions](https://github.com/nachoortegazgz/marianmadridz/actions?utm_source=chatgpt.com)
- [Backlog de incidencias](https://github.com/nachoortegazgz/marianmadridz/issues?utm_source=chatgpt.com)

## **15. Conclusión de la auditoría**

El proyecto no está en una fase inicial ni necesita ser reconstruido.

Tiene una base considerable de arquitectura, código de negocio, persistencia, contratos, pruebas offline e integraciones nativas.

Su principal deuda actual está en la **demostración de que todas esas piezas funcionan juntas en el entorno real de Wix**, en la reconciliación de determinados datos existentes y en la actualización de la documentación.

La estrategia debe cambiar de acumulación de funcionalidades a cierre de circuitos completos.

El indicador de progreso debe ser:

**Operación solicitada → ejecución → persistencia → read-back → conciliación → evidencia.**

Hasta que ese circuito esté demostrado, una funcionalidad debe considerarse implementada, pero no aceptada.

Alcance de esta auditoría: revisión GitHub y documentación/código de main. No se han modificado archivos, fusionado PR, ejecutado suites locales ni realizado escrituras o pruebas en Wix Runtime durante esta intervención. Las métricas y observaciones históricas se identifican con su ejecución o fecha correspondiente.

**Siguiente trabajo recomendado:** consolidar #834/#835, corregir la divergencia del bootstrap y preparar la primera aceptación Runtime read-only correlacionada con `c30fd850`. También puedo mantener un seguimiento diario de PR, CI y evidencias Runtime hasta cerrar H1.

🔎Vigilar PR, CI y RuntimeToca para configurar
