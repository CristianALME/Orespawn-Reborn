
"use strict";

const fs = require("node:fs");
const path = require("node:path");

const { readJsonc } = require("./engine/jsoncReader");
const SOURCES = require("./config/sources");

const originalFile = path.join(
    SOURCES.project.behaviorPack,
    "entities",
    "ruby_zombie.json"
);

const generatedFile = path.join(
    __dirname,
    "output",
    "ruby_zombie",
    "behavior_pack",
    "entities",
    "ruby_zombie.json"
);

const reportFile = path.join(
    __dirname,
    "reports",
    "ruby-zombie-generated-comparison.json"
);

function normalize(document) {
    const result = structuredClone(document);

    const entity = result["minecraft:entity"];

    if (entity?.description) {
        entity.description.identifier = "<IGNORED_IDENTIFIER>";
    }

    return result;
}

function compare(original, generated, currentPath = [], differences = []) {
    const originalObject =
        original !== null &&
        typeof original === "object";

    const generatedObject =
        generated !== null &&
        typeof generated === "object";

    if (
        originalObject &&
        generatedObject &&
        Array.isArray(original) === Array.isArray(generated)
    ) {
        if (Array.isArray(original)) {
            if (JSON.stringify(original) !== JSON.stringify(generated)) {
                differences.push({
                    path: currentPath.join("."),
                    type: "ARRAY_MODIFIED",
                    originalCount: original.length,
                    generatedCount: generated.length,
                    original,
                    generated
                });
            }

            return differences;
        }

        const keys = new Set([
            ...Object.keys(original),
            ...Object.keys(generated)
        ]);

        for (const key of keys) {
            const nextPath = [...currentPath, key];

            if (!Object.hasOwn(generated, key)) {
                differences.push({
                    path: nextPath.join("."),
                    type: "REMOVED",
                    original: original[key]
                });
                continue;
            }

            if (!Object.hasOwn(original, key)) {
                differences.push({
                    path: nextPath.join("."),
                    type: "ADDED",
                    generated: generated[key]
                });
                continue;
            }

            compare(
                original[key],
                generated[key],
                nextPath,
                differences
            );
        }

        return differences;
    }

    if (JSON.stringify(original) !== JSON.stringify(generated)) {
        differences.push({
            path: currentPath.join("."),
            type: "MODIFIED",
            original,
            generated
        });
    }

    return differences;
}

function main() {
    console.log("===== COMPARADOR RUBY GENERADO =====");

    if (!fs.existsSync(originalFile)) {
        throw new Error(`No existe el Ruby original: ${originalFile}`);
    }

    if (!fs.existsSync(generatedFile)) {
        throw new Error(`No existe el Ruby generado: ${generatedFile}`);
    }

    const original = normalize(readJsonc(originalFile));
    const generated = normalize(readJsonc(generatedFile));

    const differences = compare(original, generated);

    const report = {
        originalFile,
        generatedFile,
        identifierIgnored: true,
        identical: differences.length === 0,
        differenceCount: differences.length,
        differences
    };

    fs.mkdirSync(path.dirname(reportFile), { recursive: true });

    fs.writeFileSync(
        reportFile,
        JSON.stringify(report, null, 4),
        "utf8"
    );

    console.log(`Diferencias: ${differences.length}`);
    console.log(
        `Resultado: ${differences.length === 0 ? "IDENTICOS" : "DIFERENCIAS DETECTADAS"}`
    );
    console.log(`Informe: ${reportFile}`);

    for (const difference of differences.slice(0, 15)) {
        console.log(`\n${difference.type}: ${difference.path}`);
    }

    console.log("\n===== COMPARACIÓN COMPLETADA =====");
}

try {
    main();
} catch (error) {
    console.error("\nERROR:", error.message);
    process.exitCode = 1;
}
