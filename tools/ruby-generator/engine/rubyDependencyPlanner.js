"use strict";

const path = require("node:path");
const fs = require("node:fs");

const { readJsonc } = require("./jsoncReader");
const { buildEntity } = require("./entityBuilder");
const { applyPatches } = require("./patchEngine");
const { analyzeEntityDependencies } = require("./entityDependencyAnalyzer");

const PROFILES_DIR = path.resolve(__dirname, "../profiles");

function loadProfile(profileId) {
    const file = path.join(PROFILES_DIR, `${profileId}.js`);

    if (!fs.existsSync(file)) {
        throw new Error(`Perfil no encontrado: ${profileId}`);
    }

    return require(file);
}

function buildRubyDocument(profile, behaviorRoot) {
    const sourceFile = path.join(
        behaviorRoot,
        profile.source.behaviorEntity
    );

    const base = buildEntity({
        sourceFile,
        identifier: profile.identifier,
        profile
    });

    const patched = applyPatches(
        base.document,
        profile.patches || []
    );

    return patched.document;
}

function planRubyDependencies(profileId, behaviorRoot) {
    const rootProfile = loadProfile(profileId);

    const queue = [rootProfile];
    const visited = new Set();
    const entities = [];
    const relationships = [];

    while (queue.length > 0) {
        const profile = queue.shift();

        if (visited.has(profile.id)) {
            continue;
        }

        visited.add(profile.id);

        const document = buildRubyDocument(
            profile,
            behaviorRoot
        );

        const analysis = analyzeEntityDependencies(document);

        entities.push({
            profileId: profile.id,
            identifier: profile.identifier,
            transformations: analysis.transformations.length
        });

        for (const transformation of analysis.transformations) {
            relationships.push({
                from: profile.identifier,
                to: transformation.targetIdentifier,
                event: transformation.targetEvent,
                path: transformation.path.join(".")
            });
        }
    }

    return {
        root: profileId,
        entities,
        relationships,
        summary: {
            entitiesAnalyzed: entities.length,
            activeTransformations: relationships.length
        }
    };
}

module.exports = {
    planRubyDependencies
};
