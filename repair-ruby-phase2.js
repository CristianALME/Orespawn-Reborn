
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const ROOT = process.cwd();
const ENTITY_DIR = path.join(ROOT, "Orespawn_BP", "entities");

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

function readJson(file) {
    const source = fs.readFileSync(file, "utf8");
    return parseJsonc(source, file);
}

function containsText(value, text) {
    return JSON.stringify(value).includes(text);
}

function prepareBee() {
    const file = path.join(ENTITY_DIR, "ruby_bee.json");
    const referenceFile = file + ".pre-ruby-phase2.bak";

    assert(fs.existsSync(file), "No existe ruby_bee.json.");
    assert(
        fs.existsSync(referenceFile),
        "Falta el backup original de Bee de la fase 2."
    );

    const current = readJson(file);
    const reference = readJson(referenceFile);

    const entity = current["minecraft:entity"];
    const original = reference["minecraft:entity"];

    assert(entity && original, "Estructura de Bee inválida.");

    const groups = entity.component_groups;
    const originalGroups = original.component_groups;

    assert(groups?.bee_adult, "Falta bee_adult.");
    assert(groups?.bee_baby, "Falta bee_baby.");

    const originalSelector =
        originalGroups?.take_nearest_target?.[
            "minecraft:behavior.nearest_attackable_target"
        ];

    assert(originalSelector, "No se encuentra el selector original de Bee.");

    assert(
        containsText(originalSelector, "orespawn_ruby_ally"),
        "El selector original no contiene la protección Ruby."
    );

    assert(
        containsText(originalSelector, "player"),
        "El selector original no contiene exclusión de jugadores."
    );

    // El selector se incorpora directamente al grupo adulto.
    // No se incorpora al grupo bebé.
    groups.bee_adult[
        "minecraft:behavior.nearest_attackable_target"
    ] = clone(originalSelector);

    // Eliminamos los grupos experimentales de la fase 2.
    delete groups.ruby_adult_targeting;
    delete groups.ruby_adult_angry_bee;

    // Recuperamos el grupo de ataque original.
    groups.angry_bee = clone(originalGroups.angry_bee);

    // Recuperamos los eventos originales que conectan
    // adquisición de objetivo, ataque y calma.
    const eventsToRestore = [
        "attacked",
        "calmed_down",
        "minecraft:entity_spawned",
        "minecraft:ageable_grow_up"
    ];

    for (const eventName of eventsToRestore) {
        assert(
            original.events?.[eventName],
            `No existe el evento original de Bee: ${eventName}`
        );

        entity.events[eventName] = clone(
            original.events[eventName]
        );
    }

    assert(
        entity.components["minecraft:on_target_acquired"]?.event === "attacked",
        "Bee: se perdió la conexión on_target_acquired -> attacked."
    );

    assert(
        groups.bee_baby["minecraft:behavior.nearest_attackable_target"] === undefined,
        "Bee: el bebé recibió un selector automático."
    );

    assert(
        groups.bee_adult["minecraft:behavior.nearest_attackable_target"],
        "Bee: no se activó el selector adulto."
    );

    assert(
        entity.events.attacked.sequence[0]
            .add.component_groups.includes("angry_bee"),
        "Bee: el evento attacked no activa angry_bee."
    );

    return {
        file,
        document: current,
        checks: {
            adultSelector: true,
            babySelectorAbsent: true,
            originalAcquisitionEvent: true,
            originalAttackGroup: true,
            originalCalmEvent: true
        }
    };
}

function prepareEnderman() {
    const file = path.join(ENTITY_DIR, "ruby_enderman.json");
    const referenceFile = file + ".pre-ruby-phase2.bak";

    assert(fs.existsSync(file), "No existe ruby_enderman.json.");
    assert(
        fs.existsSync(referenceFile),
        "Falta el backup original de Enderman de la fase 2."
    );

    const current = readJson(file);
    const reference = readJson(referenceFile);

    const entity = current["minecraft:entity"];
    const original = reference["minecraft:entity"];

    assert(entity && original, "Estructura de Enderman inválida.");

    const groups = entity.component_groups;
    const originalGroups = original.component_groups;

    // Verificamos que los selectores de la primera fase siguen presentes.
    assert(
        entity.components["minecraft:behavior.nearest_attackable_target"],
        "Enderman: falta el selector automático."
    );

    assert(
        entity.components["minecraft:behavior.hurt_by_target"],
        "Enderman: falta hurt_by_target."
    );

    assert(
        containsText(
            entity.components["minecraft:behavior.nearest_attackable_target"],
            "orespawn_ruby_ally"
        ),
        "Enderman: falta la protección de aliados Ruby."
    );

    // Recuperamos los dos estados originales.
    groups["minecraft:enderman_calm"] = clone(
        originalGroups["minecraft:enderman_calm"]
    );

    groups["minecraft:enderman_angry"] = clone(
        originalGroups["minecraft:enderman_angry"]
    );

    // Recuperamos el ciclo original de adquisición y combate.
    const eventsToRestore = [
        "minecraft:entity_spawned",
        "minecraft:become_angry",
        "minecraft:on_calm"
    ];

    for (const eventName of eventsToRestore) {
        assert(
            original.events?.[eventName],
            `No existe el evento original: ${eventName}`
        );

        entity.events[eventName] = clone(
            original.events[eventName]
        );
    }

    // El Enderman no debe adquirir jugadores por contacto visual.
    delete entity.components["minecraft:looked_at"];

    assert(
        groups["minecraft:enderman_calm"][
            "minecraft:on_target_acquired"
        ]?.event === "minecraft:become_angry",
        "Enderman: falta la transición calm -> angry."
    );

    assert(
        groups["minecraft:enderman_angry"][
            "minecraft:behavior.melee_box_attack"
        ],
        "Enderman: falta su ataque cuerpo a cuerpo."
    );

    assert(
        groups["minecraft:enderman_angry"]["minecraft:angry"],
        "Enderman: falta el componente original de ira."
    );

    assert(
        entity.events["minecraft:entity_spawned"]
            .add.component_groups.includes("minecraft:enderman_calm"),
        "Enderman: no aparece inicialmente en estado calm."
    );

    assert(
        !entity.components["minecraft:looked_at"],
        "Enderman: sigue presente looked_at."
    );

    return {
        file,
        document: current,
        checks: {
            originalCalmState: true,
            originalTargetAcquisition: true,
            originalAngryState: true,
            originalMeleeAttack: true,
            playerLookTargetRemoved: true,
            rubyFiltersPreserved: true
        }
    };
}

function main() {
    assert(
        fs.existsSync(ENTITY_DIR),
        "Ejecuta el programa desde la raíz de OrespawnReborn."
    );

    // Primero preparamos y validamos ambos archivos.
    const prepared = [
        prepareBee(),
        prepareEnderman()
    ];

    // Creamos backups nuevos, sin tocar los anteriores.
    for (const item of prepared) {
        const backup = item.file + ".pre-ruby-phase2-repair.bak";

        if (!fs.existsSync(backup)) {
            fs.copyFileSync(item.file, backup);
        }

        const temp = item.file + ".repair.tmp";

        fs.writeFileSync(
            temp,
            JSON.stringify(item.document, null, 2) + "\n",
            "utf8"
        );

        parseJsonc(fs.readFileSync(temp, "utf8"), temp);

        item.temp = temp;
        item.backup = backup;
    }

    // Solo escribimos después de validar los dos temporales.
    for (const item of prepared) {
        fs.copyFileSync(item.temp, item.file);
        fs.unlinkSync(item.temp);
    }

    console.log("\n===== RUBY PHASE 2 REPAIR =====");

    for (const item of prepared) {
        console.log("\n" + path.basename(item.file));
        console.log(JSON.stringify(item.checks, null, 2));
        console.log("Backup:", item.backup);
    }

    console.log("\nCorrección aplicada a Bee y Enderman.");
    console.log("No se modificaron otras entidades.");
}

try {
    main();
} catch (error) {
    console.error("\nERROR:", error.stack || error.message);
    process.exitCode = 1;
}
