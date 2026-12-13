#requires -Version 7.0
<#
    RETIRED — DO NOT EXECUTE.

    This historical provisioner targeted the revoked external QA site and its
    Documents library. The project canonical destination is now:
      Site: MarianMadridCumplimiento
      Library: MarianMadrid_RegistroFiscal

    The previous implementation is preserved in Git history. It is intentionally
    replaced by a fail-closed stub so it cannot create folders in the wrong drive.
    A new canonical provisioner must be reviewed against the current eight-root map,
    explicit drive ID, approved ACL design, -WhatIf, idempotence tests and owner
    authorization before any tenant write.
#>
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
throw 'PROVISIONER_RETIRED_WRONG_SITE_AND_DRIVE: use only an approved canonical-drive provisioning procedure.'
