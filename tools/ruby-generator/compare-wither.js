
"use strict";

const fs = require("fs");
const path = require("path");

const SOURCES = require("./config/sources");
const { readJsonc } = require("./engine/jsoncReader");

const ROOT = SOURCES.project.root;

const VANILLA_FILE = path.resolve(
    SOURCES.vanilla.root,
    SOURCES.vanilla.behaviorPack,
    "entities",
    "wither.json"
);

const RUBY_FILE = path.join(
    ROOT,
    "Orespawn_BP",
    "entities",
    "ruby_wither.json"
);

const IGNORED = new Set([
    "minecraft:type_family",
    "minecraft:behavior.nearest_attackable_target",
    "minecraft:behavior.hurt_by_target"
]);

function normalize(value) {
    if (Array.isArray(value)) {
        return value.map(normalize);
    }

    if (value && typeof value === "object") {
        return Object.fromEntries(
            Object.keys(value)
                .sort()
                .map(key => [key, normalize(value[key])])
        );
    }

    return value;
}

function equal(a, b) {
    return JSON.stringify(normalize(a)) ===
        JSON.stringify(normalize(b));
}

function compareSection(name, vanilla, ruby) {
    const vanillaKeys = Object.keys(vanilla || {});
    const rubyKeys = Object.keys(ruby || {});
    const keys = [...new Set([...vanillaKeys, ...rubyKeys])].sort();

    console.log(`\n========== ${name} ==========`);

    let differences = 0;

    for (const key of keys) {
        const inVanilla = Object.prototype.hasOwnProperty.call(
            vanilla || {}, key
        );

        const inRuby = Object.prototype.hasOwnProperty.call(
            ruby || {}, key
        );

        if (!inVanilla) {
            differences++;
            console.log(`\n[AGREGADO EN RUBY] ${key}`);
            console.log(JSON.stringify(ruby[key], null, 2));
            continue;
        }

        if (!inRuby) {
            differences++;
            console.log(`\n[FALTA EN RUBY] ${key}`);
            continue;
        }

        if (!equal(vanilla[key], ruby[key])) {
            differences++;

            console.log(`\n[MODIFICADO] ${key}`);

            if (name === "COMPONENTES" && IGNORED.has(key)) {
                console.log("[CAMBIO INTENCIONAL: selector o familia Ruby]");
                continue;
            }

            console.log("--- VANILLA ---");
            console.log(JSON.stringify(vanilla[key], null, 2));

            console.log("--- RUBY ---");
            console.log(JSON.stringify(ruby[key], null, 2));
        }
    }

    if (differences === 0) {
        console.log("[OK] Sin diferencias.");
    }

    return differences;
}

function main() {
    if (!fs.existsSync(VANILLA_FILE)) {
        throw new Error(`No existe el Wither vanilla: ${VANILLA_FILE}`);
    }

    if (!fs.existsSync(RUBY_FILE)) {
        throw new Error(`No existe Ruby Wither: ${RUBY_FILE}`);
    }

    const vanilla = readJsonc(VANILLA_FILE)["minecraft:entity"];
    const ruby = readJsonc(RUBY_FILE)["minecraft:entity"];

    if (!vanilla || !ruby) {
        throw new Error("No se pudo leer la definición de alguna entidad.");
    }

    console.log("COMPARACIÓN COMPLETA: WITHER VANILLA VS RUBY WITHER");

    let total = 0;

    total += compareSection(
        "COMPONENTES",
        vanilla.components,
        ruby.components
    );

    total += compareSection(
        "GRUPOS DE COMPONENTES",
        vanilla.component_groups,
        ruby.component_groups
    );

    total += compareSection(
        "EVENTOS",
        vanilla.events,
        ruby.events
    );

    console.log("\n========== RESUMEN ==========");
    console.log(`Diferencias encontradas: ${total}`);
    console.log("Los selectores y la familia Ruby se identifican como cambios intencionales.");
}

try {
    main();
} catch (error) {
    console.error("[ERROR]", error.message);
    process.exitCode = 1;
}
