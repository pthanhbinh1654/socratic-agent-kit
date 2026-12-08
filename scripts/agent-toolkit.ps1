<#
.SYNOPSIS
    Self-Contained Agentic Engine (Zero IDE Extensions Required) for Personal Master Prompt OS.
.DESCRIPTION
    Works identically across Antigravity App, Antigravity IDE, 'agy' CLI, Claude Code CLI, Cursor,
    and standard terminals. Compatible with Windows PowerShell 5.1 and PowerShell 7+.
    Actions:
      - bootstrap : Zero-touch 1-second project setup (creates 5-slot .ai-memory/, .antigravityignore,
                    AGENTS.md, native SessionStart hook, and cloaks .master/ + .ai-memory/ in .git/info/exclude).
      - shield    : Ensures token shield (.antigravityignore) and Git local exclusions are active.
      - skeleton  : Extracts an ultra-compact (<120 lines) codebase architecture & symbol skeleton (~500 tokens).
      - digest    : Compiles a <80-line session resume snapshot from .ai-memory/ + live Git status.
      - audit     : Deterministic check for memory line caps, git exclusion (.master/ & .ai-memory/),
                    zero-leak secrets, hardcoded paths, and multi-language Sonar-style code/security smells.
      - cleanroom : Stages project into an isolated Unicode/spaces %TEMP% clean-room (stripping local .env/caches),
                    runs an optional cold-start/test command, detects leaked file locks, and cleans up.
      - pre-push  : Deterministic release hygiene gate before any `git push` (blocks tracked secrets/.env/DB/caches/
                    .master/.ai-memory, flags files >10MB, verifies relative links & images in README/docs, checks
                    modular docs & GitHub Actions `workflow` scope).
.EXAMPLE
    powershell -NoProfile -ExecutionPolicy Bypass -File ".master/scripts/agent-toolkit.ps1" -Action bootstrap -ProjectDir "."
    powershell -NoProfile -ExecutionPolicy Bypass -File ".master/scripts/agent-toolkit.ps1" -Action skeleton -ProjectDir "."
    powershell -NoProfile -ExecutionPolicy Bypass -File ".master/scripts/agent-toolkit.ps1" -Action audit -ProjectDir "." -ScanGitHistory
    powershell -NoProfile -ExecutionPolicy Bypass -File ".master/scripts/agent-toolkit.ps1" -Action pre-push -ProjectDir "."
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [ValidateSet("bootstrap", "shield", "skeleton", "digest", "audit", "cleanroom", "pre-push")]
    [string]$Action = "audit",

    [Parameter(Mandatory = $false)]
    [string]$ProjectDir = ".",

    [Parameter(Mandatory = $false)]
    [switch]$IncludeClaude,

    [Parameter(Mandatory = $false)]
    [switch]$ScanGitHistory,

    [Parameter(Mandatory = $false)]
    [int]$MaxFiles = 40,

    [Parameter(Mandatory = $false)]
    [string]$TestCommand = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if (-not (Test-Path -LiteralPath $ProjectDir)) {
    Write-Host "[FAIL] ProjectDir does not exist: $ProjectDir" -ForegroundColor Red
    exit 1
}

$ResolvedProject = (Resolve-Path -LiteralPath $ProjectDir).Path
$MasterRoot = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path

$ExcludedDirRegex = '(\\|/)(\.git|\.master|\.prompt-kit|\.ai-memory|\.agents|node_modules|vendor|target|dist|build|out|\.next|\.nuxt|\.output|\.turbo|\.venv|venv|env|__pycache__|coverage|\.nyc_output|\.cache|logs|tmp|temp|legacy)(\\|/|$)'

$CodeExtensions = @(
    '.ps1', '.psm1', '.py', '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs',
    '.go', '.rs', '.java', '.kt', '.cs', '.cpp', '.c', '.h', '.hpp', '.php', '.rb', '.swift', '.dart', '.lua', '.sql', '.sh'
)

$ConfigExtensions = @(
    '.json', '.yaml', '.yml', '.toml', '.ini', '.conf', '.cfg', '.xml', '.env', '.cmd', '.bat'
)

function Write-Utf8NoBom([string]$FilePath, [string]$Text) {
    $enc = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($FilePath, $Text, $enc)
}

function Get-NestedMasterEntry([string]$ProjPath, [string]$MRoot) {
    $normProj = $ProjPath.TrimEnd('\', '/') + [System.IO.Path]::DirectorySeparatorChar
    if ($MRoot.StartsWith($normProj, [System.StringComparison]::OrdinalIgnoreCase)) {
        $sub = $MRoot.Substring($normProj.Length).Replace('\', '/').Trim('/')
        if (-not [string]::IsNullOrWhiteSpace($sub)) {
            return ($sub.Split('/')[0] + "/")
        }
    }
    return ""
}

function Add-GitLocalExclude([string]$RepoPath, [string[]]$Entries) {
    $gitDir = Join-Path $RepoPath ".git"
    if (-not (Test-Path -LiteralPath $gitDir)) { return $false }
    $infoDir = Join-Path $gitDir "info"
    if (-not (Test-Path -LiteralPath $infoDir)) {
        New-Item -ItemType Directory -Path $infoDir -Force | Out-Null
    }
    $excludeFile = Join-Path $infoDir "exclude"
    $existing = if (Test-Path -LiteralPath $excludeFile) { [System.IO.File]::ReadAllText($excludeFile) } else { "" }
    $toAdd = @()
    foreach ($e in $Entries) {
        if ([string]::IsNullOrWhiteSpace($e)) { continue }
        $esc = [regex]::Escape($e)
        if ($existing -notmatch "(?m)^\s*$esc\s*$") { $toAdd += $e }
    }
    if ($toAdd.Count -gt 0) {
        $prefix = if ($existing.Length -gt 0 -and -not $existing.EndsWith("`n")) { "`r`n" } else { "" }
        $block = $prefix + "# Personal Master Prompt OS (local only)`r`n" + ($toAdd -join "`r`n") + "`r`n"
        [System.IO.File]::AppendAllText($excludeFile, $block, (New-Object System.Text.UTF8Encoding($false)))
    }
    return $true
}

# ==============================================================================
# ACTION 0: BOOTSTRAP (Zero-Touch Self-Setup When AI Reads MASTER.md)
# ==============================================================================
if ($Action -eq "bootstrap") {
    if ($ResolvedProject.TrimEnd('\', '/') -ieq $MasterRoot.TrimEnd('\', '/')) {
        Write-Host "[FAIL] ProjectDir is the Master OS repository itself. Run bootstrap from the target project folder." -ForegroundColor Red
        exit 1
    }

    $NestedEntry = Get-NestedMasterEntry -ProjPath $ResolvedProject -MRoot $MasterRoot
    $MasterMdRef = if (-not [string]::IsNullOrWhiteSpace($NestedEntry)) {
        ($NestedEntry.TrimEnd('/') + "/MASTER.md")
    } else {
        (Join-Path $MasterRoot "MASTER.md")
    }

    # 1. Initialize 5-slot .ai-memory/
    $MemoryDir = Join-Path $ResolvedProject ".ai-memory"
    New-Item -ItemType Directory -Path $MemoryDir -Force | Out-Null
    $today = (Get-Date).ToString("yyyy-MM-dd")
    $projName = Split-Path -Leaf $ResolvedProject

    $tpl00 = @'
# TRANG THAI HIEN TAI (Cap nhat: {{TODAY}})

## 1. Dinh danh & Giai doan
- **De tai / Du an:** {{PROJ}} - [Chua dinh vi: Chay master-triage-and-spec]
- **Boi canh:** `[CHUA PHAN LOAI]`
- **Nhanh / Moi truong:** `[chua tao]` | **Skill hien tai:** `master-triage-and-spec`

## 2. Tien do Lat cat (Slices)
- [ ] **DANG LAM -> Khoi dau:** Khai pha ban chat de tai, tu sinh `04-DOMAIN-RULES.md` & chot `02-CONTRACT.md`.

## 3. Hanh dong ngay khi mo phien moi
1. Doc `{{MASTER_REF}}` va chay `master-triage-and-spec`.

## 4. Diem cho Chu du an chot / Canh bao 3-Strike
- Cho Chu du an xac nhan Hop dong & Bo quy tac de tai o cuoi buoc Triage.

## 5. Lenh chuan da xac minh
- **Khoi chay / Thuc thi:** `[CHUA XAC MINH]`
- **Kiem chung / Test:** `[CHUA XAC MINH]`
'@
    $tpl00 = $tpl00.Replace('{{TODAY}}', $today).Replace('{{PROJ}}', $projName).Replace('{{MASTER_REF}}', $MasterMdRef)

    $tpl01 = @'
# BAN DO KIEN TRUC & HIEN TRANG (Chong doc lai tu dau)

## 1. Nen tang & Diem vao (Entry Points)
- **Stack / Cong cu cot loi:** `[CHUA XAC MINH]`
- **Entry Points:** `[CHUA XAC MINH]`

## 2. Ban do Thanh phan ([XANH] Chay that | [VANG] Dang do/Gia lap | [DO] Loi/Thua can don)
- [Dung `agent-toolkit.ps1 -Action skeleton` va cap nhat <= 80 dong ngay sau buoc Triage]

## 3. Luong Gia tri Chinh (End-to-End Flow)
`[Dau vao]` -> `[Kiem soat]` -> `[Xu ly loi]` -> `[Dau ra tron goi]`
'@

    $tpl02 = @'
# HOP DONG GIA TRI & KHOA PHAM VI

## 1. Bai toan & Hanh trinh Tron goi A -> Z
- **Doi tuong & Noi dau thuc:** [Chua chot]
- **Tinh tu chu tron goi:** [Dau ra dung duoc ngay, khong bat phu thuoc cong cu ngoai vo ly]

## 2. Khoa Pham Vi Dot Nay
- **SONG CON (Must-Have / Muc tieu phau thuat):** [Chua chot]
- **KEO NOI TRAI NGHIEM:** [Khoi chay thuan tien, du lieu thu ngay, tien trinh/Huy, bao loi ro cach xu ly]
- **CAM LAM / CAT BO (Anti-Slop / De-bloat):** [Chua chot]
'@

    $tpl03 = @'
# SO KIEM CHUNG THUC NGHIEM & SO DO

## 1. Van de dang mo (P0 -> P1 -> P2)
- [Chua quet]

## 2. Nam Cong Nghiem thu (master-verify-and-ship)
- [ ] **Cong 1 (Toolkit Audit + Kiem tra tinh + Phong sach `cleanroom`)**
- [ ] **Cong 2 (Luong that E2E 100% - Khong mock luong chinh)**
- [ ] **Cong 3 (Phep thu Phan chung & Bien thien moi truong theo `04-DOMAIN-RULES.md`)**
- [ ] **Cong 4 (ATTT dac thu de tai & So khop Troi dac ta `02-CONTRACT.md`)**
- [ ] **Cong 5 (Red-Team Doc lap / Khach hang kho tinh nghiem thu)**

## 3. So do Truoc -> Sau & Quyet dinh Ky thuat
- `[{{TODAY}}]` Khoi tao tu dong bo nho 5 ngan Personal Master Prompt OS.
'@
    $tpl03 = $tpl03.Replace('{{TODAY}}', $today)

    $tpl04 = @'
# BO QUY TAC DAC THU CUA DE TAI (AI Tu Suy Luan & Thich Nghi)

*(AI tu thiet lap <= 60 dong qua 6 Truc Socratic khi cham vao de tai nay; tu bo sung khi phat hien rang buoc moi)*

1. **Bien thien moi truong & Tuong thich dich:** [Chua thiet lap - Chay master-triage-and-spec]
2. **Mo hinh do vo & Phong thu ky thuat:** [Chua thiet lap]
3. **Ranh gioi ATTT & Toan ven du lieu:** [Chua thiet lap]
4. **Chuan Cong thai hoc / UX dac thu:** [Chua thiet lap]
5. **Phep thu Phan chung (Falsification Tests):** [Chua thiet lap]
'@

    $memMap = [ordered]@{
        "00-STATE.md"        = $tpl00
        "01-MAP.md"          = $tpl01
        "02-CONTRACT.md"     = $tpl02
        "03-VERIFY.md"       = $tpl03
        "04-DOMAIN-RULES.md" = $tpl04
    }
    foreach ($k in $memMap.Keys) {
        $p = Join-Path $MemoryDir $k
        if (-not (Test-Path -LiteralPath $p)) { Write-Utf8NoBom -FilePath $p -Text $memMap[$k] }
    }

    # 2. Token Shield (.antigravityignore)
    $MasterIgnore = Join-Path $MasterRoot ".antigravityignore"
    $TargetIgnore = Join-Path $ResolvedProject ".antigravityignore"
    if ((-not (Test-Path -LiteralPath $TargetIgnore)) -and (Test-Path -LiteralPath $MasterIgnore)) {
        Copy-Item -LiteralPath $MasterIgnore -Destination $TargetIgnore
    }

    # 3. Lightweight AGENTS.md (and optional CLAUDE.md) for subsequent sessions
    $RouterContent = @'
# Project AI Operating Instructions (Personal Master OS)

Before planning, coding, refactoring, slimming down, or verifying anything in this workspace:
1. Read Master OS Router: `{{MASTER_REF}}`
2. Read Local Adaptive Memory: `.ai-memory/00-STATE.md`, `.ai-memory/01-MAP.md`, and `.ai-memory/04-DOMAIN-RULES.md`

**Zero-Extension Token Discipline:** Use `agent-toolkit.ps1` (`skeleton`, `digest`, `audit`, `cleanroom`) and `.ai-memory/01-MAP.md` instead of brute-force reading the codebase. Synthesize and evolve project-specific rules inside `.ai-memory/04-DOMAIN-RULES.md`.
'@
    $RouterContent = $RouterContent.Replace('{{MASTER_REF}}', $MasterMdRef)
    $AgentsFile = Join-Path $ResolvedProject "AGENTS.md"
    if (-not (Test-Path -LiteralPath $AgentsFile)) { Write-Utf8NoBom -FilePath $AgentsFile -Text $RouterContent }
    if ($IncludeClaude) {
        $ClaudeFile = Join-Path $ResolvedProject "CLAUDE.md"
        if (-not (Test-Path -LiteralPath $ClaudeFile)) { Write-Utf8NoBom -FilePath $ClaudeFile -Text $RouterContent }
    }

    # 4. Native Antigravity SessionStart Hook (.agents/hooks.json)
    $HooksJsonPath = Join-Path $ResolvedProject ".agents\hooks.json"
    if (-not (Test-Path -LiteralPath $HooksJsonPath)) {
        New-Item -ItemType Directory -Path (Join-Path $ResolvedProject ".agents") -Force | Out-Null
        $HookScriptFull = (Join-Path $MasterRoot "scripts\session-hook.ps1").Replace('\', '\\')
        $hooksJson = @"
{
  "master-session-memory": {
    "enabled": true,
    "SessionStart": [
      {
        "type": "command",
        "command": "powershell -NoProfile -ExecutionPolicy Bypass -File \"$HookScriptFull\"",
        "timeout": 5
      }
    ]
  }
}
"@
        Write-Utf8NoBom -FilePath $HooksJsonPath -Text ($hooksJson + "`r`n")
    }

    # 5. Cloak everything cleanly in .git/info/exclude so product git status stays 100% spotless
    $ExcludeItems = @(".ai-memory/", ".antigravityignore", ".agents/hooks.json", "AGENTS.md")
    if ($IncludeClaude) { $ExcludeItems += "CLAUDE.md" }
    if (-not [string]::IsNullOrWhiteSpace($NestedEntry)) { $ExcludeItems = @($NestedEntry) + $ExcludeItems }

    $gitCloaked = Add-GitLocalExclude -RepoPath $ResolvedProject -Entries $ExcludeItems
    if ($gitCloaked) {
        Write-Output "[BOOTSTRAP OK] Initialized .ai-memory/ (5 slots), token shield, SessionStart hook, and cloaked [$($ExcludeItems -join ', ')] in .git/info/exclude."
    } else {
        Write-Output "[BOOTSTRAP OK] Initialized .ai-memory/ (5 slots), token shield, and SessionStart hook. (Note: Run bootstrap again right after 'git init' to cloak local files)."
    }
    exit 0
}

# ==============================================================================
# ACTION 1: SHIELD (Token-Saving Context Ignore Shield — Replaces Ignore Extensions)
# ==============================================================================
if ($Action -eq "shield") {
    $MasterIgnore = Join-Path $MasterRoot ".antigravityignore"
    $TargetIgnore = Join-Path $ResolvedProject ".antigravityignore"
    if (-not (Test-Path -LiteralPath $TargetIgnore)) {
        if (Test-Path -LiteralPath $MasterIgnore) {
            Copy-Item -LiteralPath $MasterIgnore -Destination $TargetIgnore
        } else {
            $defaultShield = @(
                "# Token Shield (Auto-generated by Personal Master OS)",
                "node_modules/", "vendor/", "target/", ".venv/", "venv/", "__pycache__/", "*.pyc",
                "dist/", "build/", "out/", ".next/", "*.min.js", "*.min.css", "*.map",
                ".git/", "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "Cargo.lock", "poetry.lock",
                "*.log", "logs/", ".cache/", "coverage/", "*.zip", "*.tar", "*.gz", "*.7z",
                "*.mp4", "*.mp3", "*.wav", "*.pdf", "*.sqlite*", "*.db", "*.bin", "*.parquet"
            ) -join "`r`n"
            Write-Utf8NoBom -FilePath $TargetIgnore -Text ($defaultShield + "`r`n")
        }
        Write-Output "[OK] Activated .antigravityignore token shield in $ResolvedProject"
    } else {
        Write-Output "[OK] .antigravityignore already active in $ResolvedProject"
    }

    $NestedEntry = Get-NestedMasterEntry -ProjPath $ResolvedProject -MRoot $MasterRoot
    $ExList = @(".ai-memory/", ".antigravityignore")
    if (-not [string]::IsNullOrWhiteSpace($NestedEntry)) { $ExList = @($NestedEntry) + $ExList }
    if (Add-GitLocalExclude -RepoPath $ResolvedProject -Entries $ExList) {
        Write-Output "[OK] Cloaked [$($ExList -join ', ')] in .git/info/exclude"
    }
    exit 0
}

# ==============================================================================
# ACTION 2: SKELETON (Fast AST/Regex Repo Map — Replaces Code Indexer Extensions)
# ==============================================================================
if ($Action -eq "skeleton") {
    Write-Output "=== PROJECT SKELETON: $ResolvedProject ==="

    $ManifestNames = @(
        'package.json', 'pyproject.toml', 'requirements.txt', 'Cargo.toml', 'go.mod',
        'Dockerfile', 'docker-compose.yml', 'docker-compose.yaml', 'Makefile', 'README.md'
    )
    $foundManifests = @()
    foreach ($m in $ManifestNames) {
        if (Test-Path -LiteralPath (Join-Path $ResolvedProject $m)) { $foundManifests += $m }
    }
    foreach ($pf in @(Get-ChildItem -LiteralPath $ResolvedProject -Filter "*.csproj" -File -ErrorAction SilentlyContinue)) { $foundManifests += $pf.Name }
    foreach ($sf in @(Get-ChildItem -LiteralPath $ResolvedProject -Filter "*.sln" -File -ErrorAction SilentlyContinue)) { $foundManifests += $sf.Name }

    if ($foundManifests.Count -gt 0) {
        Write-Output "Manifests: $($foundManifests -join ', ')"
    } else {
        Write-Output "Manifests: [None detected at root]"
    }

    $allFiles = @(Get-ChildItem -LiteralPath $ResolvedProject -Recurse -File -Force -ErrorAction SilentlyContinue | Where-Object {
        $relP = $_.FullName.Substring($ResolvedProject.Length)
        ($relP -notmatch $ExcludedDirRegex) -and
        ($_.Length -lt 1048576) -and
        ($CodeExtensions -contains $_.Extension.ToLowerInvariant())
    })

    Write-Output "Code files found: $($allFiles.Count) (showing up to $MaxFiles)"
    $SymbolRegex = '^\s*(export\s+(default\s+)?)?(public\s+|private\s+|protected\s+|internal\s+|static\s+|async\s+)*(class|interface|struct|enum|function|def|func|fn|type)\s+([A-Za-z_][A-Za-z0-9_-]*)'

    $shown = 0
    foreach ($cf in ($allFiles | Sort-Object FullName)) {
        if ($shown -ge $MaxFiles) { break }
        $shown++
        $rel = $cf.FullName.Substring($ResolvedProject.Length).TrimStart('\', '/')
        $lines = @()
        try { $lines = [System.IO.File]::ReadAllLines($cf.FullName) } catch { continue }
        $symbols = @()
        foreach ($ln in $lines) {
            if ($symbols.Count -ge 6) { break }
            if ($ln -match $SymbolRegex) {
                $symbols += "$($Matches[4]):$($Matches[5])"
            }
        }
        $symSummary = if ($symbols.Count -gt 0) { " -> [" + ($symbols -join ", ") + "]" } else { "" }
        Write-Output ("  - {0} ({1}L){2}" -f $rel, $lines.Count, $symSummary)
    }
    if ($allFiles.Count -gt $MaxFiles) {
        Write-Output "  ... ($($allFiles.Count - $MaxFiles) more files omitted to save tokens)"
    }
    exit 0
}

# ==============================================================================
# ACTION 3: DIGEST (Ultra-Compact Session Resume — Replaces Memory Extensions)
# ==============================================================================
if ($Action -eq "digest") {
    Write-Output "=== SESSION RESUME DIGEST: $ResolvedProject ==="
    $memDir = Join-Path $ResolvedProject ".ai-memory"

    $gitDir = Join-Path $ResolvedProject ".git"
    if ((Test-Path -LiteralPath (Join-Path $gitDir "HEAD")) -and ($null -ne (Get-Command git -ErrorAction SilentlyContinue))) {
        Push-Location -LiteralPath $ResolvedProject
        $oldEap = $ErrorActionPreference; $ErrorActionPreference = "Continue"
        try {
            $branch = (& git rev-parse --abbrev-ref HEAD 2>$null | Out-String).Trim()
            $dirtyCount = @(& git status --porcelain 2>$null).Count
            $recentCommits = @(& git log --oneline -n 3 2>$null)
            Write-Output "[GIT] Branch: $branch | Uncommitted files: $dirtyCount"
            foreach ($rc in $recentCommits) { Write-Output "  commit: $rc" }
        } finally {
            $ErrorActionPreference = $oldEap
            Pop-Location
        }
    }

    if (-not (Test-Path -LiteralPath $memDir)) {
        Write-Output "[MEMORY] No .ai-memory/ initialized yet. Run bootstrap first."
        exit 0
    }

    $stateFile = Join-Path $memDir "00-STATE.md"
    if (Test-Path -LiteralPath $stateFile) {
        Write-Output "`n--- [00-STATE.md] ---"
        [System.IO.File]::ReadAllLines($stateFile) | Select-Object -First 50 | ForEach-Object { Write-Output $_ }
    }

    $rulesFile = Join-Path $memDir "04-DOMAIN-RULES.md"
    if (Test-Path -LiteralPath $rulesFile) {
        Write-Output "`n--- [04-DOMAIN-RULES.md] ---"
        [System.IO.File]::ReadAllLines($rulesFile) | Select-Object -First 40 | ForEach-Object { Write-Output $_ }
    }
    exit 0
}

# ==============================================================================
# ACTION 4: AUDIT (Deterministic Memory, Git Cloak, Secret & Code-Smell Scanner)
# ==============================================================================
if ($Action -eq "audit") {
    $FailCount = 0
    $WarnCount = 0
    function Fail([string]$m) { $script:FailCount++; Write-Host "[FAIL] $m" -ForegroundColor Red }
    function Warn([string]$m) { $script:WarnCount++; Write-Host "[WARN] $m" -ForegroundColor Yellow }
    function Pass([string]$m) { Write-Host "[PASS] $m" -ForegroundColor Green }

    Write-Host "=== MASTER OS DETERMINISTIC AUDIT: $ResolvedProject ===" -ForegroundColor Cyan

    # 1. Check .ai-memory/ 5-File Line Caps
    $MemoryCaps = [ordered]@{
        "00-STATE.md"            = 50
        "01-MAP.md"              = 80
        "01-REPO-MAP.md"         = 80
        "02-CONTRACT.md"         = 80
        "02-PRODUCT-CONTRACT.md" = 90
        "03-VERIFY.md"           = 80
        "03-QA-AND-BUGS.md"      = 90
        "04-DOMAIN-RULES.md"     = 60
    }
    $MemDir = Join-Path $ResolvedProject ".ai-memory"
    if (Test-Path -LiteralPath $MemDir) {
        $memOk = $true
        $memFiles = Get-ChildItem -LiteralPath $MemDir -Filter "*.md" -File -ErrorAction SilentlyContinue
        foreach ($mf in $memFiles) {
            $lc = @([System.IO.File]::ReadAllLines($mf.FullName)).Count
            $cap = if ($MemoryCaps.Contains($mf.Name)) { $MemoryCaps[$mf.Name] } else { 80 }
            if ($lc -gt $cap) {
                $memOk = $false
                Fail ".ai-memory/$($mf.Name) exceeds cap: $lc lines (max $cap). Compress stale items!"
            }
        }
        if ($memOk) { Pass ".ai-memory/ token caps respected." }
    }

    $CoreCaps = @{ "PERSONAL-PROFILE.md" = 50; "GLOBAL-LESSONS.md" = 60 }
    foreach ($ck in $CoreCaps.Keys) {
        $cp = Join-Path $MasterRoot "core\$ck"
        if (Test-Path -LiteralPath $cp) {
            $clc = @([System.IO.File]::ReadAllLines($cp)).Count
            if ($clc -gt $CoreCaps[$ck]) { Warn "Master core/$ck has $clc lines (recommended <= $($CoreCaps[$ck]))." }
        }
    }

    # 2. Check Git Exclusion for .ai-memory/ AND nested .master/
    $GitDir = Join-Path $ResolvedProject ".git"
    if (Test-Path -LiteralPath $GitDir) {
        $exFile = Join-Path $GitDir "info\exclude"
        $giFile = Join-Path $ResolvedProject ".gitignore"
        $exText = if (Test-Path -LiteralPath $exFile) { [System.IO.File]::ReadAllText($exFile) } else { "" }
        $giText = if (Test-Path -LiteralPath $giFile) { [System.IO.File]::ReadAllText($giFile) } else { "" }

        $ToVerifyCloak = @()
        if (Test-Path -LiteralPath $MemDir) { $ToVerifyCloak += ".ai-memory" }
        if (Test-Path -LiteralPath (Join-Path $ResolvedProject ".master")) { $ToVerifyCloak += ".master" }

        $cloakOk = $true
        foreach ($folderName in $ToVerifyCloak) {
            $rx = '(?m)^\s*' + [regex]::Escape($folderName) + '/?\s*$'
            if (($exText -notmatch $rx) -and ($giText -notmatch $rx)) {
                $cloakOk = $false
                Fail "$folderName/ is NOT excluded in .git/info/exclude or .gitignore! Run: agent-toolkit.ps1 -Action bootstrap"
            }
        }
        if (($ToVerifyCloak.Count -gt 0) -and $cloakOk) {
            Pass "Local AI folders ($($ToVerifyCloak -join ', ')) properly cloaked from Git."
        }

        if ((Test-Path -LiteralPath (Join-Path $GitDir "HEAD")) -and ($null -ne (Get-Command git -ErrorAction SilentlyContinue))) {
            Push-Location -LiteralPath $ResolvedProject
            $oldEap = $ErrorActionPreference; $ErrorActionPreference = "Continue"
            try {
                foreach ($folderName in $ToVerifyCloak) {
                    $tracked = & git ls-files $folderName 2>$null
                    if (($LASTEXITCODE -eq 0) -and (-not [string]::IsNullOrWhiteSpace(($tracked -join "")))) {
                        Fail "$folderName/ is tracked in Git index! Run: git rm --cached -r $folderName"
                    }
                }
            } finally {
                $ErrorActionPreference = $oldEap
                Pop-Location
            }
        }
    }

    # 3. Zero-Leak Secret Scanner + Multi-Language Code Smells (Sonar-Lite)
    $SecretRules = @(
        @{ Name = "Private-Key-Header"; Regex = '-----BEGIN (RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----' },
        @{ Name = "AWS-Access-Key";     Regex = '\bAKIA[0-9A-Z]{16}\b' },
        @{ Name = "GitHub-Token";       Regex = '\b(gh[pousr]_[A-Za-z0-9_]{25,}|github_pat_[A-Za-z0-9_]{25,})\b' },
        @{ Name = "AI-API-Key";         Regex = '\b(sk-(proj-|ant-)?[A-Za-z0-9_-]{24,}|AIza[0-9A-Za-z_-]{35})\b' },
        @{ Name = "Hardcoded-Secret";   Regex = '(?i)\b(password|passwd|api_key|apikey|secret_key|private_key|client_secret|access_token)\s*[:=]\s*[''"](?!(your_|changeme|example|placeholder|test|dummy|xxx|\*+|<|\$\{))[^''"\s]{10,}[''"]' }
    )
    $HardcodePathRegex = '(?i)([a-z]:(\\\\|\\|/)Users(\\\\|\\|/)(?!(?:Public|Default|Default User|All Users)(\\\\|\\|/))[a-z0-9_.\- ]+(\\\\|\\|/)|/Users/(?!(?:Shared)/)[a-z0-9_.\-]+/|/home/[a-z0-9_.\-]+/)'
    $UnsafeExecRegex   = '(\beval\s*\(|Invoke-Expression\b|\biex\s+\$|shell\s*=\s*True|\b0\.0\.0\.0\b)'
    $EmptyCatchRegex   = '(\bcatch\s*(\([^)]*\))?\s*\{\s*\}|^\s*except(\s+[^:]+)?:\s*pass\s*$)'
    $WipMarkerRegex    = '\b(TODO|FIXME|HACK|XXX|MOCK_DATA)\b'

    $ScanExts = $CodeExtensions + $ConfigExtensions + @('.md')
    $FilesToScan = @(Get-ChildItem -LiteralPath $ResolvedProject -Recurse -File -Force -ErrorAction SilentlyContinue | Where-Object {
        $relCheck = $_.FullName.Substring($ResolvedProject.Length)
        (($relCheck -like "\.ai-memory\*") -or ($relCheck -notmatch $ExcludedDirRegex)) -and
        ($_.Length -lt 2097152) -and
        (($_.Name -like ".env*") -or ($ScanExts -contains $_.Extension.ToLowerInvariant()))
    })

    $SecretHits = 0; $PathHits = 0; $SmellHits = 0; $WipLocations = @()
    $SelfScriptName = $MyInvocation.MyCommand.Name

    foreach ($f in $FilesToScan) {
        if ($f.Name -ieq $SelfScriptName) { continue }
        if ($f.Name -ieq ".env" -or $f.Name -like ".env.local*") { continue }

        $rel = $f.FullName.Substring($ResolvedProject.Length).TrimStart('\', '/')
        $ext = $f.Extension.ToLowerInvariant()
        $isDocOrSample = ($f.Name -match '(?i)(\.example|\.sample|\.template|\.md$)')
        $isCodeFile = ($CodeExtensions -contains $ext) -and (-not $isDocOrSample)

        $lines = $null
        try { $lines = [System.IO.File]::ReadAllLines($f.FullName) } catch { continue }

        if ($isCodeFile -and ($lines.Count -gt 500)) {
            $SmellHits++
            Warn "God-file ($($lines.Count) lines > 500) in $rel - consider splitting module."
        }

        for ($i = 0; $i -lt $lines.Count; $i++) {
            $ln = $lines[$i]; $no = $i + 1

            if (-not ($isDocOrSample -and $rel -notlike ".ai-memory*")) {
                foreach ($r in $SecretRules) {
                    if ($ln -match $r.Regex -and $ln -notmatch 'Regex\s*=') {
                        $SecretHits++
                        Fail "Potential secret [$($r.Name)] in ${rel}:${no} (VALUE REDACTED)"
                    }
                }
            } else {
                for ($ri = 0; $ri -le 3; $ri++) {
                    $sr = $SecretRules[$ri]
                    if ($ln -match $sr.Regex -and $ln -notmatch 'Regex\s*=') {
                        $SecretHits++
                        Fail "Potential secret [$($sr.Name)] in doc/memory ${rel}:${no} (VALUE REDACTED)"
                    }
                }
            }

            if ((-not $isDocOrSample) -and ($rel -notlike ".ai-memory*")) {
                if ($ln -match $HardcodePathRegex) {
                    $PathHits++
                    Warn "Hardcoded personal user path in ${rel}:${no}"
                }
                if ($isCodeFile) {
                    if ($ln -match $EmptyCatchRegex) {
                        $SmellHits++
                        Warn "Swallowed/empty exception handler in ${rel}:${no}"
                    }
                    if ($ln -match $UnsafeExecRegex) {
                        if ($ln -notmatch '^\s*(#|//|\*)') {
                            $SmellHits++
                            Warn "Security boundary review (eval/iex/shell=True/0.0.0.0) in ${rel}:${no}"
                        }
                    }
                    if (($WipLocations.Count -lt 8) -and ($ln -match $WipMarkerRegex)) {
                        $WipLocations += "${rel}:${no}($($Matches[1]))"
                    }
                }
            }
        }
    }

    if ($SecretHits -eq 0) { Pass "Zero-leak secret scan clean." }
    if (($PathHits -eq 0) -and ($SmellHits -eq 0)) { Pass "Static code-smell & environment hygiene clean." }
    if ($WipLocations.Count -gt 0) {
        Write-Host "[INFO] WIP markers found: $($WipLocations -join ', ')" -ForegroundColor Gray
    }

    if ($ScanGitHistory -and (Test-Path -LiteralPath (Join-Path $GitDir "HEAD")) -and ($null -ne (Get-Command git -ErrorAction SilentlyContinue))) {
        Push-Location -LiteralPath $ResolvedProject
        $oldEap = $ErrorActionPreference; $ErrorActionPreference = "Continue"
        try {
            $commit = ""; $gfile = ""; $ghits = 0
            & git log -p --no-color -n 200 2>$null | ForEach-Object {
                $gl = $_
                if ($gl -match '^commit ([0-9a-f]{7,40})') { $commit = $Matches[1].Substring(0, 8) }
                elseif ($gl -match '^\+\+\+ b/(.+)$') { $gfile = $Matches[1] }
                elseif ($gl.StartsWith("+") -and (-not $gl.StartsWith("+++"))) {
                    foreach ($r in $SecretRules) {
                        if ($gl -match $r.Regex -and $gl -notmatch 'Regex\s*=') {
                            $ghits++
                            Warn "Git history secret indicator [$($r.Name)] in commit $commit -> $gfile (VALUE REDACTED)"
                            break
                        }
                    }
                }
            }
            if ($ghits -eq 0) { Pass "Git commit history scan (last 200 commits) clean." }
        } finally {
            $ErrorActionPreference = $oldEap
            Pop-Location
        }
    }

    Write-Host "=== AUDIT SUMMARY: $FailCount FAIL(s), $WarnCount WARN(s) ===" -ForegroundColor Cyan
    if ($FailCount -gt 0) { exit 1 } else { exit 0 }
}

# ==============================================================================
# ACTION 5: CLEANROOM (Isolated Unicode-Path Cold-Start & File-Lock Verifier)
# ==============================================================================
if ($Action -eq "cleanroom") {
    $UnicodeFolder = "CleanRoom_Th" + [char]0x1EED + " Nghi" + [char]0x1EC7 + "m (M" + [char]0x00E1 + "y S" + [char]0x1EA1 + "ch)_" + [guid]::NewGuid().ToString("N").Substring(0, 6)
    $SandboxPath = Join-Path $env:TEMP $UnicodeFolder

    Write-Host "=== CLEAN-ROOM SANDBOX: $SandboxPath ===" -ForegroundColor Cyan
    New-Item -ItemType Directory -Path $SandboxPath -Force | Out-Null

    $CmdExitCode = 0
    try {
        $CleanExcludeRegex = '(\\|/)(\.git|\.master|\.prompt-kit|\.ai-memory|\.agents|node_modules|vendor|target|dist|build|out|\.next|\.venv|venv|env|__pycache__|coverage|\.cache|logs|tmp|temp)(\\|/|$)'
        $SourceItems = @(Get-ChildItem -LiteralPath $ResolvedProject -Recurse -File -Force -ErrorAction SilentlyContinue | Where-Object {
            $relClean = $_.FullName.Substring($ResolvedProject.Length)
            ($relClean -notmatch $CleanExcludeRegex) -and
            ($_.Name -ne ".env") -and
            ($_.Name -notlike ".env.local*") -and
            ($_.Name -notlike "*.log")
        })

        foreach ($item in $SourceItems) {
            $relItem = $item.FullName.Substring($ResolvedProject.Length).TrimStart('\', '/')
            $destFile = Join-Path $SandboxPath $relItem
            $destParent = Split-Path -Parent $destFile
            if (-not (Test-Path -LiteralPath $destParent)) {
                New-Item -ItemType Directory -Path $destParent -Force | Out-Null
            }
            Copy-Item -LiteralPath $item.FullName -Destination $destFile -Force
        }
        Write-Host "[OK] Staged $($SourceItems.Count) clean project file(s) into Unicode-path sandbox (local .env & caches stripped)." -ForegroundColor Green

        if (-not [string]::IsNullOrWhiteSpace($TestCommand)) {
            Write-Host "[RUN] Executing in cleanroom: $TestCommand" -ForegroundColor Cyan
            Push-Location -LiteralPath $SandboxPath
            $oldEap = $ErrorActionPreference; $ErrorActionPreference = "Continue"
            try {
                $cmdOut = @(& powershell -NoProfile -ExecutionPolicy Bypass -Command $TestCommand 2>&1)
                $CmdExitCode = if ($null -ne $LASTEXITCODE) { $LASTEXITCODE } else { 0 }
                $maxOutLines = 50
                $cmdOut | Select-Object -First $maxOutLines | ForEach-Object { Write-Host "  | $_" }
                if ($cmdOut.Count -gt $maxOutLines) {
                    Write-Host "  | ... ($($cmdOut.Count - $maxOutLines) lines truncated to save tokens)" -ForegroundColor Gray
                }
                if ($CmdExitCode -eq 0) {
                    Write-Host "[PASS] Cleanroom command succeeded (exit code 0)." -ForegroundColor Green
                } else {
                    Write-Host "[FAIL] Cleanroom command exited with code $CmdExitCode." -ForegroundColor Red
                }
            } finally {
                $ErrorActionPreference = $oldEap
                Pop-Location
            }
        }
    } finally {
        Start-Sleep -Milliseconds 150
        try {
            if (Test-Path -LiteralPath $SandboxPath) {
                Remove-Item -LiteralPath $SandboxPath -Recurse -Force -ErrorAction Stop
                Write-Host "[PASS] Cleanroom torn down cleanly (0 leaked file locks or zombie processes)." -ForegroundColor Green
            }
        } catch {
            Write-Host "[FAIL] Cleanroom cleanup blocked! Project leaked an open file lock or zombie child process: $($_.Exception.Message)" -ForegroundColor Red
            $CmdExitCode = 2
        }
    }

    exit $CmdExitCode
}

# ==============================================================================
# ACTION 6: PRE-PUSH (Deterministic Clean-Push, Broken-Link & Release Gate)
# ==============================================================================
if ($Action -eq "pre-push") {
    # Locate git repository root (either ProjectDir itself or a single child repo, skipping .master)
    $RepoRoot = $null
    if (Test-Path -LiteralPath (Join-Path $ResolvedProject ".git")) {
        $RepoRoot = $ResolvedProject
    } else {
        $childRepos = @(Get-ChildItem -LiteralPath $ResolvedProject -Directory -Force -ErrorAction SilentlyContinue | Where-Object {
            ($_.Name -ne ".master") -and ($_.Name -ne ".ai-memory") -and (Test-Path -LiteralPath (Join-Path $_.FullName ".git"))
        })
        if ($childRepos.Count -eq 1) {
            $RepoRoot = $childRepos[0].FullName
        } elseif ($childRepos.Count -gt 1) {
            Write-Host "[FAIL] Multiple git repos found under $ResolvedProject. Pass -ProjectDir pointing directly to the repo to push." -ForegroundColor Red
            exit 1
        } else {
            Write-Host "[FAIL] No git repository found in $ResolvedProject." -ForegroundColor Red
            exit 1
        }
    }

    Write-Host "=== MASTER OS PRE-PUSH GATE: $RepoRoot ===" -ForegroundColor Cyan
    $PreFails = 0
    $PreWarns = 0

    Push-Location -LiteralPath $RepoRoot
    $oldEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        $branch = (& git branch --show-current 2>$null)
        $headShort = (& git rev-parse --short HEAD 2>$null)
        $latestTag = (& git describe --tags --abbrev=0 2>$null)
        $porcelain = @(& git status --porcelain 2>$null)
        $trackedFiles = @(& git ls-files 2>$null)

        Write-Host "[INFO] Branch: $branch | HEAD: $headShort | Latest tag: $(if ($latestTag) { $latestTag } else { '(none)' }) | Tracked files: $($trackedFiles.Count)" -ForegroundColor Gray

        # 1. Working tree cleanliness notice
        if ($porcelain.Count -gt 0) {
            Write-Host "[WARN] Working tree has $($porcelain.Count) uncommitted/untracked item(s) — verify nothing important was missed before pushing." -ForegroundColor Yellow
            $PreWarns++
        } else {
            Write-Host "[PASS] Working tree is clean." -ForegroundColor Green
        }

        # 2. Forbidden / junk / secret-artifact tracked file check
        $forbiddenRegex = '(?i)(^|/)(\.master/|\.ai-memory/|\.agents/hooks\.json$|AGENTS\.md$|\.antigravityignore$|node_modules/|\.venv/|venv/|__pycache__/|dist/|build/|test-results/|playwright-report/|\.vite/|\.pytest_cache/)|(\.db|\.sqlite3?|\.log)$'
        $badTracked = @()
        $oversizedFiles = @()
        foreach ($tf in $trackedFiles) {
            if ([string]::IsNullOrWhiteSpace($tf)) { continue }
            $norm = $tf.Replace('\', '/')
            $isEnvSecret = ($norm -match '(?i)(^|/)\.env(\.|$)') -and ($norm -notmatch '(?i)\.env\.(example|sample|template)$')
            if ($isEnvSecret -or ($norm -match $forbiddenRegex)) {
                $badTracked += $norm
            }
            $fullTf = Join-Path $RepoRoot ($norm -replace '/', '\')
            if (Test-Path -LiteralPath $fullTf -PathType Leaf) {
                $fLen = (Get-Item -LiteralPath $fullTf).Length
                if ($fLen -gt 10MB) {
                    $oversizedFiles += ("$norm ({0:N1} MB)" -f ($fLen / 1MB))
                }
            }
        }
        if ($badTracked.Count -gt 0) {
            foreach ($bt in $badTracked) {
                Write-Host "[FAIL] Forbidden/junk/secret file is tracked in Git: $bt" -ForegroundColor Red
                $PreFails++
            }
        } else {
            Write-Host "[PASS] Tracked file hygiene clean ($($trackedFiles.Count) project files, 0 forbidden/junk/.env/.master leaks)." -ForegroundColor Green
        }
        foreach ($ov in $oversizedFiles) {
            Write-Host "[WARN] Large tracked file (>10 MB): $ov — consider Git LFS or stripping before push." -ForegroundColor Yellow
            $PreWarns++
        }

        # 3. Zero-leak secret & personal path scan across tracked text files (never prints matched values!)
        $ppLeakPatterns = @(
            @{ Name = "PersonalWindowsPath"; Regex = '(?i)[A-Z]:\\Users\\(?!(?:Public|Default|Default User|All Users)\\)[A-Za-z0-9._-]+\\' }
            @{ Name = "PrivateKeyHeader";    Regex = '-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----' }
            @{ Name = "GitHubToken";         Regex = '\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b' }
            @{ Name = "OpenAIOrApiKey";      Regex = '\bsk-[A-Za-z0-9]{20,}\b' }
            @{ Name = "AwsAccessKey";        Regex = '\bAKIA[0-9A-Z]{16}\b' }
        )
        $textExtRegex = '(?i)\.(md|txt|py|ts|tsx|js|jsx|mjs|cjs|json|yml|yaml|toml|ini|conf|sh|ps1|html|css|sql|env\.example)$'
        $skipLockRegex = '(?i)(^|/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$'
        $ppLeakHits = 0
        foreach ($tf in $trackedFiles) {
            $norm = $tf.Replace('\', '/')
            if (($norm -notmatch $textExtRegex) -or ($norm -match $skipLockRegex)) { continue }
            $fullTf = Join-Path $RepoRoot ($norm -replace '/', '\')
            if (-not (Test-Path -LiteralPath $fullTf -PathType Leaf)) { continue }
            $lineNo = 0
            foreach ($ln in (Get-Content -LiteralPath $fullTf -Encoding UTF8 -ErrorAction SilentlyContinue)) {
                $lineNo++
                foreach ($pat in $ppLeakPatterns) {
                    if ($ln -match $pat.Regex) {
                        Write-Host "[FAIL] Potential secret/privacy leak ($($pat.Name)) in ${norm}:$lineNo (VALUE REDACTED)" -ForegroundColor Red
                        $ppLeakHits++
                        $PreFails++
                    }
                }
            }
        }
        if ($ppLeakHits -eq 0) {
            Write-Host "[PASS] Zero-leak secret & personal-path scan clean across tracked text files." -ForegroundColor Green
        }

        # 4. Modular Docs check & Broken Relative Markdown Link/Image Verifier
        $readmePath = Join-Path $RepoRoot "README.md"
        if (-not (Test-Path -LiteralPath $readmePath -PathType Leaf)) {
            Write-Host "[WARN] README.md is missing at repo root." -ForegroundColor Yellow
            $PreWarns++
        } else {
            $readmeLines = @(Get-Content -LiteralPath $readmePath -Encoding UTF8).Count
            $hasDocsDir = Test-Path -LiteralPath (Join-Path $RepoRoot "docs") -PathType Container
            if (($readmeLines -gt 180) -and (-not $hasDocsDir)) {
                Write-Host "[WARN] README.md is $readmeLines lines without a docs/ folder — consider splitting into Hub + docs/SETUP.md, USER_GUIDE.md, ARCHITECTURE.md." -ForegroundColor Yellow
                $PreWarns++
            } else {
                Write-Host "[PASS] README.md structure concise ($readmeLines lines, docs/ present=$hasDocsDir)." -ForegroundColor Green
            }
        }

        $docFiles = @($trackedFiles | Where-Object { $_ -match '(?i)^(README[^/]*\.md|docs/[^/]+\.md)$' })
        $brokenLinks = 0
        $linkRegex = [regex]'!?\[[^\]]*\]\(([^)]+)\)'
        foreach ($df in $docFiles) {
            $fullDf = Join-Path $RepoRoot ($df -replace '/', '\')
            if (-not (Test-Path -LiteralPath $fullDf -PathType Leaf)) { continue }
            $dfDir = Split-Path -Parent $fullDf
            $dfText = [System.IO.File]::ReadAllText($fullDf, [System.Text.Encoding]::UTF8)
            foreach ($m in $linkRegex.Matches($dfText)) {
                $rawTarget = $m.Groups[1].Value.Trim()
                if ([string]::IsNullOrWhiteSpace($rawTarget)) { continue }
                if ($rawTarget -match '^(https?://|mailto:|#|../../tree/|../../blob/)') { continue }
                $cleanTarget = ($rawTarget -split '[#?]')[0]
                if ([string]::IsNullOrWhiteSpace($cleanTarget)) { continue }
                $resolvedTarget = Join-Path $dfDir ($cleanTarget -replace '/', '\')
                if (-not (Test-Path -LiteralPath $resolvedTarget)) {
                    Write-Host "[FAIL] Broken relative doc/image link in ${df}: $rawTarget" -ForegroundColor Red
                    $brokenLinks++
                    $PreFails++
                }
            }
        }
        if ($brokenLinks -eq 0) {
            Write-Host "[PASS] All relative links & images verified across $($docFiles.Count) README/docs file(s)." -ForegroundColor Green
        }

        # 5. GitHub Actions workflow scope preflight
        $workflowFiles = @($trackedFiles | Where-Object { $_ -match '^\.github/workflows/.*\.ya?ml$' })
        if ($workflowFiles.Count -gt 0) {
            $ghPath = $null
            $ghCmd = Get-Command gh -ErrorAction SilentlyContinue
            if ($ghCmd) {
                $ghPath = $ghCmd.Source
            } elseif (Test-Path -LiteralPath "C:\Program Files\GitHub CLI\gh.exe") {
                $ghPath = "C:\Program Files\GitHub CLI\gh.exe"
            }
            if ($ghPath) {
                $ghStatus = (& $ghPath auth status 2>&1) -join "`n"
                if ($ghStatus -match '\bworkflow\b') {
                    Write-Host "[PASS] GitHub CLI token includes 'workflow' scope for $($workflowFiles.Count) workflow file(s)." -ForegroundColor Green
                } else {
                    Write-Host "[WARN] Repo tracks $($workflowFiles.Count) .github/workflows/ file(s), but 'gh' token may lack 'workflow' scope. Run: gh auth refresh -h github.com -s workflow" -ForegroundColor Yellow
                    $PreWarns++
                }
            }
        }
    } finally {
        $ErrorActionPreference = $oldEap
        Pop-Location
    }

    Write-Host "=== PRE-PUSH SUMMARY: $PreFails FAIL(s), $PreWarns WARN(s) ===" -ForegroundColor Cyan
    if ($PreFails -gt 0) { exit 1 } else { exit 0 }
}
