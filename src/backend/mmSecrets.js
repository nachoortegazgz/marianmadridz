/*
=============================================================================
MODULE: backend/mmSecrets.js
VERSION: v5015-ALIGNED
BASE: v5009-FISCAL-V20.1 + verificacion contra internalConfig v12.0 y
      consumidores de v5015 (cajas.web, eventLog, securityEngine,
      fiscalDocuments, events, audit).
RESPONSIBILITY: Nombres canonicos de secretos Wix.
STANDARDS: G10 ASCII Strict.

CAMBIOS DE ALINEACION v5015-ALIGNED:
  ALN-01: Sin cambios funcionales respecto a v5009. Todos los nombres
          referenciados por los consumidores v5015 existen:
            - SECRETS.FISCAL_KEY (securityEngine, horario.web)
            - SECRETS.FISCAL_ISSUER_CONFIG (secretAccess / emisores fiscales)
          CERO-DEUDA ZC-07: AUTH_JWT_KEY, ADMIN_EMAILS y CAJERO_EMAILS
          eliminados del mapa SECRETS (consumidor null verificado).

CORRECTIONS (heredadas):
  [VF-01].
=============================================================================
*/

export const SECRETS = Object.freeze({
    // Identidad/configuración fiscal; su presencia no habilita producción fiscal.
    FISCAL_KEY: "SECRET_FISCALKEY",
    FISCAL_ISSUER_CONFIG: "MM_FISCAL_ISSUER_CONFIG",
    AEAT_GATEWAY_URL: "MM_AEAT_GATEWAY_URL",
    AEAT_GATEWAY_HMAC_SECRET: "MM_AEAT_GATEWAY_HMAC_SECRET",
    MAPA_STAFF: "MAPA_STAFF",

    // Microsoft Graph app-only SharePoint delivery. Values live only in Wix Secrets Manager.
    GRAPH_TENANT_ID: "MM_GRAPH_TENANT_ID",
    GRAPH_CLIENT_ID: "MM_GRAPH_CLIENT_ID",
    GRAPH_CLIENT_SECRET: "MM_GRAPH_CLIENT_SECRET",
    GRAPH_SITE_ID: "MM_GRAPH_SITE_ID",
    GRAPH_DRIVE_ID: "MM_GRAPH_DRIVE_ID",
    // SharePoint paths derive from the verified library schema in sharePointGraph.js.

    // CERO-DEUDA ZC-07: eliminados AUTH_JWT_KEY (securityEngine ya no
    // emite JWT), ADMIN_EMAILS y CAJERO_EMAILS (roles viven en
    // MapaStaff.rolWebsite desde v5010; consumidor null verificado grep).

});
