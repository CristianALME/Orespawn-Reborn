"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { isDeepStrictEqual } = require("node:util");
const { readJsonc } = require("./engine/jsoncReader");

const root = path.resolve(__dirname, "../..");

const originalPath = path.join(
    root, "Orespawn_BP/entities/ruby_creeper.json"
);

const generatedPath = path.join(
    __dirname,
    "output/ruby_creeper/behavior_pack/entities/ruby_creeper.json"
);

const original = readJsonc(originalPath);
const generated = readJsonc(generatedPath);

const originalEntity = original["minecraft:entity"];
const generatedEntity = generated["minecraft:entity"];

generatedEntity.description.identifier =
    originalEntity.description.identifier;

function compare(a, b, currentPath = []) {
    if (isDeepStrictEqual(a, b)) return [];

    if (
        a && b &&
        typeof a === "object" &&
        typeof b === "object" &&
        !Array.isArray(a) &&
        !Array.isArray(b)
    ) {
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        return [...keys].flatMap(key =>
            compare(a[key], b[key], [...currentPath, key])
        );
    }

    return [{
        path: currentPath.join("."),
        original: a,
        generated: b
    }];
}

const differences = compare(original, generated);

console.log("\n===== COMPARACIÓN RUBY CREEPER =====");
console.log("Diferencias:", differences.length);

if (differences.length === 0) {
    console.log("RESULTADO: IDENTICOS");
} else {
    console.log("RESULTADO: HAY DIFERENCIAS");
    for (const difference of differences) {
        console.log("\nRuta:", difference.path);
        console.log("Original:", JSON.stringify(difference.original));
        console.log("Generado:", JSON.stringify(difference.generated));
    }
}
