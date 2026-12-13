$ErrorActionPreference = "Stop"

$raiz = "C:\Users\Crist\Documents\MinecraftProjects\OrespawnReborn"
$origen = "C:\Users\Crist\Downloads\bedrock-samples-v1.26.60.5-full\behavior_pack\entities\sheep.json"
$destino = "$raiz\Orespawn_BP\entities\sheep.json"

if (!(Test-Path $origen)) {
    throw "No se encontro el archivo vanilla de la oveja."
}

if (Test-Path $destino) {
    throw "El archivo de destino ya existe. Se cancela para protegerlo."
}

$json = Get-Content $origen -Raw | ConvertFrom-Json
$entidad = $json.'minecraft:entity'

if (!$entidad.components) {
    throw "La entidad no contiene components."
}

# Familias hostiles permitidas
$hostiles = @(
    "zombie", "skeleton", "creeper", "spider", "cavespider",
    "silverfish", "endermite", "illager", "blaze", "ghast",
    "guardian", "magmacube", "slime", "phantom", "vex",
    "warden", "breeze", "hoglin", "zoglin", "ravager",
    "shulker", "witch", "parched", "zombie_nautilus",
    "creaking"
)

# Familias que nunca deben ser atacadas
$protegidos = @(
    "player", "orespawn_ruby_ally", "ruby_mobs",
    "orespawn_boss", "boss", "enderman", "piglin",
    "zombie_pigman", "irongolem", "snowgolem",
    "villager", "wandering_trader", "wolf", "bee",
    "polar_bear", "dolphin", "goat",
    "orespawn_dark_corrupted"
)

$filtros = @(
    @{
        OR = @(
            foreach ($familia in $hostiles) {
                @{
                    test = "is_family"
                    subject = 1
                    operator = 0
                    value = $familia
                }
            }
        )
    }
)

foreach ($familia in $protegidos) {
    $filtros += @{
        test = "is_family"
        subject = 1
        operator = 1
        value = $familia
    }
}

$objetivos = @{
    priority = 2
    within_radius = 25
    reselect_targets = $true
    must_see = $true
    entity_types = @(
        @{
            filters = @{
                AND = $filtros
            }
            max_dist = 35
        }
    )
}

# Grupo temporal de Corrupcion Oscura
$grupo = [ordered]@{
    "minecraft:type_family" = @{
        family = @("sheep", "mob", "orespawn_dark_corrupted")
    }
    "minecraft:health" = @{
        value = 12
        max = 12
    }
    "minecraft:movement" = @{
        value = 0.3125
    }
    "minecraft:attack" = @{
        damage = 2
    }
    "minecraft:behavior.panic" = @{
        priority = 5
        speed_multiplier = 1.25
    }
    "minecraft:behavior.nearest_attackable_target" = $objetivos
    "minecraft:behavior.melee_box_attack" = @{
        speed_multiplier = 1.25
        track_target = $true
        priority = 4
    }
}

# Crear component_groups si no existen
if (!$entidad.component_groups) {
    $entidad | Add-Member -MemberType NoteProperty `
        -Name "component_groups" -Value ([pscustomobject]@{})
}

$entidad.component_groups | Add-Member -MemberType NoteProperty `
    -Name "orespawn:dark_corruption" -Value $grupo

# Crear events si no existen
if (!$entidad.events) {
    $entidad | Add-Member -MemberType NoteProperty `
        -Name "events" -Value ([pscustomobject]@{})
}

$inicio = @{
    add = @{
        component_groups = @("orespawn:dark_corruption")
    }
}

$final = @{
    remove = @{
        component_groups = @("orespawn:dark_corruption")
    }
}

$entidad.events | Add-Member -MemberType NoteProperty `
    -Name "orespawn:dark_corruption_start" -Value $inicio

$entidad.events | Add-Member -MemberType NoteProperty `
    -Name "orespawn:dark_corruption_end" -Value $final

# Guardar sin BOM
$contenido = $json | ConvertTo-Json -Depth 100
$utf8 = New-Object System.Text.UTF8Encoding($false)

[System.IO.File]::WriteAllText(
    $destino,
    $contenido,
    $utf8
)

# Validacion JSON
$comprobacion = Get-Content $destino -Raw | ConvertFrom-Json

if (!$comprobacion.'minecraft:entity'.component_groups.PSObject.Properties["orespawn:dark_corruption"]) {
    throw "No se encontro el grupo de corrupcion despues de guardar."
}

Write-Host ""
Write-Host "=========================================="
Write-Host " CORRUPCION OSCURA: GENERADOR DE OVEJA"
Write-Host "=========================================="
Write-Host "JSON generado y validado correctamente."
Write-Host "Entidad: minecraft:sheep"
Write-Host "Vida corrupta: 12"
Write-Host "Velocidad corrupta: 0.3125"
Write-Host "Ataque: 2"
Write-Host "Duracion: preparada para 5 segundos"
Write-Host ""
Write-Host "Evento de inicio: orespawn:dark_corruption_start"
Write-Host "Evento de final: orespawn:dark_corruption_end"
Write-Host ""
Write-Host "Archivo: $destino"