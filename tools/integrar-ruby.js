
"use strict";

const fs = require("fs");
const path = require("path");
const { readJsonc } = require("./ruby-generator/engine/jsoncReader");

const ROOT = path.resolve(__dirname, "..");
const SOURCE = path.join(
    ROOT,
    "tools/ruby-generator/output/catalog-clones"
);

const BP = path.join(ROOT, "Orespawn_BP");
const RP = path.join(ROOT, "Orespawn_RP");

const MOBS = [
    "bee", "blaze", "breeze", "cave_spider", "creaking",
    "elder_guardian", "enderman", "endermite",
    "evocation_illager", "ghast", "guardian", "hoglin",
    "magma_cube", "nautilus", "phantom", "piglin",
    "piglin_brute", "pillager", "ravager", "shulker",
    "silverfish", "skeleton", "slime", "spider",
];

const mappings = [
    {
        source: "animations",
        destination: "animations"
    },
    {
        source: "animation_controllers",
        destination: "animation_controllers"
    },
    {
        source: "models/entity",
        destination: "models/entity"
    },
    {
        source: "render_controllers",
        destination: "render_controllers"
    }
];

function walk(directory) {
    if (!fs.existsSync(directory)) return [];

    return fs.readdirSync(directory, { withFileTypes: true })
        .flatMap(entry => {
            const full = path.join(directory, entry.name);
            return entry.isDirectory() ? walk(full) : [full];
        });
}

function addFile(plan, source, destination) {
    if (!fs.existsSync(source)) {
        throw new Error(`No existe el archivo: ${source}`);
    }

    plan.push({ source, destination });
}

function addDirectory(plan, source, destination) {
    if (!fs.existsSync(source)) return;

    for (const file of walk(source)) {
        const relative = path.relative(source, file);

        addFile(
            plan,
            file,
            path.join(destination, relative)
        );
    }
}

function getIdentifier(file, type) {
    const data = readJsonc(file);

    if (type === "BP") {
        return data["minecraft:entity"]?.description?.identifier;
    }

    return data["minecraft:client_entity"]?.description?.identifier;
}

function prepareMob(mob, plan) {
    const folder = path.join(SOURCE, mob);

    const bpSource = path.join(
        folder, "behavior_pack", "entities"
    );

    const rpSource = path.join(
        folder, "resource_pack"
    );

    const bpFiles = walk(bpSource).filter(
        file => file.endsWith(".json")
    );

    const rpEntity = path.join(
        rpSource, "entity", `ruby_${mob}.entity.json`
    );

    if (bpFiles.length !== 1) {
        throw new Error(
            `${mob}: se esperaba un archivo BP y hay ${bpFiles.length}`
        );
    }

    const expected = `orespawn:ruby_${mob}`;

    const bpIdentifier = getIdentifier(bpFiles[0], "BP");
    const rpIdentifier = getIdentifier(rpEntity, "RP");

    if (bpIdentifier !== expected || rpIdentifier !== expected) {
        throw new Error(
            `${mob}: identificadores incorrectos. ` +
            `BP=${bpIdentifier}, RP=${rpIdentifier}`
        );
    }

    addFile(
        plan,
        bpFiles[0],
        path.join(BP, "entities", `ruby_${mob}.json`)
    );

    addFile(
        plan,
        rpEntity,
        path.join(RP, "entity", `ruby_${mob}.entity.json`)
    );

    for (const mapping of mappings) {
        const source = path.join(rpSource, mapping.source);
        const destination = path.join(
            RP,
            mapping.destination,
            "ruby",
            mob
        );

        addDirectory(plan, source, destination);
    }

    // Las texturas ya tienen una ruta propia para cada criatura.
    addDirectory(
        plan,
        path.join(rpSource, "textures"),
        path.join(RP, "textures")
    );
}

function main() {
    const plan = [];

    if (!fs.existsSync(SOURCE)) {
        throw new Error("No existe la carpeta de clones.");
    }

    console.log("Preparando integración de 30 criaturas...\n");

    for (const mob of MOBS) {
        prepareMob(mob, plan);
        console.log(`[VALIDADO] ruby_${mob}`);
    }

    // Comprobar todas las colisiones antes de escribir.
    const destinations = new Set();

    for (const item of plan) {
        if (destinations.has(item.destination)) {
            throw new Error(
                `Destino duplicado: ${item.destination}`
            );
        }

        destinations.add(item.destination);

        if (fs.existsSync(item.destination)) {
            throw new Error(
                `No se sobrescribirá un archivo existente: ${item.destination}`
            );
        }
    }

    console.log("\n=== VALIDACIÓN COMPLETADA ===");
    console.log(`Criaturas: ${MOBS.length}`);
    console.log(`Archivos preparados: ${plan.length}`);
    console.log("Colisiones: 0");

    if (process.argv.includes("--check")) {
        console.log("\nModo comprobación: no se copió ningún archivo.");
        return;
    }

    let copied = 0;

    for (const item of plan) {
        fs.mkdirSync(path.dirname(item.destination), {
            recursive: true
        });

        fs.copyFileSync(item.source, item.destination);
        copied++;
    }

    console.log("\n=== INTEGRACIÓN TERMINADA ===");
    console.log(`Archivos instalados: ${copied}`);
    console.log(`Criaturas integradas: ${MOBS.length}`);
}

try {
    main();
} catch (error) {
    console.error("\n[ERROR] Integración detenida:");
    console.error(error.message);
    process.exitCode = 1;
}
