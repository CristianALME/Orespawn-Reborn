"use strict";

const fs = require("node:fs");
const path = require("node:path");

const {
    validateResourcePack
} = require("./ruby-generator/validators/resourcePackValidator");

const ROOT = path.resolve(__dirname, "..");

const MOBS = [
    "bee", "blaze", "breeze", "cave_spider", "creaking",
    "elder_guardian", "enderman", "endermite",
    "evocation_illager", "ghast", "guardian", "hoglin",
    "magma_cube", "nautilus", "phantom", "piglin",
    "piglin_brute", "pillager", "ravager", "shulker",
    "silverfish", "skeleton", "slime", "spider",
    "vex", "vindicator", "warden", "witch", "wither", "wolf"
];

function getArgument(name, fallback) {
    const index = process.argv.indexOf(name);

    if (index === -1) return fallback;

    const value = process.argv[index + 1];

    if (!value || value.startsWith("--")) {
        throw new Error(`Falta el valor de ${name}`);
    }

    return value;
}

function main() {
    const source = getArgument(
        "--source",
        "Orespawn_RP"
    );

    const label = getArgument(
        "--label",
        "ruby-validation"
    );

    const sourceRoot = path.resolve(ROOT, source);

    if (!fs.existsSync(sourceRoot)) {
        throw new Error(`No existe la carpeta de origen: ${sourceRoot}`);
    }

    const results = [];

    console.log("=== VALIDACIÓN DE RECURSOS RUBY ===");
    console.log(`Origen: ${sourceRoot}\n`);

    for (const mob of MOBS) {
        const identifier = `orespawn:ruby_${mob}`;

        const resourceRoot = path.join(
            sourceRoot,
            mob,
            "resource_pack"
        );

        const entityFile = path.join(
            resourceRoot,
            "entity",
            `ruby_${mob}.entity.json`
        );

        try {
            const result = validateResourcePack({
                resourceRoot,
                entityFile,
                expectedIdentifier: identifier
            });

            results.push({
                mob,
                identifier,
                valid: result.valid,
                summary: result.summary,
                errors: result.errors,
                warnings: result.warnings
            });

            if (result.valid) {
                console.log(
                    `[OK] ruby_${mob} | Errores: 0 | Advertencias: ${result.summary.warnings}`
                );
            } else {
                console.log(
                    `[ERROR] ruby_${mob} | Errores: ${result.summary.errors}`
                );

                for (const issue of result.errors) {
                    console.log(
                        `  - ${issue.category}: ${issue.message}`
                    );
                }
            }

            for (const warning of result.warnings) {
                console.log(
                    `  [AVISO] ${warning.category}: ${warning.message}`
                );
            }
        } catch (error) {
            results.push({
                mob,
                identifier,
                valid: false,
                exception: error.message
            });

            console.log(`[FALLO] ruby_${mob}: ${error.message}`);
        }
    }

    const valid = results.filter(item => item.valid).length;
    const failed = results.length - valid;

    const report = {
        generatedAt: new Date().toISOString(),
        sourceRoot,
        total: results.length,
        valid,
        failed,
        results
    };

    const reportDirectory = path.join(
        __dirname,
        "ruby-generator",
        "reports"
    );

    fs.mkdirSync(reportDirectory, { recursive: true });

    const reportFile = path.join(
        reportDirectory,
        `${label}.json`
    );

    fs.writeFileSync(
        reportFile,
        JSON.stringify(report, null, 2),
        "utf8"
    );

    console.log("\n=== RESULTADO FINAL ===");
    console.log(`Criaturas comprobadas: ${results.length}`);
    console.log(`Válidas: ${valid}`);
    console.log(`Con errores: ${failed}`);
    console.log(`Informe: ${reportFile}`);

    if (failed > 0) {
        process.exitCode = 1;
    }
}

try {
    main();
} catch (error) {
    console.error(`\n[ERROR] ${error.message}`);
    process.exitCode = 1;
}