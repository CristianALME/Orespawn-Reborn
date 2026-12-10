
"use strict";

const path = require("node:path");
const fs = require("node:fs");
const { readJsonc } = require("./engine/jsoncReader");

const ROOT = path.resolve(__dirname, "../..");
const DIR = path.join(ROOT, "Orespawn_BP", "entities");

const MOBS = [
    "bee", "blaze", "breeze", "cave_spider", "creaking",
    "elder_guardian", "enderman", "endermite", "evocation_illager",
    "ghast", "guardian", "hoglin", "magma_cube", "nautilus",
    "phantom", "piglin", "piglin_brute", "pillager", "ravager",
    "shulker", "silverfish", "skeleton", "slime", "spider",
    "vex", "vindicator", "warden", "witch", "wolf"
];

const TARGET_COMPONENTS = [
    "minecraft:behavior.nearest_attackable_target",
    "minecraft:behavior.nearest_prioritized_attackable_target",
    "minecraft:behavior.hurt_by_target"
];

function inspectTree(label, object) {
    if (!object || typeof object !== "object") return;

    for (const [key, value] of Object.entries(object)) {
        if (TARGET_COMPONENTS.includes(key)) {
            console.log(`\n  ${label} -> ${key}`);
            console.log(JSON.stringify(value, null, 2));
        }
    }
}

for (const mob of MOBS) {
    const file = path.join(DIR, `ruby_${mob}.json`);

    if (!fs.existsSync(file)) {
        console.log(`\n[NO ENCONTRADO] ${mob}`);
        continue;
    }

    const doc = readJsonc(file);
    const entity = doc["minecraft:entity"];

    console.log(`\n========== ${mob.toUpperCase()} ==========`);

    inspectTree("components", entity.components);

    for (const [group, data] of Object.entries(entity.component_groups || {})) {
        inspectTree(`component_groups.${group}`, data);
    }

    for (const [event, data] of Object.entries(entity.events || {})) {
        inspectTree(`events.${event}`, data);
    }
}
