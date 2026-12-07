
"use strict";

module.exports = {
    id: "ruby_creeper",
    name: "Ruby Creeper",

    source: {
        behaviorEntity: "creeper.json",
        clientEntity: "creeper.entity.json"
    },

    identifier: "orespawn:ruby_creeper_generated",

    patches: [
        {
            op: "appendUnique",
            path: [
                "minecraft:entity",
                "components",
                "minecraft:type_family",
                "family"
            ],
            value: "orespawn_ruby_ally"
        }
    ]
};
