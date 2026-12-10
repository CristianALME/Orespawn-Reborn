
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

const CREEPER_FILE = path.join(
    ROOT,
    "Orespawn_BP",
    "entities",
    "ruby_creeper.json"
);

const WITHER_FILE = path.join(
    ROOT,
    "Orespawn_BP",
    "entities",
    "ruby_wither.json"
);

const BACKUP_ROOT = path.join(
    ROOT,
    "tools",
    "ruby-generator",
    "backups"
);

const { readJsonc } = require(
    "./ruby-generator/engine/jsoncReader"
);

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function ensure(condition, message) {
    if (!condition) throw new Error(message);
}

function main() {
    ensure(fs.existsSync(CREEPER_FILE), "No existe Ruby Creeper.");
    ensure(fs.existsSync(WITHER_FILE), "No existe Ruby Wither.");

    const creeper = readJsonc(CREEPER_FILE);
    const wither = readJsonc(WITHER_FILE);

    const creeperComponents =
        creeper["minecraft:entity"]?.components;

    const witherEntity = wither["minecraft:entity"];
    const witherComponents = witherEntity?.components;

    ensure(creeperComponents, "Ruby Creeper no tiene componentes.");
    ensure(witherEntity, "Ruby Wither no tiene minecraft:entity.");
    ensure(witherComponents, "Ruby Wither no tiene components.");

    ensure(
        witherEntity.description.identifier === "orespawn:ruby_wither",
        "El identificador de Ruby Wither no coincide."
    );

    const creeperSelector =
        creeperComponents[
            "minecraft:behavior.nearest_attackable_target"
        ];

    ensure(
        creeperSelector?.entity_types?.[0]?.filters?.AND,
        "No se encontró el filtro AND funcional de Ruby Creeper."
    );

    // Reutilizar exactamente los filtros funcionales de Ruby Creeper.
    const workingFilters = clone(
        creeperSelector.entity_types[0].filters
    );

    const nearestId =
        "minecraft:behavior.nearest_attackable_target";

    const hurtId =
        "minecraft:behavior.hurt_by_target";

    ensure(
        witherComponents[nearestId],
        "Ruby Wither no tiene nearest_attackable_target."
    );

    // Mantener prioridades y demás propiedades propias del Wither.
    const nearest = witherComponents[nearestId];

    nearest.entity_types = [{
        filters: clone(workingFilters),
        max_dist: 70
    }];

    // Mantener hurt_by_target, pero con los mismos filtros aliados.
    if (witherComponents[hurtId]) {
        witherComponents[hurtId].entity_types = [{
            filters: clone(workingFilters)
        }];
    }

    // Verificaciones de integridad.
    ensure(
        witherComponents[
            "minecraft:behavior.wither_target_highest_damage"
        ],
        "Se perdió wither_target_highest_damage."
    );

    ensure(
        witherComponents[
            "minecraft:behavior.wither_random_attack_pos_goal"
        ],
        "Se perdió wither_random_attack_pos_goal."
    );

    ensure(
        witherComponents["minecraft:type_family"].family.includes(
            "orespawn_ruby_ally"
        ),
        "Falta la familia aliada Ruby."
    );

    // Crear copia de seguridad.
    const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-");

    const backupDirectory = path.join(
        BACKUP_ROOT,
        `ruby-wither-selector-${timestamp}`
    );

    fs.mkdirSync(backupDirectory, { recursive: true });

    fs.copyFileSync(
        WITHER_FILE,
        path.join(backupDirectory, "ruby_wither.json")
    );

    // Escribir únicamente Ruby Wither.
    fs.writeFileSync(
        WITHER_FILE,
        JSON.stringify(wither, null, 2) + "\n",
        "utf8"
    );

    console.log("=== SELECTOR RUBY WITHER ACTUALIZADO ===");
    console.log("[OK] Filtros copiados de Ruby Creeper.");
    console.log("[OK] Sintaxis AND conservada.");
    console.log("[OK] Alcance de 70 bloques.");
    console.log("[OK] Prioridades originales del Wither.");
    console.log("[OK] Ataques y proyectiles intactos.");
    console.log("[OK] Familia aliada intacta.");
    console.log("[OK] Ruby Creeper y Ruby Zombie intactos.");
    console.log("Copia de seguridad:", backupDirectory);
}

try {
    main();
} catch (error) {
    console.error("[ERROR]", error.message);
    process.exitCode = 1;
}
