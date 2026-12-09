
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const BP = path.join(ROOT, "Orespawn_BP", "entities");

const FILES = {
    warden: path.join(BP, "ruby_warden.json"),
    wither: path.join(BP, "ruby_wither.json")
};

const STAMP = new Date().toISOString().replace(/[:.]/g, "-");
const BACKUP = path.join(
    ROOT,
    "tools",
    "ruby-generator",
    "backups",
    `simple-combat-${STAMP}`
);

function readEntity(file) {
    if (!fs.existsSync(file)) {
        throw new Error(`No existe el archivo: ${file}`);
    }

    return JSON.parse(fs.readFileSync(file, "utf8"));
}

function getComponents(document, name) {
    const components = document?.["minecraft:entity"]?.components;

    if (!components || typeof components !== "object") {
        throw new Error(`${name}: no se encontró minecraft:entity.components`);
    }

    return components;
}

function addRubyAllyFamily(components, name) {
    const family = components["minecraft:type_family"]?.family;

    if (!Array.isArray(family)) {
        throw new Error(`${name}: no se encontró type_family.family`);
    }

    if (!family.includes("orespawn_ruby_ally")) {
        family.push("orespawn_ruby_ally");
    }
}

function validateCombatFilter(selector, name) {
    if (!selector || !Array.isArray(selector.entity_types)) {
        throw new Error(`${name}: selector sin entity_types válido`);
    }

    const serialized = JSON.stringify(selector.entity_types);

    for (const required of [
        "orespawn_ruby_ally",
        "player",
        "monster"
    ]) {
        if (!serialized.includes(required)) {
            throw new Error(
                `${name}: el filtro no contiene la exclusión o familia esperada: ${required}`
            );
        }
    }
}

function prepareWarden(document) {
    const components = getComponents(document, "Ruby Warden");

    // El Warden ya no utilizará su sistema original de ira y vibraciones.
    delete components["minecraft:anger_level"];
    delete components["minecraft:vibration_listener"];

    // Elimina el efecto Darkness que afectaba al jugador.
    delete components["minecraft:mob_effect"];

    // Conservamos el selector automático de enemigos.
    const selector =
        components["minecraft:behavior.nearest_attackable_target"];

    if (!selector) {
        throw new Error(
            "Ruby Warden no tiene nearest_attackable_target. No se modificará."
        );
    }

    validateCombatFilter(selector, "Ruby Warden");

    // Estos ataques deben permanecer intactos.
    for (const component of [
        "minecraft:behavior.sonic_boom",
        "minecraft:behavior.melee_box_attack"
    ]) {
        if (!components[component]) {
            throw new Error(`Ruby Warden no tiene ${component}`);
        }
    }

    addRubyAllyFamily(components, "Ruby Warden");

    return {
        removed: [
            "minecraft:anger_level",
            "minecraft:vibration_listener",
            "minecraft:mob_effect"
        ],
        preserved: [
            "minecraft:behavior.nearest_attackable_target",
            "minecraft:behavior.sonic_boom",
            "minecraft:behavior.melee_box_attack",
            "minecraft:behavior.roar"
        ]
    };
}

function prepareWither(document) {
    const components = getComponents(document, "Ruby Wither");

    const selector =
        components["minecraft:behavior.nearest_attackable_target"];

    if (!selector || !Array.isArray(selector.entity_types)) {
        throw new Error(
            "Ruby Wither no tiene un selector automático válido."
        );
    }

    validateCombatFilter(selector, "Ruby Wither");

    // Recupera el alcance original de selección del Wither.
    for (const entityType of selector.entity_types) {
        entityType.max_dist = 70;
    }

    // No queremos que el Wither elija objetivos por daño recibido.
    delete components["minecraft:behavior.wither_target_highest_damage"];

    // Elimina la interfaz y el oscurecimiento propios del componente boss.
    delete components["minecraft:boss"];

    // El disparo especial del Wither debe seguir presente.
    if (!components["minecraft:behavior.wither_random_attack_pos_goal"]) {
        throw new Error(
            "Ruby Wither no tiene wither_random_attack_pos_goal. No se modificará."
        );
    }

    // Conservamos la selección de enemigos cuando recibe daño.
    if (components["minecraft:behavior.hurt_by_target"]) {
        validateCombatFilter(
            components["minecraft:behavior.hurt_by_target"],
            "Ruby Wither hurt_by_target"
        );
    }

    addRubyAllyFamily(components, "Ruby Wither");

    return {
        removed: [
            "minecraft:behavior.wither_target_highest_damage",
            "minecraft:boss"
        ],
        preserved: [
            "minecraft:behavior.nearest_attackable_target",
            "minecraft:behavior.hurt_by_target",
            "minecraft:behavior.wither_random_attack_pos_goal"
        ],
        targetRange: 70
    };
}

function writeAtomically(file, document) {
    const temporary = `${file}.ruby-tmp`;
    const content = JSON.stringify(document, null, 2) + "\n";

    JSON.parse(content);
    fs.writeFileSync(temporary, content, "utf8");
    fs.renameSync(temporary, file);
}

function main() {
    console.log("=== COMBATE AUTOMÁTICO RUBY ===");

    const warden = readEntity(FILES.warden);
    const wither = readEntity(FILES.wither);

    const wardenResult = prepareWarden(warden);
    const witherResult = prepareWither(wither);

    // Crear copias antes de modificar los originales.
    fs.mkdirSync(BACKUP, { recursive: true });

    fs.copyFileSync(
        FILES.warden,
        path.join(BACKUP, "ruby_warden.json")
    );

    fs.copyFileSync(
        FILES.wither,
        path.join(BACKUP, "ruby_wither.json")
    );

    try {
        writeAtomically(FILES.warden, warden);
        writeAtomically(FILES.wither, wither);
    } catch (error) {
        // Si algo falla durante la escritura, restaurar ambos originales.
        fs.copyFileSync(
            path.join(BACKUP, "ruby_warden.json"),
            FILES.warden
        );

        fs.copyFileSync(
            path.join(BACKUP, "ruby_wither.json"),
            FILES.wither
        );

        throw error;
    }

    console.log("[INSTALADO] Ruby Warden");
    console.log("  Eliminados:", wardenResult.removed.join(", "));
    console.log("  Conservados:", wardenResult.preserved.join(", "));

    console.log("[INSTALADO] Ruby Wither");
    console.log("  Eliminados:", witherResult.removed.join(", "));
    console.log("  Alcance de objetivos:", witherResult.targetRange);
    console.log("  Conservados:", witherResult.preserved.join(", "));

    console.log("\n=== ADAPTACIÓN COMPLETADA ===");
    console.log("Ruby Zombie: intacto");
    console.log("Ruby Creeper: intacto");
    console.log("Copias de seguridad:", BACKUP);
}

main();
