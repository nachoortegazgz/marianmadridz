# GitHub Actions — SharePoint Graph read-only preflight

## Purpose and safety boundary

The manual workflow `.github/workflows/m365-sharepoint-readonly-preflight.yml` runs
`scripts/m365/Provision-MarianaMadridRawQaTree.ps1` with the `-VerifyOnly` switch.
It performs Microsoft Graph GET requests only. It must not be used to provision
folders, write business records, change permissions, or enable RAW capture.

The workflow is deliberately manual (`workflow_dispatch`), has no schedule,
uses a dedicated GitHub Environment, and publishes only a sanitized JSON report
as a seven-day artifact. The report omits tenant/site/drive IDs, item IDs,
internal web URLs, certificate material, tokens, and the administrative app ID.
It retains the canonical site/library names, grant role, months, path/status
pairs, and aggregate verification counts.

## Required one-time GitHub configuration

Before running the workflow, configure the following in repository Settings.

1. Create the GitHub Environment named exactly `m365-readonly-preflight`.
2. Enable **Required reviewers** for that environment and select the authorized
   administrator(s). Prevent self-review if the repository policy supports it.
3. Add these three **environment secrets** to that environment (not repository
   variables and never committed files):
   - `M365_ADMIN_APP_ID`: Client ID GUID of the dedicated administrative
     Entra application. It must be different from the Wix integration app.
   - `M365_ADMIN_CERT_PFX_BASE64`: Base64 encoding of the administrative
     certificate PFX containing its private key.
   - `M365_ADMIN_CERT_PASSWORD`: Password protecting that PFX.
4. The administrative app must have the required Microsoft Graph
   application permission `Sites.FullControl.All` and tenant admin consent to read the canonical
   SharePoint site's drives, permissions, and folder children. The script
   independently checks the exact Wix app grant on the canonical site and
   requires exactly one grant with the sole role `write`.
5. Keep the PFX password and PFX value exclusively in GitHub Environment
   secrets. Never paste either into chat, issues, PRs, logs, or repository files.

The workflow imports the PFX into the ephemeral Windows runner's
`CurrentUser\\My` certificate store, derives its thumbprint at runtime,
runs the verifier, and removes the imported certificate in an unconditional
cleanup step. The temporary PFX file is removed immediately after import.

## Run procedure

After this change is merged to `main` and the Environment plus secrets have
been configured:

1. Open **Actions → M365 SharePoint read-only preflight**.
2. Select **Run workflow** on `main`.
3. Leave `months` empty to verify the current month and the following month,
   or enter comma-separated `AAAA/MM` values (for example
   `2026/12,2027/01`).
4. Confirm the protected Environment approval when GitHub requests it.
5. Inspect the run summary and download
   `m365-sharepoint-readonly-preflight` from **Artifacts**.

A successful workflow proves that the configured administrative identity
authenticated to Graph, the canonical site/library were resolved, the exact
Wix `Sites.Selected: write` grant was found, and all requested QA paths were
present. Missing paths produce a JSON report and a failed job; they are not
created. A successful offline CI run or a workflow file existing in the
repository is not evidence that this live preflight has been executed.

## Operational constraints

- Do not add `-VerifyOnly:$false`, a schedule, a push trigger, or a provisioning
  step to this workflow.
- Do not grant the Wix integration application administrative Graph
  permissions. The administrative app is a separate identity.
- Do not upload PFX files, raw Graph responses, token caches, or verbose
  authentication logs as artifacts.
- Artifact retention is seven days. Download and store the sanitized report
  in the approved audit location if a longer retention period is required.
- This workflow does not change SharePoint ACLs, create folders, publish Wix,
  enable RAW capture, or authorize fiscal/commercial writes.


## Separate protected QA provisioning workflow

The read-only workflow above remains strictly GET-only. Empty QA folder creation is handled separately by `.github/workflows/m365-sharepoint-qa-provision.yml`, which invokes the same PowerShell provisioner without `-VerifyOnly` only after a manual dispatch, exact `PROVISION_QA_TREE_ONLY` confirmation, and approval of the dedicated `m365-qa-provision` GitHub Environment.

Configure that environment with required reviewers and the same three protected secrets (`M365_ADMIN_APP_ID`, `M365_ADMIN_CERT_PFX_BASE64`, `M365_ADMIN_CERT_PASSWORD`). The administrative app must be distinct from the Wix integration app and have tenant-consented `Sites.FullControl.All`. The script independently verifies the canonical site, exact `MarianMadrid_RegistroFiscal` Drive ID, and the Wix app's exact `Sites.Selected: write` grant before creating anything.

The provisioning job creates empty folders only beneath existing roots 06, 07 and 08, for explicitly supplied months. It does not create business roots, upload files, modify ACLs, change Wix, enable capture, or execute a delivery. It is not the read-only preflight and must not be described as one. A successful job still requires a separate read-only verification and subsequent authenticated Wix parity audit.
