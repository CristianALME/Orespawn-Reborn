"use strict";

// Perfil generado automáticamente desde las diferencias vanilla/Ruby.
// No modificar las entidades originales.

module.exports = {
    "id": "ruby_zombie",
    "name": "Ruby Zombie",
    "source": {
        "behaviorEntity": "zombie.json",
        "clientEntity": "zombie.entity.json"
    },
    "identifier": "orespawn:ruby_zombie_generated",
    "patches": [
        {
            "op": "set",
            "path": [
                "minecraft:entity",
                "components",
                "minecraft:behavior.hurt_by_target",
                "entity_types"
            ],
            "value": [
                {
                    "filters": {
                        "all_of": [
                            {
                                "any_of": [
                                    {
                                        "subject": "other",
                                        "value": "zombie",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "skeleton",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "creeper",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "spider",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "cavespider",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "silverfish",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "endermite",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "illager",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "blaze",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "ghast",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "guardian",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "magmacube",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "slime",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "phantom",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "vex",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "warden",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "breeze",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "hoglin",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "zoglin",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "ravager",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "shulker",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "witch",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "parched",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "zombie_nautilus",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "creaking",
                                        "test": "is_family"
                                    }
                                ]
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "player",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "orespawn_ruby_ally",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "orespawn_boss",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "boss",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "enderman",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "piglin",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "zombie_pigman",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "irongolem",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "snowgolem",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "villager",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "wandering_trader",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "wolf",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "bee",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "polar_bear",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "dolphin",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "goat",
                                "test": "is_family"
                            }
                        ]
                    }
                }
            ]
        },
        {
            "op": "delete",
            "path": [
                "minecraft:entity",
                "components",
                "minecraft:behavior.nearest_attackable_target",
                "must_see_forget_duration"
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
                        "all_of": [
                            {
                                "any_of": [
                                    {
                                        "subject": "other",
                                        "value": "zombie",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "skeleton",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "creeper",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "spider",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "cavespider",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "silverfish",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "endermite",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "illager",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "blaze",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "ghast",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "guardian",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "magmacube",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "slime",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "phantom",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "vex",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "warden",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "breeze",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "hoglin",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "zoglin",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "ravager",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "shulker",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "witch",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "parched",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "zombie_nautilus",
                                        "test": "is_family"
                                    },
                                    {
                                        "subject": "other",
                                        "value": "creaking",
                                        "test": "is_family"
                                    }
                                ]
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "player",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "orespawn_ruby_ally",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "orespawn_boss",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "boss",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "enderman",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "piglin",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "zombie_pigman",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "irongolem",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "snowgolem",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "villager",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "wandering_trader",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "wolf",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "bee",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "polar_bear",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "dolphin",
                                "test": "is_family"
                            },
                            {
                                "subject": "other",
                                "operator": "!=",
                                "value": "goat",
                                "test": "is_family"
                            }
                        ]
                    },
                    "max_dist": 35
                }
            ]
        },
        {
            "op": "set",
            "path": [
                "minecraft:entity",
                "components",
                "minecraft:environment_sensor",
                "triggers"
            ],
            "value": [
                {
                    "event": "minecraft:on_start_riding_zombie_horse",
                    "filters": {
                        "all_of": [
                            {
                                "test": "is_vehicle_family",
                                "value": "zombiehorse"
                            },
                            {
                                "domain": "minecraft:is_riding_zombie_horse",
                                "test": "bool_property",
                                "value": false
                            }
                        ]
                    }
                },
                {
                    "event": "minecraft:on_stop_riding_zombie_horse",
                    "filters": {
                        "all_of": [
                            {
                                "operator": "not",
                                "test": "is_vehicle_family",
                                "value": "zombiehorse"
                            },
                            {
                                "domain": "minecraft:is_riding_zombie_horse",
                                "test": "bool_property"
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
                "zombie",
                "undead",
                "monster",
                "mob",
                "orespawn_ruby_ally"
            ]
        },
        {
            "op": "set",
            "path": [
                "minecraft:entity",
                "component_groups",
                "minecraft:zombie_baby",
                "minecraft:type_family",
                "family"
            ],
            "value": [
                "baby_undead",
                "zombie",
                "undead",
                "monster",
                "mob",
                "orespawn_ruby_ally"
            ]
        },
        {
            "op": "set",
            "path": [
                "minecraft:entity",
                "component_groups",
                "minecraft:zombie_rider",
                "minecraft:type_family",
                "family"
            ],
            "value": [
                "zombie_rider",
                "zombie",
                "undead",
                "monster",
                "mob",
                "orespawn_ruby_ally"
            ]
        },
        {
            "op": "set",
            "path": [
                "minecraft:entity",
                "component_groups",
                "minecraft:look_to_start_transformations",
                "minecraft:environment_sensor",
                "triggers"
            ],
            "value": [
                {
                    "event": "minecraft:on_start_riding_zombie_horse",
                    "filters": {
                        "all_of": [
                            {
                                "test": "is_vehicle_family",
                                "value": "zombiehorse"
                            },
                            {
                                "domain": "minecraft:is_riding_zombie_horse",
                                "test": "bool_property",
                                "value": false
                            }
                        ]
                    }
                },
                {
                    "event": "minecraft:on_stop_riding_zombie_horse",
                    "filters": {
                        "all_of": [
                            {
                                "operator": "not",
                                "test": "is_vehicle_family",
                                "value": "zombiehorse"
                            },
                            {
                                "domain": "minecraft:is_riding_zombie_horse",
                                "test": "bool_property"
                            }
                        ]
                    }
                }
            ]
        },
        {
            "op": "delete",
            "path": [
                "minecraft:entity",
                "component_groups",
                "minecraft:start_drowned_transformation"
            ]
        },
        {
            "op": "delete",
            "path": [
                "minecraft:entity",
                "component_groups",
                "minecraft:convert_to_drowned"
            ]
        },
        {
            "op": "delete",
            "path": [
                "minecraft:entity",
                "component_groups",
                "minecraft:convert_to_baby_drowned"
            ]
        },
        {
            "op": "delete",
            "path": [
                "minecraft:entity",
                "events",
                "minecraft:start_transforming_into_drowned"
            ]
        },
        {
            "op": "delete",
            "path": [
                "minecraft:entity",
                "events",
                "minecraft:stop_transforming"
            ]
        },
        {
            "op": "delete",
            "path": [
                "minecraft:entity",
                "events",
                "minecraft:convert_to_drowned"
            ]
        }
    ]
};
