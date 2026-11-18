# Registers "WAIMS branch sync" for the current Windows user: runs scripts/sync-branches.ps1 every 15 minutes.
# Remove with: schtasks /Delete /TN "WAIMS branch sync" /F
$script = Join-Path $PSScriptRoot 'sync-branches.ps1'
$cmd = "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`""
schtasks /Create /TN "WAIMS branch sync" /TR $cmd /SC MINUTE /MO 15 /F | Out-Null
if ($LASTEXITCODE -eq 0) { "Installed: WAIMS branch sync (every 15 minutes)" } else { "Install failed" }
