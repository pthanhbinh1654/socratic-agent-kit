<#
.SYNOPSIS
    Optional Global Linker & Portable Web Bundle Compiler for Personal Master Prompt OS.
.DESCRIPTION
    Note: For normal per-project usage (`git clone <repo> .master`), you DO NOT need to run this
    script manually — simply ask the AI to read `.master/MASTER.md` and it will self-bootstrap!

    Use this utility only when you want to:
      1. -EnableGlobalSkills : Register skills/master-* globally in ~/.agents/skills/ on a machine.
      2. -BuildWebBundle     : Recompile dist/PORTABLE-WEB-MASTER.md after editing core/ files.
      3. -Evolve             : Pre-flight evolution gate (sync check, line budgets, duplicate slug check,
                               privacy/secret leak scan, rebuild Web bundle, show clean git diff).
      4. -TargetDir <path>   : Pre-bootstrap a target project directory manually if desired.
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [Parameter(Mandatory = $false)]
    [string]$TargetDir,

    [Parameter(Mandatory = $false)]
    [switch]$IncludeClaude,

    [Parameter(Mandatory = $false)]
    [switch]$EnableGlobalSkills,

    [Parameter(Mandatory = $false)]
    [switch]$DisableGlobalSkills,

    [Parameter(Mandatory = $false)]
    [string]$GlobalSkillsDir = (Join-Path $HOME ".agents\skills"),

    [Parameter(Mandatory = $false)]
    [switch]$BuildWebBundle,

    [Parameter(Mandatory = $false)]
    [switch]$Evolve,

    [Parameter(Mandatory = $false)]
    [switch]$NoPull
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$MasterRoot = (Resolve-Path -LiteralPath (Split-Path -Parent $PSScriptRoot)).Path

function Write-Utf8NoBom([string]$FilePath, [string]$Text) {
    $enc = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($FilePath, $Text, $enc)
}

$DidAction = $false

# 0. Evolution Pre-Flight Gate (-Evolve)
if ($Evolve) {
    $DidAction = $true
    $evolveFails = 0
    $evolveWarns = 0
    Write-Host "=== SOCRATIC AGENT KIT: EVOLUTION GATE (-Evolve) ===" -ForegroundColor Cyan

    # 0a. Optional Git upstream sync check
    if (-not $NoPull -and (Test-Path -LiteralPath (Join-Path $MasterRoot ".git"))) {
        $prevPref = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        try {
            $dirty = @(git -C $MasterRoot status --porcelain 2>$null)
            git -C $MasterRoot fetch origin --quiet 2>$null
            $behind = 0
            $behindRaw = (git -C $MasterRoot rev-list --count "HEAD..origin/main" 2>$null)
            if ($behindRaw -match '^\d+$') { $behind = [int]$behindRaw }
            if ($behind -gt 0 -and $dirty.Count -eq 0) {
                git -C $MasterRoot pull --ff-only origin main 2>$null | Out-Null
                Write-Host "[OK] Fast-forwarded $behind commit(s) from origin/main." -ForegroundColor Green
            } elseif ($behind -gt 0) {
                Write-Host "[WARN] Local .master is $behind commit(s) behind origin/main with uncommitted edits — rebase/merge before pushing." -ForegroundColor Yellow
                $evolveWarns++
            } else {
                Write-Host "[OK] Git upstream sync check clean (0 commits behind origin/main)." -ForegroundColor Green
            }
        } finally {
            $ErrorActionPreference = $prevPref
        }
    }

    # 0b. Line budget checks (Profile <= 50, Global Lessons <= 60 / warn >= 50, Env Packs <= 40)
    $profilePath = Join-Path $MasterRoot "core\PERSONAL-PROFILE.md"
    $lessonsPath = Join-Path $MasterRoot "core\GLOBAL-LESSONS.md"
    $profLines = @(Get-Content -LiteralPath $profilePath -Encoding UTF8).Count
    $lessLines = @(Get-Content -LiteralPath $lessonsPath -Encoding UTF8).Count
    if ($profLines -gt 50) { Write-Host "[FAIL] core/PERSONAL-PROFILE.md exceeds cap ($profLines > 50 lines)." -ForegroundColor Red; $evolveFails++ }
    else { Write-Host "[PASS] core/PERSONAL-PROFILE.md line budget: $profLines/50." -ForegroundColor Green }

    if ($lessLines -gt 60) { Write-Host "[FAIL] core/GLOBAL-LESSONS.md exceeds hard cap ($lessLines > 60 lines) — prune/distill now!" -ForegroundColor Red; $evolveFails++ }
    elseif ($lessLines -ge 50) { Write-Host "[WARN] core/GLOBAL-LESSONS.md reached distillation threshold ($lessLines/60 lines) — merge overlapping rules or demote stack details to core/env/." -ForegroundColor Yellow; $evolveWarns++ }
    else { Write-Host "[PASS] core/GLOBAL-LESSONS.md line budget: $lessLines/60." -ForegroundColor Green }

    $envDir = Join-Path $MasterRoot "core\env"
    if (Test-Path -LiteralPath $envDir -PathType Container) {
        Get-ChildItem -LiteralPath $envDir -Filter "*.md" -File | ForEach-Object {
            $eLines = @(Get-Content -LiteralPath $_.FullName -Encoding UTF8).Count
            if ($eLines -gt 40) { Write-Host "[FAIL] core/env/$($_.Name) exceeds cap ($eLines > 40 lines)." -ForegroundColor Red; $evolveFails++ }
            else { Write-Host "[PASS] core/env/$($_.Name) line budget: $eLines/40." -ForegroundColor Green }
        }
    }

    # 0c. Duplicate semantic slug check in GLOBAL-LESSONS.md
    $lessText = [System.IO.File]::ReadAllText($lessonsPath, [System.Text.Encoding]::UTF8)
    $slugMatches = [regex]::Matches($lessText, '\[UNI:[a-z0-9\-]+\]') | ForEach-Object { $_.Value }
    $dupSlugs = @($slugMatches | Group-Object | Where-Object { $_.Count -gt 1 } | ForEach-Object { $_.Name })
    if ($dupSlugs.Count -gt 0) {
        Write-Host "[FAIL] Duplicate lesson slug(s) in GLOBAL-LESSONS.md: $($dupSlugs -join ', ')" -ForegroundColor Red
        $evolveFails++
    } else {
        Write-Host "[PASS] Semantic slugs unique ($($slugMatches.Count) rules, 0 duplicates)." -ForegroundColor Green
    }

    # 0d. Privacy & Zero-Leak scan across Master OS knowledge files (never print matched values!)
    $leakPatterns = @(
        @{ Name = "PersonalWindowsPath"; Regex = '(?i)[A-Z]:\\Users\\[A-Za-z0-9._-]+\\' }
        @{ Name = "PrivateKeyHeader";    Regex = '-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----' }
        @{ Name = "GitHubToken";         Regex = '\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b' }
        @{ Name = "OpenAIOrApiKey";      Regex = '\bsk-[A-Za-z0-9]{20,}\b' }
        @{ Name = "AwsAccessKey";        Regex = '\bAKIA[0-9A-Z]{16}\b' }
        @{ Name = "DiscordWebhook";      Regex = 'https://discord(app)?\.com/api/webhooks/\d+/[A-Za-z0-9_\-]+' }
    )
    $scanTargets = @(
        Get-ChildItem -LiteralPath (Join-Path $MasterRoot "core") -Filter "*.md" -Recurse -File
        Get-ChildItem -LiteralPath (Join-Path $MasterRoot "skills") -Filter "*.md" -Recurse -File
        Get-Item -LiteralPath (Join-Path $MasterRoot "MASTER.md")
    )
    $leakCount = 0
    foreach ($tf in $scanTargets) {
        $relPath = $tf.FullName.Substring($MasterRoot.Length + 1)
        $lineNo = 0
        foreach ($ln in (Get-Content -LiteralPath $tf.FullName -Encoding UTF8)) {
            $lineNo++
            foreach ($pat in $leakPatterns) {
                if ($ln -match $pat.Regex) {
                    Write-Host "[FAIL] Potential privacy/secret leak ($($pat.Name)) at ${relPath}:$lineNo" -ForegroundColor Red
                    $leakCount++
                    $evolveFails++
                }
            }
        }
    }
    if ($leakCount -eq 0) {
        Write-Host "[PASS] Zero-leak privacy/secret scan clean across core/, skills/, MASTER.md." -ForegroundColor Green
    }

    # 0e. Automatically recompile Portable Web Master bundle
    $BuildWebBundle = $true
}

# 1. Global Skills Registration (Machine-wide optional install)
if ($EnableGlobalSkills) {
    $DidAction = $true
    if ($PSCmdlet.ShouldProcess($GlobalSkillsDir, "Link master-* skills globally")) {
        if (-not (Test-Path -LiteralPath $GlobalSkillsDir)) {
            New-Item -ItemType Directory -Path $GlobalSkillsDir -Force | Out-Null
        }
        # Write .master-root pointer dynamically so no tracked file ever hardcodes machine paths
        Write-Utf8NoBom -FilePath (Join-Path $GlobalSkillsDir ".master-root") -Text $MasterRoot

        $skillDirs = Get-ChildItem -LiteralPath (Join-Path $MasterRoot "skills") -Directory
        foreach ($sd in $skillDirs) {
            $linkPath = Join-Path $GlobalSkillsDir $sd.Name
            if (Test-Path -LiteralPath $linkPath) {
                $item = Get-Item -LiteralPath $linkPath -Force
                if ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
                    cmd /c rmdir "$linkPath" | Out-Null
                } else {
                    Remove-Item -LiteralPath $linkPath -Recurse -Force
                }
            }
            try {
                New-Item -ItemType Junction -Path $linkPath -Target $sd.FullName | Out-Null
                Write-Host "[OK] Linked global skill (Junction): $linkPath -> $($sd.FullName)" -ForegroundColor Green
            } catch {
                Copy-Item -LiteralPath $sd.FullName -Destination $linkPath -Recurse -Force
                Write-Host "[OK] Copied global skill (Fallback): $linkPath" -ForegroundColor Green
            }
        }
        Write-Host "[READY] Global skills active across Antigravity App, IDE, and 'agy' CLI!" -ForegroundColor Cyan
    }
}

if ($DisableGlobalSkills) {
    $DidAction = $true
    if (Test-Path -LiteralPath $GlobalSkillsDir) {
        $ptr = Join-Path $GlobalSkillsDir ".master-root"
        if ((Test-Path -LiteralPath $ptr) -and $PSCmdlet.ShouldProcess($ptr, "Remove .master-root pointer")) {
            Remove-Item -LiteralPath $ptr -Force
        }
        $skillDirs = Get-ChildItem -LiteralPath (Join-Path $MasterRoot "skills") -Directory
        foreach ($sd in $skillDirs) {
            $linkPath = Join-Path $GlobalSkillsDir $sd.Name
            if ((Test-Path -LiteralPath $linkPath) -and $PSCmdlet.ShouldProcess($linkPath, "Remove global skill link")) {
                $item = Get-Item -LiteralPath $linkPath -Force
                if ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) {
                    cmd /c rmdir "$linkPath" | Out-Null
                } else {
                    Remove-Item -LiteralPath $linkPath -Recurse -Force
                }
                Write-Host "[OK] Removed global skill: $linkPath" -ForegroundColor Yellow
            }
        }
    }
}

# 2. Build 1-File Portable Bundle for Web Chat AIs (ChatGPT / Claude / Gemini Web)
if ($BuildWebBundle) {
    $DidAction = $true
    $DistDir = Join-Path $MasterRoot "dist"
    $BundlePath = Join-Path $DistDir "PORTABLE-WEB-MASTER.md"
    if ($PSCmdlet.ShouldProcess($BundlePath, "Compile 1-file Socratic Web Master Prompt bundle")) {
        New-Item -ItemType Directory -Path $DistDir -Force | Out-Null
        $profileText = [System.IO.File]::ReadAllText((Join-Path $MasterRoot "core\PERSONAL-PROFILE.md")).Trim()
        $lessonsText = [System.IO.File]::ReadAllText((Join-Path $MasterRoot "core\GLOBAL-LESSONS.md")).Trim()
        $today = (Get-Date).ToString("yyyy-MM-dd")

        $webTemplate = @'
# PERSONAL MASTER PROMPT OS — Portable Universal Edition (ChatGPT / Claude / Gemini Web)
*(Auto-compiled on {{TODAY}}. Attach or paste this single file at the start of any Web AI session)*

---

{{PROFILE}}

---

{{LESSONS}}

---

## GIAO THUC TU DUY GIANG VIEN - AGENT TU THICH NGHI (WEB / UNIVERSAL MODE)

Khi toi dua ra bat ky de tai hay du an nao (y tuong moi la, du an dang lam dang do, he thong da co can sua loi/thu gon/toi uu, hoac nghien cuu chuyen sau), ban van hanh nhu mot **Ky su / Nghien cuu sinh tu chu**:

### 1. Tu Duy Thich Ung & Khai Pha Ban Chat (6 Truc Socratic)
Khong rap khuon may moc khuon mau cu! Truoc khi bat tay xay dung lon, hay cham vao ban chat cua chinh de tai nay qua 6 truc de **tu dat ra Bo Quy Tac Dac Thu rieng cho du an**:
1. **Gia tri & Tinh tron goi A -> Z:** Bien doi dau vao nao thanh ket qua gi? Co khau nao bi bo lung bat nguoi dung phu thuoc phan mem phu vo ly khong? Thu gi la "rac lam mau" phai cam?
2. **Bien thien Moi truong Dich:** Giua moi truong phat trien va thuc te trien khai co nhung bien so nao thay doi (tai nguyen yeu/manh, HDH/runtime, duong dan/bang ma, mang/cong/quyen han, man hinh)?
3. **Vat ly Do vo cua Linh vuc:** De tai nay de hong am tham hoac sap nang nhat o dau?
4. **Ranh gioi Tin cay & ATTT:** Tai san nhay cam nhat va be mat rui ro dac thu la gi?
5. **Cong thai hoc Nguoi tiep nhan:** Lam sao de vai giay dau hieu ngay, co du lieu thu tuc thi, kiem soat duoc tien trinh/nut Huy, va doc thong bao loi la biet cach tu sua?
6. **Phep thu Phan chung (Falsifiability):** Kich ban thuc nghiem & pha hoai nao se chung minh khach quan san pham dung that chu khong phai "xanh gia nho mock"?

-> Trinh bay gon **Hop dong Pham vi + Bo Quy Tac De Tai + Pre-Mortem (rui ro lon nhat)** va xin toi xac nhan truoc khi sinh code hang loat (tru tac vu nho don le).

### 2. Thi Cong Chinh Xac & Cau Dao 3-Strike
- Chon dung che do: *Xay Lat cat doc* | *Cuu du an dang do (phan vung XANH-VANG-DO, khong dap di xay lai vo co)* | *Sua loi tan goc* | *Thu gon tinh gian* | *Toi uu co so do Truoc -> Sau*.
- Neu sua cung 1 van de qua 3 lan khong thanh -> **Ngat mach ngay**, phan tich lai gia thuyet goc va dua 2 phuong an cho toi chon.

### 3. Nghiem Thu Doi Khang & Bo Nho Di Dong (`<MEMORY_SNAPSHOT>`)
- Truoc khi ban giao moc, dao nguoc gia dinh sang vai **Khach hang kho tinh (Zero-Trust Red-Team)**: tu soi it nhat 3 diem de gay loi hoac uc che UX de tu xu ly sach.
- Cuoi moi moc lon hoac khi toi yeu cau **"Xuat snapshot"**, hay xuat 1 khoi Markdown `<= 45 dong` gom: *(1) Muc tieu & Hop dong, (2) Bo quy tac dac thu cua de tai, (3) Ban do kien truc/file da chot, (4) Viec vua xong & Buoc tiep theo* de toi mang sang phien chat moi khong ton token doc lai tu dau!
'@
        $compiled = $webTemplate.Replace('{{TODAY}}', $today).Replace('{{PROFILE}}', $profileText).Replace('{{LESSONS}}', $lessonsText)
        Write-Utf8NoBom -FilePath $BundlePath -Text $compiled
        Write-Host "[OK] Built portable Web Master bundle: $BundlePath" -ForegroundColor Green
    }
}

# 3. Delegate manual TargetDir setup cleanly to agent-toolkit.ps1 -Action bootstrap
if (-not [string]::IsNullOrWhiteSpace($TargetDir)) {
    $DidAction = $true
    if (-not (Test-Path -LiteralPath $TargetDir)) {
        if ($PSCmdlet.ShouldProcess($TargetDir, "Create target project directory")) {
            New-Item -ItemType Directory -Path $TargetDir -Force | Out-Null
        }
    }
    if ($PSCmdlet.ShouldProcess($TargetDir, "Run agent-toolkit bootstrap")) {
        $toolkitPath = Join-Path $MasterRoot "scripts\agent-toolkit.ps1"
        if ($IncludeClaude) {
            & $toolkitPath -Action bootstrap -ProjectDir $TargetDir -IncludeClaude
        } else {
            & $toolkitPath -Action bootstrap -ProjectDir $TargetDir
        }
    }
}

if ($Evolve) {
    Write-Host "=== EVOLUTION SUMMARY: $evolveFails FAIL(s), $evolveWarns WARN(s) ===" -ForegroundColor $(if ($evolveFails -gt 0) { "Red" } else { "Cyan" })
    if (Test-Path -LiteralPath (Join-Path $MasterRoot ".git")) {
        $prevPref = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        try {
            Write-Host "--- Pending changes in .master ---" -ForegroundColor DarkGray
            git -C $MasterRoot status -s
            git -C $MasterRoot diff --stat
        } finally {
            $ErrorActionPreference = $prevPref
        }
    }
    if ($evolveFails -gt 0) { exit 2 }
    Write-Host "Next (when you approve): git -C `"$MasterRoot`" add -A; git -C `"$MasterRoot`" commit -m `"feat(evolve): graduate lessons`" ; git -C `"$MasterRoot`" push" -ForegroundColor Gray
}

if (-not $DidAction) {
    Write-Host "Usage: Specify -Evolve, -BuildWebBundle, -EnableGlobalSkills, -DisableGlobalSkills, or -TargetDir <path>." -ForegroundColor Yellow
}
