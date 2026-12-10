"use strict";

const path = require("node:path");
const SOURCES = require("./config/sources");

const {
    buildRubyGenerationTree
} = require("./engine/rubyGenerationTree");

const behaviorRoot = path.join(
    SOURCES.vanilla.root,
    SOURCES.vanilla.behaviorPack,
    "entities"
);

const resourceRoot = path.join(
    SOURCES.vanilla.root,
    SOURCES.vanilla.resourcePack
);

const profilesDirectory = path.resolve(__dirname, "profiles");

const result = buildRubyGenerationTree({
    rootProfileId: "ruby_skeleton",
    behaviorRoot,
    resourceRoot,
    profilesDirectory
});

console.log("\n===== ÁRBOL DE GENERACIÓN RUBY =====");
console.log("Entidades descubiertas:", result.summary.entitiesDiscovered);
console.log("Transformaciones:", result.summary.transformationsDiscovered);
console.log("Transformaciones redireccionadas:", result.summary.transformationsRewritten);

console.log("\nENTIDADES:");
for (const entity of result.entities) {
    console.log("-", entity.profile.name, "|", entity.profile.identifier);
}

console.log("\nRELACIONES:");
for (const relationship of result.relationships) {
    console.log(
        relationship.from,
        "->",
        relationship.toRuby || relationship.toVanilla,
        relationship.event || ""
    );
}

console.log("\nCOMPROBACIÓN DE DESTINOS:");
for (const entity of result.entities) {
    for (const change of entity.transformationChanges) {
        console.log(change.from, "=>", change.to);
    }
}
