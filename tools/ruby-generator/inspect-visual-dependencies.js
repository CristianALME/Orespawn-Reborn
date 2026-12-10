"use strict";

const path = require("node:path");

const { resolveClientEntity } = require("./engine/resourceResolver");

const root = path.resolve(__dirname, "output");

const tests = [
    {
        name: "Ruby Skeleton",
        directory: "ruby_skeleton",
        entity: "ruby_skeleton_generated.entity.json"
    },
    {
        name: "Ruby Stray",
        directory: "ruby_stray",
        entity: "ruby_stray_generated.entity.json"
    }
];

for (const test of tests) {
    const resourceRoot = path.join(root, test.directory, "resource_pack");
    const clientEntityFile = path.join(
        resourceRoot,
        "entity",
        test.entity
    );

    const result = resolveClientEntity({
        resourceRoot,
        clientEntityFile
    });

    console.log("\n========== " + test.name + " ==========");
    console.log("Dependencias:", result.dependencies.length);
    console.log("Sin resolver:", result.unresolved.length);
    console.log("Índice con errores:", result.indexErrors.length);
    console.log("\nRESUMEN:");
    console.log(JSON.stringify(result.summary, null, 2));

    if (result.unresolved.length) {
        console.log("\nREFERENCIAS SIN RESOLVER:");
        console.log(JSON.stringify(result.unresolved, null, 2));
    }

    if (result.indexErrors.length) {
        console.log("\nERRORES DE ÍNDICE:");
        console.log(JSON.stringify(result.indexErrors, null, 2));
    }
}
