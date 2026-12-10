"use strict";

/**
 * ORESPAWN REBORN
 * RUBY SKELETON
 *
 * Base: Skeleton vanilla de Minecraft Bedrock.
 * Conserva sus estadísticas y comportamientos originales.
 */

module.exports = {
    id: "ruby_skeleton",
    name: "Ruby Skeleton",

    source: {
        behaviorEntity: "skeleton.json",
        clientEntity: "skeleton.entity.json"
    },

    identifier: "orespawn:ruby_skeleton_generated",

    patches: [
        {
            op: "set",
            path: [
                "minecraft:entity",
                "components",
                "minecraft:type_family",
                "family"
            ],
            value: [
                "skeleton",
                "undead",
                "monster",
                "mob",
                "orespawn_ruby_ally"
            ]
        }
    ]
};
