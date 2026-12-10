# ruby-auto-combat.ps1 — Orespawn Reborn
# Envoltorio para Windows / PowerShell del automatizador Ruby.
# Ejecuta ruby-auto-combat.js con node. No modifica nada sin -Apply.
#
# Ejemplos (desde la raíz del proyecto):
#   .\tools\ruby-auto-combat.ps1 -Mob ruby_spider -DryRun
#   .\tools\ruby-auto-combat.ps1 -Mob ruby_spider -Apply
#   .\tools\ruby-auto-combat.ps1 -All -DryRun -Out tools\ruby-auto-combat-report.json
#   .\tools\ruby-auto-combat.ps1 -Mob ruby_blaze -Apply -Root "C:\Users\Crist\Documents\MinecraftProjects\OrespawnReborn"
#
# Si npm bloquea la ejecución en PowerShell, usa npm.cmd para npm;
# para node no hace falta: se llama a node directamente.

[CmdletBinding()]
param(
    [string]$Mob,
    [switch]$All,
    [switch]$DryRun,
    [switch]$Apply,
    [string]$Out,
    [string]$Root,
    [string]$Rules,
    [string]$BackupDir
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$JsPath = Join-Path $ScriptDir "ruby-auto-combat.js"
if (-not (Test-Path $JsPath)) {
    Write-Error "No encuentro ruby-auto-combat.js junto a este script: $JsPath"
    exit 1
}

# node debe estar en el PATH (Node.js 26 en el PC del usuario).
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
    Write-Error "No encuentro 'node' en el PATH. Instala Node.js o abre una terminal donde node funcione, y vuelve a intentarlo."
    exit 1
}

if (-not $Mob -and -not $All) {
    Write-Host "Uso:"
    Write-Host "  .\ruby-auto-combat.ps1 -Mob ruby_spider -DryRun"
    Write-Host "  .\ruby-auto-combat.ps1 -Mob ruby_spider -Apply"
    Write-Host "  .\ruby-auto-combat.ps1 -All -DryRun -Out report.json"
    exit 1
}

# Por defecto, si no se dice -Apply, es simulación: no se toca nada.
$mode = "--dry-run"
if ($Apply) { $mode = "--apply" }

$arguments = @($JsPath)
if ($Mob) { $arguments += "--mob"; $arguments += $Mob }
if ($All) { $arguments += "--all" }
$arguments += $mode
if ($Out) { $arguments += "--out"; $arguments += $Out }
if ($Root) { $arguments += "--root"; $arguments += $Root }
if ($Rules) { $arguments += "--rules"; $arguments += $Rules }
if ($BackupDir) { $arguments += "--backup-dir"; $arguments += $BackupDir }

Write-Host "Ejecutando: node $($arguments -join ' ')"
& node @arguments
exit $LASTEXITCODE
