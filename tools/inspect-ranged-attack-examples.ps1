
$ErrorActionPreference = "Stop"

$VanillaBP = "C:\Users\Crist\Downloads\bedrock-samples-v1.26.60.5-full\behavior_pack"
$RubyFile = Join-Path (Get-Location).Path "Orespawn_BP\entities\ruby_wither.json"
$ReportDir = Join-Path (Get-Location).Path "tools\ruby-generator\reports"
$ReportFile = Join-Path $ReportDir "ranged-attack-examples.txt"

if (!(Test-Path $VanillaBP)) {
    throw "No se encuentra el Behavior Pack vanilla."
}

if (!(Test-Path $RubyFile)) {
    throw "No se encuentra ruby_wither.json: $RubyFile"
}

New-Item -ItemType Directory -Force -Path $ReportDir | Out-Null
$Report = [System.Collections.Generic.List[string]]::new()

function Add-Report {
    param([AllowEmptyString()][string]$Text)
    $Report.Add($Text)
    Write-Host $Text
}

function Format-Component {
    param($Object, [string]$Name)

    $Property = $Object.PSObject.Properties[$Name]

    if ($null -ne $Property) {
        Add-Report ($Name + ":")
        Add-Report (ConvertTo-Json -InputObject $Property.Value -Depth 40)
    }
    else {
        Add-Report ($Name + ": [NO PRESENTE]")
    }
}

Add-Report "INSPECCION DE ATAQUES A DISTANCIA"
Add-Report "Samples: 1.26.60.5.5"

# ------------------------------------------------------------
# 1. EJEMPLOS VANILLA QUE UTILIZAN SHOOTER
# ------------------------------------------------------------

Add-Report ""
Add-Report "=========================================="
Add-Report "ENTIDADES VANILLA CON SHOOTER"
Add-Report "=========================================="

$EntityFiles = Get-ChildItem `
    -LiteralPath (Join-Path $VanillaBP "entities") `
    -Filter "*.json" `
    -File `
    -Recurse

$Examples = 0

foreach ($File in $EntityFiles) {
    try {
        $Document = Get-Content -LiteralPath $File.FullName -Raw |
            ConvertFrom-Json
    }
    catch {
        continue
    }

    $Entity = $Document.'minecraft:entity'
    if ($null -eq $Entity -or $null -eq $Entity.components) {
        continue
    }

    $Components = $Entity.components
    $Shooter = $Components.PSObject.Properties["minecraft:shooter"]
    $Ranged = $Components.PSObject.Properties["minecraft:behavior.ranged_attack"]

    if ($null -eq $Shooter) {
        continue
    }

    $Examples++

    Add-Report ""
    Add-Report "------------------------------------------"
    Add-Report "ENTIDAD: $($File.Name)"
    Add-Report "RUTA: $($File.FullName)"
    Add-Report "------------------------------------------"

    Format-Component $Components "minecraft:identifier"
    Format-Component $Components "minecraft:type_family"
    Format-Component $Components "minecraft:shooter"
    Format-Component $Components "minecraft:behavior.ranged_attack"
    Format-Component $Components "minecraft:behavior.nearest_attackable_target"
    Format-Component $Components "minecraft:behavior.hurt_by_target"

    if ($null -ne $Entity.component_groups) {
        Add-Report "COMPONENT GROUPS:"
        Add-Report (ConvertTo-Json -InputObject $Entity.component_groups -Depth 40)
    }

    if ($null -ne $Entity.events) {
        Add-Report "EVENTS:"
        Add-Report (ConvertTo-Json -InputObject $Entity.events -Depth 40)
    }
}

Add-Report ""
Add-Report "TOTAL DE ENTIDADES CON SHOOTER: $Examples"

# ------------------------------------------------------------
# 2. REFERENCIAS A LOS PROYECTILES DEL WITHER
# ------------------------------------------------------------

Add-Report ""
Add-Report "=========================================="
Add-Report "REFERENCIAS A CALAVERAS DEL WITHER"
Add-Report "=========================================="

$SearchFiles = Get-ChildItem `
    -LiteralPath $VanillaBP `
    -File `
    -Recurse |
    Where-Object {
        $_.Extension -in @(".json", ".jsonc", ".mcfunction")
    }

foreach ($Pattern in @(
    "minecraft:wither_skull",
    "minecraft:wither_skull_dangerous"
)) {
    Add-Report ""
    Add-Report "BUSCANDO: $Pattern"

    $Found = @(
        Select-String `
            -Path $SearchFiles.FullName `
            -Pattern $Pattern `
            -SimpleMatch `
            -ErrorAction SilentlyContinue
    )

    if ($Found.Count -eq 0) {
        Add-Report "[SIN REFERENCIAS]"
    }

    foreach ($Result in $Found) {
        Add-Report (
            $Result.Path + " | Linea " +
            $Result.LineNumber + " | " +
            $Result.Line.Trim()
        )
    }
}

# ------------------------------------------------------------
# 3. ESTADO ACTUAL DEL RUBY WITHER
# ------------------------------------------------------------

Add-Report ""
Add-Report "=========================================="
Add-Report "RUBY WITHER ACTUAL"
Add-Report "=========================================="

$Ruby = Get-Content -LiteralPath $RubyFile -Raw |
    ConvertFrom-Json

$RubyEntity = $Ruby.'minecraft:entity'

foreach ($Component in @(
    "minecraft:identifier",
    "minecraft:type_family",
    "minecraft:shooter",
    "minecraft:behavior.ranged_attack",
    "minecraft:behavior.nearest_attackable_target",
    "minecraft:behavior.hurt_by_target",
    "minecraft:behavior.wither_random_attack_pos_goal",
    "minecraft:behavior.wither_target_highest_damage",
    "minecraft:can_fly",
    "minecraft:boss"
)) {
    Format-Component $RubyEntity.components $Component
}

Add-Report ""
Add-Report "=========================================="
Add-Report "FIN DE INSPECCION"
Add-Report "=========================================="

$Report | Set-Content -LiteralPath $ReportFile -Encoding UTF8

Write-Host ""
Write-Host "Informe guardado en:"
Write-Host $ReportFile
