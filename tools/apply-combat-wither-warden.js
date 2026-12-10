
"use strict";

const fs = require("fs");
const path = require("path");

const { readJsonc } = require("./ruby-generator/engine/jsoncReader");
const { applyRubyCombatRules } = require("./ruby-generator/engine/rubyCombatRules");

const ROOT = path.resolve(__dirname, "..");
const BACKUP_DIR = path.join(
    __dirname,
    "ruby-generator",
    "backups",
    `combat-${new Date().toISOString().replace(/[:.]/g, "-")}`
);

const MOBS = ["wither", "warden"];

function prepareMob(mob) {
    const file = path.join(ROOT, "Orespawn_BP", "entities", `ruby_${mob}.json`);
    const document = readJsonc(file);
    const entity = document["minecraft:entity"];

    if (!entity?.components) {
        throw new Error(`${mob}: faltan los componentes de la entidad.`);
    }

    const typeFamily = entity.components["minecraft:type_family"];

    if (!typeFamily || !Array.isArray(typeFamily.family)) {
        throw new Error(`${mob}: no se encontró minecraft:type_family.family.`);
    }

    if (!typeFamily.family.includes("orespawn_ruby_ally")) {
        typeFamily.family.push("orespawn_ruby_ally");
    }

    const result = applyRubyCombatRules(document);

    const serialized = JSON.stringify(result.document, null, 2) + "\n";
    JSON.parse(serialized);

    return { mob, file, serialized, changes: result.changes };
}

function main() {
    console.log("=== ADAPTACIÓN DE COMBATE RUBY ===");

    // Preparar y validar ambos documentos antes de escribir.
    const prepared = MOBS.map(prepareMob);

    fs.mkdirSync(BACKUP_DIR, { recursive: true });

    // Respaldar los originales.
    for (const item of prepared) {
        fs.copyFileSync(
            item.file,
            path.join(BACKUP_DIR, `ruby_${item.mob}.json`)
        );
    }

    // Escribir únicamente los dos archivos seleccionados.
    for (const item of prepared) {
        fs.writeFileSync(item.file, item.serialized, "utf8");

        console.log(`[INSTALADO] ruby_${item.mob}`);
        console.log(`  Familia aliada: orespawn_ruby_ally`);
        console.log(`  Cambios de combate: ${item.changes.length}`);
    }

    console.log("\n=== ADAPTACIÓN COMPLETADA ===");
    console.log("Criaturas modificadas: 2");
    console.log("Ruby Zombie: intacto");
    console.log("Ruby Creeper: intacto");
    console.log(`Copias de seguridad: ${BACKUP_DIR}`);
}

try {
    main();
} catch (error) {
    console.error("\n[ERROR]", error.message);
    process.exitCode = 1;
}
