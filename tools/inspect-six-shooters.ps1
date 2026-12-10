
$ErrorActionPreference = "Stop"

$Root = "C:\Users\Crist\Downloads\bedrock-samples-v1.26.60.5-full\behavior_pack"
$Entities = Join-Path $Root "entities"
$Report = ".\tools\ruby-generator\reports\six-shooters-details.txt"

$Files = Get-ChildItem $Entities -Filter "*.json" -File -Recurse

$Output = [System.Collections.Generic.List[string]]::new()
function Add-Line([string]$Text) {
    $Output.Add($Text)
    Write-Host $Text
}

foreach ($File in $Files) {
    try {
        $Doc = Get-Content $File.FullName -Raw | ConvertFrom-Json
    } catch { continue }

    $Entity = $Doc.'minecraft:entity'
    if (!$Entity -or !$Entity.components) { continue }

    $Shooter = $Entity.components.PSObject.Properties["minecraft:shooter"]
    if (!$Shooter) { continue }

    Add-Line ""
    Add-Line "========================================"
    Add-Line "ENTIDAD: $($File.Name)"
    Add-Line "IDENTIFICADOR: $($Entity.description.identifier)"
    Add-Line "========================================"

    Add-Line "SHOOTER:"
    Add-Line (ConvertTo-Json $Shooter.Value -Depth 20)

    $Ranged = $Entity.components.PSObject.Properties["minecraft:behavior.ranged_attack"]
    if ($Ranged) {
        Add-Line "RANGED ATTACK EN COMPONENTS:"
        Add-Line (ConvertTo-Json $Ranged.Value -Depth 20)
    }

    if ($Entity.component_groups) {
        foreach ($Group in $Entity.component_groups.PSObject.Properties) {
            $GroupShooter = $Group.Value.PSObject.Properties["minecraft:shooter"]
            $GroupRanged = $Group.Value.PSObject.Properties["minecraft:behavior.ranged_attack"]

            if ($GroupShooter -or $GroupRanged) {
                Add-Line "GRUPO: $($Group.Name)"
                if ($GroupShooter) {
                    Add-Line "SHOOTER:"
                    Add-Line (ConvertTo-Json $GroupShooter.Value -Depth 20)
                }
                if ($GroupRanged) {
                    Add-Line "RANGED ATTACK:"
                    Add-Line (ConvertTo-Json $GroupRanged.Value -Depth 20)
                }
            }
        }
    }

    if ($Entity.events) {
        foreach ($Event in $Entity.events.PSObject.Properties) {
            $Json = ConvertTo-Json $Event.Value -Depth 30
            if ($Json -match "ranged_attack|melee_attack|shooter") {
                Add-Line "EVENTO: $($Event.Name)"
                Add-Line $Json
            }
        }
    }
}

Add-Line ""
Add-Line "========================================"
Add-Line "DEFINICIONES DE PROYECTILES"
Add-Line "========================================"

$ProjectileFiles = Get-ChildItem $Entities -Filter "*.json" -File -Recurse

foreach ($File in $ProjectileFiles) {
    try {
        $Doc = Get-Content $File.FullName -Raw | ConvertFrom-Json
    } catch { continue }

    $Entity = $Doc.'minecraft:entity'
    if (!$Entity -or !$Entity.components) { continue }

    $Projectile = $Entity.components.PSObject.Properties["minecraft:projectile"]
    if (!$Projectile) { continue }

    Add-Line ""
    Add-Line "PROYECTIL: $($File.Name)"
    Add-Line "IDENTIFICADOR: $($Entity.description.identifier)"
    Add-Line (ConvertTo-Json $Projectile.Value -Depth 30)
}

$Output | Set-Content $Report -Encoding UTF8
Write-Host ""
Write-Host "Informe guardado: $Report"
