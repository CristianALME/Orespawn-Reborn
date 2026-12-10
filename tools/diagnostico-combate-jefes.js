"use strict";

const fs = require("fs");
const path = require("path");
const { readJsonc } = require("./ruby-generator/engine/jsoncReader");

const root = path.resolve(__dirname, "..");
const samples = "C:/Users/Crist/Downloads/bedrock-samples-v1.26.60.5-full";
const reportDir = path.join(__dirname, "ruby-generator", "reports");
const reportFile = path.join(reportDir, "wither-warden-combat-diagnostic.json");

const pattern = /behavior|attack|target|anger|sonic|boom|roar|sniff|vibration|damage|effect|darkness|wither|projectile|knockback|float/i;

function findFile(folder, filename) {
    const direct = path.join(folder, filename);
    if (fs.existsSync(direct)) return direct;

    if (!fs.existsSync(folder)) return null;

    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
        const full = path.join(folder, entry.name);
        if (entry.isDirectory()) {
            const found = findFile(full, filename);
            if (found) return found;
        } else if (entry.name.toLowerCase() === filename.toLowerCase()) {
            return full;
        }
    }
    return null;
}

function extract(file, label) {
    if (!file) return { label, found: false };

    const document = readJsonc(file);
    const entity = document["minecraft:entity"];

    if (!entity) throw new Error(`No se encontró minecraft:entity en ${file}`);

    const components = entity.components || {};
    const groups = entity.component_groups || {};
    const events = entity.events || {};

    const selectedComponents = {};
    for (const [key, value] of Object.entries(components)) {
        if (pattern.test(key)) selectedComponents[key] = value;
    }

    const selectedGroups = {};
    for (const [key, value] of Object.entries(groups)) {
        if (pattern.test(key) || pattern.test(JSON.stringify(value))) {
            selectedGroups[key] = value;
        }
    }

    const selectedEvents = {};
    for (const [key, value] of Object.entries(events)) {
        if (pattern.test(key) || pattern.test(JSON.stringify(value))) {
            selectedEvents[key] = value;
        }
    }

    return {
        label,
        found: true,
        file,
        identifier: entity.description?.identifier,
        families: components["minecraft:type_family"],
        combatComponents: selectedComponents,
        relevantComponentGroups: selectedGroups,
        relevantEvents: selectedEvents
    };
}

function main() {
    const vanillaRoot = path.join(samples, "behavior_pack", "entities");
    const rubyRoot = path.join(root, "Orespawn_BP", "entities");

    const results = [];

    for (const mob of ["wither", "warden"]) {
        results.push(extract(
            findFile(vanillaRoot, `${mob}.json`),
            `VANILLA ${mob}`
        ));

        results.push(extract(
            findFile(rubyRoot, `ruby_${mob}.json`),
            `RUBY ${mob}`
        ));
    }

    fs.mkdirSync(reportDir, { recursive: true });
    fs.writeFileSync(reportFile, JSON.stringify(results, null, 2), "utf8");

    for (const result of results) {
        console.log(`\n========== ${result.label} ==========`);
        console.log(result.found ? `Archivo: ${result.file}` : "ARCHIVO NO ENCONTRADO");
        if (result.found) {
            console.log(`ID: ${result.identifier}`);
            console.log(`Componentes relevantes: ${Object.keys(result.combatComponents).length}`);
            console.log(`Grupos relevantes: ${Object.keys(result.relevantComponentGroups).length}`);
            console.log(`Eventos relevantes: ${Object.keys(result.relevantEvents).length}`);
        }
    }

    console.log("\nDIAGNÓSTICO TERMINADO");
    console.log(`Informe: ${reportFile}`);

    if (results.some(item => !item.found)) {
        console.log("ATENCIÓN: Falta al menos uno de los cuatro archivos.");
        process.exitCode = 1;
    }
}

main();
