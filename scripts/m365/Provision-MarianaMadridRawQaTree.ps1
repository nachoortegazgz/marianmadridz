#requires -Version 7.0
<#
.SYNOPSIS
    Retired legacy QA folder provisioner.

.DESCRIPTION
    This script is intentionally disabled. The _QA_SINTETICO tree was removed
    from the canonical MarianMadrid_RegistroFiscal library. The approved
    destination is the existing functional folder tree; this script must never
    recreate QA folders or provision year/month paths.

    Use a separately reviewed GET-only audit for verification. Any future
    provisioning requires a new approved implementation and explicit release
    gate; this legacy script cannot be used for that purpose.
#>

[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
throw 'SCRIPT_RETIRED: _QA_SINTETICO fue eliminado. Este script no realiza conexiones ni escrituras; no lo reutilices para provisionar carpetas.';
