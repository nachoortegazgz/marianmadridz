# Política de cookies y especificación del consentimiento

**Última revisión:** 22 de diciembre de 2026

## 1. Qué son y qué categorías pueden utilizarse

Las cookies y tecnologías similares permiten almacenar o recuperar información del dispositivo. El sitio podrá utilizar:

- **Técnicas o necesarias:** imprescindibles para prestar el servicio solicitado, mantener la sesión, seguridad o recordar la elección de privacidad. No requieren consentimiento cuando encajan en las excepciones legales.
- **Preferencias:** recuerdan elecciones no imprescindibles; se bloquearán hasta obtener consentimiento cuando la normativa lo exija.
- **Analítica:** miden el uso del sitio. No se instalarán ni activarán antes del consentimiento.
- **Publicidad o marketing:** miden campañas o permiten personalización publicitaria. No se activarán antes del consentimiento.

La lista exacta de cookies, proveedor, finalidad, duración, titularidad y transferencias debe generarse a partir de un escaneo del sitio publicado y mantenerse actualizada. No se inventa aquí un inventario de cookies: {{INVENTARIO_COOKIES_VERIFICADO_URL_O_ANEXO}}.

## 2. Cómo gestionar el consentimiento

Al entrar por primera vez se mostrará un banner con información clara y enlace a esta política. Las opciones **«Aceptar todo»**, **«Rechazar todo»** y **«Configurar»** aparecerán en la misma capa, con el mismo nivel de visibilidad y facilidad de interacción. No se interpretará la navegación, el silencio, el scroll ni el cierre del banner como consentimiento.

El panel de configuración permitirá aceptar o rechazar por finalidad, con casillas desmarcadas inicialmente para categorías no necesarias. La opción de guardar sin seleccionar ninguna categoría equivaldrá a rechazar todas las cookies no necesarias. El usuario podrá reabrir el panel desde un enlace permanente «Configurar cookies» en el pie del sitio.

## 3. Especificación técnica del banner Wix

**Integración preferente:** utilizar el Centro de privacidad / banner nativo de Wix cuando permita satisfacer todos los requisitos. Para código Velo compatible con el proyecto, la API documentada para la política de consentimiento del visitante es consentPolicyManager de @wix/site; no introducir imports nuevos de módulos obsoletos.

Ejemplo orientativo de API (no es código listo para pegar; selected debe proceder del estado real del panel):

    import { consentPolicyManager } from "@wix/site";

    const current = consentPolicyManager.getCurrentConsentPolicy();
    const previousPolicy = current.policy;

    const nextPolicy = {
      essential: true,
      functional: selected.functional,
      analytics: selected.analytics,
      advertising: selected.advertising,
      dataToThirdParty: selected.dataToThirdParty
    };

    const policyDetails = await consentPolicyManager.setConsentPolicy(
      nextPolicy,
      (details) => { /* persistir estado UI no sensible */ },
      (error) => { /* mantener scripts opcionales bloqueados */ }
    );

    consentPolicyManager.onConsentPolicyChanged((event) => {
      // event.policy es la política vigente del visitante.
    });

El SDK documenta getCurrentConsentPolicy(), setConsentPolicy(policy, successCallback, errorCallback) y onConsentPolicyChanged(handler). La API indica que los cambios surten efecto después de refrescar la página; por ello, el controlador debe bloquear las etiquetas no esenciales en la sesión actual hasta el refresco y volver a evaluar la política al cargar. Si el usuario revoca consentimiento, se detendrá la carga futura de etiquetas y se impedirá que se reactiven en navegación posterior.

### Comportamiento exigido

1. Antes de una elección, bloquear scripts, píxeles, iframes y SDK no esenciales, incluidos analítica y marketing.
2. Mantener disponibles únicamente cookies estrictamente necesarias.
3. «Aceptar todo» activa las finalidades no necesarias descritas y autorizadas.
4. «Rechazar todo» conserva solo las necesarias.
5. «Configurar» abre directamente el panel granular, sin pasos intermedios.
6. No marcar por defecto categorías opcionales.
7. Guardar evidencia mínima de la elección (estado, fecha, versión de política) sin crear perfiles innecesarios.
8. Permitir retirar o modificar el consentimiento desde todas las páginas.
9. Verificar que scripts de terceros no se descargan ni ejecutan antes del consentimiento, también en primera carga, navegación SPA, iframes y etiquetas insertadas por aplicaciones Wix.
10. Repetir pruebas tras instalar aplicaciones, modificar código personalizado o cambiar herramientas de analítica.

**Nota de compatibilidad:** la documentación Wix distingue el SDK @wix/site para gestionar la política del visitante y las opciones de configuración del banner del Centro de privacidad / API @wix/consent-policy. Antes de desarrollar un banner propio debe comprobarse si el banner nativo satisface los tres controles requeridos. No duplicar dos CMP simultáneos.

## 4. Inventario y actualización

El inventario real se completará tras inspeccionar el sitio publicado con herramientas de navegador y comprobar las cookies antes y después de cada elección. Cada entrada contendrá nombre, dominio, proveedor, finalidad, categoría, duración, propia/tercero y transferencia internacional, si procede.

## 5. Normativa y fuentes

- Art. 22.2 LSSI-CE.
- RGPD, arts. 4.11, 6 y 7.
- Guía sobre el uso de las cookies de la AEPD: https://www.aepd.es/guias/guia-cookies.pdf.
- Wix Site SDK – Consent Policy Manager: https://dev.wix.com/docs/sdk/host-modules/site/consent-policy-manager/introduction.
- Wix – Implement cookie consent requirements: https://dev.wix.com/docs/build-apps/launch-your-app/legal-and-security/gdpr-compliance/implement-cookie-consent-requirements.

---

**Pendiente de verificación técnica:** inventariar cookies reales en el sitio publicado; revisar cada aplicación Wix y script personalizado; configurar el banner en el Editor / Centro de privacidad; comprobar con navegador limpio que analytics/marketing permanecen bloqueados hasta consentir; y probar aceptación, rechazo, granularidad y revocación.
