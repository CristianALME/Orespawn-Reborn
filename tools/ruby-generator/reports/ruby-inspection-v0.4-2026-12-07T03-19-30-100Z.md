# Orespawn Reborn - Ruby Mob Inspection v0.4

Fecha: 2026-12-07T03:19:30.075Z

Versión Samples: 1.26.60.5

## Fuentes

- Orespawn BP: `C:\Users\Crist\Documents\MinecraftProjects\OrespawnReborn\Orespawn_BP`
- Orespawn RP: `C:\Users\Crist\Documents\MinecraftProjects\OrespawnReborn\Orespawn_RP`
- Art_Source: `C:\Users\Crist\Documents\MinecraftProjects\OrespawnReborn\Art_Source`
- Vanilla BP: `C:\Users\Crist\Downloads\bedrock-samples-v1.26.60.5-full\behavior_pack`
- Vanilla RP: `C:\Users\Crist\Downloads\bedrock-samples-v1.26.60.5-full\resource_pack`

## Resumen

- Entidades inspeccionadas: 2
- Archivos BP Orespawn: 250
- Archivos RP Orespawn: 30
- Archivos BP vanilla: 2901
- Archivos RP vanilla: 4961
- Errores de análisis BP Orespawn: 0
- Errores de análisis RP Orespawn: 0
- Errores de análisis vanilla BP: 0
- Errores de análisis vanilla RP: 0
- Referencias problemáticas RP: 0

## Entidades

## Ruby Zombie

- Identificador: `orespawn:ruby_zombie`
- BP: `Orespawn_BP/entities/ruby_zombie.json`
- RP: `Orespawn_RP/entity/ruby_zombie.entity.json`
- Referencia vanilla BP: `../../../Downloads/bedrock-samples-v1.26.60.5-full/behavior_pack/entities/zombie.json`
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

### Comparación estructural con vanilla oficial

### components

Diferencias: 5

- **MODIFICADO** `minecraft:behavior.hurt_by_target.entity_types`
  - Referencia vanilla: `[{"filters":{"operator":"not","test":"is_family","subject":"other","value":"breeze"}}]`
  - Ruby actual: `[{"filters":{"all_of":[{"any_of":[{"subject":"other","value":"zombie","test":"is_family"},{"subject":"other","value":"skeleton","test":"is_family"},{"subject":"other","value":"creeper","test":"is_family"},{"subject":"other","value":"spider","test":"is_family"},{"subject":"other","value":"cavespider","test":"is_family"},{"subject":"other","value":"s...`
- **MODIFICADO** `minecraft:behavior.nearest_attackable_target.entity_types`
  - Referencia vanilla: `[{"filters":{"any_of":[{"test":"is_family","subject":"other","value":"player"},{"test":"is_family","subject":"other","value":"snowgolem"},{"test":"is_family","subject":"other","value":"irongolem"}]},"max_dist":35},{"filters":{"any_of":[{"test":"is_family","subject":"other","value":"villager"},{"test":"is_family","subject":"other","value":"wandering...`
  - Ruby actual: `[{"filters":{"all_of":[{"any_of":[{"subject":"other","value":"zombie","test":"is_family"},{"subject":"other","value":"skeleton","test":"is_family"},{"subject":"other","value":"creeper","test":"is_family"},{"subject":"other","value":"spider","test":"is_family"},{"subject":"other","value":"cavespider","test":"is_family"},{"subject":"other","value":"s...`
- **ELIMINADO** `minecraft:behavior.nearest_attackable_target.must_see_forget_duration`
  - Referencia vanilla: `17`
- **MODIFICADO** `minecraft:environment_sensor.triggers`
  - Referencia vanilla: `[{"event":"minecraft:start_transforming_into_drowned","filters":{"test":"is_underwater"}},{"event":"minecraft:on_start_riding_zombie_horse","filters":{"all_of":[{"test":"is_vehicle_family","value":"zombiehorse"},{"domain":"minecraft:is_riding_zombie_horse","test":"bool_property","value":false}]}},{"event":"minecraft:on_stop_riding_zombie_horse","fi...`
  - Ruby actual: `[{"event":"minecraft:on_start_riding_zombie_horse","filters":{"all_of":[{"test":"is_vehicle_family","value":"zombiehorse"},{"domain":"minecraft:is_riding_zombie_horse","test":"bool_property","value":false}]}},{"event":"minecraft:on_stop_riding_zombie_horse","filters":{"all_of":[{"operator":"not","test":"is_vehicle_family","value":"zombiehorse"},{"d...`
- **MODIFICADO** `minecraft:type_family.family`
  - Referencia vanilla: `["zombie","undead","monster","mob"]`
  - Ruby actual: `["zombie","undead","monster","mob","orespawn_ruby_ally"]`

### component_groups

Diferencias: 17

- **ELIMINADO** `minecraft:convert_to_baby_drowned.minecraft:is_shaking`
  - Referencia vanilla: `{}`
- **ELIMINADO** `minecraft:convert_to_baby_drowned.minecraft:transformation.delay.value`
  - Referencia vanilla: `15`
- **ELIMINADO** `minecraft:convert_to_baby_drowned.minecraft:transformation.into`
  - Referencia vanilla: `"minecraft:drowned<minecraft:as_baby>"`
- **ELIMINADO** `minecraft:convert_to_baby_drowned.minecraft:transformation.preserve_equipment`
  - Referencia vanilla: `true`
- **ELIMINADO** `minecraft:convert_to_baby_drowned.minecraft:transformation.transformation_sound`
  - Referencia vanilla: `"convert_to_drowned"`
- **ELIMINADO** `minecraft:convert_to_drowned.minecraft:is_shaking`
  - Referencia vanilla: `{}`
- **ELIMINADO** `minecraft:convert_to_drowned.minecraft:transformation.delay.value`
  - Referencia vanilla: `15`
- **ELIMINADO** `minecraft:convert_to_drowned.minecraft:transformation.into`
  - Referencia vanilla: `"minecraft:drowned<minecraft:as_adult>"`
- **ELIMINADO** `minecraft:convert_to_drowned.minecraft:transformation.preserve_equipment`
  - Referencia vanilla: `true`
- **ELIMINADO** `minecraft:convert_to_drowned.minecraft:transformation.transformation_sound`
  - Referencia vanilla: `"convert_to_drowned"`
- **MODIFICADO** `minecraft:look_to_start_transformations.minecraft:environment_sensor.triggers`
  - Referencia vanilla: `[{"event":"minecraft:start_transforming_into_drowned","filters":{"test":"is_underwater"}},{"event":"minecraft:on_start_riding_zombie_horse","filters":{"all_of":[{"test":"is_vehicle_family","value":"zombiehorse"},{"domain":"minecraft:is_riding_zombie_horse","test":"bool_property","value":false}]}},{"event":"minecraft:on_stop_riding_zombie_horse","fi...`
  - Ruby actual: `[{"event":"minecraft:on_start_riding_zombie_horse","filters":{"all_of":[{"test":"is_vehicle_family","value":"zombiehorse"},{"domain":"minecraft:is_riding_zombie_horse","test":"bool_property","value":false}]}},{"event":"minecraft:on_stop_riding_zombie_horse","filters":{"all_of":[{"operator":"not","test":"is_vehicle_family","value":"zombiehorse"},{"d...`
- **ELIMINADO** `minecraft:start_drowned_transformation.minecraft:environment_sensor.triggers`
  - Referencia vanilla: `[{"event":"minecraft:stop_transforming","filters":{"test":"is_underwater","value":false}},{"event":"minecraft:on_start_riding_zombie_horse","filters":{"all_of":[{"test":"is_vehicle_family","value":"zombiehorse"},{"domain":"minecraft:is_riding_zombie_horse","test":"bool_property","value":false}]}},{"event":"minecraft:on_stop_riding_zombie_horse","fi...`
- **ELIMINADO** `minecraft:start_drowned_transformation.minecraft:timer.looping`
  - Referencia vanilla: `false`
- **ELIMINADO** `minecraft:start_drowned_transformation.minecraft:timer.time`
  - Referencia vanilla: `30`
- **ELIMINADO** `minecraft:start_drowned_transformation.minecraft:timer.time_down_event.event`
  - Referencia vanilla: `"minecraft:convert_to_drowned"`
- **MODIFICADO** `minecraft:zombie_baby.minecraft:type_family.family`
  - Referencia vanilla: `["baby_undead","zombie","undead","monster","mob"]`
  - Ruby actual: `["baby_undead","zombie","undead","monster","mob","orespawn_ruby_ally"]`
- **MODIFICADO** `minecraft:zombie_rider.minecraft:type_family.family`
  - Referencia vanilla: `["zombie_rider","zombie","undead","monster","mob"]`
  - Ruby actual: `["zombie_rider","zombie","undead","monster","mob","orespawn_ruby_ally"]`

### events

Diferencias: 5

- **ELIMINADO** `minecraft:convert_to_drowned.sequence`
  - Referencia vanilla: `[{"filters":{"test":"has_component","operator":"!=","value":"minecraft:is_baby"},"add":{"component_groups":["minecraft:convert_to_drowned"]},"remove":{"component_groups":["minecraft:start_drowned_transformation"]}},{"filters":{"test":"has_component","value":"minecraft:is_baby"},"add":{"component_groups":["minecraft:convert_to_baby_drowned"]},"remov...`
- **ELIMINADO** `minecraft:start_transforming_into_drowned.add.component_groups`
  - Referencia vanilla: `["minecraft:start_drowned_transformation"]`
- **ELIMINADO** `minecraft:start_transforming_into_drowned.remove.component_groups`
  - Referencia vanilla: `["minecraft:look_to_start_transformations"]`
- **ELIMINADO** `minecraft:stop_transforming.add.component_groups`
  - Referencia vanilla: `["minecraft:look_to_start_transformations"]`
- **ELIMINADO** `minecraft:stop_transforming.remove.component_groups`
  - Referencia vanilla: `["minecraft:start_drowned_transformation"]`

### Validación RP

- Geometrías: 2
- Texturas: 2
- Animaciones declaradas: 38
- Alias en scripts.animate: 15
- Render controllers: 1

Problemas encontrados: 0

Sin referencias problemáticas detectadas.

## Ruby Creeper

- Identificador: `orespawn:ruby_creeper`
- BP: `Orespawn_BP/entities/ruby_creeper.json`
- RP: `Orespawn_RP/entity/ruby_creeper.entity.json`
- Referencia vanilla BP: `../../../Downloads/bedrock-samples-v1.26.60.5-full/behavior_pack/entities/creeper.json`
- Componentes: 31
- Grupos: 5
- Eventos: 4

### Familias

- Base: ["creeper","monster","mob","orespawn_ruby_ally"]
- Grupos: `{}`

### IA de la entidad

- `minecraft:behavior.avoid_mob_type`
- `minecraft:behavior.float`
- `minecraft:behavior.look_at_player`
- `minecraft:behavior.melee_attack`
- `minecraft:behavior.nearest_attackable_target`
- `minecraft:behavior.random_look_around`
- `minecraft:behavior.random_stroll`
- `minecraft:behavior.swell`

### Comparación estructural con vanilla oficial

### components

Diferencias: 3

- **ELIMINADO** `minecraft:behavior.hurt_by_target.priority`
  - Referencia vanilla: `2`
- **MODIFICADO** `minecraft:behavior.nearest_attackable_target.entity_types`
  - Referencia vanilla: `[{"filters":{"AND":[{"test":"is_family","subject":1,"operator":0,"value":"player"}]}}]`
  - Ruby actual: `[{"filters":{"AND":[{"test":"is_family","subject":1,"operator":0,"value":"monster"},{"test":"is_family","subject":1,"operator":1,"value":"player"},{"test":"is_family","subject":1,"operator":1,"value":"orespawn_ruby_ally"},{"test":"is_family","subject":1,"operator":1,"value":"orespawn_boss"}]}}]`
- **MODIFICADO** `minecraft:type_family.family`
  - Referencia vanilla: `["creeper","monster","mob"]`
  - Ruby actual: `["creeper","monster","mob","orespawn_ruby_ally"]`

### component_groups

Diferencias: 0

Sin diferencias.

### events

Diferencias: 0

Sin diferencias.

### Validación RP

- Geometrías: 2
- Texturas: 2
- Animaciones declaradas: 6
- Alias en scripts.animate: 3
- Render controllers: 2

Problemas encontrados: 0

Sin referencias problemáticas detectadas.

## Errores de análisis

No se detectaron errores de análisis.

## Alcance y limitaciones

- El inspector no modifica archivos del addon ni archivos vanilla.
- Las referencias BP se buscan en los Samples vanilla configurados.
- Los identificadores duplicados en BP o en la referencia vanilla impiden una comparación ambigua.
- La comparación estructural no clasifica todavía las diferencias como permitidas o regresiones.
- La validación RP sigue limitada a las referencias declaradas directamente por la entidad cliente.
- Las texturas se validan por ruta exacta; no se acepta coincidencia aproximada por nombre.
- Art_Source se inventaría por separado y no se utiliza como sustituto de la fuente vanilla oficial.
