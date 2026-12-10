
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

const TARGETS = ["ruby_bee", "ruby_enderman"];

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function assert(condition, message) {
    if (!condition) throw new Error(message);
}

function readEntity(id) {
    const file = path.join(ENTITY_DIR, `${id}.json`);
    const source = fs.readFileSync(file, "utf8");
    const document = parseJsonc(source, file);

    assert(
        document["minecraft:entity"],
        `${id}: falta minecraft:entity`
    );

    return { file, source, document, entity: document["minecraft:entity"] };
}

function addGroup(event, group) {
    event.add ||= {};
    event.add.component_groups ||= [];

    if (!event.add.component_groups.includes(group)) {
        event.add.component_groups.push(group);
    }
}

function patchBee(entity) {
    const groups = entity.component_groups;
    const events = entity.events;

    assert(groups?.bee_adult, "Bee: falta bee_adult.");
    assert(groups?.bee_baby, "Bee: falta bee_baby.");
    assert(groups?.take_nearest_target, "Bee: falta take_nearest_target.");
    assert(groups?.angry_bee, "Bee: falta angry_bee.");
    assert(
        groups.take_nearest_target["minecraft:behavior.nearest_attackable_target"],
        "Bee: falta el selector original."
    );

    assert(
        !groups.ruby_adult_targeting &&
        !groups.ruby_adult_angry_bee,
        "Bee: ya existen grupos de la fase 2. No se repetirá el parche."
    );

    // Selector automático exclusivo de adultos.
    groups.ruby_adult_targeting = {
        "minecraft:behavior.nearest_attackable_target": clone(
            groups.take_nearest_target[
                "minecraft:behavior.nearest_attackable_target"
            ]
        )
    };

    // Ataque adulto original, sin retorno automático a neutral.
    groups.ruby_adult_angry_bee = clone(groups.angry_bee);

    if (groups.ruby_adult_angry_bee["minecraft:angry"]) {
        delete groups.ruby_adult_angry_bee[
            "minecraft:angry"
        ].calm_event;
    }

    // Aparición: la rama adulta recibe el selector.
    const spawn = events["minecraft:entity_spawned"];
    assert(
        Array.isArray(spawn?.sequence),
        "Bee: estructura de aparición inesperada."
    );

    const randomize = spawn.sequence.find(step =>
        Array.isArray(step.randomize)
    );

    assert(randomize, "Bee: no se encontró la selección adulto/bebé.");

    const adultBranch = randomize.randomize.find(branch =>
        branch.add?.component_groups?.includes("bee_adult")
    );

    assert(adultBranch, "Bee: no se encontró la rama adulta.");

    addGroup(adultBranch, "ruby_adult_targeting");

    // Al crecer, el bebé recibe el selector de adulto.
    const grow = events["minecraft:ageable_grow_up"];
    assert(grow, "Bee: falta minecraft:ageable_grow_up.");

    addGroup(grow, "ruby_adult_targeting");

    // La adquisición de objetivo distingue adultos y bebés.
    const attacked = events.attacked;
    assert(
        Array.isArray(attacked?.sequence) &&
        attacked.sequence.length >= 2,
        "Bee: evento attacked inesperado."
    );

    const originalFirstStep = attacked.sequence[0];

    assert(
        originalFirstStep.add?.component_groups?.includes("angry_bee"),
        "Bee: el evento attacked no conserva la estructura esperada."
    );

    const originalRemoval =
        originalFirstStep.remove?.component_groups || [];

    const adultAttack = {
        filters: {
            test: "is_baby",
            subject: "self",
            value: false
        },
        add: {
            component_groups: ["ruby_adult_angry_bee"]
        },
        remove: {
            component_groups: originalRemoval.filter(
                group => group === "take_nearest_target"
            )
        }
    };

    const babyAttack = {
        filters: {
            test: "is_baby",
            subject: "self",
            value: true
        },
        add: {
            component_groups: ["angry_bee"]
        },
        remove: {
            component_groups: originalRemoval.filter(
                group => group === "take_nearest_target"
            )
        }
    };

    attacked.sequence.splice(
        0,
        1,
        adultAttack,
        babyAttack
    );

    return {
        adultSelector: true,
        babySelectorAdded: false,
        originalBabyAttackPreserved: true,
        originalAdultMeleeCopied: true
    };
}

function patchEnderman(entity) {
    const components = entity.components;
    const groups = entity.component_groups;
    const events = entity.events;

    assert(
        components["minecraft:behavior.nearest_attackable_target"],
        "Enderman: falta nearest_attackable_target."
    );

    assert(
        components["minecraft:behavior.hurt_by_target"],
        "Enderman: falta hurt_by_target."
    );

    assert(
        groups["minecraft:enderman_angry"]?.[
            "minecraft:behavior.melee_box_attack"
        ],
        "Enderman: falta el ataque original del grupo enfadado."
    );

    assert(
        components["minecraft:looked_at"],
        "Enderman: no se encontró minecraft:looked_at."
    );

    // Elimina el mecanismo que puede asignar jugadores como objetivo.
    delete components["minecraft:looked_at"];

    // Conserva movimiento y melee, pero elimina el ciclo temporal de ira.
    delete groups["minecraft:enderman_angry"]["minecraft:angry"];

    // Aparece directamente en su estado ofensivo.
    const spawn = events["minecraft:entity_spawned"];
    assert(spawn?.add?.component_groups, "Enderman: evento de aparición inesperado.");

    spawn.add.component_groups =
        spawn.add.component_groups.filter(
            group => group !== "minecraft:enderman_calm"
        );

    addGroup(spawn, "minecraft:enderman_angry");

    assert(
        spawn.add.component_groups.includes("minecraft:not_riding"),
        "Enderman: se perdió el grupo not_riding."
    );

    return {
        lookedAtRemoved: true,
        hostileGroupOnSpawn: true,
        meleePreserved: true,
        teleportPreserved: Boolean(components["minecraft:teleport"])
    };
}

function main() {
    assert(
        fs.existsSync(ENTITY_DIR),
        `No existe ${ENTITY_DIR}. Ejecuta desde la raíz del proyecto.`
    );

    const prepared = [];

    // Preflight completo antes de escribir.
    for (const id of TARGETS) {
        const data = readEntity(id);

        const originalAttack = clone(
            data.entity.components["minecraft:attack"] || null
        );

        const originalTeleport = id === "ruby_enderman"
            ? clone(data.entity.components["minecraft:teleport"] || null)
            : null;

        const result = id === "ruby_bee"
            ? patchBee(data.entity)
            : patchEnderman(data.entity);

        assert(
            JSON.stringify(data.entity.components["minecraft:attack"] || null)
                === JSON.stringify(originalAttack),
            `${id}: cambió el daño de ataque.`
        );

        if (id === "ruby_enderman") {
            assert(
                JSON.stringify(data.entity.components["minecraft:teleport"])
                    === JSON.stringify(originalTeleport),
                "Enderman: cambió el componente de teletransporte."
            );
        }

        prepared.push({
            id,
            file: data.file,
            original: data.source,
            document: data.document,
            result
        });
    }

    // Preparar archivos temporales y backups.
    const staged = [];

    for (const item of prepared) {
        const backup = `${item.file}.pre-ruby-phase2.bak`;
        const temp = `${item.file}.phase2.tmp`;

        if (!fs.existsSync(backup)) {
            fs.copyFileSync(item.file, backup);
        }

        fs.writeFileSync(
            temp,
            JSON.stringify(item.document, null, 2) + "\n",
            "utf8"
        );

        // Verificar que el temporal se puede volver a leer.
        parseJsonc(fs.readFileSync(temp, "utf8"), temp);

        staged.push({ file: item.file, temp });
    }

    // Sustitución después de validar los dos temporales.
    for (const item of staged) {
        fs.renameSync(item.temp, item.file);
    }

    console.log("\n===== RUBY COMBAT FASE 2 =====");

    for (const item of prepared) {
        console.log(`\n${item.id}:`);
        console.log(JSON.stringify(item.result, null, 2));
        console.log("Backup:", `${item.file}.pre-ruby-phase2.bak`);
    }

    console.log("\nDos entidades adaptadas.");
    console.log("Los bebés Bee conservan su ruta de comportamiento.");
}

try {
    main();
} catch (error) {
    console.error("\nERROR:", error.stack || error.message);
    process.exitCode = 1;
}
