
"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { readJsonc } = require("./ruby-generator/engine/jsoncReader");

const ROOT = path.resolve(__dirname, "..");
const SOURCE = path.join(
    ROOT,
    "tools/ruby-generator/output/catalog-clones"
);

function walk(dir) {
    if (!fs.existsSync(dir)) return [];

    return fs.readdirSync(dir, { withFileTypes: true })
        .flatMap(entry => {
            const full = path.join(dir, entry.name);
            return entry.isDirectory() ? walk(full) : [full];
        });
}

function readJson(file) {
    return readJsonc(file);
}

function entityIdentifier(file, type) {
    const data = readJson(file);

    if (type === "BP") {
        return data["minecraft:entity"]?.description?.identifier;
    }

    return data["minecraft:client_entity"]?.description?.identifier;
}

function hash(file) {
    return crypto
        .createHash("sha256")
        .update(fs.readFileSync(file))
        .digest("hex");
}

const mobs = fs.readdirSync(SOURCE, { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();

const duplicates = new Map();
const problems = [];

console.log("=== IDENTIFICADORES DE LOS CLONES ===");

for (const mob of mobs) {
    const folder = path.join(SOURCE, mob);
    const bpDir = path.join(folder, "behavior_pack", "entities");
    const rpDir = path.join(folder, "resource_pack", "entity");

    const bpFiles = walk(bpDir);
    const rpFiles = walk(rpDir);

    const bpId = bpFiles.length === 1
        ? entityIdentifier(bpFiles[0], "BP")
        : "ARCHIVOS BP: " + bpFiles.length;

    const rpId = rpFiles.length === 1
        ? entityIdentifier(rpFiles[0], "RP")
        : "ARCHIVOS RP: " + rpFiles.length;

    const expected = `orespawn:ruby_${mob}`;
    const ok = bpId === expected && rpId === expected;

    console.log(
        `${ok ? "[OK]" : "[REVISAR]"} ${mob} | BP: ${bpId} | RP: ${rpId}`
    );

    if (!ok) {
        problems.push({ mob, bpId, rpId, expected });
    }

    const resourceRoot = path.join(folder, "resource_pack");

    for (const file of walk(resourceRoot)) {
        const relative = path.relative(resourceRoot, file);

        if (
            relative.startsWith("entity" + path.sep) ||
            relative.startsWith("reports" + path.sep)
        ) continue;

        if (!duplicates.has(relative)) {
            duplicates.set(relative, []);
        }

        duplicates.get(relative).push({
            mob,
            hash: hash(file)
        });
    }
}

console.log("\n=== ARCHIVOS COMPARTIDOS ENTRE CLONES ===");

let duplicateCount = 0;

for (const [file, entries] of duplicates) {
    if (entries.length < 2) continue;

    duplicateCount++;

    const hashes = new Set(entries.map(entry => entry.hash));
    const status = hashes.size === 1
        ? "CONTENIDO IDÉNTICO"
        : "CONTENIDO DIFERENTE";

    console.log(
        `[${status}] ${file} | ${entries.map(e => e.mob).join(", ")}`
    );
}

console.log("\n=== RESULTADO ===");
console.log(`Carpetas examinadas: ${mobs.length}`);
console.log(`Identificadores incorrectos: ${problems.length}`);
console.log(`Rutas de recursos repetidas: ${duplicateCount}`);
console.log("No se modificó ningún archivo.");
