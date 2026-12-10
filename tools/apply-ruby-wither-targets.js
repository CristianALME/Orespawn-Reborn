
"use strict";

const fs = require("fs");
const path = require("path");

const { readJsonc } = require("./ruby-generator/engine/jsoncReader");
const {
    applyRubyCombatRules
} = require("./ruby-generator/engine/rubyCombatRules");

const ROOT = path.resolve(__dirname, "..");

const RUBY_FILE = path.join(
    ROOT,
    "Orespawn_BP",
    "entities",
    "ruby_wither.json"
);

const SOURCES = require("./ruby-generator/config/sources");

const VANILLA_FILE = path.join(
    SOURCES.vanilla.root,
    SOURCES.vanilla.behaviorPack,
    "entities",
    "wither.json"
);

const BACKUP_ROOT = path.join(
    ROOT,
    "tools",
    "ruby-generator",
    "backups"
);

function clone(value) {
    return JSON.parse(JSON.stringify(value));
}

function ensure(condition, message) {
    if (!condition) throw new Error(message);
}

function main() {
    console.log("=== ADAPTACIÓN DEL COMBATE RUBY WITHER ===");

    ensure(fs.existsSync(RUBY_FILE), "No existe ruby_wither.json.");
    ensure(fs.existsSync(VANILLA_FILE), "No se encontró el Wither vanilla.");

    const ruby = readJsonc(RUBY_FILE);
    const vanilla = readJsonc(VANILLA_FILE);

    const rubyEntity = ruby["minecraft:entity"];
    const vanillaEntity = vanilla["minecraft:entity"];

    ensure(rubyEntity, "La entidad Ruby no tiene minecraft:entity.");
    ensure(vanillaEntity, "La entidad vanilla no tiene minecraft:entity.");

    ensure(
        rubyEntity.description.identifier === "orespawn:ruby_wither",
        "El identificador Ruby Wither no coincide. No se modificará el archivo."
    );

    const components = rubyEntity.components;
    const vanillaComponents = vanillaEntity.components;

    ensure(components, "Ruby Wither no tiene componentes.");
    ensure(
        vanillaComponents["minecraft:behavior.wither_target_highest_damage"],
        "Falta el componente vanilla wither_target_highest_damage."
    );

    // Registrar Ruby Wither como aliado de todas las criaturas Ruby.
    components["minecraft:type_family"] ??= { family: [] };

    const families = components["minecraft:type_family"].family;

    ensure(Array.isArray(families), "La familia de Ruby Wither no es válida.");

    if (!families.includes("orespawn_ruby_ally")) {
        families.push("orespawn_ruby_ally");
    }

    // Aplicar los filtros comunes de combate Ruby.
    const combatResult = applyRubyCombatRules(ruby);

    ensure(
        combatResult && combatResult.document,
        "El motor de combate Ruby no devolvió un documento válido."
    );

    const updated = combatResult.document;
    const updatedComponents = updated["minecraft:entity"].components;

    // Recuperar la selección especial original del Wither.
    updatedComponents[
        "minecraft:behavior.wither_target_highest_damage"
    ] = clone(
        vanillaComponents[
            "minecraft:behavior.wither_target_highest_damage"
        ]
    );

    // Conservar la elección de posiciones de ataque original.
    updatedComponents[
        "minecraft:behavior.wither_random_attack_pos_goal"
    ] = clone(
        vanillaComponents[
            "minecraft:behavior.wither_random_attack_pos_goal"
        ]
    );

    // Mantener el alcance original de selección de objetivos.
    const nearest =
        updatedComponents[
            "minecraft:behavior.nearest_attackable_target"
        ];

    ensure(nearest, "No se generó nearest_attackable_target.");

    ensure(
        Array.isArray(nearest.entity_types) &&
        nearest.entity_types.length > 0,
        "El selector Ruby no contiene entity_types válidos."
    );

    for (const entityType of nearest.entity_types) {
        entityType.max_dist = 70;
    }

    // Comprobaciones antes de escribir.
    ensure(
        updatedComponents[
            "minecraft:behavior.wither_target_highest_damage"
        ].priority === 1,
        "La prioridad de selección especial no coincide con vanilla."
    );

    ensure(
        updatedComponents[
            "minecraft:behavior.wither_random_attack_pos_goal"
        ].priority === 3,
        "La prioridad de ataque no coincide con vanilla."
    );

    ensure(
        updatedComponents["minecraft:projectile"] === undefined,
        "Se detectó una modificación inesperada del sistema de proyectiles."
    );

    // Crear copia de seguridad antes de modificar el archivo.
    const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-");

    const backupDirectory = path.join(
        BACKUP_ROOT,
        `ruby-wither-targets-${timestamp}`
    );

    fs.mkdirSync(backupDirectory, { recursive: true });

    fs.copyFileSync(
        RUBY_FILE,
        path.join(backupDirectory, "ruby_wither.json")
    );

    fs.writeFileSync(
        RUBY_FILE,
        JSON.stringify(updated, null, 2) + "\n",
        "utf8"
    );

    console.log("[OK] Selector de objetivos Ruby.");
    console.log("[OK] wither_target_highest_damage restaurado.");
    console.log("[OK] wither_random_attack_pos_goal conservado.");
    console.log("[OK] Alcance de objetivos: 70 bloques.");
    console.log("[OK] Familia aliada Ruby.");
    console.log("[OK] Proyectiles y explosiones sin modificaciones.");
    console.log("");
    console.log("Archivo modificado: Orespawn_BP/entities/ruby_wither.json");
    console.log("Copia de seguridad:", backupDirectory);
    console.log("");
    console.log("=== ADAPTACIÓN COMPLETADA ===");
    console.log("Solo se modificó Ruby Wither.");
}

try {
    main();
} catch (error) {
    console.error("[ERROR]", error.message);
    process.exitCode = 1;
}
