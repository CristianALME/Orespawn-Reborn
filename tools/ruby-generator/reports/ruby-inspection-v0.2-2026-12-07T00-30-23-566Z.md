# Orespawn Reborn - Ruby Mob Inspection v0.2

Fecha: 2026-12-07T00:30:23.562Z

## Resumen

- Entidades inspeccionadas: 2
- Archivos BP inspeccionados: 4
- Archivos RP inspeccionados: 3
- Errores de análisis BP: 3
- Errores de análisis RP: 2
- Errores de análisis Art_Source: 1
- Referencias problemáticas: 1

## Entidades

## Ruby Zombie

- Identificador: `orespawn:ruby_zombie`
- BP: `Orespawn_BP/entities/ruby_zombie.json`
- RP: No encontrado
- Referencia: `Art_Source/VanillaZombie/behavior_pack/entities/zombie.json`
- Componentes: 33
- Grupos: 10
- Eventos: 8

### Familias

- Base: ["zombie","undead","monster","mob","orespawn_ruby_ally"]
- Grupos: `{"minecraft:zombie_baby":["baby_undead","zombie","undead","monster","mob","orespawn_ruby_ally"],"minecraft:zombie_rider":["zombie_rider","zombie","undead","monster","mob","orespawn_ruby_ally"]}`

### IA de la entidad

- `minecraft:behavior.equip_item`
- `minecraft:behavior.look_at_player`
- `minecraft:behavior.melee_box_attack`
- `minecraft:behavior.nearest_attackable_target`
- `minecraft:behavior.pickup_items`
- `minecraft:behavior.random_look_around`
- `minecraft:behavior.random_stroll`
- `minecraft:behavior.stomp_turtle_egg`
- `minecraft:behavior.hurt_by_target`

### Comparación estructural con referencia

### components

Diferencias: 5

- **MODIFICADO** `minecraft:behavior.hurt_by_target.entity_types`
  - Referencia: `[{"filters":{"operator":"not","test":"is_family","subject":"other","value":"breeze"}}]`
  - Actual: `[{"filters":{"all_of":[{"any_of":[{"subject":"other","value":"zombie","test":"is_family"},{"subject":"other","value":"skeleton","test":"is_family"},{"subject":"other","value":"creeper","test":"is_family"},{"subject":"other","value":"spider","test":"is_family"},{"subject":"other","value":"cavespider","test":"is_family"},{"subject":"other","value":"s...`
- **MODIFICADO** `minecraft:behavior.nearest_attackable_target.entity_types`
  - Referencia: `[{"filters":{"any_of":[{"test":"is_family","subject":"other","value":"player"},{"test":"is_family","subject":"other","value":"snowgolem"},{"test":"is_family","subject":"other","value":"irongolem"}]},"max_dist":35},{"filters":{"any_of":[{"test":"is_family","subject":"other","value":"villager"},{"test":"is_family","subject":"other","value":"wandering...`
  - Actual: `[{"filters":{"all_of":[{"any_of":[{"subject":"other","value":"zombie","test":"is_family"},{"subject":"other","value":"skeleton","test":"is_family"},{"subject":"other","value":"creeper","test":"is_family"},{"subject":"other","value":"spider","test":"is_family"},{"subject":"other","value":"cavespider","test":"is_family"},{"subject":"other","value":"s...`
- **ELIMINADO** `minecraft:behavior.nearest_attackable_target.must_see_forget_duration`
  - Referencia: `17`
- **MODIFICADO** `minecraft:environment_sensor.triggers`
  - Referencia: `[{"event":"minecraft:start_transforming_into_drowned","filters":{"test":"is_underwater"}},{"event":"minecraft:on_start_riding_zombie_horse","filters":{"all_of":[{"test":"is_vehicle_family","value":"zombiehorse"},{"domain":"minecraft:is_riding_zombie_horse","test":"bool_property","value":false}]}},{"event":"minecraft:on_stop_riding_zombie_horse","fi...`
  - Actual: `[{"event":"minecraft:on_start_riding_zombie_horse","filters":{"all_of":[{"test":"is_vehicle_family","value":"zombiehorse"},{"domain":"minecraft:is_riding_zombie_horse","test":"bool_property","value":false}]}},{"event":"minecraft:on_stop_riding_zombie_horse","filters":{"all_of":[{"operator":"not","test":"is_vehicle_family","value":"zombiehorse"},{"d...`
- **MODIFICADO** `minecraft:type_family.family`
  - Referencia: `["zombie","undead","monster","mob"]`
  - Actual: `["zombie","undead","monster","mob","orespawn_ruby_ally"]`

### component_groups

Diferencias: 17

- **ELIMINADO** `minecraft:convert_to_baby_drowned.minecraft:is_shaking`
  - Referencia: `{}`
- **ELIMINADO** `minecraft:convert_to_baby_drowned.minecraft:transformation.delay.value`
  - Referencia: `15`
- **ELIMINADO** `minecraft:convert_to_baby_drowned.minecraft:transformation.into`
  - Referencia: `"minecraft:drowned<minecraft:as_baby>"`
- **ELIMINADO** `minecraft:convert_to_baby_drowned.minecraft:transformation.preserve_equipment`
  - Referencia: `true`
- **ELIMINADO** `minecraft:convert_to_baby_drowned.minecraft:transformation.transformation_sound`
  - Referencia: `"convert_to_drowned"`
- **ELIMINADO** `minecraft:convert_to_drowned.minecraft:is_shaking`
  - Referencia: `{}`
- **ELIMINADO** `minecraft:convert_to_drowned.minecraft:transformation.delay.value`
  - Referencia: `15`
- **ELIMINADO** `minecraft:convert_to_drowned.minecraft:transformation.into`
  - Referencia: `"minecraft:drowned<minecraft:as_adult>"`
- **ELIMINADO** `minecraft:convert_to_drowned.minecraft:transformation.preserve_equipment`
  - Referencia: `true`
- **ELIMINADO** `minecraft:convert_to_drowned.minecraft:transformation.transformation_sound`
  - Referencia: `"convert_to_drowned"`
- **MODIFICADO** `minecraft:look_to_start_transformations.minecraft:environment_sensor.triggers`
  - Referencia: `[{"event":"minecraft:start_transforming_into_drowned","filters":{"test":"is_underwater"}},{"event":"minecraft:on_start_riding_zombie_horse","filters":{"all_of":[{"test":"is_vehicle_family","value":"zombiehorse"},{"domain":"minecraft:is_riding_zombie_horse","test":"bool_property","value":false}]}},{"event":"minecraft:on_stop_riding_zombie_horse","fi...`
  - Actual: `[{"event":"minecraft:on_start_riding_zombie_horse","filters":{"all_of":[{"test":"is_vehicle_family","value":"zombiehorse"},{"domain":"minecraft:is_riding_zombie_horse","test":"bool_property","value":false}]}},{"event":"minecraft:on_stop_riding_zombie_horse","filters":{"all_of":[{"operator":"not","test":"is_vehicle_family","value":"zombiehorse"},{"d...`
- **ELIMINADO** `minecraft:start_drowned_transformation.minecraft:environment_sensor.triggers`
  - Referencia: `[{"event":"minecraft:stop_transforming","filters":{"test":"is_underwater","value":false}},{"event":"minecraft:on_start_riding_zombie_horse","filters":{"all_of":[{"test":"is_vehicle_family","value":"zombiehorse"},{"domain":"minecraft:is_riding_zombie_horse","test":"bool_property","value":false}]}},{"event":"minecraft:on_stop_riding_zombie_horse","fi...`
- **ELIMINADO** `minecraft:start_drowned_transformation.minecraft:timer.looping`
  - Referencia: `false`
- **ELIMINADO** `minecraft:start_drowned_transformation.minecraft:timer.time`
  - Referencia: `30`
- **ELIMINADO** `minecraft:start_drowned_transformation.minecraft:timer.time_down_event.event`
  - Referencia: `"minecraft:convert_to_drowned"`
- **MODIFICADO** `minecraft:zombie_baby.minecraft:type_family.family`
  - Referencia: `["baby_undead","zombie","undead","monster","mob"]`
  - Actual: `["baby_undead","zombie","undead","monster","mob","orespawn_ruby_ally"]`
- **MODIFICADO** `minecraft:zombie_rider.minecraft:type_family.family`
  - Referencia: `["zombie_rider","zombie","undead","monster","mob"]`
  - Actual: `["zombie_rider","zombie","undead","monster","mob","orespawn_ruby_ally"]`

### events

Diferencias: 5

- **ELIMINADO** `minecraft:convert_to_drowned.sequence`
  - Referencia: `[{"filters":{"test":"has_component","operator":"!=","value":"minecraft:is_baby"},"add":{"component_groups":["minecraft:convert_to_drowned"]},"remove":{"component_groups":["minecraft:start_drowned_transformation"]}},{"filters":{"test":"has_component","value":"minecraft:is_baby"},"add":{"component_groups":["minecraft:convert_to_baby_drowned"]},"remov...`
- **ELIMINADO** `minecraft:start_transforming_into_drowned.add.component_groups`
  - Referencia: `["minecraft:start_drowned_transformation"]`
- **ELIMINADO** `minecraft:start_transforming_into_drowned.remove.component_groups`
  - Referencia: `["minecraft:look_to_start_transformations"]`
- **ELIMINADO** `minecraft:stop_transforming.add.component_groups`
  - Referencia: `["minecraft:look_to_start_transformations"]`
- **ELIMINADO** `minecraft:stop_transforming.remove.component_groups`
  - Referencia: `["minecraft:start_drowned_transformation"]`

### Validación RP

No hay datos de entidad cliente para validar.

Problemas encontrados: 1

- ⚠️ No se encontró entidad cliente RP.

## orespawn:ruby_creeper

ERROR: No se encontró la entidad BP: orespawn:ruby_creeper

## Errores de análisis

- `Orespawn_BP/entities/fenixia.json`: Unexpected token '﻿', "﻿{
    "f"... is not valid JSON
- `Orespawn_BP/entities/ruby_creeper.json`: Unexpected token '﻿', "﻿{
    "f"... is not valid JSON
- `Orespawn_BP/entities/ruby_test.json`: Unexpected token '﻿', "﻿{
    "f"... is not valid JSON
- `Orespawn_RP/entity/fenixia.entity.json`: Unexpected token '﻿', "﻿{
    "f"... is not valid JSON
- `Orespawn_RP/entity/ruby_zombie.entity.json`: Unexpected token '﻿', "﻿{
    "f"... is not valid JSON
- `Art_Source/ruby_creeper_ally.json`: Unexpected token '﻿', "﻿{
    "f"... is not valid JSON

## Alcance y limitaciones

- El inspector no modifica archivos del addon.
- El análisis JSONC admite comentarios y comas finales, pero no garantiza compatibilidad completa con JSON5.
- Las comparaciones estructurales dependen de encontrar una referencia con el identificador indicado en Art_Source.
- Las referencias Molang no se consideran render controllers.
- La validación de referencias se limita a las declaraciones de la entidad cliente y a los registros de recursos detectados.
- Una diferencia con la referencia no implica automáticamente un error: puede ser una modificación intencionada.
