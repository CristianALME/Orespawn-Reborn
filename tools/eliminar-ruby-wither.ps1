
param(
    [switch]$Execute
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot

$RelativePaths = @(
    "Orespawn_BP/entities/ruby_wither.json",
    "Orespawn_RP/entity/ruby_wither.entity.json",
    "Orespawn_RP/animations/ruby/wither",
    "Orespawn_RP/animation_controllers/ruby/wither",
    "Orespawn_RP/models/entity/ruby/wither",
    "Orespawn_RP/render_controllers/ruby/wither",
    "Orespawn_RP/textures/entity/ruby/wither",
    "Orespawn_BP/entities/ruby_wither.json.pre-ranged-attack.bak",
    "tools/apply-ruby-wither-ranged-attack.js",
    "tools/inspect-wither-vanilla-attack.ps1",
    "tools/ruby-generator/test-jsonc-wither.js"
)

Write-Host "=== RETIRADA DE RUBY WITHER ==="

$Found = @()

foreach ($relative in $RelativePaths) {
    $full = Join-Path $Root $relative

    if (Test-Path -LiteralPath $full) {
        $Found += $full
        Write-Host "[ENCONTRADO] $relative"
    }
}

$Catalog = Join-Path $Root "tools/ruby-generator/clone-catalog.js"
$Integrator = Join-Path $Root "tools/integrar-ruby.js"

Write-Host ""
Write-Host "Archivos encontrados: $($Found.Count)"

if (-not $Execute) {
    Write-Host ""
    Write-Host "SIMULACION: no se ha borrado nada." -ForegroundColor Yellow
    Write-Host "Ejecuta con -Execute cuando revisemos el resultado."
    exit
}

foreach ($file in $Found) {
    Remove-Item -LiteralPath $file -Recurse -Force
    Write-Host "[ELIMINADO] $file"
}

# Actualizar la lista REQUIRED del generador.
if (Test-Path -LiteralPath $Catalog) {
    $content = [System.IO.File]::ReadAllText($Catalog)
    $lines = $content -split "\r?\n"
    $newLines = @()

    foreach ($line in $lines) {
        if (-not $line.Contains("minecraft:wither")) {
            $newLines += $line
        }
    }

    $backup = $Catalog + ".pre-remove-wither.bak"

    if (-not (Test-Path -LiteralPath $backup)) {
        Copy-Item -LiteralPath $Catalog -Destination $backup
    }

    [System.IO.File]::WriteAllText(
        $Catalog,
        ($newLines -join "`r`n"),
        [System.Text.UTF8Encoding]::new($false)
    )

    Write-Host "[OK] Catalogo actualizado."
}

# Actualizar la lista MOBS del integrador.
if (Test-Path -LiteralPath $Integrator) {
    $content = [System.IO.File]::ReadAllText($Integrator)
    $lines = $content -split "\r?\n"
    $newLines = @()
    $quote = [char]34
    $witherEntry = $quote + "wither" + $quote

    foreach ($line in $lines) {
        if (-not $line.Contains($witherEntry)) {
            $newLines += $line
        }
    }

    $backup = $Integrator + ".pre-remove-wither.bak"

    if (-not (Test-Path -LiteralPath $backup)) {
        Copy-Item -LiteralPath $Integrator -Destination $backup
    }

    [System.IO.File]::WriteAllText(
        $Integrator,
        ($newLines -join "`r`n"),
        [System.Text.UTF8Encoding]::new($false)
    )

    Write-Host "[OK] Integrador actualizado."
}

Write-Host ""
Write-Host "RETIRADA COMPLETADA" -ForegroundColor Green
Write-Host "Ruby Warden y las demas criaturas se han conservado."
Write-Host "El Wither vanilla no se ha tocado."
