# Plan Técnico de Integración: Cumplimiento Normativo SIF y VERI\*FACTU

**Marco Jurídico de Referencia:**  
* **Ley 58/2003, General Tributaria** (art. 29.2.j incorporado por Ley 11/2021 de medidas antifraude).  
* **Real Decreto 1007/2023**, de 5 de diciembre (**RRSIF** — Reglamento de requisitos de los sistemas informáticos de facturación).  
* **Orden HAC/1177/2024**, de 17 de octubre (Desarrollo técnico, funcional, especificaciones de huella, QR, esquemas XSD y servicios SOAP).  
* **Documentación Técnica Oficial de la AEAT:** Especificaciones de los Servicios Web de Suministro de Registros de Facturación (v1.0/v1.1), Algoritmo de codificación de huella/hash (v0.1.2) y Especificaciones técnicas del código QR (v0.5.0).

---

## 1. Elección de Modalidad Estratégica: VERI\*FACTU vs. No VERI\*FACTU

La normativa contempla dos modalidades operativas para un Sistema Informático de Facturación (SIF):

| Requisito / Obligación | Modalidad VERI\*FACTU (Recomendada) | Modalidad No VERI\*FACTU (In-situ) |
| :--- | :--- | :--- |
| **Remisión a la AEAT** | **Automática, continua e instantánea** por cada factura. | Solo bajo requerimiento formal de la inspección. |
| **Firma Electrónica XML** | **Eximida en cada registro** (la seguridad se delega al canal mTLS del envío). | **Obligatoria por cada factura** con firma electrónica avanzada XAdES-BES. |
| **Registro de Eventos (Log SIF)** | No exigido de forma estricta ante la AEAT. | **Obligatorio**: log de al menos 9 eventos, resumen cada 6 h y ante apagado. |
| **Código QR en Ticket** | Incluye URL de cotejo directo + leyenda `"VERI*FACTU"`. | Incluye URL de cotejo alternativo sin leyenda `"VERI*FACTU"`. |
| **Presunción de Cumplimiento** | Máxima seguridad jurídica frente a inspecciones. | Sometido a auditoría exhaustiva de integridad in-situ. |

**Decisión para Marian Madrid:** Se adopta exclusivamente la modalidad **VERI\*FACTU**. Elimina la necesidad de implementar criptografía XAdES en cada ticket y el complejo registro de eventos cada 6 horas, reduciendo la sobrecarga de la plataforma Velo/Wix.

---

## 2. Diagnóstico de la Arquitectura Actual en el Repositorio

En `nachoortegazgz/marianmadridz`, los cimientos de la capa fiscal ya existen en `src/backend/`, pero están confinados bajo aislamiento estricto (`AEAT_TPV_FISCAL_WRITES_ENABLED = false`, `PRODUCTION_APPROVED = false`, `ALLOWED_ENVIRONMENTS = ["TEST_EXTERNAL"]`).

```
┌────────────────────────────────────────────────────────────────────────┐
│                        ARQUITECTURA DE INTEGRACIÓN                     │
├───────────────────────┬───────────────────────┬────────────────────────┤
│      WIX VELO TPV     │   GATEWAY MTLS (CLI)  │       SEDE AEAT        │
│   `aeatRecordBuilder` │   `services/`         │   Servicio Web SOAP    │
│   `aeatFiscalLedger`  │   Certificado FNMT    │   `SuministroLR.xsd`   │
│   `aeatHash` / `QR`   │   Validación XSD/lxml │   `TIKE-CONT/ValidarQR`│
└───────────────────────┴───────────────────────┴────────────────────────┘
```

### Brechas identificadas a resolver (Issue `#1792` P0)
1. **Procedencia de rectificativas en servicios duales (`F1 + F2`):** La anulación o rectificación de un servicio dual debe desglosar si rectifica el importe de `F1` o si afecta a la fase técnica `F2` (que tiene importe 0 €).
2. **Motivos de rectificación normalizados (R1 a R5):** El generador actual no tipifica en interfaz el motivo legal de rectificación según la tabla de la Orden HAC/1177/2024 (`R1` error fundado en derecho, `R2` concurso, `R3` crédito incobrable, `R4` resto de causas, `R5` facturas simplificadas).
3. **Modalidad rectificativa (`S` vs `I`):** Solo contempla sustitución (`S`), faltando la rectificación por diferencias (`I`).
4. **Limitación de transporte mTLS en Wix:** El entorno de ejecución de Wix Velo (`wix-fetch`) no permite adjuntar certificados cliente `.p12` / `.pem` para autenticación mutua TLS con la AEAT. La comunicación SOAP debe canalizarse a través de un **Gateway proxy mTLS seguro** (`services/aeat_gateway/` en Render o Cloudflare Worker con mTLS saliente).

---

## 3. Especificación Técnica de los Componentes según la AEAT

### 3.1 Estructura del Mensaje XML y Esquemas XSD
Los registros se estructuran según los esquemas oficiales de la AEAT (`SuministroLR.xsd` con prefijo `sum` y `SuministroInformacion.xsd` con prefijo `sum1`):

* **Elemento raíz:** `sum:RegFactuSistemaFacturacion`
  * **`Cabecera`:**
    * `ObligadoEmision`: `NombreRazon` y `NIF` de Marian Madrid Casado.
    * `Remitente`: NIF y Nombre del titular del certificado que efectúa la remisión.
  * **`RegistroFactura`:**
    * **`RegistroAlta`:**
      * `IDVersion`: `"1.0"` (según Orden HAC/1177/2024).
      * `IDFactura`:
        * `IDEmisorFactura`: NIF del salón.
        * `NumSerieFactura`: Serie y número (ej. `TPV2027-000001` para ordinarias `F1`, `SIMP2027-000001` para tickets `F2`).
        * `FechaExpedicionFactura`: Formato estricto `DD-MM-YYYY`.
      * `NombreRazonEmisor`: Nombre fiscal completo.
      * `TipoFactura`: `F1` (Factura con NIF cliente), `F2` (Factura simplificada / Ticket habitual del salón), `R1`–`R5` (Rectificativas).
      * `DescripcionOperacion`: Descripción del servicio (ej. "Servicios de peluquería y estética").
      * `FacturaSimplificadaArt72_73`: `"N"` (salvo supuestos específicos).
      * `Desglose`:
        * `DetalleDesglose`:
          * `Impuesto`: `"01"` (IVA).
          * `ClaveRegimen`: `"01"` (Operación de régimen general).
          * `CalificacionOperacion`: `"S1"` (Operación sujeta y no exenta sin inversión del sujeto pasivo).
          * `TipoImpositivo`: `"21.00"`
          * `BaseImponibleOimporteNoSujeto`: Base imponible (con 2 decimales, ej. `"82.64"`).
          * `CuotaRepercutida`: Cuota de IVA (con 2 decimales, ej. `"17.36"`).
      * `CuotaTotal`: Total de impuestos (ej. `"17.36"`).
      * `ImporteTotal`: Total cobrado al cliente (ej. `"100.00"`).
      * `Encadenamiento`:
        * Si es la primera factura del sistema: `<PrimerRegistro>S</PrimerRegistro>`.
        * Si no es la primera: `IDEmisorFactura`, `NumSerieFactura`, `FechaExpedicionFactura` y `Huella` (los **primeros 64 caracteres** del hash del registro inmediatamente anterior).
      * `SistemaInformatico`:
        * `NombreRazon`: Razón social del productor del software.
        * `NIF`: NIF del productor.
        * `NombreSistemaInformatico`: Nombre comercial del SIF.
        * `IdSistemaInformatico`: Identificador de versión (máx. 2 caracteres alfanuméricos en configuración interna).
        * `Version`: Versión del software.
        * `NumeroInstalacion`: Código de instalación física o lógica.
        * `TipoUsoPosibleSoloVerifactu`: `"S"` (nuestro software se produce exclusivamente como VERI\*FACTU).
        * `TipoUsoPosibleMultiOT`: `"N"`.
        * `IndicadorMultiplesOT`: `"N"`.
      * `FechaHoraHusoGenRegistro`: Timestamp exacto en formato ISO 8601 con zona horaria (ej. `2027-01-15T10:30:00+01:00`).
      * `TipoHuella`: `"01"` (SHA-256).
      * `Huella`: Hash calculado de 64 caracteres hexadecimales en mayúsculas.

---

### 3.2 Algoritmo Oficial de Huella o Hash (SHA-256)
El cálculo de la huella del registro de alta está estandarizado por el documento técnico de la AEAT (v0.1.2).

1. **Cadena de entrada (concatenación `nombre=valor` separados por `&`):**
   ```text
   IDEmisorFactura=12345678Z&NumSerieFactura=TPV2027-0001&FechaExpedicionFactura=15-01-2027&TipoFactura=F2&CuotaTotal=17.36&ImporteTotal=100.00&Huella=HUELLA_ANTERIOR_64_CHARS&FechaHoraHusoGenRegistro=2027-01-15T10:30:00+01:00
   ```
   *(Nota: Si es el primer registro, el campo `Huella=` va vacío: `...&Huella=&FechaHoraHusoGenRegistro=...`)*.
2. **Cálculo criptográfico:**
   $$\text{Huella} = \text{SHA-256}(\text{CadenaUTF8}).\text{toUpperCase}()$$
3. **Regla de integridad:** El valor resultante (64 caracteres hexadecimales en mayúsculas) se almacena dentro de la etiqueta `<Huella>` del propio XML antes del envío.

---

### 3.3 Código QR Tributario e Impresión en Ticket (80 mm)
Regulado por los artículos 20 y 21 de la Orden HAC/1177/2024 y el documento técnico del QR (v0.5.0):

1. **Especificaciones físicas de la imagen QR:**
   * **Estándar:** ISO/IEC 18004.
   * **Nivel de corrección de errores:** **M** (Medium).
   * **Tamaño impreso en ticket:** Entre **30 × 30 mm y 40 × 40 mm**.
   * **Zona silenciosa:** Margen perimetral en blanco de al menos 2 mm.
   * **Ubicación:** Al principio del ticket o inmediatamente después de los datos identificativos del emisor.
2. **URL de cotejo codificada en el QR:**
   En modalidad VERI\*FACTU, el código QR contiene única y exclusivamente esta URL pública (sin saltos de línea ni textos extra):
   ```text
   https://www2.agenciatributaria.gob.es/wlpl/TIKE-CONT/ValidarQR?nif=12345678Z&numserie=TPV2027-0001&fecha=15-01-2027&importe=100.00
   ```
   *Parámetros GET obligatorios:*
   * `nif`: NIF del salón emisor.
   * `numserie`: Serie y número completo de la factura (URL-encoded).
   * `fecha`: Fecha de expedición en formato `DD-MM-YYYY`.
   * `importe`: Importe total con punto decimal (sin separador de miles, ej. `100.00`).
3. **Leyenda obligatoria impresa junto al QR:**
   Debe figurar de forma visible y legible el texto literal:
   $$\text{\bf "Factura verificable en la sede electrónica de la AEAT"}\quad\text{o}\quad\text{\bf "VERI*FACTU"}$$

---

### 3.4 Transporte Seguro: Pasarela mTLS y Servicios Web SOAP
* **Protocolo:** SOAP 1.1 sobre HTTPS con autenticación mutua (mTLS mediante certificado electrónico cualificado de persona física o jurídica).
* **Servicio Web:** `SuministroFacturasEmitidas` (WSDL oficial publicado en la sede electrónica de la AEAT).
* **Endpoints oficiales:**
  * **Entorno de Pruebas (PRE-Producción):**  
    `https://pre-verifactu.agenciatributaria.gob.es/wlpl/TIKE-CONT/ws/SuministroLR`
  * **Entorno Real (Producción):**  
    `https://verifactu.agenciatributaria.gob.es/wlpl/TIKE-CONT/ws/SuministroLR`
* **Arquitectura de Conectividad para Wix:**
  Dado que Wix Velo no soporta certificados cliente en llamadas `wix-fetch`, se despliega un servicio intermedio (`services/aeat_gateway`):
  1. Wix genera el XML canónico y su hash SHA-256.
  2. Wix envía el payload JSON/XML firmado con token interno al Gateway (alojado en Render o Cloudflare con IP fija y secreto compartido).
  3. El Gateway encapsula el mensaje en el sobre SOAP, adjunta el certificado digital de Marian Madrid (almacenado como secreto seguro) y realiza la llamada mTLS a la AEAT.
  4. La respuesta de la AEAT (`Correcto`, `AceptadoConErrores`, `Incorrecto` con códigos de error oficiales) se devuelve a Wix para su registro en `AeatFiscalOutbox` y `AeatFiscalLedger`.

---

### 3.5 Declaración Responsable del SIF (Art. 12 RRSIF)
El sistema debe incorporar por imperativo legal una Declaración Responsable firmada electrónicamente por el desarrollador que certifique el cumplimiento del RD 1007/2023 y la Orden HAC/1177/2024.
* Ya estructurada en `src/backend/aeatSif.js`.
* Debe ser accesible visualmente para el usuario desde la interfaz administrativa (`/zona-marian`) y exportable en formato digital legible ante una inspección tributaria.

---

## 4. Plan de Integración en 5 Fases

```
┌────────────────────────────────────────────────────────────────────────┐
│                        FASES DEL PLAN DE INTEGRACIÓN                   │
├─────────────┬─────────────┬─────────────┬─────────────┬────────────────┤
│   FASE 1    │   FASE 2    │   FASE 3    │   FASE 4    │    FASE 5      │
│ Resolución  │ Gateway     │ Pruebas     │ Impresión   │ Conmutación    │
│ Defectos P0 │ mTLS        │ PRE-AEAT    │ QR Ticket   │ Producción     │
│ Rectificac. │ Certificado │ Sandbox     │ 80 mm       │ Declaración    │
└─────────────┴─────────────┴─────────────┴─────────────┴────────────────┘
```

### Fase 1 · Resolución de Defectos Funcionales P0 (Issue `#1792`)
* **Objetivo:** Adaptar el generador de registros XML a toda la casuística de facturación del salón.
* **Acciones:**
  1. Modificar `src/backend/aeatRecordBuilder.js` para soportar motivos de rectificación `R1` a `R5` con captura en la UI de `/tpv`.
  2. Implementar soporte para facturas rectificativas por diferencias (`I`) y por sustitución (`S`).
  3. Desacoplar la anulación de servicios duales (`F1 + F2`) asegurando que el XML solo impute base imponible a `F1` y declare `F2` como registro vinculado a importe cero.
  4. Validar los XML generados contra los esquemas XSD oficiales mediante `services/aeat_validator/validator.py` con `lxml`.

### Fase 2 · Despliegue del Gateway mTLS y Gestión de Certificados
* **Objetivo:** Habilitar el canal de comunicaciones cifrado con la Agencia Tributaria.
* **Acciones:**
  1. Configurar el servicio en `services/aeat_gateway` con Node.js/Python utilizando `https.Agent` configurado con `cert`, `key` y `passphrase` del certificado FNMT de Marian Madrid.
  2. Cargar el certificado en el gestor de secretos de la infraestructura de backend (nunca en el repositorio Git).
  3. Implementar autenticación API Token entre Wix Backend (`src/backend/aeatSoap.js`) y el Gateway mTLS.
  4. Implementar control de reintentos y almacenamiento en cola ante caídas de red o indisponibilidad de la sede de la AEAT.

### Fase 3 · Homologación en el Entorno de Pruebas Externas de la AEAT (PRE)
* **Objetivo:** Obtener validación oficial del formato, huella y flujo sin consecuencias fiscales.
* **Acciones:**
  1. Conmutar temporalmente `src/backend/aeatSoap.js` hacia los endpoints de pre-producción de la AEAT (`pre-verifactu.agenciatributaria.gob.es`).
  2. Enviar lote de pruebas:
     * 10 facturas simplificadas `F2`.
     * 2 facturas ordinarias `F1` con NIF cliente.
     * 2 facturas rectificativas (`R1` y `R4`).
     * 1 registro de anulación.
  3. Verificar que la respuesta SOAP devuelve `EstadoEnvio = "Correcto"` y registrar los códigos de respuesta en `AeatFiscalOutbox`.

### Fase 4 · Integración en TPV y Representación Gráfica (Ticket 80 mm)
* **Objetivo:** Imprimir el ticket legal con QR y leyenda oficial en el salón.
* **Acciones:**
  1. Integrar el generador de QR (`src/backend/aeatQr.js`) en el flujo de finalización de venta de `src/backend/tpv/tpvVentas.web.js`.
  2. Enviar la URL generada al widget `#htmlTPV.txt` a través de `widgetBridge.js`.
  3. Ajustar la plantilla de impresión de tickets `@media print` en `#htmlTPV.txt` para renderizar el lienzo QR con tamaño exacto entre 30 y 40 mm, zona silenciosa de 2 mm y la leyenda obligatoria `"Factura verificable en la sede electrónica de la AEAT"`.
  4. Escanear físicamente los tickets impresos con smartphone para verificar que el navegador abre la URL de cotejo de la AEAT y muestra los datos correctos de la factura.

### Fase 5 · Conmutación a Producción y Publicación de la Declaración Responsable
* **Objetivo:** Cumplimiento legal efectivo y activación operativa.
* **Acciones:**
  1. Actualizar `MM_FISCAL_ISSUER_CONFIG` en Wix Secrets Manager con los datos definitivos validados con la asesoría fiscal.
  2. Conmutar en `internalConfig.js`:
     * `AEAT_TPV_FISCAL_WRITES_ENABLED = true`
     * `PRODUCTION_APPROVED = true`
     * `AEAT_EXTERNAL_COMMUNICATIONS_ENABLED = true`
     * `ALLOWED_ENVIRONMENTS = ["PRODUCTION", "TEST_EXTERNAL"]`
  3. Conectar el endpoint SOAP al entorno de producción real de la AEAT.
  4. Publicar la Declaración Responsable en el panel de `/zona-marian` para consulta y descarga.

---

## 5. Matriz de Contratos de Datos y Módulos Afectados

| Componente | Archivo en Repositorio | Función en la Integración | Estado |
| :--- | :--- | :--- | :--- |
| **Ledger Inmutable** | `src/backend/aeatFiscalLedger.js` | Persistencia *append-only* en `AeatFiscalLedger` con lock distribuido | Preparado |
| **Generador XML** | `src/backend/aeatRecordBuilder.js` | Construcción de `RegistroAlta` y `RegistroAnulacion` conforme a XSD | Pendiente Fase 1 |
| **Huella SHA-256** | `src/backend/aeatHash.js` | Concatenación normalizada y cálculo de huella encadenada | Validado |
| **Generador QR** | `src/backend/aeatQr.js` | Generación de URL oficial de cotejo y matriz gráfica nivel M | Validado |
| **Cliente SOAP** | `src/backend/aeatSoap.js` | Construcción del sobre SOAP y llamada al Gateway mTLS | Pendiente Fase 2 |
| **Gateway Proxy** | `services/aeat_gateway/` | Puente seguro mTLS con certificado de cliente FNMT | Pendiente Fase 2 |
| **Validador XSD** | `services/aeat_validator/validator.py` | Suite de validación offline estricta con esquemas de la AEAT | Validado |
| **Ticket 80 mm** | `/#htmlTPV.txt` | Renderizado gráfico de QR (30–40 mm) y leyenda VERI\*FACTU | Pendiente Fase 4 |
| **Declaración SIF** | `src/backend/aeatSif.js` | Certificación formal del desarrollador (Art. 12 RRSIF) | Preparado |

---

## 6. Calendario y Fechas Límite Legales

* **Entrada en vigor del marco técnico:** La Orden HAC/1177/2024 entró en vigor el **29 de octubre de 2024**.
* **Obligatoriedad para Productores/Desarrolladores de Software:** Plazo máximo de 9 meses desde la orden ministerial (**29 de julio de 2025**) para comercializar software plenamente adaptado.
* **Obligatoriedad para Autónomos y Pymes (Usuarios finales como Marian Madrid):** El Real Decreto-ley 43/2026 amplió el plazo de adaptación obligatoria para contribuyentes que no tributan en el SII hasta el **6 de octubre de 2028**.
* **Estrategia para el Salón:** Mantener el aislamiento sellado en el MVP comercial del salón (cierre de caja contable ordinario) y ejecutar este plan de 5 fases de forma controlada a lo largo del periodo de transición hacia 2028.
