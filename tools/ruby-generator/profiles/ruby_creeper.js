"use strict";

// Perfil generado automáticamente desde las diferencias vanilla/Ruby.
// Entidad vanilla: minecraft:creeper
// Entidad Ruby: orespawn:ruby_creeper
// No modificar las entidades originales.

module.exports = {
    "id": "ruby_creeper",
    "name": "Ruby Creeper",
    "source": {
        "behaviorEntity": "creeper.json",
        "clientEntity": "creeper.entity.json"
    },
    "identifier": "orespawn:ruby_creeper_generated",
    "patches": [
        {
            "op": "delete",
            "path": [
                "minecraft:entity",
                "components",
                "minecraft:behavior.hurt_by_target"
            ]
        },
        {
            "op": "set",
            "path": [
                "minecraft:entity",
                "components",
                "minecraft:behavior.nearest_attackable_target",
                "entity_types"
            ],
            "value": [
                {
                    "filters": {
                        "AND": [
                            {
                                "test": "is_family",
                                "subject": 1,
                                "operator": 0,
                                "value": "monster"
                            },
                            {
                                "test": "is_family",
                                "subject": 1,
                                "operator": 1,
                                "value": "player"
                            },
                            {
                                "test": "is_family",
                                "subject": 1,
                                "operator": 1,
                                "value": "orespawn_ruby_ally"
                            },
                            {
                                "test": "is_family",
                                "subject": 1,
                                "operator": 1,
                                "value": "orespawn_boss"
                            }
                        ]
                    }
                }
            ]
        },
        {
            "op": "set",
            "path": [
                "minecraft:entity",
                "components",
                "minecraft:type_family",
                "family"
            ],
            "value": [
                "creeper",
                "monster",
                "mob",
                "orespawn_ruby_ally"
            ]
        }
    ]
};
