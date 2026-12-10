"use strict";

const path = require("node:path");
const { readJsonc } = require("./engine/jsoncReader");
const {
    analyzeEntityDependencies
} = require("./engine/entityDependencyAnalyzer");

const root = "C:/Users/Crist/Downloads/bedrock-samples-v1.26.60.5-full/behavior_pack/entities";

const creatures = [
    "skeleton.json",
    "stray.json",
    "zombie.json",
    "husk.json",
    "drowned.json"
];

console.log("\n===== ORESPAWN: DEPENDENCY ANALYZER =====");

for (const filename of creatures) {
    const file = path.join(root, filename);
    const document = readJsonc(file);

    const result = analyzeEntityDependencies(document);

    console.log("\nCRIATURA:", filename);
    console.log("Transformaciones:", result.summary.transformationsFound);
    console.log("Dependencias únicas:", result.summary.uniqueDependencies);

    for (const item of result.transformations) {
        console.log("\n  Destino:", item.targetIdentifier);
        console.log("  Evento:", item.targetEvent || "Ninguno");
        console.log("  Ubicación:", item.path.join(" > "));
    }
}

console.log("\n===== ANÁLISIS TERMINADO =====");
