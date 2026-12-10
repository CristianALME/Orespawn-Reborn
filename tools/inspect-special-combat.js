
"use strict";

const path = require("path");
const { readJsonc } = require("./ruby-generator/engine/jsoncReader");
const SOURCES = require("./ruby-generator/config/sources");

const root = path.resolve(__dirname, "..");
const vanilla = SOURCES.vanilla.root;

const mobs = ["warden", "wither"];

const interesting = [
    "minecraft:behavior.nearest_attackable_target",
    "minecraft:behavior.nearest_prioritized_attackable_target",
    "minecraft:behavior.hurt_by_target",
    "minecraft:behavior.melee_attack",
    "minecraft:behavior.melee_box_attack",
    "minecraft:behavior.sonic_boom",
    "minecraft:behavior.ranged_attack",
    "minecraft:behavior.delayed_attack",
    "minecraft:behavior.charge_attack",
    "minecraft:behavior.wither_target_highest_damage",
    "minecraft:behavior.wither_random_attack_pos"
];

function inspect(label, file) {
    const doc = readJsonc(file);
    const entity = doc["minecraft:entity"];

    console.log(`\n========== ${label} ==========`);

    const components = entity.components || {};

    console.log("\nCOMPONENTES:");
    for (const [key, value] of Object.entries(components)) {
        if (
            key.includes("behavior.") ||
            key.includes("attack") ||
            key.includes("anger_level")
        ) {
            console.log(
                `${key} | priority: ${value?.priority ?? "sin prioridad"}`
            );
        }
    }

    console.log("\nCOMPONENTES ESPECIALES:");
    for (const key of interesting) {
        if (components[key] !== undefined) {
            console.log(`\n${key}`);
            console.log(JSON.stringify(components[key], null, 2));
        }
    }

    console.log("\nGRUPOS:");
    console.log(JSON.stringify(
        Object.keys(entity.component_groups || {}),
        null,
        2
    ));

    console.log("\nEVENTOS:");
    console.log(JSON.stringify(
        Object.keys(entity.events || {}),
        null,
        2
    ));
}

for (const mob of mobs) {
    inspect(
        `RUBY ${mob.toUpperCase()}`,
        path.join(root, "Orespawn_BP", "entities", `ruby_${mob}.json`)
    );

    inspect(
        `VANILLA ${mob.toUpperCase()}`,
        path.join(vanilla, "behavior_pack", "entities", `${mob}.json`)
    );
}
