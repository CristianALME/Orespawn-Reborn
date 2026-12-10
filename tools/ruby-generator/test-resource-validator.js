"use strict";

const path = require("node:path");

const { validateResourcePack } =
    require("./validators/resourcePackValidator");

const root = path.resolve(__dirname, "output");

const tests = [
    {
        name: "Ruby Skeleton",
        directory: "ruby_skeleton",
        entity: "ruby_skeleton_generated.entity.json",
        identifier: "orespawn:ruby_skeleton_generated"
    },
    {
        name: "Ruby Stray",
        directory: "ruby_stray",
        entity: "ruby_stray_generated.entity.json",
        identifier: "orespawn:ruby_stray_generated"
    }
];

for (const test of tests) {
    const resourceRoot = path.join(
        root,
        test.directory,
        "resource_pack"
    );

    const entityFile = path.join(
        resourceRoot,
        "entity",
        test.entity
    );

    const result = validateResourcePack({
        resourceRoot,
        entityFile,
        expectedIdentifier: test.identifier
    });

    console.log("\n========== " + test.name + " ==========");
    console.log("Válido:", result.valid);
    console.log("Resumen:", JSON.stringify(result.summary));

    if (result.errors.length) {
        console.log("ERRORES:");
        console.log(JSON.stringify(result.errors, null, 2));
    }

    if (result.warnings.length) {
        console.log("ADVERTENCIAS:");
        console.log(JSON.stringify(result.warnings, null, 2));
    }
}
