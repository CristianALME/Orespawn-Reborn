"use strict";

const path = require("node:path");

const SOURCES = require("./config/sources");
const { buildEntity } = require("./engine/entityBuilder");
const { applyPatches } = require("./engine/patchEngine");
const { rewriteTransformationTargets } =
    require("./engine/entityTransformationRewriter");

const behaviorRoot = path.join(
    SOURCES.vanilla.root,
    SOURCES.vanilla.behaviorPack,
    "entities"
);

const profiles = [
    require("./profiles/ruby_skeleton"),
    require("./profiles/ruby_stray")
];

const entityMap = new Map(
    profiles.map(profile => [
        `minecraft:${profile.source.behaviorEntity.replace(".json", "")}`,
        profile.identifier
    ])
);

function buildDocument(profile) {
    const base = buildEntity({
        sourceFile: path.join(
            behaviorRoot,
            profile.source.behaviorEntity
        ),
        identifier: profile.identifier,
        profile
    });

    return applyPatches(
        base.document,
        profile.patches || []
    ).document;
}

for (const profile of profiles) {
    const original = buildDocument(profile);

    const result = rewriteTransformationTargets(
        original,
        entityMap
    );

    console.log("\n===== " + profile.name.toUpperCase() + " =====");

    if (result.changes.length === 0) {
        console.log("No se encontraron destinos que redireccionar.");
    }

    for (const change of result.changes) {
        console.log("ANTES:", change.from);
        console.log("AHORA:", change.to);
        console.log("RUTA:", change.path.join("."));
    }
}
