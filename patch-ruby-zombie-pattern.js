
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();
const DIR = path.join(ROOT, "Orespawn_BP", "entities");

const { parseJsonc } = require(
    path.join(
        ROOT,
        "tools",
        "ruby-generator",
        "engine",
        "jsoncReader.js"
    )
);

function assert(condition, message) {
    if (!condition) throw new Error(message);
}

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function load(id) {
    const file = path.join(DIR, `${id}.json`);
    const source = fs.readFileSync(file, "utf8");
    const document = parseJsonc(source, file);
    const entity = document["minecraft:entity"];

    assert(entity, `${id}: entidad inválida.`);

    return { id, file, document, entity };
}

function getComponent(object, name, description) {
    const value = object?.[name];
    assert(value, `Falta ${description}: ${name}`);
    return value;
}

function patchBee(data) {
    const { entity } = data;
    const groups = entity.component_groups;

    const adult = getComponent(groups, "bee_adult", "grupo adulto");
    const angry = getComponent(groups, "angry_bee", "grupo de ataque");
    const targeting = getComponent(
        groups,
        "take_nearest_target",
        "grupo selector"
    );

    const selector = getComponent(
        targeting,
        "minecraft:behavior.nearest_attackable_target",
        "selector de enemigos"
    );

    const melee = getComponent(
        angry,
        "minecraft:behavior.melee_box_attack",
        "ataque original"
    );

    // Comprobar que los filtros de la primera fase siguen presentes.
    const selectorText = JSON.stringify(selector);

    assert(
        selectorText.includes("orespawn_ruby_ally"),
        "Bee: el selector no protege a los aliados Ruby."
    );

    assert(
        selectorText.includes("player"),
        "Bee: el selector no excluye jugadores."
    );

    // Patrón Ruby Zombie adaptado al grupo adulto.
    adult["minecraft:behavior.nearest_attackable_target"] =
        clone(selector);

    adult["minecraft:behavior.melee_box_attack"] =
        clone(melee);

    // El ataque queda activo en bee_adult, no duplicado en angry_bee.
    delete angry["minecraft:behavior.melee_box_attack"];

    // Comprobaciones.
    assert(
        adult["minecraft:behavior.nearest_attackable_target"],
        "Bee: no se activó el selector adulto."
    );

    assert(
        adult["minecraft:behavior.melee_box_attack"],
        "Bee: no se activó el ataque adulto."
    );

    assert(
        !groups.bee_baby["minecraft:behavior.nearest_attackable_target"],
        "Bee: se modificó el selector del bebé."
    );

    assert(
        !groups.bee_baby["minecraft:behavior.melee_box_attack"],
        "Bee: se modificó el ataque del bebé."
    );

    return {
        selectorInAdult: true,
        meleeInAdult: true,
        babyUntouched: true,
        rubyFiltersPreserved: true
    };
}

function patchEnderman(data) {
    const { entity } = data;
    const components = entity.components;
    const groups = entity.component_groups;

    const angry = getComponent(
        groups,
        "minecraft:enderman_angry",
        "grupo enfadado"
    );

    const selector = getComponent(
        components,
        "minecraft:behavior.nearest_attackable_target",
        "selector raíz"
    );

    const melee = getComponent(
        angry,
        "minecraft:behavior.melee_box_attack",
        "ataque original"
    );

    const selectorText = JSON.stringify(selector);

    assert(
        selectorText.includes("orespawn_ruby_ally"),
        "Enderman: el selector no protege aliados Ruby."
    );

    assert(
        selectorText.includes("player"),
        "Enderman: el selector no excluye jugadores."
    );

    // Patrón Ruby Zombie: selector y ataque activos en components.
    components["minecraft:behavior.melee_box_attack"] =
        clone(melee);

    // Evitamos duplicar el ataque en el grupo enfadado.
    delete angry["minecraft:behavior.melee_box_attack"];

    // No seleccionar jugadores por contacto visual.
    delete components["minecraft:looked_at"];

    assert(
        components["minecraft:behavior.nearest_attackable_target"],
        "Enderman: falta el selector."
    );

    assert(
        components["minecraft:behavior.melee_box_attack"],
        "Enderman: falta el ataque raíz."
    );

    assert(
        !components["minecraft:looked_at"],
        "Enderman: sigue activo looked_at."
    );

    return {
        selectorInRoot: true,
        meleeInRoot: true,
        playerLookTargetRemoved: true,
        rubyFiltersPreserved: true
    };
}

function main() {
    assert(fs.existsSync(DIR), "Ejecuta desde la raíz del proyecto.");

    // Preparar los dos archivos antes de escribir.
    const bee = load("ruby_bee");
    const enderman = load("ruby_enderman");

    const results = [
        { ...bee, checks: patchBee(bee) },
        { ...enderman, checks: patchEnderman(enderman) }
    ];

    // Validar y preparar temporales.
    for (const item of results) {
        const backup = item.file + ".pre-zombie-pattern.bak";
        const temp = item.file + ".zombie-pattern.tmp";

        if (!fs.existsSync(backup)) {
            fs.copyFileSync(item.file, backup);
        }

        fs.writeFileSync(
            temp,
            JSON.stringify(item.document, null, 2) + "\n",
            "utf8"
        );

        parseJsonc(fs.readFileSync(temp, "utf8"), temp);

        item.temp = temp;
        item.backup = backup;
    }

    // Aplicar después de validar ambos.
    for (const item of results) {
        fs.copyFileSync(item.temp, item.file);
        fs.unlinkSync(item.temp);
    }

    console.log("\n===== RUBY ZOMBIE PATTERN =====");

    for (const item of results) {
        console.log("\n" + item.id);
        console.log(JSON.stringify(item.checks, null, 2));
        console.log("Backup:", item.backup);
    }

    console.log("\nPatrón Ruby Zombie aplicado.");
    console.log("Ruby Zombie, Creeper y Warden no fueron modificados.");
}

try {
    main();
} catch (error) {
    console.error("\nERROR:", error.stack || error.message);
    process.exitCode = 1;
}
