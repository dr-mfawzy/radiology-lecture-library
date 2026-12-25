# One-time self-update bootstrap for another device (EBR Lecture Library).
#
# What it does:
#   1. Downloads the latest project package from the official GitHub Pages site
#      (or uses -LocalZip / the zip next to this script when offline).
#   2. Copies the updated build tooling, update.cmd and docs into the project folder
#      while keeping site\.git and preserving the local catalog backup.
#   3. Installs the per-user Windows scheduled task (at logon + every hour) and
#      runs the first pull / merge / rebuild / publish through update.cmd.
#
# Usage (from the project folder that contains build\ and site\):
#   powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://dr-mfawzy.github.io/radiology-lecture-library/handoff/bootstrap.ps1 | iex"
# or, when this file already exists in site\handoff\:
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\site\handoff\bootstrap.ps1
#
# Requirements: Windows PowerShell 5.1+, Node.js 18+, Git.
# Optional parameters (when run as a .ps1 file): -ProjectRoot, -LocalZip, -ZipUrl, -RepoUrl, -SkipTask, -NoUpdate.

[CmdletBinding()]
param(
  [string]$ProjectRoot = "",
  [string]$LocalZip = "",
  [string]$ZipUrl = "https://dr-mfawzy.github.io/radiology-lecture-library/handoff/EBR-Lecture-Library-project.zip",
  [string]$RepoUrl = "https://github.com/dr-mfawzy/radiology-lecture-library.git",
  [switch]$SkipTask,
  [switch]$NoUpdate
)

# Optional environment switches (handy for automated / piped runs):
#   EBR_BOOTSTRAP_SKIP_TASK=1  same as -SkipTask
#   EBR_BOOTSTRAP_NO_UPDATE=1  same as -NoUpdate
$ErrorActionPreference = "Stop"
if ($env:EBR_BOOTSTRAP_SKIP_TASK -eq "1") { $SkipTask = $true }
if ($env:EBR_BOOTSTRAP_NO_UPDATE -eq "1") { $NoUpdate = $true }
function Say([string]$Message) { Write-Host ("[EBR] " + $Message) }

# Recursive copy that merges into an existing destination folder. (Copy-Item
# -Recurse would nest the source folder inside an existing destination folder.)
function Copy-Tree([string]$Source, [string]$Destination) {
  $srcFull = (Resolve-Path -LiteralPath $Source).Path.TrimEnd("\")
  if (-not (Test-Path -LiteralPath $Destination)) { New-Item -ItemType Directory -Path $Destination -Force | Out-Null }
  foreach ($entry in Get-ChildItem -LiteralPath $srcFull -Recurse -Force) {
    $rel = $entry.FullName.Substring($srcFull.Length + 1)
    $target = Join-Path $Destination $rel
    if ($entry.PSIsContainer) {
      if (-not (Test-Path -LiteralPath $target)) { New-Item -ItemType Directory -Path $target -Force | Out-Null }
    } else {
      $parent = Split-Path -Path $target -Parent
      if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
      Copy-Item -LiteralPath $entry.FullName -Destination $target -Force
    }
  }
}

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
} catch { }

# ---------------------------------------------------------------------------
# 1. Locate the project folder (contains build\ and site\)
# ---------------------------------------------------------------------------
$scriptDir = ""
if ($PSScriptRoot) { $scriptDir = $PSScriptRoot }

if (-not $ProjectRoot) {
  if ($scriptDir) {
    $candidate = Join-Path $scriptDir "..\.."
    if ((Test-Path (Join-Path $candidate "build")) -or (Test-Path (Join-Path $candidate "site"))) {
      $ProjectRoot = (Resolve-Path $candidate).Path
    }
  }
  if (-not $ProjectRoot) {
    $here = (Get-Location).Path
    if ((Test-Path (Join-Path $here "build")) -or (Test-Path (Join-Path $here "site"))) {
      $ProjectRoot = $here
    } elseif (((Split-Path $here -Leaf) -eq "site") -and (Test-Path (Join-Path (Split-Path $here -Parent) "build"))) {
      $ProjectRoot = Split-Path $here -Parent
    } elseif (((Split-Path $here -Leaf) -eq "handoff") -and (Test-Path (Join-Path (Split-Path (Split-Path $here -Parent) -Parent) "build"))) {
      $ProjectRoot = Split-Path (Split-Path $here -Parent) -Parent
    }
  }
}
if (-not $ProjectRoot) {
  throw "Could not locate the project folder. Open PowerShell in the folder that contains build\ and site\ (for example the EBR-Lecture-Library folder), then run bootstrap.ps1 again."
}
$ProjectRoot = (Resolve-Path $ProjectRoot).Path
Say ("Project folder: " + $ProjectRoot)

# ---------------------------------------------------------------------------
# 2. Obtain the package zip
# ---------------------------------------------------------------------------
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("ebr-bootstrap-" + [Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $tmp | Out-Null
$zipPath = Join-Path $tmp "project.zip"

try {
  $haveZip = $false
  if ($LocalZip) {
    if (-not (Test-Path $LocalZip)) { throw ("LocalZip not found: " + $LocalZip) }
    Copy-Item (Resolve-Path $LocalZip).Path $zipPath -Force
    $haveZip = $true
    Say "Using local package zip."
  }
  if (-not $haveZip) {
    try {
      $url = $ZipUrl + "?v=" + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
      Say "Downloading the latest package from GitHub Pages..."
      Invoke-WebRequest -Uri $url -OutFile $zipPath -UseBasicParsing -TimeoutSec 90
      $haveZip = $true
    } catch {
      Say ("Download failed: " + $_.Exception.Message)
      $candidates = @()
      if ($scriptDir) { $candidates += (Join-Path $scriptDir "EBR-Lecture-Library-project.zip") }
      $hereDir = (Get-Location).Path
      $candidates += (Join-Path $hereDir "site\handoff\EBR-Lecture-Library-project.zip")
      $candidates += (Join-Path $hereDir "EBR-Lecture-Library-project.zip")
      foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate) {
          Copy-Item -LiteralPath $candidate $zipPath -Force
          $haveZip = $true
          Say "Using the local package copy instead."
          break
        }
      }
    }
  }
  if (-not $haveZip) { throw "Could not download or find the project package. Check the internet connection and try again." }

  # -------------------------------------------------------------------------
  # 3. Extract package
  # -------------------------------------------------------------------------
  $extract = Join-Path $tmp "extracted"
  Expand-Archive -Path $zipPath -DestinationPath $extract -Force
  $pkgRoot = ""
  if (Test-Path (Join-Path $extract "build\build-portable.mjs")) {
    $pkgRoot = $extract
  } else {
    $dir = Get-ChildItem -Path $extract -Directory | Where-Object { Test-Path (Join-Path $_.FullName "build\build-portable.mjs") } | Select-Object -First 1
    if ($dir) { $pkgRoot = $dir.FullName }
  }
  if (-not $pkgRoot) { throw "The downloaded package is missing build\build-portable.mjs." }
  Say ("Package ready (" + (Split-Path $pkgRoot -Leaf) + ").")

  # -------------------------------------------------------------------------
  # 4. Copy tooling into the project folder (keep site\.git and local backup)
  # -------------------------------------------------------------------------
  $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
  $backupDir = Join-Path $ProjectRoot "build\backup"
  $localBackup = Join-Path $backupDir "index.original.html"
  $savedBackup = Join-Path $backupDir ("index.original.pre-bootstrap-" + $stamp + ".html")
  $localState = Join-Path $backupDir "catalog-sync-state.json"
  $savedState = Join-Path $tmp "catalog-sync-state.saved.json"
  $hadBackup = Test-Path -LiteralPath $localBackup
  $hadState = Test-Path -LiteralPath $localState
  if ($hadBackup) {
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    Copy-Item $localBackup $savedBackup -Force
    Say "Local catalog backup preserved (build\backup\index.original.pre-bootstrap-$stamp.html)."
  }
  if ($hadState) { Copy-Item $localState $savedState -Force }

  foreach ($item in Get-ChildItem -Path $pkgRoot -Force) {
    if ($item.Name -eq "site") { continue }   # leave site\ to git pull
    $dest = Join-Path $ProjectRoot $item.Name
    if ($item.PSIsContainer) {
      Copy-Tree -Source $item.FullName -Destination $dest
    } else {
      Copy-Item -LiteralPath $item.FullName -Destination $dest -Force
    }
  }
  # Keep the local raw backup so unpublished local lectures are never overwritten.
  if ($hadBackup) {
    Copy-Item $savedBackup $localBackup -Force
    if ($hadState) {
      Copy-Item $savedState $localState -Force
      Say "Local catalog sync state preserved."
    } else {
      # Device from before self-update: drop the package sync state so the first
      # merge has no base. Remote-only additions are then pulled in and every
      # local record is kept (never mistaken for a local deletion).
      if (Test-Path -LiteralPath $localState) { Remove-Item -LiteralPath $localState -Force }
      Say "First sync will pull remote-only lectures and keep all local ones."
    }
  }

  # -------------------------------------------------------------------------
  # 5. Make sure site\ is a git clone linked to GitHub
  # -------------------------------------------------------------------------
  $siteDir = Join-Path $ProjectRoot "site"
  if (Test-Path (Join-Path $siteDir ".git")) {
    Say "site\ git repository found."
  } elseif (-not (Test-Path $siteDir) -or -not (Get-ChildItem -Path $siteDir -Force | Select-Object -First 1)) {
    $gitCmd = Get-Command git -ErrorAction SilentlyContinue
    if ($gitCmd) {
      Say "Cloning the GitHub repository into site\ ..."
      & git clone --quiet $RepoUrl $siteDir
      if ($LASTEXITCODE -ne 0) { Write-Warning "git clone failed; site\ will not sync until it is cloned manually." }
    } else {
      Write-Warning "Git was not found in PATH. Install Git and clone $RepoUrl into site\ so self-update can sync."
    }
  } else {
    Write-Warning "site\ exists but has no .git folder. Self-update can rebuild locally but cannot pull/push until site\ is a git clone of $RepoUrl."
  }

  # -------------------------------------------------------------------------
  # 6. Install the scheduled task + run the first self-update
  # -------------------------------------------------------------------------
  $updateCmd = Join-Path $ProjectRoot "update.cmd"
  if (-not (Test-Path $updateCmd)) { throw "update.cmd is missing after copying the package." }

  if (-not $NoUpdate) {
    $updateArg = if ($SkipTask) { "--auto" } else { "--install-task" }
    Say "Running update.cmd $updateArg ..."
    & $updateCmd $updateArg
    $code = $LASTEXITCODE
    Say ("update.cmd finished with exit code " + $code + ".")
    if ($code -ne 0) { Write-Warning "Self-update reported an error. See build\self-update.log or run update.cmd manually." }
  }

  Say "Bootstrap complete."
  Say "From now on this device checks GitHub automatically at logon and every hour, while its project folder is open."
  Say "Manual update any time: update.cmd   |   status: update.cmd --task-status   |   remove task: update.cmd --remove-task"
} finally {
  try { if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force } } catch { }
}
