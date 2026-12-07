# Auditoría de armas Ruby

Fuente: OrespawnReborn_Auditoria.zip.
Fecha: 2026-12-07.

## Ruby Sword

Identificador de componente:
orespawn:weapon_abilities

Archivo:
scripts/systems/weaponAbilities.js

El componente registra:
- onUse
- onHitEntity

## Pasiva: Hemorragia Ruby

Configuración actual:

- Probabilidad: 0.20.
- Daño por pulso: 1.
- Intervalo: 20 ticks.
- Duración: 4 pulsos.

Condiciones:
- El atacante debe ser un jugador.
- El objetivo debe existir y ser válido.
- No se aplica a jugadores.
- Se respeta event.hadEffect.
- No se acumulan hemorragias sobre el mismo objetivo.

Partículas:
minecraft:redstone_wire_dust_particle

## Activa: Resurrección Carmesí

El evento onUse ejecuta:
resurrectRubyEnemies(player)

La implementación se encuentra en:
scripts/systems/rubyResurrection.js

## Ruby Resurrection

Historial máximo: 3 enemigos.

Duración de invocaciones: 600 ticks.
Intervalo visual: 10 ticks.

Conversión actual:
- minecraft:zombie -> orespawn:ruby_zombie
- minecraft:creeper -> orespawn:ruby_creeper

Las invocaciones reciben:
orespawn:ruby_summon

## Objetos Ruby revisados

| Objeto | Daño | Durabilidad |
|---|---:|---:|
| Ruby Sword | 9 | 800 |
| Ruby Axe | 8 | 800 |
| Ruby Pickaxe | 6 | 800 |
| Ruby Shovel | 6 | 250 |
| Ruby Hoe | 6 | 250 |

La Ruby Sword es el objeto identificado con el componente personalizado
de habilidades.

## Arquitectura futura

Separar:
- Configuración de habilidades.
- Implementación de cada habilidad.
- Registro del componente.
- Definición del objeto.

No duplicar código de habilidades dentro de cada arma.
