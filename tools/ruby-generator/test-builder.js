"use strict";

const assert = require("node:assert/strict");

const { buildEntity } = require("./engine/entityBuilder");

const sourceFile =
    "C:/Users/Crist/Downloads/bedrock-samples-v1.26.60.5-full/behavior_pack/entities/creeper.json";

const result = buildEntity({
    sourceFile,
    identifier: "orespawn:ruby_creeper_test",
    profile: {
        name: "Ruby Creeper Test"
    }
});

assert.equal(result.sourceIdentifier, "minecraft:creeper");
assert.equal(result.outputIdentifier, "orespawn:ruby_creeper_test");

assert.equal(
    result.document["minecraft:entity"].description.identifier,
    "orespawn:ruby_creeper_test"
);

console.log("Entidad original:", result.sourceIdentifier);
console.log("Entidad generada:", result.outputIdentifier);
console.log("Cambios:", result.changes);
console.log("Prueba superada.");