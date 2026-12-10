"use strict";

const path = require("node:path");
const SOURCES = require("./config/sources");

const { generate } = require("./generate");
const { buildRubyGenerationTree } =
    require("./engine/rubyGenerationTree");

function main(rootProfileId) {
    if (
        typeof rootProfileId !== "string" ||
        !/^[a-z0-9][a-z0-9_-]*$/.test(rootProfileId)
    ) {
        throw new Error("Identificador de perfil inicial inválido.");
    }

    const behaviorRoot = path.join(
        SOURCES.vanilla.root,
        SOURCES.vanilla.behaviorPack,
        "entities"
    );

    const resourceRoot = path.join(
        SOURCES.vanilla.root,
        SOURCES.vanilla.resourcePack
    );

    const profilesDirectory = path.resolve(
        __dirname,
        "profiles"
    );

    console.log("\n===== ORESPAWN RUBY TREE GENERATOR =====");
    console.log("Perfil inicial:", rootProfileId);

    const tree = buildRubyGenerationTree({
        rootProfileId,
        behaviorRoot,
        resourceRoot,
        profilesDirectory
    });

    console.log("\n===== ÁRBOL DESCUBIERTO =====");
    console.log("Entidades:", tree.summary.entitiesDiscovered);
    console.log("Transformaciones:", tree.summary.transformationsDiscovered);
    console.log("Redirecciones:", tree.summary.transformationsRewritten);

    const results = [];

    for (const entity of tree.entities) {
        console.log("\nGenerando:", entity.profile.name);

        const additionalChanges = entity.transformationChanges.map(
            change => ({
                type: "TRANSFORMATION_REDIRECT",
                ...change
            })
        );

        const result = generate(entity.profile, {
            behaviorDocument: entity.document,
            additionalChanges
        });

        results.push(result);

        if (!result.complete) {
            throw new Error(
                `Falló la generación de ${entity.profile.name}`
            );
        }
    }

    console.log("\n===== GENERACIÓN DEL ÁRBOL COMPLETADA =====");
    console.log("Entidades generadas:", results.length);
    console.log(
        "BP correctos:",
        results.filter(r => r.behaviorPack.valid).length
    );
    console.log(
        "RP correctos:",
        results.filter(r => r.resourcePack.valid).length
    );

    return results;
}

if (require.main === module) {
    try {
        const profileId = process.argv[2];

        if (!profileId || profileId === "--help") {
            console.log(
                "Uso: node tools/ruby-generator/generate-tree.js <perfil>"
            );
        } else {
            main(profileId);
        }
    } catch (error) {
        console.error("\nERROR EN GENERACIÓN DEL ÁRBOL:");
        console.error(error.stack || error.message);
        process.exitCode = 1;
    }
}

module.exports = { main };
