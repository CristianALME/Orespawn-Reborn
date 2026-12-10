
"use strict";

const path = require("node:path");
const fs = require("node:fs");
const { readJsonc } = require("./engine/jsoncReader");

const ROOT = path.resolve(__dirname, "../..");
const ENTITY_DIR = path.join(ROOT, "Orespawn_BP", "entities");

const MOBS = [
    "bee", "blaze", "breeze", "cave_spider", "creaking",
    "elder_guardian", "enderman", "endermite", "evocation_illager",
    "ghast", "guardian", "hoglin", "magma_cube", "nautilus",
    "phantom", "piglin", "piglin_brute", "pillager", "ravager",
    "shulker", "silverfish", "skeleton", "slime", "spider",
    "vex", "vindicator", "warden", "witch", "wolf"
];

const REFERENCES = ["zombie", "creeper"];

function inspect(name) {
    const file = path.join(ENTITY_DIR, `ruby_${name}.json`);

    if (!fs.existsSync(file)) {
        console.log(`\n[NO ENCONTRADO] ruby_${name}`);
        return;
    }

    const doc = readJsonc(file);
    const entity = doc["minecraft:entity"];
    const components = entity.components || {};

    console.log(`\n========== RUBY ${name.toUpperCase()} ==========`);

    console.log("Familias:",
        JSON.stringify(components["minecraft:type_family"]?.family || [])
    );

    for (const key of [
        "minecraft:behavior.nearest_attackable_target",
        "minecraft:behavior.hurt_by_target"
    ]) {
        console.log(`\n${key}:`);
        console.log(JSON.stringify(components[key] || null, null, 2));
    }

    console.log("\nComponentes de ataque:");
    for (const key of Object.keys(components)) {
        if (
            key.includes("attack") ||
            key.includes("shooter") ||
            key.includes("projectile") ||
            key.includes("melee")
        ) {
            console.log(key);
        }
    }
}

console.log("===== REFERENCIAS FUNCIONALES =====");
for (const name of REFERENCES) inspect(name);

console.log("\n===== CRIATURAS RUBY =====");
for (const name of MOBS) inspect(name);
