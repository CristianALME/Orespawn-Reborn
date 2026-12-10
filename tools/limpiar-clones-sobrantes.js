
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

const SOURCE = path.join(
    ROOT,
    "tools/ruby-generator/output/catalog-clones"
);

const QUARANTINE = path.join(
    ROOT,
    "_ruby_cleanup_quarantine/catalog-clones-extras"
);

const REQUIRED = new Set([
    "bee",
    "blaze",
    "breeze",
    "cave_spider",
    "creaking",
    "elder_guardian",
    "enderman",
    "endermite",
    "evocation_illager",
    "ghast",
    "guardian",
    "hoglin",
    "magma_cube",
    "nautilus",
    "phantom",
    "piglin",
    "piglin_brute",
    "pillager",
    "ravager",
    "shulker",
    "silverfish",
    "skeleton",
    "slime",
    "spider",
    "vex",
    "vindicator",
    "warden",
    "witch",
    "wither",
    "wolf"
]);

if (!fs.existsSync(SOURCE)) {
    throw new Error("No existe la carpeta catalog-clones.");
}

const entries = fs.readdirSync(SOURCE, {
    withFileTypes: true
});

let preserved = 0;
let moved = 0;

fs.mkdirSync(QUARANTINE, { recursive: true });

for (const entry of entries) {
    if (!entry.isDirectory()) continue;

    const name = entry.name;
    const sourcePath = path.join(SOURCE, name);

    if (REQUIRED.has(name)) {
        console.log(`[CONSERVADO] ${name}`);
        preserved++;
        continue;
    }

    const destinationPath = path.join(QUARANTINE, name);

    if (fs.existsSync(destinationPath)) {
        throw new Error(
            `Ya existe el destino de ${name}. No se sobrescribirá.`
        );
    }

    fs.renameSync(sourcePath, destinationPath);

    console.log(`[APARTADO] ${name}`);
    moved++;
}

console.log("\n=== LIMPIEZA DE CLONES ===");
console.log(`Conservados: ${preserved}`);
console.log(`Apartados: ${moved}`);
console.log(`Lista aprobada: ${REQUIRED.size}`);
console.log(`Cuarentena: ${QUARANTINE}`);
