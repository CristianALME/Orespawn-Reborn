
"use strict";

const path = require("node:path");

const SOURCES = require("./config/sources");

const { resolveClientEntity } = require("./engine/resourceResolver");
const { buildResourcePack } = require("./engine/resourcePackBuilder");

const RESOURCE_ROOT = path.join(
    SOURCES.vanilla.root,
    SOURCES.vanilla.resourcePack
);

const CLIENT_ENTITY_FILE = path.join(
    RESOURCE_ROOT,
    "entity",
    "creeper.entity.json"
);

const OUTPUT_DIRECTORY = path.join(
    __dirname,
    "output",
    "ruby_creeper",
    "resource_pack"
);

const IDENTIFIER = "orespawn:ruby_creeper_generated";

function main() {
    console.log("===== RUBY RESOURCE PACK BUILDER =====");

    const resolved = resolveClientEntity({
        resourceRoot: RESOURCE_ROOT,
        clientEntityFile: CLIENT_ENTITY_FILE
    });

    console.log("\nDependencias encontradas:");
    console.log(resolved.dependencies.length);

    console.log("Referencias sin resolver:");
    console.log(resolved.unresolved.length);

    if (resolved.unresolved.length > 0) {
        console.error("\nNo se puede generar el Resource Pack.");
        console.error(resolved.unresolved);
        process.exitCode = 1;
        return;
    }

    const result = buildResourcePack({
        resourceRoot: RESOURCE_ROOT,
        clientEntityFile: CLIENT_ENTITY_FILE,
        dependencies: resolved.dependencies,
        identifier: IDENTIFIER,
        outputDirectory: OUTPUT_DIRECTORY,
        textureDirectory: "textures/entity/ruby/creeper"
    });

    console.log("\n===== GENERACIÓN COMPLETADA =====");
    console.log("Entidad:", IDENTIFIER);
    console.log("Archivos copiados:", result.report.summary.copiedResources);
    console.log("Texturas Ruby:", result.report.summary.copiedTextures);
    console.log("Entidad generada:", result.entityOutput);
    console.log("Informe:", result.reportPath);
}

try {
    main();
} catch (error) {
    console.error("\nERROR EN LA GENERACIÓN:");
    console.error(error.stack || error.message);
    process.exitCode = 1;
}
