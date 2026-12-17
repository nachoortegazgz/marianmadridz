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
            - SECRETS.FISCAL_KEY (cajas.web, securityEngine)
            - SECRETS.FISCAL_NIF_EMISOR (cajas.web, events)
            - SECRETS.FISCAL_SIGNER_ENDPOINT / _BEARER (cajas.web)
          CERO-DEUDA ZC-07: AUTH_JWT_KEY, ADMIN_EMAILS y CAJERO_EMAILS
          eliminados del mapa SECRETS (consumidor null verificado).

CORRECTIONS (heredadas):
  [VF-01].
=============================================================================
*/

export const SECRETS = Object.freeze({
    // Fiscal (obligatorio Veri*factu)
    FISCAL_KEY: "SECRET_FISCALKEY",
    FISCAL_NIF_EMISOR: "FISCAL_NIF_EMISOR",
    FISCAL_ISSUER_CONFIG: "MM_FISCAL_ISSUER_CONFIG",

    // Firma X.509 delegada en microservicio externo
    FISCAL_SIGNER_ENDPOINT: "FISCAL_SIGNER_ENDPOINT",
    FISCAL_SIGNER_BEARER: "FISCAL_SIGNER_BEARER",

    // Microsoft Graph app-only SharePoint delivery. Values live only in Wix Secrets Manager.
    GRAPH_TENANT_ID: "MM_GRAPH_TENANT_ID",
    GRAPH_CLIENT_ID: "MM_GRAPH_CLIENT_ID",
    GRAPH_CLIENT_SECRET: "MM_GRAPH_CLIENT_SECRET",
    GRAPH_SITE_ID: "MM_GRAPH_SITE_ID",
    GRAPH_DRIVE_ID: "MM_GRAPH_DRIVE_ID",
    // Explicit opt-in for synthetic-only SharePoint delivery tests.
    GRAPH_QA_DELIVERY_ENABLED: "MM_GRAPH_ENABLE_SYNTHETIC_DELIVERY",
    // Independent server-only key for short-lived local RAW synthetic capture windows.
    RAW_SYNTHETIC_CAPTURE_WINDOW: "MM_RAW_SYNTHETIC_CAPTURE_WINDOW",
    // PA-02 server-to-server read-only RAW reconciliation token.
    RAW_RECONCILE_API_TOKEN: "MM_RAW_RECONCILE_API_TOKEN",
    // SharePoint paths derive from the verified library schema in sharePointGraph.js.

    // CERO-DEUDA ZC-07: eliminados AUTH_JWT_KEY (securityEngine ya no
    // emite JWT), ADMIN_EMAILS y CAJERO_EMAILS (roles viven en
    // MapaStaff.rolWebsite desde v5010; consumidor null verificado grep).

});
