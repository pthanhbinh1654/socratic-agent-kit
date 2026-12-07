<#
.SYNOPSIS
    Native Antigravity SessionStart Hook (works across Antigravity App, IDE, and 'agy' CLI).
.DESCRIPTION
    Reads hook metadata JSON from stdin, checks if the active workspace has .ai-memory/00-STATE.md,
    and injects an ultra-lean (<35 lines) memory pointer so the AI resumes immediately without
    re-scanning the repository or needing third-party memory extensions.
    Always fails open (emits '{}' and exits 0 on any unexpected condition).
#>
$ErrorActionPreference = "SilentlyContinue"
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

try {
    $rawIn = [Console]::In.ReadToEnd()
    $workDir = ""
    if (-not [string]::IsNullOrWhiteSpace($rawIn)) {
        $payload = $rawIn | ConvertFrom-Json
        if ($null -ne $payload.cwd -and (-not [string]::IsNullOrWhiteSpace([string]$payload.cwd))) {
            $workDir = [string]$payload.cwd
        } elseif ($null -ne $payload.workspacePaths -and @($payload.workspacePaths).Count -gt 0) {
            $workDir = [string]@($payload.workspacePaths)[0]
        }
    }

    if ([string]::IsNullOrWhiteSpace($workDir) -or (-not (Test-Path -LiteralPath $workDir))) {
        [Console]::Out.Write("{}")
        exit 0
    }

    $stateFile = Join-Path $workDir ".ai-memory\00-STATE.md"
    if (-not (Test-Path -LiteralPath $stateFile)) {
        [Console]::Out.Write("{}")
        exit 0
    }

    $stateLines = @([System.IO.File]::ReadAllLines($stateFile) | Select-Object -First 35)
    $stateSnippet = ($stateLines -join "`n").Trim()
    $MasterRoot = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path

    $msg = "[Personal Master OS - Auto Session Memory]`n" +
           "Master Root: $MasterRoot`n" +
           "Local .ai-memory/ detected. Current 00-STATE.md:`n" +
           $stateSnippet + "`n`n" +
           "TOKEN DISCIPLINE: Read .ai-memory/01-MAP.md and .ai-memory/04-DOMAIN-RULES.md on demand. DO NOT re-scan the entire codebase from scratch."

    $resultObj = @{
        injectSteps = @(
            @{
                systemMessage = @{
                    systemMessage = $msg
                }
            }
        )
    }

    $jsonOut = $resultObj | ConvertTo-Json -Depth 6 -Compress
    [Console]::Out.Write($jsonOut)
    exit 0
} catch {
    [Console]::Out.Write("{}")
    exit 0
}
