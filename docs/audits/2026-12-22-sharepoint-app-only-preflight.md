# SharePoint app-only preflight (2026-12-22)

## Scope and safety

The administrative WebMethod `runSharePointAppOnlyPreflight` is read-only against Microsoft Graph resources. Its only POST is the OAuth 2.0 client-credentials token exchange with Entra ID. It performs no SharePoint create, update, upload, move, or delete operation.

The check sequence is:

1. Read the five required Wix Secrets Manager entries through `wix-secrets-backend.v2` with elevated permissions. Only presence booleans and sanitized error codes are returned.
2. Request an app-only token using `https://graph.microsoft.com/.default`; require `token_type=Bearer`. If JWT claims are readable, report `roles` and `scp` without returning the token. Reject delegated-only tokens and an explicit roles claim that omits `Sites.Selected`.
3. Directly request `GET /drives/{driveId}/root`. Then issue a secondary `GET /sites/{siteId}/drives` diagnostic. A 403/empty enumeration does not invalidate a successful direct drive-root read; the direct root access is the primary test for the selected drive.

The canonical target is pinned in code:
- Site: `marianmadrid.sharepoint.com,d79a8c74-095b-47b0-b8ff-cf7b7160474b,bd23dc90-bba6-4657-a380-0db8d163f1ba`
- Library: `MarianMadrid_RegistroFiscal`
- Drive ID: canonical value is held in code and must not be copied into secret values from an unverified source.

## Wix site identity

The Wix MCP inventory resolves `Marian Madrid Peluquería y Estética` to `188bed94-177c-4bc9-a9f0-35080d874f3e`, status Draft, Velo enabled, Stores Catalog V3 and Invoices V1 installed. This matches `wix.config.json`. The alternative ID `2a7bd7c2-437e-4c4e-9586-9f6973eb27cb` did not resolve and is not the configured site.

## Invoices V1 automation audit

Read-only Wix Automations API query on the configured Draft site returned four automations triggered by the Invoices V1 app:
- Send invoice to customer — INACTIVE
- Generate receipt for invoice payment — INACTIVE
- ALERTA FACTURAS VENCIDAS - Cobro Interno — INACTIVE
- 💰 DINERO EN CAJA - Factura Pagada — INACTIVE

A separate query of active automations returned seven active items; their returned actions are email/notification actions, not invoice-creation actions. No active invoice-triggered automation was observed in this query. This is a point-in-time audit of public Automations API records, not proof about hidden unpublished builder drafts or external integrations.

## Operator runbook

### 1. Wix Secrets Manager (site Draft)

In the Dashboard for the site whose ID is `188bed94-177c-4bc9-a9f0-35080d874f3e`, verify these existing secret names. Do not create, rename, delete, or rotate secrets as part of this PR:

- `MM_GRAPH_TENANT_ID`
- `MM_GRAPH_CLIENT_ID`
- `MM_GRAPH_CLIENT_SECRET`
- `MM_GRAPH_SITE_ID`
- `MM_GRAPH_DRIVE_ID`

Set the tenant and client IDs to the Entra tenant/application IDs; set the site and drive values to the canonical target. Never paste secret values into chat, source code, logs, or a WebMethod response. The existing `MM_GRAPH_*` names remain the canonical source of truth; this PR does not rename or migrate secrets.

### 2. Entra ID and SharePoint site grant

1. Use the app registration identified by `MM_GRAPH_CLIENT_ID` in the tenant identified by `MM_GRAPH_TENANT_ID`.
2. Add Microsoft Graph **Application** permission `Sites.Selected`; grant tenant admin consent.
3. Separately grant that application the **Read** role on the single SharePoint site `/sites/MarianMadridCumplimiento`. Tenant consent to `Sites.Selected` alone is not the site-specific grant.
4. Verify that the existing client secret is present in Wix Secrets Manager as `MM_GRAPH_CLIENT_SECRET`. Do not rotate or replace it without explicit owner authorization.
5. Do not grant `Sites.Read.All` or `Sites.FullControl.All` as a workaround. This preflight only needs site-specific read access. Any later delivery feature that writes files must be separately reviewed and granted the minimum write role only after its own approval.

### 3. Wix Preview

1. Commit/sync the PR branch to the Wix site's Git-connected repository and open Preview for the configured Draft site.
2. Create/open a temporary hidden page whose Wix page permissions are restricted to site administrators. Add this page code (or the equivalent call to an existing admin-only page):
   ```js
   import { runSharePointAppOnlyPreflight } from "backend/exports/sharePointPreflight.web";

   $w.onReady(async () => {
     try {
       const result = await runSharePointAppOnlyPreflight();
       console.info("SharePoint app-only preflight", result);
     } catch (error) {
       console.error("SharePoint app-only preflight invocation failed", {
         code: error?.code || "ADMIN_WEBMETHOD_CALL_FAILED"
       });
     }
   });
   ```
   The WebMethod itself enforces `Permissions.Admin`; never replace it with `Permissions.Anyone` or expose an unauthenticated HTTP function.
3. Open Wix Preview while signed in as a site administrator and load that hidden page. Read the sanitized result in the Preview developer console.
4. Expected green response: `status: "OK"`, all five `secrets.checks[].present === true`, `oauth.authenticated === true`, `oauth.tokenType === "Bearer"`, `graph.root.accessible === true`, and `graph.writesPerformed === 0`.
5. If direct root returns 401, verify client credentials/token audience. If it returns 403, verify admin consent and the site-specific `Sites.Selected` Read grant. If the root succeeds but enumeration returns 403/empty, record that secondary diagnostic; it is not a failure of the direct-drive check.
6. Do not run upload, read-back checksum, or write tests as part of this preflight. Those belong to a separate controlled delivery certification.

## Result contract

- `OK`: all five secrets present, canonical target matched, app-only Bearer token accepted, and direct drive root GET succeeded.
- `BLOCKED`: missing secrets, noncanonical target, OAuth authorization failure, delegated token, or Graph root 401/403.
- `ERROR`: transport or malformed-response failure.

No token, client secret, or secret fragment is returned or logged.
