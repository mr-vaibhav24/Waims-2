# WAIMS 2.0 — keep every branch downloaded locally (runs every 15 min via Task Scheduler).
# 1. Downloads all branches from GitHub (fetch + prune: branches deleted on GitHub disappear here too).
# 2. Fast-forwards main when the working copy is clean (merged work lands in the project files).
# 3. Deletes local branches that are already merged into main (merged = they live in main now).
# 4. Pulls the shared status worktree (.status). Never merges, never pushes, never touches uncommitted work.
# Log: .git/waims-branch-sync.log  ·  Install: scripts/install-branch-sync.ps1

$ErrorActionPreference = 'Continue'
$repo = Split-Path -Parent $PSScriptRoot
$log = Join-Path $repo '.git\waims-branch-sync.log'
function Write-SyncLog($m) { "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $m" | Out-File -FilePath $log -Append -Encoding utf8 }

Set-Location $repo
git fetch --all --prune --quiet
if ($LASTEXITCODE -ne 0) { Write-SyncLog 'fetch failed (offline?)'; exit 0 }

$branch = (git rev-parse --abbrev-ref HEAD).Trim()
$dirty = git status --porcelain --untracked-files=no
if ($branch -eq 'main' -and -not $dirty) {
  git merge --ff-only --quiet origin/main
  if ($LASTEXITCODE -ne 0) { Write-SyncLog 'main has local commits not on GitHub: left as is' }
} elseif ($branch -eq 'main') { Write-SyncLog 'main has uncommitted changes: skipped fast-forward' }

# Remove local copies of branches already merged into main
$merged = git branch --format='%(refname:short)' --merged origin/main | Where-Object { $_ -notin @('main', 'status', $branch) }
foreach ($b in $merged) {
  # -d refuses when GitHub has newer commits on that branch: then the local copy is kept (safe)
  git branch -d $b --quiet 2>$null
  if ($LASTEXITCODE -eq 0) { Write-SyncLog "removed merged local branch $b" }
}

if (Test-Path (Join-Path $repo '.status')) { git -C (Join-Path $repo '.status') pull --ff-only --quiet }

$waiting = git branch -r --no-merged origin/main --format='%(refname:short)' | Where-Object { $_ -match '^origin/ticket-' }
Write-SyncLog ("ok - branches downloaded and not yet merged: " + (@($waiting).Count))
